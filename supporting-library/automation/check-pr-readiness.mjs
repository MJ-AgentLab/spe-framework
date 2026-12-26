// Offline assessment of a single, pinned PR snapshot. No GitHub client or writes.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = value => typeof value === 'string' && value.trim().length > 0
const identifier = value => text(value) && value.trim() === value && !/[\u0000-\u001f\u007f]/.test(value)
const actorId = value => typeof value === 'string' && /^[a-z\d][a-z\d._-]*(?:\[bot\])?$/i.test(value)
const count = value => Number.isSafeInteger(value) && value >= 0
const oid = value => typeof value === 'string' && /^(?:[a-f\d]{40}|[a-f\d]{64})$/i.test(value) && !/^0+$/.test(value)
const sameOid = (a, b) => oid(a) && oid(b) && a.toLowerCase() === b.toLowerCase()
const unique = values => new Set(values).size === values.length
const successStates = ['SUCCESS', 'SKIPPED', 'NEUTRAL']
const blockingStates = ['FAILURE', 'ERROR', 'PENDING', 'QUEUED', 'IN_PROGRESS', 'EXPECTED',
  'CANCELLED', 'TIMED_OUT', 'ACTION_REQUIRED', 'STARTUP_FAILURE', 'STALE', 'WAITING', 'REQUESTED']

function repositoryId(value) {
  if (!identifier(value)) return false
  const parts = value.split('/')
  if (parts.length !== 3) return false
  const [server, owner, name] = parts
  if (!/^[a-z\d][a-z\d_-]*$/i.test(owner) || !/^[a-z\d._-]+$/i.test(name) || name === '.' || name === '..') return false
  if (!/^(?:[a-z\d.-]+|\[[a-f\d:.]+\])(?::\d+)?$/i.test(server)) return false
  try {
    const { hostname, port } = new URL('https://' + server)
    return port !== '0' && (hostname.startsWith('[') ||
      hostname.split('.').every(label => /^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(label)))
  } catch {
    return false
  }
}

function validTarget(t) {
  return object(t) && repositoryId(t.repository) && count(t.number) && t.number > 0 &&
    identifier(t.baseRef) && oid(t.baseOid) && repositoryId(t.headRepository) && identifier(t.headRef) && oid(t.headOid)
}

function sameTarget(a, b) {
  return validTarget(a) && validTarget(b) && a.number === b.number &&
    a.repository.toLowerCase() === b.repository.toLowerCase() && a.headRepository.toLowerCase() === b.headRepository.toLowerCase() &&
    a.baseRef === b.baseRef && a.headRef === b.headRef && sameOid(a.baseOid, b.baseOid) && sameOid(a.headOid, b.headOid)
}

function validPolicy(p) {
  return object(p) && validTarget(p.target) && Array.isArray(p.tasks) && p.tasks.length > 0 &&
    p.tasks.every(identifier) && unique(p.tasks) && count(p.minApprovals) && typeof p.requireResolvedThreads === 'boolean' &&
    ['direct', 'queue'].includes(p.route) && oid(p.checkOid) && Array.isArray(p.requiredChecks) &&
    p.requiredChecks.every(c => object(c) && identifier(c.name) && identifier(c.source) && Array.isArray(c.accept) &&
      c.accept.length > 0 && c.accept.every(x => successStates.includes(x))) &&
    unique(p.requiredChecks.map(c => JSON.stringify([c.name, c.source])))
}

function checkTasks(policy, s, blocked, unknown) {
  const complete = s.complete?.tasks === true
  if (!complete) unknown.push('任务与覆盖清单不完整')
  if (!Array.isArray(s.tasks)) { unknown.push('缺少任务观察'); return }
  for (const row of s.tasks) {
    if (!object(row) || !text(row.id)) { unknown.push('任务标识无效'); continue }
    if (!policy.tasks.includes(row.id)) {
      if (row.link === 'close') blocked.push('拟关闭任务范围外的 Issue：' + row.id)
      else unknown.push('额外的任务关联待核对：' + row.id)
    }
  }
  for (const id of policy.tasks) {
    const rows = s.tasks.filter(row => row?.id === id)
    if (rows.length !== 1) {
      const issues = complete && rows.length === 0 ? blocked : unknown
      issues.push('无法唯一定位任务关联：' + id)
      continue
    }
    const row = rows[0]
    if (!['reference', 'close'].includes(row.link) || !['partial', 'complete'].includes(row.coverage)) {
      unknown.push('任务覆盖或关闭意图未知：' + id)
    }
    if (row.coverage === 'partial') {
      if (row.link === 'close') blocked.push('部分交付将关闭整个 Issue：' + id)
      if (!text(row.remainder)) unknown.push('剩余条件及其承接去向缺失：' + id)
    }
    if (row.link === 'close') {
      if (!identifier(s.defaultBranch)) unknown.push('无法核实自动关闭所需的默认分支：' + id)
      else if (s.defaultBranch !== s.target.baseRef) blocked.push('本次合入的分支与自动关闭任务的意图不符：' + id)
    }
    if (row.result === 'fail') blocked.push('本 PR 承担的条件未满足：' + id)
    else if (row.result !== 'pass') unknown.push('任务条件未经核实：' + id)
    if (!text(row.evidence)) unknown.push('缺少任务证据位置或具体观察：' + id)
  }
}

function checkReviews(policy, s, blocked, unknown) {
  let complete = s.complete?.reviews === true
  if (!complete) unknown.push('有效审查清单不完整')
  const review = s.reviews
  if (['CHANGES_REQUESTED', 'REVIEW_REQUIRED'].includes(review?.decision)) blocked.push('当前平台审查结论：' + review.decision)
  else if (!['APPROVED', 'NOT_REQUIRED'].includes(review?.decision)) unknown.push('当前平台审查结论未知')
  if (!Array.isArray(review?.effective)) { unknown.push('缺少有效审查观察'); return }
  if (!actorId(s.author)) { unknown.push('PR 作者身份不明确'); return }
  const seen = new Set()
  let approvals = 0
  for (const row of review.effective) {
    if (!object(row) || !actorId(row.actor) || typeof row.eligible !== 'boolean' ||
        !['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED', 'COMMENTED'].includes(row.state)) {
      unknown.push('审查记录或资格不明')
      complete = false
      continue
    }
    const actor = row.actor.toLowerCase()
    if (seen.has(actor)) { unknown.push('同一审查者存在多个有效结论：' + actor); complete = false; continue }
    seen.add(actor)
    const independent = row.eligible && actor !== s.author.toLowerCase()
    if (row.blocking === true && (!independent || row.state !== 'CHANGES_REQUESTED')) {
      unknown.push('更改请求的阻断标记与审查身份或状态不符：' + actor)
    }
    if (!independent) continue
    if (row.state === 'CHANGES_REQUESTED') {
      if (row.blocking === true) blocked.push('仍有阻断本次操作的更改请求：' + actor)
      else if (row.blocking !== false) unknown.push('更改请求对当前目标的阻断效力未核实：' + actor)
    }
    if (row.state !== 'APPROVED') continue
    if (!oid(row.oid)) { unknown.push('批准缺少被审提交：' + actor); complete = false }
    else if (sameOid(row.oid, s.target.headOid)) approvals++
  }
  if (complete && approvals < policy.minApprovals) blocked.push('当前 head 的有效独立批准数不足')
}

function checkRuns(policy, s, blocked, unknown) {
  if (!policy.requiredChecks.length) return
  if (!sameOid(policy.checkOid, policy.target.headOid)) {
    const merge = s.testMerge
    if (!sameOid(merge?.oid, policy.checkOid) || sameOid(policy.checkOid, policy.target.baseOid) ||
        !Array.isArray(merge.parents) || merge.parents.length !== 2 ||
        !sameOid(merge.parents[0], policy.target.baseOid) || !sameOid(merge.parents[1], policy.target.headOid)) {
      unknown.push('检查提交未与当前 base/head 的测试合并对象绑定')
      return
    }
  }
  if (s.complete?.checks !== true) unknown.push('必需检查的观测不完整')
  if (!Array.isArray(s.checks)) { unknown.push('缺少检查运行记录'); return }
  if (s.checks.some(row => !object(row) || !identifier(row.name) || !identifier(row.source) || !oid(row.oid) || !identifier(row.state))) {
    unknown.push('检查记录缺少可区分同名运行的完整标识或状态')
  }
  for (const rule of policy.requiredChecks) {
    const rows = s.checks.filter(row => row?.name === rule.name && row.source === rule.source && sameOid(row.oid, policy.checkOid))
    if (rows.length !== 1) { unknown.push('无法唯一定位指定来源和提交的当前检查：' + rule.name); continue }
    const state = rows[0].state
    if (rule.accept.includes(state)) continue
    if (blockingStates.includes(state) || successStates.includes(state)) blocked.push(rule.name + '：' + state)
    else unknown.push('检查状态未知：' + rule.name)
  }
}

export function assess(p, s) {
  const blocked = [], unknown = []
  if (!validPolicy(p)) unknown.push('策略或预期目标缺失、无效或重复')
  else if (!object(s) || !sameTarget(p.target, s.target)) unknown.push('观察对象与指定仓库、PR、分支或提交不一致')
  else {
    if (['MERGED', 'CLOSED'].includes(s.state)) blocked.push('PR 已结束：' + s.state)
    else if (s.state !== 'OPEN') unknown.push('PR 开放状态未知')
    if (s.draft === true) blocked.push('PR 仍为草稿')
    else if (s.draft !== false) unknown.push('草稿状态未知')
    if (s.mergeable === 'CONFLICTING') blocked.push('存在合并冲突')
    else if (s.mergeable !== 'MERGEABLE') unknown.push('冲突计算未完成或不可见')
    if (s.rulesVerified !== true) unknown.push('目标分支适用的规则与路径尚未核实')
    if (s.route !== p.route) unknown.push('未确认该目标可使用所选直接合并或队列路径')
    if (['BLOCKED', 'DIRTY', 'DRAFT'].includes(s.platformState)) blocked.push('平台合并状态：' + s.platformState)
    else if (s.platformState !== 'CLEAN') unknown.push('平台合并状态待核实：' + (s.platformState ?? 'UNKNOWN'))
    if (sameOid(s.assessed?.headOid, p.target.headOid) && sameOid(s.assessed?.baseOid, p.target.baseOid)) {
      checkTasks(p, s, blocked, unknown)
      checkReviews(p, s, blocked, unknown)
      if (p.requireResolvedThreads) {
        if (s.complete?.threads !== true || !count(s.threads?.unresolved)) unknown.push('讨论解决状态不完整')
        if (count(s.threads?.unresolved) && s.threads.unresolved > 0) blocked.push('仍有待解决的审查讨论')
      }
    } else unknown.push('任务、审查及讨论的核对版本已变或缺失')
    checkRuns(p, s, blocked, unknown)
  }
  const verdict = blocked.length ? 'blocked' : unknown.length ? 'unknown' : 'eligible'
  const next = verdict === 'eligible' ? (p.route === 'queue' ? 'queue' : 'merge') : null
  return { verdict, next, blocked, unknown }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) try {
  const paths = process.argv.slice(2)
  if (paths.length !== 2) throw Error('Usage: node check-pr-readiness.mjs POLICY.json SNAPSHOT.json')
  const [policy, snapshot] = paths.map(file => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')))
  const result = assess(policy, snapshot)
  console.log(JSON.stringify(result, null, 2))
  process.exitCode = { eligible: 0, blocked: 1, unknown: 2 }[result.verdict]
} catch (error) {
  console.log(JSON.stringify({ verdict: 'unknown', next: null, blocked: [], unknown: [error.message] }, null, 2))
  process.exitCode = 2
}
