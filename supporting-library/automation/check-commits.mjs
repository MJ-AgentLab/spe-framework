// Read only. The task and adoption decision must come from the reviewed project records.
import { execFileSync } from 'node:child_process'
import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const oid = x => typeof x === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(x) && !/^0+$/.test(x)
const text = x => typeof x === 'string' && x.trim() !== ''
const ordinary = ['feature', 'fix', 'docs', 'chore']
const defaults = ['feat', 'fix', 'docs', 'chore']

export function checkMessage(message, reference, types = defaults) {
  const [title, spacer, ...body] = message.replace(/\r\n/g, '\n').split('\n')
  const header = /^([a-z][a-z0-9-]*)(?:\(([^()\r\n]+)\))?(!)?: (\S.*)$/i.exec(title)
  const errors = []
  if (!header || !types.includes(header[1].toLowerCase()) ||
      (header[2] && header[2].trim() !== header[2])) errors.push('invalid type, scope or description')
  if (spacer) errors.push('blank line required after subject')
  // Free-form prose is not a trailer. A breaking marker must start a footer block.
  for (const [i, line] of body.entries()) {
    if (!/^breaking[ -]change\s*:/i.test(line)) continue
    let first = i
    while (first && body[first - 1].trim()) first--
    if (!/^BREAKING[ -]CHANGE: \S/.test(line) ||
        !/^(?:[A-Za-z0-9-]+|BREAKING CHANGE)(?:: | #)\S/.test(body[first])) errors.push('invalid breaking footer')
  }
  if (!message.split(/[^\p{L}\p{N}_#-]+/u).includes(reference)) errors.push('missing task reference')
  return errors
}

// A stabilization fix has its own issue. The release is a pinned destination,
// never an override of the ordinary fix route.
export function checkStabilization(task) {
  const r = task.stabilization
  if (task.model !== 'git-flow' || !Number.isSafeInteger(task.issue) || task.issue <= 0 ||
      !text(task.branch) || !task.branch.startsWith('fix/' + task.issue + '-') || !text(task.scope) ||
      !text(r?.branch) || !/^release\/[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*$/.test(r.branch) ||
      r.status !== 'active' || !Number.isSafeInteger(r.issue) || r.issue <= 0 || r.issue === task.issue ||
      !text(r.scope) || !text(r.evidence) || !text(task.baselineEvidence) || !oid(r.tip) ||
      task.baselineRef !== 'refs/heads/' + r.branch || task.baselineOid !== r.tip || task.head === r.tip ||
      task.releases !== undefined) throw Error('invalid stabilization assignment or release baseline')
  return r
}

function adoption(type, rule) {
  if (!['legacy', 'conventional'].includes(rule?.mode) || !text(rule.decision)) throw Error('missing adoption decision')
  const extra = rule.extraTypes ?? []
  if (!Array.isArray(extra) || !extra.every(t => typeof t === 'string' && /^[a-z][a-z0-9-]*$/.test(t) && t !== 'feature')) {
    throw Error('invalid extension types')
  }
  if (rule.mode === 'legacy' && (!ordinary.includes(type) || rule.effectiveAfter != null)) throw Error('ambiguous legacy rule')
  return { type, mode: rule.mode, types: [...defaults, ...extra] }
}

// Called only after replaying the release and every saved pre-close delivery.
// A platform merge transfers ownership of no release commit. Attribute just
// the linear, second-parent-only fix range, checking every message below.
function releaseSources(git, task, record, exceptions, imported, ancestor) {
  const chain = git('rev-list', '--first-parent', '--parents', task.baselineOid + '..' + task.head)
    .split('\n').map(line => line.split(' '))
  if (chain.at(-1)[1] !== task.baselineOid) throw Error('release cut is not on the first-parent chain')
  // A merge carried in by a sync cannot declare another exception on this release.
  const firstParents = new Map(chain.map(([id, ...parents]) => [id, parents]))
  for (const id of exceptions.keys()) {
    if (!firstParents.has(id)) throw Error('merge exception outside the release first-parent chain')
  }
  const sources = new Map()
  const merges = new Map()
  for (const { task: from, number, record: saved } of record.inbound ?? []) {
    const result = saved.targets[task.branch].step.result
    const merge = result.oid
    if (exceptions.get(merge) === 'sync-merge') throw Error('release input cannot be a sync exception')
    merges.set(merge, Date.parse(saved.pulls.find(p => p.number === number).merged_at))
    if (!from.stabilization) continue
    const { baselineOid, head, commitRule } = from
    const parents = firstParents.get(merge)
    if (result.method !== 'merge' || exceptions.get(merge) !== 'platform-merge' ||
        parents?.length !== 2 || parents[0] !== baselineOid || parents[1] !== head ||
        git('rev-parse', merge + '^{tree}') !== git('rev-parse', head + '^{tree}')) {
      throw Error('wrong platform merge, release parents or fix content')
    }
    const format = adoption('fix', commitRule)
    if (from.localId != null || (commitRule.exceptions !== undefined &&
        (!Array.isArray(commitRule.exceptions) || commitRule.exceptions.length))) throw Error('ambiguous fix identity or exceptions')
    ancestor(task.commitRule.effectiveAfter, baselineOid)
    if (format.mode === 'conventional') ancestor(commitRule.effectiveAfter, baselineOid)
    let previous = baselineOid
    for (const line of git('rev-list', '--reverse', '--parents', baselineOid + '..' + head).split('\n')) {
      const [id, parent, ...others] = line.split(' ')
      if (!oid(id) || parent !== previous || others.length || sources.has(id) || imported.has(id) || exceptions.has(id)) {
        throw Error('nonlinear or overlapping stabilization history')
      }
      sources.set(id, { format, reference: '#' + from.issue, number, merge })
      previous = id
    }
    if (previous !== head) throw Error('incomplete stabilization history')
  }
  if (!sources.size) throw Error('missing verified stabilization input')
  // The local chain is newest first, even when release commits separate two inputs.
  let later = Infinity
  for (const [id, parents] of firstParents) {
    if (imported.has(id)) throw Error('sync overlaps release history')
    if (parents.length > 1 && !exceptions.has(id)) throw Error('unclassified release merge')
    if (exceptions.get(id) === 'platform-merge' && !merges.has(id)) throw Error('unrecorded platform merge')
    if (merges.has(id)) {
      const merged = merges.get(id)
      if (!(merged <= later)) throw Error('release input merge time contradicts first-parent order')
      later = merged
    }
  }
  return sources
}

export function checkCommits(root, task) {
  return inspectRange(root, task)
}

function inspectRange(root, task, record) {
  const git = (...args) => execFileSync('git', ['--no-optional-locks', '--no-replace-objects', '-C', root, ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd()
  const { branch, head, baselineOid, commitRule: rule } = task
  const local = task.localId
  const reference = local ?? '#' + task.issue
  if (local != null ? !(typeof local === 'string' && /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/.test(local) && task.issue == null)
    : !(Number.isSafeInteger(task.issue) && task.issue > 0)) throw Error('expected one task identity')
  if (!oid(head) || !oid(baselineOid) || resolve(git('rev-parse', '--show-toplevel')) !== resolve(root) ||
      git('symbolic-ref', 'HEAD') !== 'refs/heads/' + branch || git('rev-parse', 'HEAD') !== head ||
      git('rev-parse', '--is-shallow-repository') !== 'false') throw Error('wrong or incomplete checkout')
  if (task.origin && git('remote', 'get-url', 'origin') !== task.origin) throw Error('unexpected origin')
  // --no-replace-objects does not suppress grafts. Never alter the checkout to bypass them.
  if (record && (process.env.GIT_GRAFT_FILE !== undefined ||
      statSync(git('rev-parse', '--path-format=absolute', '--git-path', 'info/grafts'), { throwIfNoEntry: false }))) {
    throw Error('cannot verify release history with Git grafts')
  }
  const type = branch.split('/')[0]
  if (type === 'release') {
    if (!/^release\/[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*$/.test(branch) || !text(task.baselineEvidence)) throw Error('release task missing')
  } else if (![...ordinary, 'hotfix'].includes(type) || !branch.startsWith(type + '/' + (local ?? task.issue) + '-') ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(branch.slice((type + '/' + (local ?? task.issue) + '-').length))) {
    throw Error('task branch mismatch')
  }
  const format = adoption(type, rule)
  const conventional = format.mode === 'conventional'
  const ancestor = (a, b) => {
    if (!oid(a) || git('cat-file', '-t', a) !== 'commit') throw Error('invalid pinned commit')
    git('merge-base', '--is-ancestor', a, b)
  }
  ancestor(baselineOid, head)
  if (Object.hasOwn(task, 'stabilization')) {
    checkStabilization(task)
    if (git('rev-list', '--merges', '-1', baselineOid + '..' + head)) throw Error('merged stabilization history')
  }
  if (conventional) ancestor(rule.effectiveAfter, head)
  const all = git('rev-list', '--reverse', baselineOid + '..' + head).split('\n').filter(Boolean)
  // An independent release may point exactly at its recorded cut from develop.
  // This says nothing about the diff against a publication or backfill target.
  if (!all.length && (type !== 'release' || task.baselineRef !== 'refs/heads/develop' ||
      head !== baselineOid)) throw Error('empty task range')
  const active = conventional ? new Set(git('rev-list', head, '^' + baselineOid, '^' + rule.effectiveAfter).split('\n')) : null
  const exceptions = new Map()
  const imported = new Set()
  for (const row of rule.exceptions ?? []) {
    if (!all.includes(row.oid) || exceptions.has(row.oid) || !text(row.evidence) ||
        !['platform-merge', 'sync-merge'].includes(row.kind)) throw Error('invalid merge exception')
    const parents = git('show', '-s', '--format=%P', row.oid).split(' ')
    if (parents.length !== 2) throw Error('expected a two-parent merge')
    if (row.incomingOid != null) {
      if (row.kind !== 'sync-merge' || row.incomingOid !== parents[1]) throw Error('unverified incoming parent')
      // Exclude only commits newly brought in by the recorded synchronization.
      for (const id of git('rev-list', parents[0] + '..' + parents[1]).split('\n')) imported.add(id)
    }
    exceptions.set(row.oid, row.kind)
  }
  const sources = record && releaseSources(git, task, record, exceptions, imported, ancestor)
  const commits = all.map(id => {
    if (imported.has(id)) return { id, rule: 'imported', errors: [] }
    if (active && !active.has(id)) return { id, rule: 'historical', errors: [] }
    const message = git('show', '-s', '--format=%B', id)
    const title = message.split('\n')[0]
    const source = sources?.get(id)
    const owner = source?.reference ?? reference
    const applied = source?.format ?? format
    const errors = exceptions.has(id) ? [] : applied.mode === 'conventional' ? checkMessage(message, owner, applied.types) :
      title.startsWith(applied.type + ': ') && title.endsWith(' (' + owner + ')') &&
        title.slice(applied.type.length + 2, -owner.length - 3).trim() ? [] : ['legacy title mismatch']
    if ((task.stabilization || ['release', 'hotfix'].includes(type)) && /\b(?:close[sd]?|fix(?:es|ed)?|resolve[sd]?)(?:\s+|:\s*)(?:(?:[\w.-]+\/[\w.-]+)?#\d+|https?:\/\/\S+\/issues\/\d+)/i.test(message)) {
      errors.push('premature issue closure')
    }
    return { id, rule: exceptions.get(id) ?? applied.mode, errors,
      ...(source && { reference: owner, pull: source.number, merge: source.merge }) }
  })
  return { branch, baselineOid, head, reference, commits, valid: commits.every(c => !c.errors.length),
    ...(!commits.length && { formatStatus: 'not-applicable' }) }
}

async function main() {
  const [root, file, option, policy, candidate, observation] = process.argv.slice(2)
  let result
  if (process.argv.length === 4) {
    result = checkCommits(root, JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')))
  } else {
    if (option !== '--release-inbound' || process.argv.length !== 8) {
      throw Error('Usage: check-commits.mjs ROOT TASK [--release-inbound POLICY CANDIDATE RECORD]')
    }
    const { assessDeliveryFiles } = await import('../skills/create-or-reuse-pr/scripts/check-delivery.mjs')
    const delivery = assessDeliveryFiles(policy, file, candidate, observation)
    const { task, record, report } = delivery
    if (report.action === 'hold') throw Error('release delivery: ' + report.reason)
    if (delivery.candidate.route !== 'release') throw Error('expected a Git Flow release')
    for (const { task, candidate } of [delivery, ...(record.inbound ?? [])]) {
      if ((task.model !== undefined && task.model !== 'git-flow') ||
          (task.policyHash !== undefined && task.policyHash !== candidate.policyHash) ||
          (candidate.scope !== undefined && candidate.scope !== task.scope)) throw Error('conflicting delivery identity')
    }
    result = inspectRange(root, task, record)
  }
  console.log(JSON.stringify(result, null, 2))
  if (!result.valid) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message)
    process.exitCode = 2
  })
}
