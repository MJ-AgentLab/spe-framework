// Offline only. Never invokes GitHub, writes a file or treats a plan as permission.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual as equal } from 'node:util';
import { pathToFileURL } from 'node:url';
import { assessDelivery } from '../../create-or-reuse-pr/scripts/check-delivery.mjs';

const read = file => readFileSync(file);
const json = bytes => JSON.parse(bytes.toString().replace(/^\uFEFF/, ''));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const text = s => typeof s === 'string' && s.trim() === s && s.length > 0;
const oid = s => text(s) && /^[a-f0-9]{40}$/.test(s) && !/^0+$/.test(s);
const positive = n => Number.isSafeInteger(n) && n > 0;
const release = /^release\/[A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*$/;
const unique = xs => new Set(xs).size === xs.length;
const ensure = (ok, message) => { if (!ok) throw Error(message); };
const sameKeys = (obj, keys) => equal(Object.keys(obj).sort(), [...keys].sort());
const methods = ['merge', 'squash', 'rebase'];

// Only standalone body lines can declare policy. Treat broken delimiters as
// ambiguous rather than falling back to a sample from an unfinished section.
function projectBody(markdown) {
  const body = [];
  let fence, comment = false, listIndent = '';
  for (const line of markdown.split(/\r\n?|\n/)) {
    if (fence) {
      // A list item can end before its fence. Never consume a dedented decision.
      ensure(!line.trim() || line.startsWith(fence.indent), 'PROJECT 列表围栏缩进不明，请核对正文边界');
      if (fence.closing.test(line.slice(fence.indent.length))) fence = undefined;
      continue;
    }
    if (!comment) {
      // Measure fence indentation relative to the list item's content column.
      const item = /^ {0,3}(?:[-+*]|\d{1,9}[.)]) {1,4}(?![ \t])/.exec(line)?.[0];
      if (item) listIndent = ' '.repeat(item.length);
      else if (line.trim() && !line.startsWith(listIndent)) listIndent = '';
      const content = line.slice(listIndent.length);
      const opening = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(content);
      if (opening) {
        const [, marker, info] = opening;
        ensure(marker[0] !== '`' || !info.includes('`'), 'PROJECT 围栏边界不明');
        const closing = new RegExp('^ {0,3}' + marker[0] + '{' + marker.length + ',}[ \\t]*$');
        fence = { closing, indent: listIndent };
        continue;
      }
      ensure(!/^[ \t]*(?:(?:[-+*]|\d{1,9}[.)])[ \t]+)*(?:`{3,}|~{3,})/.test(content),
        'PROJECT 围栏仅支持普通围栏或单层列表加空格，请核对嵌套与缩进');
      const example = /^ {0,3}<(pre|code)(?:\s[^>]*)?>/i.exec(line);
      if (example) {
        const closing = new RegExp('</' + example[1] + '\\s*>', 'i');
        if (!closing.test(line)) fence = { closing, indent: '' };
        continue;
      }
    }
    if (comment || line.includes('<!--')) {
      ensure(comment || !/^ {0,3}\*\*(治理参数|仓库策略)\*\*/.test(line), 'PROJECT 正文和注释需分行');
      for (const token of line.matchAll(/<!--|-->/g)) {
        ensure((token[0] === '<!--') !== comment, 'PROJECT 注释边界不明');
        comment = !comment;
      }
      continue;
    }
    body.push(line.replace(/^ {1,3}(?! )/, ''));
  }
  ensure(!fence && !comment, 'PROJECT 示例或注释未闭合');
  return body.join('\n');
}

function field(markdown, name) {
  const tag = '**' + name + '**';
  const lines = markdown.split(/\r?\n/).filter(line => line.startsWith(tag));
  const raw = lines[0]?.slice(tag.length).trim();
  ensure(lines.length === 1 && /^`[^`]+`$/.test(raw), '需要唯一的 PROJECT 字段 ' + name);
  return JSON.parse(raw.slice(1, -1));
}

function project(bytes, hash, mode) {
  const md = projectBody(bytes.toString().replace(/^\uFEFF/, ''));
  ensure(sha(bytes) === hash && !/状态[：为:]\s*草稿|^\*\*续写参数\*\*/m.test(md), 'PROJECT 摘要不符或仍为草稿');
  const p = field(md, '治理参数');
  ensure(['local', 'github'].includes(p.hosting) && ['basic', 'full'].includes(p.governance), '托管或治理未确认');
  if (p.hosting === 'local' || p.model === 'existing') return { skip: p.hosting === 'local' ? 'local' : 'existing' };
  if (mode === 'plan' && p.governance === 'basic') return { skip: 'basic' };
  ensure(['github-flow', 'git-flow'].includes(p.model), '模型未确认');
  const adopted = field(md, '仓库策略');
  ensure(text(adopted.repository) && /^github\.com\/[\w-]+\/[\w.-]+$/.test(adopted.repository) &&
    !/\/(?:\.|\.\.)$/.test(adopted.repository) && text(adopted.workspace) &&
    /^[a-zA-Z0-9][\w.-]*$/.test(adopted.workspace) && !adopted.workspace.endsWith('.') &&
    !/^(CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(\.|$)/i.test(adopted.workspace), '请核实实际仓库和工作区名');
  ensure(['yes', 'no'].includes(p.issues), '任务载体未确认');
  const template = p.model === 'git-flow' ? '../../../examples/git-workspace/git-flow.json' :
    '../../../templates/git/branch-policy.json';
  const policy = json(read(new URL(template, import.meta.url)));
  policy.origin = 'https://' + adopted.repository + '.git';
  policy.workspace = adopted.workspace;
  policy.requireIssue = p.issues === 'yes';
  return { p, adopted, policy };
}

function targetsFor({ p, adopted, policy }, snapshot) {
  const { repository, targets } = adopted;
  ensure(['yes', 'no'].includes(p.pullRequests) && ['yes', 'no'].includes(p.ci) &&
    (p.pullRequests === 'yes' ? methods.includes(p.mergeMethod) : p.mergeMethod === undefined) &&
    (p.pullRequests === 'yes' && p.ci === 'yes' ? ['yes', 'no'].includes(p.requiredChecks) :
      p.requiredChecks === undefined), '请核实 PR、合并策略、CI 与检查适用性');
  ensure(snapshot.repository === repository && text(snapshot.observation) && text(snapshot.inventoryEvidence) &&
    snapshot.entitlement === 'supported' && snapshot.read === 'complete' &&
    text(snapshot.accessEvidence) && snapshot.operation === 'settled', '仓库、套餐、权限、盘点或前次操作待核实');
  if (p.pullRequests === 'yes') {
    ensure(Array.isArray(snapshot.mergeMethods) && unique(snapshot.mergeMethods) &&
      snapshot.mergeMethods.every(m => methods.includes(m)) && snapshot.mergeMethods.includes(p.mergeMethod),
      '请核实仓库实际允许的合并方式');
  }
  const names = [...policy.longLived];
  if (p.model === 'git-flow') {
    const branches = Object.keys(snapshot.refs).filter(n => n.startsWith('release/'));
    ensure(sameKeys(snapshot.releases, branches) && unique(branches.map(n => n.toLowerCase())), '发布清单不一致');
    for (const name of branches.sort()) {
      const r = snapshot.releases[name];
      ensure(release.test(name) && oid(r.tip) && r.tip === snapshot.refs[name] && text(r.evidence) &&
        ['applicable', 'inactive', 'excluded'].includes(r.status), '发布范围或尖端待核实 ' + name);
      if (r.status === 'applicable') names.push(name);
    }
  }
  ensure(sameKeys(targets, names) && sameKeys(snapshot.targets, names), 'PROJECT、实际分支与观察目标不一致');
  return names;
}

// This is a single, explicitly approved first release, not a fallback for failed CI.
function firstRelease({ p, adopted }, snapshot) {
  const spec = adopted.firstRelease, observed = snapshot.firstRelease;
  if (spec === undefined && observed === undefined) return;
  const target = spec?.target;
  const live = snapshot.releases?.[target];
  ensure(p.model === 'git-flow' && p.issues === 'yes' && p.requiredChecks === 'yes' &&
    text(target) && release.test(target) && live?.status === 'applicable' && text(spec.decision) &&
    positive(spec.issue) && text(spec.scope) && text(observed?.historyEvidence) && observed.target === target &&
    ['tip', 'issue', 'scope'].every(k => live[k] === spec[k] && observed[k] === spec[k]),
  '首次保护需要已确认的具体活动发布、任务、范围及准确尖端');
  const checks = adopted.targets[target].checks;
  ensure(checks.length && Array.isArray(observed.workflows) && observed.workflows.length === checks.length &&
    checks.every(check => oid(check.revision) && observed.workflows.some(w => w.target === target &&
      w.base === spec.tip && text(w.evidence) &&
      ['context', 'integration_id', 'workflow', 'event', 'revision'].every(k => w[k] === check[k]))),
  '发布分支缺少准确工作流版本、触发范围或可信检查');
  return target;
}

// Reconcile the current survey only. Archived releases retain their original tips.
function checkReleaseSurvey(snapshot, task, record) {
  ensure(sameKeys(record.releases, Object.keys(snapshot.releases)), '热修与平台发布清单不一致');
  for (const item of task.releases) {
    const live = snapshot.releases[item.branch], actual = record.releases[item.branch];
    ensure(live.tip === item.oid && (actual.branch === undefined || actual.branch === item.branch) &&
      (live.issue === undefined || live.issue === item.issue) &&
      (live.scope === undefined || [item, actual].every(r => r.scope === undefined || r.scope === live.scope)) &&
      (live.status === 'applicable' ? item.impact !== 'inactive' :
        live.status === 'inactive' ? item.impact === 'inactive' : item.impact !== 'affected'),
    '发布尖端、任务、范围或活动状态不符 ' + item.branch);
  }
}

function checkGate(spec, protection, { gate, step }, row) {
  const floor = Math.max(spec.approvals, ...protection.filter(rule => rule.type === 'pull_request')
    .map(rule => rule.parameters.required_approving_review_count));
  ensure(gate.protection === 'active' && gate.minApprovals >= floor && gate.requireResolvedThreads === true &&
    (step || gate.checks.length === spec.checks.length), '入站或前序目标保护、批准或讨论要求不符 ' + gate.target);
  for (const check of spec.checks) {
    const source = 'app:' + check.integration_id;
    const matches = c => c.name === check.context && c.source === source;
    ensure(gate.checks.some(matches), '缺少适用的可信检查 ' + gate.target);
    if (!step) {
      ensure(row.runs.some(r => r.context === check.context && r.oid === row.candidate.oid &&
        r.revision === check.revision), '入站工作流版本不符');
    } else if (step.result.method !== 'equivalent') {
      // The delivery checker already binds the required run to this PR and checked commit.
      ensure(step.snapshot.checks.some(r => matches(r) && r.oid === step.policy.checkOid &&
        r.event === check.event && r.workflow === check.workflow &&
        (check.revision === undefined || r.revision === check.revision)), '前序 PR 事件或工作流不符 ' + gate.target);
    }
  }
}

// A missing or ambiguous base URL cannot establish that a pull belongs elsewhere.
function repositoryIdentity(value) {
  ensure(text(value) && URL.canParse(value), '无入站 PR 声明缺少目标仓库身份');
  const url = new URL(value);
  const path = url.pathname.replace(/\/+$/, '').replace(/\.git$/i, '');
  ensure(url.protocol === 'https:' && !url.port && !url.username && !url.password &&
    /^\/[\w-]+\/[\w.-]+$/.test(path), '无入站 PR 声明的目标仓库身份不明');
  return (url.hostname.replace(/\.$/, '') + path).toLowerCase();
}

// A real first PR must also be the open, reusable next step of its source task.
function checkInbound(project, snapshot, policyHash, rows) {
  const { firstRelease: spec, targets } = project.adopted;
  const { refs } = snapshot, row = snapshot.targets[spec.target];
  const { task, candidate, record } = row.inbound;
  const link = task.stabilization ?? task.releases?.find(r => r.branch === spec.target);
  const { checks } = targets[spec.target];
  const report = assessDelivery(project.policy, policyHash, task, candidate, record, row.candidate);
  ensure(report.action === 'reuse' && report.target === spec.target && report.base === row.tip &&
    report.number === row.candidate.pr && report.head === row.candidate.head &&
    refs[report.source] === report.head &&
    Object.entries(refs).every(([name, tip]) => !Object.hasOwn(record.refs, 'refs/heads/' + name) ||
      record.refs['refs/heads/' + name] === tip) &&
    record.pulls.every(pr => pr.base.ref !== spec.target || pr.number === report.number ||
      (pr.state === 'closed' && !pr.merged_at && text(pr.disposition)) ||
      record.releaseHistory?.some(item => item.number === pr.number && item.release.issue !== spec.issue)) &&
    link?.issue === spec.issue && link.scope === spec.scope,
  '入站 PR、来源任务、回灌顺序或检查未核实 ' + (report.reason ?? ''));
  if (!task.stabilization) checkReleaseSurvey(snapshot, task, record);
  for (const pr of record.pulls) {
    const observed = snapshot.targets[pr.base.ref];
    ensure(!(pr.state === 'open' && observed?.noPull && pr.base.sha === observed.tip &&
      repositoryIdentity(pr.base.repo?.html_url) === repositoryIdentity('https://' + snapshot.repository)),
    '完整检索与无入站 PR 声明冲突 ' + pr.base.ref);
  }
  for (const name of [...report.completed, spec.target]) {
    const applied = rows.find(r => r.target === name);
    ensure(applied, '前序目标未核实 ' + name);
    checkGate(targets[name], [...applied.active, ...applied.classic], record.targets[name], snapshot.targets[name]);
  }
  // A reusable PR is still open. Every saved step belongs to a different integration.
  const currentRuns = new Set(row.runs.filter(r => r.oid === row.candidate.oid &&
    checks.some(check => check.context === r.context)).map(r => r.run));
  for (const prior of [...Object.values(record.targets), ...(record.releaseHistory ?? []).map(item => item.row)]) {
    const step = prior?.step;
    if (!step) continue;
    const runs = step.result.method === 'equivalent' ? step.result.runs : step.snapshot.checks;
    ensure(!runs?.some(r => currentRuns.has(r.run)), '首次入站不能复用前序交付的运行');
  }
}

// Names and App IDs come from the adopted specification. Observations must
// independently show the same check running for this exact target and candidate.
function expectedRules(p, spec, target, row, { runs, parents }, mergeMethods) {
  const rules = [{ type: 'deletion' }, { type: 'non_fast_forward' }];
  if (p.pullRequests === 'yes') {
    ensure(Number.isInteger(spec.approvals) && spec.approvals >= 0 && spec.approvals <= 6, '请确认批准数');
    rules.push({ type: 'pull_request', parameters: {
      allowed_merge_methods: mergeMethods,
      dismiss_stale_reviews_on_push: false, require_code_owner_review: false, require_last_push_approval: false,
      required_approving_review_count: spec.approvals, required_review_thread_resolution: true,
    } });
  } else ensure(spec.approvals === undefined, '关闭 PR 后仍有批准要求');
  const checks = spec.checks;
  ensure(Array.isArray(checks) && unique(checks.map(c => c.context)), '检查清单缺失或名称歧义');
  if (p.requiredChecks !== 'yes') {
    ensure(!checks.length && text(spec.reason), '需核对适用性及实际集成依据');
    return rules;
  }
  const required = checks.map(({ context, integration_id, workflow, event }) => {
    ensure(text(context) && positive(integration_id) && text(workflow) && event === 'pull_request',
      '需要可核实的 PR 事件、工作流与可信应用');
    return { context, integration_id };
  });
  ensure(required.length, '目标缺少必需检查 ' + target);
  rules.push({ type: 'required_status_checks', parameters: {
    strict_required_status_checks_policy: true, required_status_checks: required,
  } });
  if (row.noPull) return rules;
  const c = row.candidate;
  ensure(positive(c?.pr) && oid(c.head) && oid(c.oid) && c.base === row.tip &&
    c.head !== c.base && c.oid !== c.base && (c.oid === c.head || equal(c.parents, [c.base, c.head])),
  '目标缺少准确候选或必需检查 ' + target);
  if (c.parents !== undefined) {
    ensure(Array.isArray(c.parents) && c.parents.every(oid) && !c.parents.includes(c.oid) &&
      (!parents.has(c.oid) || equal(parents.get(c.oid), c.parents)), '候选提交父项冲突');
    parents.set(c.oid, c.parents);
  }
  for (const r of row.runs) {
    const identity = [r.event, r.workflow, r.target, r.pr, r.head, r.base, r.oid];
    ensure(text(r.run) && (!runs.has(r.run) || equal(runs.get(r.run), identity)), '运行身份冲突');
    runs.set(r.run, identity);
  }
  for (const { context, integration_id, workflow, event } of checks) {
    const matches = row.runs.filter(r => r.context === context && r.oid === c.oid);
    const r = matches[0];
    ensure(matches.length === 1 && r.integration_id === integration_id && r.event === event &&
      r.workflow === workflow && r.target === target &&
      r.pr === c.pr && r.head === c.head && r.base === c.base && text(r.run) && r.conclusion === 'success',
    '检查未触发、重复、失败或来源不符 ' + target + '/' + context);
  }
  return rules;
}

// The inventory is the full detail readback, not just names from the list.
// Check both directions for simple ref filters. Leave complex matching to review.
function applies(set, name, defaultBranch) {
  const { include, exclude } = set.conditions.ref_name;
  function match(pattern) {
    if (pattern === '~ALL') return true;
    if (pattern === '~DEFAULT_BRANCH') return name === defaultBranch;
    if (pattern === 'refs/heads/release/*') return release.test(name);
    ensure(text(pattern) && /^refs\/heads\/[\w./-]+$/.test(pattern), '复杂匹配模式需独立核验');
    return pattern === 'refs/heads/' + name;
  }
  const included = include.map(match);
  const excluded = exclude.map(match);
  return included.includes(true) && !excluded.includes(true);
}

function activeRules(snapshot, name, row) {
  const rules = [];
  for (const set of snapshot.inventory) {
    ensure(positive(set.id) && text(set.name) && set.target === 'branch' &&
      ['disabled', 'evaluate', 'active'].includes(set.enforcement) &&
      (set.source_type === 'Repository' ? set.source === snapshot.repository.slice('github.com/'.length) :
        ['Organization', 'Enterprise'].includes(set.source_type) && text(set.source)), '规则来源或状态未知');
    if (set.enforcement !== 'active' || !applies(set, name, snapshot.defaultBranch)) continue;
    ensure(equal(set.bypass_actors, []) && Array.isArray(set.rules) && unique(set.rules.map(r => r.type)),
      '需独立核实规则例外或重复定义');
    for (const rule of set.rules) {
      const matches = row.effective.filter(r => r.ruleset_id === set.id && r.ruleset_source === set.source &&
        r.ruleset_source_type === set.source_type && r.type === rule.type);
      ensure(matches.length === 1 && equal(matches[0].parameters, rule.parameters), '清单与生效规则不一致 ' + name);
      rules.push(rule);
    }
  }
  ensure(row.effective.length === rules.length, '生效保护来源不完整 ' + name);
  return rules;
}

function classicRules(protection) {
  if (protection === null) return [];
  // Preserve the original object for drift checks. Count only enforceable equivalents.
  const rules = [];
  const reviews = protection.required_pull_request_reviews;
  const status = protection.required_status_checks;
  ensure(protection.enforce_admins?.enabled === true && protection.allow_force_pushes && protection.allow_deletions &&
    !protection.restrictions && !protection.lock_branch?.enabled, '经典保护存在例外或缺证，需独立核实');
  if (protection.allow_force_pushes.enabled === false) rules.push({ type: 'non_fast_forward' });
  if (protection.allow_deletions.enabled === false) rules.push({ type: 'deletion' });
  if (protection.required_linear_history?.enabled) rules.push({ type: 'required_linear_history' });
  if (reviews) {
    ensure(Object.values(reviews.bypass_pull_request_allowances ?? {}).every(a => equal(a, [])), '经典保护存在绕过例外');
    rules.push({ type: 'pull_request', parameters: {
      required_approving_review_count: reviews.required_approving_review_count,
      required_review_thread_resolution: protection.required_conversation_resolution?.enabled === true,
    } });
  }
  if (status) {
    ensure(equal(status.checks.map(c => c.context).sort(), [...status.contexts].sort()), '经典检查来源未知');
    rules.push({ type: 'required_status_checks', parameters: {
      strict_required_status_checks_policy: status.strict,
      required_status_checks: status.checks.map(c => ({ context: c.context, integration_id: c.app_id })),
    } });
  }
  return rules;
}

function difference(p, expected, actual) {
  const missing = new Set(expected.map(r => r.type));
  const checks = expected.find(r => r.type === 'required_status_checks')?.parameters.required_status_checks;
  const covered = new Set();
  let approvals = -1, resolved = false;
  for (const { type, parameters: params } of actual) {
    if (type === 'pull_request') {
      ensure(p.pullRequests === 'yes' && Number.isInteger(params.required_approving_review_count) &&
        (params.allowed_merge_methods === undefined || (Array.isArray(params.allowed_merge_methods) &&
          params.allowed_merge_methods.includes(p.mergeMethod))), '已有 PR 规则与项目合并约定冲突');
      approvals = Math.max(approvals, params.required_approving_review_count);
      resolved ||= params.required_review_thread_resolution === true;
    } else if (type === 'required_status_checks') {
      for (const c of params.required_status_checks) {
        ensure(checks?.some(want => want.context === c.context && want.integration_id === c.integration_id),
          '已有必需检查或来源与 PROJECT 不符');
        if (params.strict_required_status_checks_policy === true) covered.add(c.context);
      }
    } else if (type === 'deletion' || type === 'non_fast_forward') {
      missing.delete(type);
    } else {
      ensure(type === 'required_linear_history' && ['squash', 'rebase'].includes(p.mergeMethod),
        '需先核实额外规则与项目的兼容性 ' + type);
    }
  }
  if (resolved && approvals >= expected.find(r => r.type === 'pull_request').parameters.required_approving_review_count) {
    missing.delete('pull_request');
  }
  if (checks && covered.size === checks.length) missing.delete('required_status_checks');
  return expected.filter(rule => missing.has(rule.type)).map(rule => {
    if (rule.type !== 'required_status_checks') return rule;
    return { ...rule, parameters: { ...rule.parameters,
      required_status_checks: checks.filter(check => !covered.has(check.context)) } };
  });
}

// Canonicalize only unordered observations, on a copy, before checking,
// binding the plan or comparing fresh evidence. Never reorder Git parents.
function normalizeObservation(input) {
  const observation = structuredClone(input);
  function order(list, key = value => value) {
    if (list === undefined) return;
    ensure(Array.isArray(list) && unique(list.map(key)), '集合内容重复或不明确');
    list.sort((a, b) => key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);
  }
  function normalizeRule({ parameters }) {
    order(parameters?.required_status_checks, c => c.context);
    order(parameters?.allowed_merge_methods);
    ensure(parameters?.allowed_merge_methods?.every(method => methods.includes(method)) ?? true, '合并方式未知');
  }
  order(observation.mergeMethods);
  order(observation.inventory, set => set.id);
  for (const set of observation.inventory) {
    order(set.conditions?.ref_name?.include);
    order(set.conditions?.ref_name?.exclude);
    order(set.rules, r => r.type);
    set.rules?.forEach(normalizeRule);
  }
  for (const row of Object.values(observation.targets)) {
    order(row.effective, r => JSON.stringify([r.ruleset_id, r.type]));
    row.effective?.forEach(normalizeRule);
    order(row.runs, r => JSON.stringify([r.run, r.context, r.integration_id, r.oid]));
    const classic = row.classic?.required_status_checks;
    order(classic?.contexts);
    order(classic?.checks, c => c.context);
  }
  return observation;
}

function compare(project, snapshot, identities) {
  const { p, adopted } = project;
  const targets = targetsFor(project, snapshot);
  const first = firstRelease(project, snapshot);
  if (p.requiredChecks === 'yes') {
    ensure(unique(targets.filter(n => !snapshot.targets[n].noPull).map(n => snapshot.targets[n].candidate?.pr)),
      '同一 PR 无法同时指向多个目标');
  }
  ensure(text(snapshot.defaultBranch) && oid(snapshot.refs[snapshot.defaultBranch]) &&
    Array.isArray(snapshot.inventory) && unique(snapshot.inventory.map(r => r.id)), '没有完整的分支规则清单');
  const rows = targets.map(target => {
    const row = snapshot.targets[target];
    if (Object.hasOwn(row, 'noPull')) {
      const proof = row.noPull;
      ensure(first && proof?.target === target && proof.tip === row.tip && text(proof.searchEvidence) &&
        equal(proof.pulls, []) && !['candidate','runs','inbound'].some(k => Object.hasOwn(row, k)),
      '缺少完整的无入站 PR 依据或观察存在矛盾');
    } else if (target !== first) ensure(!Object.hasOwn(row, 'inbound'), '非首次保护目标不能携带入站声明');
    ensure(oid(row.tip) && row.tip === snapshot.refs[target] && text(row.evidence) && text(row.classicEvidence) &&
      Array.isArray(row.effective), '目标尖端、经典保护或生效规则缺证 ' + target);
    const expected = expectedRules(p, adopted.targets[target], target, row, identities, snapshot.mergeMethods);
    const active = activeRules(snapshot, target, row);
    const classic = classicRules(row.classic);
    const protection = [...active, ...classic];
    const missing = difference(p, expected, protection);
    ensure(!first || !missing.length || (target === first && row.noPull),
      '首次保护仅可补齐新发布目标，其他目标须已受保护');
    const change = missing.length ? {
      name: 'Protect ' + target, target: 'branch', enforcement: 'active', bypass_actors: [],
      conditions: { ref_name: { include: ['refs/heads/' + target], exclude: [] } }, rules: missing,
    } : null;
    if (change) {
      ensure(snapshot.write === 'allowed' && !snapshot.inventory.some(r => r.name === change.name),
        '需配置但缺少管理权限或已有同名规则 ' + target);
    }
    return { target, expected, active, classic, change, changeHash: change && sha(JSON.stringify(change)) };
  });
  if (first && !snapshot.targets[first].noPull) checkInbound(project, snapshot, identities.policyHash, rows);
  return rows;
}

// Bind the reviewed change to the exact preflight inputs. The caller must
// independently establish authority and re-read the platform before any POST.
// REST can return rule types in a different order and include default parameters.
function matchesAddition(item, change) {
  const { rules, ...header } = change;
  if (rules.length !== item.rules.length || !Object.entries(header).every(([k, v]) => equal(item[k], v))) return false;
  return rules.every(rule => {
    const observed = item.rules.find(r => r.type === rule.type);
    if (!observed) return false;
    if (!rule.parameters) return observed.parameters === undefined;
    const defaults = rule.type === 'pull_request'
      ? { required_reviewers: [], dismissal_restriction: { enabled: false, allowed_actors: [] },
          require_extra_approval_for_unattributed_changes: false }
      : { do_not_enforce_on_create: false };
    for (const [key, value] of Object.entries(observed.parameters)) {
      if (Object.hasOwn(rule.parameters, key)) continue;
      // Extra approval has no effect at zero. Explicit parameters still have to match below.
      if (rule.type === 'pull_request' && key === 'require_extra_approval_for_unattributed_changes' &&
          value === true && rule.parameters.required_approving_review_count === 0) continue;
      if (!Object.hasOwn(defaults, key) || !equal(defaults[key], value)) return false;
    }
    return Object.entries(rule.parameters).every(([k, v]) => {
      const actual = observed.parameters[k];
      return Array.isArray(v) ? Array.isArray(actual) && actual.length === v.length &&
        v.every(value => actual.some(found => equal(value, found))) : equal(actual, v);
    });
  });
}

function compareReadback(before, after, expected, actual) {
  ensure(equal(before.firstRelease, after.firstRelease), '首次发布依据漂移');
  ensure(text(after.observation) && before.observation !== after.observation &&
    equal(before.refs, after.refs) && equal(before.releases, after.releases) &&
    before.defaultBranch === after.defaultBranch && equal(before.mergeMethods, after.mergeMethods), '观察未更新或目标漂移');
  for (const set of before.inventory) {
    ensure(after.inventory.some(item => equal(set, item)), '原规则已改变，暂停复核');
  }
  for (const [name, old] of Object.entries(before.targets)) {
    const row = after.targets[name];
    const firstPr = before.firstRelease?.target === name && old.noPull && row.candidate &&
      expected.every(r => !r.change);
    ensure(equal(old.classic, row.classic) && (firstPr || (equal(old.candidate, row.candidate) &&
      equal(old.noPull, row.noPull) && equal(old.inbound, row.inbound))) &&
      old.effective.every(rule => row.effective.some(item => equal(item, rule))), '原保护或候选变化 ' + name);
  }
  const additions = after.inventory.filter(set => !before.inventory.some(old => old.id === set.id));
  ensure(unique(additions.map(item => item.name)), '重复新增规则');
  for (const item of additions) {
    const change = expected.find(r => r.change?.name === item.name)?.change;
    ensure(change && item.source_type === 'Repository' && matchesAddition(item, change),
      '出现计划外规则或参数差异');
  }
  ensure(actual.every(r => !r.change), '仍有未生效目标，按最新盘点接续');
}

export function runRulesets(mode, projectBytes, hash, policyBytes, before, fresh, authorization) {
  const source = project(projectBytes, hash, mode);
  if (source.skip) {
    ensure(mode === 'plan', '当前项目不适用此操作');
    return { status: 'not-applicable', reason: source.skip };
  }
  if (mode === 'policy') return source.policy;
  ensure(source.p.governance === 'full' && policyBytes && before && equal(json(policyBytes), source.policy),
    '缺少已有观察或治理范围、采用策略不符');
  before = normalizeObservation(before);
  const identities = { runs: new Map(), parents: new Map(), policyHash: sha(policyBytes) };
  const rows = compare(source, before, identities);
  const { observation, ...baseline } = before;
  const binding = { repository: before.repository, projectHash: hash, policyHash: sha(policyBytes),
    planHash: sha(JSON.stringify({ baseline, rows })) };
  const target = before.firstRelease?.target;
  if (mode === 'plan') {
    const ready = target ? (before.targets[target].noPull ? 'protected-pending-ci' : 'release-ci-observed') : 'reuse';
    return { status: rows.some(r => r.change) ? 'needs-authorization' : ready, binding, rows };
  }
  fresh = normalizeObservation(fresh);
  const actual = compare(source, fresh, identities);
  if (mode === 'verify') {
    compareReadback(before, fresh, rows, actual);
    if (target) {
      const candidate = fresh.targets[target].candidate;
      return { status: candidate ? 'release-ci-verified' : 'protected-pending-ci', target, candidate,
        protectionOnly: rows.map(r => r.target).filter(name => fresh.targets[name].noPull),
        binding, observation: fresh.observation };
    }
    return { status: 'matched-readback', binding, observation: fresh.observation, targets: actual.map(r => r.target) };
  }
  const { observation: current, ...observed } = fresh;
  ensure(mode === 'prepare' && current !== observation && equal(observed, baseline), '需独立重读，漂移后重新核差异与授权');
  const row = rows.find(r => r.target === authorization.target);
  ensure(row?.change && authorization.changeHash === row.changeHash &&
    equal(authorization.binding, binding) && authorization.action === 'create' &&
    text(authorization.authority) && text(authorization.evidence) && text(authorization.recovery),
  '未获准确变更的授权、缺少恢复依据或无需写入');
  return row.change;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [mode, md, hash, policy, before, fresh, auth] = process.argv.slice(2);
    const counts = { policy: 3, plan: 5, prepare: 7, verify: 6 };
    ensure(process.argv.length - 2 === counts[mode] || (mode === 'plan' && process.argv.length === 5),
      'Usage: rulesets.mjs policy|plan|prepare|verify PROJECT SHA256 [POLICY BEFORE [FRESH [AUTH]]]');
    const result = runRulesets(mode, read(md), hash, policy && read(policy), before && json(read(before)),
      fresh && json(read(fresh)), auth && json(read(auth)));
    console.log(JSON.stringify(result, null, 2));
    if (result.status === 'protected-pending-ci') process.exitCode = 2;
  } catch (error) {
    console.error('hold: ' + error.message);
    process.exitCode = 1;
  }
}
