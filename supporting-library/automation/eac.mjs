// Node.js 22 · 只读项目绑定由调用者提供，CLI 从标准输入接收相同的 JSON。
import { spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { relativeAssetPath, resolveAssetTarget } from './eac-paths.mjs'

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
    if (['size', 'digest', 'source-digest', 'write-mismatch', 'manifest-digest', 'manifest-changed'].includes(error.message)) {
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
export function preflight({ available, reserve, quotaRemaining, materials, manifest, staging, verification } = {}) {
  const peak = materials + manifest + staging + verification
  if (![available, reserve, materials, manifest, staging, verification, peak].every(size) ||
      (quotaRemaining !== undefined && !size(quotaRemaining))) {
    return { status: 'unknown', reason: 'capacity', candidates: [] }
  }
  const budget = Math.min(Math.max(0, available - reserve), quotaRemaining ?? available)
  const gap = Math.max(0, peak - budget)
  return {
    status: gap ? 'insufficient' : 'sufficient',
    available, reserve, quotaRemaining, materials, manifest, staging, verification, budget, peak, gap,
    ...(gap ? { candidates: [] } : {}),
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

function checkMetadata({ version, owner, sourceRef, limitations, backup }, kind, sealed = false) {
  check(label(version) && label(owner) && typeof sourceRef === 'string' &&
    sourceRef.split('/').every(label) && Array.isArray(limitations) && limitations.every(label), 'metadata')
  if (kind === 'evidence') return check(backup === undefined, 'backup')
  check(record(backup) && ['passed', 'failed', 'unknown'].includes(backup.recovery) &&
    exact(backup, ['dependencies', 'method', 'recovery', ...(backup.recovery === 'unknown' ? [] : ['proof']),
      ...(sealed ? ['retrieval'] : [])]) &&
    Array.isArray(backup.dependencies) && backup.dependencies.every(label) && label(backup.method) &&
    (backup.recovery === 'unknown' || label(backup.proof)), 'backup')
}

function makeManifest(context, input, materials, createdAt, sealed = false) {
  const { project, rootAlias, assetStorage, identity } = context
  const { version, owner, sourceRef, limitations, backup } = input
  checkMetadata(input, identity.kind, sealed)
  return {
    schema: 1, project, rootAlias, assetStorage, simulated: assetStorage === 'remote', identity,
    version, owner, sourceRef, limitations, createdAt, materials, status: 'sealed',
    integrity: 'sha256', readback: 'reopen-and-compare',
    ...(identity.kind === 'backups' ? { backup: { ...backup, retrieval: 'passed' } } : {}),
  }
}

function validateManifest(context, raw) {
  let m
  try { m = JSON.parse(raw) } catch { throw new AssetError('manifest') }
  check(record(m) && timestamp(m.createdAt), 'manifest')
  checkNames(m.materials)
  for (const item of m.materials) {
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
  return { project, rootAlias, assetStorage, root, excludedRoots, pendingRemoval, sources: b.sources, identity: input.identity }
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

function preview(identity) {
  try { return relativeAssetPath(identity) } catch { throw new AssetError('identity') }
}

function sameFile(current, opened) {
  return current.isFile() && current.nlink === 1 && current.dev === opened.dev && current.ino === opened.ino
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

export async function readAsset(input) {
  try {
    preview(input.identity)
    return await verify(await bind(input), input.expectedSha256)
  } catch (error) { return failure(error) }
}

async function measure(root, space, materials, manifest) {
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
      return {
        ...preflight({ ...plan, available: Math.min(diskAvailable, plan.available) }),
        approvedAvailable: plan.available, diskAvailable,
      }
    }
  } catch { /* 实际空间未知时不得回退到估算 */ }
  return { status: 'unknown', reason: 'capacity', candidates: [] }
}

export async function archive(input) {
  let capacity
  try {
    if (Array.isArray(input.materials) && !input.materials.length) return { status: 'no-assets' }
    preview(input.identity)
    const context = await bind(input)
    const location = await target(context)
    const occupied = await statIfPresent(location.target)
    const previous = occupied ? await verify(context, input.expectedSha256) : null
    if (previous?.status === 'at-risk') return previous
    check(input.approvedMaterials === true, 'approval', 'pending-configuration')
    checkMetadata(input, input.identity.kind)
    const { materials, files } = await prepare(context, input.materials)
    const createdAt = previous?.manifest.createdAt ?? new Date().toISOString()
    const manifest = makeManifest(context, input, materials, createdAt)
    if (previous) {
      check(isDeepStrictEqual(previous.manifest, manifest), 'conflict')
      return { ...previous, reused: true }
    }
    check(input.expectedSha256 === undefined, 'absent', 'pending-archive')
    const raw = Buffer.from(JSON.stringify(manifest) + '\n')
    const added = materials.reduce((sum, item) => sum + (item.reference ? 0 : item.size), 0)
    capacity = await measure(context.root, input.binding.space, added, raw.length)
    if (capacity.status !== 'sufficient') return { status: capacity.status, reason: 'capacity', capacity, candidates: [] }
    const writer = await bind(input)
    check(writer.root === context.root, 'changed')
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
    const field = group?.kind === 'evidence' ? 'runId' : 'restorePointId'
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
          entries.push({ id, ...await verify({ ...context, identity }) })
        } catch (error) {
          entries.push({ ...failure(error), ...(label(id) && { id }) })
        }
      }
    }
    return { status: entries.every(entry => entry.receipt) ? 'complete' : 'partial', entries }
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
      const confirmed = !!receipt && !!review && review.sha256 === receipt.sha256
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
  const actions = { archive, readAsset, queryAssets, preflight, previewRetention }
  try {
    const [action, ...rest] = process.argv.slice(2)
    check(!rest.length && Object.hasOwn(actions, action), 'action')
    let json = ''
    for await (const chunk of process.stdin.setEncoding('utf8')) json += chunk
    const result = await actions[action](JSON.parse(json))
    process.stdout.write(JSON.stringify(result) + '\n')
    if (!['confirmed', 'simulated-confirmed', 'complete', 'sufficient', 'preview', 'no-assets'].includes(result.status)) {
      process.exitCode = 1
    }
  } catch {
    process.stderr.write('Expected one EAC action and a JSON object on stdin\n')
    process.exitCode = 2
  }
}
