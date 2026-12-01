// Usage: node check-docs.mjs ROOT ENTRY.md [ENTRY.md ...] (Node 18+).
// Checks single-line inline links and images, including <paths with spaces>
// and plain ATX heading fragments. Directory and non-Markdown targets are
// checked for existence only. Path case follows the host filesystem.
// HTTP(S) and mailto URLs are counted and skipped. Reference links,
// HTML, multiline markup, indented code blocks and renderer-specific heading
// IDs are outside this checker’s Markdown subset.
import { readFileSync, realpathSync, statSync } from 'node:fs'
import path from 'node:path'

const inlineCode = /(?<!`)(`+)(?!`)(.*?)\1(?!`)/g
const inlineLink = /(?<!\\)\[(?:\\.|[^\]\\])*\]\(\s*(?:<([^>]+)>|((?:[^\s()<>]|\([^\s()<>]*\))+))(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g

function readMarkdown(file) {
  const anchors = new Set()
  const links = []
  let fence
  const content = readFileSync(file, 'utf8')
  if (!content.trim()) throw Error(`empty Markdown document: ${file}`)
  const lines = content.replace(/^\uFEFF/, '').split(/\r?\n/)
  for (const [index, line] of lines.entries()) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
    if (fence) {
      if (marker && marker[1].startsWith(fence) && !marker[2].trim()) fence = undefined
      continue
    }
    if (marker) {
      fence = marker[1]
      continue
    }
    const heading = /^ {0,3}#{1,6}[ \t]+(.+)$/.exec(line)
    if (heading) {
      const base = heading[1].replace(/[ \t]+#+[ \t]*$/, '').trim().toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').replace(/ /g, '-')
      let anchor = base
      for (let suffix = 1; anchors.has(anchor); suffix++) anchor = `${base}-${suffix}`
      anchors.add(anchor)
    }
    for (const match of line.replace(inlineCode, 'CODE').matchAll(inlineLink)) {
      links.push({ target: match[1] ?? match[2], line: index + 1 })
    }
  }
  return { anchors, links }
}

function inside(root, target) {
  const relative = path.relative(root, target)
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

function resolveTarget(root, directory, name) {
  if (/[\\]/.test(name) || /^[a-z]:/i.test(name) || path.isAbsolute(name)) {
    throw Error('expected a relative path with forward slashes')
  }
  const absolute = path.resolve(directory, name)
  if (!inside(root, absolute)) throw Error('path leaves the root')
  const real = realpathSync.native(absolute)
  if (!inside(root, real)) throw Error('resolved path leaves the root')
  if (path.relative(absolute, real)) throw Error('link aliases are outside the supported scope')
  return real
}

function check(rootName, entries) {
  const root = realpathSync.native(rootName)
  if (!statSync(root).isDirectory()) throw Error('ROOT must be a directory')
  const docs = new Map()
  function addDocument(file) {
    if (!docs.has(file)) docs.set(file, readMarkdown(file))
    return docs.get(file)
  }
  let errors = 0
  for (const entry of entries) {
    try {
      const relativeEntry = process.platform === 'win32' ? entry.replaceAll('\\', '/') : entry
      const file = resolveTarget(root, root, relativeEntry)
      if (!/\.md$/i.test(file) || !statSync(file).isFile()) throw Error('expected a Markdown file')
      addDocument(file)
    } catch (error) {
      console.error(`${entry} — ${error.message}`)
      errors++
    }
  }

  let checked = 0
  let external = 0
  // Map iteration includes newly discovered documents and terminates on cycles.
  for (const [source, { links }] of docs) {
    for (const { target, line } of links) {
      if (/^(?:https?:\/\/|mailto:)/i.test(target)) {
        external++
        continue
      }
      try {
        if (/^[a-z][a-z\d+.-]*:/i.test(target)) throw Error('unsupported URI scheme')
        const [, name, fragment] = /^([^#]*)(?:#(.*))?$/.exec(target)
        if (name.includes('?')) throw Error('local query strings are outside the supported scope')
        const file = name ? resolveTarget(root, path.dirname(source), decodeURIComponent(name)) : source
        const info = statSync(file)
        if (info.isFile() && /\.md$/i.test(file)) {
          const doc = addDocument(file)
          if (fragment && !doc.anchors.has(decodeURIComponent(fragment))) throw Error('heading not found')
        } else if (fragment || !(info.isFile() || info.isDirectory())) {
          throw Error('expected a file, directory, or Markdown heading')
        }
        checked++
      } catch (error) {
        console.error(`${path.relative(root, source)}:${line}: ${target} — ${error.message}`)
        errors++
      }
    }
  }
  console.log(`documents=${docs.size} local_links_ok=${checked} external_skipped=${external} errors=${errors}`)
  return errors ? 1 : 0
}

try {
  const [root, ...entries] = process.argv.slice(2)
  if (!root || !entries.length) throw Error('Usage: node check-docs.mjs ROOT ENTRY.md [ENTRY.md ...]')
  process.exitCode = check(root, entries)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
