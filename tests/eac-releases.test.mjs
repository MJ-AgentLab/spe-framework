import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { closeSync, cpSync, linkSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, realpathSync,
  renameSync, rmSync, statSync, symlinkSync, writeFileSync, writeSync } from 'node:fs'
import fs from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { portableNames, relativeAssetPath } from '../supporting-library/automation/eac-paths.mjs'
import { archive, preflight, previewRetention, queryAssets, readAsset } from '../supporting-library/automation/eac.mjs'

const tool = fileURLToPath(new URL('../supporting-library/automation/eac.mjs', import.meta.url))
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const pretty = obj => Buffer.from(JSON.stringify(obj, null, 2) + '\n')
const record = (path, bytes) => ({ path, size: bytes.length, sha256: digest(bytes) })
const material = (name, bytes) => ({ name, size: bytes.length, sha256: digest(bytes) })
const commit = '1'.repeat(40)
const repository = 'https://github.com/MJ-AgentLab/spe-framework'

function fixture(t, project = 'Fixture', rootAlias = 'FIXTURE-A') {
  const parent = realpathSync.native(tmpdir())
  const home = mkdtempSync(path.join(parent, 'arg-'))
  t.after(() => {
    assert.equal(realpathSync.native(home), home)
    assert.equal(path.dirname(home), parent)
    rmSync(home, { recursive: true })
  })
  const [root, remote, staging, worktree] = ['assets', 'simulation', 'staging', 'repo'].map(name => path.join(home, name))
  for (const dir of [root, remote, staging]) mkdirSync(dir)
  execFileSync('git', ['init', '-q', '--template=', worktree], {
    env: { HOME: home, USERPROFILE: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(home, 'empty'),
      GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0' },
  })
  const site = { project, rootAlias, assetStorage: 'local' }
  const space = { available: 512 * 1024 ** 2, reserve: 8192, overhead: 8192, staging: 0, verification: 0 }
  const binding = { ...site, approved: true, root, commonDir: path.join(worktree, '.git'), pendingRemoval: [], space }
  const base = { ...site, worktree, binding, confirmed: true }
  function request(release, simulated = false) {
    const location = simulated ? { assetStorage: 'remote', rootAlias: 'FIXTURE-B' } : {}
    const { artifactId, artifactVersion, sourceCommit } = release
    const sources = { package: { path: staging, approved: true, release } }
    return { ...base, ...location, identity: { kind: 'releases', artifactId, artifactVersion },
      binding: { ...binding, ...location, sources, ...(simulated && { simulated, localRoot: root, root: remote }) },
      approvedMaterials: true, owner: 'Tester', sourceRef: 'fixture/run-01', limitations: ['synthetic'],
      version: sourceCommit, source: 'package' }
  }
  return { home, root, remote, staging, base, request, space }
}

function plugin(dir, artifactId = 'sample', artifactVersion = '1.2.3', spc = false, extra = {},
  { skills = ['bootstrap-project'], acceptance = 'plans/PSA-publishing-self-adoption/ACCEPTANCE.md' } = {}) {
  const sourceCommit = artifactVersion === '0.2.0' ? 'ee3a2a083c1219a238d6b269b9ee7c84d80f875d' : commit
  const acceptanceRef = repository + '/blob/' + sourceCommit + '/' + acceptance
  const descriptor = pretty({ name: artifactId, version: artifactVersion })
  const files = {
    'plugin.json': descriptor,
    'resources/用例.txt': Buffer.from('fixture'),
    'skills/bootstrap-project/SKILL.md': Buffer.from('---\nname: bootstrap-project\ndescription: Sample\n---\nRead.'),
  }
  Object.assign(files, extra)
  const records = () => Object.keys(files).sort().map(name => record(name, files[name]))
  const bytes = () => records().reduce((sum, item) => sum + item.size, 0)
  const metadata = { formatVersion: 1, name: artifactId, pluginVersion: artifactVersion, sourceRepository: repository,
    sourceCommit, acceptanceReference: acceptanceRef }
  if (spc) {
    const addManifest = () => {
      delete files['spc-manifest.json']
      files['spc-manifest.json'] = pretty({ ...metadata, exposedSkills: skills, files: records() })
    }
    addManifest()
    if (artifactVersion === '0.2.0') {
      // Synthetic contents at the historical byte count, never a substitute for the original.
      for (let i = 0; i < 2; i++) {
        files['resources/用例.txt'] = Buffer.alloc(541732 - bytes() + files['resources/用例.txt'].length, 10)
        addManifest()
      }
    }
  }
  for (const [name, data] of Object.entries(files)) {
    const file = path.join(dir, artifactId, name)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, data, { flag: 'wx' })
  }
  const manifestSha256 = digest(spc ? files['spc-manifest.json'] : descriptor)
  const materials = [{ name: artifactId, size: bytes(), sha256: digest(pretty(records())) }]
  if (spc) {
    const receipt = pretty({ ...metadata, manifestSha256, artifactSha256: materials[0].sha256 })
    writeFileSync(path.join(dir, 'spc-receipt.json'), receipt, { flag: 'wx' })
    materials.push(material('spc-receipt.json', receipt))
  }
  return { type: 'agent-plugin', format: spc ? 'spc-v1' : 'portable-v1', artifactId, artifactVersion,
    sourceCommit, acceptanceRef, manifestSha256, materials }
}

function image(dir, layerSize = 512, layer = 'layer.tar', before = [], after = []) {
  const name = 'sample.tar'
  const fd = openSync(path.join(dir, name), 'wx')
  const hash = createHash('sha256')
  let size = 0
  function append(buf) {
    hash.update(buf)
    size += writeSync(fd, buf)
  }
  function member(filename, data) {
    const header = Buffer.alloc(512)
    const length = typeof data === 'number' ? data : data.length
    header.write(filename)
    header.write(length.toString(8).padStart(11, '0'), 124)
    header.fill(32, 148, 156)
    header[156] = filename.endsWith('/') ? 53 : 48
    header.write('ustar', 257)
    header.write(header.reduce((sum, byte) => sum + byte, 0).toString(8).padStart(6, '0') + '\0 ', 148)
    append(header)
    if (typeof data === 'number') {
      const chunk = Buffer.alloc(65536, 7)
      for (let i = 0; i < data; i += chunk.length) append(chunk.subarray(0, data - i))
    } else append(data)
    if (length % 512) append(Buffer.alloc(512 - length % 512))
  }
  const config = pretty({ os: 'linux', architecture: 'amd64' })
  member('config.json', config)
  for (const entry of before) member(entry, 0)
  member(layer, layerSize)
  for (const entry of after) member(entry, 0)
  member('manifest.json', pretty([{ Config: 'config.json', Layers: [layer] }]))
  append(Buffer.alloc(1024))
  closeSync(fd)
  return { type: 'docker-image', artifactId: 'sample-linux', artifactVersion: '1.0', sourceCommit: commit,
    acceptanceRef: 'TEST/AC01', exportRef: 'TEST/save', platform: 'linux/amd64', imageId: 'sha256:' + digest(config),
    repoDigest: 'example.invalid/sample@sha256:' + 'a'.repeat(64), materials: [{ name, size, sha256: hash.digest('hex') }] }
}

function cli(action, input, exit = 0) {
  const result = spawnSync(process.execPath, [tool, action], { input: JSON.stringify(input), encoding: 'utf8' })
  assert.equal(result.status, exit, result.stderr + result.stdout)
  return JSON.parse(result.stdout)
}

test('ARG AC03/04 · 完整身份与分组分离，拒绝混用、越界、设备别名和混淆路径', () => {
  const identity = { kind: 'releases', artifactId: 'Sample', artifactVersion: '1.2.3' }
  assert.equal(relativeAssetPath(identity), 'releases/Sample/1.2.3')
  for (const change of [{ environment: 'local' }, { artifactVersion: '../a' }, { artifactId: 'NUL.txt' }, { artifactId: undefined }]) {
    assert.throws(() => relativeAssetPath({ ...identity, ...change }))
  }
  for (const names of [['a', 'A'], ['a', 'a'], ['..'], ['x:stream'], ['lpt2.txt'], ['．'], ['a\\b'], ['.git']]) {
    assert.equal(portableNames(names), false)
  }
})

test('ARG AC01/03/05 · 无市场字段和 SPC 的插件从 CLI 实取，来源可撤走，两根同址，禁止重复或冲突写入', t => {
  const { home, staging, request, base } = fixture(t)
  const release = plugin(staging)
  const input = request(release)
  const group = { kind: 'releases', artifactId: release.artifactId }
  const plan = cli('preflight', input)
  assert.equal(plan.status, 'sufficient')
  assert.deepEqual(readdirSync(base.binding.root), [])
  const first = cli('archive', input)
  assert.equal(first.capacity.peak, plan.peak)
  assert.equal(first.status, 'confirmed')
  assert.equal(first.manifest.materials.length, 1)
  assert.equal(JSON.stringify(first).includes(home), false)
  const file = path.join(base.binding.root, first.receipt.relativePath)
  const before = statSync(file).mtimeMs
  assert.equal(cli('archive', input).reused, true)
  assert.equal(cli('archive', { ...input, owner: 'other' }, 1).reason, 'conflict')
  assert.equal(statSync(file).mtimeMs, before)
  const remote = cli('archive', request(release, true))
  assert.equal(remote.status, 'simulated-confirmed')
  assert.equal(remote.receipt.relativePath, first.receipt.relativePath)
  const lookup = { ...base, identity: input.identity }
  renameSync(staging, staging + '-retired')
  assert.equal(cli('readAsset', lookup, 1).reason, 'expected-digest')
  assert.equal(cli('readAsset', { ...lookup, expectedSha256: remote.receipt.sha256 }, 1).reason, 'manifest-digest')
  const read = { ...lookup, expectedSha256: first.receipt.sha256 }
  assert.deepEqual(cli('readAsset', read).receipt, first.receipt)
  const list = cli('queryAssets', { ...base, group })
  assert.equal(list.status, 'complete')
  assert.equal(list.entries[0].receipt, undefined)
  const payload = path.join(path.dirname(file), release.artifactId)
  writeFileSync(path.join(payload, 'resources/用例.txt'), 'altered')
  assert.equal(cli('readAsset', read, 1).reason, 'digest')
  writeFileSync(path.join(payload, 'extra'), 'extra')
  assert.equal(cli('readAsset', read, 1).reason, 'size')
  assert.equal(cli('queryAssets', { ...base, group }, 1).status, 'partial')
})

test('ARG AC04 · 来源、类型、提交、版本、摘要及目录异常均在创建目标前拒绝', async t => {
  const { staging, request, root, home } = fixture(t)
  const r = plugin(staging)
  const input = request(r)
  for (const patch of [{ type: 'docker-image' }, { sourceCommit: 'abcd' }, { manifestSha256: 'b'.repeat(64) },
    { artifactVersion: '2' }, { artifactId: 'Other' }, { materials: [...r.materials, ...r.materials] }]) {
    const altered = { ...r, ...patch }
    assert.equal((await archive(request(altered))).status, 'failed')
  }
  assert.equal((await archive({ ...input, version: 'a'.repeat(40) })).reason, 'source-version')
  assert.equal((await archive({ ...input, approvedMaterials: false })).reason, 'approval')
  const pkg = path.join(staging, r.artifactId)
  const file = path.join(pkg, 'resources/用例.txt')
  renameSync(file, path.join(home, 'other'))
  assert.equal((await archive(input)).status, 'failed')
  linkSync(path.join(home, 'other'), file)
  assert.equal((await archive(input)).reason, 'unsafe-file')
  renameSync(path.dirname(file), path.join(home, 'outside'))
  symlinkSync(path.join(home, 'outside'), path.dirname(file), 'junction')
  assert.equal((await archive(input)).reason, 'unsafe-file')
  assert.deepEqual(readdirSync(root), [])
})

test('ARG AC04/06 · 48 MiB 合成 TAR 实际流式封存、复读与配置 ID、平台校验', async t => {
  const { staging, request, base, root } = fixture(t)
  const r = image(staging, 48 * 1024 ** 2)
  for (const [patch, reason] of [[{ platform: 'linux/arm64' }, 'platform'], [{ imageId: 'sha256:' + 'c'.repeat(64) }, 'image-id'],
    [{ materials: [{ ...r.materials[0], sha256: 'b'.repeat(64) }] }, 'digest']]) {
    assert.equal((await archive(request({ ...r, ...patch }))).reason, reason)
  }
  assert.deepEqual(readdirSync(root), [])
  const open = fs.open
  let readBytes = 0
  let writtenBytes = 0
  fs.open = async (name, ...args) => {
    const handle = await open(name, ...args)
    if (name.endsWith('.tar')) {
      handle.readFile = () => assert.fail('whole TAR read')
      for (const method of ['read', 'write']) {
        const call = handle[method].bind(handle)
        handle[method] = async (buffer, offset, length, ...rest) => {
          assert.ok(length <= 256 * 1024)
          const result = await call(buffer, offset, length, ...rest)
          readBytes += result.bytesRead ?? 0
          writtenBytes += result.bytesWritten ?? 0
          return result
        }
      }
    }
    return handle
  }
  t.after(() => { fs.open = open })
  const input = request(r)
  const saved = await archive(input)
  assert.equal(saved.status, 'confirmed', JSON.stringify(saved))
  assert.equal(saved.manifest.release.imageId, r.imageId)
  assert.equal(saved.manifest.release.repoDigest, r.repoDigest)
  const read = await readAsset({ ...base, identity: input.identity, expectedSha256: saved.receipt.sha256 })
  assert.deepEqual(read.receipt, saved.receipt)
  assert.equal(writtenBytes, r.materials[0].size)
  assert.ok(readBytes >= writtenBytes * 4)
})

test('ARG AC04 · TAR 路径逃逸不能通过事先匹配的整包摘要', async t => {
  const { staging, request, root } = fixture(t)
  const result = await archive(request(image(staging, 512, '../layer.tar')))
  assert.equal(result.reason, 'tar-name')
  assert.deepEqual(readdirSync(root), [])
})

// Also import a synthetic pre-fix record with a matching outer digest. Readers
// must reject the bad layout even if no new write is attempted.
async function rejectRelease(input, reason) {
  const { binding, project, rootAlias, assetStorage, identity, owner, source, version, sourceRef, limitations } = input
  const { materials, ...release } = binding.sources.package.release
  const estimate = await preflight(input)
  const result = await archive(input)
  const observed = [estimate.status, result.status]
  const dir = path.join(binding.root, relativeAssetPath(identity))
  let expectedSha256 = result.receipt?.sha256
  if (!expectedSha256) {
    assert.deepEqual(readdirSync(binding.root), [])
    cpSync(binding.sources.package.path, dir, { recursive: true })
    const raw = pretty({ schema: 2, project, rootAlias, assetStorage, simulated: false, identity, version, owner,
      sourceRef, limitations, createdAt: new Date().toISOString(), materials, status: 'sealed', integrity: 'sha256',
      source, release, readback: release.type === 'agent-plugin' ? 'sorted-file-records-v1' : 'docker-save-tar-v1' })
    writeFileSync(path.join(dir, 'manifest.json'), raw, { flag: 'wx' })
    expectedSha256 = digest(raw)
  }
  const retrieved = await readAsset({ ...input, expectedSha256 })
  observed.push(retrieved.status)
  assert.deepEqual(observed, ['failed', 'failed', 'failed'])
  for (const item of [estimate, result, retrieved]) {
    assert.equal(item.reason, reason)
    assert.equal(item.receipt, undefined)
  }
}

for (const [layer, before, after] of [
  ['config.json/layer.tar'], ['MANIFEST.JSON/x.tar'], ['CONFIG.JSON'],
  ['blobs/a', ['Blobs/b']], ['blobs/a', [], ['BLOBS/']], ['a/b/c', ['a/b']],
  ['a/b/c', [], ['a/b']], ['a/b/c', ['a/'], ['a/']],
]) {
  test('ARG B1 · TAR 路径冲突 ' + JSON.stringify([layer, before, after]), async t => {
    const { staging, request } = fixture(t)
    await rejectRelease(request(image(staging, 512, layer, before, after)), 'tar-name')
  })
}

test('ARG B1 · 显式目录可在子项之前或之后，与同名隐式目录共存', async t => {
  const { staging, request } = fixture(t)
  const input = request(image(staging, 512, 'blobs/sha256/layer', ['blobs/'], ['blobs/sha256/', 'blobs/sha256/other']))
  assert.equal((await preflight(input)).status, 'sufficient')
  const result = await archive(input)
  assert.equal(result.status, 'confirmed')
  assert.equal((await readAsset({ ...input, expectedSha256: result.receipt.sha256 })).status, 'confirmed')
})

test('ARG B2 · SPC 原生来源矛盾不得通过 portable-v1 降级绕过', async t => {
  const { request, staging } = fixture(t, 'SPE-Framework', 'SPE-LOCAL')
  const r = plugin(staging, 'spe-framework', '0.3.1', true, {}, { acceptance: spd })
  r.sourceCommit = '2'.repeat(40)
  r.acceptanceRef = r.acceptanceRef.replace(commit, r.sourceCommit)
  assert.equal((await preflight(request(r))).reason, 'spc')
  r.format = 'portable-v1'
  r.manifestSha256 = digest(readFileSync(path.join(staging, r.artifactId, 'plugin.json')))
  await rejectRelease(request(r), 'spc-format')
})

test('ARG B2 · 仅留 SPC 同级回执也不能降级', async t => {
  const { request, staging } = fixture(t)
  const r = plugin(staging, 'spe-framework')
  const bytes = pretty({ name: r.artifactId, sourceCommit: commit })
  writeFileSync(path.join(staging, 'spc-receipt.json'), bytes)
  r.materials.push(material('spc-receipt.json', bytes))
  await rejectRelease(request(r), 'spc-format')
})

test('ARG B2 · 仅留 SPC 原生清单也不能降级', async t => {
  const { request, staging } = fixture(t)
  const r = plugin(staging, 'spe-framework', '1.2.0', false, { 'spc-manifest.json': pretty({ sourceCommit: commit }) })
  await rejectRelease(request(r), 'spc-format')
})

const extraSkill = { 'skills/helper/SKILL.md': Buffer.from('---\nname: helper\ndescription: Sample\n---\nRead.') }

test('ARG B2 · 即使目录和原生逐件摘要均匹配，也拒绝 SPC 额外公开入口', async t => {
  const { request, staging } = fixture(t)
  await rejectRelease(request(plugin(staging, 'spe-framework', '0.3.1', true, extraSkill, { acceptance: spd })), 'spc')
})

const adoptionSkill = { 'skills/project-adoption/SKILL.md': Buffer.from('---\nname: project-adoption\ndescription: Sample\n---\nRead.') }
const dual = ['bootstrap-project', 'project-adoption']
const spr = 'plans/SPR-plugin-release/ACCEPTANCE.md'
const spd = 'plans/SPD-plugin-contract/ACCEPTANCE.md'

// Synthetic root-external input, built from the approved sample, never read from the tested tree.
function sprManifest(version) {
  const descriptor = pretty({ name: 'spe-framework', version })
  return {
    formatVersion: 1, name: 'spe-framework', pluginVersion: version, sourceRepository: repository, sourceCommit: commit,
    acceptanceReference: repository + '/blob/' + commit + '/' + spr, exposedSkills: dual,
    files: [
      record('plugin.json', descriptor),
      record('resources/用例.txt', Buffer.from('fixture')),
      record('skills/bootstrap-project/SKILL.md', Buffer.from('---\nname: bootstrap-project\ndescription: Sample\n---\nRead.')),
      record('skills/project-adoption/SKILL.md', adoptionSkill['skills/project-adoption/SKILL.md']),
    ],
  }
}

for (const [version, files, skills, acceptance] of [
  ['0.3.1', {}, ['bootstrap-project'], spd],
  ['0.4.0', adoptionSkill, dual, spr],
  ['0.5.0', adoptionSkill, dual, spr],
  ['0.6.0', adoptionSkill, dual, spr],
  ['0.7.0', adoptionSkill, dual, spr],
]) {
  test('SPR AC04 · 隔离封存并独立取回 ' + version, async t => {
    const { staging, request, base } = fixture(t)
    if (skills === dual) base.binding.spcManifests = { [version]: sprManifest(version) }
    const release = plugin(staging, 'spe-framework', version, true, files, { skills, acceptance })
    const input = request(release)
    assert.equal((await preflight(input)).status, 'sufficient')
    const sealed = await archive(input)
    assert.equal(sealed.status, 'confirmed')
    renameSync(staging, staging + '-offline')
    if (version === '0.4.0') delete base.binding.spcManifests // Original receipt predates this input.
    const result = await readAsset({ ...base, identity: input.identity, expectedSha256: sealed.receipt.sha256 })
    assert.equal(result.status, 'confirmed')
    assert.deepEqual(result.receipt, sealed.receipt)
    assert.equal(result.manifest.release.acceptanceRef, release.acceptanceRef)
  })
}

for (const [label, version, files, skills, acceptance] of [
  ['旧版双入口', '0.3.1', adoptionSkill, dual, spd],
  ['旧版错引 PSA', '0.3.1', {}, ['bootstrap-project'], 'plans/PSA-publishing-self-adoption/ACCEPTANCE.md'],
  ['未知版本借用 PSA', '1.2.0', {}, ['bootstrap-project'], 'plans/PSA-publishing-self-adoption/ACCEPTANCE.md'],
  ['旧版借用 SPR', '0.3.1', {}, ['bootstrap-project'], spr],
  ['离线身份', '0.0.0-pag.offline', {}, ['bootstrap-project'], 'plans/PAG-project-adoption-governance/ACCEPTANCE.md'],
  ['未核定版本借用 SPR', '0.5.1', adoptionSkill, dual, spr],
  ['离线身份冒用 SPR', '0.0.0-pag.offline', adoptionSkill, dual, spr],
  ['伪造正式版本', '00.6.0', adoptionSkill, dual, spr],
  ['预发布身份', '0.7.0-rc.1', adoptionSkill, dual, spr],
  ['后继版本降为早期单入口', '0.6.0', {}, ['bootstrap-project'], spd],
  ...['0.4.0', '0.5.0', '0.6.0', '0.7.0'].flatMap(version => [
    ['错误验收引用', version, adoptionSkill, dual, spd],
    ['仅声明单入口', version, {}, ['bootstrap-project'], spr],
    ['实际缺入口', version, {}, dual, spr],
    ['额外入口', version, { ...adoptionSkill, ...extraSkill }, dual, spr],
    ['声明乱序', version, adoptionSkill, [...dual].reverse(), spr],
    ['降级', version, adoptionSkill, dual, spr],
  ]),
]) {
  test('SPR AC04 · ' + version + ' 预检、封存和复读均拒绝' + label, async t => {
    const { staging, request, base } = fixture(t)
    if (label !== '未核定版本借用 SPR') base.binding.spcManifests = { [version]: sprManifest(version) }
    const release = plugin(staging, 'spe-framework', version, true, files, { skills, acceptance })
    if (label === '降级') release.format = 'portable-v1'
    await rejectRelease(request(release), label === '降级' ? 'spc-format' : 'spc')
  })
}

for (const [label, patch] of [
  ['缺独立清单', null],
  ['错版本', { pluginVersion: '0.6.0' }],
  ['错提交', { sourceCommit: '2'.repeat(40) }],
  ['错来源', { sourceRepository: 'https://example.invalid/repo' }],
  ['错引用', { acceptanceReference: repository + '/blob/' + commit + '/' + spd }],
  ['错格式', { formatVersion: 2 }],
  ['错入口', { exposedSkills: ['bootstrap-project'] }],
  ['错文件表', { files: [] }],
]) {
  test('SPR AC04 · 后继版本拒绝' + label + '，即使内外摘要均自洽', async t => {
    const { staging, request, base } = fixture(t)
    const version = '0.7.0'
    if (patch) base.binding.spcManifests = { [version]: { ...sprManifest(version), ...patch } }
    const release = plugin(staging, 'spe-framework', version, true, adoptionSkill, { skills: dual, acceptance: spr })
    await rejectRelease(request(release), 'spc')
  })
}

test('SPR AC04 · 篡改后重算包内清单、内外回执和目录摘要也不能代替独立核验', async t => {
  const { staging, request, base } = fixture(t)
  const version = '0.6.0'
  base.binding.spcManifests = { [version]: sprManifest(version) }
  const changed = { ...adoptionSkill, 'resources/用例.txt': Buffer.from('changed') }
  await rejectRelease(request(plugin(staging, 'spe-framework', version, true, changed,
    { skills: dual, acceptance: spr })), 'spc')
})

test('SPR AC04 · 移除原生清单和同级回执也不能将 SPE 降级为便携插件', async t => {
  const { request, staging } = fixture(t)
  const release = plugin(staging, 'spe-framework', '0.6.0', false, adoptionSkill, { acceptance: spr })
  await rejectRelease(request(release), 'spc-format')
})

test('ARG B2 · 普通便携插件可有多个 Skill，无需 SPC 或市场材料', async t => {
  const { request, staging } = fixture(t)
  const input = request(plugin(staging, 'generic', '1.2.0', false, extraSkill))
  assert.equal((await archive(input)).status, 'confirmed')
})

test('ARG AC06 · 分配单位覆盖各层目录和清单，预留、暂存、核验及跨卷未知均前置阻断', async t => {
  const { staging, request, root, space } = fixture(t)
  const r = plugin(staging)
  const input = request(r)
  const attempt = changes => archive({ ...input, binding: { ...input.binding, space: { ...space, ...changes } } })
  const estimate = await attempt({ available: 1, staging: 500, verification: 200 })
  assert.equal(estimate.status, 'insufficient')
  const { peak, materials, manifest, allocation, unit } = estimate.capacity
  assert.equal(materials, r.materials[0].size)
  // releases / id / version / plugin / skills / skill / resources + three files and the manifest.
  assert.equal(allocation + materials + manifest, 11 * unit)
  assert.equal(peak, materials + manifest + allocation + space.overhead + 700)
  assert.equal((await attempt({ quotaRemaining: peak - 701 })).capacity.gap, 1)
  assert.equal((await attempt({ overhead: undefined })).status, 'unknown')
  assert.equal((await attempt({ verification: Number.MAX_SAFE_INTEGER })).status, 'unknown')
  assert.equal((await attempt({ otherVolumes: [{ path: root, ...space }] })).status, 'unknown')
  assert.equal((await attempt({ otherVolumes: [{ path: path.join(root, 'absent'), ...space }] })).status, 'unknown')
  assert.deepEqual(readdirSync(root), [])
  assert.equal((await attempt({ quotaRemaining: peak - 700 })).status, 'confirmed')
  assert.equal(preflight({ ...space, materials, manifest, overhead: Number.MAX_SAFE_INTEGER }).status, 'unknown')
})

test('ARG AC05 · 中断保留原件和在途目录，不接管、不补写、不回退到旧件', async t => {
  const { staging, request, root, base } = fixture(t)
  const r = plugin(staging)
  const input = request(r)
  const original = fs.open
  const dir = path.join(root, relativeAssetPath(input.identity))
  fs.open = async (name, flags, ...args) => {
    if (flags === 'wx' && name === path.join(dir, 'manifest.json')) throw Object.assign(Error(), { code: 'EINTR' })
    return original(name, flags, ...args)
  }
  let stopped
  try { stopped = await archive(input) } finally { fs.open = original }
  assert.equal(stopped.status, 'interrupted')
  assert.equal(stopped.receipt, undefined)
  assert.deepEqual(readdirSync(dir), ['sample'])
  assert.deepEqual(readdirSync(staging), ['sample'])
  assert.equal((await archive(input)).reason, 'incomplete')
  assert.equal((await readAsset({ ...base, identity: input.identity, legacy: { format: 'psa-0.2.0', receipt: {} } })).reason, 'legacy')
  assert.deepEqual(readdirSync(dir), ['sample'])
})

test('ARG AC05 · 复制时来源更换对象即停，目标清单不落盘', async t => {
  const { staging, request, root } = fixture(t)
  const input = request(plugin(staging))
  const file = path.join(staging, 'sample/plugin.json')
  const original = fs.open
  fs.open = async (name, flags, ...args) => {
    if (flags === 'wx' && name.endsWith('plugin.json')) {
      renameSync(file, file + '.old')
      writeFileSync(file, readFileSync(file + '.old'))
    }
    return original(name, flags, ...args)
  }
  let result
  try { result = await archive(input) } finally { fs.open = original }
  assert.equal(result.reason, 'changed')
  assert.equal(result.receipt, undefined)
  assert.deepEqual(readdirSync(path.join(root, relativeAssetPath(input.identity))), ['sample'])
})

test('ARG AC06 · 保留按独立逐版证据，保护现用、正式验收和未知项，不套用备份窗口', async t => {
  const { staging, request, base, root } = fixture(t)
  const input = request(image(staging))
  const group = { kind: 'releases', artifactId: input.identity.artifactId }
  const reviews = []
  for (const id of ['v1', 'v2', 'v3']) {
    input.identity.artifactVersion = id
    input.binding.sources.package.release.artifactVersion = id
    const result = await archive(input)
    assert.equal(result.status, 'confirmed')
    reviews.push({ id, sha256: result.receipt.sha256, holds: [], retainUntil: '2000-01-01T00:00:00.000Z' })
  }
  delete reviews[1].retainUntil
  reviews[1].retireRef = 'TEST/retired'
  reviews[2].retainUntil = '2999-01-01T00:00:00.000Z'
  const preview = items => previewRetention({ ...base, group, reviews: items })
  assert.deepEqual((await preview([])).candidates, [])
  assert.deepEqual((await preview(reviews)).candidates, ['v1', 'v2'])
  reviews[1].sha256 = 'f'.repeat(64)
  reviews[0].holds = ['in-use', 'acceptance', 'referenced', 'unique', 'protected', 'writing', 'unconfirmed']
  const held = await preview(reviews)
  assert.deepEqual(held.candidates, [])
  assert.deepEqual(held.points[0].reasons, reviews[0].holds)
  assert.deepEqual(held.points[1].reasons, ['unconfirmed'])
  assert.deepEqual(held.points[2].reasons, ['unexpired'])
  assert.deepEqual(readdirSync(path.join(root, 'releases', group.artifactId)).sort(), ['v1', 'v2', 'v3'])
})

test('ARG AC03/05/08 · 合成 PSA 布局只读，项目、别名、来源及根外回执均需匹配，新旧共存冻结处置', async t => {
  const { staging, request, base, root } = fixture(t, 'SPE-Framework', 'SPE-LOCAL')
  const r = plugin(staging, 'spe-framework', '0.3.1', true, {}, { acceptance: spd })
  const fresh = await archive(request(r))
  assert.equal(fresh.status, 'confirmed', JSON.stringify(fresh))
  const group = { kind: 'releases', artifactId: 'spe-framework' }
  const identity = { ...group, artifactVersion: '0.2.0' }
  const dir = path.join(root, relativeAssetPath(identity))
  plugin(dir, identity.artifactId, identity.artifactVersion, true)
  const file = path.join(dir, 'spc-receipt.json')
  const bytes = readFileSync(file)
  const receipt = JSON.parse(bytes)
  const legacy = { format: 'psa-0.2.0', receipt }
  const lookup = { ...base, identity, legacy }
  const old = cli('readAsset', lookup)
  assert.equal(old.status, 'legacy-verified')
  assert.equal(old.receipt, undefined)
  assert.equal((await readAsset({ ...base, identity, expectedSha256: receipt.manifestSha256 })).reason, 'incomplete')
  for (const patch of [{ project: 'Other' }, { rootAlias: 'Other' }]) {
    assert.equal((await readAsset({ ...lookup, ...patch, binding: { ...base.binding, ...patch } })).reason, 'legacy')
  }
  for (const key of Object.keys(receipt)) {
    const wrong = { ...receipt, [key]: 'e'.repeat(64) }
    const result = await readAsset({ ...lookup, legacy: { ...legacy, receipt: wrong } })
    assert.equal(result.status, 'failed')
  }
  const entries = await queryAssets({ ...base, group })
  assert.equal(entries.status, 'partial')
  assert.equal(entries.entries[0].reason, 'incomplete')
  const reviews = [{ id: r.artifactVersion, sha256: fresh.receipt.sha256, holds: [], retireRef: 'TEST/old' }]
  const result = await previewRetention({ ...base, group, reviews })
  assert.equal(result.status, 'blocked')
  assert.deepEqual(result.candidates, [])
  assert.deepEqual(readFileSync(file), bytes)
  assert.deepEqual(readdirSync(dir).sort(), ['spc-receipt.json', 'spe-framework'])
})
