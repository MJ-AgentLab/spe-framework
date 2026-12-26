import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { accessHints, assessAccess, presets, resolveChoices } from '../supporting-library/skills/bootstrap-project/scripts/choices.js';
import { generateProject } from '../supporting-library/skills/bootstrap-project/scripts/project.js';

const full = { hosting: 'github', workspace: 'bare', governance: 'full' };
const axes = Object.entries(full).map(([key, value]) => key + '=' + value);
const scriptDir = 'supporting-library/skills/bootstrap-project/scripts';
const sources = ['draft.mjs', 'choices.js', 'project.js'];
const read = file => readFileSync(file, 'utf8');
const accessSection = md => md.slice(md.indexOf('**个人项目 · 按需核验**'), md.indexOf('## 渐进补充'));
const facts = md => md.slice(md.indexOf('### 授权依据'));

// Exercise the real CLI against committed sources, independently of the caller's Git config and index.
function fixture(t) {
  const parent = realpathSync.native(tmpdir());
  const cwd = mkdtempSync(path.join(parent, 'spe-smg-bootstrap-'));
  t.after(() => {
    assert.equal(realpathSync.native(cwd), cwd);
    assert.equal(path.dirname(cwd), parent);
    rmSync(cwd, { recursive: true, force: true });
  });
  const env = {
    HOME: cwd, USERPROFILE: cwd, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(cwd, 'empty.gitconfig'),
    GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0', GIT_ATTR_NOSYSTEM: '1',
  };
  const options = { cwd, env, encoding: 'utf8', timeout: 15000, windowsHide: true };
  const git = (...args) => execFileSync('git', args, { ...options, stdio: 'pipe' }).trim();
  const gitDir = git('--exec-path');
  env.PATH = process.platform === 'win32' ? gitDir : gitDir + ':/usr/bin:/bin';
  const source = file => path.join(cwd, scriptDir, file);
  mkdirSync(path.join(cwd, scriptDir), { recursive: true });
  for (const file of sources) copyFileSync(new URL('../' + scriptDir + '/' + file, import.meta.url), source(file));
  git('init', '-q', '--template=', '--initial-branch=main');
  git('add', '--', scriptDir);
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture');
  const head = git('rev-parse', 'HEAD');
  const marker = 'synthetic-input-must-stay-private';
  function run(args, error) {
    const { status, stdout, stderr } = spawnSync(process.execPath, [source('draft.mjs'), ...args], options);
    assert.ok(!stdout?.includes(marker) && !stderr?.includes(marker), 'unexpected disclosure');
    assert.equal(status, error ? 1 : 0);
    if (error) {
      assert.equal(stdout, '');
      assert.match(stderr, error);
    } else assert.equal(stderr, '');
    return stdout;
  }
  return { head, marker, source, file: path.join(cwd, 'PROJECT.md'), run,
    ask: (...args) => JSON.parse(run(['questions', ...args])), draft: (...args) => run(['draft', ...args]) };
}

test('V01 local Git only checks attribution and exclusions across layouts and branch models', t => {
  const { draft, ask } = fixture(t);
  for (const [workspace, model] of [['clone', 'github-flow'], ['bare', 'git-flow']]) {
    const args = ['hosting=local', 'governance=full', 'workspace=' + workspace, 'model=' + model];
    assert.deepEqual(ask(...args).accessHints, {});
    const section = accessSection(draft(...args));
    assert.match(section, /本地 Git.*name\/email.*归属.*文件排除.*无需额外认证/);
    assert.doesNotMatch(section, /GitHub|Runner|MCP|CI|Token|PAT|Rulesets/i);
  }
});

test('V02 suggestions, undecided parents and discarded children do not activate checks', t => {
  const { ask, draft } = fixture(t);
  const initial = ask(...axes, 'runner=self');
  assert.deepEqual(Object.keys(initial.accessHints), ['github', 'rulesets']);
  assert.equal(initial.fields.find(f => f.id === 'ci').status, '建议（待确认）');
  assert.equal(initial.fields.find(f => f.id === 'runner').status, '父项待确认');
  const md = draft(...axes, 'requiredChecks=yes');
  assert.match(md, /建议（待确认）.*待平台核实.*检查来源/);
  assert.doesNotMatch(md, /\*\*待平台核实\*\*/);
  assert.doesNotMatch(md.match(/\*\*治理参数\*\*.+/)[0], /requiredChecks|ci/);
  assert.match(accessSection(md), /Rulesets.*确需变更.*管理权限/);
  assert.doesNotMatch(accessSection(md), /CI|Runner|GITHUB_TOKEN|PAT/);
  for (const ci of ['no', 'pending', 'ai']) {
    const result = ask(...axes, 'ci=yes', 'runner=self', 'requiredChecks=yes', 'ci=' + ci);
    assert.ok(result.cleared.includes('runner') && result.cleared.includes('requiredChecks'));
    assert.deepEqual(result.accessHints, initial.accessHints);
  }
  const enabled = [...axes, 'ci=yes'];
  assert.match(draft(...enabled), /\*\*待平台核实\*\*.*CI 工作流/);
  assert.match(accessSection(draft(...enabled)), /原生 GITHUB_TOKEN.*job.*最小权限.*无需新建 PAT/);
  assert.ok(!ask(...enabled, 'runner=hosted').accessHints.runner);
  assert.match(ask(...enabled, 'runner=self').accessHints.runner, /注册权限与运行身份/);
  assert.ok(!ask(...enabled, 'runner=self', 'ci=no', 'ci=yes').accessHints.runner);
  assert.deepEqual(ask(...enabled, 'hosting=local').accessHints, {});
  assert.deepEqual(ask(...axes, 'codex=yes', 'agentTools=mcp', 'codex=no', 'codex=yes').answers,
    { ...full, codex: 'yes' });
});

test('V02 explicit answers drive both the shared generator and conditional checks', () => {
  const suggestions = resolveChoices({ ...presets.find(p => p.id === 'agent').choices, ...full });
  assert.equal(accessSection(generateProject(suggestions, null, full)),
    accessSection(generateProject(resolveChoices(full), null)));
  for (const value of ['pending', 'ai']) {
    assert.deepEqual(accessHints({ hosting: value, ci: 'yes', runner: 'self', codex: value, agentTools: ['mcp'],
      external: value, dev: [value], runtime: [value], container: value, intent: value }), {});
  }
  assert.deepEqual(accessHints({ ...full, governance: 'basic' }), { github: accessHints(full).github });
  assert.ok(!accessHints({ ...full, model: 'existing' }).rulesets);
  assert.ok(!accessHints({ ...full, codex: 'yes', agentTools: ['agents', 'skills'] }).mcp);
  assert.ok(!accessHints({ ...full, ci: 'no', runner: 'self' }).runner);
});

const operation = {
  capability: 'github', resource: '示例库', purpose: '核对基线', role: '执行者', environment: '演练',
  channel: 'cli', action: 'read', scope: '仓库只读', needed: true, protected: true,
};
const sample = { ...operation, basis: '离线夹具', date: new Date().toISOString().slice(0, 10), kind: 'simulation', result: 'verified' };

test('V02 only current protected operations apply, including tools, remote resources and external INTENT', () => {
  const answers = { ...full, intent: 'external', codex: 'yes', agentTools: ['mcp'], dev: ['local', 'remote'],
    runtime: ['server'], external: 'yes', container: 'yes', ci: 'yes', runner: 'self', issues: 'yes', pullRequests: 'yes' };
  for (const capability of ['github', 'issues', 'pullRequests', 'rulesets', 'ci', 'runner', 'codex', 'mcp',
    'remote', 'server', 'container', 'external', 'intent']) {
    const channel = ['mcp', 'codex'].includes(capability) ? capability : 'cli';
    const task = { ...operation, capability, channel };
    const proof = { ...sample, capability, channel };
    assert.deepEqual(assessAccess(answers, task, proof), { status: '待核验', simulation: '就绪' }, capability);
    for (const change of [{ needed: false }, { needed: undefined }, { protected: false }]) {
      assert.deepEqual(assessAccess(answers, { ...task, ...change }, proof), { status: '不适用' });
    }
    assert.deepEqual(assessAccess({ hosting: 'local' }, task, proof), { status: '不适用' });
  }
  assert.deepEqual(Object.keys(accessHints({ intent: 'external' })), ['intent']);
  assert.equal(assessAccess(answers, { ...operation, capability: 'intent', action: 'write' }).status, '不适用');
});

test('V02/V04 synthetic observations exercise reuse, gaps and separate channels without granting access', () => {
  const answers = { ...full, codex: 'yes', agentTools: ['mcp'] };
  const unknown = { status: '待核验' };
  for (const [result, status] of [['verified', '就绪'], ['missing', '待配置'], ['insufficient', '权限不足']]) {
    assert.deepEqual(assessAccess(answers, operation, { ...sample, result }), { ...unknown, simulation: status });
    // Exercise the real-evidence branch with a mock response only. No actual account or authorization.
    assert.deepEqual(assessAccess(answers, operation, { ...sample, result, kind: 'real' }), { status });
  }
  assert.deepEqual(assessAccess(answers, operation), unknown);
  for (const mismatch of [
    { capability: 'rulesets' }, { resource: '另一库' }, { role: '审核者' }, { purpose: '发布' },
    { environment: '另一环境' }, { channel: 'git' }, { channel: 'mcp' }, { action: 'push' },
    { scope: '仓库写入' }, { result: 'logged-in' }, { result: 'file-present' }, { kind: undefined },
    { basis: '' }, { date: '' }, { date: 'unknown' }, { date: '2026-02-30' }, { result: ['verified'] },
  ]) assert.deepEqual(assessAccess(answers, operation, { ...sample, ...mismatch }), unknown);
  const mcp = { ...operation, channel: 'mcp' };
  assert.deepEqual(assessAccess(answers, mcp, sample), unknown);
  assert.deepEqual(assessAccess(full, mcp, { ...sample, channel: 'mcp' }), { status: '不适用' });
  assert.deepEqual(assessAccess(full, { ...mcp, channel: 'MCP' }, { ...sample, channel: 'MCP' }), unknown);
  assert.deepEqual(assessAccess(answers, { ...operation, capability: 'mcp' }, { ...sample, capability: 'mcp' }), unknown);
});

test('V04 synthetic evidence dated tomorrow cannot establish readiness before UTC midnight', t => {
  let now = Date.parse('2098-12-31T23:59:59.999Z');
  t.mock.method(Date, 'now', () => now);
  const proof = { ...sample, kind: 'real', date: '2099-01-01' };
  assert.deepEqual(assessAccess(full, operation, proof), { status: '待核验' });
  assert.deepEqual(assessAccess(full, operation, { ...proof, kind: 'simulation' }), { status: '待核验', simulation: '就绪' });
  assert.deepEqual(assessAccess(full, operation, { ...proof, date: '2098-12-30' }), { status: '就绪' });
  now += 1;
  assert.deepEqual(assessAccess(full, operation, proof), { status: '就绪' });
});

test('V04 manual and generated PROJECT keep one no-value entry and preserve handwritten evidence verbatim', t => {
  const { file, head, draft, ask, run } = fixture(t);
  const template = read(new URL('../supporting-library/templates/PROJECT.md', import.meta.url));
  const original = draft(...axes, 'ci=yes', 'runner=self', 'codex=yes', 'agentTools=mcp');
  assert.ok(original.includes('[SPE 提交 ' + head + ']'));
  for (const md of [template, original]) {
    assert.equal(md.split('### 授权依据').length, 2);
    for (const field of ['身份、凭证与授权', '唯一说明', '无需额外凭证', '资源安全别名', '用途', '层级', '主体及负责角色',
      '执行通道', '来源引用', '必要授权范围', '依据与日期', '缺口及下一步', '建议另列', '登录不证明操作权限',
      '就绪', '待核验', '待配置', '权限不足', '不适用', '模拟与真实结果分列']) assert.ok(facts(md).includes(field), field);
  }
  const modified = original.replace('〈待补项目名称〉', '演练项目')
    .replace('状态为待核对。', '见[唯一说明](access.md)。自托管 Runner 仅模拟就绪，真实待核验。')
    .replace('目标项目事实待补证。', '模拟库经 MCP 读取权限不足。').replaceAll('\n', '\r\n');
  writeFileSync(file, modified);
  const args = ['--resume', file, 'ci=no', 'codex=no'];
  const updated = draft(...args);
  assert.deepEqual(Object.keys(ask(...args).accessHints), ['github', 'rulesets']);
  assert.doesNotMatch(accessSection(updated), /MCP|Runner|GITHUB_TOKEN/);
  assert.equal(facts(updated), facts(modified));
  assert.equal(updated.split('## 工程选择')[0], modified.split('## 工程选择')[0]);
  assert.equal(read(file), modified);
  writeFileSync(file, updated);
  assert.equal(draft('--resume', file), updated);
  writeFileSync(file, updated.replace('按需核验', '人工改动'));
  run(['draft', '--resume', file], /工程段已有改写/);
});

test('V04 both CLI modes reject drift in each generating source and do not echo invalid inputs', t => {
  const { source, run, marker } = fixture(t);
  const invalid = { ...full, ci: marker, model: marker };
  assert.ok(!generateProject(resolveChoices(invalid), null, invalid).includes(marker));
  run(['questions', ...axes, 'external=' + marker], /可选值/);
  run(['draft', ...axes, marker + '=yes'], /不适用/);
  for (const file of sources) {
    const content = read(source(file));
    writeFileSync(source(file), content + '\n// changed\n');
    for (const mode of ['questions', 'draft']) run([mode, ...axes], /生成来源与 SPE 提交不一致/);
    writeFileSync(source(file), content);
  }
});
