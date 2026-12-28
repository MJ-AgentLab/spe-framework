import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs'
import { hostname, tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { verifyPlugin } from '../supporting-library/automation/verify-spe-plugin.mjs'

const root = realpathSync.native(fileURLToPath(new URL('../', import.meta.url)))
const builder = path.join(root, 'supporting-library/automation/build-spe-plugin.mjs')

// One offline CLI handoff. Actual client installation and interaction need independent evidence.
test('SPC · 固定提交的包从目标目录补缺，拒绝缺失或错误的外部依据与被修改的输入', t => {
  const parent = realpathSync.native(tmpdir())
  const dir = mkdtempSync(path.join(parent, 'spc handoff '))
  t.after(() => {
    assert.equal(realpathSync.native(dir), dir)
    assert.equal(path.dirname(dir), parent)
    rmSync(dir, { recursive: true, force: true })
  })
  const target = path.join(dir, 'target project')
  mkdirSync(target)
  const options = { cwd: root, encoding: 'utf8', windowsHide: true, timeout: 60000 }
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], options).trim()
  const output = path.join(dir, 'candidate')
  const receipt = JSON.parse(execFileSync(process.execPath, [builder, commit, output], options))
  const { packageRoot, manifestSha256 } = receipt
  assert.ok(realpathSync.native(packageRoot).startsWith(dir + path.sep))
  const manifest = verifyPlugin(packageRoot, manifestSha256)
  assert.equal(manifest.sourceCommit, commit)
  const scripts = path.join(packageRoot, 'resources/supporting-library/skills/bootstrap-project/scripts')

  function run(digest, script, ...args) {
    const env = { PATH: '', HOME: dir, USERPROFILE: dir }
    if (digest) env.SPE_PLUGIN_MANIFEST_SHA256 = digest
    const result = spawnSync(process.execPath, [path.join(scripts, script), ...args],
      { ...options, cwd: target, env })
    if (result.error) throw result.error
    return result
  }

  const ask = digest => run(digest, 'draft.mjs', 'questions', 'hosting=local')
  const check = () => run(manifestSha256, 'check-target.mjs', '--before', hostname(), target, '--path', target)
  const before = check()
  assert.equal(before.status, 0, before.stderr)
  const valid = ask(manifestSha256)
  assert.equal(valid.status, 0, valid.stderr)
  const state = JSON.parse(valid.stdout)
  assert.equal(state.source.sourceCommit, commit)
  assert.equal(state.source.pluginVersion, manifest.pluginVersion)
  assert.equal(state.answers.hosting, 'local')
  assert.deepEqual(state.questions.map(q => q.id), ['workspace'])

  function refused(result) {
    assert.equal(result.status, 1)
    assert.equal(result.stdout, '')
    assert.ok(result.stderr.trim())
    assert.doesNotMatch(result.stderr, /SPC_CHANGED_MODULE_RAN/)
  }
  refused(ask())
  refused(ask('0'.repeat(64)))
  appendFileSync(path.join(scripts, 'choices.js'), '\nthrow Error("SPC_CHANGED_MODULE_RAN")\n')
  refused(ask(manifestSha256))
  refused(check())
  assert.deepEqual(readdirSync(target), [])
})
