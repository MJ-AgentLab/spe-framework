
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { accessHints, changeChoice, describeChoices, fields, presets, resolveChoices } from '../supporting-library/skills/bootstrap-project/scripts/choices.js';
import { continuation, generateProject } from '../supporting-library/skills/bootstrap-project/scripts/project.js';
import { runRulesets } from '../supporting-library/skills/bootstrap-project/scripts/rulesets.mjs';

const revision = '0123456789012345678901234567890123456789';

function choose(choices, id, value) {
  return changeChoice(choices, fields.find((field) => field.id === id), value);
}

test('adoption preview names only an explicitly selected workspace layout', () => {
  for (const workspace of ['pending', 'ai', 'clone', 'bare']) {
    const choices = resolveChoices({ hosting: 'local', governance: 'basic', workspace });
    const draft = generateProject(choices, revision);
    const plan = draft.split('\n').find(line => line.startsWith('**能力采用计划（待验证）**'));
    assert.ok(plan);
    assert.equal(plan.includes('普通工作树'), workspace === 'clone', workspace);
    assert.equal(plan.includes('裸仓与关联工作树'), workspace === 'bare', workspace);
    assert.equal(choices.workspace, workspace);
  }
});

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

function checkPublicPushGuidance(md, commit) {
  assert.ok(md.includes('https://github.com/MJ-AgentLab/spe-framework/blob/' + commit +
    '/standards/version-control/README.md#3-同步与共享写入)'));
  assert.match(md, /个人单主线.*独立审查.*独立验收.*团队.*组织.*更强保护.*原策略/);
  assert.match(md, /已公开仓库.*首次公开推送.*明确委托.*去标识独审.*准确候选.*写入前/);
  assert.match(md, /私有仓库.*明确委托.*选择不授予操作权限/);
  assert.doesNotMatch(md, /首次公开推送.*(?:单独确认|逐次确认|须 Owner 确认)/);
  assert.equal(parametersOf(md).mergeRole, undefined);
}

test('PPG AC03 · 个人预设只提示已公开仓库的推送条件，来源未固定时不构造链接', () => {
  const personal = resolveChoices(presets.find(p => p.id === 'agent').choices);
  checkPublicPushGuidance(generateProject(personal, revision), revision);
  const unfixed = generateProject(personal, 'unknown');
  assert.match(unfixed, /首次公开推送.*待固定 SPE 版本/);
  assert.doesNotMatch(unfixed, /\/blob\//);
});

test('the personal preset proposes delegated merging without granting it or changing shared defaults', () => {
  const personal = resolveChoices(presets.find(p => p.id === 'agent').choices);
  assert.equal(personal.mergeRole, 'checkedAgent');
  assert.equal(personal.reviewRole, 'human');
  const md = generateProject(personal, revision);
  assert.match(md, /合并责任.*Codex 经明确委托后执行/);
  assert.match(md, /个人单主线.*明确委托.*独立审查.*独立验收/);
  const roleFor = answers => describeChoices(resolveChoices({ ...personal, ...answers }), answers)
    .find(field => field.id === 'mergeRole')?.selected;
  assert.equal(roleFor({ model: 'github-flow' }), 'checkedAgent');
  assert.equal(roleFor({ model: 'github-flow', ci: 'no' }), 'human');
  assert.equal(roleFor({ model: 'github-flow', requiredChecks: 'no' }), 'human');
  assert.equal(roleFor({ model: 'github-flow', pullRequests: 'no' }), undefined);
  assert.equal(roleFor({ model: 'ai' }), 'human');
  assert.equal(roleFor({}), 'human');
  const shared = [...githubFull, 'codex=yes', 'model=github-flow', 'pullRequests=yes', 'ci=yes', 'requiredChecks=yes'];
  const state = ask(...shared);
  assert.equal(state.answers.mergeRole, undefined);
  assert.equal(state.fields.find(f => f.id === 'mergeRole').selected, 'human');
  assert.doesNotMatch(preview(...shared), /个人单主线|首次公开推送/);
  const delegated = [...shared, 'mergeRole=checkedAgent'];
  checkPublicPushGuidance(preview(...delegated), head);
  for (const edit of ['model=git-flow', 'model=existing', 'model=pending', 'mergeRole=human',
    'ci=no', 'requiredChecks=no', 'pullRequests=no', 'codex=no']) {
    assert.doesNotMatch(preview(...delegated, edit), /个人单主线|首次公开推送/, edit);
  }
});

function compareMergeRole(answers, expected, edits = []) {
  const args = Object.entries(answers).map(([k, v]) => k + '=' + v).concat(edits);
  const cli = ask(...args);
  const actual = edits.length ? cli.answers : answers;
  const preset = presets.find(p => p.id === (actual.governance === 'basic' ? 'minimal' : 'agent'));
  const choices = resolveChoices({ ...preset.choices, ...actual });
  const role = fields => fields.find(f => f.id === 'mergeRole');
  const field = role(describeChoices(choices, actual));
  const other = role(cli.fields);
  assert.equal(cli.answers.mergeRole, actual.mergeRole, args.join(' '));
  assert.equal(field.selected, expected, args.join(' '));
  assert.equal(field.selected, other.selected);
  assert.deepEqual(field.labels, other.labels);
  assert.equal(field.status, other.status);
  if (expected === 'pending') assert.equal(field.status, '待决定');
  if (expected === 'human' && !Object.hasOwn(actual, 'mergeRole')) assert.equal(field.status, '建议（待确认）');
  const shared = generateProject(choices, head, actual);
  const dialogue = preview(...args);
  const line = md => md.split('\n').find(row => row.startsWith('- **合并责任**'));
  assert.equal(line(shared), '- **合并责任**　' + field.status + '。' + field.labels.join('、'));
  assert.equal(line(shared), line(dialogue));
  assert.deepEqual(parametersOf(shared), parametersOf(dialogue));
  assert.equal(parametersOf(shared).mergeRole, undefined);
  assert.doesNotMatch(shared, /个人单主线/);
  return cli;
}

for (const model of ['git-flow', 'existing', 'pending']) {
  for (const codex of ['yes', 'no', 'pending', 'ai', undefined]) {
    test('mixed preset and dialogue agree on the merge role for ' + model + ', Codex ' + (codex ?? 'unset'), () => {
      const input = { hosting: 'github', workspace: 'bare', governance: 'full', model,
        pullRequests: 'yes', ci: 'yes', requiredChecks: 'yes' };
      if (codex) input.codex = codex;
      compareMergeRole(input, 'human');
      for (const mergeRole of ['human', 'pending', 'ai']) compareMergeRole({ ...input, mergeRole }, mergeRole);
      if (codex === 'yes') compareMergeRole({ ...input, mergeRole: 'checkedAgent' }, 'checkedAgent');
    });
  }
}

test('a cleared explicit delegation stays undecided even if Codex is enabled again', () => {
  const input = { hosting: 'github', workspace: 'clone', governance: 'full', model: 'git-flow',
    pullRequests: 'yes', codex: 'yes', mergeRole: 'checkedAgent' };
  for (const codex of ['no', 'pending', 'ai']) {
    const edits = ['codex=' + codex];
    const cleared = compareMergeRole(input, 'pending', edits);
    assert.ok(cleared.cleared.includes('mergeRole'));
    assert.equal(cleared.answers.mergeRole, 'pending');
    const restored = compareMergeRole(input, 'pending', [...edits, 'codex=yes']);
    assert.equal(restored.answers.mergeRole, 'pending');
  }
});

test('a basic project with no preset merge responsibility still has a pending field', () => {
  compareMergeRole({ hosting: 'github', workspace: 'clone', governance: 'basic', model: 'existing',
    pullRequests: 'yes', codex: 'no' }, 'pending');
});

test('resuming an isolated project preserves explicit human control and hand-written limits', t => {
  const target = fixture(t);
  const file = path.join(target, 'PROJECT.md');
  const args = [...githubFull, 'model=github-flow', 'pullRequests=yes', 'ci=yes',
    'requiredChecks=yes', 'codex=yes', 'mergeRole=human'];
  const render = (...edits) => run(target, draft, ['draft', ...edits]);
  const limits = '仅登记项目选择。本任务未授权推送、合并或关单。';
  const before = render(...args).replace('〈待补项目名称〉', '离线计数器') + '\n' + limits + '\n';
  writeFileSync(file, before);
  assert.equal(render('--resume', file), before);
  const proposed = render('--resume', file, 'mergeRole=checkedAgent');
  assert.match(proposed, /个人单主线.*明确委托/);
  assert.equal(proposed.split('### 授权依据')[1], before.split('### 授权依据')[1]);
  assert.deepEqual(parametersOf(proposed), parametersOf(before));
  assert.equal(readFileSync(file, 'utf8'), before);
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

test('RRG AC01 registration is independent and reopening the decision forgets resource types', () => {
  const intent = fields.find(f => f.id === 'remoteRegistry');
  assert.equal(intent.step, 4);
  assert.deepEqual(intent.options.map(([id]) => id), ['no', 'yes', 'pending']);
  const old = resolveChoices({ dev: ['remote'], runtime: ['server'], external: 'yes' });
  assert.equal(old.remoteRegistry, 'pending');
  assert.equal(old.remoteTypes, undefined);
  const enabled = choose(old, 'remoteRegistry', 'yes');
  const server = choose(enabled, 'remoteTypes', 'server');
  assert.match(generateProject(enabled, revision), /资源类型待决定/);
  assert.doesNotMatch(generateProject(enabled, revision), /### 远程资源登记|必要参数/);
  for (const value of ['no', 'pending']) {
    const changed = choose(server, 'remoteRegistry', value);
    assert.equal(changed.remoteTypes, undefined);
    assert.deepEqual(choose(changed, 'remoteRegistry', 'yes'), enabled);
    const md = generateProject(changed, revision);
    assert.doesNotMatch(md, /### 远程资源登记|必要参数|SERVER-A|DB-B/);
    if (value === 'no') assert.doesNotMatch(md, /远程资源登记/);
    else assert.match(md, /远程资源登记.*待决定是否采用/);
  }
  assert.equal(generateProject(server, revision, old), generateProject(old, revision));
  assert.deepEqual(accessHints(server), accessHints(old));
});

test('RRG AC02 maintenance prompts cover conflicts and preserve a single source and unrelated text', () => {
  const guide = readFileSync(path.join(root, 'supporting-library/skills/maintain-docs/SKILL.md'), 'utf8').split('## 远程资源登记')[1];
  assert.match(guide, /唯一正本.*只留相对链接.*不双写/);
  assert.match(guide, /重复别名.*确认前不新增、不覆盖/);
  assert.match(guide, /仅改目标行.*保留其他记录和无关正文/);
  assert.match(guide, /原行改为“停用”.*保留别名/);
  assert.match(guide, /不改授权状态/);
  const server = resolveChoices({ remoteRegistry: 'yes', remoteTypes: ['server'] });
  const both = choose(server, 'remoteTypes', 'database');
  const md = generateProject(both, revision);
  assert.match(md, /新增前.*查重.*勿覆盖/);
  assert.equal(md.replace(/^\| .*DB-B.*\n/m, ''), generateProject(server, revision));
  assert.equal(md.replace(/^\| .*SERVER-A.*\n/m, ''), generateProject(choose(both, 'remoteTypes', 'server'), revision));
  assert.equal(md.replace(/### 远程资源登记[\s\S]*?(?=### 授权依据)/, ''),
    generateProject(choose(both, 'remoteRegistry', 'no'), revision));
});

test('RRG AC03 a single conditional table lists only the chosen parameter names and references SMG', () => {
  const answers = { hosting: 'local', remoteRegistry: 'yes', remoteTypes: ['server', 'database', 'server', 'unknown-example'] };
  const md = generateProject(resolveChoices(answers), revision, answers);
  assert.deepEqual(accessHints(answers), {});
  assert.doesNotMatch(md, /unknown-example/);
  const template = readFileSync(path.join(root, 'supporting-library/templates/PROJECT.md'), 'utf8');
  for (const text of [template, md]) {
    assert.equal(text.split('### 远程资源登记').length, 2);
    assert.equal(text.split('### 授权依据').length, 2);
    const section = text.split('### 远程资源登记')[1].split('### 授权依据')[0];
    assert.ok(section.includes('| 资源别名 | 类型 | 环境 | 用途 | 负责方 | 必要参数清单（仅名称） | 配置正本引用 | 凭据说明引用 | 登记状态 |'));
    const rows = section.split(/\r?\n/).filter(line => line.startsWith('| 〈如 '));
    assert.equal(rows.length, 2);
    assert.match(rows[0], /SERVER-A.*Linux 服务器.*地址或位置引用、端口或服务标识、连接方式说明/);
    assert.doesNotMatch(rows[0], /数据库名称/);
    assert.match(rows[1], /DB-B.*数据库.*数据库名称、连接方式说明/);
    for (const row of rows) assert.ok(row.endsWith('| 待补 | [SMG 授权依据](#授权依据) | 待填写 |'));
    assert.match(section, /待填写、已登记或停用.*不代表已配置、可连接或已获授权/);
  }
});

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

test('PBG · 手填模板和两种草稿预览各有两个首次定位项，不从工程选择推定业务事实', t => {
  const target = fixture(t);
  const template = readFileSync(path.join(root, 'supporting-library/templates/PROJECT.md'), 'utf8');
  const shared = generateProject(resolveChoices(presets[0].choices), head);
  const cli = run(target, draft, ['draft', 'hosting=local', 'workspace=clone', 'governance=basic']);
  assert.deepEqual(readdirSync(target), []);
  for (const [text, manual] of [[template, true], [shared, false], [cli, false]]) {
    const scope = text.split('## 项目目的与范围')[1].split('## 本阶段纳入的需求')[0];
    const fields = scope.split(/\r?\n/).filter(line => line.startsWith('- **'));
    for (const title of ['责任域（治理者视角）', '能力域（消费者视角）']) {
      const label = title + (manual ? '（M）' : '');
      const items = fields.filter(line => line.startsWith('- **' + label + '**'));
      assert.equal(items.length, 1, title);
      assert.match(items[0], manual ? /〈.+〉/ : /待补写/);
    }
    assert.match(scope, /能力域.*限制.*已验证.*计划.*依赖.*待验证/);
    assert.doesNotMatch(text, /对外能力与边界/);
  }
  assert.match(template, /非目标与专项要求.*责任域/);
  assert.match(cli, /## 项目目的与范围（M）/);
  assert.match(continuation, /责任域.*能力域.*已验证.*计划/);
});

test('PDS · 新建时在现有阶段项提示工作归属，不生成空历史栏', () => {
  const template = readFileSync(path.join(root, 'supporting-library/templates/PROJECT.md'), 'utf8');
  const fresh = preview('hosting=local', 'workspace=clone', 'governance=basic');
  for (const text of [template, fresh]) {
    const scope = text.split('## 项目目的与范围')[1].split('## 本阶段纳入的需求')[0];
    const stage = text.split('## 本阶段纳入的需求')[1].split('## 工程条件与责任')[0];
    assert.match(scope, /责任域.*长期/);
    assert.doesNotMatch(scope, /Work ID|工作编号|建设历史/);
    assert.match(stage, /当前建设.*规划.*执行/);
    assert.match(stage, /关联领域.*依据/);
    assert.match(stage, /有工作编号时在此注明/);
    assert.match(text, /建设历史.*可省略/);
    assert.doesNotMatch(text, /^(?:#+ |[-*] \*\*|\| *)建设历史/m);
  }
  assert.match(fresh, /关闭.*缺.*依据.*保留/);
  assert.match(fresh, /能力.*实质变化.*接受.*更新/);
});

test('PDS · 续写保留手写范围、未核实的关闭记录和历史依据', t => {
  const file = path.join(fixture(t), 'PROJECT.md');
  const fresh = preview('hosting=local', 'workspace=clone', 'governance=basic');
  const handwritten = [
    '## 服务对象与边界',
    '编辑可按行计数，空行计入。[验收样本](samples.md) 仅覆盖纯文本。',
    '## 本期安排',
    'EXP 导出已关闭，缺接受记录，仍待核实。PDF 支持尚在规划。',
    '## 过往决定',
    'FIX 仅修正拼写，见[校对记录](notes.md#fix)。',
    '',
  ].join('\r\n');
  const original = fresh.replaceAll('\n', '\r\n')
    .replace(/## 项目目的与范围[\s\S]*?(?=## 工程条件与责任)/, handwritten);
  assert.ok(original.includes(handwritten));
  writeFileSync(file, original);
  const resumed = preview('--resume', file, 'workspace=bare');
  assert.match(resumed, /工作区布局.*裸仓库/);
  assert.equal(resumed.split('## 工程选择')[0], original.split('## 工程选择')[0]);
  assert.doesNotMatch(resumed, /^## (?:项目目的与范围|本阶段纳入的需求|建设历史)/m);
  assert.equal(readFileSync(file, 'utf8'), original);
});

test('RLG AC04 · 只从显式选择登记一个来源，不把建议或旧模型当作正式线', () => {
  const base = { hosting: 'github', governance: 'basic', workspace: 'clone' };
  const enabled = resolveChoices({ ...base, githubRelease: 'yes', versionSource: 'package' });
  assert.equal(generateProject(enabled, revision, base), generateProject(resolveChoices(base), revision, base));
  for (const [value, expected] of [
    ['version', 'VERSION'], ['package', 'package.json 的 version 字段'],
    ['pyproject', 'pyproject.toml 的 project.version 字段'], ['manual', '待手写登记'], ['pending', '待确认'],
  ]) {
    const selected = choose(enabled, 'versionSource', value);
    const md = generateProject(selected, revision);
    assert.equal(md.match(/唯一版本来源/g)?.length, 1);
    assert.ok(md.includes('**唯一版本来源**　' + expected));
    assert.match(md, /正式发布线.*待确认/);
    assert.equal(choose(selected, 'githubRelease', 'pending').versionSource, undefined);
  }
  assert.match(generateProject(choose(enabled, 'model', 'existing'), revision), /正式发布线.*沿用现行策略/);
  assert.match(generateProject(choose(enabled, 'model', 'git-flow'), revision), /正式发布线\*\*　`main`/);
  assert.doesNotMatch(generateProject(enabled, 'unknown'), /\/blob\//);
});

test('RLG AC04 · 实际入口按需启用，沿用已有文件，关闭不生成发布配置', t => {
  const cwd = fixture(t);
  const file = path.join(cwd, 'package.json');
  const original = '{"version":"2.3.0"}\n';
  writeFileSync(file, original);
  const base = ['hosting=github', 'workspace=clone', 'governance=basic', 'model=github-flow',
    'issues=no', 'pullRequests=no', 'ci=no'];
  const initial = ask(...base);
  assert.equal(initial.fields.find(f => f.id === 'githubRelease').selected, 'pending');
  assert.ok(!initial.fields.some(f => f.id === 'versionSource'));
  const enable = [...base, 'githubRelease=yes'];
  assert.equal(ask(...enable).fields.find(f => f.id === 'versionSource').selected, 'pending');
  const args = [...enable, 'versionSource=package'];
  assert.match(ask(...args).accessHints.githubRelease, /Tag.*发布权限/);
  const md = run(cwd, draft, ['draft', ...args]);
  assert.equal(md.match(/^### GitHub Release$/gm)?.length, 1);
  assert.equal(md.match(/package\.json/g)?.length, 1);
  assert.ok(md.includes('https://github.com/MJ-AgentLab/spe-framework/blob/' + head +
    '/standards/collaboration/README.md#5-github-release)'));
  assert.match(md, /目标仓库.*owner\/repo/);
  assert.match(md, /唯一版本来源.*package\.json.*version 字段/);
  assert.match(md, /SemVer.*MAJOR\.MINOR\.PATCH.*v<version>/);
  assert.match(md, /正式发布线.*`main`.*已验收.*完整 SHA/);
  assert.match(md, /触发与责任.*指定维护者.*手动触发/);
  assert.match(md, /发布授权.*\(#授权依据\).*合并授权不含发布/);
  assert.doesNotMatch(md, /\*\*GitHub Release\*\*|待平台核实|CI Runner|2\.3\.0/);
  const before = preview(...base);
  assert.doesNotMatch(before, /GitHub Release|唯一版本来源|githubRelease|versionSource|发布权限/);
  assert.equal(preview(...base, 'githubRelease=no').replace(' githubRelease=no', ''), before);
  assert.equal(readFileSync(file, 'utf8'), original);
  assert.deepEqual(readdirSync(cwd), ['package.json']);
  run(root, draft, ['draft', ...base, 'versionSource=version'], /不适用/);
  run(root, draft, ['draft', ...base, 'hosting=local', 'githubRelease=yes'], /不适用/);
  run(root, draft, ['draft', ...enable, 'versionSource=version,package'], /不可组合/);
  run(root, draft, ['draft', ...enable, 'versionSource=other'], /可选值/);
});

test('RLG AC04 · 同版续写保留 ERA 和手写内容，失效来源不恢复，旧稿或重复登记停止', t => {
  const file = path.join(fixture(t), 'PROJECT.md');
  const prior = ['--resume', file];
  const original = preview(...githubFull, 'assetStorage=local', 'rootAlias=KEEP', 'remoteRegistry=yes', 'remoteTypes=server')
    .replace('〈待补项目名称〉', '手写名称').replace('状态为待核对。', '手写授权记录。').replaceAll('\n', '\r\n');
  writeFileSync(file, original);
  const active = preview(...prior, 'githubRelease=yes', 'versionSource=pyproject');
  assert.match(active, /唯一版本来源.*pyproject\.toml/);
  assert.equal(readFileSync(file, 'utf8'), original);
  writeFileSync(file, active);
  assert.equal(preview(...prior), active);
  const disabled = ask(...prior, 'githubRelease=no');
  assert.ok(disabled.cleared.includes('versionSource'));
  assert.equal(disabled.answers.versionSource, undefined);
  assert.equal(disabled.accessHints.githubRelease, undefined);
  assert.equal(preview(...prior, 'githubRelease=no').replace(' githubRelease=no', ''), original);
  assert.match(preview(...prior, 'githubRelease=no', 'githubRelease=yes'), /唯一版本来源.*待确认/);
  const switched = ask(...prior, 'hosting=local', 'hosting=github');
  assert.ok(switched.cleared.includes('githubRelease') && switched.cleared.includes('versionSource'));
  assert.equal(switched.answers.githubRelease, undefined);
  for (const [text, error] of [
    [active.replace('pyproject.toml', '手写路径'), /已有改写/],
    [original.replaceAll(head, revision), /同一 SPE 提交/],
    [original + '\r\n### GitHub Release\r\n手写登记。', /工程段外已有/],
    [original + '\r\n### GitHub Release 规则\r\n沿用原约定。', /工程段外已有/],
    [original + '\r\n## GitHub Release：项目发布\r\n沿用原约定。', /工程段外已有/],
    [original + '\r\n- **GitHub Release（仅启用时）**　沿用手写登记。', /工程段外已有/],
  ]) {
    writeFileSync(file, text);
    run(root, draft, ['draft', ...prior, 'githubRelease=yes'], error);
    assert.equal(readFileSync(file, 'utf8'), text);
  }
});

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
  cases.push(resolveChoices({ ...cases[0], remoteRegistry: 'no' }));
  const registered = resolveChoices({ ...cases[0], remoteRegistry: 'yes', remoteTypes: ['server', 'database'] });
  cases.push(registered);
  cases.push(choose(cases[0], 'assetStorage', 'local'));
  cases.push(choose(registered, 'assetStorage', 'remote'));
  cases.push(choose(agent, 'assetStorage', 'remote'));
  for (const expected of cases) {
    const args = ['hosting=' + expected.hosting, expected.codex === 'yes' ? 'governance=full' : 'governance=basic',
      ...Object.entries(expected).filter(([id]) => id !== 'hosting').map(([id, value]) => id + '=' + value)];
    const { fields: details, answers, placement } = ask(...args);
    assert.equal(answers.assetStorage, expected.assetStorage);
    assert.deepEqual(placement, { assetStorage: expected.assetStorage ?? 'local', rootAlias: null,
      confirmed: Object.hasOwn(expected, 'assetStorage') });
    assert.deepEqual({ hosting: expected.hosting, workspace: expected.workspace,
      ...Object.fromEntries(details.map(f => [f.id, f.selected])) }, { assetStorage: 'local', ...expected });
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
    .replace(/责任域（治理者视角）\*\*　.+/, '责任域（治理者视角）**　负责按行统计，不改写原稿。')
    .replace(/能力域（消费者视角）\*\*　.+/, '能力域（消费者视角）**　编辑可统计本地文本，空行计入。导出需先确认格式，尚待验证。')
    .replace('状态为待核对。', '仅允许读取样本。')
    .replace('目标项目事实待补证。', '样本可读，其他事实待核实。')
    .replaceAll('\n', '\r\n');
  writeFileSync(file, initial);
  const edits = ['--resume', file, 'governance=full', 'hosting=github', 'ci=no'];
  assert.match(initial, /负责按行统计，不改写原稿。\r\n.*编辑可统计本地文本，空行计入。.*尚待验证/);
  assert.deepEqual(ask(...edits).questions, []);
  const updated = preview(...edits);
  assert.notEqual(updated, initial);
  assert.match(updated, /仅允许读取样本。[\s\S]*样本可读，其他事实待核实。/);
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
  const oldDraft = updated.replaceAll(head, revision).replace(' workspace=clone', '')
    .replace(/^- \*\*责任域.*\r\n- \*\*能力域.*/m, '- **对外能力与边界**　编辑可统计本地文本，空行计入，不改写原稿。')
    .split('## 在新 AI 会话中接续')[0];
  assert.match(oldDraft, /对外能力与边界.*不改写原稿/);
  assert.doesNotMatch(oldDraft, /责任域|能力域/);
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

const rulesCli = path.join(scripts, 'rulesets.mjs');
const bytes = data => Buffer.from(JSON.stringify(data));
const fingerprint = buffer => createHash('sha256').update(buffer).digest('hex');
const oid4 = n => n.toString(16).padStart(40, '0');

test('the published PROJECT and observation example exercise the current CLI', t => {
  const dir = fixture(t);
  const guide = readFileSync(path.join(root, 'supporting-library/examples/git-workspace/rulesets.md'), 'utf8');
  const [md, observation] = [...guide.matchAll(/^```(?:markdown|json)\r?\n([\s\S]*?)^```/gm)].map(m => m[1]);
  const project = path.join(dir, 'PROJECT.md'), policy = path.join(dir, 'policy.json'), before = path.join(dir, 'before.json');
  writeFileSync(project, md);
  writeFileSync(before, observation);
  const inputs = [project, fingerprint(md)];
  writeFileSync(policy, run(dir, rulesCli, ['policy', ...inputs]));
  const plan = JSON.parse(run(dir, rulesCli, ['plan', ...inputs, policy, before]));
  assert.equal(plan.rows[0].changeHash, fingerprint(bytes(plan.rows[0].change)));
  for (const extra of ['\n' + md, '\n**治理参数**　`{}`']) {
    writeFileSync(project, md + extra);
    run(dir, rulesCli, ['policy', project, fingerprint(md + extra)], /唯一/);
  }
});

test('models remain a difference, never a fourth axis or an implicit upgrade', t => {
  const result = ask(...githubFull);
  assert.equal(result.fields.find(f => f.id === 'model').status, '建议（待确认）');
  assert.ok(!result.fields.some(f => ['workflow', 'branches'].includes(f.id)));
  const proposed = preview(...githubFull);
  assert.match(proposed, /默认配套 GitHub Rulesets/);
  assert.doesNotMatch(proposed.match(/\*\*治理参数\*\*.+/)[0], /"model"|"ci"|"pullRequests"/);
  const local = preview('hosting=local', 'workspace=clone', 'governance=full', 'model=git-flow');
  assert.match(local, /Git Flow 采用 main、develop.*hotfix/);
  assert.doesNotMatch(local, /Rulesets|Pull Request|必需检查/);
  assert.match(local, /Workflow.*本地任务编号/);
  const file = path.join(fixture(t), 'PROJECT.md');
  const old = preview(...githubFull, 'branches=stable', 'workflow=tracked', 'taskBranches=direct', 'dev=remote')
    .replace('〈待补项目名称〉', '保留业务题');
  writeFileSync(file, old);
  assert.match(old, /主线＋长期维护分支/);
  assert.match(old, /原 Workflow 记录方式.*任务跟踪项/);
  assert.doesNotMatch(old, /Git Flow 采用|默认配套/);
  assert.equal(preview('--resume', file), old);
  const args = ['--resume', file, 'model=git-flow'];
  const switched = ask(...args);
  assert.ok(switched.cleared.includes('branches') && switched.cleared.includes('taskBranches'));
  assert.deepEqual(switched.answers.dev, ['remote']);
  assert.equal(switched.answers.workflow, 'tracked');
  assert.match(preview(...args), /保留业务题[\s\S]*Git Flow 采用/);
  const single = preview(...args, 'model=github-flow', 'pullRequests=no', 'ci=no');
  assert.match(single, /GitHub Flow 采用 main 单主线/);
  assert.doesNotMatch(single, /hotfix|长期维护分支|合并责任/);
  assert.equal(readFileSync(file, 'utf8'), old);
  run(root, draft, ['draft', ...githubFull, 'model=git-flow', 'taskBranches=direct'], /可选值/);
});

function governanceFixture(model = 'git-flow', { pr = true, ci = true, required = pr && ci } = {}) {
  const dual = model === 'git-flow';
  const options = { hosting: 'github', governance: 'full', model, issues: 'yes',
    pullRequests: pr ? 'yes' : 'no', ci: ci ? 'yes' : 'no' };
  if (pr) options.mergeMethod = 'merge';
  if (pr && ci) options.requiredChecks = required ? 'yes' : 'no';
  const repository = 'github.com/example/ledger';
  const policy = { repository, workspace: 'ledger', targets: {} };
  const before = { repository, observation: 'survey-1', defaultBranch: 'main', mergeMethods: ['merge'],
    entitlement: 'supported', read: 'complete', write: 'allowed', operation: 'settled',
    accessEvidence: 'role and plan', inventoryEvidence: 'all pages', inventory: [], refs: {}, targets: {}, releases: {} };
  const targets = dual ? ['main', 'develop', 'release/2'] : ['main'];
  for (const [i, name] of targets.entries()) {
    const check = { context: 'test-' + name, integration_id: 123 + i, event: 'pull_request', workflow: 'build@1' };
    const spec = { checks: required ? [check] : [] };
    if (!required) spec.reason = 'local review and tests';
    if (pr) spec.approvals = 1;
    policy.targets[name] = spec;
    const tip = before.refs[name] = oid4(10 + i);
    if (name.startsWith('release/')) before.releases[name] = { tip, status: 'applicable', evidence: 'active release' };
    const row = before.targets[name] = { tip, evidence: 'rules by target', classic: null,
      classicEvidence: 'independently confirmed none', effective: [] };
    if (required) {
      row.candidate = { pr: 21 + i, base: tip, head: oid4(50), oid: oid4(50) };
      row.runs = [{ ...check, ...row.candidate, target: name, run: 'run-' + i, conclusion: 'success' }];
    }
  }
  const md = () => Buffer.from('# Ledger\n**治理参数**　`' + JSON.stringify(options) +
    '`\n**仓库策略**　`' + JSON.stringify(policy) + '`\n');
  const branch = bytes(runRulesets('policy', md(), fingerprint(md())));
  const execute = (mode = 'plan', after, auth) => runRulesets(mode, md(), fingerprint(md()), branch, before, after, auth);
  return { options, policy, before, md, branch, execute };
}

function activated(before, rows) {
  const after = structuredClone(before);
  after.observation = 'survey-2';
  for (const { target, change } of rows) {
    if (!change) continue;
    const source = before.repository.slice('github.com/'.length);
    const id = 100 + after.inventory.length;
    after.inventory.push({ ...structuredClone(change), id, source, source_type: 'Repository' });
    after.targets[target].effective.push(...change.rules.map(rule => ({ ...structuredClone(rule),
      ruleset_id: id, ruleset_source: source, ruleset_source_type: 'Repository' })));
  }
  return after;
}

test('confirmed PROJECT generates the matching adopted policy and offline REST payload via CLI', t => {
  const dir = fixture(t);
  function save(name, data) {
    const file = path.join(dir, name);
    writeFileSync(file, data);
    return file;
  }
  for (const model of ['github-flow', 'git-flow']) {
    const { policy, before, branch, options } = governanceFixture(model);
    const args = [...githubFull, 'model=' + model, 'issues=yes', 'pullRequests=yes', 'ci=yes',
      'requiredChecks=yes', 'mergeMethod=merge'];
    const raw = preview(...args);
    const line = raw.split('\n').find(line => line.startsWith('**治理参数**'));
    assert.deepEqual(JSON.parse(line.split('`')[1]), options);
    const file = save('PROJECT.md', raw);
    run(dir, rulesCli, ['policy', file, fingerprint(raw)], /草稿/);
    const accepted = '# Ledger\n' + line + '\n**仓库策略**　`' + JSON.stringify(policy) + '`\n';
    const input = [save('PROJECT.md', accepted), fingerprint(accepted)];
    const output = run(dir, rulesCli, ['policy', ...input]);
    assert.deepEqual(JSON.parse(output), JSON.parse(branch));
    const files = [...input, save('branch.json', output), save('before.json', bytes(before))];
    const plan = JSON.parse(run(dir, rulesCli, ['plan', ...files]));
    assert.equal(plan.status, 'needs-authorization');
    assert.deepEqual(plan.rows.map(row => row.target), Object.keys(policy.targets));
    const fresh = save('fresh.json', bytes({ ...before, observation: 'survey-2' }));
    for (const row of plan.rows) {
      const auth = save('auth.json', bytes({ target: row.target, action: 'create', binding: plan.binding, changeHash: row.changeHash,
        authority: 'owner', recovery: 'saved baseline', evidence: 'approved exact delta' }));
      const body = JSON.parse(run(dir, rulesCli, ['prepare', ...files, fresh, auth]));
      assert.deepEqual(body.conditions.ref_name.include, ['refs/heads/' + row.target]);
      assert.equal(body.enforcement, 'active');
      assert.deepEqual(body.bypass_actors, []);
      const check = policy.targets[row.target].checks[0];
      assert.deepEqual(body.rules.at(-1).parameters.required_status_checks,
        [{ context: check.context, integration_id: check.integration_id }]);
    }
    const after = save('after.json', bytes(activated(before, plan.rows)));
    assert.equal(JSON.parse(run(dir, rulesCli, ['verify', ...files, after])).status, 'matched-readback');
    assert.equal(readFileSync(file, 'utf8'), accepted);
    run(dir, rulesCli, ['policy', file, 'b'.repeat(64)], /摘要/);
  }
});

test('local, basic and unupgraded policies do not enter platform setup', () => {
  for (const settings of [{ hosting: 'local' }, { governance: 'basic' }, { model: 'existing' }]) {
    const f = governanceFixture();
    Object.assign(f.options, settings);
    assert.equal(f.execute().status, 'not-applicable');
    assert.throws(() => f.execute('prepare', {}, {}));
  }
  for (const [pr, ci] of [[false, true], [true, false], [false, false], [true, true]]) {
    const f = governanceFixture('github-flow', { pr, ci, required: false });
    const rules = f.execute().rows[0].change.rules.map(r => r.type);
    assert.deepEqual(rules, ['deletion', 'non_fast_forward', ...(pr ? ['pull_request'] : [])]);
    delete f.policy.targets.main.reason;
    assert.throws(() => f.execute());
  }
});

test('ruleset generation fails closed on identity, applicability, release and check discrepancies', () => {
  for (const mutate of [
    f => { f.before.repository += '2' }, f => { f.before.entitlement = 'unsupported' },
    f => { f.before.mergeMethods = ['squash'] },
    f => { f.before.operation = 'unknown' }, f => { f.before.read = 'incomplete' },
    f => { f.before.write = 'denied' }, f => { f.options.model = 'pending' },
    f => { f.options.model = 'github-flow' }, f => { f.options.ci = 'no' },
    f => { f.options.requiredChecks = 'pending' }, f => { f.options.pullRequests = 'no' },
    f => { delete f.before.targets.main.classic }, f => { f.before.refs.develop = oid4(92) },
    f => { f.before.refs['release/3'] = oid4(60) }, f => { f.before.releases['release/2'].status = 'inactive' },
    f => { delete f.policy.targets['release/2'] }, f => { f.policy.targets.main.checks = [] },
    f => { f.before.targets.develop.runs = [] }, f => { f.before.targets.main.runs.push(f.before.targets.main.runs[0]) },
    f => { f.before.targets.develop.runs[0].run = f.before.targets.main.runs[0].run },
    f => { f.before.targets.develop.candidate.oid = oid4(60) },
  ]) {
    const f = governanceFixture();
    mutate(f);
    assert.throws(() => f.execute(), String(mutate));
  }
  for (const [key, bad] of Object.entries({ target: 'main', conclusion: 'skipped', event: 'push', oid: oid4(92),
    workflow: 'wrong', integration_id: 123, context: 'wrong', run: '', base: oid4(90), head: oid4(3), pr: 77 })) {
    const f = governanceFixture();
    f.before.targets.develop.runs[0][key] = bad;
    assert.throws(() => f.execute(), key);
  }
  const f = governanceFixture();
  const row = f.before.targets.main;
  f.policy.targets.main.checks.push({ ...f.policy.targets.main.checks[0], context: 'lint' });
  row.runs.push({ ...row.runs[0], context: 'lint' });
  assert.equal(f.execute().rows[0].change.rules.at(-1).parameters.required_status_checks.length, 2);
});

test('preparation binds one approved change to the same project, policy and a fresh observation', () => {
  const { execute, before } = governanceFixture();
  const plan = execute();
  const auth = { action: 'create', authority: 'owner', evidence: 'exact diff', recovery: 'original',
    target: 'main', binding: plan.binding, changeHash: plan.rows[0].changeHash };
  const fresh = structuredClone(before);
  fresh.observation = 'survey-2';
  const prepare = (a, b = fresh) => execute('prepare', b, a);
  assert.deepEqual(prepare(auth), plan.rows[0].change);
  assert.throws(() => prepare(auth, before));
  for (const key of Object.keys(auth)) assert.throws(() => prepare({ ...auth, [key]: undefined }));
  for (const key of Object.keys(auth.binding)) {
    assert.throws(() => prepare({ ...auth, binding: { ...plan.binding, [key]: 'wrong' } }));
  }
  assert.throws(() => prepare({ ...auth, target: 'release/unknown' }));
  assert.throws(() => prepare({ ...auth, target: 'develop' }));
  fresh.targets.main.runs[0].run = 'rerun';
  assert.throws(() => prepare(auth));
  const after = activated(before, plan.rows);
  after.write = 'denied';
  assert.equal(execute('verify', after).status, 'matched-readback');
  Object.assign(before, after);
  assert.equal(execute().status, 'reuse');
  assert.throws(() => prepare(auth, { ...after, observation: 'third' }));
});

test('effective rules must agree with inventory, original protections and approved checks', () => {
  const f = governanceFixture();
  const after = activated(f.before, f.execute().rows);
  const reordered = structuredClone(after);
  reordered.inventory[0].rules.reverse();
  reordered.inventory[0].rules[0].parameters.do_not_enforce_on_create = false;
  reordered.targets.main.effective.at(-1).parameters.do_not_enforce_on_create = false;
  assert.equal(f.execute('verify', reordered).status, 'matched-readback');
  reordered.inventory[0].rules[0].parameters.do_not_enforce_on_create = true;
  reordered.targets.main.effective.at(-1).parameters.do_not_enforce_on_create = true;
  assert.throws(() => f.execute('verify', reordered));
  for (const mutate of [
    a => { a.inventory[0].enforcement = 'evaluate' }, a => { a.targets.main.effective = [] },
    a => { a.inventory[0].conditions.ref_name.include = ['refs/heads/other'] },
    a => { a.inventory[0].bypass_actors.push({ actor_type: 'Integration' }) },
    a => { a.targets.main.effective[0].ruleset_source = 'other/repo' },
    a => { a.targets.main.effective.at(-1).parameters.required_status_checks[0].integration_id++ },
    a => { a.inventory[0].rules.at(-1).parameters.strict_required_status_checks_policy = false },
    a => { a.targets.main.runs[0].conclusion = 'failure' }, a => { a.inventory = [] },
  ]) {
    const bad = structuredClone(after);
    mutate(bad);
    assert.throws(() => f.execute('verify', bad), String(mutate));
  }
  Object.assign(f.before, activated(f.before, f.execute().rows.slice(0, 1)));
  assert.equal(f.execute().rows[0].change, null);
  const next = activated(f.before, f.execute().rows);
  next.observation = 'survey-3';
  assert.equal(f.execute('verify', next).status, 'matched-readback');
  next.inventory[0].name = 'silently changed';
  assert.throws(() => f.execute('verify', next), /原规则/);
});

test('matching classic protection is reused and divergent merge rules require review', () => {
  const f = governanceFixture('github-flow');
  const row = f.before.targets.main;
  const classic = row.classic = { enforce_admins: { enabled: true }, allow_force_pushes: { enabled: false },
    allow_deletions: { enabled: false }, required_conversation_resolution: { enabled: true },
    required_pull_request_reviews: { required_approving_review_count: 2 },
    required_status_checks: { strict: true, contexts: ['test-main'], checks: [{ context: 'test-main', app_id: 123 }] } };
  assert.equal(f.execute().status, 'reuse');
  classic.allow_deletions.enabled = true;
  assert.deepEqual(f.execute().rows[0].change.rules, [{ type: 'deletion' }]);
  classic.required_linear_history = { enabled: true };
  assert.throws(() => f.execute(), /兼容性/);
  classic.required_linear_history.enabled = false;
  classic.required_status_checks.checks[0].app_id = 999;
  assert.throws(() => f.execute(), /来源/);
});

test('only uncovered checks are added, with no change to the project merge options', () => {
  const f = governanceFixture('github-flow');
  f.before.mergeMethods = ['merge', 'squash'];
  const initial = f.execute();
  assert.deepEqual(initial.rows[0].change.rules.find(r => r.type === 'pull_request').parameters.allowed_merge_methods,
    f.before.mergeMethods);
  const seen = activated(f.before, initial.rows);
  seen.inventory[0].name = 'Existing controls';
  Object.assign(f.before, seen);
  const checks = f.policy.targets.main.checks;
  const runs = f.before.targets.main.runs;
  checks.push({ ...checks[0], context: 'lint' });
  runs.push({ ...runs[0], context: 'lint' });
  const rules = f.execute().rows[0].change.rules;
  assert.equal(rules.length, 1);
  assert.deepEqual(rules[0].parameters.required_status_checks, [{ context: 'lint', integration_id: 123 }]);
});

function approvalFor(plan, target = 'main') {
  return { action: 'create', authority: 'owner', evidence: 'approved', recovery: 'snapshot', target,
    binding: plan.binding, changeHash: plan.rows.find(row => row.target === target).changeHash };
}

function prReadback(approvals) {
  const f = governanceFixture('github-flow');
  f.policy.targets.main.approvals = approvals;
  f.before.mergeMethods = ['merge', 'rebase', 'squash'];
  // Keep the trusted check in its own pre-existing ruleset.
  const initial = f.execute().rows;
  initial[0].change.name = 'Existing checks';
  initial[0].change.rules = initial[0].change.rules.filter(rule => rule.type === 'required_status_checks');
  Object.assign(f.before, activated(f.before, initial), { observation: 'before' });
  const plan = f.execute();
  function readback(extra) {
    const after = activated(f.before, plan.rows);
    for (const rules of [after.inventory[1].rules, after.targets.main.effective]) {
      Object.assign(rules.find(r => r.type === 'pull_request').parameters, extra);
    }
    return after;
  }
  return { ...f, plan, readback };
}

test('PR readback accepts only inert additions with independent strict checks', () => {
  const { before, plan, execute, readback } = prReadback(0);
  const change = plan.rows[0].change;
  assert.deepEqual(change.rules.map(r => r.type), ['deletion', 'non_fast_forward', 'pull_request']);
  const params = change.rules.at(-1).parameters;
  assert.deepEqual(params.allowed_merge_methods, ['merge', 'rebase', 'squash']);
  assert.equal(params.required_approving_review_count, 0);
  const defaults = {
    required_reviewers: [],
    dismissal_restriction: { enabled: false, allowed_actors: [] },
    require_extra_approval_for_unattributed_changes: true,
  };
  for (const key of Object.keys(defaults)) assert.equal(Object.hasOwn(params, key), false);
  const auth = approvalFor(plan), fresh = { ...before, observation: 'independent' };
  assert.deepEqual(execute('prepare', fresh, auth), change);
  assert.throws(() => execute('prepare', fresh, { ...auth, changeHash: 'drift' }));
  for (const extra of [defaults, ...Object.entries(defaults).map(([k, v]) => ({ [k]: v })),
    { require_extra_approval_for_unattributed_changes: false }]) {
    const after = readback(extra);
    const saved = structuredClone(after);
    const report = execute('verify', after);
    assert.equal(report.status, 'matched-readback');
    assert.deepEqual(report.binding, plan.binding);
    assert.deepEqual(after, saved);
    assert.deepEqual(after.inventory[0], before.inventory[0]);
  }
  const changed = readback(defaults);
  changed.inventory[0].name = 'changed';
  assert.throws(() => execute('verify', changed), /原规则/);
});

test('PR readback rejects active, incomplete, mistyped or unrequested parameter drift', () => {
  const { execute, readback } = prReadback(0);
  const extra = { require_extra_approval_for_unattributed_changes: true };
  for (const restriction of [
    { enabled: true, allowed_actors: [] }, { enabled: false, allowed_actors: [{ actor_id: 1 }] },
    { enabled: false }, { allowed_actors: [] }, { enabled: 0, allowed_actors: [] },
    { enabled: false, allowed_actors: {} }, { enabled: false, allowed_actors: [], unknown: false }, null,
  ]) assert.throws(() => execute('verify', readback({ dismissal_restriction: restriction })));
  for (const drift of [
    { required_reviewers: [{}] }, { required_reviewers: null }, { unknown: false },
    { require_extra_approval_for_unattributed_changes: 'true' },
    { require_extra_approval_for_unattributed_changes: 0 },
    { required_approving_review_count: '0' }, { required_approving_review_count: 1 },
    { require_code_owner_review: true }, { allowed_merge_methods: ['merge'] },
  ]) assert.throws(() => execute('verify', readback({ ...extra, ...drift })));
  const missing = readback(extra);
  for (const rules of [missing.inventory[1].rules, missing.targets.main.effective]) {
    delete rules.find(r => r.type === 'pull_request').parameters.required_approving_review_count;
  }
  assert.throws(() => execute('verify', missing));
  const one = prReadback(1);
  assert.throws(() => one.execute('verify', one.readback(extra)), /计划外/);
  assert.equal(one.execute('verify', one.readback({ require_extra_approval_for_unattributed_changes: false })).status,
    'matched-readback');
});

test('cross-readback run identity survives a rerun but not reassignment to another target', () => {
  const { before, execute } = governanceFixture();
  const after = activated(before, execute().rows);
  const main = after.targets.main.runs[0], dev = after.targets.develop.runs[0];
  main.run = 'new-independent-run';
  assert.equal(execute('verify', after).status, 'matched-readback');
  main.run = dev.run;
  dev.run = before.targets.main.runs[0].run;
  assert.throws(() => execute('verify', after));
});

test('cross-readback merge identities preserve ordered parents for each exact OID', () => {
  const f = governanceFixture();
  function setMerge(row, id) {
    const c = row.candidate;
    c.oid = row.runs[0].oid = oid4(id);
    c.parents = [c.base, c.head];
  }
  const { main, develop } = f.before.targets;
  assert.equal(main.candidate.head, develop.candidate.head);
  setMerge(main, 77);
  setMerge(develop, 78);
  const plan = f.execute();
  const fresh = { ...structuredClone(f.before), observation: 'independent' };
  const auth = approvalFor(plan);
  assert.equal(f.execute('prepare', fresh, auth).name, 'Protect main');
  const after = activated(f.before, plan.rows);
  assert.equal(f.execute('verify', after).status, 'matched-readback');
  setMerge(fresh.targets.develop, 77);
  assert.throws(() => f.execute('prepare', fresh, auth), /父项冲突/);
  setMerge(after.targets.develop, 77);
  assert.throws(() => f.execute('verify', after));
  setMerge(develop, 77);
  assert.throws(() => f.execute(), /父项冲突/);
  assert.throws(() => f.execute('prepare', fresh, auth), /父项冲突/);
  assert.throws(() => f.execute('verify', after), /父项冲突/);
});

const governanceLine = md => md.split('\n').find(line => line.startsWith('**治理参数**'));
const parametersOf = md => JSON.parse(governanceLine(md).split('`')[1]);

test('legacy undecided choices cannot become an existing-policy exemption', t => {
  const file = path.join(fixture(t), 'PROJECT.md');
  for (const [branches, model, status] of [['pending', null, 'pending'], ['ai', null, 'ai'],
    ['stable', 'pending', 'pending'], ['main', 'ai', 'ai'], ['stable', null, 'existing'], ['main', null, 'existing']]) {
    const input = { hosting: 'github', governance: 'full', workspace: 'bare', branches };
    if (model) input.model = model;
    const args = Object.entries(input).map(([k, v]) => k + '=' + v);
    const cli = preview(...args);
    writeFileSync(file, cli);
    assert.equal(preview('--resume', file), cli);
    const shared = resolveChoices(input);
    for (const md of [cli, generateProject(shared, head), generateProject(shared, head, input)]) {
      assert.equal(parametersOf(md).model, status);
      const record = Buffer.from(governanceLine(md));
      const plan = () => runRulesets('plan', record, fingerprint(record));
      if (status === 'existing') assert.equal(plan().reason, 'existing');
      else {
        assert.doesNotMatch(md, /旧项目先核对原保护|沿用原策略及解释/);
        assert.throws(plan, /模型未确认/);
      }
    }
  }
});

test('only active PROJECT body lines can establish governance or authorize preparation', () => {
  const { md, branch, before } = governanceFixture();
  const fresh = { ...before, observation: 'second' };
  const valid = md().toString();
  for (const [open, close] of [['```markdown', '```'], ['  ~~~~txt', '  ~~~~'], ['<!--', '-->'],
    ['````md\n```', '````'], ['<!--\n```', '-->'], ['<pre>', '</pre>']]) {
    const example = open + '\n' + valid + '\n' + close + '\n';
    const isolated = Buffer.from(example);
    assert.throws(() => runRulesets('plan', isolated, fingerprint(isolated), branch, before));
    const body = Buffer.from(valid + '\n' + example);
    const plan = runRulesets('plan', body, fingerprint(body), branch, before);
    const auth = approvalFor(plan);
    assert.equal(runRulesets('prepare', body, fingerprint(body), branch, before, fresh, auth).name, 'Protect main');
    for (const data of [example, governanceLine(valid) + '\n' + example, valid + '\n' + valid, valid + '\n' + open]) {
      const input = Buffer.from(data);
      const run = mode => runRulesets(mode, input, fingerprint(input), branch, before, fresh, auth);
      assert.throws(() => run('plan'));
      assert.throws(() => run('prepare'));
    }
  }
});

test('PROJECT list fences isolate examples without hiding a real governance decision', () => {
  const { md, branch, before, execute } = governanceFixture('github-flow');
  const plan = execute(), fresh = { ...before, observation: 'new' }, after = activated(before, plan.rows);
  const github = md().toString().trim().split('\n').slice(1);
  const local = '**治理参数**　`{"hosting":"local","governance":"full","model":"git-flow"}`';
  function check(lines, expected) {
    const input = Buffer.from(['# Ledger', '', ...lines, ''].join('\n'));
    const hash = fingerprint(input);
    const auth = approvalFor(plan);
    auth.binding = { ...auth.binding, projectHash: hash };
    const run = mode => runRulesets(mode, input, hash, branch, before, mode === 'verify' ? after : fresh, auth);
    if (expected === 'github') {
      assert.deepEqual(run('policy'), JSON.parse(branch));
      assert.equal(run('plan').status, 'needs-authorization');
      assert.equal(run('prepare').name, 'Protect main');
      assert.equal(run('verify').status, 'matched-readback');
      return;
    }
    if (expected === 'local') {
      const skip = { status: 'not-applicable', reason: 'local' };
      assert.deepEqual(runRulesets('plan', input, hash), skip);
      assert.deepEqual(run('plan'), skip);
    } else assert.throws(() => run('plan'), expected);
    for (const mode of ['policy', 'prepare', 'verify']) assert.throws(() => run(mode), /PROJECT|不适用/);
  }
  check(github, 'github');
  for (const [prefix, next, mark] of [['- ', '- ', '```'], ['+ ', '* ', '~~~'],
    ['1. ', '2. ', '````'], ['9) ', '10) ', '~~~']]) {
    const indent = ' '.repeat(prefix.length), pad = ' '.repeat(next.length);
    const sample = [prefix + mark + 'markdown', ...github.map(line => indent + line), indent + mark];
    const shell = [next + '```sh', pad + 'echo sample', pad + '```'];
    check([...sample, '', ...shell], /唯一的 PROJECT 字段/);
    check([...sample, '', local, '', ...shell], 'local');
    check([...sample, ...shell, '', local], 'local');
    check([...sample, ...shell, '', ...github], 'github');
  }
  check(['- Example', '  ```md', ...github.map(line => '  ' + line), '     ```', '', local], 'local');
  check(['- Example', '  ```md', local, '  ```', ...github], /围栏/);
  check(['- - ```md', ...github, '    ```', local], /围栏/);
  check(['- ```md', local, '  ```', ...github], /围栏/);
});

test('rule filters validate every include and exclude regardless of the first match', () => {
  const f = governanceFixture('github-flow');
  Object.assign(f.before, activated(f.before, f.execute().rows));
  const filter = f.before.inventory[0].conditions.ref_name;
  filter.include.push('refs/heads/another');
  assert.equal(f.execute().status, 'reuse');
  filter.include.reverse();
  assert.equal(f.execute().status, 'reuse');
  for (const [include, exclude] of [
    [['refs/heads/main', 'refs/heads/patch/**'], []],
    [['refs/heads/patch/**', 'refs/heads/main'], []],
    [['refs/heads/main'], ['refs/heads/main', 'refs/heads/patch/**']],
    [['refs/heads/unrelated'], ['refs/heads/patch/**']],
  ]) {
    Object.assign(filter, { include, exclude });
    assert.throws(() => f.execute(), /复杂匹配/);
  }
});

function layeredPolicy() {
  const f = governanceFixture('github-flow');
  const row = f.before.targets.main;
  f.before.mergeMethods.push('squash');
  const checks = f.policy.targets.main.checks;
  checks.push({ ...checks[0], context: 'lint' });
  row.runs.push({ ...row.runs[0], context: 'lint' });
  const existing = activated(f.before, f.execute().rows);
  existing.inventory[0].name = 'existing project policy';
  Object.assign(f.before, existing);
  return f;
}

test('equivalent check and method sets compare across inventory, effective rules and both reads', () => {
  const f = layeredPolicy();
  const effective = f.before.targets.main.effective;
  effective[3].parameters.required_status_checks.reverse();
  effective[2].parameters.allowed_merge_methods.reverse();
  assert.equal(f.execute().status, 'reuse');
  const after = structuredClone(f.before);
  after.observation = 'new';
  after.inventory[0].rules[3].parameters.required_status_checks.reverse();
  after.inventory[0].rules[2].parameters.allowed_merge_methods.reverse();
  after.mergeMethods.reverse();
  after.targets.main.effective.reverse();
  assert.equal(f.execute('verify', after).status, 'matched-readback');
  for (const mutate of [
    rules => rules[3].parameters.required_status_checks.pop(),
    rules => { rules[3].parameters.required_status_checks[1].integration_id++ },
    rules => rules[2].parameters.allowed_merge_methods.pop(),
    rules => { rules[3].parameters.strict_required_status_checks_policy = false },
  ]) {
    const bad = structuredClone(after);
    mutate(bad.inventory[0].rules);
    assert.throws(() => f.execute('verify', bad));
  }
});

test('equivalent fresh sets preserve a bound change while real drift and duplicate entries block', () => {
  const f = layeredPolicy();
  const rules = f.before.inventory[0].rules;
  const active = f.before.targets.main.effective;
  rules.shift();
  active.shift();
  const plan = f.execute(), auth = approvalFor(plan);
  const fresh = structuredClone(f.before);
  fresh.observation = 'new';
  fresh.inventory[0].rules[2].parameters.required_status_checks.reverse();
  fresh.targets.main.effective[1].parameters.allowed_merge_methods.reverse();
  fresh.mergeMethods.reverse();
  fresh.targets.main.runs.reverse();
  assert.deepEqual(f.execute('prepare', fresh, auth), plan.rows[0].change);
  for (const rows of [fresh.inventory[0].rules, fresh.targets.main.effective]) {
    rows[1].parameters.required_approving_review_count++;
  }
  assert.throws(() => f.execute('prepare', fresh, auth));
  for (const [index, key] of [[1, 'allowed_merge_methods'], [2, 'required_status_checks']]) {
    for (const rows of [rules, active]) rows[index].parameters[key].push(rows[index].parameters[key][0]);
    assert.throws(() => f.execute());
    for (const rows of [rules, active]) rows[index].parameters[key].pop();
  }
});

test('shared explicit governance matches the dialogue and excludes suggested defaults', () => {
  const { options, policy, branch, before } = governanceFixture('github-flow');
  const input = { workspace: 'bare', ...options };
  const shared = resolveChoices(input);
  const cli = preview(...Object.entries(input).map(([k, v]) => k + '=' + v));
  const section = md => md.slice(md.indexOf('**默认协作**'), md.indexOf('## 渐进补充'));
  for (const md of [generateProject(shared, head), generateProject(shared, head, input), cli]) {
    assert.equal(section(md), section(cli));
    const body = Buffer.from(governanceLine(md) + '\n**仓库策略**　`' + JSON.stringify(policy) + '`');
    assert.equal(runRulesets('plan', body, fingerprint(body), branch, before).status, 'needs-authorization');
  }
  const axes = { hosting: 'github', workspace: 'bare', governance: 'full' };
  const suggestions = resolveChoices({ ...presets[2].choices, ...axes });
  const suggested = generateProject(suggestions, head, axes);
  assert.deepEqual(parametersOf(suggested), parametersOf(preview(...githubFull)));
  assert.match(suggested, /分支模型.*建议（待确认）/);
  assert.match(suggested, /CI 自动检查.*建议（待确认）/);
});

function firstReleaseFixture() {
  const f = governanceFixture();
  const target = 'release/2';
  const { before, policy } = f;
  const identity = { target, tip: before.refs[target], issue: 71, scope: 'reports' };
  const check = policy.targets[target].checks[0];
  check.revision = identity.tip;
  const first = f.execute();
  Object.assign(before, activated(before, first.rows.slice(0, 2)), { observation: 'before' });
  policy.firstRelease = { ...identity, decision: 'new release, protect before first PR' };
  Object.assign(before.releases[target], { issue: 71, scope: 'reports' });
  before.firstRelease = { ...identity, historyEvidence: 'new branch audit',
    workflows: [{ ...check, target, base: identity.tip, evidence: 'pull_request filter includes this branch' }] };
  for (const [name, row] of Object.entries(before.targets)) {
    delete row.candidate;
    delete row.runs;
    row.noPull = { target: name, tip: row.tip, pulls: [], searchEvidence: 'complete PR search' };
  }
  return { ...f, target };
}

test('Model B first release protection is pending until a checked inbound PR exists', () => {
  const { execute, before, target } = firstReleaseFixture();
  const plan = execute();
  assert.equal(plan.status, 'needs-authorization');
  assert.deepEqual(plan.rows.map(r => r.change?.name), [undefined, undefined, 'Protect release/2']);
  const fresh = { ...before, observation: 'fresh' };
  const auth = approvalFor(plan, target);
  const request = execute('prepare', fresh, auth);
  assert.deepEqual(request.rules.at(-1).parameters, { strict_required_status_checks_policy: true,
    required_status_checks: [{ context: 'test-release/2', integration_id: 125 }] });
  const after = activated(before, plan.rows);
  assert.equal(execute('verify', after).status, 'protected-pending-ci');
  Object.assign(before, after);
  assert.equal(execute().status, 'protected-pending-ci');
  assert.throws(() => execute('prepare', { ...before, observation: 'again' }, auth));
});

// The platform observations here are simulated. Do not invent candidates for idle branches.
function observedFirstPr(f, protectedSnapshot) {
  const { target, branch, policy } = f;
  const after = structuredClone(protectedSnapshot);
  after.observation = 'first pull';
  const row = after.targets[target], base = row.tip, head = oid4(50), oid = oid4(51);
  delete row.noPull;
  row.candidate = { pr: 23, base, head, oid, parents: [base, head] };
  const check = policy.targets[target].checks[0];
  row.runs = [{ ...check, target, pr: 23, base, head, oid, run: 'first-run', conclusion: 'success' }];
  const origin = JSON.parse(branch).origin, policyHash = fingerprint(branch);
  const stabilization = { branch: target, issue: 71, scope: 'reports', tip: base, status: 'active', evidence: 'release 71' };
  const task = { origin, issue: 42, scope: 'timeout', branch: 'fix/42-timeout', head, model: 'git-flow',
    baselineRef: 'refs/heads/' + target, baselineOid: base, baselineEvidence: 'tip', stabilization };
  const candidate = { ...task, route: 'stabilization', action: 'task', policyHash, prTarget: target,
    baseline: target, target, targets: [target], targetOid: base };
  const repository = policy.repository, repo = { html_url: 'https://' + repository };
  const gate = { repository, target, version: '1', evidence: 'active', protection: 'active', route: 'direct',
    minApprovals: 1, requireResolvedThreads: true, checks: [{ name: check.context, source: 'app:125' }] };
  const record = { repository, policyHash, branch: task.branch, issue: 42, issueTitle: 'fix: timeout', issueState: 'open',
    head, baselineOid: base, scope: task.scope, stabilization: { ...stabilization, fixIssue: 42, fixScope: task.scope },
    targets: { [target]: { gate, tip: base } }, refs: { ['refs/heads/' + target]: base, ['refs/heads/' + task.branch]: head },
    searchEvidence: 'complete', pulls: [{ number: 23, state: 'open', merged_at: null, issue: 42, scope: task.scope,
      title: 'fix: timeout (#42)', link: 'reference', body: 'Refs #42', closingIssues: [],
      head: { ref: task.branch, sha: head, repo }, base: { ref: target, sha: base, repo } }] };
  row.inbound = { task, candidate, record };
  after.refs[task.branch] = head;
  return after;
}

test('Model B first release never substitutes absent, failed or drifting evidence for a run', () => {
  const f = firstReleaseFixture(), { before, execute, target } = f;
  const plan = execute(), auth = approvalFor(plan, target);
  for (const edit of [
    a => { delete a.firstRelease; }, a => { a.firstRelease.issue++; },
    a => { a.firstRelease.workflows[0].revision = oid4(98); },
    a => { a.firstRelease.workflows[0].target = 'main'; }, a => { a.firstRelease.workflows[0].event = 'push'; },
    a => { a.firstRelease.workflows[0].integration_id++; }, a => { a.firstRelease.workflows[0].evidence = ''; },
    a => { a.releases[target].status = 'excluded'; }, a => { a.refs[target] = oid4(98); },
    a => { a.targets[target].noPull.pulls.push(23); }, a => { a.targets[target].runs = []; },
    a => { a.targets[target].candidate = null; }, a => { a.targets.main.noPull.searchEvidence = ''; },
    a => { a.targets.main.effective = []; }, a => { a.targets.main.classic = undefined; },
    a => { a.inventory.shift(); a.targets.main.effective = []; },
  ]) {
    const bad = structuredClone(before);
    bad.observation = 'read again';
    edit(bad);
    assert.throws(() => runRulesets('plan', f.md(), fingerprint(f.md()), f.branch, bad), String(edit));
    assert.throws(() => execute('prepare', bad, auth));
  }
  const protectedSnapshot = activated(before, plan.rows);
  const after = observedFirstPr(f, protectedSnapshot);
  assert.throws(() => execute('verify', after)); // configure, read back, then establish the first PR independently
  const drift = structuredClone(protectedSnapshot);
  drift.inventory[0].name = 'changed';
  assert.throws(() => execute('verify', drift));
  Object.assign(before, protectedSnapshot);
  assert.throws(() => execute('verify', after), /漂移/);
  before.refs = structuredClone(after.refs); // fresh, complete survey after publishing the fix
  assert.equal(execute().status, 'protected-pending-ci');
  const report = execute('verify', after);
  assert.equal(report.status, 'release-ci-verified');
  assert.deepEqual(report.protectionOnly, ['main', 'develop']);
  assert.deepEqual(report.candidate, after.targets[target].candidate);
  for (const edit of [
    row => { delete row.inbound; }, row => { row.inbound.record.pulls[0].number++; },
    row => { row.inbound.record.pulls[0].parentNumber = row.candidate.pr; },
    row => { row.inbound.record.pulls[0].merge_commit_sha = oid4(99); },
    row => { row.inbound.record.pulls[0].head.repo.html_url += '-fork'; },
    row => { row.inbound.record.refs['refs/heads/main'] = oid4(99); },
    row => { row.inbound.record.pulls.push({ ...row.inbound.record.pulls[0], number: 24,
      issue: 77, head: { ...row.inbound.record.pulls[0].head, ref: 'fix/77-second' } }); },
    row => { row.inbound.task.stabilization.issue++; }, row => { row.inbound.record.pulls[0].base.ref = 'develop'; },
    row => { row.runs = []; }, row => { row.runs[0].target = 'main'; }, row => { row.runs[0].event = 'push'; },
    row => { row.runs[0].integration_id++; }, row => { row.runs[0].revision = oid4(99); },
    row => { row.runs[0].conclusion = 'failure'; }, row => { row.runs[0].pr++; },
    row => { row.candidate.parents.reverse(); }, row => { row.runs[0].head = oid4(99); },
  ]) {
    const bad = structuredClone(after);
    edit(bad.targets[target]);
    assert.throws(() => execute('verify', bad), String(edit));
  }
  Object.assign(before, after);
  assert.throws(() => execute('verify', protectedSnapshot));
  const strict = governanceFixture('github-flow');
  strict.before.targets.main.noPull = { target: 'main', tip: strict.before.refs.main, pulls: [], searchEvidence: 'none' };
  assert.throws(() => strict.execute());
});

test('Model B inbound gate respects the effective approval floor and conversation rule', () => {
  for (const [adopted, effective] of [[1, 1], [0, 0], [1, 2]]) {
    const f = firstReleaseFixture(), { before, execute, target } = f;
    f.policy.targets[target].approvals = adopted;
    const protectedSnapshot = activated(before, execute().rows);
    const rules = protectedSnapshot.inventory.at(-1).rules;
    for (const list of [rules, protectedSnapshot.targets[target].effective]) {
      list.find(r => r.type === 'pull_request').parameters.required_approving_review_count = effective;
    }
    Object.assign(before, protectedSnapshot);
    const after = observedFirstPr(f, before);
    before.refs = structuredClone(after.refs);
    const gate = after.targets[target].inbound.record.targets[target].gate;
    gate.minApprovals = effective;
    assert.equal(execute('verify', after).status, 'release-ci-verified');
    if (effective) {
      gate.minApprovals--;
      assert.throws(() => execute('verify', after));
      gate.minApprovals++;
    }
    gate.requireResolvedThreads = false;
    assert.throws(() => execute('verify', after));
  }
});

test('Model B first PR checks the published source, idle claims and actual tested commit', () => {
  const f = firstReleaseFixture(), { before, execute, target } = f;
  Object.assign(before, activated(before, execute().rows));
  const after = observedFirstPr(f, before), row = after.targets[target];
  const pulls = row.inbound.record.pulls, pr = pulls[0];
  delete after.refs[pr.head.ref];
  assert.throws(() => execute('verify', after), /入站 PR/);
  before.refs[pr.head.ref] = after.refs[pr.head.ref] = pr.head.sha;
  pr.merge_commit_sha = row.candidate.oid;
  assert.equal(execute('verify', after).status, 'release-ci-verified');
  row.runs[0].oid = row.candidate.oid = pr.head.sha;
  delete row.candidate.parents;
  assert.equal(execute('verify', after).status, 'release-ci-verified');
  const other = structuredClone(pr);
  Object.assign(other, { number: 28, issue: 76, title: 'fix: other (#76)', scope: 'other' });
  other.head.ref = 'fix/76-other';
  other.base.ref = 'main';
  other.base.sha = before.refs.main;
  pulls.push(other);
  const url = other.base.repo.html_url;
  for (const address of [url, url.toUpperCase(), url + '/', url.replace('github.com', 'github.com:443'),
    url.toUpperCase().replace('GITHUB.COM', 'GITHUB.COM:443') + '/', undefined, '', 'invalid', 'https://github.com/']) {
    other.base.repo.html_url = address;
    assert.throws(() => execute('verify', after), /无入站 PR/, String(address));
  }
  other.base.repo.html_url = url + '-other';
  assert.equal(execute('verify', after).status, 'release-ci-verified');
  other.base.repo.html_url = url;
  other.base.ref = 'unrelated';
  assert.equal(execute('verify', after).status, 'release-ci-verified');
  Object.assign(other, { state: 'closed', disposition: 'withdrawn' });
  other.base.ref = 'main';
  assert.equal(execute('verify', after).status, 'release-ci-verified');
});
