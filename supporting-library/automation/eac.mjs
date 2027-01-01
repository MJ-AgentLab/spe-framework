// Node.js 22 · 只读项目绑定由调用者提供，CLI 从标准输入接收相同的 JSON。
import { spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { portableNames, portableSegment, relativeAssetPath, resolveAssetTarget } from './eac-paths.mjs'

const digest = data => createHash('sha256').update(data).digest('hex')
const size = n => Number.isSafeInteger(n) && n >= 0
const hash = s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s)
const label = s => typeof s === 'string' && /^[a-z0-9][a-z0-9_.-]{0,127}$/i.test(s)
const timestamp = value => typeof value === 'string' && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value
const record = v => !!v && typeof v === 'object' && !Array.isArray(v)
const exact = (v, keys) => record(v) && isDeepStrictEqual(Object.keys(v).sort(), [...keys].sort())

class AssetError extends Error {
  constructor(reason, status = 'failed') {
    super(reason)
    this.status = status
  }
}

function check(condition, reason, status) {
  if (!condition) throw new AssetError(reason, status)
}

// 不把宿主路径、输入内容或 Git 的诊断文本带进批次记录。
function failure(error) {
  if (error instanceof AssetError) {
    const result = { status: error.status, reason: error.message }
    if (['size', 'digest', 'source-digest', 'write-mismatch', 'manifest-digest', 'manifest-changed',
      'image-id', 'platform', 'spc', 'spc-format', 'plugin-identity', 'skill'].includes(error.message)) {
      result.integrity = 'failed'
    }
    return result
  }
  if (error.code === 'EEXIST') return { status: 'failed', reason: 'conflict' }
  if (error.code === 'ENOENT') return { status: 'failed', reason: 'missing', retrieval: 'failed' }
  if (error.code === 'EINTR' || error.name === 'AbortError') return { status: 'interrupted', reason: 'interrupted' }
  return { status: 'unknown', reason: 'io' }
}

// 各项使用同一单位。配额是剩余额度，已有占用不再扣除。
export function preflight(input = {}) {
  if (input.identity?.kind === 'releases') return preflightRelease(input)
  const { available, reserve, quotaRemaining, materials, manifest, staging, verification, overhead } = input
  const peak = materials + manifest + staging + verification + (overhead === undefined ? 0 : overhead)
  if (![available, reserve, materials, manifest, staging, verification, peak].every(size) ||
      (quotaRemaining !== undefined && !size(quotaRemaining)) || (overhead !== undefined && !size(overhead))) {
    return { status: 'unknown', reason: 'capacity', candidates: [] }
  }
  const budget = Math.min(Math.max(0, available - reserve), quotaRemaining ?? available)
  const gap = Math.max(0, peak - budget)
  return {
    status: gap ? 'insufficient' : 'sufficient',
    available, reserve, quotaRemaining, materials, manifest, staging, verification, budget, peak, gap,
    ...(overhead !== undefined && { overhead }), ...(gap ? { candidates: [] } : {}),
  }
}

// 材料只能是批次内的单个普通文件。身份及批次目录始终由 eac-paths 解析。
function checkNames(items) {
  check(Array.isArray(items) && items.length > 0, 'materials')
  const names = new Set(['manifest.json'])
  for (const item of items) {
    const name = item?.name
    check(label(name) && !name.endsWith('.') &&
      !/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(name) && !names.has(name.toLowerCase()), 'name')
    names.add(name.toLowerCase())
  }
}

function checkMetadata({ version, owner, sourceRef, limitations, backup }, identity, sealed = false) {
  check(label(version) && label(owner) && typeof sourceRef === 'string' &&
    (sourceRef.split('/').every(label) || (identity.kind === 'evidence' && sourceRef === runIndexRef(identity))) &&
    Array.isArray(limitations) && limitations.every(label), 'metadata')
  if (identity.kind !== 'backups') return check(backup === undefined, 'backup')
  check(record(backup) && ['passed', 'failed', 'unknown'].includes(backup.recovery) &&
    exact(backup, ['dependencies', 'method', 'recovery', ...(backup.recovery === 'unknown' ? [] : ['proof']),
      ...(sealed ? ['retrieval'] : [])]) &&
    Array.isArray(backup.dependencies) && backup.dependencies.every(label) && label(backup.method) &&
    (backup.recovery === 'unknown' || label(backup.proof)), 'backup')
}

function makeManifest(context, input, materials, createdAt, sealed = false) {
  const { project, rootAlias, assetStorage, identity } = context
  const { version, owner, sourceRef, limitations, backup } = input
  checkMetadata(input, identity, sealed)
  return {
    schema: 1, project, rootAlias, assetStorage, simulated: assetStorage === 'remote', identity,
    version, owner, sourceRef, limitations, createdAt, materials, status: 'sealed',
    integrity: 'sha256', readback: 'reopen-and-compare',
    ...(materials[0].runSource !== undefined && {
      runIndexSha256: sealed ? input.runIndexSha256 : input.binding.runIndexSha256,
    }),
    ...(identity.kind === 'backups' ? { backup: { ...backup, retrieval: 'passed' } } : {}),
  }
}

function validateManifest(context, raw) {
  let m
  try { m = JSON.parse(raw) } catch { throw new AssetError('manifest') }
  check(record(m) && timestamp(m.createdAt), 'manifest')
  checkNames(m.materials)
  if (m.runIndexSha256 !== undefined) {
    check(context.identity.kind === 'evidence' && hash(m.runIndexSha256) &&
      m.sourceRef === runIndexRef(context.identity), 'run-context')
  }
  for (const item of m.materials) {
    if (m.runIndexSha256 !== undefined) {
      check(exact(item, ['name', 'size', 'sha256', 'runSource']) && size(item.size) &&
        hash(item.sha256) && validRunSource(item.runSource), 'material')
      continue
    }
    const ref = item.reference !== undefined
    const from = item.source !== undefined
    check(exact(item, ['name', 'size', 'sha256', ...(ref ? ['reference', 'version'] : from ? ['source'] : [])]) &&
      size(item.size) && hash(item.sha256) && (!ref || (label(item.reference) && label(item.version))) &&
      (!from || label(item.source)) && (context.assetStorage !== 'remote' || ref || from), 'material')
  }
  check(isDeepStrictEqual(m, makeManifest(context, m, m.materials, m.createdAt, true)), 'manifest-context')
  return m
}

function localPath(file) {
  check(typeof file === 'string' && path.isAbsolute(file) && !/^[\\/]{2}/.test(file) &&
    !file.includes('\0') && !file.split(/[\\/]/).some(s => s === '.' || s === '..') &&
    (process.platform !== 'win32' || (/^[a-z]:[\\/]/i.test(file) && !file.slice(2).includes(':'))), 'local-path')
  return path.resolve(file)
}

// 逐级检查后再打开，不跟随链接。批准根与输入文件的父目录必须已存在。
async function existing(file, directory = true) {
  const full = localPath(file)
  let parent = path.parse(full).root
  for (const segment of full.slice(parent.length).split(path.sep).filter(Boolean)) {
    parent = path.join(parent, segment)
    const stat = await fs.lstat(parent)
    check(!stat.isSymbolicLink() && (parent === full && !directory
      ? stat.isFile() && stat.nlink === 1 : stat.isDirectory()), 'unsafe-path')
  }
  check(await fs.realpath(full) === full, 'noncanonical')
  return full
}

function git(worktree, ...args) {
  const r = spawnSync('git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-C', worktree, ...args], {
    env: {
      PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, GIT_CONFIG_NOSYSTEM: '1',
      GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null',
      GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0',
    },
    windowsHide: true, timeout: 15000, encoding: 'utf8',
  })
  check(r.status === 0 && r.stdout && !r.stdout.includes('\uFFFD'), 'git', 'unknown')
  return r.stdout
}

async function boundaries(worktree, binding) {
  const tree = await existing(worktree)
  const roots = git(tree, 'rev-parse', '--show-toplevel', '--absolute-git-dir', '--path-format=absolute', '--git-common-dir')
    .replace(/\r?\n$/, '').split(/\r?\n/).map(localPath)
  check(roots.length === 3 && roots[0] === tree && roots[2] === localPath(binding.commonDir), 'repository')
  const worktrees = git(tree, 'worktree', 'list', '--porcelain', '-z').split('\0\0').filter(Boolean)
    .map(row => {
      check(row.startsWith('worktree '), 'worktrees')
      return localPath(row.split('\0')[0].slice(9))
    })
  check(worktrees.includes(tree), 'worktrees')
  const pendingRemoval = binding.pendingRemoval.map(localPath)
  return { excludedRoots: [...new Set([...roots, ...worktrees, ...pendingRemoval])], pendingRemoval }
}

async function bind(input) {
  const { project, rootAlias, assetStorage, worktree, binding: b } = input
  check(record(b) && b.approved === true && input.confirmed === true && label(project) &&
    typeof rootAlias === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(rootAlias) &&
    project === b.project && rootAlias === b.rootAlias && b.assetStorage === assetStorage &&
    ['local', 'remote'].includes(assetStorage) && b.root && b.commonDir && worktree &&
    Array.isArray(b.pendingRemoval), 'binding', 'pending-configuration')
  const remote = assetStorage === 'remote'
  check(remote ? b.simulated === true && b.localRoot : !b.simulated, 'simulation', 'pending-configuration')
  const { excludedRoots, pendingRemoval } = await boundaries(worktree, b)
  let root
  try {
    if (remote) excludedRoots.push(await existing(b.localRoot))
    root = await existing(b.root)
  } catch (error) {
    if (error.code === 'ENOENT') throw new AssetError('unavailable', 'pending-archive')
    throw error
  }
  return { project, rootAlias, assetStorage, root, excludedRoots, pendingRemoval, sources: b.sources,
    spcManifests: b.spcManifests, identity: input.identity }
}

async function target(context) {
  const { root, identity, excludedRoots } = context
  try {
    return await resolveAssetTarget({ root, identity, excludedRoots })
  } catch (error) {
    // 解析器的边界拒绝无系统错误码。目录 I/O 失败时，写入可能已生效。
    if (error.code === 'EINTR' || error.name === 'AbortError') throw error
    if (error.code || error.syscall) throw new AssetError('io', 'unknown')
    throw new AssetError('boundary')
  }
}

function preview(identity, run = false) {
  check((identity?.kind === 'runs') === run, 'identity')
  try { return relativeAssetPath(identity) } catch { throw new AssetError('identity') }
}

function sameFile(current, opened) {
  return current.isFile() && Number(current.nlink) === 1 && current.dev === opened.dev && current.ino === opened.ino
}

async function openFile(file) {
  await existing(file, false)
  const handle = await fs.open(file, 'r')
  try {
    const stat = await handle.stat()
    await existing(file, false)
    check(sameFile(await fs.lstat(file), stat), 'unsafe-file')
    const bytes = await handle.readFile()
    const after = await fs.lstat(file)
    check(sameFile(after, stat) && after.size === bytes.length && after.mtimeMs === stat.mtimeMs, 'changed')
    return bytes
  } finally {
    await handle.close()
  }
}

async function sourceBytes(context, item) {
  const alias = item.reference ?? item.source
  const sources = context.sources
  check(label(alias) && record(sources) && Object.hasOwn(sources, alias), 'source', 'pending-configuration')
  const source = sources[alias]
  check(record(source) && source.approved === true && source.path, 'source', 'pending-configuration')
  const file = localPath(source.path)
  const rel = path.relative(context.root, file)
  check(rel.startsWith('..' + path.sep) || path.isAbsolute(rel), 'source-overlap')
  if (item.reference !== undefined) {
    check(label(source.version) && source.version === item.version && hash(source.sha256) &&
      source.sha256 === item.sha256, 'reference')
  }
  const bytes = await openFile(file)
  if (source.sha256 !== undefined) check(digest(bytes) === source.sha256, 'source-digest')
  // openFile 已核实 file 与真实路径一致。只有持久引用在封存后仍依赖该位置。
  const atRisk = item.reference !== undefined && context.pendingRemoval.some(dir => {
    const relative = path.relative(dir.toUpperCase(), file.toUpperCase())
    return !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep)
  })
  return { bytes, atRisk }
}

async function prepare(context, items) {
  checkNames(items)
  const materials = []
  const files = new Map()
  for (const item of items) {
    const { name, reference, version, source, text } = item
    const direct = exact(item, ['name', 'text'])
    const ref = exact(item, ['name', 'reference', 'version', 'sha256'])
    check(direct ? context.assetStorage === 'local' && typeof text === 'string' :
      ref ? label(reference) : exact(item, ['name', 'source']) && label(source), 'material')
    const { bytes, atRisk } = direct ? { bytes: Buffer.from(text) } : await sourceBytes(context, item)
    check(!atRisk, 'reference-pending-removal')
    materials.push({
      name, size: bytes.length, sha256: digest(bytes),
      ...(ref ? { reference, version } : direct ? {} : { source }),
    })
    if (!ref) files.set(name, bytes)
  }
  return { materials, files }
}

async function statIfPresent(file) {
  try { return await fs.lstat(file) } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

async function sameBatch(context, batch) {
  const resolved = await target(context)
  const stat = await fs.lstat(resolved.target)
  check(resolved.target === batch.target && stat.isDirectory() &&
    stat.dev === batch.stat.dev && stat.ino === batch.stat.ino, 'changed')
}

async function verify(context, expectedSha256) {
  const batch = await target(context)
  batch.stat = await statIfPresent(batch.target)
  check(batch.stat, 'absent', 'pending-archive')
  const file = path.join(batch.target, 'manifest.json')
  check(await statIfPresent(file), 'incomplete', 'interrupted')
  const raw = await openFile(file)
  const sha256 = digest(raw)
  check(expectedSha256 === undefined || expectedSha256 === sha256, 'manifest-digest')
  const manifest = validateManifest(context, raw)
  const names = ['manifest.json']
  let pendingReference = false
  for (const item of manifest.materials) {
    await sameBatch(context, batch)
    const { bytes, atRisk } = item.reference ? await sourceBytes(context, item)
      : { bytes: await openFile(path.join(batch.target, item.name)) }
    if (atRisk) pendingReference = true
    check(bytes.length === item.size, 'size')
    check(digest(bytes) === item.sha256, 'digest')
    if (!item.reference) names.push(item.name)
  }
  await sameBatch(context, batch)
  check(isDeepStrictEqual((await fs.readdir(batch.target)).sort(), names.sort()), 'inventory')
  check(digest(await openFile(file)) === sha256, 'manifest-changed')
  const verified = { manifest, integrity: 'passed', retrieval: 'passed',
    ...(manifest.backup && { recovery: manifest.backup.recovery }) }
  if (pendingReference) return { ...verified, status: 'at-risk', reason: 'reference-pending-removal' }
  if (manifest.runIndexSha256 && expectedSha256 === undefined) {
    return { ...verified, status: 'inspected', manifestSha256: sha256 }
  }
  const receipt = {
    rootAlias: context.rootAlias, relativePath: batch.relativePath + '/manifest.json', sha256,
    status: manifest.simulated ? 'simulated-confirmed' : 'confirmed',
  }
  return { status: receipt.status, receipt, ...verified }
}

async function claim(context) {
  const batch = await target(context)
  let parent = batch.root
  for (const part of batch.relativePath.split('/')) {
    await target(context)
    parent = path.join(parent, part)
    if (parent === batch.target || !await statIfPresent(parent)) await fs.mkdir(parent, { mode: 0o700 })
  }
  batch.stat = await fs.lstat(batch.target)
  batch.names = []
  await sameBatch(context, batch)
  return batch
}

async function put(context, batch, name, bytes) {
  await sameBatch(context, batch)
  check(isDeepStrictEqual((await fs.readdir(batch.target)).sort(), batch.names.sort()), 'conflict')
  const file = path.join(batch.target, name)
  const handle = await fs.open(file, 'wx', 0o600)
  try {
    const stat = await handle.stat()
    await sameBatch(context, batch)
    check(sameFile(await fs.lstat(file), stat), 'changed')
    await handle.writeFile(bytes)
    await handle.sync()
  } finally {
    await handle.close()
  }
  await sameBatch(context, batch)
  check((await openFile(file)).equals(bytes), 'write-mismatch')
  batch.names.push(name)
}

// Releases use a closed, approved source directory. Only control JSON and path
// records are kept in memory. File handles and the named objects must agree.
const jsonLimit = 4 * 1024 * 1024
const pretty = value => Buffer.from(JSON.stringify(value, null, 2) + '\n')
const sameObject = (a, b) => a.dev === b.dev && a.ino === b.ino
const stable = (a, b) => sameObject(a, b) && a.size === b.size &&
  a.ctimeNs === b.ctimeNs && a.mtimeNs === b.mtimeNs && a.nlink === b.nlink
const info = file => fs.lstat(file, { bigint: true })

async function inventory(root) {
  const tree = new Map()
  async function visit(relative) {
    const file = path.join(root, relative)
    const stat = await info(file)
    check(stat.isDirectory() || (stat.isFile() && stat.nlink === 1n && size(Number(stat.size))), 'unsafe-file')
    tree.set(relative, stat)
    if (!stat.isDirectory()) return
    await existing(file)
    const names = (await fs.readdir(file)).sort()
    check(names.length && portableNames(names), 'inventory')
    for (const name of names) await visit(relative ? relative + '/' + name : name)
    check(stable(stat, await info(file)), 'changed')
  }
  await existing(root)
  await visit('')
  return tree
}

async function unchanged(root, tree) {
  const after = await inventory(root)
  check(tree.size === after.size, 'inventory')
  for (const [key, stat] of after) check(tree.has(key) && stable(stat, tree.get(key)), 'changed')
}

async function withFile(file, stat, operation) {
  await existing(file, false)
  const handle = await fs.open(file, 'r')
  try {
    const verify = async () => {
      await existing(file, false)
      check(stat.isFile() && stat.nlink === 1n && stable(stat, await handle.stat({ bigint: true })) &&
        stable(stat, await info(file)), 'changed')
    }
    await verify()
    const result = await operation(handle)
    await verify()
    return result
  } finally {
    await handle.close()
  }
}

async function block(handle, position, length) {
  const buffer = Buffer.allocUnsafe(length)
  let offset = 0
  while (offset < length) {
    const { bytesRead } = await handle.read(buffer, offset, length - offset, position + offset)
    check(bytesRead > 0, 'size')
    offset += bytesRead
  }
  return buffer
}

function parseJson(bytes) {
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) }
  catch { throw new AssetError('manifest') }
}

async function controlBytes(file, stat) {
  check(stat?.isFile() && stat.size > 0n && stat.size <= BigInt(jsonLimit), 'metadata-size')
  return withFile(file, stat, handle => block(handle, 0, Number(stat.size)))
}

async function streamDigest(file, stat, output) {
  return withFile(file, stat, async handle => {
    const hash = createHash('sha256')
    const buffer = Buffer.allocUnsafe(Math.min(256 * 1024, Number(stat.size)))
    let remaining = Number(stat.size)
    while (remaining) {
      const { bytesRead } = await handle.read(buffer, 0, Math.min(remaining, buffer.length))
      check(bytesRead > 0, 'size')
      remaining -= bytesRead
      hash.update(buffer.subarray(0, bytesRead))
      if (output) {
        let offset = 0
        while (offset < bytesRead) {
          const { bytesWritten } = await output.write(buffer, offset, bytesRead - offset)
          check(bytesWritten > 0, 'write-mismatch')
          offset += bytesWritten
        }
      }
    }
    return hash.digest('hex')
  })
}

// Register every prefix, including implicit directories. An explicit directory
// may follow its children once. A file can never serve as a directory.
function registerTarMember(paths, name, directory) {
  const parts = name.split('/')
  let prefix = ''
  for (const [index, part] of parts.entries()) {
    check(portableSegment(part), 'tar-name')
    prefix = prefix ? prefix + '/' + part : part
    const key = prefix.toUpperCase()
    const explicit = index === parts.length - 1
    const isDirectory = !explicit || directory
    const previous = paths.get(key)
    if (previous) {
      check(previous.name === prefix && previous.directory && isDirectory && !(explicit && previous.explicit), 'tar-name')
      if (explicit) previous.explicit = true
    } else {
      paths.set(key, { name: prefix, directory: isDirectory, explicit })
    }
  }
}

// No extraction, no daemon. Inspect one uncompressed Docker save archive.
// Read only headers, manifest.json and the selected config at bounded offsets.
async function inspectTar(file, stat, release) {
  await withFile(file, stat, async handle => {
    const length = Number(stat.size)
    const members = new Map()
    const paths = new Map()
    let offset = 0
    const octal = bytes => {
      const text = bytes.toString('latin1').replace(/[\0 ]+$/, '').trimStart()
      check(/^[0-7]+$/.test(text), 'tar-number')
      return parseInt(text, 8)
    }
    const field = bytes => bytes.toString('utf8').split('\0')[0]
    check(length % 512 === 0, 'tar')
    while (offset < length) {
      const header = await block(handle, offset, 512)
      if (header.every(byte => byte === 0)) break
      const checksum = octal(header.subarray(148, 156))
      header.fill(32, 148, 156)
      check(header.reduce((sum, byte) => sum + byte, 0) === checksum &&
        field(header.subarray(257, 263)).trim() === 'ustar', 'tar-header')
      const prefix = field(header.subarray(345, 500))
      const directory = header[156] === 53
      check(directory || [0, 48].includes(header[156]), 'tar-type')
      const raw = (prefix ? prefix + '/' : '') + field(header.subarray(0, 100))
      const name = directory ? raw.replace(/\/$/, '') : raw
      registerTarMember(paths, name, directory)
      const bytes = octal(header.subarray(124, 136))
      offset += 512
      check(offset + bytes <= length && (!directory || bytes === 0), 'tar-size')
      if (!directory) members.set(name, { offset, bytes })
      offset += Math.ceil(bytes / 512) * 512
    }
    check(length - offset >= 1024, 'tar-end')
    while (offset < length) {
      const tail = await block(handle, offset, Math.min(256 * 1024, length - offset))
      check(tail.every(byte => byte === 0), 'tar-end')
      offset += tail.length
    }
    const read = name => {
      const entry = members.get(name)
      check(entry?.bytes > 0 && entry.bytes <= jsonLimit, 'tar-metadata')
      return block(handle, entry.offset, entry.bytes)
    }
    const manifest = parseJson(await read('manifest.json'))
    check(Array.isArray(manifest) && manifest.length === 1, 'tar-manifest')
    const { Config, Layers } = manifest[0] ?? {}
    check(Array.isArray(Layers) && Layers.every(name => members.has(name) && name !== Config && name !== 'manifest.json'), 'tar-layer')
    const bytes = await read(Config)
    check('sha256:' + digest(bytes) === release.imageId, 'image-id')
    const config = parseJson(bytes)
    check(record(config) && label(config.os) && label(config.architecture) &&
      (config.variant === undefined || label(config.variant)) &&
      [config.os, config.architecture, config.variant].filter(Boolean).join('/') === release.platform, 'platform')
  })
}

const repository = 'https://github.com/MJ-AgentLab/spe-framework'
const reference = value => typeof value === 'string' && value.length <= 1024 &&
  value.replace(/^https:\/\//, '').split('/').every(label)
const imageDigest = value => typeof value === 'string' && /^sha256:[a-f0-9]{64}$/.test(value)

function validateRelease(identity, r) {
  check(record(r) && r.artifactId === identity.artifactId && r.artifactVersion === identity.artifactVersion &&
    typeof r.sourceCommit === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(r.sourceCommit) &&
    !/^0+$/.test(r.sourceCommit) && reference(r.acceptanceRef), 'release-identity')
  const keys = ['artifactId', 'artifactVersion', 'sourceCommit', 'acceptanceRef', 'type', 'materials']
  if (Object.hasOwn(r, 'sourceVersion')) {
    check(label(r.sourceVersion), 'source-version')
    keys.push('sourceVersion')
  }
  if (Object.hasOwn(r, 'releaseRef')) {
    check(reference(r.releaseRef), 'release-reference')
    keys.push('releaseRef')
  }
  checkNames(r.materials)
  check(r.materials.length <= 2 && r.materials.every(item => exact(item, ['name', 'size', 'sha256']) &&
    size(item.size) && item.size > 0 && hash(item.sha256)), 'material')
  const [payload, receipt] = r.materials
  if (r.type === 'agent-plugin') {
    check(exact(r, [...keys, 'format', 'manifestSha256']) && hash(r.manifestSha256) &&
      payload.name === r.artifactId && (r.format === 'portable-v1' ||
        (r.format === 'spc-v1' && payload.name === 'spe-framework' && receipt?.name === 'spc-receipt.json')), 'plugin')
  } else {
    if (Object.hasOwn(r, 'repoDigest')) {
      check(typeof r.repoDigest === 'string' && /^[a-z0-9][a-z0-9._/:-]*@sha256:[a-f0-9]{64}$/.test(r.repoDigest), 'repo-digest')
      keys.push('repoDigest')
    }
    check(r.type === 'docker-image' && exact(r, [...keys, 'imageId', 'platform', 'exportRef']) &&
      payload.name.endsWith('.tar') && imageDigest(r.imageId) && reference(r.exportRef) &&
      typeof r.platform === 'string' && /^[a-z0-9_-]+\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)?$/.test(r.platform), 'image')
  }
}

function spcReceipt(r) {
  return {
    formatVersion: 1, name: r.artifactId, pluginVersion: r.artifactVersion,
    sourceRepository: repository, sourceCommit: r.sourceCommit, acceptanceReference: r.acceptanceRef,
    manifestSha256: r.manifestSha256, artifactSha256: r.materials[0].sha256,
  }
}

// Fixed historical contracts. SPC 0.1.0 stays on its original, pre-EAC retrieval path.
const singleEntry = {
  '0.1.1': 'ERA-eac-root-acceptance',
  '0.2.0': 'PSA-publishing-self-adoption',
  '0.3.0': 'SPD-plugin-contract',
  '0.3.1': 'SPD-plugin-contract',
}

function spcSkills(r, manifest, spcManifests, sealed) {
  const version = r.artifactVersion
  const single = Object.hasOwn(singleEntry, version)
  const plan = single ? singleEntry[version] : 'SPR-plugin-release'
  check(r.sourceCommit.length === 40 &&
    r.acceptanceRef === repository + '/blob/' + r.sourceCommit + '/plans/' + plan + '/ACCEPTANCE.md', 'spc')
  if (single) return ['bootstrap-project']
  // Only stable SPR releases. Neither a version nor the package's own claims grant admission.
  check(/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version) &&
    !/^0\.[0-3]\./.test(version), 'spc')
  // The original sealed 0.4.0 predates this binding. New writes always require the verifier result.
  const supplied = record(spcManifests) && Object.hasOwn(spcManifests, version)
  if (supplied) check(isDeepStrictEqual(spcManifests[version], manifest), 'spc')
  else check(sealed && version === '0.4.0', 'spc')
  return ['bootstrap-project', 'project-adoption']
}

async function inspectPlugin(root, tree, records, r, spcManifests, sealed) {
  const [payload, receipt] = r.materials
  const prefix = payload.name + '/'
  const read = name => controlBytes(path.join(root, name), tree.get(name))
  const files = records.filter(item => item.path.startsWith(prefix))
    .map(item => ({ ...item, path: item.path.slice(prefix.length) }))
    .sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)
  check(files.reduce((sum, item) => sum + item.size, 0) === payload.size, 'size')
  check(digest(pretty(files)) === payload.sha256, 'digest')
  const descriptor = await read(prefix + 'plugin.json')
  const plugin = parseJson(descriptor)
  check(record(plugin) && plugin.name === r.artifactId && plugin.version === r.artifactVersion &&
    (plugin.$schema === undefined || plugin.$schema === 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json') &&
    (plugin.skills === undefined || ['./skills', './skills/', 'skills', 'skills/'].includes(plugin.skills)) &&
    !['mcpServers', 'hooks', 'agents', 'commands', 'apps', 'lspServers'].some(key => Object.hasOwn(plugin, key)) &&
    (plugin.sourceCommit === undefined || plugin.sourceCommit === r.sourceCommit) &&
    (plugin.acceptanceReference === undefined || plugin.acceptanceReference === r.acceptanceRef) &&
    files.some(item => /^skills\/[^/]+\/SKILL\.md$/.test(item.path) && item.size > 0) &&
    !files.some(item => /^(?:hooks|agents|commands|\.mcp\.json|\.app\.json|\.lsp\.json)(?:\/|$)/i.test(item.path)), 'plugin-identity')
  for (const name of tree.keys()) {
    if (name.startsWith(prefix + 'skills/') && name.split('/').length === 3) {
      check(tree.get(name + '/SKILL.md')?.isFile() && tree.get(name + '/SKILL.md').size > 0n, 'skill')
    }
  }
  if (r.format === 'portable-v1') {
    // Neither the declared format nor a plugin.json hash can waive native provenance.
    check(r.artifactId.toLowerCase() !== 'spe-framework' &&
      !files.some(item => /^spc-manifest\.json$/i.test(item.path)) &&
      !/^spc-receipt\.json$/i.test(receipt?.name), 'spc-format')
    check(digest(descriptor) === r.manifestSha256, 'manifest-digest')
    return
  }

  // SPC's native inventory is verified in place; no second copy in the outer manifest.
  const native = await read(prefix + 'spc-manifest.json')
  check(digest(native) === r.manifestSha256 && r.acceptanceRef.startsWith(repository + '/blob/' + r.sourceCommit + '/'), 'manifest-digest')
  const manifest = parseJson(native)
  const entries = files.filter(item => /^skills\/[^/]+\/SKILL\.md$/i.test(item.path))
    .map(item => item.path.split('/')[1])
  const expectedSkills = spcSkills(r, manifest, spcManifests, sealed)
  const expected = spcReceipt(r)
  const metadata = { ...expected }
  delete metadata.manifestSha256
  delete metadata.artifactSha256
  check(record(manifest) && native.equals(pretty(manifest)) &&
    Object.entries(metadata).every(([key, value]) => manifest[key] === value) &&
    isDeepStrictEqual(manifest.files, files.filter(item => item.path !== 'spc-manifest.json')) &&
    isDeepStrictEqual(manifest.exposedSkills, expectedSkills) &&
    isDeepStrictEqual(entries, manifest.exposedSkills) &&
    (await read(receipt.name)).equals(pretty(expected)), 'spc')
}

async function inspectRelease(root, r, context, sealed = false) {
  await existing(root)
  const [payload, receipt] = r.materials
  const names = r.materials.map(item => item.name)
  if (sealed) names.push('manifest.json')
  check(isDeepStrictEqual((await fs.readdir(root)).sort(), names.sort()), 'inventory')
  const tree = await inventory(root)
  const plugin = r.type === 'agent-plugin'
  check(plugin ? tree.get(payload.name)?.isDirectory() : tree.get(payload.name)?.isFile(), 'type')
  if (receipt) check(tree.get(receipt.name)?.isFile(), 'receipt')
  const records = []
  for (const [name, stat] of tree) {
    if (stat.isDirectory() || name === 'manifest.json') continue
    const sha256 = await streamDigest(path.join(root, name), stat)
    records.push({ path: name, size: Number(stat.size), sha256 })
  }
  for (const item of r.materials) {
    if (plugin && item === payload) continue
    const actual = records.find(record => record.path === item.name)
    check(actual?.size === item.size, 'size')
    check(actual.sha256 === item.sha256, 'digest')
  }
  if (plugin) await inspectPlugin(root, tree, records, r, context.spcManifests, sealed)
  else await inspectTar(path.join(root, payload.name), tree.get(payload.name), r)
  await unchanged(root, tree)
  return { tree, records }
}

function releaseManifest(context, input, release, createdAt) {
  validateRelease(context.identity, release)
  check(input.version === release.sourceCommit && label(input.source) && timestamp(createdAt), 'source-version')
  const { materials, ...metadata } = release
  return {
    ...makeManifest(context, input, materials, createdAt), schema: 2,
    source: input.source, release: metadata,
    readback: release.type === 'agent-plugin' ? 'sorted-file-records-v1' : 'docker-save-tar-v1',
  }
}

async function verifyRelease(context, expected, legacy) {
  const batch = await target(context)
  batch.stat = await statIfPresent(batch.target)
  check(batch.stat, 'absent', 'pending-archive')
  const file = path.join(batch.target, 'manifest.json')
  const exists = await statIfPresent(file)
  if (legacy !== undefined) {
    // Only the known PSA release, never infer a legacy format from a missing manifest.
    const { artifactId, artifactVersion } = context.identity
    const commit = 'ee3a2a083c1219a238d6b269b9ee7c84d80f875d'
    const acceptanceRef = repository + '/blob/' + commit + '/plans/PSA-publishing-self-adoption/ACCEPTANCE.md'
    check(!exists && expected === undefined && exact(legacy, ['format', 'receipt']) &&
      legacy.format === 'psa-0.2.0' && record(legacy.receipt) && artifactId === 'spe-framework' &&
      artifactVersion === '0.2.0' && context.project === 'SPE-Framework' &&
      context.assetStorage === 'local' && context.rootAlias === 'SPE-LOCAL', 'legacy')
    const r = {
      artifactId, artifactVersion, sourceCommit: commit, acceptanceRef, type: 'agent-plugin', format: 'spc-v1',
      manifestSha256: legacy.receipt.manifestSha256,
      materials: [
        { name: artifactId, size: 541732, sha256: legacy.receipt.artifactSha256 },
      ],
    }
    check(isDeepStrictEqual(legacy.receipt, spcReceipt(r)), 'legacy-receipt')
    const receipt = pretty(spcReceipt(r))
    r.materials.push({ name: 'spc-receipt.json', size: receipt.length, sha256: digest(receipt) })
    validateRelease(context.identity, r)
    await inspectRelease(batch.target, r, context)
    await sameBatch(context, batch)
    return { status: 'legacy-verified', relativePath: batch.relativePath, integrity: 'passed', retrieval: 'passed', release: r }
  }
  check(exists, 'incomplete', 'interrupted')
  const stat = await info(file)
  const raw = await controlBytes(file, stat)
  const sha256 = digest(raw)
  check(expected === undefined || expected === sha256, 'manifest-digest')
  const manifest = parseJson(raw)
  check(record(manifest) && record(manifest.release), 'manifest')
  const release = { ...manifest.release, materials: manifest.materials }
  check(isDeepStrictEqual(manifest, releaseManifest(context, manifest, release, manifest.createdAt)), 'manifest-context')
  await inspectRelease(batch.target, release, context, true)
  await sameBatch(context, batch)
  check(digest(await controlBytes(file, stat)) === sha256, 'manifest-changed')
  const verified = { manifest, integrity: 'passed', retrieval: 'passed' }
  if (expected === undefined) return { ...verified, status: 'inspected', manifestSha256: sha256 }
  const status = manifest.simulated ? 'simulated-confirmed' : 'confirmed'
  return { ...verified, status, receipt: { rootAlias: context.rootAlias, relativePath: batch.relativePath + '/manifest.json', sha256, status } }
}

// One estimate per actual volume. Co-located staging/verification must be
// included on that same row. Never lend free space across volumes.
async function releaseCapacity(root, space, tree, manifest) {
  const unknown = { status: 'unknown', reason: 'capacity', candidates: [] }
  if (!record(space) || Object.hasOwn(space, 'path')) return unknown
  const { otherVolumes = [], ...primary } = space
  if (!Array.isArray(otherVolumes)) return unknown
  const volumes = []
  const seen = new Set()
  try {
    for (const [index, row] of [{ ...primary, path: root }, ...otherVolumes].entries()) {
      const { path: directory, ...plan } = row
      if (!size(plan.overhead) || Object.keys(plan).some(key =>
        !['available', 'reserve', 'quotaRemaining', 'staging', 'verification', 'overhead'].includes(key))) return unknown
      const volume = await existing(directory)
      const { dev } = await info(volume)
      if (seen.has(dev)) return unknown
      seen.add(dev)
      const { bavail, bsize } = await fs.statfs(volume, { bigint: true })
      if (bavail < 0n || bsize <= 0n || !size(Number(bavail * bsize)) || !size(Number(bsize))) return unknown
      const unit = Number(bsize)
      let materials = 0
      let allocation = 0
      if (!index) {
        // Count directory allocation conservatively, including the two parent levels.
        allocation = unit * 2 + Math.ceil(manifest / unit) * unit - manifest
        for (const stat of tree.values()) {
          const bytes = Number(stat.size)
          if (stat.isDirectory()) allocation += unit
          else {
            materials += bytes
            allocation += Math.ceil(bytes / unit) * unit - bytes
          }
        }
      }
      const diskAvailable = Number(bavail * bsize)
      if (!size(plan.available)) return unknown
      const estimate = preflight({
        ...plan, available: Math.min(plan.available, diskAvailable),
        materials, manifest: index ? 0 : manifest, overhead: plan.overhead + allocation,
      })
      if (estimate.status === 'unknown') return unknown
      volumes.push({ ...estimate, allocation, unit, approvedAvailable: plan.available, diskAvailable })
    }
  } catch { return unknown }
  const [primaryResult, ...others] = volumes
  return { ...primaryResult, otherVolumes: others,
    ...(others.some(row => row.status !== 'sufficient') && { status: 'insufficient', candidates: [] }) }
}

async function copyRelease(context, batch, root, { tree, records }) {
  const hashes = new Map(records.map(item => [item.path, item.sha256]))
  const created = new Map([['', await info(batch.target)]])
  for (const [name, stat] of tree) {
    if (!name) continue
    const file = path.join(batch.target, name)
    const parent = path.dirname(file)
    const relative = path.relative(batch.target, parent).split(path.sep).join('/')
    const guard = async () => {
      await sameBatch(context, batch)
      await existing(parent)
      check(sameObject(created.get(relative), await info(parent)), 'changed')
    }
    await guard()
    if (stat.isDirectory()) {
      await fs.mkdir(file, { mode: 0o700 })
      await guard()
      await existing(file)
      created.set(name, await info(file))
    } else {
      const handle = await fs.open(file, 'wx', 0o600)
      try {
        const opened = await handle.stat({ bigint: true })
        await guard()
        check(sameFile(await info(file), opened), 'changed')
        const actual = await streamDigest(path.join(root, name), stat, handle)
        check(actual === hashes.get(name), 'source-digest')
        await handle.sync()
        await guard()
        check(sameFile(await info(file), opened), 'changed')
      } finally {
        await handle.close()
      }
    }
    if (!relative) batch.names.push(name)
  }
  await unchanged(root, tree)
}

async function preflightRelease(input) {
  try {
    preview(input.identity)
    return await archiveRelease(input, await bind(input), true)
  } catch (error) { return { ...failure(error), candidates: [] } }
}

async function archiveRelease(input, context, dryRun = false) {
  check(input.legacy === undefined && input.materials === undefined && input.release === undefined, 'release-input')
  check(input.approvedMaterials === true, 'approval', 'pending-configuration')
  const { source, expectedSha256 } = input
  const from = label(source) && record(context.sources) && Object.hasOwn(context.sources, source) && context.sources[source]
  check(from?.approved === true && from.path && record(from.release), 'source', 'pending-configuration')
  const root = await existing(from.path)
  for (const [a, b] of [[root, context.root], [context.root, root]]) {
    const rel = path.relative(a.toUpperCase(), b.toUpperCase())
    check(rel.startsWith('..' + path.sep) || path.isAbsolute(rel), 'source-overlap')
  }
  const rootStat = await info(context.root)
  const location = await target(context)
  const occupied = await statIfPresent(location.target)
  const previous = occupied ? await verifyRelease(context, expectedSha256) : null
  check(occupied || expectedSha256 === undefined, 'absent', 'pending-archive')
  const manifest = releaseManifest(context, input, from.release, previous?.manifest.createdAt ?? new Date().toISOString())
  const raw = Buffer.from(JSON.stringify(manifest) + '\n')
  check(raw.length <= jsonLimit, 'metadata-size')
  if (previous) check(isDeepStrictEqual(previous.manifest, manifest), 'conflict')
  const sourceData = await inspectRelease(root, from.release, context)
  if (previous) {
    if (dryRun) return { status: 'sufficient', peak: 0, reused: true }
    const trusted = expectedSha256 ?? previous.manifestSha256
    return { ...await verifyRelease(context, trusted), reused: true }
  }
  const capacity = await releaseCapacity(context.root, input.binding.space, sourceData.tree, raw.length)
  if (dryRun) return capacity
  if (capacity.status !== 'sufficient') return { status: capacity.status, reason: 'capacity', capacity, candidates: [] }
  try {
    const writer = await bind(input)
    check(writer.root === context.root && sameObject(rootStat, await info(writer.root)), 'changed')
    const batch = await claim(writer)
    await copyRelease(writer, batch, root, sourceData)
    await sameBatch(writer, batch)
    await inspectRelease(batch.target, from.release, writer)
    await put(writer, batch, 'manifest.json', raw)
    const fresh = await bind(input)
    await sameBatch(fresh, batch)
    return { ...await verifyRelease(fresh, digest(raw)), reused: false, capacity }
  } catch (error) { return { ...failure(error), capacity } }
}

export async function readAsset(input) {
  try {
    preview(input.identity)
    if (input.identity.kind === 'releases') {
      check(input.legacy !== undefined || hash(input.expectedSha256), 'expected-digest')
      return await verifyRelease(await bind(input), input.expectedSha256, input.legacy)
    }
    const result = await verify(await bind(input), input.expectedSha256)
    check(result.status !== 'inspected', 'expected-digest')
    return result
  } catch (error) { return failure(error) }
}

async function measure(root, space, materials, manifest, run) {
  if (!record(space) || Object.keys(space).some(k =>
    !['available', 'reserve', 'quotaRemaining', 'staging', 'verification'].includes(k))) {
    return { status: 'unknown', reason: 'capacity', candidates: [] }
  }
  const plan = { ...space, materials, manifest }
  const estimate = preflight(plan)
  if (estimate.status === 'unknown') return estimate
  try {
    const { bavail, bsize } = await fs.statfs(root, { bigint: true })
    if (bavail >= 0n && bsize > 0n) {
      const diskAvailable = Math.min(Number(bavail * bsize), Number.MAX_SAFE_INTEGER)
      // 工作批次和正式证据各有四级目录。只在建批时预留正式空间。
      let extra
      if (run) {
        const unit = Number(bsize)
        const { directories = [], formalReserve = 0, fileSizes = [] } = run
        let allocation = (4 + directories.length) * unit
        for (const bytes of [manifest, ...fileSizes]) allocation += Math.ceil(bytes / unit) * unit - bytes
        if (directories.length) allocation += Math.max(directories.length, Math.ceil(materials / unit)) * unit - materials
        plan.overhead = allocation + formalReserve
        extra = { unit, allocation, formalReserve }
      }
      return {
        ...preflight({ ...plan, available: Math.min(diskAvailable, plan.available) }),
        approvedAvailable: plan.available, diskAvailable,
        ...extra,
      }
    }
  } catch { /* 实际空间未知时不得回退到估算 */ }
  return { status: 'unknown', reason: 'capacity', candidates: [] }
}

const runDirs = ['scripts', 'logs', 'temp', 'outputs']
const validDirs = dirs => Array.isArray(dirs) && dirs.length > 0 &&
  new Set(dirs).size === dirs.length && dirs.every(dir => runDirs.includes(dir))
const runIdentity = identity => ({ ...identity, kind: 'runs' })
const runIndexRef = identity => relativeAssetPath(runIdentity(identity)) + '/index.json'
function validRunSource(name) {
  if (typeof name !== 'string') return false
  const parts = name.split('/')
  return parts.length > 1 && runDirs.includes(parts[0]) && parts.every(portableSegment)
}

function checkRunQuota(binding) {
  check(size(binding.space?.quotaRemaining), 'quota', 'pending-configuration')
}

// 同名根、同项目名或复制来的 index.json 均不能代替原根与仓库的实际绑定。
async function bindingDigest(context, binding) {
  const objects = []
  for (const dir of [context.root, binding.commonDir]) {
    const canonical = await existing(dir)
    const { dev, ino } = await info(canonical)
    objects.push([canonical, String(dev), String(ino)])
  }
  return digest(JSON.stringify(objects))
}

async function checkVacant(context, ...kinds) {
  for (const kind of kinds) {
    const location = await target({ ...context, identity: { ...context.identity, kind } })
    check(!await statIfPresent(location.target), 'conflict')
  }
}

export async function createRun(input) {
  try {
    const { identity, owner, version, directories, outputBytes, binding } = input
    const relativePath = preview(identity, true)
    if (Array.isArray(directories) && !directories.length && outputBytes === 0) return { status: 'no-assets' }
    check(validDirs(directories) && size(outputBytes) && outputBytes > 0, 'outputs')
    check(input.approvedMaterials === true, 'approval', 'pending-configuration')
    const context = await bind(input)
    const { project, rootAlias, assetStorage } = context
    const { formalReserve } = binding
    checkRunQuota(binding)
    check(size(formalReserve) && formalReserve > 0, 'formal-reserve', 'pending-configuration')
    check(label(owner) && version === git(input.worktree, 'rev-parse', '--verify', 'HEAD').trim(), 'metadata')
    await checkVacant(context, 'runs', 'evidence')
    const bindingSha256 = await bindingDigest(context, binding)
    const raw = pretty({
      schema: 1, project, rootAlias, assetStorage, simulated: assetStorage === 'remote', bindingSha256,
      identity, version, owner, createdAt: new Date().toISOString(), directories, outputBytes,
    })
    const capacity = await measure(context.root, binding.space, outputBytes, raw.length, { formalReserve, directories })
    if (capacity.status !== 'sufficient') return { status: capacity.status, reason: 'capacity', capacity, candidates: [] }
    const writer = await bind(input)
    check(await bindingDigest(writer, binding) === bindingSha256, 'changed')
    await checkVacant(writer, 'runs', 'evidence')
    const batch = await claim(writer)
    for (const dir of directories) {
      await sameBatch(writer, batch)
      await fs.mkdir(path.join(batch.target, dir), { mode: 0o700 })
      batch.names.push(dir)
    }
    await put(writer, batch, 'index.json', raw)
    for (const dir of directories) await existing(path.join(batch.target, dir))
    await sameBatch(writer, batch)
    check(await bindingDigest(writer, binding) === bindingSha256, 'changed')
    return { status: 'created', rootAlias, relativePath, indexRef: runIndexRef(identity),
      indexSha256: digest(raw), capacity, simulated: assetStorage === 'remote' }
  } catch (error) { return failure(error) }
}

// 只沿批准的相对路径逐段核实真实名称，不扫描其他产物，不允许文件系统别名。
async function runFile(batch, name) {
  let file = batch.target
  const parts = name.split('/')
  for (const [i, part] of parts.entries()) {
    const names = await fs.readdir(file)
    check(names.includes(part) && portableNames(names), 'run-path')
    file = await existing(path.join(file, part), i < parts.length - 1)
  }
  return file
}

async function prepareRun(context, input) {
  const { binding, sourceRef, version, materials: items } = input
  const { project, rootAlias, assetStorage, sources } = context
  const identity = runIdentity(context.identity)
  checkNames(items)
  check(sourceRef === runIndexRef(identity) && hash(binding.runIndexSha256), 'run-index')
  const run = { ...context, identity }
  const batch = await target(run)
  batch.stat = await statIfPresent(batch.target)
  check(batch.stat, 'run-absent', 'pending-archive')
  const file = await runFile(batch, 'index.json')
  const indexStat = await info(file)
  const raw = await controlBytes(file, indexStat)
  check(digest(raw) === binding.runIndexSha256, 'run-index')
  const index = parseJson(raw)
  check(record(index), 'run-index')
  const { owner, createdAt, directories, outputBytes } = index
  const bindingSha256 = await bindingDigest(context, binding)
  check(label(owner) && timestamp(createdAt) && validDirs(directories) && size(outputBytes) && outputBytes > 0 &&
    isDeepStrictEqual(index, {
      schema: 1, project, rootAlias, assetStorage, simulated: assetStorage === 'remote', bindingSha256,
      identity, version, owner, createdAt, directories, outputBytes,
    }), 'run-context')
  const materials = []
  const files = new Map()
  let remaining = outputBytes
  for (const item of items) {
    const { name, runSource, sha256 } = item
    check(exact(item, ['name', 'runSource', 'sha256']) && validRunSource(runSource) &&
      directories.includes(runSource.split('/')[0]) && hash(sha256), 'run-material')
    check(record(sources) && Object.hasOwn(sources, name) &&
      isDeepStrictEqual(sources[name], { approved: true, runSource, sha256 }), 'source', 'pending-configuration')
    await sameBatch(run, batch)
    const source = await runFile(batch, runSource)
    const stat = await info(source)
    check(stat.size <= BigInt(remaining), 'output-budget')
    const bytes = await withFile(source, stat, handle => handle.readFile())
    check(bytes.length === Number(stat.size) && digest(bytes) === sha256, 'source-digest')
    remaining -= bytes.length
    materials.push({ name, runSource, size: bytes.length, sha256 })
    files.set(name, bytes)
  }
  await sameBatch(run, batch)
  check(stable(indexStat, await info(file)) && await bindingDigest(context, binding) === bindingSha256, 'changed')
  return { materials, files, bindingSha256 }
}

export async function archive(input) {
  let capacity
  try {
    if (!['releases', 'runs'].includes(input.identity?.kind) && Array.isArray(input.materials) && !input.materials.length) return { status: 'no-assets' }
    preview(input.identity)
    const context = await bind(input)
    if (input.identity.kind === 'releases') return await archiveRelease(input, context)
    const location = await target(context)
    const occupied = await statIfPresent(location.target)
    const previous = occupied ? await verify(context, input.expectedSha256) : null
    if (previous?.status === 'at-risk') return previous
    check(input.approvedMaterials === true, 'approval', 'pending-configuration')
    checkMetadata(input, input.identity)
    // 旧清单的根外来源也可能引用同名索引。按清单和显式来源识别，不凭路径升级旧件。
    const evidence = input.identity.kind === 'evidence'
    const fromRun = evidence && (previous?.manifest.runIndexSha256 !== undefined ||
      input.binding.runIndexSha256 !== undefined ||
      (Array.isArray(input.materials) && input.materials.some(item => item?.runSource !== undefined)))
    const { materials, files, bindingSha256 } = fromRun
      ? await prepareRun(context, input) : await prepare(context, input.materials)
    const createdAt = previous?.manifest.createdAt ?? new Date().toISOString()
    const manifest = makeManifest(context, input, materials, createdAt)
    if (previous) {
      check(previous.status !== 'inspected', 'expected-digest')
      check(isDeepStrictEqual(previous.manifest, manifest), 'conflict')
      return { ...previous, reused: true }
    }
    check(input.expectedSha256 === undefined, 'absent', 'pending-archive')
    // 普通来源先按原契约核验。已有工作批次只能走同批封存，不能用其他引用抢占。
    if (evidence && !fromRun) {
      await checkVacant(context, 'runs')
      if (input.sourceRef.toLowerCase() === runIndexRef(input.identity).toLowerCase()) {
        check(input.materials.every(item => item.text === undefined), 'run-material')
      }
    }
    if (fromRun) checkRunQuota(input.binding)
    const raw = Buffer.from(JSON.stringify(manifest) + '\n')
    const added = materials.reduce((sum, item) => sum + (item.reference ? 0 : item.size), 0)
    capacity = await measure(context.root, input.binding.space, added, raw.length,
      fromRun && { fileSizes: materials.map(item => item.size) })
    if (capacity.status !== 'sufficient') return { status: capacity.status, reason: 'capacity', capacity, candidates: [] }
    const writer = await bind(input)
    check(writer.root === context.root, 'changed')
    if (fromRun) check(await bindingDigest(writer, input.binding) === bindingSha256, 'changed')
    else if (evidence) await checkVacant(writer, 'runs')
    const batch = await claim(writer)
    for (const [name, bytes] of files) await put(writer, batch, name, bytes)
    await put(writer, batch, 'manifest.json', raw)
    const fresh = await bind(input)
    await sameBatch(fresh, batch)
    return { ...await verify(fresh, digest(raw)), reused: false, capacity }
  } catch (error) {
    return { ...failure(error), ...(capacity && { capacity }) }
  }
}

// 从所属环境和工作或资产查同组批次。探针只用来向共享解析器询问父级，不创建探针目录。
export async function queryAssets(input) {
  try {
    const { group } = input
    const releases = group?.kind === 'releases'
    const field = releases ? 'artifactVersion' : group?.kind === 'evidence' ? 'runId' : 'restorePointId'
    check(record(group) && !Object.hasOwn(group, field), 'group')
    const probe = { ...group, [field]: randomUUID() }
    preview(probe)
    const context = await bind({ ...input, identity: probe })
    const parent = path.dirname((await target(context)).target)
    const entries = []
    if (await statIfPresent(parent)) {
      for (const id of (await fs.readdir(parent)).sort()) {
        const identity = { ...group, [field]: id }
        try {
          preview(identity)
          const entry = { ...context, identity }
          entries.push({ id, ...await (releases ? verifyRelease(entry) : verify(entry)) })
        } catch (error) {
          entries.push({ ...failure(error), ...(label(id) && { id }) })
        }
      }
    }
    return { status: entries.every(entry => entry.receipt || entry.status === 'inspected') ? 'complete' : 'partial', entries }
  } catch (error) { return failure(error) }
}

// 只在本次重新读回的同一组内预览。外部复核与清单摘要绑定，不回写原件。
export async function previewRetention(input) {
  const candidates = []
  const points = []
  try {
    const query = await queryAssets(input)
    if (!query.entries) return { ...query, candidates }
    const backups = input.group.kind === 'backups'
    const releases = input.group.kind === 'releases'
    const { reviews = [], protectedPoint, requireRecovery = true, newPointId } = input
    check(Array.isArray(reviews) && typeof requireRecovery === 'boolean', 'policy')
    const orders = new Set()
    const byId = new Map()
    for (const review of reviews) {
      check(record(review) && !byId.has(review.id) && Array.isArray(review.holds) &&
        review.holds.every(label) && hash(review.sha256), 'review')
      if (backups) {
        const updated = review.recovery !== undefined
        if (updated) {
          check(exact(review.recovery, ['status', 'proof']) && label(review.recovery.proof) &&
            ['passed', 'failed'].includes(review.recovery.status), 'recovery')
        }
        check(exact(review, ['id', 'sha256', 'holds', 'order', ...(updated ? ['recovery'] : [])]) &&
          size(review.order) && review.order > 0 && !orders.has(review.order), 'confirmation')
        orders.add(review.order)
      } else if (releases && Object.hasOwn(review, 'retireRef')) {
        check(exact(review, ['id', 'sha256', 'holds', 'retireRef']) && reference(review.retireRef), 'retirement')
      } else {
        check(exact(review, ['id', 'sha256', 'holds', 'retainUntil']) &&
          timestamp(review.retainUntil), 'expiry')
      }
      byId.set(review.id, review)
    }
    if (protectedPoint !== undefined) {
      check(backups && exact(protectedPoint, ['id', 'name', 'release']) &&
        label(protectedPoint.name) && label(protectedPoint.release) && byId.has(protectedPoint.id), 'protection')
    }
    for (const entry of query.entries) {
      const { id, receipt, integrity, retrieval } = entry
      const review = byId.get(id)
      const reasons = [...(review?.holds ?? [])]
      const confirmed = !!review && review.sha256 === (entry.manifestSha256 ?? receipt?.sha256)
      if (!confirmed) reasons.push(entry.reason ?? 'unconfirmed')
      if (protectedPoint && protectedPoint.id === id) reasons.push('protected-' + protectedPoint.name)
      if (!backups && confirmed && Date.parse(review.retainUntil) > Date.now()) reasons.push('unexpired')
      const recovery = confirmed && review.recovery ? review.recovery.status : entry.recovery
      const pending = reasons.some(reason => ['writing', 'unconfirmed'].includes(reason))
      const recoverable = recovery === 'passed' || (!requireRecovery && recovery === 'unknown')
      const valid = confirmed && !pending && (!backups || recoverable)
      if (backups && confirmed && !recoverable) reasons.push('recovery')
      points.push({
        id, valid, reasons, integrity: integrity ?? 'unknown', retrieval: retrieval ?? 'unknown',
        ...(backups && { order: review?.order, recovery: recovery ?? 'unknown' }),
      })
    }
    check([...byId.keys()].every(id => points.some(point => point.id === id)), 'stale-review')
    if (backups && points.length) {
      const valid = points.filter(p => p.valid).sort((a, b) => b.order - a.order)
      for (const point of valid.slice(0, 2)) point.reasons.push('recent')
      if (!valid.length || valid[0].id !== newPointId || valid.length !== points.length) {
        return { status: 'blocked', reason: 'unconfirmed', points, candidates }
      }
    }
    if (query.status === 'partial') return { status: 'blocked', reason: 'partial', points, candidates }
    for (const point of points) if (point.valid && !point.reasons.length) candidates.push(point.id)
    return { status: 'preview', points, candidates }
  } catch (error) { return { ...failure(error), points, candidates } }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const actions = { createRun, archive, readAsset, queryAssets, preflight, previewRetention }
  try {
    const [action, ...rest] = process.argv.slice(2)
    check(!rest.length && Object.hasOwn(actions, action), 'action')
    let json = ''
    for await (const chunk of process.stdin.setEncoding('utf8')) json += chunk
    const result = await actions[action](JSON.parse(json))
    process.stdout.write(JSON.stringify(result) + '\n')
    if (!['created', 'confirmed', 'simulated-confirmed', 'complete', 'sufficient', 'preview', 'no-assets', 'legacy-verified'].includes(result.status)) {
      process.exitCode = 1
    }
  } catch {
    process.stderr.write('Expected one EAC action and a JSON object on stdin\n')
    process.exitCode = 2
  }
}
