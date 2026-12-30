import { lstat, readdir, realpath } from 'node:fs/promises'
import path from 'node:path'

const workBatch = ['kind', 'environment', 'workId', 'runId']
const backups = ['kind', 'environment', 'assetType', 'assetId', 'restorePointId']
const releases = ['kind', 'artifactId', 'artifactVersion']
const device = /^(?:con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]|conin\$|conout\$) *(?:\.|$)/i

// Identity is independent of placement. Never slugify, trim or silently fold a supplied ID.
export function relativeAssetPath(identity) {
  const kind = identity?.kind
  const fields = kind === 'evidence' || kind === 'runs' ? workBatch
    : kind === 'backups' ? backups : kind === 'releases' ? releases : null
  if (!fields || typeof identity !== 'object' || Reflect.ownKeys(identity).length !== fields.length ||
      !fields.every(field => Object.hasOwn(identity, field))) {
    throw new TypeError('Expected exactly one complete EAC identity')
  }
  return fields.map(field => {
    const id = field === 'kind' ? kind : identity[field]
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-][a-zA-Z0-9._-]{0,254}$/.test(id) ||
        id.endsWith('.') || device.test(id) || (field === 'environment' && id !== id.toLowerCase())) {
      throw new TypeError('Unsafe EAC identifier: ' + field)
    }
    return id
  }).join('/')
}

function localPath(input) {
  const windows = process.platform === 'win32'
  if (typeof input !== 'string' || !path.isAbsolute(input) || /^[\\/]{2}/.test(input) ||
      (windows && !/^[A-Za-z]:[\\/]/.test(input)) || input.includes('\0')) {
    throw new TypeError('Expected an absolute local EAC boundary')
  }
  const parts = input.slice(path.parse(input).root.length).split(path.sep === '/' ? '/' : /[\\/]/)
  if (parts.some(part => part === '.' || part === '..' ||
      (windows && (/[. ]$|[<>:"|?*]/.test(part) || device.test(part))))) {
    throw new TypeError('Ambiguous EAC boundary')
  }
  return path.resolve(input)
}

async function checkDirectory(dir) {
  const info = await lstat(dir)
  if (info.isSymbolicLink() || !info.isDirectory()) throw new Error('Expected a directory without links')
}

// Inspect each prefix before following it. A future exclusion may have a missing suffix.
async function boundary(input, allowMissing = false) {
  const absolute = localPath(input)
  let current = path.parse(absolute).root
  const parts = absolute.slice(current.length).split(path.sep).filter(Boolean)
  for (const [index, part] of parts.entries()) {
    const next = path.join(current, part)
    try {
      await checkDirectory(next)
    } catch (error) {
      if (!allowMissing || error.code !== 'ENOENT') throw error
      return path.join(localPath(await realpath(current)), ...parts.slice(index))
    }
    current = next
  }
  const canonical = localPath(await realpath(current))
  if (path.relative(absolute, canonical)) throw new Error('EAC boundary changed during resolution')
  return canonical
}

function contains(parent, child) {
  const relative = path.relative(parent.toUpperCase(), child.toUpperCase())
  return !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep)
}

function comparisonKey(name) {
  return name.normalize('NFKC').replace(/[. ]+$/, '').toUpperCase()
}

// Never derive file paths from an unverified manifest or TAR member.
export function portableSegment(name) {
  return typeof name === 'string' && name.length > 0 && name.length <= 255 &&
    !/[\x00-\x1f<>:"/\\|?*\uFFFD]|[. ]$/.test(name) && !device.test(name) &&
    name.normalize('NFKC') === name && !/^\.git$/i.test(name)
}

export function portableNames(names) {
  return names.every(portableSegment) && new Set(names.map(comparisonKey)).size === names.length
}

// Caller supplies the complete exclusion set and rechecks before writing and reading.
export async function resolveAssetTarget({ root, identity, excludedRoots }) {
  const relativePath = relativeAssetPath(identity)
  if (!Array.isArray(excludedRoots) || !excludedRoots.length) throw new TypeError('Missing EAC exclusions')
  const canonical = await boundary(root)
  if (canonical === path.parse(canonical).root) throw new Error('Expected a project-specific EAC root')
  for (const excluded of excludedRoots) {
    const other = await boundary(excluded, true)
    if (contains(canonical, other) || contains(other, canonical)) throw new Error('EAC root overlaps an exclusion')
  }

  let parent = canonical
  for (const part of relativePath.split('/')) {
    const key = comparisonKey(part)
    const names = await readdir(parent)
    if (names.some(name => name !== part && comparisonKey(name) === key)) {
      throw new Error('Ambiguous EAC path or case collision')
    }
    const next = path.join(parent, part)
    if (!names.includes(part)) {
      // A filesystem alias (e.g. a short name) must not look like an unused path.
      try {
        await lstat(next)
      } catch (error) {
        if (error.code === 'ENOENT') break
        throw error
      }
      throw new Error('Unexpected EAC alias or concurrent creation')
    }
    await checkDirectory(next)
    if (await realpath(next) !== next) throw new Error('EAC target changed during resolution')
    parent = next
  }
  return { root: canonical, relativePath, target: path.join(canonical, relativePath) }
}
