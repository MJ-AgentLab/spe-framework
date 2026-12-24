
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { changeChoice, fields, presets, resolveChoices } from '../supporting-library/skills/bootstrap-project/scripts/choices.js';
import { continuation, generateProject } from '../supporting-library/skills/bootstrap-project/scripts/project.js';

const revision = '0123456789012345678901234567890123456789';

function choose(choices, id, value) {
  return changeChoice(choices, fields.find((field) => field.id === id), value);
}

test('the three starting points produce usable and distinct drafts', () => {
  const [local, minimal, agent] = presets.map((preset) => resolveChoices(preset.choices));
  const localDraft = generateProject(local, revision);
  assert.match(localDraft, /普通克隆/);
  assert.match(localDraft, /GitHub 协作及托管 Runner 在当前方案中不适用/);
  assert.doesNotMatch(localDraft, /Pull Request|必需检查|CI Runner/);
  assert.match(generateProject(minimal, revision), /\*\*Pull Request（PR）\*\*　当前方案不采用/);
  assert.doesNotMatch(generateProject(minimal, revision), /待平台核实/);
  assert.match(generateProject(agent, revision), /计划将 CI 设为合并条件/);
  assert.match(generateProject(agent, revision), /待平台核实.*核实必需检查名称、检查来源及目标分支规则的生效状态/);
  assert.match(generateProject(agent, revision), /裸仓库＋关联工作树/);
});

test('changing the parent choices clears dependent rules, roles and story locations', () => {
  let choices = resolveChoices(presets[2].choices);
  choices = choose(choices, 'intent', 'issue');
  choices = choose(choices, 'mergeRole', 'checkedAgent');
  const withoutCi = choose(choices, 'ci', 'no');
  assert.equal(withoutCi.requiredChecks, undefined);
  assert.equal(withoutCi.runner, undefined);
  assert.equal(withoutCi.mergeRole, 'checkedAgent');
  const withoutPr = choose(choices, 'pullRequests', 'no');
  assert.equal(withoutPr.requiredChecks, undefined);
  assert.equal(withoutPr.mergeRole, undefined);
  assert.equal(withoutPr.runner, 'hosted');
  const withoutCodex = choose(choices, 'codex', 'no');
  assert.equal(withoutCodex.agentTools, undefined);
  assert.equal(withoutCodex.mergeRole, 'pending');
  const local = choose(choices, 'hosting', 'local');
  const draft = generateProject(local, revision);
  assert.equal(local.intent, 'pending');
  assert.doesNotMatch(draft, /Pull Request|必需检查|创建 PR|合并责任|GitHub Issue|CI Runner/);
  assert.equal(choose(local, 'hosting', 'github').pullRequests, 'pending');
});

test('multi-select can retain compatible resources, or defer the decision', () => {
  let choices = resolveChoices(presets[1].choices);
  choices = choose(choices, 'dev', 'remote');
  assert.deepEqual(choices.dev, ['local', 'remote']);
  const both = generateProject(choices, revision);
  choices = choose(choices, 'dev', 'local');
  choices = choose(choices, 'dev', 'local');
  assert.equal(generateProject(choices, revision), both);
  choices = choose(choices, 'dev', 'ai');
  assert.deepEqual(choices.dev, ['ai']);
  choices = choose(choices, 'dev', 'remote');
  assert.deepEqual(choices.dev, ['remote']);
  choices = choose(choices, 'dev', 'remote');
  assert.deepEqual(choices.dev, ['pending']);
});

test('the project definition carries provenance, M/P/C, and distinct evidence states', () => {
  let choices = resolveChoices(presets[2].choices);
  choices = choose(choices, 'mergeRole', 'checkedAgent');
  choices = choose(choices, 'container', 'ai');
  const draft = generateProject(choices, revision);
  assert.ok(draft.includes('/tree/' + revision));
  assert.match(draft, /项目目的与范围（M）/);
  assert.match(draft, /渐进补充（P）/);
  assert.match(draft, /条件适用（C）/);
  assert.match(draft, /外部服务.*待决定/);
  assert.match(draft, /容器.*交给 AI 补充/);
  assert.match(draft, /合并责任.*计划。Codex 经明确委托后执行/);
  assert.match(draft, /授权依据\n\n状态为待核对/);
  assert.match(draft, /已验证事实\n\n目标项目事实待补证/);
  for (const line of continuation.split('\n')) assert.ok(draft.includes('> ' + line));
});

const root = fileURLToPath(new URL('../', import.meta.url));
const scripts = path.join(root, 'supporting-library/skills/bootstrap-project/scripts');
const draft = path.join(scripts, 'draft.mjs');
const check = path.join(scripts, 'check-target.mjs');

test('the migration notice keeps the guide, existing drafts and non-Dot routes reachable', () => {
  const guide = 'supporting-library/examples/dot-project-bootstrap/README.md';
  const read = file => readFileSync(path.join(root, file), 'utf8');
  for (const file of ['README.md', 'docs/INDEX.md']) {
    const links = [...read(file).matchAll(/\]\(([^)]+)\)/g)].map(m => path.resolve(root, path.dirname(file), m[1]));
    assert.ok(links.includes(path.resolve(root, guide)), file);
  }
  const notice = read('site/migration/index.html');
  assert.doesNotMatch(notice, /<(?:form|input|script|iframe)\b/i);
  const links = [...notice.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
  const base = 'https://github.com/MJ-AgentLab/spe-framework/blob/main/';
  for (const target of [guide, 'README.md#用对话开始', 'supporting-library/skills/bootstrap-project/SKILL.md',
    'supporting-library/templates/PROJECT.md', 'EXECUTION_HANDBOOK.md#1-新项目启动project-bootstrap']) {
    assert.ok(links.includes(base + target), target);
    const [file, anchor] = target.split('#');
    const content = read(file);
    if (anchor) {
      const headings = [...content.matchAll(/^#+ (.+)$/gm)].map(m =>
        m[1].toLowerCase().replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').replaceAll(' ', '-'));
      assert.ok(headings.includes(anchor), target);
    }
  }
});

function run(cwd, script, args, failure) {
  const result = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8', timeout: 15000 });
  if (result.error) throw result.error;
  assert.equal(result.status, failure ? 1 : 0, result.stderr || result.stdout);
  if (failure) {
    assert.match(result.stderr, failure);
    assert.equal(result.stdout, '');
  }
  return result.stdout;
}

const ask = (...args) => JSON.parse(run(root, draft, ['questions', ...args]));
const preview = (...args) => run(root, draft, ['draft', ...args]);
const githubFull = ['hosting=github', 'governance=full', 'workspace=bare'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();

test('conversation asks only the first missing axis and never offers a collaboration mode', () => {
  for (const [args, id, options] of [
    [[], 'hosting', ['local', 'github']],
    [['governance=full'], 'hosting', ['local', 'github']],
    [['workspace=bare'], 'hosting', ['local', 'github']],
    [['workspace=clone', 'governance=basic'], 'hosting', ['local', 'github']],
    [['hosting=local'], 'workspace', ['clone', 'bare']],
    [['hosting=github', 'governance=full'], 'workspace', ['clone', 'bare']],
    [['hosting=local', 'workspace=clone'], 'governance', ['basic', 'full']],
    [['workspace=bare', 'hosting=github'], 'governance', ['basic', 'full']],
    [[...githubFull, 'hosting=ai'], 'hosting', ['local', 'github']],
    [[...githubFull, 'workspace=pending'], 'workspace', ['clone', 'bare']],
    [[...githubFull, 'governance=pending'], 'governance', ['basic', 'full']],
  ]) {
    const result = ask(...args);
    assert.deepEqual(result.questions.map(q => q.id), [id]);
    assert.deepEqual(result.questions[0].options.map(([key]) => key), options);
    assert.ok(result.questions[0].recommendation);
    assert.deepEqual(result.fields, []);
    assert.deepEqual(result.answers, Object.fromEntries(args.map(arg => arg.split('='))));
  }
  run(root, draft, ['presets'], /Usage/);
  run(root, draft, ['draft', 'agent'], /FIELD=VALUE/);
  run(root, draft, ['draft', 'hosting=github'], /尚未回答/);
  run(root, draft, ['draft', 'hosting=github', 'governance=full'], /尚未回答.*布局/);
  run(root, draft, ['draft', ...githubFull, 'workspace=ai'], /尚未回答.*布局/);
  run(root, draft, ['questions', 'governance=agent'], /可选值/);
});

test('eight combinations in all six orders retain identical drafts and only ask about differences next', () => {
  for (const hosting of ['local', 'github']) {
    for (const governance of ['basic', 'full']) {
      for (const workspace of ['clone', 'bare']) verifyCombination(hosting, workspace, governance);
    }
  }
});

function verifyCombination(hosting, workspace, governance) {
  const h = 'hosting=' + hosting, w = 'workspace=' + workspace, g = 'governance=' + governance;
  let md;
  for (const args of [[h, w, g], [h, g, w], [w, h, g], [w, g, h], [g, h, w], [g, w, h]]) {
    const result = ask(...args);
    assert.deepEqual(result.questions, []);
    assert.match(result.nextStep, /差异.*项目归属（Q5）/);
    assert.deepEqual(result.answers, { hosting, workspace, governance });
    assert.ok(result.fields.every(f => !(f.id in result.answers) && fields.some(({ id }) => f.id === id)));
    assert.ok(result.fields.every(f => f.options.every(([, label, effect]) => label && effect)));
    const current = preview(...args);
    md ??= current;
    assert.equal(current, md);
  }
  assert.ok(md.includes('/tree/' + head));
  assert.match(md, /AI-native.*人负责决策、授权和最终接受.*AI 负责规划与实施.*未参与实施.*独立验证/);
  assert.match(md, /其他 Agent 或人工.*不授予操作权限/);
  assert.match(md, /Codex\*\*　待决定/);
  assert.match(md, workspace === 'clone' ? /工作区布局.*普通克隆/ : /工作区布局.*裸仓库＋关联工作树/);
  assert.match(md, workspace === 'clone' ? /Git 工作区.*已选择.*普通克隆/ : /Git 工作区.*已选择.*关联工作树/);
  if (workspace === 'bare') assert.doesNotMatch(md, /普通克隆|普通仓库/);
  assert.match(md, /固定引用 SPE.*框架内不留实例文件/);
  assert.match(md, /授权依据\n\n状态为待核对/);
  assert.match(md, /已验证事实\n\n目标项目事实待补证/);
  assert.doesNotMatch(md, /点选|个人 AI-native 工程项目|计划使用 Codex/);
  assert.match(md, governance === 'full' ? /工程治理.*完善配置/ : /工程治理.*基础配置/);
  if (hosting === 'local') {
    assert.match(md, /仓库托管.*仅本地 Git/);
    assert.doesNotMatch(md, /Pull Request|必需检查|GitHub Issue|CI Runner|创建 PR|合并责任|推送责任/);
    assert.match(md, governance === 'full' ? /本地隔离任务.*失败.*修复.*独审证据/ : /本地记录任务、测试与接受结果/);
    if (governance === 'full') {
      assert.match(md, workspace === 'clone' ? /普通仓库和任务分支即可，无需远端/ : /本地基线建立关联工作树，无需远端/);
    }
  } else {
    assert.match(md, /仓库托管.*Git \+ GitHub 托管/);
    if (governance === 'basic') {
      assert.match(md, /Pull Request.*建议（待确认）。不采用/);
      assert.match(md, /CI 自动检查.*建议（待确认）。不采用/);
      assert.doesNotMatch(md, /必需检查|CI Runner|待平台核实/);
    } else {
      assert.match(md, /必需检查.*建议（待确认）/);
      assert.match(md, /待平台核实.*检查来源/);
    }
  }
}

test('explicit Web choices retain the same engineering sections and continuation', () => {
  const cases = presets.map(p => resolveChoices(p.choices));
  const agent = resolveChoices(presets.find(p => p.id === 'agent').choices);
  cases.push(choose(choose(choose(agent, 'ci', 'no'), 'dev', 'remote'), 'external', 'ai'));
  for (const expected of cases) {
    const args = ['hosting=' + expected.hosting, expected.codex === 'yes' ? 'governance=full' : 'governance=basic',
      ...Object.entries(expected).filter(([id]) => id !== 'hosting').map(([id, value]) => id + '=' + value)];
    const { fields: details } = ask(...args);
    assert.deepEqual({ hosting: expected.hosting, workspace: expected.workspace,
      ...Object.fromEntries(details.map(f => [f.id, f.selected])) }, expected);
    assert.ok(details.find(f => f.id === 'dev').multiple);
    const web = generateProject(expected, head);
    assert.ok(preview(...args).endsWith(web.slice(web.indexOf('## 渐进补充（P）'))));
  }
});

test('switching any axis preserves applicable answers without restoring invalidated overrides', () => {
  const changes = [...githubFull, 'intent=issue', 'runner=self', 'codex=yes', 'mergeRole=checkedAgent',
    'ci=yes', 'dev=local,remote', 'plan=pending', 'external=ai'];
  const basic = ask(...changes, 'governance=basic');
  assert.equal(basic.answers.hosting, 'github');
  assert.equal(basic.answers.workspace, 'bare');
  const single = ask(...changes, 'workspace=clone');
  assert.deepEqual(single.answers, { ...ask(...changes).answers, workspace: 'clone' });
  assert.deepEqual(single.cleared, []);
  const deferred = ask(...changes, 'hosting=pending');
  assert.deepEqual(deferred.questions.map(q => q.id), ['hosting']);
  assert.ok(deferred.cleared.includes('runner'));
  assert.equal(deferred.answers.workspace, 'bare');
  assert.equal(deferred.answers.plan, 'pending');
  assert.equal(basic.answers.ci, 'yes');
  assert.equal(basic.answers.runner, 'self');
  assert.equal(basic.answers.intent, 'pending');
  assert.ok(basic.cleared.includes('mergeRole'));
  assert.equal(basic.fields.find(f => f.id === 'pullRequests').selected, 'no');
  const local = [...changes, 'hosting=local', 'codex=no'];
  const result = ask(...local);
  assert.deepEqual(result.answers, { hosting: 'local', workspace: 'bare', governance: 'full', intent: 'pending', codex: 'no',
    dev: ['local', 'remote'], plan: 'pending', external: 'ai' });
  assert.ok(result.cleared.includes('runner'));
  assert.ok(!result.fields.find(f => f.id === 'intent').options.some(([id]) => id === 'issue'));
  assert.doesNotMatch(preview(...local), /Pull Request|必需检查|GitHub Issue|CI Runner|创建 PR|合并责任|Codex 经明确委托/);
  const again = ask(...local, 'governance=basic', 'hosting=github', 'governance=full');
  assert.equal(again.answers.runner, undefined);
  assert.equal(again.fields.find(f => f.id === 'runner').selected, 'hosted');
  assert.equal(again.fields.find(f => f.id === 'runner').status, '建议（待确认）');
  assert.equal(again.answers.intent, 'pending');
  const overrides = [...githubFull, 'pullRequests=yes', 'ci=yes', 'requiredChecks=pending', 'runner=self'];
  const retained = ask(...overrides, 'governance=basic');
  assert.equal(retained.answers.requiredChecks, 'pending');
  assert.equal(retained.answers.runner, 'self');
  const noPr = ask(...overrides, 'pullRequests=no');
  assert.equal(noPr.answers.runner, 'self');
  assert.ok(noPr.cleared.includes('requiredChecks'));
  assert.ok(!noPr.fields.some(f => ['mergeRole', 'requiredChecks', 'prRole'].includes(f.id)));
  run(root, draft, ['draft', ...githubFull, 'pullRequests=no', 'requiredChecks=yes'], /不适用/);
  run(root, draft, ['draft', ...githubFull, 'pushRole=checkedAgent'], /可选值/);
  run(root, draft, ['draft', ...githubFull, 'codex=yes', 'agentTools=no,skills'], /不可组合/);
  run(root, draft, ['draft', 'hosting=github,local'], /不可组合/);
});

test('a fresh invocation preserves business answers and evidence across changes to the same draft', t => {
  const file = path.join(fixture(t), 'PROJECT.md');
  const initial = preview('hosting=local', 'governance=basic', 'workspace=clone', 'external=pending')
    .replace('〈待补项目名称〉', '样例计数器')
    .replace(/建设目标与用户.+/, '建设目标与用户**　为编辑统计稿件行数。')
    .replace('目标项目事实待补证。', '样本可读，其他事实待核实。')
    .replaceAll('\n', '\r\n');
  writeFileSync(file, initial);
  const edits = ['--resume', file, 'governance=full', 'hosting=github', 'ci=no'];
  assert.deepEqual(ask(...edits).questions, []);
  const updated = preview(...edits);
  assert.equal(updated.split('## 工程选择')[0], initial.split('## 工程选择')[0]);
  assert.equal(updated.split('### 授权依据')[1], initial.split('### 授权依据')[1]);
  assert.doesNotMatch(updated, /为谁解决什么问题|必需检查|CI Runner/);
  assert.match(updated, /Git 工作区.*已选择.*普通克隆/);
  assert.equal(readFileSync(file, 'utf8'), initial);
  writeFileSync(file, updated);
  assert.deepEqual(ask('--resume', file).answers, {
    hosting: 'github', governance: 'full', workspace: 'clone', external: 'pending', ci: 'no',
  });
  assert.equal(preview('--resume', file), updated);
  const switched = preview('--resume', file, 'workspace=bare');
  assert.match(switched, /工作区布局.*裸仓库＋关联工作树/);
  assert.match(switched, /CI 自动检查.*当前方案不采用/);
  assert.equal(switched.split('## 工程选择')[0], initial.split('## 工程选择')[0]);
  assert.equal(switched.split('### 授权依据')[1], initial.split('### 授权依据')[1]);
  assert.equal(readFileSync(file, 'utf8'), updated);
  writeFileSync(file, updated.replace('普通克隆', '手工修订'));
  run(root, draft, ['draft', '--resume', file], /已有改写/);
  writeFileSync(file, updated.replace(head, revision));
  run(root, draft, ['draft', '--resume', file], /同一 SPE 提交/);
  writeFileSync(file, updated.replace('/tree/' + head, '/tree/' + revision));
  run(root, draft, ['draft', '--resume', file], /同一 SPE 提交/);
  const oldDraft = updated.replaceAll(head, revision).replace(' workspace=clone', '');
  writeFileSync(file, oldDraft);
  run(root, draft, ['draft', '--resume', file, 'workspace=bare'], /同一 SPE 提交/);
  assert.equal(readFileSync(file, 'utf8'), oldDraft);
});

function fixture(t) {
  const temp = realpathSync.native(tmpdir());
  const target = mkdtempSync(path.join(temp, 'spe-bootstrap-'));
  t.after(() => {
    assert.equal(path.dirname(realpathSync.native(target)), temp);
    rmSync(target, { recursive: true, force: true });
  });
  return target;
}

test('handoff compares actual host, client observation, execution root and confirmed PROJECT bytes', t => {
  const target = fixture(t);
  const host = hostname();
  const nested = path.join(target, 'docs');
  const project = path.join(nested, 'PROJECT.md');
  const baseline = '# 示例 · 项目定义\n仅本地 Git。验收时从两条输入得到两条结果。\n';
  const hash = data => createHash('sha256').update(data).digest('hex');
  const handoff = [host, target, project, hash(baseline)];
  const matching = [...handoff, host, target];

  run(target, check, matching, /ENOENT/);
  run(target, check, [host, target, path.join(target, '.git', 'PROJECT.md'), hash(baseline), '--direct'], /元数据/);
  mkdirSync(nested);
  writeFileSync(project, '  ');
  run(target, check, [host, target, project, hash('  '), host, target], /正本为空/);
  writeFileSync(project, baseline);
  run(target, check, handoff, /Usage/);
  run(target, check, [...handoff, 'another-' + host, target], /主机/);
  run(target, check, ['other-' + host, target, project, hash(baseline), '--direct'], /主机/);
  run(target, check, [...handoff, host, nested], /关联目录/);
  run(target, check, [host, '.', project, hash(baseline), host, '.'], /绝对路径/);
  run(nested, check, matching, /执行根/);
  run(nested, check, [host, nested, path.join(target, 'PROJECT.md'), hash(baseline), '--direct'], /目标根内/);
  const other = path.join(target, 'other');
  mkdirSync(other);
  symlinkSync(nested, path.join(other, 'docs'), process.platform === 'win32' ? 'junction' : 'dir');
  run(other, check, [host, other, path.join(other, 'docs', 'PROJECT.md'), hash(baseline), '--direct'], /含链接/);
  for (const args of [matching, matching, [...handoff, '--direct']]) {
    assert.match(run(target, check, args), /内容匹配/);
  }
  assert.equal(readFileSync(project, 'utf8'), baseline);
  writeFileSync(project, baseline + '范围已变');
  run(target, check, matching, /版本不匹配/);
  assert.equal(readFileSync(project, 'utf8'), baseline + '范围已变');
});
