import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync,
  rmSync, symlinkSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { archive, preflight, readAsset } from '../supporting-library/automation/eac.mjs';
import { resources, verifyPlugin } from '../supporting-library/automation/verify-spe-plugin.mjs';

const builder = 'supporting-library/automation/build-spe-plugin.mjs';
const verifier = 'supporting-library/automation/verify-spe-plugin.mjs';
const bootstrap = 'supporting-library/skills/bootstrap-project/';
const entry = bootstrap + 'plugin-entry.md';
const publicSkill = 'skills/bootstrap-project/SKILL.md';
const acceptance = 'plans/SPR-plugin-release/ACCEPTANCE.md';
const adoption = 'supporting-library/skills/project-adoption/';
const secondEntry = adoption + 'plugin-entry.md';
const secondSkill = 'skills/project-adoption/SKILL.md';
const secondUi = 'skills/project-adoption/agents/openai.yaml';
const secondLink = '../../resources/' + adoption + 'REFERENCE.md';
const packageSource = 'supporting-library/spe-plugin/';
const skillUi = 'skills/bootstrap-project/agents/openai.yaml';
const workflow = 'skills/bootstrap-project/references/bootstrap-workflow.md';
const sourceLink = '../../spe-plugin/' + workflow;
const installedLink = 'references/bootstrap-workflow.md';
// Keep this list independent of the builder and verifier so a shared omission fails here.
const packageFiles = ['README.md', 'CHANGELOG.md', 'LICENSE', 'assets/icon.svg', 'assets/icon.png', skillUi, secondUi, workflow];
const draft = bootstrap + 'scripts/draft.mjs';
const check = bootstrap + 'scripts/check-target.mjs';
const marker = 'const installedPlugin = false;';
const read = name => readFileSync(new URL('../' + name, import.meta.url));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const parse = file => JSON.parse(readFileSync(file));
const origin = 'https://github.com/MJ-AgentLab/spe-framework';

function checkPrompt(prompt, skill) {
  assert.equal(typeof prompt, 'string');
  assert.ok(prompt.isWellFormed());
  assert.deepEqual(prompt.match(/\$[\w-]+(?::[\w-]+)?/g), ['$spe-framework:' + skill]);
}

function checkPackageFiles(file) {
  const license = readFileSync(file('LICENSE'), 'utf8').trim().replace(/\s+/g, ' ');
  assert.match(license, /^MIT License Copyright \(c\) 2026 MJ-AgentLab Permission is hereby granted,/);
  assert.match(license, /The above copyright notice and this permission notice shall be included/);
  assert.match(license, /THE SOFTWARE IS PROVIDED "AS IS".+OTHER DEALINGS IN THE SOFTWARE\.$/);

  // This small YAML file uses double-quoted strings and an unquoted boolean.
  for (const ui of [skillUi, secondUi]) {
    const lines = readFileSync(file(ui), 'utf8').trimEnd().split(/\r?\n/);
    assert.equal(lines.shift(), 'interface:');
    for (const key of ['display_name', 'short_description', 'default_prompt']) {
      const line = lines.shift();
      const prefix = '  ' + key + ': ';
      assert.ok(line.startsWith(prefix), key);
      const value = JSON.parse(line.slice(prefix.length));
      assert.match(value, /\S/);
      if (key === 'default_prompt') checkPrompt(value, ui.split('/')[1]);
    }
    assert.deepEqual(lines, ['policy:', '  allow_implicit_invocation: false']);
  }

  // Pin both approved C assets, including the exact PNG exported with resvg 2.6.2.
  const svg = readFileSync(file('assets/icon.svg'));
  const png = readFileSync(file('assets/icon.png'));
  assert.equal(hash(svg), '26523d38d77969915546e14e60e73886e7fb3f4d168010e2c2f9c3760ebb016c');
  assert.equal(hash(png), '8b3781da694bca9b4bb6263de79a1ff3e5d7bb1fbd663ef7402a0aa78b6e187c');
  assert.match(svg.toString(), /viewBox="0 0 1024 1024"/);
  assert.doesNotMatch(svg.toString(), /<(?:image|text|script)\b|font-|\bhref=/i);
  assert.ok(png.length <= 5 * 1024 * 1024);
  assert.equal(png.subarray(0, 16).toString('hex'), '89504e470d0a1a0a0000000d49484452');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1024, 1024]);
}

// Synthetic Git objects only. No checkout, index, real installation or target-project execution.
function fixture(t) {
  const parent = realpathSync.native(tmpdir());
  const dir = mkdtempSync(path.join(parent, 'spc package '));
  t.after(() => {
    assert.equal(realpathSync.native(dir), dir);
    assert.equal(path.dirname(dir), parent);
    rmSync(dir, { recursive: true, force: true });
  });
  const repo = path.join(dir, 'source');
  mkdirSync(repo);
  const env = {
    PATH: process.env.PATH, HOME: dir, USERPROFILE: dir, GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: path.join(dir, 'empty.gitconfig'), GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0',
  };
  const options = { cwd: dir, windowsHide: true, timeout: 30000, env, encoding: 'utf8' };
  const git = (args, input) => execFileSync('git', args, { ...options, cwd: repo, stdio: 'pipe', input }).trim();
  git(['init', '-q', '--template=', '--initial-branch=fixture', '--object-format=sha1']);
  git(['config', '--local', 'remote.origin.url', origin + '.git']);
  mkdirSync(path.dirname(path.join(repo, builder)), { recursive: true });
  for (const tool of [builder, verifier]) writeFileSync(path.join(repo, tool), read(tool));

  const files = new Map([
    [builder, read(builder)],
    [acceptance, read(acceptance)],
    [entry, read(entry)],
    [secondEntry, read(secondEntry)],
    [draft, Buffer.from(marker + '\n// fixture\n')],
    [check, Buffer.from('// fixture\r\n' + marker + '\r\n')],
    ['.env', Buffer.from('EXCLUDED_FIXTURE')],
    [packageSource + 'assets/unused.png', Buffer.from('EXCLUDED_FIXTURE')],
    ['supporting-library/skills/extra/SKILL.md', Buffer.from('EXCLUDED_FIXTURE')],
  ]);
  for (const name of packageFiles) files.set(packageSource + name, read(packageSource + name));
  for (const name of resources) {
    const source = name.replace('/REFERENCE.md', '/SKILL.md');
    if (!files.has(source)) files.set(source, read(source));
  }
  let previous;
  function snapshot(changes = {}, link) {
    const data = [Buffer.from('commit refs/heads/fixture\ncommitter Fixture <fixture@example.invalid> 1700000000 +0000\ndata 3\nSPC\n' +
      (previous ? 'from ' + previous + '\n' : '') + 'deleteall\n')];
    for (const [name, original] of files) {
      const bytes = Object.hasOwn(changes, name) ? changes[name] : original;
      if (bytes === null) continue;
      data.push(Buffer.from('M ' + (name === link ? '120000' : '100644') + ' inline ' + name + '\ndata ' + bytes.length + '\n'),
        bytes, Buffer.from('\n'));
    }
    git(['fast-import', '--quiet'], Buffer.concat([...data, Buffer.from('\ndone\n')]));
    previous = git(['rev-parse', 'HEAD']);
    return previous;
  }
  function run(commit, destination = 'output') {
    const result = spawnSync(process.execPath, [path.join(repo, builder), commit, destination], options);
    if (result.error) throw result.error;
    return result;
  }
  function build(commit, destination) {
    const result = run(commit, destination);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }
  return { dir, repo, files, git, snapshot, run, build, options };
}

test('SPC package · short entry gates execution on external trust and the complete workflow', () => {
  const text = read(entry).toString();
  // Internal UTF-8 regression budget with headroom, not a client or platform limit.
  assert.ok(Buffer.byteLength(text) <= 5000);
  const first = text.split(/\r?\n\r?\n/)[2];
  assert.match(first, /审定前只读.*未审定、核心条件不明或缺少操作授权.*不写文件、不建 Git、不配置服务/);
  assert.match(first, /末行缺少“入口结束。”，立即停止/);
  assert.ok(text.trimEnd().endsWith('\n**入口结束。**'));
  const trust = text.indexOf('先用包外可信依据核验，之后才能执行包内代码');
  const required = text.indexOf('核验通过后，先完整阅读[');
  const start = text.indexOf('\n1. **');
  assert.ok(trust > 0 && trust < required && required < start);
  const gate = text.slice(required, start);
  assert.ok(gate.includes('](' + sourceLink + ')'));
  assert.match(gate, /详细步骤结束.*读不到、内容截断或版本不符时必须停止.*读完后才能.*运行包内脚本/);
  const details = read(packageSource + workflow).toString();
  assert.ok(details.trimEnd().endsWith('\n**详细步骤结束。**'));
  assert.ok(details.indexOf('先用包外可信依据核验') >= 0 && details.indexOf('先用包外可信依据核验') < details.indexOf('node $verify'));
  const stages = ['核对插件来源与入口', '核实目标与原件', '只问会改变下一步的缺项', '预览并请负责人审定', '按授权初始化并复核'];
  assert.deepEqual([...text.matchAll(/^\d\. \*\*(.+?)。\*\*/gm)].map(m => m[1]), stages);
  assert.deepEqual([...details.matchAll(/^## (.+)$/gm)].map(m => m[1]), stages);
  for (const doc of [text, details]) {
    assert.match(doc, /实际加载位置/);
    assert.match(doc, /候选仅限隔离验证/);
    assert.match(doc, /同提交 SPR 验收引用/);
    assert.ok(doc.includes('`spe-framework` 0.5.0 '));
    const init = doc.slice(doc.indexOf('按授权初始化并复核'));
    const steps = [...init.matchAll(/^ *(\d)\. (.+)$/gm)];
    assert.deepEqual(steps.map(m => m[1]), ['1', '2', '3', '4', '5']);
    const checks = [/--before/, /布局.*审定版本/, /自然启动目录.*摘要/, /README.*AGENTS.*工程资产/, /独立试用/];
    checks.forEach((pattern, i) => assert.match(steps[i][2], pattern));
  }
});

test('SPR handoff requires a trusted package and keeps independent target checks', () => {
  const readme = read(packageSource + 'README.md').toString();
  assert.ok(readme.includes(acceptance));
  assert.match(readme, /候选仅限隔离验证，不得转作正式包/);
  const details = read(packageSource + workflow).toString();
  assert.match(details, /独立.*关联根/);
  assert.match(details, /不得使用 `--direct`/);
  assert.match(details, /包外.*manifestSha256|独立取件回执.*manifestSha256/);
});

test('SPC package · exact Git blobs, portable metadata, internal references and external receipt', t => {
  const { dir, repo, files, snapshot, build, options } = fixture(t);
  writeFileSync(path.join(dir, 'package.json'), '{"type":"commonjs"}');
  const commit = snapshot();
  snapshot({ [entry]: Buffer.from('wrong HEAD'), [packageSource + 'assets/icon.png']: Buffer.from('wrong HEAD') });
  mkdirSync(path.dirname(path.join(repo, entry)), { recursive: true });
  writeFileSync(path.join(repo, entry), 'wrong working tree');
  const { packageRoot, receiptPath, ...receipt } = build(commit, 'first');
  assert.ok(path.isAbsolute(packageRoot) && path.isAbsolute(receiptPath));
  assert.equal(path.dirname(receiptPath), path.dirname(packageRoot));
  assert.deepEqual(parse(receiptPath), receipt);
  const file = name => path.join(packageRoot, name);
  const manifest = verifyPlugin(packageRoot, receipt.manifestSha256);
  assert.equal(manifest.sourceCommit, commit);
  assert.equal(manifest.sourceRepository, origin);
  assert.equal(manifest.pluginVersion, '0.5.0');
  assert.equal(manifest.acceptanceReference, origin + '/blob/' + commit + '/' + acceptance);
  const fields = ['formatVersion', 'name', 'pluginVersion', 'sourceRepository', 'sourceCommit', 'acceptanceReference'];
  assert.deepEqual(Object.keys(receipt).sort(), [...fields, 'manifestSha256', 'artifactSha256'].sort());
  for (const key of fields) assert.equal(receipt[key], manifest[key], key);
  assert.deepEqual(manifest.exposedSkills, ['bootstrap-project', 'project-adoption']);
  const metadata = parse(file('plugin.json'));
  assert.equal(metadata.$schema, 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json');
  assert.equal(metadata.name, 'spe-framework');
  assert.equal(metadata.version, manifest.pluginVersion);
  assert.ok(!('skills' in metadata));
  assert.equal(metadata.license, 'MIT');
  const ui = metadata.extensions['com.openai'].interface;
  for (const key of ['displayName', 'shortDescription', 'longDescription', 'developerName']) assert.match(ui[key], /\S/);
  assert.equal(ui.displayName, 'SPE Framework');
  assert.doesNotMatch(JSON.stringify(metadata), /离线候选|PAG/);
  assert.equal(ui.category, 'Developer Tools');
  assert.equal(ui.logo, './assets/icon.png');
  assert.equal(ui.composerIcon, ui.logo);
  assert.deepEqual(ui.capabilities, ['Read', 'Write']);
  assert.equal(ui.defaultPrompt.length, 2);
  for (const [index, prompt] of ui.defaultPrompt.entries()) {
    checkPrompt(prompt, manifest.exposedSkills[index]);
    assert.ok([...prompt].length <= 128);
  }
  const names = manifest.files.map(item => item.path);
  assert.ok(!names.some(name => name.endsWith('/build-spe-plugin.mjs') || name.endsWith('/plugin-build.md')));
  assert.deepEqual(names.filter(name => /(^|\/)SKILL\.md$/i.test(name)), [publicSkill, secondSkill]);
  assert.deepEqual(names, [
    'plugin.json', 'resources/package.json', publicSkill, secondSkill, ...packageFiles, ...resources.map(name => 'resources/' + name),
  ].sort());
  for (const name of packageFiles) assert.ok(readFileSync(file(name)).equals(files.get(packageSource + name)), name);
  checkPackageFiles(file);
  const installed = readFileSync(file(publicSkill), 'utf8');
  assert.equal(installed, files.get(entry).toString().replace(sourceLink, installedLink));
  assert.ok(installed.includes('](' + installedLink + ')'));
  assert.equal(path.resolve(path.dirname(file(publicSkill)), installedLink), file(workflow));
  const installedAdoption = readFileSync(file(secondSkill), 'utf8');
  assert.equal(installedAdoption, files.get(secondEntry).toString().replace('](SKILL.md)', '](' + secondLink + ')'));
  assert.match(installedAdoption, /spe-framework. 0\.5\.0.*同提交 SPR/);
  const trust = installedAdoption.indexOf('先用包外可信依据核验');
  assert.ok(trust > 0 && trust < installedAdoption.indexOf('先完整阅读['));
  assert.ok(Buffer.byteLength(installedAdoption) <= 5000);
  assert.match(readFileSync(file('resources/' + adoption + 'REFERENCE.md'), 'utf8'), /Brownfield[\s\S]*Incremental/);
  for (const name of [draft, check]) {
    assert.equal(readFileSync(file('resources/' + name), 'utf8'), files.get(name).toString().replace('false', 'true'));
  }
  const records = [...names, 'spc-manifest.json'].sort().map(name => {
    const bytes = readFileSync(file(name));
    assert.ok(!bytes.includes('EXCLUDED_FIXTURE') && !bytes.includes(repo));
    if (name.endsWith('/REFERENCE.md')) assert.doesNotMatch(bytes.toString(), /^---/);
    return { path: name, size: bytes.length, sha256: hash(bytes) };
  });
  assert.equal(receipt.artifactSha256, hash(JSON.stringify(records, null, 2) + '\n'));
  assert.equal(receipt.manifestSha256, hash(readFileSync(file('spc-manifest.json'))));
  assert.deepEqual(records.filter(item => item.path !== 'spc-manifest.json'), manifest.files);
  const cli = (...args) => execFileSync(process.execPath, args, { ...options, stdio: 'pipe' });
  assert.deepEqual(JSON.parse(cli(path.join(repo, verifier), packageRoot, receipt.manifestSha256)), receipt);
  for (const script of ['choices.js', 'project.js']) cli('--check', file('resources/' + bootstrap + 'scripts/' + script));
  for (const name of names.filter(name => /\.m?js$/.test(name))) {
    const code = readFileSync(file(name), 'utf8');
    for (const [, relative] of code.matchAll(/(?:from\s+|import\()['"](\.[^'"]+)['"]/g)) {
      assert.ok(names.includes(path.posix.join(path.posix.dirname(name), relative)), name + ' needs ' + relative);
    }
  }
  const docs = path.resolve(import.meta.dirname, '../supporting-library/automation/check-docs.mjs');
  assert.match(cli(docs, packageRoot, ...names.filter(name => name.endsWith('.md'))), /errors=0/);
  const again = build(commit, 'second');
  assert.deepEqual(parse(again.receiptPath), receipt);
  assert.deepEqual(readFileSync(path.join(again.packageRoot, 'spc-manifest.json')), readFileSync(file('spc-manifest.json')));
});

// Change only versioned inputs in isolated Git fixtures. EAC stays byte-identical.
for (const version of ['0.6.0', '0.7.0']) {
  test('SPR AC04 · 同一 EAC 以包外同提交验证器核收模拟后继包 ' + version, async t => {
    const { dir, repo, files, snapshot, build } = fixture(t);
    const changes = {};
    for (const name of [verifier, acceptance, entry, secondEntry, packageSource + workflow, packageSource + 'README.md']) {
      changes[name] = Buffer.from(files.get(name).toString().replaceAll('0.5.0', version));
    }
    const tool = path.join(repo, verifier);
    writeFileSync(tool, changes[verifier]);
    const commit = snapshot(changes);
    const built = build(commit);
    const independent = await import(pathToFileURL(tool).href);
    assert.equal(independent.plugin.version, version);
    const verified = independent.verifyPlugin(built.packageRoot, built.manifestSha256);
    const receipt = independent.receiptFor(verified);
    assert.deepEqual(receipt, parse(built.receiptPath));
    assert.equal(receipt.sourceCommit, commit);
    assert.equal(receipt.acceptanceReference, origin + '/blob/' + commit + '/' + acceptance);
    const root = path.join(dir, 'assets');
    mkdirSync(root);
    const site = { project: 'Fixture', assetStorage: 'local', rootAlias: 'FIXTURE-A' };
    const binding = { ...site, root, commonDir: path.join(repo, '.git'), pendingRemoval: [], approved: true,
      spcManifests: { [version]: verified }, space: { available: 64 * 1024 ** 2, reserve: 8192, overhead: 8192,
        staging: 2 * 1024 ** 2, verification: 2 * 1024 ** 2 } };
    const identity = { kind: 'releases', artifactId: receipt.name, artifactVersion: version };
    const base = { ...site, identity, binding, confirmed: true, worktree: repo };
    const bytes = readFileSync(built.receiptPath);
    const size = verified.files.reduce((sum, file) => sum + file.size, independent.json(verified).length);
    const release = { type: 'agent-plugin', format: 'spc-v1', artifactId: receipt.name, artifactVersion: version,
      sourceCommit: commit, acceptanceRef: receipt.acceptanceReference, manifestSha256: receipt.manifestSha256,
      materials: [{ name: receipt.name, size, sha256: receipt.artifactSha256 },
        { name: 'spc-receipt.json', size: bytes.length, sha256: hash(bytes) }] };
    const bundle = { approved: true, path: path.dirname(built.packageRoot), release };
    const input = { ...base, source: 'bundle', owner: 'Tester', version: commit, approvedMaterials: true,
      sourceRef: 'fixture/run-01', limitations: ['synthetic'], binding: { ...binding, sources: { bundle } } };
    const capacity = await preflight(input);
    assert.equal(capacity.status, 'sufficient', JSON.stringify(capacity));
    const result = await archive(input);
    assert.equal(result.status, 'confirmed', JSON.stringify(result));
    renameSync(bundle.path, bundle.path + '-offline');
    const reader = { ...base, expectedSha256: result.receipt.sha256 };
    assert.equal((await readAsset({ ...reader, binding: { ...binding, spcManifests: {} } })).reason, 'spc');
    assert.deepEqual((await readAsset(reader)).receipt, result.receipt);
  });
}

test('LCG · 源码和离线包沿用同一配置规则，续写保留手写指针，采用预览不写入', t => {
  const { dir, snapshot, build, options } = fixture(t);
  const commit = snapshot({ [draft]: read(draft), [check]: read(check) });
  const { packageRoot, manifestSha256 } = build(commit);
  verifyPlugin(packageRoot, manifestSha256);
  const installed = path.join(packageRoot, 'resources');
  const steps = readFileSync(path.join(packageRoot, workflow), 'utf8');
  assert.match(steps, /bootstrap-project\/REFERENCE\.md.*项目本地配置（按需）/);
  const pointer = '报表配置见[原导航](README.md)。保留手写限制。';
  const navigation = '本机报表沿用 REPORT-LOCAL，经 REPORT_CONFIG 读取。';

  for (const root of [path.resolve(import.meta.dirname, '..'), installed]) {
    const cwd = path.join(dir, root === installed ? 'offline-target' : 'source-target');
    mkdirSync(cwd);
    const ref = root === installed ? 'REFERENCE.md' : 'SKILL.md';
    for (const guide of [bootstrap + ref, adoption + ref, 'supporting-library/templates/PROJECT.md']) {
      assert.ok(readFileSync(path.join(root, guide), 'utf8').includes('/local-assets.md#项目本地配置)'), guide);
    }
    const env = { ...options.env };
    if (root === installed) env.SPE_PLUGIN_MANIFEST_SHA256 = manifestSha256;
    const run = (script, args, input) => execFileSync(process.execPath, [path.join(root, script), ...args],
      { ...options, cwd, env, input, stdio: 'pipe' });
    const blank = run(draft, ['draft', 'hosting=local', 'workspace=bare', 'governance=basic']);
    assert.doesNotMatch(blank, /_local-config|REPORT_CONFIG/);
    assert.deepEqual(readdirSync(cwd), []);
    writeFileSync(path.join(cwd, 'README.md'), navigation);
    const project = blank.replace('## 工程条件与责任（M）', '$&\n\n' + pointer);
    const file = path.join(cwd, 'PROJECT.md');
    writeFileSync(file, project);
    const resume = ['draft', '--resume', file];
    assert.equal(run(draft, resume), project);
    assert.equal(run(draft, [...resume, 'assetStorage=local']).split(pointer).length, 2);
    const target = { capability: '工程资产/项目本地配置', commit, scope: '本机报表' };
    const verified = [{ ...target, evidence: 'fixture' }];
    for (const [current, recheck, action] of [[[], false, '首次核对'], [verified, false, '无差异'], [verified, true, '复核条件']]) {
      const input = JSON.stringify({ current, targets: [{ ...target, recheck }] });
      assert.equal(JSON.parse(run(adoption + 'scripts/preview.mjs', [], input)).plan[0].action, action);
    }
    assert.equal(readFileSync(file, 'utf8'), project);
    assert.equal(readFileSync(path.join(cwd, 'README.md'), 'utf8'), navigation);
    assert.deepEqual(readdirSync(cwd).sort(), ['PROJECT.md', 'README.md']);
  }
});

test('SPC package · reject an unpinned source, an unsafe output or an invalid entry before writing', t => {
  const { dir, repo, git, snapshot, run } = fixture(t);
  const commit = snapshot();
  function refused(revision, message, destination) {
    const result = run(revision, destination);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, message);
    assert.deepEqual(readdirSync(dir), ['source']);
  }
  for (const ref of ['HEAD', commit.slice(0, 12), git(['rev-parse', 'HEAD^{tree}'])]) refused(ref, /40 位/);
  refused(commit, /工作树/, path.join(repo, 'out'));
  refused(commit, /已存在/, dir);
  refused(snapshot({ [draft]: Buffer.from('// missing') }), /常量/);
  refused(snapshot({ [check]: Buffer.from(marker + '\n' + marker) }), /常量/);
  refused(snapshot({ [entry]: Buffer.from('---\nname: hidden\n---\n') }), /公开入口/);
  refused(snapshot({ [secondEntry]: null }), /缺少普通文件/);
  refused(snapshot({ [secondEntry]: Buffer.from(read(secondEntry).toString().replace('name: project-adoption', 'name: bootstrap-project')) }), /公开入口/);
  refused(snapshot({ [secondEntry]: Buffer.from(read(secondEntry).toString().replace('](SKILL.md)', '](wrong.md)')) }), /必读流程链接/);
  refused(snapshot({ [packageSource + secondUi]: null }), /缺少普通文件/);
  const implicit = read(packageSource + secondUi).toString().replace('false', 'true');
  refused(snapshot({ [packageSource + secondUi]: Buffer.from(implicit) }), /显式调用策略/);
  refused(snapshot({ [entry]: Buffer.from(read(entry).toString().replace(sourceLink, '../other.md')) }), /必读流程链接/);
  refused(snapshot({ [packageSource + workflow]: null }), /缺少普通文件.*bootstrap-workflow\.md/);
  for (const name of [entry, packageSource + workflow, secondEntry, adoption + 'SKILL.md']) {
    const truncated = read(name).toString().trimEnd().slice(0, -2);
    refused(snapshot({ [name]: Buffer.from(truncated) }), /缺少结束标识/);
  }
  refused(snapshot({ [check]: null }), /缺少普通文件/);
  refused(snapshot({ [draft]: Buffer.from('../untrusted') }, draft), /缺少普通文件/);
  refused(snapshot({ [packageSource + skillUi]: null }), /缺少普通文件.*openai\.yaml/);
  refused(snapshot({ [acceptance]: null }), /缺少普通文件.*ACCEPTANCE\.md/);
  refused(snapshot({ [acceptance]: Buffer.from('\n') }), /验收清单为空/);
  const icon = packageSource + 'assets/icon.png';
  refused(snapshot({ [icon]: Buffer.from('../untrusted') }, icon), /缺少普通文件.*icon\.png/);
  for (const tool of [builder, verifier]) refused(snapshot({ [tool]: Buffer.from('// wrong revision') }), /同版的打包工具/);
  git(['config', '--local', 'remote.origin.url', 'https://example.invalid/other.git']);
  refused(commit, /origin/);
});

test('SPC package · independently trusted SHA-256, exact tree, identity and no path aliases', t => {
  const { build, snapshot, dir } = fixture(t);
  const { packageRoot, manifestSha256 } = build(snapshot());
  const verify = digest => verifyPlugin(packageRoot, digest);
  for (const digest of [undefined, '', '0'.repeat(64)]) assert.throws(() => verify(digest), /受信|外部/);
  const alias = path.join(dir, 'alias');
  symlinkSync(path.dirname(packageRoot), alias, 'junction');
  assert.throws(() => verifyPlugin(path.join(alias, 'spe-framework'), manifestSha256), /链接/);
  unlinkSync(alias);
  const manifest = path.join(packageRoot, 'spc-manifest.json');
  const original = readFileSync(manifest);
  const source = JSON.parse(original);
  for (const change of [
    { sourceRepository: 'https://example.invalid/' }, { pluginVersion: '9.9.9' }, { sourceCommit: 'main' },
    { acceptanceReference: origin + '/blob/' + source.sourceCommit + '/plans/ERA-eac-root-acceptance/ACCEPTANCE.md' },
    { acceptanceReference: origin + '/blob/' + source.sourceCommit + '/plans/PSA-publishing-self-adoption/ACCEPTANCE.md' },
    { acceptanceReference: origin + '/blob/main/' + acceptance },
    { acceptanceReference: origin + '/blob/' + source.sourceCommit + '/plans/SPD-plugin-contract/ACCEPTANCE.md' },
    { exposedSkills: ['bootstrap-project'] }, { exposedSkills: ['bootstrap-project', 'project-adoption', 'extra'] },
    { exposedSkills: ['extra'] }, { files: [{ path: '../../outside' }] },
  ]) {
    const rewritten = JSON.stringify({ ...source, ...change }, null, 2) + '\n';
    writeFileSync(manifest, rewritten);
    assert.throws(() => verify(manifestSha256), /外部/);
    assert.throws(() => verify(hash(rewritten)), /来源/);
  }
  writeFileSync(manifest, original);
  const descriptor = path.join(packageRoot, 'plugin.json');
  const metadata = readFileSync(descriptor);
  for (const change of [{ version: '0.2.0' }, { version: '0.3.0' }, { version: '0.3.1' }, { version: '0.0.0-pag.offline' }, { license: 'UNLICENSED' }, { skills: [] }]) {
    writeFileSync(descriptor, JSON.stringify({ ...JSON.parse(metadata), ...change }, null, 2) + '\n');
    assert.throws(() => verify(manifestSha256), /插件身份/);
  }
  writeFileSync(descriptor, metadata);
  const hardlink = path.join(dir, 'external-copy');
  for (const name of ['resources/' + draft, ...packageFiles]) {
    const resource = path.join(packageRoot, name);
    const bytes = readFileSync(resource);
    const altered = Buffer.from(bytes);
    altered[0] ^= 1;
    writeFileSync(resource, altered);
    assert.throws(() => verify(manifestSha256), /摘要|显式调用策略/, name);
    unlinkSync(resource);
    assert.throws(() => verify(manifestSha256), /缺少/, name);
    writeFileSync(resource, bytes);
    linkSync(resource, hardlink);
    assert.throws(() => verify(manifestSha256), /链接/, name);
    unlinkSync(hardlink);
  }
  const extra = path.join(packageRoot, 'skills', 'SKILL.md');
  writeFileSync(extra, 'extra');
  assert.throws(() => verify(manifestSha256), /非预期/);
  unlinkSync(extra);
  const folder = path.join(packageRoot, 'resources');
  const outside = path.join(dir, 'outside');
  renameSync(folder, outside);
  symlinkSync(outside, folder, 'junction');
  assert.throws(() => verify(manifestSha256), /链接/);
  unlinkSync(folder);
  renameSync(outside, folder);
  assert.equal(verify(manifestSha256).name, 'spe-framework');
});
