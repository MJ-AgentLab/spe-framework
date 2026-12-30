import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { posix } from 'node:path'
import test from 'node:test'
import { assess } from '../supporting-library/automation/check-pr-readiness.mjs'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const ruleset = JSON.parse(read('.github/rulesets/main.json'))
const rule = type => ruleset.rules.find(row => row.type === type).parameters
const pr = rule('pull_request')
const checks = rule('required_status_checks')

// 用仓库的预期规则和合成 PR 检查技术条件。授权、保护实效与真实审验须另核。
function fixture() {
  const example = name => JSON.parse(read('supporting-library/examples/github-review/' + name + '.json'))
  const policy = example('policy')
  const snapshot = example('snapshot')
  const { baseOid, headOid } = policy.target
  policy.minApprovals = pr.required_approving_review_count
  policy.requireResolvedThreads = pr.required_review_thread_resolution
  policy.requiredChecks = checks.required_status_checks.map(({ context, integration_id }) =>
    ({ name: context, source: 'app:' + integration_id, accept: ['SUCCESS'] }))
  policy.checkOid = '3'.repeat(40)
  snapshot.testMerge = { oid: policy.checkOid, parents: [baseOid, headOid] }
  snapshot.checks = [{ name: 'SPE checks', source: 'app:15368', oid: policy.checkOid, state: 'SUCCESS' }]
  snapshot.reviews = { decision: 'NOT_REQUIRED', effective: [] }
  snapshot.tasks[0].link = 'reference'
  return { policy, snapshot }
}

test('AC02 · main 目标规则只允许 PR 合并，零人工批准仍需严格同源检查和解决讨论', () => {
  assert.equal(ruleset.target, 'branch')
  assert.equal(ruleset.enforcement, 'active')
  assert.deepEqual(ruleset.conditions.ref_name, { include: ['refs/heads/main'], exclude: [] })
  assert.deepEqual(ruleset.bypass_actors, [])
  for (const type of ['deletion', 'non_fast_forward']) assert.ok(ruleset.rules.some(row => row.type === type))
  assert.deepEqual(pr.allowed_merge_methods, ['merge'])
  assert.equal(pr.required_approving_review_count, 0)
  assert.equal(pr.require_code_owner_review, false)
  assert.equal(pr.require_last_push_approval, false)
  assert.equal(pr.required_review_thread_resolution, true)
  assert.equal(checks.strict_required_status_checks_policy, true)
  assert.deepEqual(checks.required_status_checks, [{ context: 'SPE checks', integration_id: 15368 }])
  const { policy, snapshot } = fixture()
  assert.equal(assess(policy, snapshot).verdict, 'eligible')
})

test('AC02、03 · 逐项改变已通过的候选，阻断与缺证均不能继续合并', () => {
  const cases = [
    [s => { s.rulesVerified = false }, 'unknown', /规则/],
    [s => { s.target.baseRef = 'develop' }, 'unknown', /观察对象/],
    [s => { s.assessed.headOid = s.target.baseOid }, 'unknown', /核对版本/],
    [s => { s.testMerge.parents.reverse() }, 'unknown', /测试合并/],
    [s => { s.checks = [] }, 'unknown', /当前检查/],
    [s => { s.checks[0].source = 'app:101' }, 'unknown', /当前检查/],
    [s => { s.checks[0].oid = s.target.headOid }, 'unknown', /当前检查/],
    [s => { s.checks[0].state = 'FAILURE' }, 'blocked', /FAILURE/],
    [s => { s.threads.unresolved = 1 }, 'blocked', /讨论/],
    [s => { s.reviews.decision = 'REVIEW_REQUIRED' }, 'blocked', /REVIEW_REQUIRED/],
    [s => { s.reviews.decision = 'CHANGES_REQUESTED' }, 'blocked', /CHANGES_REQUESTED/],
    [s => { s.tasks[0].result = 'fail' }, 'blocked', /条件未满足/],
    [s => { s.tasks[0].evidence = '' }, 'unknown', /证据/],
  ]
  for (const [change, verdict, reason] of cases) {
    const { policy, snapshot } = fixture()
    change(snapshot)
    const report = assess(policy, snapshot)
    assert.equal(report.verdict, verdict, String(change))
    assert.equal(report.next, null)
    assert.match(report[verdict].join(' '), reason)
  }
})

test('AC03 · 团队或更强策略要求的当前 head 批准不能由个人默认值替代', () => {
  const { policy, snapshot } = fixture()
  policy.minApprovals = 1
  assert.equal(assess(policy, snapshot).verdict, 'blocked')
  const approval = { actor: 'reviewer', eligible: true, state: 'APPROVED', oid: snapshot.target.baseOid }
  snapshot.reviews = { decision: 'APPROVED', effective: [approval] }
  assert.equal(assess(policy, snapshot).verdict, 'blocked')
  approval.oid = snapshot.target.headOid
  assert.equal(assess(policy, snapshot).verdict, 'eligible')
})

// 工作委托由人和 Agent 沿规范核对。检查正本中的决策表，不在测试内另造授权器。
test('AC03 · 立项委托按操作区分，技术通过不补足缺失的授权', () => {
  const standard = read('standards/collaboration/README.md')
  assert.match(standard, /团队、多长期分支或已有更强保护的项目沿用原策略/)
  const cases = [
    [/明确委托合并和关单/, /可自主合并.*关闭条件满足后.*自主关单/],
    [/仅委托合并/, /可自主合并.*排除自动关闭.*开放/],
    [/未委托合并/, /暂停合并/],
    [/独审或独验失败.*平台确认未完成/, /暂停.*复核/],
    [/目标.*风险上升.*保护降级/, /暂停.*Owner 决定/],
  ]
  const rows = [...standard.matchAll(/^\| ([^|\n]+) \| ([^|\n]+) \|$/gm)]
  for (const [condition, result] of cases) {
    const matches = rows.filter(([, scenario]) => condition.test(scenario))
    assert.equal(matches.length, 1, String(condition))
    assert.match(matches[0][2], result)
  }
})

test('PPG AC02 · 首推四项逐项判定，写入前另核身份、保护和权限', () => {
  const git = read('standards/version-control/README.md')
  const push = git.split('### 个人单主线的首次公开推送')[1].split(/^##+ /m)[0]
  assert.match(push, /已公开仓库.*PASS 或 FAIL/)
  const rows = push.split(/\r?\n/).filter(line => /^\| R\d/.test(line))
  assert.equal(rows.length, 4)
  assert.match(rows[0], /R1 .*已公开.*工作委托.*具名仓库.*任务分支.*PR 目标.*全部.*推送地址.*pushurl.*实际拟写引用.*push\.followTags.*越界.*停止整次推送/)
  assert.match(rows[1], /R2 .*新增提交.*数据和说明.*已批准.*公开范围.*未扩大对象、受众或权限/)
  assert.match(rows[2], /R3 去标识独审.*未参与实施.*全部新增 Git 历史.*逐提交.*提交说明.*元数据.*中间版本.*合并侧历史.*证据引用.*PR 标题.*正文.*PASS/)
  assert.match(rows[3], /R4 .*目标.*基线.*完整提交 ID.*历史.*内容树.*公开范围.*独审对象一致.*PR 标题.*正文.*引用.*提交不变也须比对/)
  assert.match(push, /E1 .*每次写入前.*身份.*目标远端引用.*有效分支保护.*工具权限.*不符即停.*确认必须完成.*不得绕过/)
  assert.match(push, /R1–R4 全部 PASS 且 E1 通过.*委托内.*精确推送.*创建或复用具名 PR.*核对 CI.*无需.*重复请批/)
  assert.match(push, /失败、缺证或不确定.*停止.*原授权内.*修复.*复验/)
  assert.match(push, /候选或范围变化.*重验.*再核整个候选.*Owner 决定/)
  assert.match(push, /团队、组织和已有更强约束沿用原策略/)
  assert.match(push, /私有仓库.*明确覆盖推送的工作授权/)
  assert.match(push, /私有转公开.*去标识独审.*Owner 确认准确候选和公开范围/)
})

test('PPG AC03 · 现行推送入口引用同一正本，复核同版独审，保留切换例外', () => {
  for (const file of [
    'AGENTS.md', 'EXECUTION_HANDBOOK.md', 'docs/AUTHORIZATION.md', '.github/ISSUE_TEMPLATE/task.md',
    'standards/collaboration/README.md', '.agents/skills/spe-review-pr/SKILL.md',
    '.agents/skills/spe-task-flow/SKILL.md', 'supporting-library/templates/PROJECT.md',
    'supporting-library/skills/bootstrap-project/SKILL.md', 'supporting-library/examples/dot-project-bootstrap/README.md',
  ]) {
    const text = read(file)
    const rule = posix.relative(posix.dirname(file), 'standards/version-control/README.md')
    assert.ok(text.includes('](' + rule + '#3-同步与共享写入)'), file)
    assert.doesNotMatch(text, /首次公开推送.*单独确认|首次推送仍须 Owner 确认/, file)
  }
  const project = read('docs/PROJECT.md').split('## 6. 本项目的协作约定')[1]
  assert.match(project, /#40 首次公开推送.*分别核准/)
  assert.match(project, /首次公开推送.*已生效版本.*version-control\/README\.md#3-同步与共享写入/)
  const review = read('.agents/skills/spe-review-pr/SKILL.md')
  assert.match(review, /逐提交.*中间版本.*合并侧历史.*元数据.*证据引用.*PR 标题.*正文.*去标识独审.*缺证.*阻止公开/)
})

test('SPE 项目属性各有一项源码版本和当前阶段', () => {
  const header = read('docs/PROJECT.md').split(/^## /m, 1)[0]
  const rows = [...header.matchAll(/^\|[ \t]*(源码版本|阶段)[ \t]*\|([^\r\n|]*)\|[ \t]*$/gm)]
  assert.deepEqual(rows.map(row => row[1]).sort(), ['源码版本', '阶段'].sort())
  const values = Object.fromEntries(rows.map(([, key, value]) => [key, value.trim()]))
  assert.match(values['源码版本'], /^`\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?`$/)
  assert.ok(values['阶段'])
})

test('AC04、08 · 从共享入口定位正本，两组自用回归同时进入本地与工作流命令', () => {
  for (const source of ['README.md', 'AGENTS.md', 'docs/INDEX.md']) {
    const prefix = source === 'docs/INDEX.md' ? '' : 'docs/'
    for (const target of ['CONSTITUTION.md', 'PROJECT.md']) {
      assert.ok(read(source).includes('](' + prefix + target + ')'), source + ' → ' + target)
    }
  }
  for (const source of ['docs/INDEX.md', 'docs/PROJECT.md']) {
    for (const target of ['AUTHORIZATION.md', 'ENGINEERING_ASSETS.md']) {
      assert.ok(read(source).includes('](' + target + ')'), source + ' → ' + target)
    }
  }
  for (const source of ['README.md', '.github/workflows/checks.yml']) {
    const tests = read(source).match(/node --test (tests\/[^\r\n]+)/)[1].trim().split(/\s+/)
    for (const target of ['tests/sad-governance.test.mjs', 'tests/sad-assets.test.mjs']) {
      assert.equal(tests.filter(file => file === target).length, 1, source + ' → ' + target)
    }
  }
})

test('AC03、04 · 从维护入口区分长期规范、本期选择、工作计划及切换前的审批', () => {
  const entry = read('AGENTS.md')
  for (const file of ['docs/CONSTITUTION.md', 'docs/PROJECT.md', 'plans/SAD-spe-self-adoption/PLAN.md']) {
    assert.ok(entry.includes('](' + file + ')'), file)
    assert.match(read(file), /^# SPE /)
  }
  const charter = read('docs/CONSTITUTION.md')
  assert.ok(charter.includes('](../standards/documentation/README.md)'))
  assert.ok(charter.includes('](../standards/collaboration/README.md)'))
  assert.match(entry, /同版独立审查和独立验收.*主线实际生效.*记录切换点.*新工作/)
  const flow = read('.agents/skills/spe-task-flow/SKILL.md')
  assert.match(flow, /#40.*在途主 PR.*Owner.*接受.*另核合并授权/)
  assert.match(flow, /首次公开推送.*委托.*去标识独审.*推送及 PR 写入前.*同版候选.*有效保护.*权限.*即停.*复验/)
  assert.match(flow, /切换后.*低风险.*明确委托合并.*同版审验.*可自主合并/)
  assert.match(flow, /主线 CI 通过.*关闭条件满足.*关单授权.*回读/)
  const verify = read('.agents/skills/spe-verify-delivery/SKILL.md')
  assert.match(verify, /独验失败.*暂停交付/)
  assert.match(verify, /不得把试用结果记作 Owner 的接受或操作授权/)
})
