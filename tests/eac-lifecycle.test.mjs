import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync,
  renameSync, rmSync, statSync, symlinkSync, writeFileSync,
} from 'node:fs'
import fs from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { archive, queryAssets, readAsset } from '../supporting-library/automation/eac.mjs'

const tool = fileURLToPath(new URL('../supporting-library/automation/eac.mjs', import.meta.url))
const group = { kind: 'evidence', environment: 'dev', workId: 'EAC-01' }
const identity = { ...group, runId: 'run-01' }
const relativePath = 'evidence/dev/EAC-01/run-01'
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const text = '合成报告\n'

function fixture(t) {
  const temp = realpathSync.native(tmpdir())
  const home = mkdtempSync(path.join(temp, 'eac-lifecycle-'))
  t.after(() => {
    assert.equal(realpathSync.native(home), home)
    assert.equal(path.dirname(home), temp)
    if (process.env.SPE_EAC_KEEP_FIXTURES !== '1') rmSync(home, { recursive: true })
  })
  const env = {
    HOME: home, USERPROFILE: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(home, 'empty'),
    GIT_AUTHOR_NAME: 'Fixture', GIT_COMMITTER_NAME: 'Fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid',
    GIT_COMMITTER_EMAIL: 'fixture@example.invalid', GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0',
  }
  function git(cwd, ...args) {
    const result = spawnSync('git', args, { cwd, env, encoding: 'utf8', timeout: 15000 })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.trimEnd()
  }
  const worktree = path.join(home, 'project')
  const other = path.join(home, 'second')
  git(home, 'init', '-q', '--template=', worktree)
  git(worktree, 'commit', '-qm', 'synthetic', '--allow-empty')
  git(worktree, 'worktree', 'add', '-q', '-b', 'trial', other)
  const root = path.join(home, 'assets')
  const second = path.join(home, 'simulated')
  const pending = path.join(home, 'pending')
  for (const dir of [root, second, pending]) mkdirSync(dir)
  const source = path.join(pending, 'report.txt')
  writeFileSync(source, text, { flag: 'wx' })
  const site = { project: 'Fixture', assetStorage: 'local', rootAlias: 'ASSETS-A' }
  const binding = {
    ...site, approved: true, root, commonDir: path.join(worktree, '.git'), pendingRemoval: [pending],
    sources: { report: { approved: true, path: source } },
    space: { available: 30000, reserve: 1000, staging: 0, verification: 0 },
  }
  const local = {
    ...site, confirmed: true, worktree, binding, identity, version: git(worktree, 'rev-parse', 'HEAD'),
    owner: 'Tester', sourceRef: 'DMG/EAC-01/dev/run-01/index.json', limitations: ['synthetic'],
    approvedMaterials: true, materials: [{ name: 'report.txt', text }],
  }
  const remoteSite = { assetStorage: 'remote', rootAlias: 'ASSETS-B' }
  const remote = {
    ...local, ...remoteSite, materials: [{ name: 'report.txt', source: 'report' }],
    binding: { ...binding, ...remoteSite, root: second, simulated: true, localRoot: root },
  }
  return {
    local, remote, source, home, other, root, second, pending, git,
    dir: path.join(root, relativePath), simulated: path.join(second, relativePath),
  }
}

function cli(cwd, action, input, exit = 0) {
  const r = spawnSync(process.execPath, [tool, action], {
    cwd, input: JSON.stringify(input), encoding: 'utf8', timeout: 30000,
  })
  assert.equal(r.status, exit, r.stderr + r.stdout)
  assert.equal(r.stderr, '')
  return JSON.parse(r.stdout)
}

function stopped(result, status, reason) {
  assert.equal(result.status, status, JSON.stringify(result))
  if (reason) assert.equal(result.reason, reason)
  assert.equal(result.receipt, undefined)
}

test('AC03 · CLI 直接生成，DMG 只留回执，换工作树按身份与摘要核对，组查询从清单派生', t => {
  const { local, dir, other, home, git, root } = fixture(t)
  const result = cli(local.worktree, 'archive', local)
  assert.equal(result.status, 'confirmed')
  assert.deepEqual(readdirSync(dir).sort(), ['manifest.json', 'report.txt'])
  const manifest = readFileSync(path.join(dir, 'manifest.json'))
  assert.equal(result.capacity.manifest, manifest.length)
  assert.equal(result.capacity.materials, Buffer.byteLength(text))
  assert.deepEqual(result.manifest.materials, [{ name: 'report.txt', size: Buffer.byteLength(text), sha256: digest(text) }])
  assert.equal(result.manifest.sourceRef, local.sourceRef)
  assert.equal(result.manifest.version, local.version)
  assert.equal(manifest.includes(home), false)
  assert.deepEqual(result.receipt, {
    rootAlias: local.rootAlias, relativePath: relativePath + '/manifest.json', sha256: digest(manifest), status: 'confirmed',
  })
  const index = path.join(home, local.sourceRef)
  mkdirSync(path.dirname(index), { recursive: true })
  writeFileSync(index, JSON.stringify(result.receipt), { flag: 'wx' })
  const receipt = JSON.parse(readFileSync(index))
  assert.equal(digest(readFileSync(path.join(root, receipt.relativePath))), receipt.sha256)
  const lookup = { ...local, worktree: other, expectedSha256: receipt.sha256 }
  delete lookup.materials
  delete lookup.binding.space
  assert.deepEqual(cli(other, 'readAsset', lookup).manifest, result.manifest)
  const list = cli(other, 'queryAssets', { ...lookup, group })
  assert.equal(list.status, 'complete')
  assert.deepEqual(list.entries.map(r => r.id), ['run-01'])
  assert.deepEqual(list.entries[0].receipt, receipt)
  for (const tree of [local.worktree, other]) assert.equal(git(tree, 'status', '--porcelain'), '')
})

test('AC03 · 从获准来源封存，多件逐项复查。重复核验、重名冲突和大小写碰撞均不改首次原件', async t => {
  const { local, dir, source } = fixture(t)
  local.materials.push({ name: 'source.txt', source: 'report' })
  const result = await archive(local)
  assert.equal(result.status, 'confirmed')
  const m = path.join(dir, 'manifest.json')
  const before = statSync(m).mtimeMs
  assert.equal((await archive(local)).reused, true)
  stopped(await archive({ ...local, version: 'other' }), 'failed', 'conflict')
  stopped(await archive({ ...local, materials: [{ name: 'report.txt', text: 'different' }] }), 'failed', 'conflict')
  stopped(await archive({ ...local, identity: { ...identity, runId: 'RUN-01' } }), 'failed', 'boundary')
  assert.equal(statSync(m).mtimeMs, before)
  assert.equal(digest(readFileSync(m)), result.receipt.sha256)
  assert.equal(readFileSync(path.join(dir, 'source.txt'), 'utf8'), text)
  assert.equal(readFileSync(source, 'utf8'), text)
})

test('AC03 · 无绑定、确认或审批，跨项目，缺失排除区，混合身份与非法文件名均无写入', async t => {
  const { local, root } = fixture(t)
  const binding = local.binding
  for (const change of [
    { binding: undefined, root }, { confirmed: false }, { approvedMaterials: false }, { rootAlias: 'OTHER' },
    { project: 'OTHER' }, { binding: { ...binding, approved: false } }, { binding: { ...binding, pendingRemoval: null } },
  ]) stopped(await archive({ ...local, ...change }), 'pending-configuration')
  for (const rootAlias of ['bad.alias', '_leading', 'x'.repeat(65)]) {
    stopped(await archive({ ...local, rootAlias, binding: { ...binding, rootAlias } }), 'pending-configuration')
  }
  for (const runId of ['../out', 'CON', 'D:/root', 'a\\b', 'foo.']) {
    stopped(await archive({ ...local, identity: { ...identity, runId } }), 'failed', 'identity')
  }
  stopped(await archive({ ...local, identity: { ...identity, assetId: 'other' } }), 'failed', 'identity')
  for (const name of ['../leak', 'D:leak', 'MANIFEST.JSON', 'con.txt', 'NUL', 'foo.', 'REPORT.txt']) {
    stopped(await archive({ ...local, materials: [...local.materials, { name, text }] }), 'failed', 'name')
  }
  assert.deepEqual(readdirSync(root), [])
  const rootAlias = 'A_-' + 'x'.repeat(61)
  assert.equal((await archive({ ...local, rootAlias, binding: { ...binding, rootAlias } })).status, 'confirmed')
})

test('EAP AC03–04 · 未核定的根不写入，获批替代根可复用且不迁移旧批次', async t => {
  const { local, home, root, other } = fixture(t)
  const old = await archive(local)
  assert.equal(old.status, 'confirmed')
  const candidate = path.join(home, 'candidate')
  mkdirSync(candidate)
  const next = { ...local, rootAlias: 'NEW-A', identity: { ...identity, runId: 'run-02' } }
  const binding = { ...local.binding, rootAlias: next.rootAlias, root: candidate }
  stopped(await archive({ ...next, binding, worktree: undefined }), 'pending-configuration', 'binding')
  // 合成核定记录由项目侧提供。EAC 只接收批准结果，不读取主机权限。
  const reviews = [
    { rootWritable: true, parentCanDelete: true, parentCanReplace: false },
    { rootWritable: true, parentCanDelete: false, parentCanReplace: true },
    { rootWritable: true, parentCanDelete: undefined, parentCanReplace: false },
    { rootWritable: true, parentCanDelete: false, parentCanReplace: undefined },
    { rootWritable: undefined, parentCanDelete: false, parentCanReplace: false },
  ]
  const cleared = review => review.rootWritable === true && review.parentCanDelete === false && review.parentCanReplace === false
  for (const review of reviews) {
    stopped(await archive({ ...next, binding: { ...binding, approved: cleared(review) } }), 'pending-configuration', 'binding')
    assert.deepEqual(readdirSync(candidate), [])
  }
  const alternative = path.join(home, 'approved', 'archive')
  mkdirSync(alternative, { recursive: true })
  const approved = cleared({ rootWritable: true, parentCanDelete: false, parentCanReplace: false })
  const request = { ...next, binding: { ...binding, root: alternative, approved } }
  const saved = await archive(request)
  assert.equal(saved.receipt.rootAlias, next.rootAlias)
  assert.equal((await archive(request)).reused, true)
  assert.deepEqual(readdirSync(candidate), [])
  assert.equal(existsSync(path.join(alternative, old.receipt.relativePath)), false)
  assert.equal(existsSync(path.join(root, saved.receipt.relativePath)), false)
  const checked = await readAsset({ ...local, worktree: other, expectedSha256: old.receipt.sha256 })
  assert.deepEqual(checked.receipt, old.receipt)
})

// 合成项目的审批输入，非 EAC 权限探测。实际提问次数由独立验收从目标入口取证。
test('ERA AC01–06 · 新根一次决定跨工作复用，变更或失效不能沿用，逐批检查不变', async t => {
  const { local, root, other, home } = fixture(t)
  const scope = {
    project: local.project, rootId: 'volume-a/root-1', parentId: 'volume-a/parent-1',
    rootAccess: 'maintainers', parentAccess: 'group-a', canDelete: true, canReplace: false,
    responsible: 'team-a', use: 'dev-evidence',
  }
  const record = path.join(home, 'project-review.json')
  const previous = path.join(home, 'previous-batch.json')
  const old = JSON.stringify({ scope, level: 'batch', status: 'accepted', by: scope.responsible })
  writeFileSync(previous, old, { flag: 'wx' })
  let current = previous
  const read = () => JSON.parse(readFileSync(current))
  function save(review) {
    writeFileSync(record, JSON.stringify(review))
    current = record
  }

  // 项目侧的合成核定。待办和决定从根外重读，只有核定结果传入 EAC。
  const prompts = []
  function assess(workId, {
    review = read(), facts = scope, evidence = 'verified', platformAllows = true,
    rootAuthorized = true, keepRoot = false, answer,
  } = {}) {
    if (evidence !== 'verified') return 'verify-evidence'
    if ([facts.rootAccess, facts.parentAccess].includes('unknown') ||
        typeof facts.canDelete !== 'boolean' || typeof facts.canReplace !== 'boolean') return 'unknown'
    if (!rootAuthorized) return 'unauthorized-root'
    if (!platformAllows) return 'forbidden'
    if (!facts.canDelete && !facts.canReplace) {
      save({ ...review, status: 'resolved' })
      return 'ordinary'
    }
    if (review.level !== 'root' || review.status === 'resolved') {
      save({ level: 'root', scope: facts, alternative: 'SAFE-ROOT', status: 'suggested' })
      return 'suggested'
    }
    if (Object.keys(scope).some(key => review.scope[key] !== facts[key])) return 'changed'
    if (review.status === 'suggested' && keepRoot) {
      prompts.push(workId)
      save({ ...review, status: 'pending' })
      return 'pending'
    }
    if (review.status === 'pending' && answer?.accept === true) {
      if (answer.by !== facts.responsible) return 'unauthorized-acceptor'
      save({ ...review, status: 'accepted', by: answer.by, ref: answer.ref })
      return 'accepted'
    }
    if (review.status !== 'accepted') return 'stop-' + review.status
    return review.by === facts.responsible ? 'reuse' : 'unauthorized-acceptor'
  }

  function request(workId, expected, options) {
    const step = assess(workId, options)
    assert.equal(step, expected, workId)
    const approved = ['ordinary', 'accepted', 'reuse'].includes(step)
    return {
      ...local, identity: { ...identity, workId }, sourceRef: workId + '/index.json',
      binding: { ...local.binding, approved },
    }
  }
  async function blocked(workId, expected, options) {
    const inventory = () => readdirSync(root, { recursive: true }).sort()
    const before = inventory()
    stopped(await archive(request(workId, expected, options)), 'pending-configuration', 'binding')
    assert.deepEqual(inventory(), before, expected)
  }
  const receipts = []
  async function confirmed(workId, expected, options, worktree = local.worktree) {
    const input = request(workId, expected, options)
    const result = await archive({ ...input, worktree })
    assert.equal(result.status, 'confirmed')
    assert.equal(result.reused, false)
    assert.equal(result.capacity.status, 'sufficient')
    assert.equal(result.receipt.relativePath, 'evidence/dev/' + workId + '/run-01/manifest.json')
    assert.equal(JSON.stringify(result.manifest).includes('decision-'), false)
    receipts.push({ id: input.identity, receipt: result.receipt })
  }

  // 单批许可不能升格。先建议安全位置，仍选原根时仅向有权负责人询问一次。
  const answer = { by: scope.responsible, accept: true, ref: 'decision-1' }
  await blocked('ERA-A', 'suggested')
  assert.equal(read().alternative, 'SAFE-ROOT')
  await blocked('ERA-A', 'stop-suggested', { answer })
  await blocked('ERA-A', 'forbidden', { keepRoot: true, platformAllows: false })
  assert.deepEqual(prompts, [])
  await blocked('ERA-A', 'pending', { keepRoot: true })
  await blocked('ERA-A', 'stop-pending', { answer: { by: scope.responsible } })
  await blocked('ERA-A', 'unauthorized-acceptor', { answer: { ...answer, by: 'other' } })
  await blocked('ERA-A', 'forbidden', { platformAllows: false, answer })
  assert.equal(read().status, 'pending')
  await confirmed('ERA-A', 'accepted', { answer })
  await confirmed('ERA-B', 'reuse', {}, other)
  assert.deepEqual(prompts, ['ERA-A'])
  const review = read()
  assert.equal(review.ref, answer.ref)

  for (const change of [
    { project: 'Other' }, { rootId: 'volume-b/root-2' }, { rootId: 'volume-a/rebuilt' },
    { parentId: 'volume-a/new-parent' }, { rootAccess: 'team-b' }, { parentAccess: 'group-b' },
    { canReplace: true }, { responsible: 'team-b' }, { use: 'prod-evidence' },
  ]) await blocked('ERA-C', 'changed', { facts: { ...scope, ...change } })

  // 各负例独立改变一项，换工作重试也不能放行或催问。
  for (const [reason, options] of [
    ['unknown', { facts: { ...scope, rootAccess: 'unknown' } }],
    ['unknown', { facts: { ...scope, parentAccess: 'unknown' } }],
    ['unknown', { facts: { ...scope, canDelete: undefined } }],
    ['unknown', { facts: { ...scope, canReplace: undefined } }],
    ['verify-evidence', { evidence: 'missing' }], ['verify-evidence', { evidence: 'conflict' }],
    ['forbidden', { platformAllows: false }], ['unauthorized-root', { rootAuthorized: false }],
    ['unauthorized-acceptor', { review: { ...review, by: 'other' } }],
    ...['pending', 'rejected', 'revoked', 'expired'].map(status => ['stop-' + status, { review: { ...review, status } }]),
  ]) {
    for (const id of ['ERA-C', 'ERA-D']) await blocked(id, reason, options)
  }
  assert.deepEqual(prompts, ['ERA-A'])
  assert.deepEqual(read(), review)
  const candidate = request('ERA-C', 'reuse')
  stopped(await archive({ ...candidate, approvedMaterials: false }), 'pending-configuration', 'approval')
  const space = { ...candidate.binding.space, quotaRemaining: 0 }
  stopped(await archive({ ...candidate, binding: { ...candidate.binding, space } }), 'insufficient', 'capacity')
  assert.equal(existsSync(path.join(root, 'evidence/dev/ERA-C')), false)
  await confirmed('ERA-C', 'reuse', { evidence: 'verified' })

  // 风险消除后普通核定。原事实完全重现时也须另作决定。
  await confirmed('ERA-D', 'ordinary', { facts: { ...scope, canDelete: false } })
  assert.equal(read().status, 'resolved')
  await blocked('ERA-E', 'suggested')
  assert.deepEqual(prompts, ['ERA-A'])
  await blocked('ERA-E', 'pending', { keepRoot: true })
  await confirmed('ERA-E', 'accepted', { answer: { ...answer, ref: 'decision-2' } })
  assert.equal(read().ref, 'decision-2')
  assert.deepEqual(prompts, ['ERA-A', 'ERA-E'])
  assert.equal(readFileSync(previous, 'utf8'), old)
  for (const { id, receipt } of receipts) {
    const checked = await readAsset({ ...local, worktree: other, identity: id, expectedSha256: receipt.sha256 })
    assert.deepEqual(checked.receipt, receipt)
    assert.equal(checked.integrity, 'passed')
    assert.equal(checked.retrieval, 'passed')
  }
})

test('AC03 · 工作树、关联树、Git 区、待回收区及其祖先，路径联接和网络路径都拒绝', async t => {
  const { local, home, other, pending, root, git } = fixture(t)
  const gitDir = git(other, 'rev-parse', '--absolute-git-dir')
  for (const forbidden of [local.worktree, other, gitDir, local.binding.commonDir, pending, home]) {
    const binding = { ...local.binding, root: forbidden }
    stopped(await archive({ ...local, binding }), 'failed', 'boundary')
    assert.equal(existsSync(path.join(forbidden, 'evidence')), false)
  }
  for (const file of ['//example.invalid/share', '\\\\example.invalid\\share', 'relative']) {
    stopped(await archive({ ...local, binding: { ...local.binding, root: file } }), 'failed', 'local-path')
  }
  stopped(await archive({ ...local, binding: { ...local.binding, commonDir: other } }), 'failed', 'repository')
  symlinkSync(pending, path.join(root, 'evidence'), 'junction')
  stopped(await archive(local), 'failed', 'boundary')
  stopped(await queryAssets({ ...local, group }), 'failed', 'boundary')
  assert.deepEqual(readdirSync(pending), ['report.txt'])
})

test('AC03 · 缺件、等长篡改、错误大小、硬链接、额外文件和清单越界均不能读回', async t => {
  const { local, dir, source, home } = fixture(t)
  const first = await archive(local)
  assert.equal(first.status, 'confirmed')
  const original = path.join(dir, 'report.txt')
  const saved = path.join(home, 'saved.txt')
  renameSync(original, saved)
  stopped(await readAsset(local), 'failed', 'missing')
  writeFileSync(original, Buffer.alloc(Buffer.byteLength(text)))
  stopped(await readAsset(local), 'failed', 'digest')
  writeFileSync(original, 'short')
  stopped(await readAsset(local), 'failed', 'size')
  renameSync(original, path.join(home, 'corrupt.txt'))
  linkSync(source, original)
  stopped(await readAsset(local), 'failed', 'unsafe-path')
  renameSync(original, path.join(home, 'link.txt'))
  renameSync(saved, original)
  const extra = path.join(dir, 'extra')
  writeFileSync(extra, 'extra')
  stopped(await readAsset(local), 'failed', 'inventory')
  renameSync(extra, path.join(home, 'extra'))
  const m = path.join(dir, 'manifest.json')
  const tamper = change => writeFileSync(m, JSON.stringify({ ...first.manifest, ...change }))
  tamper({ project: 'OTHER' })
  stopped(await readAsset(local), 'failed', 'manifest-context')
  tamper({ identity: { ...identity, runId: 'run-02' } })
  stopped(await readAsset(local), 'failed', 'manifest-context')
  tamper({ materials: [{ ...first.manifest.materials[0], name: '../../report.txt' }] })
  stopped(await readAsset(local), 'failed', 'name')
  tamper({ owner: 'OTHER' })
  stopped(await readAsset({ ...local, expectedSha256: first.receipt.sha256 }), 'failed', 'manifest-digest')
  assert.equal(readFileSync(original, 'utf8'), text)
})

test('AC03 · 并发占用不接管，半成品不补写，读回前联接点替换会中止', async t => {
  const { local, dir, home, pending } = fixture(t)
  const mkdir = fs.mkdir
  const race = t.mock.method(fs, 'mkdir', async (file, options) => {
    if (file === dir) {
      mkdirSync(dir)
      writeFileSync(path.join(dir, 'first'), 'first')
    }
    return mkdir(file, options)
  })
  stopped(await archive(local), 'failed', 'conflict')
  race.mock.restore()
  stopped(await archive(local), 'interrupted', 'incomplete')
  assert.deepEqual(readdirSync(dir), ['first'])
  renameSync(dir, path.join(home, 'first'))
  assert.equal((await archive(local)).status, 'confirmed')
  renameSync(dir, path.join(home, 'original'))
  symlinkSync(pending, dir, 'junction')
  stopped(await readAsset(local), 'failed', 'boundary')
  stopped(await archive(local), 'failed', 'boundary')
  assert.deepEqual(readdirSync(pending), ['report.txt'])
})

test('AC04 · 模拟根未配置、重叠、不可用、缺少来源或以正文代替来源时，均无成功回执', async t => {
  const { remote, root, second, home, source } = fixture(t)
  const binding = remote.binding
  for (const changes of [{ simulated: false }, { localRoot: null }, { sources: {} }]) {
    stopped(await archive({ ...remote, binding: { ...binding, ...changes } }), 'pending-configuration')
  }
  stopped(await archive({ ...remote, binding: { ...binding, root } }), 'failed', 'boundary')
  stopped(await archive({ ...remote, binding: { ...binding, root: path.join(home, 'absent') } }), 'pending-archive')
  stopped(await archive({ ...remote, materials: [{ name: 'report.txt', text }] }), 'failed', 'material')
  stopped(cli(remote.worktree, 'readAsset', remote, 1), 'pending-archive', 'absent')
  assert.deepEqual(readdirSync(second), [])
  assert.equal(readFileSync(source, 'utf8'), text)
})

test('AC04 · 独占写入后中断或结果未知，来源、已写部分和旧批次均保留', async t => {
  const { remote, source, simulated } = fixture(t)
  const first = await archive(remote)
  assert.equal(first.status, 'simulated-confirmed')
  const open = fs.open
  for (const [code, status] of [['EINTR', 'interrupted'], ['EIO', 'unknown']]) {
    const next = { ...remote, identity: { ...identity, runId: code } }
    const fault = t.mock.method(fs, 'open', async (file, ...args) => {
      if (path.basename(file) === 'manifest.json' && args[0] === 'wx') throw Object.assign(Error(), { code })
      return open(file, ...args)
    })
    stopped(await archive(next), status)
    fault.mock.restore()
    const partial = path.join(path.dirname(simulated), code)
    const original = path.join(partial, 'report.txt')
    const before = statSync(original).mtimeMs
    stopped(await archive(next), 'interrupted', 'incomplete')
    assert.deepEqual(readdirSync(partial), ['report.txt'])
    assert.equal(statSync(original).mtimeMs, before)
    assert.equal(readFileSync(original, 'utf8'), text)
    assert.equal(readFileSync(source, 'utf8'), text)
    assert.deepEqual((await readAsset(remote)).receipt, first.receipt)
  }
  const list = await queryAssets({ ...remote, group })
  assert.equal(list.status, 'partial')
  assert.equal(list.entries.filter(entry => entry.receipt).length, 1)
})

for (const storage of ['local', 'remote']) {
  for (const code of ['EINTR', 'AbortError', 'EIO']) {
    test('B2 · ' + storage + ' 清单落盘后目录读取 ' + code + '，换树读回再复用', async t => {
      const project = fixture(t)
      const base = project[storage]
      const { root } = base.binding
      const expected = storage === 'local' ? 'confirmed' : 'simulated-confirmed'
      const request = restorePointId => ({
        ...base, identity: { kind: 'backups', environment: 'dev', assetType: 'database', assetId: 'DB-A', restorePointId },
        materials: [{ name: 'report.txt', source: 'report' }],
        backup: { method: 'demo', dependencies: [], recovery: 'passed', proof: 'trial-pass' },
      })
      const directory = id => path.join(root, 'backups/dev/database/DB-A', id)
      const snapshot = id => readdirSync(directory(id)).sort().map(name => {
        const file = path.join(directory(id), name)
        return [name, digest(readFileSync(file)), statSync(file).mtimeMs]
      })
      const old = ['rp-01', 'rp-02']
      for (const id of old) assert.equal((await archive(request(id))).status, expected)
      const before = old.map(snapshot)
      const input = request('rp-03')
      const manifest = path.join(directory('rp-03'), 'manifest.json')
      const readdir = fs.readdir
      let hits = 0
      let sha256
      const fault = t.mock.method(fs, 'readdir', async (file, ...args) => {
        if (!hits && file === root && existsSync(manifest) && statSync(manifest).size > 0) {
          hits++
          sha256 = digest(readFileSync(manifest))
          const error = Error('synthetic fault at ' + file)
          if (code === 'AbortError') error.name = code
          else error.code = code
          throw error
        }
        return readdir(file, ...args)
      })
      // 共享解析器使用具名导入。注入和还原都要同步 Node 内置模块导出。
      syncBuiltinESMExports()
      let result
      try {
        result = await archive(input)
      } finally {
        fault.mock.restore()
        syncBuiltinESMExports()
      }
      assert.equal(hits, 1)
      if (code === 'EIO') stopped(result, 'unknown', 'io')
      else stopped(result, 'interrupted', 'interrupted')
      assert.ok(!JSON.stringify(result).includes(path.basename(project.home)))
      assert.deepEqual(old.map(snapshot), before)
      assert.equal(readFileSync(project.source, 'utf8'), text)
      const written = snapshot('rp-03')
      const checked = await readAsset({ ...input, worktree: project.other, expectedSha256: sha256 })
      assert.equal(checked.status, expected)
      assert.equal(checked.receipt.sha256, sha256)
      const retry = await archive(input)
      assert.equal(retry.reused, true)
      assert.deepEqual(retry.receipt, checked.receipt)
      assert.deepEqual(snapshot('rp-03'), written)
      assert.deepEqual(old.map(snapshot), before)
      assert.equal(readFileSync(project.source, 'utf8'), text)
    })
  }
}

test('AC04 · 传交后、独立读回前目标被篡改，首试与重试均不确认', async t => {
  const { remote, source, simulated } = fixture(t)
  const open = fs.open
  let manifestReads = 0
  t.mock.method(fs, 'open', async (file, ...args) => {
    if (path.basename(file) === 'manifest.json' && args[0] === 'r' && ++manifestReads === 2) {
      writeFileSync(path.join(simulated, 'report.txt'), Buffer.alloc(Buffer.byteLength(text)))
    }
    return open(file, ...args)
  })
  stopped(await archive(remote), 'failed', 'digest')
  stopped(await archive(remote), 'failed', 'digest')
  assert.equal(readFileSync(source, 'utf8'), text)
  assert.equal(manifestReads, 3)
})

test('AC04 · 模拟传交与 Local 路径和内容一致，只标模拟确认，重复不改，独立 CLI 核验', async t => {
  const { local, remote, source, simulated, other, dir } = fixture(t)
  const confirmed = await archive(local)
  const result = await archive(remote)
  assert.equal(result.status, 'simulated-confirmed')
  assert.equal(result.manifest.simulated, true)
  assert.equal(result.receipt.relativePath, confirmed.receipt.relativePath)
  assert.notEqual(result.receipt.rootAlias, confirmed.receipt.rootAlias)
  const material = path.join(simulated, 'report.txt')
  assert.deepEqual(readFileSync(material), readFileSync(path.join(dir, 'report.txt')))
  const before = statSync(material).mtimeMs
  const repeated = await archive(remote)
  assert.deepEqual(repeated.receipt, result.receipt)
  assert.equal(repeated.reused, true)
  assert.equal(statSync(material).mtimeMs, before)
  assert.equal(readFileSync(source, 'utf8'), text)
  const read = { ...remote, worktree: other, expectedSha256: result.receipt.sha256 }
  stopped(cli(other, 'readAsset', { ...read, expectedSha256: '0'.repeat(64) }, 1), 'failed', 'manifest-digest')
  delete read.binding.sources
  const verified = cli(other, 'readAsset', read)
  assert.equal(verified.status, 'simulated-confirmed')
  assert.deepEqual(verified.receipt, result.receipt)
  assert.equal(JSON.stringify(verified).includes(source), false)
})
