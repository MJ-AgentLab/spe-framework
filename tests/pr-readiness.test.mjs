import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { assessDelivery } from '../supporting-library/skills/create-or-reuse-pr/scripts/check-delivery.mjs'
import { runRulesets } from '../supporting-library/skills/bootstrap-project/scripts/rulesets.mjs'
import { inspectPull } from '../supporting-library/skills/create-or-reuse-pr/scripts/check-pr.mjs'

const deliveryCli = fileURLToPath(new URL('../supporting-library/skills/create-or-reuse-pr/scripts/check-delivery.mjs', import.meta.url))

const cli = fileURLToPath(new URL('../supporting-library/automation/check-pr-readiness.mjs', import.meta.url))
const examples = new URL('../supporting-library/examples/github-review/', import.meta.url)
const templates = new URL('../supporting-library/templates/github/', import.meta.url)
const expectedExit = { eligible: 0, blocked: 1, unknown: 2 }

function fixture(t) {
  const temp = realpathSync.native(os.tmpdir())
  const root = mkdtempSync(path.join(temp, 'spe-pr-'))
  t.after(() => {
    assert.equal(path.dirname(realpathSync.native(root)), temp)
    rmSync(root, { recursive: true, force: true })
  })
  const policy = JSON.parse(readFileSync(new URL('policy.json', examples), 'utf8'))
  const snapshot = JSON.parse(readFileSync(new URL('snapshot.json', examples), 'utf8'))
  const policyPath = path.join(root, 'policy.json')
  const snapshotPath = path.join(root, 'snapshot.json')
  function invoke(...args) {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: 'utf8', timeout: 30000 })
    if (result.error) throw result.error
    return result
  }
  function check(verdict) {
    writeFileSync(policyPath, JSON.stringify(policy))
    writeFileSync(snapshotPath, JSON.stringify(snapshot))
    const result = invoke(policyPath, snapshotPath)
    const message = result.stdout + result.stderr
    assert.equal(result.status, expectedExit[verdict], message)
    const report = JSON.parse(result.stdout)
    assert.equal(report.verdict, verdict, message)
    assert.ok(Array.isArray(report.blocked) && Array.isArray(report.unknown), message)
    if (verdict === 'eligible') {
      assert.deepEqual(report.blocked, [])
      assert.deepEqual(report.unknown, [])
      assert.equal(report.next, policy.route === 'queue' ? 'queue' : 'merge')
    } else {
      assert.equal(report.next, null)
      assert.ok(report[verdict].length > 0, message)
    }
    return report
  }
  return { root, policy, snapshot, check, invoke, policyPath, snapshotPath }
}

test('SPE PR naming checks the pull_request event title against the actual source branch', t => {
  const { root } = fixture(t)
  const namingCli = fileURLToPath(new URL('../.github/scripts/check-pr-naming.mjs', import.meta.url))
  const eventPath = path.join(root, 'event.json')
  const cases = [
    ['feature/17-add-check', 'feature: 增加检查 (#17)', 0, /命名通过/],
    ['docs/17-update-guide', 'docs: 改 (#17)', 0, /命名通过/],
    ['codex/17-update-guide', 'docs: 更新指南 (#17)', 1, /来源分支/],
    ['docs/17-Update-Guide', 'docs: 更新指南 (#17)', 1, /来源分支/],
    ['docs/17-update-guide', '更新指南', 1, /PR 标题应使用/],
    ['docs/17-update-guide', 'docs: 更新指南 (#18)', 1, /必须一致/],
    ['docs/17-update-guide', 'chore: 更新指南 (#17)', 1, /必须一致/],
    ['docs/17-update-guide', 'docs:   (#17)', 1, /PR 标题应使用/],
  ]
  for (const [ref, title, status, message] of cases) {
    writeFileSync(eventPath, JSON.stringify({ pull_request: { title, head: { ref } } }))
    const result = spawnSync(process.execPath, [namingCli, eventPath], { cwd: root, encoding: 'utf8', timeout: 30000 })
    if (result.error) throw result.error
    assert.equal(result.status, status, result.stdout + result.stderr)
    assert.match(result.stdout + result.stderr, message)
  }
})

test('complete evidence distinguishes direct merge eligibility from eligibility to enter a queue', t => {
  const { policy, snapshot, check } = fixture(t)
  policy.route = 'direct'
  snapshot.route = 'direct'
  check('eligible')
  policy.route = 'queue'
  check('unknown')
  snapshot.route = 'queue'
  check('eligible')
})

test('a verified slice may reference an open issue, but cannot claim to close all of it', t => {
  const { snapshot, check } = fixture(t)
  const task = snapshot.tasks[0]
  Object.assign(task, { result: 'pass', coverage: 'partial', link: 'reference',
    remainder: 'The export condition stays open in ' + task.id })
  check('eligible')
  task.link = 'close'
  check('blocked')
  task.link = 'reference'
  task.evidence = '   '
  check('unknown')
})

test('partial coverage needs a recorded destination for its remaining conditions', t => {
  const { snapshot, check } = fixture(t)
  const task = snapshot.tasks[0]
  Object.assign(task, { link: 'reference', coverage: 'partial', result: 'pass' })
  delete task.remainder
  check('unknown')
  task.remainder = '   '
  check('unknown')
  task.remainder = 'The original Issue ' + task.id + ' still owns export formatting.'
  check('eligible')
})

test('automatic closure uses the verified default branch, ordinary references are also valid on release branches', t => {
  const { policy, snapshot, check } = fixture(t)
  policy.target.baseRef = snapshot.target.baseRef = 'release'
  snapshot.defaultBranch = 'main'
  const task = snapshot.tasks[0]
  Object.assign(task, { link: 'close', coverage: 'complete', result: 'pass' })
  check('blocked')
  delete snapshot.defaultBranch
  check('unknown')
  snapshot.defaultBranch = 'main'
  task.link = 'reference'
  check('eligible')
})

test('a check must match the required source, commit and unambiguous run', t => {
  const { policy, snapshot, check } = fixture(t)
  const required = policy.requiredChecks[0]
  const run = snapshot.checks.find(x => x.name === required.name && x.source === required.source && x.oid === policy.checkOid)
  assert.ok(run, 'example must contain a matching required check')
  const observed = { ...run }
  run.oid = snapshot.target.baseOid
  check('unknown')
  Object.assign(run, observed, { source: 'not-the-required-provider' })
  check('unknown')
  Object.assign(run, observed)
  snapshot.checks.push({ ...run })
  check('unknown')
  snapshot.checks = snapshot.checks.filter(x => x.name !== required.name)
  assert.equal(snapshot.complete.checks, true)
  check('unknown')
})

test('checks on a test merge must bind that candidate to both expected parents', t => {
  const { policy, snapshot, check } = fixture(t)
  const candidate = '3'.repeat(40)
  policy.checkOid = candidate
  for (const run of snapshot.checks) run.oid = candidate
  delete snapshot.testMerge
  check('unknown')
  snapshot.testMerge = { oid: candidate, parents: [snapshot.target.baseOid, snapshot.target.headOid] }
  check('eligible')
  snapshot.testMerge.parents[0] = '4'.repeat(40)
  check('unknown')
  snapshot.testMerge.parents[0] = snapshot.target.baseOid
  snapshot.testMerge.oid = '5'.repeat(40)
  check('unknown')
})

test('no required checks is an admissible policy only when the applicable rules are verified', t => {
  const { policy, snapshot, check } = fixture(t)
  policy.requiredChecks = []
  snapshot.checks = []
  check('eligible')
  snapshot.rulesVerified = false
  check('unknown')
})

test('pending and failed required results block, including when another gate lacks evidence', t => {
  const { policy, snapshot, check } = fixture(t)
  const required = policy.requiredChecks[0]
  const run = snapshot.checks.find(x => x.name === required.name && x.source === required.source && x.oid === policy.checkOid)
  run.state = 'PENDING'
  check('blocked')
  run.state = 'FAILURE'
  snapshot.complete.reviews = false
  check('blocked')
})

test('acceptable neutral or skipped outcomes follow the explicit policy for that check', t => {
  const { policy, snapshot, check } = fixture(t)
  const required = policy.requiredChecks[0]
  const run = snapshot.checks.find(x => x.name === required.name && x.source === required.source && x.oid === policy.checkOid)
  run.state = 'NEUTRAL'
  required.accept = ['SUCCESS', 'NEUTRAL']
  check('eligible')
  run.state = 'SKIPPED'
  check('blocked')
})

test('effective approvals exclude dismissed, self and stale reviews', t => {
  const { policy, snapshot, check } = fixture(t)
  policy.minApprovals = 1
  const approved = { actor: 'independent-reviewer', eligible: true, state: 'APPROVED', oid: snapshot.target.headOid }
  snapshot.reviews = { decision: 'APPROVED', effective: [approved] }
  check('eligible')
  for (const invalid of [{ state: 'DISMISSED' }, { actor: snapshot.author }, { oid: snapshot.target.baseOid }]) {
    snapshot.reviews.effective = [{ ...approved, ...invalid }]
    check('blocked')
  }
  snapshot.complete.reviews = false
  check('unknown')
})

test('a current change request blocks even if thread evidence is incomplete', t => {
  const { snapshot, check } = fixture(t)
  snapshot.reviews.decision = 'CHANGES_REQUESTED'
  snapshot.reviews.effective = [{ actor: 'required-reviewer', eligible: true, state: 'CHANGES_REQUESTED',
    blocking: true, oid: snapshot.target.headOid }]
  snapshot.complete.threads = false
  check('blocked')
})

test('an individual request for changes blocks only when effective under the applicable rules', t => {
  const { policy, snapshot, check } = fixture(t)
  policy.minApprovals = 0
  const request = { actor: 'reviewer', eligible: true, state: 'CHANGES_REQUESTED', oid: snapshot.target.headOid }
  snapshot.reviews = { decision: 'NOT_REQUIRED', effective: [request] }
  check('unknown')
  request.blocking = false
  check('eligible')
  snapshot.reviews.decision = 'CHANGES_REQUESTED'
  check('blocked')
  snapshot.reviews.decision = 'NOT_REQUIRED'
  request.blocking = true
  check('blocked')
  request.actor = snapshot.author
  check('unknown')
  Object.assign(request, { actor: 'reviewer', eligible: false })
  check('unknown')
  Object.assign(request, { eligible: true, state: 'COMMENTED' })
  check('unknown')
  Object.assign(request, { actor: 'reviewer', state: 'COMMENTED', blocking: false })
  check('eligible')
})

test('extra whitespace cannot turn a self-review or a duplicate reviewer into an independent approval', t => {
  const f = fixture(t)
  const approval = { actor: f.snapshot.author, eligible: true, state: 'APPROVED', oid: f.snapshot.target.headOid }
  for (const actors of [[f.snapshot.author + ' '], ['reviewer', ' reviewer']]) {
    f.policy.minApprovals = actors.length
    f.snapshot.reviews.effective = actors.map(actor => ({ ...approval, actor }))
    writeFileSync(f.policyPath, JSON.stringify(f.policy))
    writeFileSync(f.snapshotPath, JSON.stringify(f.snapshot))
    const result = f.invoke(f.policyPath, f.snapshotPath)
    const report = JSON.parse(result.stdout)
    assert.ok(['unknown', 'blocked'].includes(report.verdict), result.stdout)
    assert.equal(result.status, expectedExit[report.verdict])
    assert.equal(report.next, null)
  }
})

test('a different repository, base or PR head invalidates even an apparent hard blocker', t => {
  const { snapshot, check } = fixture(t)
  snapshot.draft = true
  const observed = { ...snapshot.target }
  for (const wrong of [{ repository: 'github.com/example/unrelated' }, { baseRef: 'unrelated-base' }, { headOid: observed.baseOid }]) {
    snapshot.target = { ...observed, ...wrong }
    check('unknown')
  }
  snapshot.target = observed
  check('blocked')
})

test('both repository identities require host, owner and repository even when two ambiguous names agree', t => {
  const { policy, snapshot, check } = fixture(t)
  for (const field of ['repository', 'headRepository']) {
    const correct = policy.target[field]
    for (const incomplete of ['reports', 'owner/reports']) {
      policy.target[field] = snapshot.target[field] = incomplete
      check('unknown')
    }
    policy.target[field] = snapshot.target[field] = correct
  }
  policy.target.repository = snapshot.target.repository = 'code.example.test:8443/engineering/reports'
  check('eligible')
})

test('unread rules, conflicting merges and stale assessments retain distinct outcomes', t => {
  const { snapshot, check } = fixture(t)
  snapshot.rulesVerified = false
  check('unknown')
  snapshot.rulesVerified = true
  snapshot.mergeable = 'CONFLICTING'
  check('blocked')
  snapshot.mergeable = 'MERGEABLE'
  snapshot.state = 'CLOSED'
  check('blocked')
  snapshot.state = 'OPEN'
  snapshot.assessed.headOid = snapshot.target.baseOid
  check('unknown')
})

test('required unresolved threads block and an incomplete list cannot establish resolution', t => {
  const { policy, snapshot, check } = fixture(t)
  policy.requireResolvedThreads = true
  snapshot.threads.unresolved = 1
  check('blocked')
  snapshot.threads.unresolved = 0
  snapshot.complete.threads = false
  check('unknown')
})

test('missing arguments, absent input and malformed input return an error exit', t => {
  const f = fixture(t)
  f.check('eligible')
  writeFileSync(f.snapshotPath, '{')
  for (const args of [[], [f.policyPath, path.join(f.root, 'missing.json')], [f.policyPath, f.snapshotPath]]) {
    const result = f.invoke(...args)
    assert.equal(result.status, expectedExit.unknown, result.stdout + result.stderr)
    if (result.stdout.trim()) assert.equal(JSON.parse(result.stdout).verdict, 'unknown')
  }
})

test('captured merged and draft PRs each rule out a new merge without inventing historical approvals or policy', t => {
  const { policy, snapshot, check } = fixture(t)
  const archive = new URL('../docs/verification/github-public-observations.json', import.meta.url)
  const { samples } = JSON.parse(readFileSync(archive, 'utf8'))
  assert.ok(samples.some(s => s.state === 'MERGED') && samples.some(s => s.draft === true))
  for (const sample of samples.filter(s => s.state === 'MERGED' || s.draft)) {
    // These values define this offline query, not GitHub's historical branch rules.
    Object.assign(policy, { target: sample.target, tasks: ['historical-policy-unverified'],
      requiredChecks: [], checkOid: sample.target.headOid, minApprovals: 0, requireResolvedThreads: false, route: 'direct' })
    for (const key of Object.keys(snapshot)) delete snapshot[key]
    Object.assign(snapshot, { target: sample.target, state: sample.state, draft: sample.draft, rulesVerified: false })
    const report = check('blocked')
    assert.ok(report.unknown.length > 0, 'historical branch policy is not part of these observations')
  }
})

function isolatedGit(root) {
  const empty = path.join(root, 'empty')
  mkdirSync(empty)
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([name]) => /^(path|pathext|systemroot|comspec|windir|systemdrive)$/i.test(name)))
  Object.assign(env, {
    HOME: root, USERPROFILE: root, XDG_CONFIG_HOME: empty, TMP: root, TEMP: root, TMPDIR: root,
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(empty, 'gitconfig'), GIT_TEMPLATE_DIR: empty,
    GIT_AUTHOR_NAME: 'Fixture', GIT_COMMITTER_NAME: 'Fixture', GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0',
    GIT_AUTHOR_EMAIL: 'fixture@example.invalid', GIT_COMMITTER_EMAIL: 'fixture@example.invalid',
  })
  return function git(...args) {
    const input = typeof args[0] === 'object' ? args.shift().input : undefined
    const result = spawnSync('git', ['-c', 'core.hooksPath=' + empty, '-c', 'core.autocrlf=false', ...args],
      { cwd: root, env, input, encoding: 'utf8', windowsHide: true, timeout: 30000 })
    if (result.error) throw result.error
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.trimEnd()
  }
}

test('local Issue and PR drafts trace one real Git change and distinguish its evidence from an earlier run', t => {
  const { root, policy, snapshot, check } = fixture(t)
  const repo = path.join(root, 'project')
  const git = isolatedGit(root)
  git('init', '--initial-branch=main', repo)
  writeFileSync(path.join(repo, 'status.txt'), 'pending\n')
  git('-C', repo, 'add', '--', 'status.txt')
  git('-C', repo, 'commit', '-m', 'Record pending state')
  const base = git('-C', repo, 'rev-parse', 'HEAD')
  git('-C', repo, 'switch', '-c', 'show-open-state')
  writeFileSync(path.join(repo, 'status.txt'), 'open\n')
  git('-C', repo, 'add', '--', 'status.txt')
  git('-C', repo, 'commit', '-m', 'Show the open state')
  const head = git('-C', repo, 'rev-parse', 'HEAD')
  const diff = git('-C', repo, 'diff', base, head, '--', 'status.txt')
  assert.match(diff, /^\+open$/m)
  assert.equal(git('-C', repo, 'rev-parse', 'HEAD^'), base)
  const id = policy.tasks[0]
  const evidence = path.join(root, 'status-result.txt')
  const observed = git('-C', repo, 'show', head + ':status.txt')
  writeFileSync(evidence, head + ' status.txt=' + observed + '\n')
  function draft(templateName, name, sections) {
    const template = readFileSync(new URL(templateName, templates), 'utf8')
    let used = 0
    const text = template.replace(/<!--[\s\S]*?-->/g, () => sections[used++])
    assert.equal(used, sections.length)
    writeFileSync(path.join(root, name), text)
    return text
  }
  const issue = draft('ISSUE_TEMPLATE/task.md', 'issue.md', [
    id + ' requests the open status and a later localized label.', 'Show open for this task. The localized label is pending.',
    'Update status.txt and verify the committed value. Keep localization work in this Issue.',
    'See [PR draft](pr.md) for the open status.',
  ])
  const pr = draft('PULL_REQUEST_TEMPLATE.md', 'pr.md', [
    'References [issue](issue.md), ' + id + '. Covers open status only.',
    'Base ' + base + ', head ' + head + '.\n\n' + diff, '[Check output](status-result.txt). Localization remains open.',
  ])
  assert.ok(issue.includes('(pr.md)') && pr.includes('(issue.md)') && pr.includes('(status-result.txt)'))
  const target = { ...policy.target, baseRef: 'main', headRef: 'show-open-state', baseOid: base, headOid: head }
  Object.assign(policy, { target, checkOid: head, tasks: [id], minApprovals: 0, route: 'direct',
    requiredChecks: [{ name: 'status-file', source: 'fixture-ci', accept: ['SUCCESS'] }] })
  const run = { name: 'status-file', source: 'fixture-ci', oid: head, state: observed === 'open' ? 'SUCCESS' : 'FAILURE' }
  Object.assign(snapshot, { target: { ...target }, assessed: { baseOid: base, headOid: head },
    tasks: [{ id, link: 'reference', coverage: 'partial', result: 'pass', evidence: 'status-result.txt',
      remainder: 'Localization is still tracked in issue.md.' }],
    reviews: { decision: 'NOT_REQUIRED', effective: [] }, checks: [run] })
  check('eligible')
  run.oid = base
  run.state = git('-C', repo, 'show', base + ':status.txt') === 'open' ? 'SUCCESS' : 'FAILURE'
  assert.equal(run.state, 'FAILURE')
  check('unknown')
  run.oid = head
  run.state = observed === 'closed' ? 'SUCCESS' : 'FAILURE'
  check('blocked')
})

// A frozen platform observation, never a client for a real repository.
function deliveryFixture(branch = 'release/2.0', model = 'git-flow', history = {}) {
  const file = new URL(model === 'git-flow' ? '../supporting-library/examples/git-workspace/git-flow.json'
    : '../supporting-library/templates/git/branch-policy.json', import.meta.url)
  const bytes = readFileSync(file)
  const hash = createHash('sha256').update(bytes).digest('hex')
  const policy = JSON.parse(bytes)
  const repository = 'github.com/example/' + policy.workspace
  const repo = { html_url: 'https://' + repository }
  const oid = n => n.toString(16).padStart(40, '0')
  const head = history.head ?? oid(100), issue = history.issue ?? 42
  const type = branch.split('/')[0]
  const route = ['hotfix', 'release'].includes(type) ? type : 'task'
  const rule = policy.routes.find(r => r.name === route)
  const task = { origin: policy.origin, issue, scope: 'reports', branch, head,
    baselineRef: 'refs/heads/' + rule.baseline, baselineOid: history.start ?? oid(2), baselineEvidence: 'release record' }
  const targets = [rule.prTarget, ...rule.followUpTargets ?? []]
  const releases = {}
  if (route === 'hotfix') {
    task.inventoryEvidence = 'survey'
    task.releases = ['affected','unaffected'].map((impact, i) => ({
      issue: 71 + i, branch: 'release/' + (2 + i), oid: oid(12 + i), impact, evidence: 'release scope'
    }))
    targets.push('release/2')
    for (const item of task.releases) releases[item.branch] = structuredClone(item)
  }
  const candidate = { ...task, model, route, action: 'task', prTarget: rule.prTarget, baseline: rule.baseline,
    targets, target: targets[0], targetOid: oid(10 + (history.offset ?? 0)), policyHash: hash }
  const proposal = { title: type + ': reports (#' + issue + ')', body: 'Refs #' + issue, closingIssues: [], link: 'reference' }
  const record = { repository, policyHash: hash, branch, head, baselineOid: task.baselineOid, scope: task.scope, issue,
    issueTitle: type + ': reports', issueState: 'open', inventoryEvidence: 'current survey', releases, pulls: [],
    searchEvidence: 'all pages', proposal, targets: {}, refs: { ['refs/heads/' + branch]: head },
    retention: { [branch]: { ref: 'refs/heads/' + branch, oid: head, evidence: 'verified' } },
    publication: { oid: oid(10 + (history.offset ?? 0)), version: route === 'release' ? branch.slice(8) : '2.0', evidence: 'published' } }
  const results = []
  for (const [i, name] of targets.entries()) {
    const p = JSON.parse(readFileSync(new URL('policy.json', examples)))
    const s = JSON.parse(readFileSync(new URL('snapshot.json', examples)))
    const offset = history.offset ?? 0
    const id = repository + '#' + issue, number = 11 + i + offset
    const base = history[name]?.base ?? oid(20 + i + offset), tip = history[name]?.tip ?? oid(10 + i + offset)
    p.target = { repository, number, baseRef: name, baseOid: base, headRepository: repository, headRef: branch, headOid: head }
    p.checkOid = head
    p.tasks = [id]
    s.target = structuredClone(p.target)
    s.assessed = { baseOid: base, headOid: head }
    s.tasks = [{ id, coverage: 'partial', link: 'reference', remainder: 'final readback', result: 'pass', evidence: 'review' }]
    s.reviews.effective[0].oid = head
    Object.assign(s.checks[0], { target: name, oid: head, run: 'run-' + number, workflow: 'build@1', event: 'pull_request' })
    const gate = { target: name, repository, version: 'v2', protection: 'active', evidence: 'rules',
      checks: [{ name: 'report-tests', source: 'app:101' }], route: 'direct', minApprovals: 1, requireResolvedThreads: true }
    const step = { policy: p, snapshot: s, gateVersion: 'v2', policyHash: hash, head, branch, target: name,
      issue, scope: task.scope, source: branch, sourceOid: head, dependencies: [...results], tip,
      reviewEvidence: 'review', acceptanceEvidence: 'owner decision', retentionEvidence: 'archive',
      revalidation: 'checked release', result: { method: 'merge', oid: tip, parents: [base, head],
        contentEvidence: 'diff', reachabilityEvidence: 'verified ancestry' } }
    record.targets[name] = { tip, gate, step }
    record.refs['refs/heads/' + name] = tip
    record.pulls.push({ number, issue, scope: task.scope, ...proposal, state: 'closed', merged_at: '2026-01-01',
      merge_commit_sha: tip, head: { repo, sha: head, ref: branch }, base: { repo, sha: base, ref: name } })
    results.push(tip)
  }
  return { file, policy, hash, task, candidate, record, check: () => assessDelivery(policy, hash, task, candidate, record) }
}

test('independent release PRs are reused per target, and incomplete delivery cannot close', t => {
  const { root } = fixture(t)
  const { file, task, candidate, record, check } = deliveryFixture()
  const dev = record.targets.develop
  delete dev.step
  const pr = record.pulls.pop()
  assert.equal(check().resume, 'develop')
  Object.assign(candidate, { target: 'develop', targetOid: dev.tip })
  assert.equal(check().action, 'create')
  record.proposal.body = 'Fixes #42'
  assert.equal(check().action, 'hold')
  record.proposal.body = 'Refs #42'
  pr.state = 'open'
  pr.merged_at = null
  pr.merge_commit_sha = null
  pr.base.sha = dev.tip
  record.pulls.push(pr)
  assert.equal(check().action, 'reuse')
  const args = [fileURLToPath(file)]
  for (const [name, data] of Object.entries({ task, candidate, record })) {
    const filename = path.join(root, name + '.json')
    writeFileSync(filename, JSON.stringify(data))
    args.push(filename)
  }
  const run = spawnSync(process.execPath, [deliveryCli, ...args], { cwd: root, encoding: 'utf8', timeout: 10000 })
  assert.equal(run.status, 0, run.stdout + run.stderr)
  assert.equal(JSON.parse(run.stdout).number, pr.number)
  pr.mergeable = false
  assert.equal(check().action, 'hold')
  pr.mergeable = true
  pr.base.sha = 'a'.repeat(40)
  assert.equal(check().action, 'hold')
  pr.base.sha = dev.tip
  record.pulls.push({ ...pr, number: 55 })
  assert.equal(check().action, 'hold')
})

test('squash and merge cannot report the result as its own parent', () => {
  for (const method of ['squash', 'merge']) {
    const { check, record } = deliveryFixture()
    const { result, policy, snapshot } = record.targets.develop.step
    const base = result.oid
    // The target has advanced since the integration. Its current tip alone cannot expose the self-parent.
    record.targets.develop.tip = record.refs['refs/heads/develop'] = record.targets.develop.step.tip = 'e'.repeat(40)
    record.pulls[1].base.sha = policy.target.baseOid = snapshot.target.baseOid = snapshot.assessed.baseOid = base
    if (method === 'squash') Object.assign(result, { method, parent: base, comparison: 'same content' })
    else result.parents[0] = base
    assert.equal(check().action, 'hold', method)
  }
})

test('PR merge facts agree before reuse, disposition or completion', () => {
  const { check, record, candidate } = deliveryFixture()
  const pr = record.pulls[1]
  const actions = []
  pr.merged = false
  actions.push(check().action)
  pr.merged = true
  assert.equal(check().action, 'review-close')
  delete record.targets.develop.step
  Object.assign(candidate, { target: 'develop', targetOid: record.targets.develop.tip })
  Object.assign(pr, { merged_at: null, disposition: 'closed without merging', base: { ...pr.base, sha: candidate.targetOid } })
  actions.push(check().action)
  pr.merged = false
  assert.equal(check().action, 'create')
  pr.state = 'open'
  pr.merged = true
  actions.push(check().action)
  pr.merged = false
  assert.equal(check().action, 'reuse') // an open PR may have a test merge SHA
  delete pr.merged
  assert.equal(check().action, 'reuse')
  pr.merged_at = '2026-01-01'
  assert.equal(check().action, 'hold')
  pr.merged_at = null
  pr.merged = 'false'
  assert.equal(check().action, 'hold')
  assert.deepEqual(actions, ['hold', 'hold', 'hold'])
})

test('unrelated and duplicate rewrite mappings cannot establish coverage', () => {
  const { check, record } = deliveryFixture()
  const { head, result } = record.targets.develop.step
  const actions = []
  for (const method of ['rebase', 'cherry-pick']) {
    const entry = { from: head, to: result.oid }
    Object.assign(result, { method, comparison: 'same changes', mapping: [{ ...entry, from: 'f'.repeat(40) }] })
    actions.push(check().action)
    result.mapping = [entry, entry]
    actions.push(check().action)
  }
  assert.deepEqual(actions, Array(4).fill('hold'))
})

test('real rebase and selected cherry-picks bind source, parents, patches and retained head', t => {
  const { root } = fixture(t)
  const git = isolatedGit(root)
  git('init', '--initial-branch=develop', '.')
  function commit(name) {
    writeFileSync(path.join(root, name), name + '\n')
    git('add', '--', name)
    git('commit', '-m', name)
    return git('rev-parse', 'HEAD')
  }
  function observe(base, tip) {
    return git('rev-list', '--reverse', base + '..' + tip).split('\n').map(oid => {
      const input = git('show', '--format=', '--patch', oid) + '\n'
      const patchId = git({ input }, 'patch-id', '--stable').split(' ')[0]
      return { oid, parent: git('rev-parse', oid + '^'), patchId }
    })
  }
  const start = commit('start')
  git('switch', '-c', 'release/2.0')
  const first = commit('first')
  commit('version-only')
  const head = commit('last')
  git('switch', 'develop')
  const base = commit('next')
  for (const method of ['rebase', 'cherry-pick']) {
    const subset = method === 'cherry-pick'
    git('switch', '-c', 'trial-' + method, subset ? base : head)
    if (subset) git('cherry-pick', first, head)
    else git('rebase', 'develop')
    const tip = git('rev-parse', 'HEAD')
    const { task, record, check } = deliveryFixture('release/2.0', 'git-flow', { start, head, develop: { base, tip } })
    const row = record.targets.develop
    const pr = record.pulls[1]
    pr.sourceCommits = observe(start, head)
    row.resultCommits = observe(base, tip)
    const selected = subset ? [first, head] : pr.sourceCommits.map(c => c.oid)
    if (subset) task.picks = { develop: { sourceOid: head, commits: selected, evidence: 'exclude release version only' } }
    const mapping = selected.map((from, i) => ({ from, to: row.resultCommits[i].oid }))
    const result = row.step.result
    delete result.parents
    Object.assign(result, { method, mapping, comparison: 'compared source and target patches' })
    assert.equal(git('rev-parse', 'release/2.0'), head)
    assert.equal(check().action, 'review-close', JSON.stringify(check()))
    for (const wrong of [
      mapping.slice(1), [...mapping].reverse(), [mapping[0], ...mapping],
      [{ from: base, to: mapping[0].to }, ...mapping.slice(1)],
      [{ ...mapping[0], from: head }, ...mapping.slice(1)],
      [{ ...mapping[0], to: tip }, ...mapping.slice(1)],
    ]) {
      result.mapping = wrong
      assert.equal(check().action, 'hold', method + ' ' + JSON.stringify(wrong))
    }
    result.mapping = mapping
    for (const [item, field, bad] of [
      [pr.sourceCommits[0], 'parent', base], [pr.sourceCommits.at(-1), 'oid', tip],
      [row.resultCommits[0], 'parent', start], [row.resultCommits[1], 'parent', base],
      [row.resultCommits.at(-1), 'oid', head], [row.resultCommits[0], 'patchId', 'b'.repeat(40)],
      [record.retention[task.branch], 'oid', tip],
    ]) {
      const saved = item[field]
      item[field] = bad
      assert.equal(check().action, 'hold', method + ' ' + field)
      item[field] = saved
    }
    if (subset) {
      delete task.picks
      assert.equal(check().action, 'hold')
    }
  }
})

test('SPE naming sees head and title only; explicit profiles also check the actual target', t => {
  const { root } = fixture(t)
  const entry = fileURLToPath(new URL('../.github/scripts/check-pr-naming.mjs', import.meta.url))
  function legacy(pr, expected) {
    writeFileSync(path.join(root, 'event.json'), JSON.stringify({ pull_request: pr }))
    const run = spawnSync(process.execPath, [entry, 'event.json'], { cwd: root, encoding: 'utf8', timeout: 10000 })
    assert.equal(run.status, expected, run.stderr || run.stdout)
  }
  const ordinary = deliveryFixture('feature/42-reports')
  const feature = ordinary.record.pulls[0]
  assert.equal(feature.base.ref, 'develop')
  legacy(feature, 0)
  assert.equal(ordinary.check().action, 'review-close')
  feature.base.ref = 'main'
  legacy(feature, 0)
  assert.equal(ordinary.check().action, 'hold')
  for (const branch of ['release/2.0', 'hotfix/42-reports']) {
    const { record, check } = deliveryFixture(branch)
    for (const pr of record.pulls) legacy(pr, 1)
    assert.equal(check().action, 'review-close')
    record.pulls[1].base.ref = 'release/unrelated'
    assert.equal(check().action, 'hold')
  }
})

test('task verdict uses both targets, pinned policy, pre-merge checks and post-merge recovery point', () => {
  const { task, record, check } = deliveryFixture()
  const main = record.targets.main.step
  main.result = { ...main.result, method: 'squash', parent: main.policy.target.baseOid, comparison: 'changed tree' }
  const dev = record.targets.develop.step
  dev.result = { ...dev.result, method: 'cherry-pick', mapping: [{ from: dev.head, to: dev.result.oid }], comparison: 'same fix' }
  const patchId = 'd'.repeat(40)
  record.pulls[1].sourceCommits = [{ oid: dev.head, parent: task.baselineOid, patchId }]
  record.targets.develop.resultCommits = [{ oid: dev.result.oid, parent: dev.policy.target.baseOid, patchId }]
  assert.equal(check().action, 'review-close', JSON.stringify(check()))
  record.refs['refs/heads/release/2.0'] = 'c'.repeat(40)
  assert.equal(check().resume, 'retention')
  for (const mutate of [
    x => { x.candidate.prTarget = 'develop' }, x => { x.candidate.policyHash = 'other' },
    x => { x.candidate.target = 'release/1' }, x => { x.record.pulls[0].title = 'release: reports (#52)' },
    x => { x.record.pulls[0].closingIssues = [42] }, x => { x.record.pulls[0].head.sha = 'b'.repeat(40) },
    x => { x.record.issueState = 'closed' }, x => { x.record.publication.oid = 'b'.repeat(40) },
    x => { x.record.targets.develop.step.dependencies = [] }, x => { x.record.targets.develop.step.issue = 1 },
    x => { x.record.targets.develop.step.snapshot.checks[0].target = 'main' },
    x => { x.record.targets.develop.gate.version = 'changed' }, x => { x.record.targets.main.gate.protection = 'unknown' },
    x => { x.record.targets.develop.step.snapshot.checks[0].state = 'SKIPPED' },
    x => { x.record.targets.develop.step.snapshot.mergeable = 'CONFLICTING' },
    x => { x.record.targets.main.step.snapshot.rulesVerified = false },
    x => { delete x.record.targets.main.step.acceptanceEvidence }, x => { delete x.record.targets.main.step },
    x => { x.record.targets.develop.step.result.parents.reverse() }, x => { x.record.targets.develop.tip = 'a'.repeat(40) },
  ]) {
    const f = deliveryFixture()
    mutate(f)
    assert.equal(f.check().action, 'hold', String(mutate))
  }
})

test('hotfix inventory is conditional, stale observations resume at first gap', () => {
  const { task, candidate, record, check } = deliveryFixture('hotfix/42-reports')
  assert.equal(check().action, 'review-close', JSON.stringify(check()))
  const row = record.targets['release/2']
  delete row.step.revalidation
  assert.deepEqual(check().completed, ['main','develop'])
  assert.equal(check().resume, 'release/2')
  row.step.revalidation = 'reviewed'
  record.releases['release/3'].impact = 'affected'
  assert.equal(check().action, 'hold')
  record.releases['release/3'].impact = 'unaffected'
  task.releases.pop()
  assert.equal(check().action, 'hold')
  delete record.releases['release/3']
  candidate.target = 'release/3'
  assert.equal(check().action, 'hold')
  candidate.target = 'main'
  task.releases = []
  record.releases = {}
  delete record.targets['release/2']
  record.pulls.pop()
  candidate.targets.pop()
  assert.equal(check().action, 'hold') // release/2 still appears in observed refs
  delete record.refs['refs/heads/release/2']
  assert.equal(check().action, 'review-close')
})

test('ordinary GitHub Flow and Git Flow reject a matching title on the wrong base', () => {
  for (const model of ['github-flow','git-flow']) {
    const { candidate, record, check } = deliveryFixture('feature/42-reports', model)
    assert.equal(check().action, 'review-close', JSON.stringify(check()))
    const other = model === 'git-flow' ? 'main' : 'develop'
    record.pulls[0].base.ref = other
    assert.equal(check().action, 'hold')
    candidate.prTarget = other
    candidate.target = other
    candidate.targets = [other]
    assert.equal(check().action, 'hold')
  }
})

test('transfer from an isolated branch requires the original published result and a fresh source', () => {
  const { task, record, candidate, check } = deliveryFixture()
  const ref = 'fix/42-transfer', sha = 'c'.repeat(40)
  task.transfers = { develop: { ref, sha, originalHead: task.head, result: record.targets.main.tip, evidence: 'only selected files' } }
  delete record.targets.develop.step
  record.pulls.pop()
  candidate.target = 'develop'
  candidate.targetOid = record.targets.develop.tip
  assert.equal(check().action, 'hold')
  record.refs['refs/heads/' + ref] = sha
  assert.equal(check().source, ref)
  assert.equal(check().action, 'create')
  task.transfers.develop.result = 'd'.repeat(40)
  assert.equal(check().action, 'hold')
})

test('equivalent fixes require current coverage and target-specific verification', () => {
  const { record, check } = deliveryFixture('hotfix/42-reports')
  const row = record.targets['release/2']
  record.pulls.pop()
  delete row.step.snapshot
  delete row.step.policy
  Object.assign(row.step.result, { method: 'equivalent', comparison: 'same fix', verification: 'rerun' })
  assert.equal(check().action, 'hold')
  row.step.result.runs = [{ ...row.gate.checks[0], oid: row.tip, target: 'release/2',
    state: 'SUCCESS', workflow: 'build@1', run: 'run-41', event: 'push' }]
  assert.equal(check().action, 'review-close', JSON.stringify(check()))
  record.refs['refs/heads/release/2'] = 'b'.repeat(40)
  assert.equal(check().action, 'hold')
})

test('required checks reject conflicting results in either order and ambiguous runs', () => {
  const { record, check } = deliveryFixture('hotfix/42-reports')
  const row = record.targets['release/2']
  record.pulls.pop()
  const success = { ...row.gate.checks[0], oid: row.tip, target: 'release/2',
    state: 'SUCCESS', workflow: 'build@1', run: 'run-41', event: 'push' }
  const failure = { ...success, state: 'FAILURE' }
  const result = row.step.result = { ...row.step.result, method: 'equivalent', comparison: 'same', verification: 'verified' }
  const actions = [[success], [failure], [failure, success], [success, failure], [success, success],
    [{ ...success, event: undefined }], [success, { ...failure, oid: row.step.head }]].map(runs => {
    result.runs = runs
    return check().action
  })
  assert.deepEqual(actions, ['review-close', 'hold', 'hold', 'hold', 'hold', 'hold', 'hold'])
  row.gate.checks.push({ ...row.gate.checks[0], name: 'lint' })
  result.runs = [success, { ...success, name: 'lint' }]
  assert.equal(check().action, 'review-close', JSON.stringify(check()))
  result.runs[1].event = 'merge_group'
  assert.equal(check().action, 'hold')
})

test('a run can cover multiple checks but cannot migrate to another pull or target', () => {
  const { record, check } = deliveryFixture()
  const { step, gate } = record.targets.develop
  const run = step.snapshot.checks[0]
  gate.checks.push({ ...gate.checks[0], name: 'lint' })
  step.policy.requiredChecks.push({ ...step.policy.requiredChecks[0], name: 'lint' })
  step.snapshot.checks.push({ ...run, name: 'lint' })
  assert.equal(check().action, 'review-close', JSON.stringify(check()))
  run.run = record.targets.main.step.snapshot.checks[0].run = 'https://github.com/example/product/actions/runs/101'
  assert.equal(check().action, 'hold')
  step.snapshot.checks[1].run = run.run = 'https://github.com/example/product/actions/runs/102'
  assert.equal(check().action, 'review-close')
  step.snapshot.checks[1].workflow = 'other'
  assert.equal(check().action, 'hold')
})

test('two transfer tips with the same name each need a live recovery point', () => {
  const { task, record, check } = deliveryFixture('hotfix/42-reports')
  const ref = 'fix/42-transfer'
  task.transfers = {}
  const pins = ['develop', 'release/2'].map((target, i) => {
    const step = record.targets[target].step, sha = (i ? 'b' : 'a').repeat(40)
    task.transfers[target] = { ref, sha, originalHead: task.head, result: record.targets.main.tip, evidence: 'selected' }
    Object.assign(record.pulls[1 + i].head, { ref, sha })
    Object.assign(step, { source: ref, sourceOid: sha })
    Object.assign(step.result, { method: 'squash', parent: step.policy.target.baseOid, comparison: 'diff' })
    delete step.result.parents
    for (const t of [step.policy.target, step.snapshot.target]) Object.assign(t, { headRef: ref, headOid: sha })
    step.policy.checkOid = step.snapshot.assessed.headOid = step.snapshot.checks[0].oid = step.snapshot.reviews.effective[0].oid = sha
    const pin = { ref: 'refs/archive/' + i, oid: sha, evidence: 'verified' }
    record.refs[pin.ref] = sha
    return pin
  })
  record.retention[ref] = pins[1]
  assert.equal(check().resume, 'retention')
  record.retention[ref] = pins
  assert.equal(check().action, 'review-close', JSON.stringify(check()))
  record.refs[pins[0].ref] = pins[1].oid
  assert.equal(check().resume, 'retention')
})

test('observed Git parent lists and containment must agree across targets', () => {
  const { record, task, check } = deliveryFixture()
  const dev = record.targets.develop
  const setTip = oid => { dev.tip = dev.step.tip = record.refs['refs/heads/develop'] = oid }
  const result = dev.step.result
  setTip(task.head)
  const parentContainsChild = check().action
  setTip('d'.repeat(40))
  assert.equal(check().action, 'review-close')
  record.pulls[1].merge_commit_sha = result.oid = record.targets.main.tip
  const conflictingParents = check().action
  const base = record.targets.main.step.policy.target.baseOid
  record.pulls[1].base.sha = result.parents[0] = dev.step.policy.target.baseOid =
    dev.step.snapshot.target.baseOid = dev.step.snapshot.assessed.baseOid = base
  assert.equal(check().action, 'review-close') // same facts may recur
  assert.deepEqual([parentContainsChild, conflictingParents], ['hold', 'hold'])
  // Both claims seem locally valid, but the two results would contain one another.
  const loop = deliveryFixture()
  const { main, develop } = loop.record.targets
  main.tip = main.step.tip = loop.candidate.targetOid = loop.record.refs['refs/heads/main'] = develop.step.result.oid
  develop.tip = develop.step.tip = loop.record.refs['refs/heads/develop'] = main.step.result.oid
  assert.equal(loop.check().action, 'hold')
})

test('matching source and target tips require actual equivalent coverage, never a new PR', () => {
  const { task, candidate, record, check } = deliveryFixture()
  const row = record.targets.develop, step = row.step
  record.pulls.pop()
  candidate.target = 'develop'
  candidate.targetOid = row.tip = step.tip = record.refs['refs/heads/develop'] = task.head
  delete row.step
  assert.equal(check().action, 'hold')
  row.step = step
  step.result = { method: 'equivalent', oid: row.tip, comparison: 'diff', verification: 'verified',
    contentEvidence: 'included', reachabilityEvidence: 'same commit',
    runs: [{ ...step.snapshot.checks[0], event: 'push' }] }
  assert.equal(check().action, 'review-close', JSON.stringify(check()))
})

test('merged children are associated by policy, repository, task and actual parent head', () => {
  const { task, record, check } = deliveryFixture('feature/42-reports', 'github-flow')
  const parent = record.pulls[0]
  const child = structuredClone(parent)
  delete record.targets.main.step
  Object.assign(parent, { state: 'open', merged_at: null })
  parent.base.sha = record.targets.main.tip
  assert.equal(check().action, 'reuse')
  child.number++
  child.base.ref = task.branch
  child.head.ref = 'feature/42-part'
  child.head.sha = 'c'.repeat(40)
  child.merge_commit_sha = task.head
  record.pulls.unshift(child)
  assert.equal(check().action, 'reuse', JSON.stringify(check()))
  child.role = 'child'
  for (const [object, field, wrong] of [[child, 'merged', false], [child, 'parentNumber', 91],
    [child, 'issue', 88], [child, 'scope', 'unrelated'], [child.head, 'ref', task.branch],
    [child, 'merge_commit_sha', 'd'.repeat(40)], [child.head, 'ref', 'feature/77-unrelated'],
    [child.base, 'ref', 'other'], [child.head, 'repo', { html_url: 'https://github.com/example/other' }]]) {
    const saved = object[field]
    object[field] = wrong
    assert.equal(check().action, 'hold', field)
    if (saved === undefined) delete object[field]
    else object[field] = saved
  }
  child.merge_commit_sha = 'f'.repeat(40)
  child.parentIntegration = { number: parent.number, result: child.merge_commit_sha, head: task.head, evidence: 'ancestry readback' }
  assert.equal(check().action, 'reuse')
  child.parentIntegration.result = task.head
  assert.equal(check().action, 'hold')
  child.parentIntegration.result = child.merge_commit_sha
  record.pulls.pop()
  assert.equal(check().action, 'hold')
})

test('child CLI rejects impossible merge facts on either open PR', t => {
  const { root } = fixture(t)
  const { candidate, record } = deliveryFixture('feature/42-reports', 'github-flow')
  candidate.childPrTarget = 'parent-head'
  const child = record.pulls[0]
  Object.assign(child, { state: 'open', merged_at: null })
  const parent = structuredClone(child)
  parent.number++
  parent.base.sha = candidate.targetOid
  parent.head.ref = 'feature/42-main'
  parent.head.sha = 'd'.repeat(40)
  child.base = parent.head
  const cli = fileURLToPath(new URL('../supporting-library/skills/create-or-reuse-pr/scripts/check-pr.mjs', import.meta.url))
  function status() {
    const files = [candidate, child, parent].map((data, i) => {
      const file = path.join(root, i + '.json')
      writeFileSync(file, JSON.stringify(data))
      return file
    })
    return spawnSync(process.execPath, [cli, ...files], { cwd: root, encoding: 'utf8', timeout: 10000 }).status
  }
  const statuses = [status()]
  for (const pr of [parent, child]) {
    Object.assign(pr, { merged: true, merged_at: '2026-01-01' })
    statuses.push(status())
    Object.assign(pr, { merged: false, merged_at: null })
  }
  parent.head.ref = 'feature/88-other'
  statuses.push(status())
  assert.deepEqual(statuses, [0, 1, 1, 1])
})

test('all provided release refs must agree with the current hotfix survey', () => {
  const { task, record, check } = deliveryFixture('hotfix/42-reports')
  for (const impact of ['unaffected', 'inactive']) {
    const ref = 'refs/heads/release/3'
    task.releases[1].impact = record.releases['release/3'].impact = impact
    record.refs[ref] = task.releases[1].oid
    assert.equal(check().action, 'review-close')
    record.refs[ref] = 'c'.repeat(40)
    assert.equal(check().action, 'hold')
  }
})

test('retired release evidence remains verifiable without satisfying a new obligation', () => {
  const { task, candidate, record, check } = deliveryFixture('hotfix/42-reports')
  const target = candidate.targets.pop()
  const release = structuredClone(task.releases[0])
  task.releases[0].impact = record.releases[target].impact = 'inactive'
  const row = record.targets[target], pr = record.pulls.at(-1)
  assert.equal(check().action, 'hold') // unsorted historical evidence
  const item = { release, row, number: pr.number, evidence: 'release finished' }
  record.releaseHistory = [item]
  delete record.targets[target]
  assert.deepEqual(check().completed, ['main', 'develop'])
  assert.equal(check().action, 'review-close', JSON.stringify(check()))
  row.step.dependencies.reverse()
  assert.equal(check().action, 'hold')
  row.step.dependencies.reverse()
  row.step.snapshot.checks[0].state = 'FAILURE'
  assert.equal(check().action, 'hold')
  row.step.snapshot.checks[0].state = 'SUCCESS'
  task.releases.shift()
  delete record.releases[target]
  delete record.refs['refs/heads/' + target]
  assert.equal(check().action, 'review-close')
  delete item.row // receipt only, no step credit
  assert.equal(check().action, 'review-close')
  pr.head.sha = 'd'.repeat(40)
  assert.equal(check().action, 'hold')
  pr.head.sha = task.head
  item.row = row
  const tip = 'f'.repeat(40)
  task.releases.push({ ...release, oid: tip, issue: 99 })
  record.releases[target] = { ...task.releases.at(-1) }
  record.refs['refs/heads/' + target] = tip
  record.targets[target] = { tip, gate: row.gate }
  candidate.targets.push(target)
  assert.equal(check().action, 'hold')
  Object.assign(candidate, { target, targetOid: tip })
  assert.equal(check().action, 'create', JSON.stringify(check()))
  delete item.evidence
  assert.equal(check().action, 'hold')
})

test('a release at the cut still needs independent evidence of the target difference', () => {
  const { task, record, check } = deliveryFixture('release/2.0', 'git-flow', { start: 'a'.repeat(40), head: 'a'.repeat(40) })
  const row = record.targets.main
  record.pulls = []
  delete row.step
  delete record.targets.develop.step
  assert.equal(check().action, 'hold')
  row.diff = { head: task.head, base: row.tip, evidence: 'compared release content to main' }
  assert.equal(check().action, 'create')
  row.diff.base = 'f'.repeat(40)
  assert.equal(check().action, 'hold')
})

test('a retired equivalent step needs its original gate but no invented PR receipt', () => {
  const { task, candidate, record, check } = deliveryFixture('hotfix/42-reports')
  const target = candidate.targets.pop(), release = task.releases.shift()
  const row = record.targets[target]
  record.pulls.pop()
  delete record.targets[target]
  delete record.releases[target]
  delete record.refs['refs/heads/' + target]
  row.step.result = { method: 'equivalent', oid: row.tip, comparison: 'diff', verification: 'verified',
    contentEvidence: 'included', reachabilityEvidence: 'read back',
    runs: [{ ...row.gate.checks[0], oid: row.tip, target, state: 'SUCCESS', event: 'push', workflow: 'coverage', run: 'old' }] }
  record.releaseHistory = [{ release, row, evidence: 'version completed' }]
  assert.equal(check().action, 'review-close', JSON.stringify(check()))
  row.step.dependencies.push(row.tip)
  assert.equal(check().action, 'hold')
  row.step.dependencies.pop()
  row.gate.version = 'changed'
  assert.equal(check().action, 'hold')
})

test('archiving a merged PR cannot prompt a duplicate for the same active release', () => {
  const { task, candidate, record, check } = deliveryFixture('hotfix/42-reports')
  const release = task.releases[0], row = record.targets[release.branch]
  candidate.target = release.branch
  candidate.targetOid = row.tip
  record.releaseHistory = [{ release, number: record.pulls.at(-1).number, evidence: 'old receipt' }]
  delete row.step
  assert.equal(check().action, 'hold')
})

test('explicit single-line child PR binds the open parent and both tips; primary needs full evidence', () => {
  const { candidate, record } = deliveryFixture('feature/42-reports', 'github-flow')
  const child = record.pulls[0]
  child.state = 'open'
  child.merged_at = null
  candidate.childPrTarget = 'parent-head'
  const parent = structuredClone(child)
  parent.number++
  parent.head.ref = 'feature/42-main'
  parent.head.sha = 'd'.repeat(40)
  parent.base.sha = candidate.targetOid
  child.base = parent.head
  assert.deepEqual(inspectPull(candidate, child, parent).problems, [])
  assert.throws(() => inspectPull(candidate, child), /check-delivery/)
  parent.base.sha = 'e'.repeat(40)
  assert.throws(() => inspectPull(candidate, child, parent))
})

function stableFix({ branch = 'release/2', releaseIssue = 71, fix = 'fix/42-reports', history } = {}) {
  const f = deliveryFixture(fix, 'git-flow', history)
  const { task, candidate, record } = f
  const target = record.targets.develop
  const { step } = target
  const tip = step.policy.target.baseOid
  const stabilization = { branch, issue: releaseIssue, scope: 'reports', tip, status: 'active', evidence: 'fix accepted into release scope' }
  Object.assign(task, { model: 'git-flow', baselineRef: 'refs/heads/' + branch, baselineOid: tip, stabilization })
  Object.assign(candidate, { ...task, route: 'stabilization', baseline: branch, prTarget: branch,
    targets: [branch], target: branch, targetOid: tip })
  record.baselineOid = tip
  record.stabilization = { ...stabilization, fixIssue: task.issue, fixScope: task.scope }
  record.targets = { [branch]: target }
  delete record.refs['refs/heads/develop']
  record.refs['refs/heads/' + branch] = target.tip
  target.gate.target = step.target = step.snapshot.checks[0].target = branch
  record.pulls[0].base.ref = step.policy.target.baseRef = step.snapshot.target.baseRef = branch
  return f
}

function releaseInputs(cut, base, head, result, tip = result) {
  const branch = 'release/9.4'
  const fix = stableFix({ branch, releaseIssue: 812, fix: 'fix/946-trim-totals',
    history: { issue: 946, start: base, head, develop: { base, tip: result } } })
  fix.task.commitRule = { mode: 'conventional', decision: 'adoption for fix', effectiveAfter: cut }
  const release = deliveryFixture(branch, 'git-flow', { issue: 812, offset: 30, start: cut, head: tip })
  const { task, record } = release
  task.commitRule = { mode: 'conventional', decision: 'adoption for release', effectiveAfter: cut,
    exceptions: [{ oid: result, kind: 'platform-merge', evidence: 'platform PR and ordered parents' }] }
  for (const row of Object.values(record.targets)) delete row.step
  const pr = fix.record.pulls[0]
  record.pulls = [structuredClone(pr)]
  record.inbound = [{ number: pr.number, task: fix.task, candidate: fix.candidate, record: fix.record,
    revalidation: { issue: task.issue, scope: task.scope, tip, result, evidence: 'release retested with the fix' } }]
  return { fix, release }
}

function releaseHistory(t) {
  const { root, policyPath } = fixture(t)
  const git = isolatedGit(root)
  const repo = path.join(root, 'project')
  git('init', '--initial-branch=release/9.4', repo)
  const g = (...args) => git('-C', repo, ...args)
  const { file, policy } = deliveryFixture()
  g('remote', 'add', 'origin', policy.origin)
  const tree = content => {
    const blob = git({ input: content }, '-C', repo, 'hash-object', '-w', '--stdin')
    return git({ input: '100644 blob ' + blob + '\tsample.txt\n' }, '-C', repo, 'mktree')
  }
  const before = tree('before'), after = tree('after')
  const commit = (parents, message, content = after) => g('commit-tree', content, ...parents.flatMap(p => ['-p', p]), '-m', message)
  const cut = commit([], 'historical cut', before)
  const head = commit([cut], 'fix: trim totals (#946)')
  const merge = commit([cut, head], 'Merge pull request')
  const entry = fileURLToPath(new URL('../supporting-library/automation/check-commits.mjs', import.meta.url))
  function check(release, status, options = {}) {
    g('update-ref', 'HEAD', release.task.head)
    const [task, candidate, record] = ['task', 'candidate', 'record'].map(key => {
      const name = path.join(root, key + '.json')
      writeFileSync(name, JSON.stringify(release[key]))
      return name
    })
    writeFileSync(policyPath, readFileSync(file, 'utf8') + (options.suffix ?? ''))
    const args = options.original ? [] : ['--release-inbound', policyPath, candidate, record]
    const p = spawnSync(process.execPath, [entry, repo, task, ...args], {
      cwd: root, encoding: 'utf8', timeout: 30000, env: { ...process.env, GIT_ALLOW_PROTOCOL: '',
        ...(options.graft && { GIT_GRAFT_FILE: options.graft }),
        GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(root, 'empty', 'gitconfig') } })
    if (p.error) throw p.error
    assert.equal(p.status, status, (options.label ?? '') + p.stdout + p.stderr)
    if (status === 2) {
      assert.equal(p.stdout, '')
      assert.match(p.stderr, options.reason ?? /\S/)
    } else return JSON.parse(p.stdout).commits
  }
  return { cut, head, merge, before, commit, check, repo }
}

test('Release ownership checks each fix under its own decision and keeps release commits separate', t => {
  const { cut, head, merge, commit, check } = releaseHistory(t)
  const { fix, release } = releaseInputs(cut, cut, head, merge)
  assert.equal(fix.check().action, 'review-close')
  assert.equal(release.check().action, 'create')
  assert.deepEqual(check(release, 1, { original: true })[0].errors, ['missing task reference'])
  assert.deepEqual(check(release, 0), [
    { id: head, rule: 'conventional', errors: [], reference: '#946', pull: 11, merge },
    { id: merge, rule: 'platform-merge', errors: [] },
  ])
  fix.task.commitRule = { mode: 'legacy', decision: 'previous decision' }
  assert.equal(check(release, 0)[0].rule, 'legacy')

  const base = commit([cut], 'chore: prepare (#812)')
  const first = commit([base], 'test: cover totals (#946)')
  const second = commit([first], 'fix: trim totals (#946)')
  const result = commit([base, second], 'Merge pull request')
  const tip = commit([result], 'docs: notes (#812)')
  const multi = releaseInputs(cut, base, second, result, tip)
  multi.fix.task.commitRule.extraTypes = ['test']
  const rows = check(multi.release, 0)
  assert.deepEqual(rows.filter(r => r.reference === '#946').map(r => r.id), [first, second])
  assert.deepEqual(rows.filter(r => !r.reference).map(r => r.id), [base, result, tip])
  delete multi.fix.task.commitRule.extraTypes
  assert.match(check(multi.release, 1).find(row => row.id === first).errors[0], /invalid type/)
})

test('Release ownership requires full pre-close evidence, adoption and an explicit platform merge', t => {
  const { cut, head, merge, check } = releaseHistory(t)
  const inputs = () => releaseInputs(cut, cut, head, merge)
  check(inputs().release, 2, { suffix: '\n', reason: /policy version/ })
  for (const mutate of [
    r => { delete r.record.inbound },
    r => r.record.inbound.push(r.record.inbound[0]),
    r => { r.record.pulls = [] },
    r => { r.record.pulls[0].head.repo.html_url = 'https://github.com/example/other' },
    r => { r.record.inbound[0].number++ },
    r => { r.record.inbound[0].revalidation.tip = cut },
    r => { r.candidate.head = cut },
    r => { r.candidate.scope = 'other' },
    r => { r.task.model = 'github-flow' },
    (r, f) => { f.task.issue++ },
    (r, f) => { f.task.scope = 'other' },
    (r, f) => { f.task.policyHash = 'a'.repeat(64) },
    (r, f) => { f.candidate.branch = 'fix/946-other' },
    (r, f) => { f.record.issueState = 'closed' },
    (r, f) => { f.record.retention = {} },
    (r, f) => { f.record.targets[r.task.branch].step.snapshot.checks = [] },
    (r, f) => { delete f.task.commitRule },
    (r, f) => { f.task.commitRule.exceptions = r.task.commitRule.exceptions },
    (r, f) => { f.task.commitRule.effectiveAfter = head },
    r => { r.task.commitRule.effectiveAfter = merge },
    r => { r.task.commitRule.exceptions = [] },
    r => r.task.commitRule.exceptions.push(r.task.commitRule.exceptions[0]),
    r => Object.assign(r.task.commitRule.exceptions[0], { kind: 'sync-merge', incomingOid: head }),
    r => { r.task.commitRule.exceptions[0].incomingOid = head },
  ]) {
    const { release, fix } = inputs()
    mutate(release, fix)
    check(release, 2, { label: String(mutate) })
  }
})

test('Release ownership cross-checks actual Git parents, first-parent reachability and content', t => {
  const { cut, head, merge, before, commit, check } = releaseHistory(t)
  const sibling = commit([cut], 'fix: sibling (#946)')
  const mixed = commit([head, sibling], 'fix: mixed (#946)')
  for (const [source, result, tip] of [
    [head, commit([head, cut], 'reversed')],
    [head, commit([cut, sibling], 'other head')],
    [head, commit([sibling, head], 'other base')],
    [head, commit([cut, head], 'conflict overwrite', before)],
    [head, merge, commit([sibling, merge], 'chore: nested (#812)')],
    [mixed, commit([cut, mixed], 'hidden merge')],
  ]) {
    const { release } = releaseInputs(cut, cut, source, result, tip)
    assert.equal(release.check().action, 'create')
    check(release, 2, { reason: /first-parent|wrong platform merge|nonlinear/ })
  }
  const { release, fix } = releaseInputs(cut, cut, head, merge)
  const result = fix.record.targets[release.task.branch].step.result
  Object.assign(result, { method: 'squash', parent: cut, comparison: 'claimed squash' })
  delete result.parents
  assert.equal(release.check().action, 'create')
  check(release, 2, { reason: /wrong platform merge/ })
  const extra = commit([merge, sibling], 'chore: extra (#812)')
  const missing = releaseInputs(cut, cut, head, merge, extra).release
  check(missing, 2, { reason: /unclassified release merge/ })
  missing.task.commitRule.exceptions.push({ oid: extra, kind: 'platform-merge', evidence: 'no matching PR' })
  check(missing, 2, { reason: /unrecorded platform merge/ })
})

test('Release ownership never exempts fix format, references or premature issue closures', t => {
  const { cut, commit, check } = releaseHistory(t)
  const source = 'fix: trim (#946)', platform = 'Merge pull request'
  for (const [fix, message, after, error] of [
    ['fix: trim (#812)', platform, null, /missing task reference/],
    ['trim (#946)', platform, null, /invalid type/],
    [source + '\n\nCloses #946', platform, null, /premature/],
    [source, platform + '\n\nFixes #812', null, /premature/],
    [source, platform, 'chore: prepare (#946)', /missing task reference/],
    [source, platform, 'chore: prepare (#812)\n\nResolves #812', /premature/],
  ]) {
    const head = commit([cut], fix), merge = commit([cut, head], message)
    const { release } = releaseInputs(cut, cut, head, merge, after ? commit([merge], after) : merge)
    const errors = check(release, 1).flatMap(c => c.errors)
    assert.equal(errors.length, 1)
    assert.match(errors[0], error)
  }
})

test('Release ownership rejects exceptions from a side branch without losing a real release sync', t => {
  const { cut, commit, check } = releaseHistory(t)
  for (const [message, error] of [
    ['chore: prepare (#812)', null],
    ['chore: prepare (#799)', 'missing task reference'],
    ['chore: prepare (#812)\n\nCloses #812', 'premature issue closure'],
  ]) {
    const own = commit([cut], message)
    const fix = commit([own], 'fix: trim (#946)')
    const merge = commit([own, fix], 'platform merge')
    const side = commit([cut], 'unrelated history')
    const nested = commit([side, own], 'merge on the side branch')
    const tip = commit([merge, nested], 'release sync')
    const { release } = releaseInputs(cut, own, fix, merge, tip)
    const exceptions = release.task.commitRule.exceptions
    exceptions.push({ oid: tip, kind: 'sync-merge', incomingOid: nested, evidence: 'actual sync' })
    const rows = check(release, error ? 1 : 0)
    assert.deepEqual(rows.find(r => r.id === own).errors, error ? [error] : [])
    assert.equal(rows.find(r => r.id === own).rule, 'conventional')
    assert.equal(rows.find(r => r.id === nested).rule, 'imported')
    exceptions.push({ oid: nested, kind: 'sync-merge', incomingOid: own, evidence: 'nested sync' })
    check(release, 2, { reason: /exception outside/ })
    exceptions[2] = { oid: nested, kind: 'platform-merge', evidence: 'nested platform claim' }
    check(release, 2, { reason: /exception outside/ })
  }
})

test('Release ownership refuses grafted parents and hidden fix history at default and custom paths', t => {
  const { cut, head, commit, check, repo } = releaseHistory(t)
  const wrong = commit([head, cut], 'inverted merge')
  const inverted = releaseInputs(cut, cut, head, wrong).release
  check(inverted, 2, { reason: /first-parent|wrong platform merge/ })
  const bad = commit([cut], 'fix: wrong (#812)\n\nFixes #812')
  const fix = commit([bad], 'fix: trim (#946)')
  const hidden = releaseInputs(cut, cut, fix, commit([cut, fix], 'platform merge')).release
  assert.deepEqual(check(hidden, 1).find(r => r.id === bad).errors, ['missing task reference', 'premature issue closure'])
  const custom = path.join(repo, 'custom-grafts')
  writeFileSync(custom, fix + ' ' + cut + '\n')
  check(hidden, 2, { graft: custom, reason: /grafts/ })
  const info = path.join(repo, '.git', 'info')
  mkdirSync(info, { recursive: true })
  writeFileSync(path.join(info, 'grafts'), wrong + ' ' + cut + ' ' + head + '\n' + fix + ' ' + cut + '\n')
  check(inverted, 2, { reason: /grafts/ })
  check(hidden, 2, { reason: /grafts/ })
})

function secondInput(release, base, head, result, time) {
  const { task, record } = release
  const fix = stableFix({ branch: task.branch, releaseIssue: task.issue, fix: 'fix/947-balance',
    history: { issue: 947, offset: 1, start: base, head, develop: { base, tip: result } } })
  fix.task.commitRule = { mode: 'conventional', decision: 'fix adoption', effectiveAfter: base }
  const pr = fix.record.pulls[0]
  pr.created_at = '2025-12-30T09:30:00Z'
  pr.merged_at = time
  record.pulls.unshift(structuredClone(pr))
  record.inbound.unshift({ number: pr.number, task: fix.task, candidate: fix.candidate, record: fix.record,
    revalidation: { issue: task.issue, scope: task.scope, tip: task.head, result, evidence: 'both fixes rechecked' } })
  task.commitRule.exceptions.push({ oid: result, kind: 'platform-merge', evidence: 'second merge' })
}

test('Release ownership compares actual integration order, not creation times or listing order', t => {
  const { cut, head, merge, commit, check } = releaseHistory(t)
  for (const base of [merge, commit([merge], 'chore: between fixes (#812)')]) {
    const next = commit([base], 'fix: balance (#947)')
    const tip = commit([base, next], 'second platform merge')
    for (const time of ['2026-01-02', '2026-01-01T01:00:00+01:00', '2025-12-31T23:59:59Z']) {
      const { release } = releaseInputs(cut, cut, head, merge, tip)
      secondInput(release, base, next, tip, time)
      const reversed = time.startsWith('2025')
      // The delivery record alone cannot establish ancestry across the intervening commit.
      const report = release.check()
      assert.equal(report.action, reversed && base === merge ? 'hold' : 'create')
      if (report.action === 'hold') assert.match(report.reason, /merged before its base/)
      check(release, reversed ? 2 : 0, { reason: /merged before its base|merge time contradicts/ })
    }
  }
})

function inboundRelease(stable = false) {
  const source = stable ? stableFix() : deliveryFixture('hotfix/42-reports')
  if (!stable) source.task.releases[0].scope = source.record.releases['release/2'].scope = 'reports'
  const inbound = source.record.pulls.at(-1)
  const result = inbound.merge_commit_sha
  const f = deliveryFixture('release/2', 'git-flow', { head: result, issue: 71, offset: 30 })
  const { task, record } = f
  record.pulls.push(structuredClone(inbound))
  record.releases = {}
  record.inbound = [{ number: inbound.number, task: source.task, candidate: source.candidate, record: source.record,
    revalidation: { issue: task.issue, scope: task.scope, tip: task.head, result, evidence: 'release diff reviewed and retested' } }]
  return f
}

test('Model B stabilization creates and reuses only the assigned release and rechecks the result', () => {
  const { task, candidate, record, check } = stableFix()
  assert.equal(check().action, 'review-close', JSON.stringify(check()))
  const target = record.targets['release/2']
  const pr = record.pulls.pop()
  delete target.step
  target.tip = record.refs['refs/heads/release/2'] = task.baselineOid
  assert.equal(check().action, 'create')
  Object.assign(pr, { state: 'open', merged_at: null, merge_commit_sha: null })
  record.pulls.push(pr)
  assert.equal(check().action, 'reuse')
  candidate.target = 'develop'
  assert.equal(check().action, 'hold')
})

test('Model B verifies another task entering the release without counting it as publication', () => {
  for (const stable of [false, true]) {
    const { record, check } = inboundRelease(stable)
    assert.deepEqual(check(), { action: 'review-close', completed: ['main', 'develop'] })
    delete record.targets.develop.step
    record.pulls.splice(1, 1)
    assert.equal(check().resume, 'develop')
    assert.deepEqual(check().completed, ['main'])
  }
})

test('Model B release search keeps unrelated pulls and resolved closures without treating them as inputs', () => {
  const { record, check } = inboundRelease()
  const receipt = record.inbound[0], incoming = record.pulls.at(-1)
  const other = structuredClone(incoming)
  Object.assign(other, { number: 201, issue: 202, title: 'fix: timeout (#202)', scope: 'timeout',
    state: 'open', merged_at: null, merge_commit_sha: null })
  other.head.ref = 'fix/202-timeout'
  other.base.ref = 'release/3'
  record.pulls.push(other)
  assert.equal(check().action, 'review-close')
  record.pulls.push(structuredClone(receipt.record.pulls[0]))
  assert.equal(check().action, 'review-close')
  record.pulls.at(-1).head.sha = 'a'.repeat(40)
  assert.equal(check().action, 'hold')
  record.pulls.pop()
  other.base.ref = 'release/2'
  assert.equal(check().action, 'hold')
  other.state = 'closed'
  assert.equal(check().action, 'hold')
  other.disposition = 'withdrawn without integration'
  assert.equal(check().action, 'review-close')
  other.state = 'open'
  assert.equal(check().action, 'hold')
})

test('Model B rejects incomplete or stale incoming tasks, inconsistent history and borrowed runs', () => {
  for (const stable of [false, true]) {
    for (const edit of [
      r => { r.pulls.pop() }, r => { r.inbound = [] }, r => { r.inbound.push(r.inbound[0]) },
      r => { r.pulls.push({ ...r.pulls.at(-1), number: 99 }) },
      r => { r.pulls.at(-1).issue++ }, r => { r.pulls.at(-1).parentNumber = 41 },
      r => { r.refs['refs/heads/release/2'] = 'b'.repeat(40) },
      r => { r.targets.main.step.snapshot.assessed.headOid = 'b'.repeat(40) },
      (r, i) => { i.revalidation.tip = 'c'.repeat(40) }, (r, i) => { i.revalidation.result = 'a'.repeat(40) },
      (r, i) => { i.revalidation.scope = 'different' }, (r, i) => { i.revalidation.evidence = '' },
      (r, i) => { i.candidate.head = 'b'.repeat(40) },
      (r, i) => { i.task.branch = 'feature/42-reports' },
      (r, i) => { i.record.pulls.at(-1).head.repo.html_url += '-fork'
        r.pulls[r.pulls.length - 1] = structuredClone(i.record.pulls.at(-1)) },
      (r, i, row) => { row.step.result.contentEvidence = '' },
      (r, i, row) => { row.step.result.parents.reverse() }, (r, i, row) => { row.step.revalidation = '' },
      (r, i, row) => { row.step.snapshot.checks[0].state = 'FAILURE' },
      (r, i, row) => { row.step.snapshot.checks[0].run = r.targets.main.step.snapshot.checks[0].run },
      (r, i, row) => { row.step.snapshot.checks[0].event = 'push' },
      (r, i, row) => { row.gate.protection = 'none'; row.gate.gapDecision = 'allow' },
    ]) {
      const { record, check } = inboundRelease(stable)
      const input = record.inbound[0]
      edit(record, input, input.record.targets['release/2'])
      assert.equal(check().action, 'hold', String(edit))
    }
  }
})

test('Model B hotfix needs main, develop and the affected release in order before reuse', () => {
  for (const edit of [
    i => { i.task.releases[0].scope = 'other' }, i => { i.record.releases['release/2'].scope = 'other' },
    i => { i.record.targets['release/2'].step.dependencies.reverse() },
    i => { i.record.pulls.shift() }, i => { delete i.record.targets.develop.step },
    i => { i.record.targets.main.step.result.contentEvidence = '' }, i => { delete i.record.publication },
  ]) {
    const { record, check } = inboundRelease()
    edit(record.inbound[0])
    assert.equal(check().action, 'hold', String(edit))
  }
  const { record, candidate, check } = deliveryFixture('hotfix/42-reports')
  const target = 'release/2', row = record.targets[target], pr = record.pulls.at(-1)
  delete row.step
  Object.assign(candidate, { target, targetOid: row.tip })
  Object.assign(pr, { state: 'open', merged_at: null, merge_commit_sha: null })
  pr.base.sha = row.tip
  assert.equal(check().action, 'reuse')
  const dev = record.targets.develop
  delete dev.step
  record.pulls.splice(1, 1)
  Object.assign(candidate, { target: 'develop', targetOid: dev.tip })
  assert.equal(check().action, 'hold')
  record.pulls.pop()
  assert.equal(check().action, 'create')
})

test('Model B rejects invented stabilization assignments and equivalent coverage without target checks', () => {
  for (const edit of [
    f => { f.record.stabilization.fixIssue++ }, f => { f.record.stabilization.fixScope = '' },
    f => { f.record.stabilization.issue++ }, f => { f.record.stabilization.status = 'inactive' },
    f => { f.task.baselineRef = 'refs/heads/main' }, f => { f.task.model = 'github-flow' },
    f => { f.task.stabilization.issue = f.task.issue }, f => { f.candidate.targetOid = f.task.head },
    f => { f.candidate.targets.push('develop') }, f => { delete f.task.stabilization },
  ]) {
    const f = stableFix()
    edit(f)
    assert.equal(f.check().action, 'hold', String(edit))
  }
  const { record, check } = deliveryFixture('hotfix/42-reports')
  const target = 'release/2', row = record.targets[target]
  record.pulls.pop()
  const run = { ...row.step.snapshot.checks[0], oid: row.tip }
  Object.assign(row.step.result, { method: 'equivalent', comparison: 'diff', verification: 'review', runs: [run] })
  assert.equal(check().action, 'hold')
  run.event = 'push'
  assert.equal(check().action, 'review-close')
  run.oid = row.step.head
  assert.equal(check().action, 'hold')
  row.gate.checks = []
  row.gate.noCiReason = 'none'
  row.step.result.runs = []
  assert.equal(check().action, 'hold')
})

test('Model B cross-task receipts reconcile optional flags, open history and final merge facts', () => {
  for (const stable of [true, false]) {
    const { task, record, check } = inboundRelease(stable)
    const incoming = record.pulls.at(-1), saved = record.inbound[0].record
    incoming.merged = true
    assert.equal(check().action, 'review-close')
    delete incoming.merged
    saved.pulls.at(-1).merged = true
    assert.equal(check().action, 'review-close')
    const main = record.pulls[0], old = structuredClone(main)
    saved.pulls.push(old)
    assert.equal(check().action, 'review-close')
    old.merge_commit_sha = 'a'.repeat(40)
    assert.equal(check().action, 'hold')
    Object.assign(old, { state: 'open', merged_at: null, merged: false })
    old.head.sha = incoming.base.sha
    main.created_at = old.created_at = '2025-12-25T00:00:00Z'
    assert.equal(check().action, 'review-close', JSON.stringify(check()))
    old.head.sha = 'f'.repeat(40)
    assert.equal(check().action, 'hold')
    old.head.sha = task.head
    old.base.ref = 'develop'
    assert.equal(check().action, 'hold')
    saved.pulls.pop()
    main.merged_at = '2025-12-31T23:00:00Z'
    assert.equal(check().action, 'hold')
  }
})

test('Model B enforces inbound protection and ordering without requiring early publication', () => {
  for (const edit of [
    (pr, row) => { pr.parentNumber = pr.number },
    (pr, row) => { row.gate.protection = 'none'; row.gate.gapDecision = 'none' },
    (pr, row) => { row.gate.checks = row.step.policy.requiredChecks = []; row.gate.noCiReason = 'none' },
    pr => { pr.created_at = '2025-12-20' }, pr => { pr.merged_at = '2025-12-20' },
    (pr, row, record) => { record.pulls[1].merged_at = '2026-01-02' },
    (pr, row) => { row.step.snapshot.checks[0].pr = pr.number + 1 },
  ]) {
    const { record, check } = deliveryFixture('hotfix/42-reports')
    edit(record.pulls.at(-1), record.targets['release/2'], record)
    assert.equal(check().action, 'hold', String(edit))
  }
  const { record, candidate, check } = deliveryFixture('hotfix/42-reports')
  const pr = record.pulls.at(-1), row = record.targets['release/2']
  delete record.publication
  delete row.step
  Object.assign(candidate, { target: 'release/2', targetOid: row.tip })
  Object.assign(pr, { state: 'open', merged_at: null, merge_commit_sha: null, created_at: '2026-01-02' })
  pr.base.sha = row.tip
  assert.equal(check().action, 'reuse')
  pr.created_at = '2025-12-31'
  assert.equal(check().action, 'hold')
})

test('Model B a different issue or scope cannot hide the same integrated source and target', () => {
  for (const key of ['scope', 'issue']) {
    const change = pr => { pr[key] = key === 'scope' ? 'other' : 89 }
    const { record, check } = deliveryFixture('hotfix/42-reports')
    const row = record.targets['release/2']
    Object.assign(row.step.result, { method: 'equivalent', comparison: 'diff', verification: 'review',
      runs: [{ ...row.step.snapshot.checks[0], oid: row.tip, event: 'push' }] })
    change(record.pulls.at(-1))
    assert.equal(check().action, 'hold')
    record.pulls.pop()
    assert.equal(check().action, 'review-close')
    const f = stableFix(), target = f.record.targets['release/2'], pr = f.record.pulls[0]
    delete target.step
    target.tip = f.record.refs['refs/heads/release/2'] = f.task.baselineOid
    change(pr)
    assert.equal(f.check().action, 'hold')
    Object.assign(pr, { merged_at: null, merge_commit_sha: null, disposition: 'closed without merging' })
    assert.equal(f.check().action, 'create')
  }
})

// An active, unaffected second release stays protected but is not a hotfix destination.
function firstHotfix() {
  const { task, candidate, record, file, policy } = deliveryFixture('hotfix/42-reports')
  const target = 'release/2', prior = record.targets[target], pr = record.pulls.at(-1)
  task.releases[0].scope = record.releases[target].scope = 'reports'
  Object.assign(candidate, { target, targetOid: prior.tip })
  delete prior.step
  Object.assign(pr, { state: 'open', merged_at: null, merge_commit_sha: null })
  pr.base.sha = prior.tip
  const p = { hosting: 'github', governance: 'full', model: 'git-flow', issues: 'yes', pullRequests: 'yes',
    ci: 'yes', requiredChecks: 'yes', mergeMethod: 'merge' }
  const repository = record.repository, source = repository.slice('github.com/'.length)
  const check = { context: 'report-tests', integration_id: 101, workflow: 'build@1', event: 'pull_request' }
  const first = { target, tip: prior.tip, issue: 71, scope: 'reports' }
  const adopted = { repository, workspace: policy.workspace, targets: {}, firstRelease: { ...first, decision: 'new' } }
  const rules = [{ type: 'deletion' }, { type: 'non_fast_forward' },
    { type: 'pull_request', parameters: { required_approving_review_count: 1, required_review_thread_resolution: true } },
    { type: 'required_status_checks', parameters: { strict_required_status_checks_policy: true,
      required_status_checks: [{ context: check.context, integration_id: 101 }] } }]
  const set = { id: 99, name: 'protected', source, source_type: 'Repository', target: 'branch', enforcement: 'active',
    bypass_actors: [], rules, conditions: { ref_name: { include: ['~ALL'], exclude: [] } } }
  const before = { repository, observation: 'published', defaultBranch: 'main', mergeMethods: ['merge'], inventory: [set],
    inventoryEvidence: 'all', entitlement: 'supported', read: 'complete', accessEvidence: 'role', operation: 'settled',
    refs: { [task.branch]: task.head }, targets: {}, releases: {}, firstRelease: { ...first, historyEvidence: 'new',
      workflows: [{ ...check, target, revision: prior.tip, base: prior.tip, evidence: 'filter' }] } }
  for (const r of task.releases) {
    before.releases[r.branch] = { tip: r.oid, status: 'applicable', issue: r.issue, scope: r.scope, evidence: 'active' }
  }
  for (const name of ['main', 'develop', ...Object.keys(before.releases)]) {
    const tip = before.refs[name] = record.targets[name]?.tip ?? before.releases[name].tip
    adopted.targets[name] = { approvals: 1, checks: [name === target ? { ...check, revision: tip } : check] }
    before.targets[name] = { tip, evidence: 'read', classic: null, classicEvidence: 'none',
      effective: rules.map(rule => ({ ...rule, ruleset_source: source, ruleset_source_type: 'Repository', ruleset_id: set.id })),
      noPull: { target: name, tip, pulls: [], searchEvidence: 'searched' } }
  }
  const after = structuredClone(before), row = after.targets[target]
  after.observation = 'first PR'
  delete row.noPull
  row.candidate = { pr: pr.number, base: prior.tip, head: task.head, oid: 'd'.repeat(40), parents: [prior.tip, task.head] }
  row.runs = [{ ...check, ...row.candidate, target, revision: prior.tip, run: 'first', conclusion: 'success' }]
  row.inbound = { task, candidate, record }
  const md = Buffer.from('**治理参数**　`' + JSON.stringify(p) + '`\n**仓库策略**　`' + JSON.stringify(adopted) + '`')
  const verify = () => runRulesets('verify', md, createHash('sha256').update(md).digest('hex'), readFileSync(file), before, after)
  return { verify, task, record, row }
}

test('Model B reconciles the entire release survey, prior gates, runs and tested merge graph', () => {
  const f = firstHotfix()
  assert.equal(f.verify().status, 'release-ci-verified')
  const old = structuredClone(f.record.pulls.at(-1))
  Object.assign(old, { number: 87, state: 'closed', merged_at: '2026-01-02', merge_commit_sha: 'e'.repeat(40) })
  old.base.sha = 'f'.repeat(40)
  f.record.pulls.push(old)
  assert.throws(f.verify)
  const release = { ...f.task.releases[0], issue: 70, oid: old.merge_commit_sha }
  f.record.releaseHistory = [{ number: old.number, release, evidence: 'retired previous release' }]
  assert.equal(f.verify().status, 'release-ci-verified')
  release.issue = 71
  assert.throws(f.verify)
  for (const edit of [
    ({ task, record }) => { task.releases.pop(); delete record.releases['release/3'] },
    ({ task, record }) => { const item = { ...task.releases[1], branch: 'release/4', issue: 84 }
      task.releases.push(item); record.releases[item.branch] = item },
    ({ task, record }) => { task.releases[1].oid = record.releases['release/3'].oid = 'a'.repeat(40) },
    ({ task, record }) => { task.releases[1].impact = record.releases['release/3'].impact = 'inactive' },
    ({ record }) => { const { gate, step } = record.targets.main
      gate.checks = step.policy.requiredChecks = []; gate.noCiReason = 'none'; step.snapshot.checks[0].state = 'FAILURE' },
    ({ record }) => { const { gate, step } = record.targets.develop
      gate.minApprovals = step.policy.minApprovals = 0 },
    ({ record }) => { const { gate, step } = record.targets.main
      gate.requireResolvedThreads = step.policy.requireResolvedThreads = false },
    ({ record, row }) => { row.candidate.oid = row.runs[0].oid = record.targets.main.tip },
    ({ record, row }) => { row.candidate.oid = row.runs[0].oid = record.pulls[1].base.sha },
    ({ record, row }) => { row.runs[0].run = record.targets.main.step.snapshot.checks[0].run },
    ({ record }) => { record.targets.main.step.snapshot.checks[0].workflow = 'different' },
  ]) {
    const x = firstHotfix()
    edit(x)
    assert.throws(x.verify, String(edit))
  }
})

test('Model B a main transfer preserves the open-source conflict even on a later release', () => {
  const { task, record, candidate, check } = deliveryFixture('hotfix/42-reports')
  const sha = record.targets.main.tip, other = record.pulls.pop()
  record.pulls.pop()
  delete record.targets.develop.step
  delete record.targets['release/2'].step
  task.transfers = { develop: { ref: 'main', sha, originalHead: task.head, result: sha, evidence: 'approved transfer' } }
  candidate.target = 'develop'
  candidate.targetOid = record.targets.develop.tip
  assert.equal(check().action, 'create')
  Object.assign(other, { issue: 99, scope: 'different', title: 'hotfix: other (#99)', body: 'Refs #99' })
  Object.assign(other.head, { ref: 'main', sha })
  other.base.sha = record.targets['release/2'].tip
  other.merge_commit_sha = 'e'.repeat(40)
  record.pulls.push(other)
  assert.equal(check().action, 'create')
  Object.assign(other, { state: 'open', merged_at: null, merge_commit_sha: null })
  assert.equal(check().action, 'hold')
})

test('Model B a tested main head preserves the ordered parents of its prior integration', () => {
  const { verify, row, task, record } = firstHotfix()
  const main = record.targets.main.step.result
  task.transfers = { 'release/2': { ref: 'main', sha: main.oid, result: main.oid,
    originalHead: task.head, evidence: 'approved main transfer' } }
  Object.assign(record.pulls.at(-1).head, { ref: 'main', sha: main.oid })
  for (const checked of [row.candidate, row.runs[0]]) {
    checked.oid = checked.head = main.oid
    delete checked.parents
  }
  assert.equal(verify().status, 'release-ci-verified')
  row.candidate.parents = [...main.parents]
  assert.equal(verify().status, 'release-ci-verified')
  row.candidate.parents.reverse()
  assert.throws(verify, /conflicting commit parents/)
  row.candidate.parents = ['e'.repeat(40), task.head]
  assert.throws(verify, /conflicting commit parents/)
})

test('Model B a tested source head may have one parent but cannot descend from its own integration', () => {
  const { verify, row, task, record } = firstHotfix()
  row.candidate.oid = row.runs[0].oid = task.head
  delete row.runs[0].parents
  row.candidate.parents = [task.baselineOid]
  assert.equal(verify().status, 'release-ci-verified')
  const main = record.targets.main
  row.candidate.parents = [main.tip]
  assert.throws(verify, /cyclic ancestry/)
  // The current main tip now contains the merge indirectly.
  main.step.result.oid = record.pulls[0].merge_commit_sha = record.targets.develop.step.dependencies[0] = 'e'.repeat(40)
  row.candidate.parents = [task.baselineOid]
  assert.equal(verify().status, 'release-ci-verified')
  row.candidate.parents = [main.tip]
  assert.throws(verify, /cyclic ancestry/)
})
