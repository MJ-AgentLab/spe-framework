import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import fs from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { archive, preflight, previewRetention, queryAssets, readAsset } from '../supporting-library/automation/eac.mjs'

const group = { kind: 'backups', environment: 'dev', assetType: 'database', assetId: 'DB-A' }
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const ids = ['rp-01', 'rp-02', 'rp-03']
const space = { available: 100000, reserve: 1000, staging: 0, verification: 0 }
const backup = { method: 'restore-demo', dependencies: ['demo-v1'], recovery: 'passed', proof: 'trial-pass' }

function fixture(t) {
  const temp = realpathSync.native(tmpdir())
  const home = mkdtempSync(path.join(temp, 'eac-retention-'))
  t.after(() => {
    assert.equal(realpathSync.native(home), home)
    assert.equal(path.dirname(home), temp)
    if (process.env.SPE_EAC_KEEP_FIXTURES !== '1') rmSync(home, { recursive: true })
  })
  const worktree = path.join(home, 'project')
  execFileSync('git', ['init', '-q', '--template=', worktree], {
    env: { HOME: home, USERPROFILE: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(home, 'empty'),
      GIT_TERMINAL_PROMPT: '0', GIT_ALLOW_PROTOCOL: '' },
  })
  const site = { project: 'Fixture', assetStorage: 'local', rootAlias: 'BACKUP-A' }
  const root = path.join(home, 'assets')
  mkdirSync(root)
  const binding = { ...site, approved: true, root, commonDir: path.join(worktree, '.git'), pendingRemoval: [], space }
  const base = {
    ...site, confirmed: true, worktree, binding, approvedMaterials: true,
    owner: 'Tester', version: 'demo-v1', sourceRef: 'DMG/EAC-01/dev/run-01/index.json', limitations: ['synthetic'],
  }
  const request = id => ({
    ...base, identity: { ...group, restorePointId: id }, backup, materials: [{ name: 'data.txt', text: 'test-' + id }],
  })
  const dir = id => path.join(root, 'backups/dev/database/DB-A', id)
  const snapshot = list => list.map(id => readdirSync(dir(id)).sort().map(file => [file, digest(readFileSync(path.join(dir(id), file)))]))
  const reviews = []
  async function save(id, changes = {}) {
    const result = await archive({ ...request(id), ...changes })
    assert.equal(result.status, 'confirmed', JSON.stringify(result))
    assert.equal(result.manifest.backup.retrieval, 'passed')
    assert.equal(result.receipt.relativePath, 'backups/dev/database/DB-A/' + id + '/manifest.json')
    reviews.push({ id, sha256: result.receipt.sha256, order: reviews.length + 1, holds: [] })
    return result
  }
  const preview = (options = {}) => previewRetention({ ...base, group, reviews, newPointId: reviews.at(-1)?.id, ...options })
  return { home, base, root, request, dir, snapshot, reviews, save, preview }
}

test('AC05 · 批准可用量先扣余量，再受剩余配额约束。峰值含清单、暂存与核验副本', () => {
  const plan = { available: 150, reserve: 40, quotaRemaining: 100, materials: 70, manifest: 10, staging: 30, verification: 0 }
  assert.deepEqual(preflight(plan), { ...plan, status: 'insufficient', budget: 100, peak: 110, gap: 10, candidates: [] })
  assert.equal(preflight({ ...plan, quotaRemaining: 110 }).status, 'sufficient')
  assert.equal(preflight({ ...plan, verification: 7 }).gap, 17)
  assert.equal(preflight({ ...plan, available: 120 }).budget, 80)
  assert.equal(preflight({ ...plan, available: 0 }).gap, 110)
  for (const key of ['available', 'reserve', 'materials', 'manifest', 'staging', 'verification']) {
    assert.equal(preflight({ ...plan, [key]: undefined }).status, 'unknown')
  }
  for (const bad of [null, NaN, Infinity, -1, 1.5, '10', Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(preflight({ ...plan, quotaRemaining: bad }).status, 'unknown')
  }
  assert.equal(preflight({ ...plan, materials: Number.MAX_SAFE_INTEGER }).status, 'unknown')
})

test('AC05 · 无资产不建批次。受控引用按精确版本和摘要实际取回，不复制材料', async t => {
  const { home, root, request, dir, preview } = fixture(t)
  const input = request(ids[0])
  assert.deepEqual(await archive({ ...input, materials: [] }), { status: 'no-assets' })
  assert.deepEqual((await preview()).candidates, [])
  assert.deepEqual(readdirSync(root), [])
  const file = path.join(home, 'rebuild.txt')
  writeFileSync(file, 'artifact-v1', { flag: 'wx' })
  const sha256 = digest(readFileSync(file))
  input.binding.sources = { build: { approved: true, path: file, version: 'test-v1', sha256 } }
  input.materials = [{ name: 'build.txt', reference: 'build', version: 'test-v2', sha256 }]
  assert.equal((await archive(input)).reason, 'reference')
  assert.deepEqual(readdirSync(root), [])
  input.materials[0].version = 'test-v1'
  const result = await archive(input)
  assert.equal(result.status, 'confirmed')
  assert.equal(result.capacity.materials, 0)
  assert.equal(result.capacity.peak, result.capacity.manifest)
  assert.equal(result.manifest.materials[0].sha256, sha256)
  assert.deepEqual(readdirSync(dir(ids[0])), ['manifest.json'])
  assert.equal((await archive(input)).reused, true)
  writeFileSync(file, 'artifact-v2')
  assert.equal((await readAsset(input)).reason, 'source-digest')
  assert.equal((await preview()).status, 'blocked')
})

test('B1 · 待回收区内的持久引用在建批前拒绝，普通来源仍可复制，两个旧点不变', async t => {
  const { home, root, base, request, dir, save, snapshot, preview } = fixture(t)
  const pending = path.join(home, 'retiring')
  const file = path.join(pending, 'nested', 'build.txt')
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, 'artifact-v1', { flag: 'wx' })
  const sha256 = digest(readFileSync(file))
  base.binding.sources = { build: { approved: true, path: file, version: 'v1', sha256 } }
  base.binding.pendingRemoval = [pending]
  const materials = [{ name: 'build.txt', reference: 'build', version: 'v1', sha256 }]
  const third = { ...request(ids[2]), materials }
  const refused = await archive(third)
  assert.deepEqual(refused, { status: 'failed', reason: 'reference-pending-removal' })
  assert.deepEqual(readdirSync(root), [])
  await save(ids[0])
  await save(ids[1], { materials: [{ name: 'copy.txt', source: 'build' }] })
  assert.equal(digest(readFileSync(path.join(dir(ids[1]), 'copy.txt'))), sha256)
  const before = snapshot(ids.slice(0, 2))
  base.binding.pendingRemoval = [path.join(home, 'RETIRING')]
  assert.deepEqual(await archive(third), refused)
  assert.deepEqual(readdirSync(path.dirname(dir(ids[2]))).sort(), ids.slice(0, 2))
  assert.deepEqual((await preview({ newPointId: ids[2] })).candidates, [])
  assert.deepEqual(snapshot(ids.slice(0, 2)), before)
  assert.equal(digest(readFileSync(file)), sha256)
})

test('B1 · 相似前缀允许稳定引用，封存后列入待回收区可救援但冻结窗口，解除后重新确认', async t => {
  const { home, base, request, save, dir, snapshot, preview } = fixture(t)
  await save(ids[0])
  await save(ids[1])
  const pending = path.join(home, 'build')
  const stable = path.join(home, 'build-safe')
  mkdirSync(pending)
  mkdirSync(stable)
  const file = path.join(stable, 'artifact.txt')
  writeFileSync(file, 'third', { flag: 'wx' })
  const sha256 = digest(readFileSync(file))
  base.binding.sources = { build: { approved: true, path: file, version: 'v1', sha256 } }
  base.binding.pendingRemoval = [pending]
  const materials = [{ name: 'build.txt', reference: 'build', version: 'v1', sha256 }]
  const result = await save(ids[2], { materials })
  const lookup = { ...request(ids[2]), expectedSha256: result.receipt.sha256 }
  assert.deepEqual(readdirSync(dir(ids[2])), ['manifest.json'])
  assert.deepEqual((await preview()).candidates, ['rp-01'])
  const before = snapshot(ids)
  base.binding.pendingRemoval = [pending, stable]
  const rescue = await readAsset(lookup)
  assert.equal(rescue.status, 'at-risk')
  assert.equal(rescue.reason, 'reference-pending-removal')
  assert.equal(rescue.receipt, undefined)
  assert.deepEqual(rescue.manifest, result.manifest)
  assert.deepEqual([rescue.integrity, rescue.retrieval], ['passed', 'passed'])
  assert.deepEqual(await archive({ ...lookup, materials }), rescue)
  const query = await queryAssets({ ...base, group })
  assert.equal(query.status, 'partial')
  assert.deepEqual(query.entries[2], { id: ids[2], ...rescue })
  const frozen = await preview()
  assert.equal(frozen.status, 'blocked')
  assert.equal(frozen.points[2].valid, false)
  assert.deepEqual(frozen.points[2].reasons, ['reference-pending-removal'])
  assert.deepEqual(frozen.candidates, [])
  assert.deepEqual(snapshot(ids), before)
  base.binding.pendingRemoval = [pending]
  assert.deepEqual((await readAsset(lookup)).receipt, result.receipt)
  assert.equal((await queryAssets({ ...base, group })).status, 'complete')
  assert.deepEqual((await preview()).candidates, ['rp-01'])
  assert.deepEqual(snapshot(ids), before)
  assert.equal(digest(readFileSync(file)), sha256)
})

test('AC05 · 实际写前实测批准根，模拟上限、物理不足、空间未知及恰好够写都保住两个有效点', async t => {
  const { request, save, root, dir, snapshot, preview } = fixture(t)
  const first = await save(ids[0])
  const second = await save(ids[1])
  const before = snapshot(ids.slice(0, 2))
  assert.equal((await preview()).candidates.length, 0)
  const need = first.capacity.peak
  assert.equal(need, second.capacity.peak)
  assert.equal(first.capacity.available, space.available)
  const input = request(ids[2])
  const attempt = changes => archive({ ...input, binding: { ...input.binding, space: { ...space, ...changes } } })
  function refused(result, status, gap) {
    assert.equal(result.status, status)
    assert.equal(result.receipt, undefined)
    assert.deepEqual(result.candidates, [])
    assert.equal(result.capacity.gap, gap)
    assert.deepEqual(snapshot(ids.slice(0, 2)), before)
    assert.deepEqual(readdirSync(path.dirname(dir(ids[0]))).sort(), ids.slice(0, 2))
  }
  refused(await attempt({ quotaRemaining: need + 20, staging: 30 }), 'insufficient', 10)
  refused(await attempt({ available: need + space.reserve, verification: 1 }), 'insufficient', 1)
  refused(await attempt({ available: undefined }), 'unknown')
  refused(await attempt({ reserve: undefined }), 'unknown')
  refused(await attempt({ staging: undefined }), 'unknown')
  const disk = t.mock.method(fs, 'statfs', async file => {
    assert.equal(file, root)
    return { bavail: BigInt(need + space.reserve - 10), bsize: 1n }
  })
  const limited = await attempt({})
  refused(limited, 'insufficient', 10)
  assert.equal(limited.capacity.diskAvailable, need + space.reserve - 10)
  disk.mock.restore()
  const unknown = t.mock.method(fs, 'statfs', async () => { throw Error('unavailable') })
  refused(await attempt({}), 'unknown')
  unknown.mock.restore()
  const enough = await attempt({ quotaRemaining: need + 30, staging: 30 })
  assert.equal(enough.status, 'confirmed')
  assert.equal(enough.capacity.budget, enough.capacity.peak)
  assert.equal(enough.capacity.gap, 0)
  assert.deepEqual(snapshot(ids.slice(0, 2)), before)
})

test('AC05 · 写第三点中断，未确认点不替换旧点，预览不能以未来回收抵扣预算', async t => {
  const { request, save, snapshot, preview, base } = fixture(t)
  for (const id of ids.slice(0, 2)) await save(id)
  const before = snapshot(ids.slice(0, 2))
  const open = fs.open
  const fault = t.mock.method(fs, 'open', async (file, ...args) => {
    if (path.basename(file) === 'manifest.json' && args[0] === 'wx') throw Object.assign(Error(), { code: 'EINTR' })
    return open(file, ...args)
  })
  const failed = await archive(request(ids[2]))
  fault.mock.restore()
  assert.equal(failed.status, 'interrupted')
  assert.equal(failed.receipt, undefined)
  const report = await preview({ newPointId: ids[2] })
  assert.equal(report.status, 'blocked')
  assert.deepEqual(report.candidates, [])
  assert.deepEqual(report.points[2].reasons, ['incomplete'])
  const list = await queryAssets({ ...base, group })
  assert.equal(list.status, 'partial')
  assert.equal(list.entries.filter(point => point.receipt).length, 2)
  assert.deepEqual(snapshot(ids.slice(0, 2)), before)
})

test('AC05 · 第三点确认后按确认顺序只报最旧点，具名保护、引用、现用、锁定及唯一性优先', async t => {
  const { base, save, reviews, preview, snapshot } = fixture(t)
  await save(ids[0])
  assert.deepEqual((await preview()).candidates, [])
  await save(ids[1])
  await save(ids[2])
  const before = snapshot(ids)
  const window = await preview()
  assert.equal(window.status, 'preview')
  assert.deepEqual(window.candidates, ['rp-01'])
  assert.deepEqual(window.points.map(p => p.reasons), [[], ['recent'], ['recent']])
  const protectedPoint = { id: ids[0], name: 'upgrade', release: 'owner-approval' }
  const protectedList = await preview({ protectedPoint })
  assert.deepEqual(protectedList.candidates, [])
  assert.deepEqual(protectedList.points[0].reasons, ['protected-upgrade'])
  for (const hold of ['referenced', 'in-use', 'locked', 'unique', 'writing']) {
    const result = await preview({ reviews: [{ ...reviews[0], holds: [hold] }, ...reviews.slice(1)] })
    assert.deepEqual(result.candidates, [])
    assert.ok(result.points[0].reasons.includes(hold))
  }
  for (const hold of ['writing', 'unconfirmed']) {
    const result = await preview({ reviews: [...reviews.slice(0, 2), { ...reviews[2], holds: [hold] }] })
    assert.deepEqual(result.candidates, [])
    assert.equal(result.status, 'blocked')
  }
  const reordered = reviews.map((r, index) => ({ ...r, order: [2, 1, 3][index] }))
  assert.deepEqual((await preview({ reviews: reordered })).candidates, ['rp-02'])
  assert.deepEqual((await preview({ reviews: reviews.slice(1) })).candidates, [])
  assert.deepEqual((await preview({ newPointId: ids[0] })).candidates, [])
  for (const change of [{ order: 2 }, { holds: null }, { sha256: '0'.repeat(64) }]) {
    assert.deepEqual((await preview({ reviews: [{ ...reviews[0], ...change }, ...reviews.slice(1)] })).candidates, [])
  }
  for (const change of [{ assetId: 'DB-B' }, { environment: 'stage' }, { assetType: 'other' }]) {
    assert.deepEqual((await queryAssets({ ...base, group: { ...group, ...change } })).entries, [])
  }
  assert.deepEqual(snapshot(ids), before)
})

test('AC05 · 取回完整与恢复通过分开，恢复条件、缺少证明、读回变化均影响窗口', async t => {
  const { save, request, dir, snapshot, preview, reviews } = fixture(t)
  await save(ids[0])
  await save(ids[1])
  const before = snapshot(ids.slice(0, 2))
  const third = request(ids[2])
  delete third.backup
  assert.equal((await archive(third)).reason, 'backup')
  const unknown = { dependencies: [], method: 'demo', recovery: 'unknown' }
  assert.equal((await archive({ ...third, backup: { ...unknown, recovery: 'passed' } })).reason, 'backup')
  const result = await save(ids[2], { backup: unknown })
  assert.deepEqual([result.integrity, result.retrieval, result.recovery], ['passed', 'passed', 'unknown'])
  const held = await preview()
  assert.equal(held.status, 'blocked')
  assert.deepEqual(held.candidates, [])
  assert.deepEqual(held.points[2].reasons, ['recovery'])
  assert.deepEqual((await preview({ requireRecovery: false })).candidates, ['rp-01'])
  const update = { ...reviews[2], recovery: { status: 'passed', proof: 'later-trial' } }
  const afterProof = await preview({ reviews: [...reviews.slice(0, 2), update] })
  assert.deepEqual(afterProof.candidates, ['rp-01'])
  assert.equal(afterProof.points[2].recovery, 'passed')
  assert.equal((await readAsset(third)).recovery, 'unknown')
  writeFileSync(path.join(dir(ids[2]), 'data.txt'), 'corrupt')
  const corrupt = await preview({ requireRecovery: false })
  assert.deepEqual(corrupt.candidates, [])
  assert.equal(corrupt.points[2].valid, false)
  assert.equal(corrupt.points[2].integrity, 'failed')
  assert.deepEqual(snapshot(ids.slice(0, 2)), before)
})

test('AC05 · 新恢复点实际验证失败时，即使放宽为只查取回，也不释放旧点', async t => {
  const { save, snapshot, preview } = fixture(t)
  await save(ids[0])
  await save(ids[1])
  const before = snapshot(ids.slice(0, 2))
  const result = await save(ids[2], { backup: { ...backup, recovery: 'failed', proof: 'trial-failure' } })
  assert.equal(result.recovery, 'failed')
  const report = await preview({ requireRecovery: false })
  assert.equal(report.status, 'blocked')
  assert.deepEqual(report.candidates, [])
  assert.deepEqual(snapshot(ids.slice(0, 2)), before)
})

test('AC05 · 正式证据按项目保留期单独预览，保护验收中、唯一、审计及法定材料', async t => {
  const { base } = fixture(t)
  const group = { kind: 'evidence', environment: 'dev', workId: 'EAC-01' }
  const result = await archive({
    ...base, identity: { ...group, runId: 'run-01' }, materials: [{ name: 'proof.txt', text: 'test' }],
  })
  const review = { id: 'run-01', sha256: result.receipt.sha256, retainUntil: '2001-01-01T00:00:00.000Z', holds: [] }
  const preview = changes => previewRetention({ ...base, group, reviews: [{ ...review, ...changes }] })
  assert.deepEqual((await preview()).candidates, ['run-01'])
  assert.deepEqual((await preview({ retainUntil: '2999-01-01T00:00:00.000Z' })).candidates, [])
  for (const hold of ['acceptance', 'unique', 'audit', 'legal']) {
    assert.deepEqual((await preview({ holds: [hold] })).candidates, [])
  }
  assert.deepEqual((await preview({ retainUntil: 'unknown' })).candidates, [])
})
