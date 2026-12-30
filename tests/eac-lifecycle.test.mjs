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
import { archive, createRun, previewRetention, queryAssets, readAsset } from '../supporting-library/automation/eac.mjs'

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

function runRequest({ binding, project, confirmed, rootAlias, assetStorage, worktree, version, owner }) {
  return {
    project, confirmed, rootAlias, assetStorage, worktree, version, owner, approvedMaterials: true,
    identity: { ...identity, kind: 'runs' }, directories: ['logs', 'outputs'], outputBytes: 65536,
    binding: { ...binding, formalReserve: 100000, space: { ...binding.space, available: 500000, quotaRemaining: 400000 } },
  }
}

function evidenceRequest(run, created, runSource = 'outputs/report.txt', sha256 = digest(text)) {
  const material = { name: 'report.txt', runSource, sha256 }
  return {
    ...run, identity, sourceRef: created.indexRef, limitations: ['synthetic'], materials: [material],
    binding: { ...run.binding, runIndexSha256: created.indexSha256,
      sources: { [material.name]: { approved: true, runSource, sha256 } } },
  }
}

test('EAF · 从按需批次复制获准原件，按根外回执跨树复读，原批次不参与正式查询和保留', async t => {
  const { local, root, other, dir } = fixture(t)
  const run = runRequest(local)
  const absent = cli(run.worktree, 'createRun', { ...run, directories: [], outputBytes: 0 })
  assert.deepEqual(absent, { status: 'no-assets' })
  assert.deepEqual(readdirSync(root), [])
  const created = cli(run.worktree, 'createRun', run)
  assert.equal(created.status, 'created')
  assert.equal(created.relativePath, 'runs/dev/EAC-01/run-01')
  assert.equal(created.indexRef, created.relativePath + '/index.json')
  assert.equal(created.capacity.formalReserve, run.binding.formalReserve)
  assert.ok(created.capacity.peak > run.outputBytes + run.binding.formalReserve)
  const batch = path.join(root, created.relativePath)
  const index = readFileSync(path.join(root, created.indexRef))
  assert.equal(digest(index), created.indexSha256)
  assert.equal(index.includes(root), false)
  assert.deepEqual(JSON.parse(index).identity, run.identity)
  assert.deepEqual(readdirSync(batch).sort(), ['index.json', 'logs', 'outputs'])
  writeFileSync(path.join(batch, 'logs/step.log'), 'step 1')
  writeFileSync(path.join(batch, 'outputs/report.txt'), text)
  stopped(await createRun(run), 'failed', 'conflict')
  stopped(await archive({ ...run, materials: [] }), 'failed', 'identity')
  stopped(await readAsset(run), 'failed', 'identity')
  const query = { ...run, group: { ...group, kind: 'runs' } }
  stopped(await queryAssets(query), 'failed', 'identity')
  assert.deepEqual((await previewRetention(query)).candidates, [])
  const request = evidenceRequest(run, created)
  const saved = cli(other, 'archive', request)
  assert.equal(saved.status, 'confirmed')
  const { unit, peak, manifest } = saved.capacity
  assert.equal(peak, (5 + Math.ceil(manifest / unit)) * unit)
  assert.equal(saved.manifest.runIndexSha256, created.indexSha256)
  assert.deepEqual(saved.manifest.materials, [{ ...request.materials[0], size: Buffer.byteLength(text) }])
  assert.deepEqual(readdirSync(dir).sort(), ['manifest.json', 'report.txt'])
  assert.equal(readFileSync(path.join(dir, 'report.txt'), 'utf8'), text)
  assert.deepEqual(readFileSync(path.join(root, created.indexRef)), index)
  stopped(await readAsset(request), 'failed', 'expected-digest')
  stopped(await archive(request), 'failed', 'expected-digest')
  const expectedSha256 = saved.receipt.sha256
  assert.equal((await archive({ ...request, expectedSha256 })).reused, true)
  const lookup = { ...local, worktree: other, expectedSha256 }
  renameSync(batch, batch + '-retained')
  assert.deepEqual(cli(other, 'readAsset', lookup).receipt, saved.receipt)
  stopped(await readAsset({ ...lookup, expectedSha256: '0'.repeat(64) }), 'failed', 'manifest-digest')
  const list = await queryAssets({ ...lookup, group })
  assert.equal(list.status, 'complete')
  assert.equal(list.entries[0].status, 'inspected')
  assert.equal(list.entries[0].receipt, undefined)
  const reviews = [{ id: identity.runId, sha256: expectedSha256, retainUntil: '2000-01-01T00:00:00.000Z', holds: [] }]
  assert.deepEqual((await previewRetention({ ...lookup, group, reviews })).candidates, [identity.runId])
})

test('EAF · 批次核准根、授权、目录与预算，保留正式空间，缺额或中断不接管现场', async t => {
  const { local, root } = fixture(t)
  const run = runRequest(local)
  const { binding } = run
  for (const directories of [['scripts', 'scripts'], ['../out'], ['Logs'], ['evidence'], [], null]) {
    stopped(await createRun({ ...run, directories }), 'failed', 'outputs')
  }
  stopped(await createRun({ ...run, approvedMaterials: false }), 'pending-configuration')
  stopped(await createRun({ ...run, version: '0'.repeat(40) }), 'failed', 'metadata')
  const create = changes => createRun({ ...run, binding: { ...binding, ...changes } })
  stopped(await create({ root: local.worktree }), 'failed', 'boundary')
  stopped(await create({ approved: false }), 'pending-configuration')
  stopped(await create({ space: local.binding.space }), 'pending-configuration', 'quota')
  stopped(await create({ formalReserve: undefined }), 'pending-configuration', 'formal-reserve')
  for (const key of ['available', 'quotaRemaining']) {
    const { capacity, status } = await create({ space: { ...binding.space, [key]: binding.formalReserve + run.outputBytes } })
    assert.equal(status, 'insufficient')
    assert.ok(capacity.gap > 0)
  }
  assert.deepEqual(readdirSync(root), [])
  const open = fs.open
  const fault = t.mock.method(fs, 'open', async (file, ...args) => {
    if (path.basename(file) === 'index.json' && args[0] === 'wx') throw Object.assign(Error(), { code: 'EINTR' })
    return open(file, ...args)
  })
  stopped(await createRun(run), 'interrupted')
  fault.mock.restore()
  stopped(await createRun(run), 'failed', 'conflict')
  assert.deepEqual(readdirSync(path.join(root, 'runs/dev/EAC-01/run-01')).sort(), ['logs', 'outputs'])
})

test('EAF · 只接受本项目原绑定和同批索引，拒绝改来源、改摘要、跨批和冒充原件', async t => {
  const { local, root, second, dir } = fixture(t)
  const run = runRequest(local)
  const created = await createRun(run)
  const request = evidenceRequest(run, created)
  const { binding } = request
  const index = path.join(root, created.indexRef)
  const source = path.join(root, created.relativePath, 'outputs/report.txt')
  writeFileSync(source, text)
  writeFileSync(path.join(root, created.relativePath, 'logs/report.txt'), text)
  const save = change => archive({ ...request, ...change })
  stopped(await save({ binding: { ...binding, space: local.binding.space } }), 'pending-configuration', 'quota')
  const quotaRemaining = 4 * created.capacity.unit
  const limited = await save({ binding: { ...binding, space: { ...binding.space, quotaRemaining } } })
  stopped(limited, 'insufficient')
  assert.ok(limited.capacity.materials + limited.capacity.manifest < quotaRemaining && limited.capacity.gap > 0)
  stopped(await save({ binding: { ...binding, sources: {} } }), 'pending-configuration', 'source')
  stopped(await save({ binding: { ...binding, runIndexSha256: undefined } }), 'failed', 'run-index')
  stopped(await save({ version: '0'.repeat(40) }), 'failed', 'run-context')
  for (const change of [{ project: 'Other' }, { rootAlias: 'OTHER' }]) {
    stopped(await save({ ...change, binding: { ...binding, ...change } }), 'failed', 'run-context')
  }
  stopped(await save({ identity: { ...identity, runId: 'run-02' } }), 'failed', 'run-index')
  stopped(await save({ sourceRef: 'DMG/old' }), 'failed', 'run-index')
  stopped(await save({ materials: local.materials }), 'failed', 'run-material')
  const changed = evidenceRequest(run, created, 'logs/report.txt')
  stopped(await save({ materials: changed.materials }), 'pending-configuration', 'source')
  stopped(await archive(evidenceRequest(run, created, 'outputs/report.txt', digest('wrong'))), 'failed', 'source-digest')
  for (const file of ['outputs/../logs/report.txt', 'outputs//report.txt', 'outputs/./report.txt',
    'outputs/../../run-02/report.txt', 'outputs/file:stream', 'logs\\report.txt', 'outputs/CON', 'index.json',
    'outputs/NUL.txt', 'temp/report.txt', '/tmp/report.txt', 'C:/report.txt']) {
    stopped(await archive(evidenceRequest(run, created, file)), 'failed', 'run-material')
  }
  stopped(await archive(evidenceRequest(run, created, 'outputs/Report.txt')), 'failed', 'run-path')
  const alias = { approved: true, path: source, version: local.version, sha256: digest(text) }
  for (const entry of [{ source: 'report' }, { reference: 'report', version: local.version, sha256: digest(text) }]) {
    stopped(await archive({ ...local, binding: { ...local.binding, sources: { report: alias } },
      materials: [{ name: 'report.txt', ...entry }] }), 'failed', 'source-overlap')
  }
  const copy = path.join(second, created.relativePath)
  mkdirSync(path.join(copy, 'outputs'), { recursive: true })
  writeFileSync(path.join(copy, 'index.json'), readFileSync(index))
  writeFileSync(path.join(copy, 'outputs/report.txt'), text)
  stopped(await save({ binding: { ...binding, root: second } }), 'failed', 'run-context')
  assert.equal(existsSync(path.join(second, 'evidence')), false)
  writeFileSync(index, readFileSync(index, 'utf8') + ' ')
  stopped(await archive(request), 'failed', 'run-index')
  assert.equal(existsSync(dir), false)
  assert.equal(readFileSync(source, 'utf8'), text)
})

test('EAF · 联接点、材料和索引硬链接不能用作同批来源，失败不写正式目录', async t => {
  const { local, root, dir, source, pending } = fixture(t)
  const run = runRequest(local)
  const created = await createRun(run)
  const batch = path.join(root, created.relativePath)
  symlinkSync(pending, path.join(batch, 'outputs/alias'), 'junction')
  stopped(await archive(evidenceRequest(run, created, 'outputs/alias/report.txt')), 'failed', 'unsafe-path')
  linkSync(source, path.join(batch, 'outputs/report.txt'))
  stopped(await archive(evidenceRequest(run, created)), 'failed', 'unsafe-path')
  linkSync(path.join(root, created.indexRef), path.join(batch, 'logs/copied-index'))
  stopped(await archive(evidenceRequest(run, created)), 'failed', 'unsafe-path')
  assert.equal(existsSync(dir), false)
  assert.equal(readFileSync(source, 'utf8'), text)
})

test('EAF R1 · 建批前及预检后都拒绝配对证据占用、残件和大小写碰撞', async t => {
  const { local, root, dir } = fixture(t)
  const run = runRequest(local)
  const saved = await archive(local)
  assert.equal(saved.status, 'confirmed')
  const create = runId => createRun({ ...run, identity: { ...run.identity, runId } })
  const parent = path.dirname(dir)
  const partial = path.join(parent, 'run-02')
  mkdirSync(partial)
  writeFileSync(path.join(partial, 'partial.txt'), 'keep')
  stopped(await create('run-01'), 'failed', 'conflict')
  stopped(await create('run-02'), 'failed', 'conflict')
  stopped(await create('RUN-02'), 'failed', 'boundary')
  const statfs = fs.statfs
  const late = path.join(parent, 'run-03')
  t.mock.method(fs, 'statfs', async (...args) => {
    const space = await statfs(...args)
    mkdirSync(late)
    return space
  })
  stopped(await create('run-03'), 'failed', 'conflict')
  assert.equal(existsSync(path.join(root, 'runs')), false)
  assert.deepEqual((await readAsset({ ...local, expectedSha256: saved.receipt.sha256 })).receipt, saved.receipt)
  assert.equal(readFileSync(path.join(partial, 'partial.txt'), 'utf8'), 'keep')
  assert.deepEqual(readdirSync(late), [])
})

test('EAF R2 · 基线清单的根外来源与新索引同名仍可原样复用，新批次拒绝合成正文', async t => {
  const { local, root, dir } = fixture(t)
  const sourceRef = 'runs/dev/EAC-01/run-01/index.json'
  stopped(await archive({ ...local, sourceRef }), 'failed')
  assert.deepEqual(readdirSync(root), [])
  // 按 #59 基线 schema 1 构造已封存原件，避免由待测的 archive 自行生成历史对象。
  const { project, rootAlias, assetStorage, version, owner, limitations } = local
  const material = { name: 'report.txt', source: 'report' }
  const raw = JSON.stringify({
    schema: 1, project, rootAlias, assetStorage, simulated: false, identity, version, owner, sourceRef,
    limitations, createdAt: '2026-01-01T00:00:00.000Z',
    materials: [{ ...material, size: Buffer.byteLength(text), sha256: digest(text) }],
    status: 'sealed', integrity: 'sha256', readback: 'reopen-and-compare',
  }) + '\n'
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, material.name), text)
  const file = path.join(dir, 'manifest.json')
  writeFileSync(file, raw)
  const before = statSync(file).mtimeMs
  const legacy = { ...local, sourceRef, materials: [material] }
  for (const expectedSha256 of [undefined, digest(raw)]) {
    const result = await archive({ ...legacy, expectedSha256 })
    assert.equal(result.reused, true)
    assert.equal(result.receipt.sha256, digest(raw))
  }
  stopped(await archive({ ...legacy, expectedSha256: '0'.repeat(64) }), 'failed', 'manifest-digest')
  stopped(await archive({ ...local, sourceRef }), 'failed')
  assert.equal(readFileSync(file, 'utf8'), raw)
  assert.equal(statSync(file).mtimeMs, before)
  assert.equal(existsSync(path.join(root, 'runs')), false)
})

test('EAF R2 · 已建批次不能改走根外复制、引用或合成正文抢占正式目录', async t => {
  const { local, root, dir, home } = fixture(t)
  const run = runRequest(local)
  const created = await createRun(run)
  const original = path.join(root, created.relativePath, 'outputs/report.txt')
  writeFileSync(original, text)
  const source = path.join(home, 'stable.txt')
  writeFileSync(source, text)
  const alias = { approved: true, path: source, version: local.version, sha256: digest(text) }
  const binding = { ...local.binding, sources: { report: alias } }
  for (const entry of [{ source: 'report' }, { reference: 'report', version: local.version, sha256: digest(text) }, { text }]) {
    const materials = [{ name: 'report.txt', ...entry }]
    stopped(await archive({ ...local, binding, materials }), 'failed', 'conflict')
    stopped(await archive({ ...local, binding, materials, sourceRef: created.indexRef }), 'failed')
  }
  assert.equal(existsSync(dir), false)
  assert.equal(readFileSync(original, 'utf8'), text)
  assert.equal((await archive(evidenceRequest(run, created))).status, 'confirmed')
})

test('EAF R3 · 已核真实公共目录的等价写法共享同批绑定，换库仍拒绝', async t => {
  const { local, root, other } = fixture(t)
  const run = runRequest(local)
  const created = await createRun(run)
  writeFileSync(path.join(root, created.relativePath, 'outputs/report.txt'), text)
  const input = evidenceRequest(run, created)
  const { commonDir } = input.binding
  const save = (commonDir, expectedSha256) => archive({
    ...input, worktree: other, expectedSha256, binding: { ...input.binding, commonDir },
  })
  stopped(await save(root), 'failed', 'repository')
  const result = await save(commonDir + path.sep)
  assert.equal(result.status, 'confirmed')
  const retry = await save(commonDir.replaceAll('\\', '/'), result.receipt.sha256)
  assert.equal(retry.reused, true)
  assert.deepEqual(retry.receipt, result.receipt)
})

test('EAF · 旧 runs 引用沿用根外来源和原回执，不按新索引解析', async t => {
  const { local, remote } = fixture(t)
  for (const site of [local, remote]) {
    const legacy = { ...site, sourceRef: 'runs/EAC-01/dev/run-01/index.json',
      materials: [{ name: 'report.txt', source: 'report' }] }
    const result = await archive(legacy)
    assert.equal(result.status, site === local ? 'confirmed' : 'simulated-confirmed')
    assert.equal(result.manifest.sourceRef, legacy.sourceRef)
    assert.equal(result.manifest.runIndexSha256, undefined)
    assert.equal((await archive(legacy)).reused, true)
    assert.deepEqual((await readAsset(legacy)).receipt, result.receipt)
    assert.equal(existsSync(path.join(site.binding.root, 'runs')), false)
  }
})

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
