// Offline, one task at a time. Never infer platform facts from a route or a branch name.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual as equal } from 'node:util'
import { assess } from '../../../automation/check-pr-readiness.mjs'
import { checkStabilization } from '../../../automation/check-commits.mjs'
import { childPair, inspectIdentity, validMergeFacts } from './check-pr.mjs'

const text = x => typeof x === 'string' && x.trim().length > 0
const oid = x => text(x) && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(x) && !/^0+$/.test(x)
const number = n => Number.isSafeInteger(n) && n > 0
const release = /^release\/[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*$/
const ordinary = /^(feature|fix|docs|chore|hotfix)\/([1-9][0-9]*)-[a-z0-9]+(?:-[a-z0-9]+)*$/
const closing = /\b(?:close[sd]?|fix(?:es|ed)?|resolve[sd]?)(?:\s+|:\s*)(?:(?:[\w.-]+\/[\w.-]+)?#\d+|https?:\/\/\S+\/issues\/\d+)/i
const ensure = (test, message) => { if (!test) throw Error(message) }
const unique = items => new Set(items).size === items.length
const key = check => JSON.stringify([check.name, check.source])
const read = path => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''))

// Independently derive the allowed direction; never take a proposed prTarget as authority.
function route(policy, hash, task, candidate, record) {
  const dual = policy.model === 'git-flow'
  const { origin, issue, branch, head, baselineRef, baselineOid, scope } = task
  const url = new URL(origin)
  const repository = url.host + url.pathname.replace(/\.git$/, '')
  ensure((dual || policy.model === 'github-flow') && equal([...policy.longLived].sort(), dual ? ['develop','main'] : ['main']) &&
    origin === policy.origin && ['https:', 'ssh:'].includes(url.protocol) && /^[^/]+\/[\w.-]+\/[\w.-]+$/.test(repository) &&
    typeof policy.oneMainPrPerIssue === 'boolean' && typeof policy.requireIssue === 'boolean', 'invalid project policy')
  ensure(/^[a-f0-9]{64}$/.test(hash) && number(issue) && text(scope) && oid(head) && oid(baselineOid) && text(task.baselineEvidence) &&
    candidate.origin === origin && candidate.branch === branch && candidate.head === head && candidate.issue === issue &&
    candidate.baselineRef === baselineRef && candidate.baselineOid === baselineOid && candidate.model === policy.model &&
    candidate.policyHash === hash && record.policyHash === hash && record.repository === repository &&
    record.issue === issue && record.scope === scope && record.branch === branch && record.head === head &&
    record.baselineOid === baselineOid && record.issueState === 'open', 'wrong task, policy version, start or candidate')
  const match = ordinary.exec(branch)
  const kind = release.test(branch) ? 'release' : match?.[1] === 'hotfix' ? 'hotfix' : 'task'
  const special = kind !== 'task'
  const type = special ? kind : match?.[1]
  ensure(text(branch) && (kind === 'release' || (match && Number(match[2]) === issue)) && (!special || dual), 'invalid model source')
  const baseline = dual && kind !== 'hotfix' ? 'develop' : 'main'
  const targets = special ? ['main', 'develop'] : [baseline]
  const rules = policy.routes.filter(r => r.name === kind)
  const rule = rules[0]
  ensure(rules.length === 1 && rule.action === 'task' && rule.baseline === baseline && rule.prTarget === targets[0] &&
    equal(policy.routes.map(r => r.name).sort(), dual ? ['hotfix','release','task'] : ['task']) &&
    equal(rule.followUpTargets ?? [], targets.slice(1)) && (rule.includeAffectedReleases ?? false) === (kind === 'hotfix') &&
    candidate.action === 'task', 'route or primary target mismatch')
  if ([task, candidate, record].some(obj => Object.hasOwn(obj, 'stabilization')) || candidate.route === 'stabilization') {
    const r = checkStabilization(task)
    const actual = record.stabilization
    const row = record.targets[r.branch]
    ensure(dual && type === 'fix' && rule.name === 'task' && candidate.route === 'stabilization' &&
      candidate.baseline === r.branch && candidate.prTarget === r.branch && candidate.target === r.branch &&
      equal(candidate.targets, [r.branch]) && equal(candidate.stabilization, r) && candidate.targetOid === r.tip &&
      actual?.branch === r.branch && actual.issue === r.issue && actual.scope === r.scope &&
      actual.status === 'active' && actual.tip === r.tip && text(actual.evidence) &&
      actual.fixIssue === issue && actual.fixScope === scope && equal(Object.keys(record.targets), [r.branch]) &&
      (row.step ? row.step.policy?.target.baseOid === r.tip && row.step.result.oid === row.tip : row.tip === r.tip),
    'stale or unverified stabilization assignment')
    ensure(record.issueTitle?.startsWith('fix: ') && text(record.issueTitle.slice(5)), 'wrong fix task')
    return { repository, targets: [r.branch], type, kind: 'stabilization' }
  }
  ensure(candidate.route === kind && candidate.baseline === baseline &&
    candidate.prTarget === targets[0] && (baselineRef === 'refs/heads/' + baseline ||
      (kind === 'hotfix' && (baselineRef === baselineOid || /^refs\/tags\/[\w.-]+(?:\/[\w.-]+)*$/.test(baselineRef)))),
  'route or primary target mismatch')
  if (kind === 'hotfix') {
    ensure(Array.isArray(task.releases) && text(task.inventoryEvidence) && text(record.inventoryEvidence) &&
      unique(task.releases.map(r => r.branch.toLowerCase())) &&
      equal(Object.keys(record.releases).sort(), task.releases.map(r => r.branch).sort()), 'stale release inventory')
    for (const r of task.releases) {
      const actual = record.releases[r.branch]
      ensure(release.test(r.branch) && number(r.issue) && r.issue !== issue && oid(r.oid) && text(r.evidence) &&
        ['affected', 'unaffected', 'inactive'].includes(r.impact) && actual.issue === r.issue && actual.oid === r.oid &&
        actual.impact === r.impact && (r.scope === undefined || actual.scope === r.scope) &&
        text(actual.evidence), 'unknown or stale release: ' + r.branch)
      if (r.impact === 'affected') targets.push(r.branch)
    }
    for (const [ref, sha] of Object.entries(record.refs)) {
      if (ref.startsWith('refs/heads/release/')) {
        ensure(record.releases[ref.slice('refs/heads/'.length)]?.oid === sha, 'unlisted or stale release ref: ' + ref)
      }
    }
  }
  ensure(equal(candidate.targets, targets) && targets.includes(candidate.target) &&
    equal(Object.keys(record.targets).sort(), [...targets].sort()) && oid(candidate.targetOid) &&
    candidate.targetOid === record.targets[candidate.target].tip, 'wrong target set or stale base')
  ensure(text(record.issueTitle) && record.issueTitle.startsWith(type + ': ') &&
    text(record.issueTitle.slice(type.length + 2)), 'issue title mismatch')
  return { repository, targets, type, kind }
}

function sourceFor(task, target, primary) {
  const transfer = task.transfers?.[target]
  if (!transfer) return { ref: task.branch, sha: task.head }
  ensure(primary && transfer.originalHead === task.head && transfer.result === primary &&
    text(transfer.evidence) && oid(transfer.sha) && text(transfer.ref) && transfer.ref !== target &&
    transfer.ref !== task.branch && (transfer.ref === 'main' ? transfer.sha === primary :
      /^(?:feature|fix|docs|chore)\/[1-9][0-9]*-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(transfer.ref) &&
      transfer.ref.split('/')[1].startsWith(task.issue + '-')), 'unverified transfer source')
  return transfer
}

function checkTitle(type, issue, pr) {
  const title = /^(feature|fix|docs|chore|release|hotfix): \S[^\r\n]* \(#([1-9][0-9]*)\)$/.exec(pr.title)
  ensure(title && title[1] === type && Number(title[2]) === issue, 'PR title mismatch')
  ensure(pr.link === 'reference' && typeof pr.body === 'string' && !closing.test(pr.body) &&
    !closing.test(pr.title) && Array.isArray(pr.closingIssues) && !pr.closingIssues.length,
  'premature issue closure or missing link evidence')
}

function checkChild(child, parent, task, policy) {
  ensure(policy.model === 'github-flow' && policy.childPrTarget === 'parent-head' &&
    parent && parent.head.ref === task.branch && parent.head.sha === task.head &&
    childPair(task.issue, child, parent) && child.state === 'closed' && text(child.merged_at) &&
    oid(child.merge_commit_sha) && child.merge_commit_sha !== child.base.sha,
  'unverified child or parent PR')
  checkTitle(child.head.ref.split('/')[0], task.issue, child)
  const { problems } = inspectIdentity({ origin: task.origin, branch: child.head.ref,
    head: child.head.sha, prTarget: task.branch }, child)
  ensure(!problems.length, problems.join(', '))
  if (child.merge_commit_sha !== task.head) {
    const link = child.parentIntegration
    ensure(link?.number === parent.number && link.head === task.head &&
      link.result === child.merge_commit_sha && text(link.evidence), 'child integration needs revalidation')
  }
}

// Only compare observed times. A publication date is not a PR dependency.
function checkOrder(pr, previous) {
  if (!pr) return
  const time = value => {
    const n = Date.parse(value)
    ensure(Number.isFinite(n), 'invalid PR timestamp')
    return n
  }
  const merged = pr.merged_at ? time(pr.merged_at) : Infinity
  const opened = pr.created_at == null ? merged : time(pr.created_at)
  ensure(opened <= merged && previous.every(p => !p?.merged_at || time(p.merged_at) <= opened),
    'PR created or merged before its prerequisite')
}

function indexPulls(record, task, plan, policy) {
  ensure(text(record.searchEvidence) && Array.isArray(record.pulls) && unique(record.pulls.map(p => p.number)),
    'missing or ambiguous PR search')
  const byTarget = new Map()
  const children = []
  const inbound = []
  const history = record.releaseHistory ?? []
  ensure(Array.isArray(history) && (!history.length || plan.kind === 'hotfix'), 'invalid release history')
  const receipts = history.filter(item => item.number !== undefined).map(item => item.number)
  ensure(unique(receipts) && receipts.every(number), 'invalid historical PR numbers')
  const archived = new Map()
  for (const p of record.pulls) {
    ensure(number(p.number) && ['open','closed'].includes(p.state) && number(p.issue) && text(p.scope), 'invalid PR identity')
    ensure(validMergeFacts(p), 'conflicting PR merge facts')
    const name = p.base.ref
    if (plan.kind === 'release' && name === task.branch) {
      if (p.state === 'closed' && !p.merged_at) {
        ensure(text(p.disposition), 'unresolved closed release input')
        continue
      }
      ensure(p.state === 'closed' && text(p.merged_at) && p.issue !== task.issue &&
        !Object.hasOwn(p, 'parentNumber'), 'unresolved or ambiguous release input')
      inbound.push(p)
      continue
    }
    if (name === task.branch && (p.state === 'open' || p.merged_at)) {
      ensure(p.issue === task.issue && p.scope === task.scope, 'unverified parent task or scope')
      children.push(p)
      continue
    }
    const sameSource = p.head.ref === task.branch || Object.values(task.transfers ?? {}).some(t => t.ref === p.head.ref)
    if (p.issue !== task.issue || p.scope !== task.scope) {
      const source = task.transfers?.[name] ?? { ref: task.branch, sha: task.head }
      const overlap = plan.targets.includes(name) && p.head.ref === source.ref && p.head.sha === source.sha &&
        !inspectIdentity({ origin: task.origin, branch: source.ref, head: source.sha, prTarget: name }, p).problems.length
      ensure(!(sameSource && p.state === 'open') &&
        !(overlap && (p.merged_at || !text(p.disposition))) &&
        !(policy.oneMainPrPerIssue && p.issue === task.issue && p.state === 'open' && name === plan.targets[0]),
      'overlapping PR with conflicting task or scope')
      continue
    }
    if (p.state === 'closed' && !p.merged_at) {
      ensure(text(p.disposition), 'unresolved closed PR')
      continue
    }
    if (receipts.includes(p.number)) {
      ensure(p.state === 'closed' && release.test(name), 'not a merged release receipt')
      checkTitle(plan.type, task.issue, p)
      archived.set(p.number, p)
      continue
    }
    ensure(plan.targets.includes(name) && !byTarget.has(name), 'unexpected or duplicate target: ' + name)
    ensure(!release.test(name) || !Object.hasOwn(p, 'parentNumber'), 'release input cannot be a child PR')
    checkTitle(plan.type, task.issue, p)
    byTarget.set(name, p)
  }
  ensure(archived.size === receipts.length, 'missing historical PR')
  for (const child of children) checkChild(child, byTarget.get('main'), task, policy)
  const prior = []
  for (const name of plan.targets) {
    const pr = byTarget.get(name)
    checkOrder(pr, prior)
    if (pr) prior.push(pr)
  }
  // A release PR can already be open while its head is being stabilized.
  const publication = byTarget.get('main')
  if (publication?.merged_at && inbound.length) checkOrder({ merged_at: publication.merged_at }, inbound)
  return { byTarget, archived, inbound }
}

function checkTarget(row, target, record, observedTip) {
  const gate = row.gate
  ensure(oid(row.tip) && observedTip === row.tip &&
    gate.target === target && gate.repository === record.repository && text(gate.version) && text(gate.evidence) &&
    ['active','none'].includes(gate.protection) && (gate.protection !== 'none' || text(gate.gapDecision)) &&
    Number.isSafeInteger(gate.minApprovals) && gate.minApprovals >= 0 &&
    typeof gate.requireResolvedThreads === 'boolean' && ['direct','queue'].includes(gate.route) &&
    Array.isArray(gate.checks) && gate.checks.every(c => text(c.name) && text(c.source)) &&
    unique(gate.checks.map(key)) && (gate.checks.length || text(gate.noCiReason)), 'missing target, protection or CI evidence')
}

// One run may supply several checks, but cannot change candidates or events.
function checkRuns(observed, gate, runs, candidate, pr) {
  const rows = runs ?? []
  for (const check of gate.checks) {
    const matches = rows.filter(r => key(r) === key(check) && r.oid === candidate)
    const run = matches[0]
    ensure(matches.length === 1 && run.state === 'SUCCESS' && run.target === gate.target &&
      (run.event !== 'pull_request' || (pr && (run.pr === undefined || run.pr === pr.number) &&
        (run.base === undefined || run.base === pr.base.sha) && (run.head === undefined || run.head === pr.head.sha))) &&
      text(run.workflow) && text(run.run) && ['pull_request','merge_group','push'].includes(run.event),
    'missing, failed or ambiguous check: ' + check.name)
  }
  for (const r of rows) {
    if (!text(r.run)) continue
    const id = /^https?:\/\//.test(r.run) ? r.run : JSON.stringify([r.source, r.run])
    const event = [r.workflow, r.event, r.target, r.oid]
    if (r.event === 'pull_request') event.push(pr?.number, pr?.base.sha, pr?.head.sha)
    ensure(!observed.has(id) || equal(observed.get(id), event), 'conflicting CI run: ' + r.run)
    observed.set(id, event)
  }
}

// Immediate parents are immutable. A tip may also contain a result indirectly.
// Check only contradictions in the supplied observations, never infer reachability.
function commitHistory() {
  const parents = new Map(), edges = new Map()
  const integrations = []
  function contains(tip, result) {
    if (tip === result) return
    if (!edges.has(tip)) edges.set(tip, new Set())
    edges.get(tip).add(result)
  }
  function observe(id, list) {
    ensure(!list.includes(id) && (!parents.has(id) || equal(parents.get(id), list)), 'conflicting commit parents')
    parents.set(id, list)
    for (const parent of list) contains(id, parent)
  }
  function requireDiff(base, head) {
    integrations.push([base, head])
  }
  function validate() {
    const incoming = new Map()
    for (const [id, ancestors] of edges) {
      if (!incoming.has(id)) incoming.set(id, 0)
      for (const a of ancestors) incoming.set(a, (incoming.get(a) ?? 0) + 1)
    }
    const ready = [...incoming.keys()].filter(id => !incoming.get(id))
    while (ready.length) {
      const id = ready.pop()
      incoming.delete(id)
      for (const a of edges.get(id) ?? []) {
        incoming.set(a, incoming.get(a) - 1)
        if (!incoming.get(a)) ready.push(a)
      }
    }
    ensure(!incoming.size, 'cyclic ancestry or impossible target tip')
    // A PR cannot integrate a source already known to be in its pre-merge base.
    for (const [base, head] of integrations) {
      const pending = [base], seen = new Set()
      while (pending.length) {
        const id = pending.pop()
        ensure(id !== head, 'integration base already contains the source')
        if (seen.has(id)) continue
        seen.add(id)
        for (const parent of edges.get(id) ?? []) pending.push(parent)
      }
    }
  }
  return { contains, observe, requireDiff, validate }
}

// Compare independent, oldest-first Git observations with the claimed mapping.
// Patch IDs are a consistency check, not proof of semantic equivalence.
function checkChain(commits, base, tip, history) {
  ensure(oid(base) && Array.isArray(commits) && commits.length && commits.at(-1).oid === tip &&
    unique([base, ...commits.map(c => c.oid)]), 'missing, cyclic or stale commit range')
  for (const c of commits) {
    ensure(oid(c.oid) && c.parent === base && oid(c.patchId), 'broken commit chain or missing patch ID')
    history.observe(c.oid, [base])
    base = c.oid
  }
}

function checkRewrite(row, pr, task, t, history) {
  const { result } = row.step
  const source = pr.sourceCommits
  const applied = row.resultCommits
  const start = t.headRef === task.branch ? task.baselineOid : task.transfers[t.baseRef].baselineOid
  checkChain(source, start, t.headOid, history)
  checkChain(applied, t.baseOid, result.oid, history)
  const originals = new Map(source.map(c => [c.oid, c]))
  const picks = task.picks?.[t.baseRef]
  let expected = source
  if (picks !== undefined) {
    ensure(result.method === 'cherry-pick' && picks.sourceOid === t.headOid && text(picks.evidence) &&
      Array.isArray(picks.commits) && unique(picks.commits), 'unverified pick selection')
    expected = picks.commits.map(id => originals.get(id))
  }
  ensure(text(result.comparison) && Array.isArray(result.mapping) && result.mapping.length === expected.length &&
    applied.length === expected.length, 'incomplete rewrite mapping')
  for (const [i, pair] of result.mapping.entries()) {
    const before = expected[i], after = applied[i]
    ensure(before && pair.from === before.oid && pair.to === after.oid && !originals.has(after.oid) &&
      after.oid !== start && before.patchId === after.patchId, 'rewrite source, result or patch mismatch')
  }
}

// Reuse the single-PR assessment on the saved pre-merge snapshot. Bind it to
// this exact integration, then check the actual result and current retention.
function checkStep(row, target, pr, task, record, plan, source, dependencies) {
  const s = row.step
  const result = s.result
  ensure(s.target === target && s.issue === task.issue && s.scope === task.scope &&
    s.head === task.head && s.branch === task.branch && s.policyHash === record.policyHash &&
    s.source === source.ref && s.sourceOid === source.sha && equal(s.dependencies, dependencies) &&
    s.gateVersion === row.gate.version && s.tip === row.tip && oid(result.oid) &&
    text(result.contentEvidence) && text(result.reachabilityEvidence) && text(s.reviewEvidence) &&
    text(s.acceptanceEvidence) && text(s.retentionEvidence), 'stale step or incomplete coverage')
  if (target.startsWith('release/')) ensure(text(s.revalidation), 'release needs revalidation')
  plan.history.contains(row.tip, result.oid)
  if (result.method === 'equivalent') {
    ensure(dependencies.length && !pr && text(result.comparison) && text(result.verification) &&
      row.gate.checks.length && result.runs?.every(run => run.event !== 'pull_request'),
    'equivalence needs current target checks without an inferred PR')
    checkRuns(plan.runs, row.gate, result.runs, row.tip)
    plan.history.validate()
    return result.oid
  }
  const { policy, snapshot } = s
  const t = policy.target
  const gate = row.gate
  const id = plan.repository + '#' + task.issue
  ensure(pr?.state === 'closed' && text(pr.merged_at) && pr.merge_commit_sha === result.oid &&
    t.repository === plan.repository && t.headRepository === plan.repository && t.number === pr.number &&
    t.headRef === source.ref && t.headOid === source.sha && t.baseRef === target && t.baseOid === pr.base.sha &&
    equal(policy.tasks, [id]) && snapshot.tasks.length === 1 && snapshot.tasks[0].link === 'reference' &&
    policy.minApprovals === gate.minApprovals && policy.requireResolvedThreads === gate.requireResolvedThreads &&
    policy.route === gate.route && equal(policy.requiredChecks.map(key).sort(), gate.checks.map(key).sort()),
  'wrong PR, task, approval or required check policy')
  const report = assess(policy, snapshot)
  ensure(report.verdict === 'eligible', [...report.blocked, ...report.unknown].join(', '))
  if (release.test(target)) {
    ensure(gate.checks.every(check => snapshot.checks.some(run => key(run) === key(check) &&
      run.oid === policy.checkOid && (run.event === 'pull_request' || (gate.route === 'queue' && run.event === 'merge_group')))),
    'release input needs checks on the actual PR or queue candidate')
  }
  checkRuns(plan.runs, gate, snapshot.checks, policy.checkOid, pr)
  if (gate.checks.length && policy.checkOid !== t.headOid) {
    plan.history.observe(policy.checkOid, snapshot.testMerge.parents)
  }
  ensure(oid(t.baseOid) && t.baseOid !== t.headOid && result.oid !== t.baseOid &&
    row.tip !== t.baseOid, 'invalid integration base')
  plan.history.requireDiff(t.baseOid, t.headOid)
  if (result.method === 'merge') {
    ensure(result.oid !== t.headOid && equal(result.parents, [t.baseOid, t.headOid]), 'wrong merge parents')
    plan.history.observe(result.oid, result.parents)
  } else if (result.method === 'squash') {
    ensure(result.parent === t.baseOid && text(result.comparison), 'missing squash comparison')
    plan.history.observe(result.oid, [result.parent])
  } else {
    ensure(['rebase','cherry-pick'].includes(result.method), 'unknown integration method')
    checkRewrite(row, pr, task, t, plan.history)
  }
  plan.history.validate()
  return result.oid
}

function checkSource(pr, task, source, target, tip) {
  const expected = { origin: task.origin, branch: source.ref, head: source.sha, prTarget: target }
  if (pr.state === 'open') expected.targetOid = tip
  const { problems } = inspectIdentity(expected, pr)
  ensure(!problems.length, problems.join(', '))
}

// Keep former obligations separate from the current target list. A receipt alone
// preserves PR identity, but supplies neither a completed step nor a dependency.
function checkHistory(record, task, plan, archived, dependencies, retain) {
  const previous = dependencies.slice(2)
  for (const item of record.releaseHistory ?? []) {
    const { release: old, row } = item
    const target = old.branch
    const pr = archived.get(item.number)
    ensure(release.test(target) && number(old.issue) && old.issue !== task.issue && oid(old.oid) &&
      old.impact === 'affected' && text(old.evidence) && text(item.evidence) && (row || pr),
    'incomplete release history')
    const current = record.releases[target]
    ensure(current?.impact !== 'affected' || current.issue !== old.issue || record.targets[target].step,
      'reassess previous delivery to this active release before opening another PR')
    const saved = { ...task, transfers: { [target]: item.transfer }, picks: { [target]: item.picks } }
    const source = sourceFor(saved, target, dependencies[0])
    if (pr) {
      checkSource(pr, saved, source, target)
      ensure(oid(pr.base.sha) && oid(pr.merge_commit_sha) && pr.merge_commit_sha !== pr.base.sha,
        'invalid archived PR result')
    }
    retain(source)
    if (!row) continue
    checkTarget(row, target, record, old.oid)
    ensure(dependencies.length >= 2, 'historical step needs main and develop results')
    const expected = dependencies.slice(0, 2)
    let start = 0
    for (const id of row.step.dependencies.slice(2)) {
      const index = previous.indexOf(id, start)
      ensure(index >= 0, 'unverified historical dependency')
      expected.push(previous[index])
      start = index + 1
    }
    previous.push(checkStep(row, target, pr, saved, record, plan, source, expected))
  }
}

// Compare the PR facts, not presentation fields from different list/detail calls.
// An earlier open PR may carry a test merge, never its final integration result.
function samePull(old, current, releaseTask, input) {
  if (!old || !validMergeFacts(old) || !validMergeFacts(current)) return false
  const identity = p => [p.number, p.issue, p.scope, p.title, p.body, p.link, p.closingIssues,
    p.parentNumber, p.base.repo.html_url, p.base.ref, p.base.sha, p.head.repo.html_url, p.head.ref]
  if (!equal(identity(old), identity(current)) ||
      (old.created_at && current.created_at && old.created_at !== current.created_at)) return false
  if (old.state === 'open' && current.merged_at) {
    checkOrder({ ...current, created_at: old.created_at }, [])
    return old.head.sha === current.head.sha ||
      (old.head.ref === releaseTask.branch && old.head.sha === input.base.sha && current.head.sha === releaseTask.head)
  }
  return old.state === current.state && old.head.sha === current.head.sha &&
    old.merged_at === current.merged_at && old.merge_commit_sha === current.merge_commit_sha &&
    old.disposition === current.disposition
}

// Incoming PRs are independent tasks, never steps of the release itself. Replay
// their saved pre-close observations against the same policy, runs and Git graph.
function checkInbound(policy, hash, task, record, plan, inbound) {
  const items = record.inbound ?? []
  ensure(Array.isArray(items) && items.length === inbound.length &&
    unique(items.map(item => item.number)) && unique(inbound.map(pr => pr.issue)) &&
    unique(inbound.map(pr => pr.merge_commit_sha)), 'missing or ambiguous release inputs')
  if (!items.length) return
  const seen = new Map(record.pulls.map(p => [p.number, p]))
  const mergedAt = new Map(inbound.map(p => [p.merge_commit_sha, Date.parse(p.merged_at)]))
  ensure(plan.kind === 'release' && record.refs['refs/heads/' + task.branch] === task.head, 'release tip changed')
  for (const pr of inbound) {
    const { task: from, candidate, record: saved, revalidation: review } = items.find(item => item.number === pr.number) ?? {}
    const target = task.branch
    const row = saved?.targets?.[target]
    const link = from?.stabilization ?? from?.releases?.find(r => r.branch === target)
    ensure(from?.issue === pr.issue && from.scope === pr.scope &&
      (from.stabilization ? from.branch.startsWith('fix/') : from.branch.startsWith('hotfix/') && link?.impact === 'affected') &&
      link?.branch === target && link.issue === task.issue && link.scope === task.scope &&
      saved.pulls.some(p => p.number === pr.number && p.merged_at) && equal(saved.inbound ?? [], []) &&
      row?.gate.protection === 'active' && row.gate.checks.length && row.step?.result.oid === pr.merge_commit_sha &&
      review?.issue === task.issue && review.scope === task.scope && review.tip === task.head &&
      review.result === pr.merge_commit_sha && text(review.evidence), 'unverified release input or stale revalidation')
    for (const other of saved.pulls) {
      const current = seen.get(other.number)
      ensure(current ? samePull(other, current, task, pr) : other.base.ref !== target,
        'missing or conflicting PR identity across tasks')
      if (!current) seen.set(other.number, other)
    }
    const report = evaluate(policy, hash, from, candidate, saved, plan)
    ensure(report.action === 'review-close' && report.completed.includes(target),
      'incomplete incoming task: ' + (report.reason ?? report.action))
    // Only an actual integration base proves this dependency, not PR creation or list order.
    if (row.step.result.method === 'merge' && mergedAt.has(pr.base.sha)) {
      ensure(mergedAt.get(pr.base.sha) <= mergedAt.get(review.result), 'release input merged before its base')
    }
    plan.history.contains(task.head, review.result)
    plan.history.validate()
  }
}

export function assessDelivery(policy, hash, task, candidate, record, tested) {
  return evaluate(policy, hash, task, candidate, record, undefined, tested)
}

function evaluate(policy, hash, task, candidate, record, parent, tested) {
  const completed = []
  let resume = 'identity'
  try {
    const plan = route(policy, hash, task, candidate, record)
    const { byTarget: pulls, archived, inbound } = indexPulls(record, task, plan, policy)
    plan.history = parent?.history ?? commitHistory()
    plan.history.contains(task.head, task.baselineOid)
    plan.runs = parent?.runs ?? new Map()
    checkInbound(policy, hash, task, record, plan, inbound)
    const dependencies = []
    const required = new Map()
    const retain = source => required.set(JSON.stringify([source.ref, source.sha]), source)
    retain({ ref: task.branch, sha: task.head })
    ensure(Object.keys(task.transfers ?? {}).every(t => plan.targets.slice(1).includes(t)), 'invalid transfer target')
    for (const [i, target] of plan.targets.entries()) {
      resume = target
      const row = record.targets[target]
      const pr = pulls.get(target)
      checkTarget(row, target, record, record.refs['refs/heads/' + target])
      if (release.test(target)) {
        ensure(row.gate.protection === 'active' && row.gate.checks.length, 'release protection or checks missing')
      }
      const source = sourceFor(task, target, dependencies[0])
      if (pr) checkSource(pr, task, source, target, row.tip)
      if (!row.step) {
        checkHistory(record, task, plan, archived, dependencies, retain)
        ensure(!plan.targets.slice(i + 1).some(t => record.targets[t].step || pulls.has(t)), 'out-of-order target')
        ensure(!pr || pr.state === 'open', 'merged PR needs readback')
        ensure(candidate.target === target, 'select first unmet target')
        ensure(record.refs['refs/heads/' + source.ref] === source.sha, 'source no longer published')
        ensure(source.sha !== row.tip, 'identical tips: verify coverage instead of proposing a PR')
        if (tested) {
          ensure(pr && tested.pr === pr.number && tested.head === source.sha && tested.base === row.tip,
            'test candidate does not match the open PR')
          if (tested.oid !== tested.head) {
            ensure(equal(tested.parents, [row.tip, source.sha]) &&
              (pr.merge_commit_sha == null || pr.merge_commit_sha === tested.oid), 'test merge changed')
          }
          if (tested.parents !== undefined) plan.history.observe(tested.oid, tested.parents)
          plan.history.requireDiff(row.tip, source.sha)
          plan.history.validate()
        }
        if (plan.kind === 'release' && task.head === task.baselineOid) {
          ensure(row.diff?.head === source.sha && row.diff.base === row.tip && text(row.diff.evidence),
            'verify release differences against the selected target')
        }
        if (pr) ensure(pr.mergeable !== false && pr.mergeable_state !== 'dirty', 'conflicting PR')
        else checkTitle(plan.type, task.issue, record.proposal)
        return { action: pr ? 'reuse' : 'create', number: pr?.number, completed, target, source: source.ref,
          head: source.sha, base: row.tip, role: i === 0 ? 'primary' : 'follow-up' }
      }
      const result = checkStep(row, target, pr, task, record, plan, source, dependencies)
      dependencies.push(result)
      completed.push(target)
      retain(source)
    }
    resume = 'release-history'
    checkHistory(record, task, plan, archived, dependencies, retain)
    resume = 'retention'
    for (const { ref, sha } of required.values()) {
      const pins = record.retention[ref]
      ensure([].concat(pins).some(pin => text(pin?.ref) && /^refs\/(heads|tags|pull|archive)\/[^\s]+$/.test(pin.ref) &&
        pin.oid === sha && record.refs[pin.ref] === sha && text(pin.evidence)), 'missing recovery point: ' + ref + '@' + sha)
    }
    if (plan.kind === 'hotfix' || plan.kind === 'release') {
      resume = 'publication'
      const pub = record.publication
      ensure(pub?.oid === dependencies[0] && text(pub.version) && text(pub.evidence) &&
        (plan.kind !== 'release' || task.branch === 'release/' + pub.version), 'release status missing')
    }
    return { action: 'review-close', completed }
  } catch (error) {
    return { action: 'hold', resume, completed, reason: error.message }
  }
}

// Reuse the exact inputs assessed, without reopening files after the verdict.
export function assessDeliveryFiles(policyPath, taskPath, candidatePath, recordPath) {
  const bytes = readFileSync(policyPath)
  const hash = createHash('sha256').update(bytes).digest('hex')
  const task = read(taskPath), candidate = read(candidatePath), record = read(recordPath)
  const report = assessDelivery(JSON.parse(bytes.toString().replace(/^\uFEFF/, '')), hash, task, candidate, record)
  return { task, candidate, record, report }
}

export function checkDelivery(...paths) {
  return assessDeliveryFiles(...paths).report
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 6) throw Error('Usage: check-delivery.mjs POLICY TASK CANDIDATE RECORD')
    const report = checkDelivery(...process.argv.slice(2))
    console.log(JSON.stringify(report, null, 2))
    if (report.action === 'hold') process.exitCode = 1
  } catch (error) {
    console.error(error.message)
    process.exitCode = 2
  }
}
