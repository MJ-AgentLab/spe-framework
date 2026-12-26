import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const oid = id => typeof id === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(id) && !/^0+$/.test(id)
const number = n => Number.isSafeInteger(n) && n > 0

// Some list responses omit merged. A test merge SHA does not imply a merge.
export function validMergeFacts(p, legacy = false) {
  const merged = typeof p.merged_at === 'string' && p.merged_at.trim() !== ''
  return ['open', 'closed'].includes(p.state) &&
    (merged ? p.state === 'closed' : p.merged_at === null || (legacy && !Object.hasOwn(p, 'merged_at'))) &&
    (!Object.hasOwn(p, 'merged') || p.merged === merged)
}

export function childPair(issue, child, parent) {
  const matches = pr => {
    const branch = /^(feature|fix|docs|chore)\/([1-9][0-9]*)-[a-z0-9]+(?:-[a-z0-9]+)*$/.exec(pr.head?.ref)
    return branch && Number(branch[2]) === issue && (!Object.hasOwn(pr, 'issue') || pr.issue === issue) &&
      number(pr.number) && oid(pr.head.sha) && oid(pr.base?.sha) &&
      pr.title?.startsWith(branch[1] + ': ') && pr.title.endsWith(' (#' + issue + ')')
  }
  return number(issue) && matches(child) && matches(parent) && child.number !== parent.number &&
    (!Object.hasOwn(child, 'parentNumber') || child.parentNumber === parent.number) &&
    parent.base.ref === 'main' && child.base.ref === parent.head.ref && child.head.ref !== parent.head.ref
}

// Compare a GitHub REST pull response to facts read from the published worktree.
export function inspectIdentity(candidate, pull, parent) {
  const explicit = 'model' in candidate || 'targets' in candidate || 'policyHash' in candidate
  if (explicit) {
    if (!parent || candidate.model !== 'github-flow' || candidate.route !== 'task' ||
        candidate.prTarget !== 'main' || candidate.target !== 'main' ||
        parent.base?.sha !== candidate.targetOid || !oid(parent.head?.sha) ||
        parent.head.sha !== pull.base?.sha || parent.head.ref === candidate.branch) {
      throw Error('Use check-delivery.mjs with the actual policy, task and target evidence')
    }
  }
  const problems = []
  if (!validMergeFacts(pull, !explicit) || (parent && !validMergeFacts(parent, !explicit))) {
    problems.push('conflicting PR merge facts')
  }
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
        (explicit && (!childPair(candidate.issue, pull, parent) || pull.head.sha === pull.base.sha)) ||
        parent.head?.ref === candidate.branch ||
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
  if (!parent && candidate.targetOid && pull.base?.sha !== candidate.targetOid) problems.push('target base changed')
  return { url: pull.html_url, head: pull.head?.sha, target: pull.base?.ref, problems }
}

export function inspectPull(candidate, pull, parent) {
  const result = inspectIdentity(candidate, pull, parent)
  if (pull.state !== 'open') result.problems.push('PR is not open')
  return result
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
