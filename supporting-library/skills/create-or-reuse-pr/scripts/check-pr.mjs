import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

// Compare a GitHub REST pull response to facts read from the published worktree.
export function inspectPull(candidate, pull, parent) {
  const problems = []
  const origin = new URL(candidate.origin)
  const repo = origin.pathname.replace(/^\//, '').replace(/\.git$/, '').toLowerCase()
  const matchesRepo = side => {
    if (!side?.repo?.html_url) return false
    const url = new URL(side.repo.html_url)
    return url.host.toLowerCase() === origin.host.toLowerCase() &&
      url.pathname.replace(/^\//, '').toLowerCase() === repo
  }
  let target = candidate.prTarget
  if (parent) {
    if (candidate.childPrTarget !== 'parent-head' || parent.state !== 'open' ||
        !matchesRepo(parent.head) || !matchesRepo(parent.base) ||
        parent.base.ref !== target || !parent.head.ref || parent.number === pull.number) {
      problems.push('parent PR does not match the child policy')
    }
    target = parent.head?.ref
  }
  if (!matchesRepo(pull.head) || !matchesRepo(pull.base)) problems.push('unexpected source or target repository')
  if (!candidate.branch || pull.head?.ref !== candidate.branch) problems.push('unexpected source branch')
  if (!target || pull.base?.ref !== target) problems.push('unexpected target branch')
  if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(candidate.head) || pull.head?.sha !== candidate.head) problems.push('candidate head changed')
  if (pull.state !== 'open') problems.push('PR is not open')
  return { url: pull.html_url, head: pull.head?.sha, target: pull.base?.ref, problems }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [candidate, pull, parent] = process.argv.slice(2).map(file => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')))
    const result = inspectPull(candidate, pull, parent)
    console.log(JSON.stringify(result))
    if (result.problems.length) process.exitCode = 1
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
