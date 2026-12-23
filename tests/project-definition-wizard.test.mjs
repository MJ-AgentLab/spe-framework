
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { changeChoice, fields, presets, resolveChoices } from '../site/project-definition-wizard/choices.js';
import { continuation, generateProject } from '../site/project-definition-wizard/project.js';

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

test('the conversation entry lists shared presets and produces the Web preview at the inspected commit', () => {
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  assert.deepEqual(JSON.parse(run(root, draft, ['presets'])), presets);
  for (const preset of presets) {
    assert.equal(run(root, draft, ['draft', preset.id]), generateProject(resolveChoices(preset.choices), head));
  }
  let expected = resolveChoices(presets.find(({ id }) => id === 'agent').choices);
  expected = choose(choose(choose(expected, 'ci', 'no'), 'dev', 'remote'), 'external', 'ai');
  const example = ['agent', 'ci=no', 'dev=local,remote', 'external=ai'];
  assert.equal(run(root, draft, ['draft', ...example]), generateProject(expected, head));
  const { questions } = JSON.parse(run(root, draft, ['questions', ...example]));
  assert.deepEqual(Object.fromEntries(questions.map(q => [q.id, q.selected])), expected);
  assert.ok(questions.find(q => q.id === 'dev').multiple);
  assert.ok(questions.every(q => q.options.every(([, label, effect]) => label && effect)));
});

test('conversation edits discard stale decisions and reject unavailable or conflicting answers', () => {
  const changes = ['intent=issue', 'hosting=local', 'codex=no'];
  const local = run(root, draft, ['draft', 'agent', ...changes]);
  assert.doesNotMatch(local, /Pull Request|必需检查|GitHub Issue|CI Runner|创建 PR|合并责任|Codex 经明确委托/);
  assert.match(local, /需求原意.*待决定/);
  assert.match(local, /外部服务.*待决定/);
  const { questions } = JSON.parse(run(root, draft, ['questions', 'agent', ...changes, 'hosting=github']));
  assert.equal(questions.find(q => q.id === 'pullRequests').selected, 'pending');
  assert.ok(!questions.find(q => q.id === 'intent').options.some(([id]) => id === 'issue'));
  run(root, draft, ['draft', 'unknown'], /未知预设/);
  run(root, draft, ['draft', 'agent', 'pullRequests=no', 'requiredChecks=yes'], /不适用/);
  run(root, draft, ['draft', 'minimal', 'pushRole=checkedAgent'], /可选值/);
  run(root, draft, ['draft', 'agent', 'agentTools=no,skills'], /不可组合/);
  run(root, draft, ['draft', 'local', 'hosting=github,local'], /不可组合/);
});

test('handoff compares actual host, client observation, execution root and confirmed PROJECT bytes', t => {
  const temp = realpathSync.native(tmpdir());
  const target = mkdtempSync(path.join(temp, 'spe-bootstrap-'));
  t.after(() => {
    assert.equal(path.dirname(realpathSync.native(target)), temp);
    rmSync(target, { recursive: true, force: true });
  });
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
