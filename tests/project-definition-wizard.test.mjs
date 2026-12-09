
import assert from 'node:assert/strict';
import { test } from 'node:test';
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
