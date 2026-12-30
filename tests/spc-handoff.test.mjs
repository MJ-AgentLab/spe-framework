import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { hostname, tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { receiptFor, verifyPlugin } from '../supporting-library/automation/verify-spe-plugin.mjs'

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
  const acceptance = 'plans/SPD-plugin-contract/ACCEPTANCE.md'
  const document = execFileSync('git', ['show', commit + ':' + acceptance], options)
  assert.match(document, /^# SPD｜源端插件验收清单/)
  assert.match(document, /AC07.*独立取回/)
  assert.match(document, /AC08.*可信回执/)
  assert.match(document, /AC09.*完整入口.*初始化五步/)
  const output = path.join(dir, 'candidate')
  const receipt = JSON.parse(execFileSync(process.execPath, [builder, commit, output], options))
  const { packageRoot, manifestSha256 } = receipt
  assert.ok(realpathSync.native(packageRoot).startsWith(dir + path.sep))
  const manifest = verifyPlugin(packageRoot, manifestSha256)
  assert.equal(manifest.sourceCommit, commit)
  assert.equal(manifest.pluginVersion, '0.3.1')
  assert.equal(manifest.acceptanceReference,
    'https://github.com/MJ-AgentLab/spe-framework/blob/' + commit + '/' + acceptance)
  const external = JSON.parse(readFileSync(receipt.receiptPath, 'utf8'))
  assert.deepEqual(external, receiptFor(manifest))
  assert.deepEqual(Object.keys(external).sort(), [
    'acceptanceReference', 'artifactSha256', 'formatVersion', 'manifestSha256',
    'name', 'pluginVersion', 'sourceCommit', 'sourceRepository',
  ])
  for (const key of Object.keys(external)) assert.equal(receipt[key], external[key], key)
  // Compare the exact source blobs, independent of the packaging inventory and checkout EOLs.
  const workflow = 'skills/bootstrap-project/references/bootstrap-workflow.md'
  for (const name of ['README.md', 'CHANGELOG.md', 'LICENSE', 'assets/icon.svg', 'assets/icon.png',
    'skills/bootstrap-project/agents/openai.yaml', workflow]) {
    const blob = execFileSync('git', ['cat-file', 'blob', commit + ':supporting-library/spe-plugin/' + name],
      { ...options, encoding: 'buffer' })
    assert.ok(readFileSync(path.join(packageRoot, name)).equals(blob), name)
  }
  const changelog = readFileSync(path.join(packageRoot, 'CHANGELOG.md'), 'utf8')
  // The marketplace reads the first nonempty section, excluding its heading.
  const sections = changelog.split(/^## /m).slice(1)
  assert.deepEqual(sections.map(section => section.split(/\r?\n/, 1)[0]), [
    '[Unreleased]', '[0.3.0] - 2026-12-29', '[0.2.0] - 2026-12-29',
  ])
  const notes = sections[0].slice(sections[0].indexOf('\n')).trim()
  assert.ok(notes.length > 100 && notes.includes(manifest.pluginVersion))
  const entry = readFileSync(path.join(packageRoot, 'skills/bootstrap-project/SKILL.md'), 'utf8')
  assert.ok(entry.includes('](references/bootstrap-workflow.md)'))
  const steps = readFileSync(path.join(packageRoot, workflow), 'utf8')
  for (const text of [entry, steps]) assert.ok(text.includes('`spe-framework` ' + manifest.pluginVersion + ' '))
  const resource = file => readFileSync(path.join(packageRoot, 'resources', file), 'utf8')
  const bootstrap = resource('supporting-library/skills/bootstrap-project/REFERENCE.md')
  const template = resource('supporting-library/templates/PROJECT.md')
  for (const text of [entry, steps, bootstrap, template, resource('standards/documentation/engineering-assets.md')]) {
    assert.match(text, /根级风险接受/)
    assert.doesNotMatch(text, /不沿用旧例外|既往个案不能作为本次授权/)
  }
  for (const text of [steps, bootstrap, template, resource('standards/documentation/README.md'),
    resource('standards/requirements/README.md'), resource('supporting-library/skills/intake-requirement/REFERENCE.md'),
    resource('supporting-library/templates/INTAKE.md')]) {
    assert.match(text, /责任域[\s\S]*能力域/)
  }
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
  const local = run(manifestSha256, 'draft.mjs', 'draft', 'hosting=local', 'workspace=bare',
    'governance=basic', 'assetStorage=local', 'rootAlias=EXISTING-A')
  assert.equal(local.status, 0, local.stderr)
  assert.match(local.stdout, /^- \*\*责任域（治理者视角）\*\*　待补写。.+$/m)
  assert.match(local.stdout, /^- \*\*能力域（消费者视角）\*\*　待补写。.+$/m)
  assert.match(local.stdout, /根级风险接受.*仅在适用时/)
  assert.match(local.stdout, /Work ID.*批次.*不再询问/)
  assert.ok(local.stdout.includes('spe-framework ' + manifest.pluginVersion + ' · manifest SHA-256 ' + manifestSha256))

  // 在同一次离线交接中核对包内入口，构建选择不隐式开启留存或发布。
  const planned = run(manifestSha256, 'draft.mjs', 'draft', 'hosting=local', 'workspace=bare',
    'governance=basic', 'model=github-flow', 'buildTypes=agent-plugin')
  assert.equal(planned.status, 0, planned.stderr)
  assert.ok(planned.stdout.includes('/blob/' + commit + '/standards/execution/README.md#构建与制品交接'))
  assert.match(planned.stdout, /Skills-only Agent Plugin/)
  assert.doesNotMatch(planned.stdout, /"artifactTypes":|### GitHub Release/)
  assert.match(resource('standards/execution/README.md'), /^### 构建与制品交接\r?$/m)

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
