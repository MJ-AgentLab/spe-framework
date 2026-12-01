import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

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

test('local Issue and PR drafts trace one real Git change and distinguish its evidence from an earlier run', t => {
  const { root, policy, snapshot, check } = fixture(t)
  const repo = path.join(root, 'project')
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
  function git(...args) {
    const result = spawnSync('git', ['-c', 'core.hooksPath=' + empty, '-c', 'core.autocrlf=false', ...args],
      { cwd: root, env, encoding: 'utf8', windowsHide: true, timeout: 30000 })
    if (result.error) throw result.error
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.trimEnd()
  }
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
