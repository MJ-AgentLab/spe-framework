import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const spe = realpathSync.native(fileURLToPath(new URL('../', import.meta.url)))
const draft = path.join(spe, 'supporting-library/skills/bootstrap-project/scripts/draft.mjs')
const tool = path.join(spe, 'supporting-library/automation/eac.mjs')
const read = name => readFileSync(name, 'utf8')
const hash = name => createHash('sha256').update(readFileSync(name)).digest('hex')

test('AC07 · 四个执行入口均指向唯一正式规范，目标导航可用，本地与 CI 测试清单一致', () => {
  const standard = 'standards/documentation/engineering-assets.md'
  const guide = 'supporting-library/skills/'
  for (const name of ['bootstrap-project', 'maintain-docs', 'execute-task', 'verify-delivery']) {
    const body = read(path.join(spe, guide, name, 'SKILL.md'))
    assert.equal(body.split('](../../../' + standard + ')').length, 2, name)
    if (name === 'bootstrap-project') {
      const sample = body.match(/^```markdown\r?\n([\s\S]*?)^```/m)[1]
      for (const entry of [standard, 'supporting-library/automation/eac.mjs', 'standards/documentation/local-assets.md']) {
        assert.equal(sample.split('`' + entry + '`').length, 2)
        assert.ok(existsSync(path.join(spe, entry)))
      }
    }
  }
  const list = file => read(path.join(spe, file)).match(/node --test (tests\/[^\r\n]+)/)[1].trim().split(/\s+/).sort()
  const cases = readdirSync(path.join(spe, 'tests')).filter(name => /^eac-.*\.test\.mjs$/.test(name))
    .map(name => 'tests/' + name).sort()
  for (const file of ['README.md', '.github/workflows/checks.yml']) {
    assert.deepEqual(list(file).filter(name => name.startsWith('tests/eac-')), cases)
  }
  assert.deepEqual(list('README.md'), list('.github/workflows/checks.yml'))
})

test('AC01–05 · 从实际 PROJECT 参数调用 CLI，两根同址，保留旧批次并跨工作树读回', t => {
  const parent = realpathSync.native(tmpdir())
  const home = mkdtempSync(path.join(parent, 'spe-eac-integration-'))
  t.after(() => {
    assert.equal(realpathSync.native(home), home)
    assert.equal(path.dirname(home), parent)
    if (process.env.SPE_EAC_KEEP_FIXTURES !== '1') rmSync(home, { recursive: true })
  })
  const env = {
    PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, HOME: home, USERPROFILE: home,
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(home, 'empty'), GIT_ALLOW_PROTOCOL: '',
    GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0',
  }
  function run(program, args, input, exit = 0) {
    const result = spawnSync(program, args, { cwd: home, env, input, encoding: 'utf8', timeout: 30000 })
    if (result.error) throw result.error
    assert.equal(result.status, exit, result.stderr || result.stdout)
    return result.stdout
  }
  const worktree = path.join(home, 'project')
  const other = path.join(home, 'reader')
  const git = (...args) => run('git', ['-C', worktree, ...args]).trim()
  mkdirSync(worktree)
  git('init', '-q', '--template=', '--initial-branch=main')
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture', '--allow-empty')
  git('worktree', 'add', '-q', '-b', 'reader', other)
  const localRoot = path.join(home, 'local assets')
  const remoteRoot = path.join(home, 'simulated assets')
  for (const dir of [localRoot, remoteRoot]) mkdirSync(dir)
  const legacy = path.join(home, 'DMG', 'EAC-01', 'dev', 'run-01')
  mkdirSync(path.join(legacy, 'evidence'), { recursive: true })
  const index = path.join(legacy, 'index.json')
  const report = path.join(legacy, 'evidence', 'report.txt')
  writeFileSync(report, 'synthetic report')
  writeFileSync(index, JSON.stringify({ evidence: 'evidence/report.txt', sha256: hash(report) }))
  const original = hash(index)
  const source = path.join(legacy, JSON.parse(read(index)).evidence)
  const version = git('rev-parse', 'HEAD')
  const identity = { kind: 'evidence', environment: 'dev', workId: 'EAC-01', runId: 'run-01' }
  const group = { kind: 'backups', environment: 'dev', assetType: 'database', assetId: 'DB-A' }
  const space = { available: 100000, reserve: 1000, staging: 0, verification: 0 }
  const cli = (action, input, exit) => JSON.parse(run(process.execPath, [tool, action], JSON.stringify(input), exit))
  const first = ['hosting=github', 'governance=full', 'workspace=bare']
  const ask = args => JSON.parse(run(process.execPath, [draft, 'questions', ...args])).placement
  const unset = ask(first)
  assert.deepEqual(unset, { assetStorage: 'local', rootAlias: null, confirmed: false })
  const projectFile = path.join(home, 'PROJECT.md')
  const receipts = []
  const relative = []
  for (const [mode, root] of [['local', localRoot], ['remote', remoteRoot]]) {
    const remote = mode === 'remote'
    const args = [...(remote ? ['--resume', projectFile] : first), 'assetStorage=' + mode, 'rootAlias=Root-' + mode]
    const project = run(process.execPath, [draft, 'draft', ...args])
    const placement = JSON.parse(project.match(/^\*\*EAC 位置参数\*\*\s+`([^`]+)`/m)[1])
    assert.deepEqual(placement, ask(args))
    assert.deepEqual(placement, { assetStorage: mode, rootAlias: 'Root-' + mode, confirmed: true })
    writeFileSync(projectFile, project)
    assert.equal(run(process.execPath, [draft, 'draft', '--resume', projectFile]), project)
    assert.deepEqual(readdirSync(root), [])
    const binding = {
      project: 'Fixture', root, commonDir: path.join(worktree, '.git'), approved: true, pendingRemoval: [],
      assetStorage: mode, rootAlias: placement.rootAlias, space,
      sources: { report: { approved: true, path: source, sha256: hash(source) } },
      ...(remote && { simulated: true, localRoot }),
    }
    const base = {
      ...placement, binding, worktree, project: 'Fixture', version, owner: 'Tester',
      sourceRef: 'DMG/EAC-01/dev/run-01/index.json', limitations: ['synthetic'],
      materials: [{ name: 'report.txt', source: 'report' }], approvedMaterials: true,
    }
    const request = { ...base, identity }
    for (const changes of [unset, { binding: undefined }, { rootAlias: 'Mismatch' }]) {
      assert.equal(cli('archive', { ...request, ...changes }, 1).status, 'pending-configuration')
    }
    assert.deepEqual(readdirSync(root), [])
    const saved = cli('archive', request)
    assert.equal(saved.status, remote ? 'simulated-confirmed' : 'confirmed')
    assert.equal(saved.receipt.relativePath, 'evidence/dev/EAC-01/run-01/manifest.json')
    assert.equal(saved.manifest.materials[0].sha256, hash(report))
    assert.equal(cli('archive', request).reused, true)
    receipts.push({ request, receipt: saved.receipt })
    const reviews = []
    const paths = [saved.receipt.relativePath]
    const point = id => ({
      ...base, identity: { ...group, restorePointId: id },
      backup: { method: 'demo', dependencies: [], recovery: 'passed', proof: 'synthetic-trial' },
    })
    const snapshot = () => reviews.map(({ id }) => {
      const dir = path.join(root, 'backups/dev/database/DB-A', id)
      return readdirSync(dir).sort().map(file => [file, hash(path.join(dir, file))])
    })
    for (const id of ['rp-01', 'rp-02', 'rp-03']) {
      if (id === 'rp-03') {
        const before = snapshot()
        const limited = { ...binding, space: { ...space, quotaRemaining: 4096, staging: 4096 } }
        const rejected = cli('archive', { ...point(id), binding: limited }, 1)
        assert.equal(rejected.status, 'insufficient')
        assert.ok(rejected.capacity.gap > 0)
        assert.deepEqual(rejected.candidates, [])
        assert.deepEqual(snapshot(), before)
        assert.equal(existsSync(path.join(root, 'backups/dev/database/DB-A', id)), false)
      }
      const result = cli('archive', point(id))
      assert.equal(result.status, saved.status)
      assert.equal(result.receipt.relativePath, 'backups/dev/database/DB-A/' + id + '/manifest.json')
      paths.push(result.receipt.relativePath)
      reviews.push({ id, sha256: result.receipt.sha256, order: reviews.length + 1, holds: [] })
    }
    const prior = snapshot()
    const policy = { ...base, worktree: other, group, newPointId: 'rp-03', reviews }
    assert.deepEqual(cli('previewRetention', policy).candidates, ['rp-01'])
    reviews[0].holds.push('referenced')
    assert.deepEqual(cli('previewRetention', policy).candidates, [])
    assert.deepEqual(snapshot(), prior)
    relative.push(paths)
  }
  assert.deepEqual(relative[0], relative[1])
  // 切换位置后仍以各自原绑定与独立保存的摘要重读，两种状态不能混淆。
  for (const { request, receipt } of receipts) {
    const checked = cli('readAsset', { ...request, worktree: other, expectedSha256: receipt.sha256 })
    assert.deepEqual(checked.receipt, receipt)
  }
  assert.equal(hash(index), original)
  assert.equal(hash(source), JSON.parse(read(index)).sha256)
  for (const tree of [worktree, other]) assert.equal(git('-C', tree, 'status', '--porcelain'), '')
})
