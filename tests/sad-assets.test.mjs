import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  constants, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, rmSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { relativeAssetPath } from '../supporting-library/automation/eac-paths.mjs'
import { archive, preflight, previewRetention, readAsset } from '../supporting-library/automation/eac.mjs'

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const examples = [...read('docs/ENGINEERING_ASSETS.md').matchAll(/`(\{"kind":.*?\})`/g)].map(m => JSON.parse(m[1]))
const evidence = examples.find(sample => sample.kind === 'evidence')
const backup = examples.find(sample => sample.kind === 'backups')

test('AC05 · 无值登记分列执行通道，检查与部署的权限逐项对照实际工作流', () => {
  const rows = read('docs/AUTHORIZATION.md').split('\n').filter(line => line.startsWith('| ')).slice(1)
    .map(line => line.split('|').slice(1, -1).map(cell => cell.trim()))
  for (const resource of ['Git 本地提交', 'Codex', 'GitHub 传输', 'GitHub 协作', 'GitHub 保护', 'Actions 检查', 'Pages 发布', 'Local EAC']) {
    const matches = rows.filter(row => row[0].startsWith(resource + '（'))
    assert.equal(matches.length, 1, resource)
    const [row] = matches
    assert.ok(row.length === 6 && row.every(Boolean), resource)
    assert.ok(['就绪', '待核验', '待配置', '权限不足', '不适用'].includes(row[4]), resource)
  }

  // 只核本仓库两份工作流的显式权限块，权限或结构变动时一并复核登记。
  for (const [file, job] of [['checks.yml', 'verify'], ['pages.yml', 'publish']]) {
    const flow = read('.github/workflows/' + file)
    const row = rows.find(row => row[2].includes('/workflows/' + file + ')'))
    assert.ok(row?.[1].includes('`' + job + '`') && flow.includes('\n  ' + job + ':\n'), file)
    const declared = [...row[3].matchAll(/`([a-z-]+: (?:read|write))`/g)].map(m => m[1])
    const blocks = flow.match(/^ *permissions:.*(?:\n +[\w-]+: (?:read|write|none))*/gm)
    const expected = ['permissions:\n  contents: read']
    if (job === 'publish') expected.push('    permissions:\n      contents: read\n      pages: write\n      id-token: write')
    assert.deepEqual(blocks, expected)
    assert.deepEqual(declared.sort(), blocks.at(-1).split('\n').slice(1).map(line => line.trim()).sort())
    assert.ok(flow.includes('persist-credentials: false'))
  }
})

test('AC06 · 仅按项目设计试算配额与磁盘预留，位置选择不构成真实写入授权', () => {
  const project = read('docs/PROJECT.md').split('### 工程资产中心（EAC）')[1].split(/^##+ /m)[0]
  const selection = JSON.parse(project.match(/位置选择 `(\{"assetStorage":.*?\})`/)[1])
  assert.deepEqual(selection, { assetStorage: 'local', rootAlias: 'SPE-LOCAL', confirmed: true })
  const bytes = [...project.matchAll(/（([\d,]+) 字节）/g)].map(m => Number(m[1].replaceAll(',', '')))
  const [quota, reserve] = bytes
  assert.equal(quota, 64 * 1024 ** 2)
  assert.equal(reserve, 10 * 1024 ** 3)
  const input = { available: reserve + quota, reserve, quotaRemaining: quota,
    materials: quota - 3072, manifest: 1024, staging: 1024, verification: 1024 }
  assert.equal(preflight(input).status, 'sufficient')
  for (const delta of [{ available: reserve + quota - 1 }, { quotaRemaining: quota - 1 }]) {
    const result = preflight({ ...input, ...delta })
    assert.equal(result.status, 'insufficient')
    assert.equal(result.gap, 1)
  }
})

function fixture(t) {
  const temp = realpathSync.native(tmpdir())
  const home = mkdtempSync(path.join(temp, 'spe-sad-'))
  t.after(() => {
    assert.equal(realpathSync.native(home), home)
    assert.equal(path.dirname(home), temp)
    rmSync(home, { recursive: true })
  })
  const env = {
    PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, HOME: home, USERPROFILE: home,
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(home, 'empty'), GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0',
  }
  const git = (cwd, ...args) => execFileSync('git', args, { cwd, env, encoding: 'utf8', timeout: 15000 }).trim()
  const commonDir = path.join(home, '.bare')
  const reader = path.join(home, 'main')
  const worktree = path.join(home, 'task')
  git(home, 'init', '-q', '--bare', '--template=', '--initial-branch=main', commonDir)
  git(commonDir, 'worktree', 'add', '-q', '--orphan', '-b', 'main', reader)
  git(reader, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture', '--allow-empty')
  git(commonDir, 'worktree', 'add', '-q', '-b', 'task', worktree, 'main')
  const root = path.join(home, '_engineering-assets')
  mkdirSync(root)
  const site = { project: 'Fixture', assetStorage: 'local', rootAlias: 'SAD-Test' }
  const space = { available: 100000, reserve: 1000, staging: 0, verification: 0 }
  const binding = { ...site, root, commonDir, pendingRemoval: [], approved: true, space }
  const base = {
    ...site, confirmed: true, worktree, binding, version: git(worktree, 'rev-parse', 'HEAD'),
    owner: 'Tester', limitations: ['synthetic'], approvedMaterials: true, sourceRef: 'SAD/local/run-01/index.json',
  }
  const index = path.join(home, base.sourceRef)
  mkdirSync(path.dirname(index), { recursive: true })
  writeFileSync(index, JSON.stringify({ version: base.version, limitations: base.limitations }), { flag: 'wx' })
  return { home, root, reader, base, index }
}

test('AC06 · Local 未核准、身份越界、与裸仓或工作树重叠、预算未知均不建批次', async t => {
  const { root, reader, base } = fixture(t)
  const request = { ...base, identity: evidence, materials: [{ name: 'check.txt', text: 'sample' }] }
  const bind = changes => archive({ ...request, binding: { ...base.binding, ...changes } })
  assert.equal((await bind({ approved: false })).status, 'pending-configuration')
  assert.equal((await archive({ ...request, approvedMaterials: false })).reason, 'approval')
  assert.equal((await archive({ ...request, identity: { ...evidence, runId: '../other' } })).reason, 'identity')
  for (const dir of [base.binding.commonDir, reader, base.worktree]) {
    assert.equal((await bind({ root: dir })).reason, 'boundary')
    assert.equal(existsSync(path.join(dir, 'evidence')), false)
  }
  assert.equal((await bind({ pendingRemoval: [root] })).reason, 'boundary')
  assert.equal((await bind({ space: undefined })).status, 'unknown')
  assert.deepEqual(readdirSync(root), [])
})

test('AC06 · 按文档示例封存合成来源，从另一工作树按独立回执复读，过期证据保留验收保护', async t => {
  const { root, reader, base, index } = fixture(t)
  const report = path.join(path.dirname(index), 'report.txt')
  writeFileSync(report, '合成证据\n', { flag: 'wx' })
  const binding = { ...base.binding, sources: { report: { approved: true, path: report } } }
  const request = { ...base, binding, identity: evidence, materials: [{ name: 'report.txt', source: 'report' }] }
  const saved = await archive(request)
  assert.equal(saved.status, 'confirmed')
  assert.equal(saved.receipt.relativePath, 'evidence/local/SAD/run-01/manifest.json')
  assert.equal(saved.receipt.sha256, hash(path.join(root, saved.receipt.relativePath)))
  const batch = JSON.parse(readFileSync(index, 'utf8'))
  writeFileSync(index, JSON.stringify({ ...batch, receipt: saved.receipt }))
  const { receipt, version } = JSON.parse(readFileSync(index, 'utf8'))
  const lookup = { ...base, worktree: reader, identity: evidence, expectedSha256: receipt.sha256 }
  const checked = await readAsset(lookup)
  assert.deepEqual(checked.receipt, receipt)
  assert.equal(checked.integrity, 'passed')
  assert.equal(checked.retrieval, 'passed')
  assert.equal(checked.manifest.version, version)
  assert.equal(checked.manifest.sourceRef, base.sourceRef)
  assert.equal(checked.manifest.materials[0].sha256, hash(report))
  assert.equal((await readAsset({ ...lookup, expectedSha256: '0'.repeat(64) })).reason, 'manifest-digest')
  assert.equal((await archive({ ...request, version: 'other' })).reason, 'conflict')

  const { runId: id, ...group } = evidence
  const review = { id, sha256: receipt.sha256, retainUntil: '2000-01-01T00:00:00.000Z' }
  const preview = holds => previewRetention({ ...base, group, reviews: [{ ...review, holds }] })
  assert.deepEqual((await preview([])).candidates, [id])
  const held = await preview(['acceptance'])
  assert.equal(held.status, 'preview')
  assert.deepEqual(held.candidates, [])
  assert.deepEqual((await readAsset(lookup)).receipt, receipt)
})

test('AC06 · 合成备份隔离恢复后才计入窗口，容量不足或新点未验时保住最后合格点', async t => {
  const { home, root, base } = fixture(t)
  const { restorePointId, ...group } = backup
  const reviews = []
  const preview = () => previewRetention({ ...base, group, reviews, newPointId: reviews.at(-1).id })
  for (const id of [restorePointId, 'rp-02', 'rp-03']) {
    const identity = { ...group, restorePointId: id }
    const source = path.join(home, id + '.txt')
    writeFileSync(source, '合成恢复样本 ' + id, { flag: 'wx' })
    const original = hash(source)
    const binding = { ...base.binding, sources: { sample: { approved: true, path: source, sha256: original } } }
    const request = {
      ...base, binding, identity, materials: [{ name: 'sample.txt', source: 'sample' }],
      backup: { dependencies: [], method: 'copy-file', recovery: 'unknown' },
    }
    if (id === 'rp-02') {
      const space = { ...binding.space, quotaRemaining: 1 }
      const limited = await archive({ ...request, binding: { ...binding, space } })
      assert.equal(limited.status, 'insufficient')
      assert.ok(limited.capacity.gap > 0)
      assert.deepEqual(limited.candidates, [])
      assert.equal(existsSync(path.join(root, relativeAssetPath(identity))), false)
      assert.equal((await preview()).points[0].valid, true)
    }

    const saved = await archive(request)
    assert.equal(saved.status, 'confirmed')
    assert.equal(saved.receipt.relativePath, 'backups/local/fixture/SAD/' + id + '/manifest.json')
    const review = { id, sha256: saved.receipt.sha256, order: reviews.length + 1, holds: [] }
    reviews.push(review)
    const pending = await preview()
    assert.equal(pending.status, 'blocked')
    assert.deepEqual(pending.candidates, [])
    assert.deepEqual(pending.points.filter(point => point.valid).map(point => point.id), reviews.slice(0, -1).map(r => r.id))

    const checked = await readAsset({ ...base, identity, expectedSha256: review.sha256 })
    assert.deepEqual(checked.receipt, saved.receipt)
    assert.equal(checked.recovery, 'unknown')
    const trial = mkdtempSync(path.join(home, 'restore-'))
    const restored = path.join(trial, 'sample.txt')
    copyFileSync(path.join(root, relativeAssetPath(identity), 'sample.txt'), restored, constants.COPYFILE_EXCL)
    const restoredHash = hash(restored)
    assert.equal(restoredHash, original)
    assert.equal(restoredHash, checked.manifest.materials[0].sha256)
    review.recovery = { status: 'passed', proof: path.basename(trial) }
    const verified = await preview()
    assert.equal(verified.status, 'preview')
    assert.deepEqual(verified.candidates, reviews.length === 3 ? [restorePointId] : [])
  }
  for (const { id, sha256 } of reviews) {
    const check = await readAsset({ ...base, identity: { ...group, restorePointId: id }, expectedSha256: sha256 })
    assert.equal(check.status, 'confirmed')
    assert.equal(check.manifest.backup.recovery, 'unknown')
  }
})
