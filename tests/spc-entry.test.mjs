import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { hostname, tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

const host = hostname();
const source = { sourceCommit: 'a'.repeat(40), pluginVersion: '0.3.1' };
const receipt = 'b'.repeat(64);
const axes = ['hosting=local', 'workspace=bare', 'governance=full'];
const read = file => readFileSync(file, 'utf8');

// Exercise the entry contract in isolation. The real packager/verifier handoff is tested separately.
function fixture(t, installed = true) {
  const parent = realpathSync.native(tmpdir());
  const home = mkdtempSync(path.join(parent, 'spc entry '));
  t.after(() => {
    assert.equal(realpathSync.native(home), home);
    assert.equal(path.dirname(home), parent);
    rmSync(home, { recursive: true, force: true });
  });
  const root = path.join(home, '目标 project');
  const pkg = path.join(home, 'offline package');
  const library = path.join(pkg, 'resources/supporting-library');
  const scripts = path.join(library, 'skills/bootstrap-project/scripts');
  const verifier = path.join(library, 'automation/verify-spe-plugin.mjs');
  for (const dir of [root, scripts, path.dirname(verifier)]) mkdirSync(dir, { recursive: true });
  for (const name of ['draft.mjs', 'check-target.mjs', 'choices.js', 'project.js']) {
    let script = read(new URL('../supporting-library/skills/bootstrap-project/scripts/' + name, import.meta.url));
    if (installed && name.endsWith('.mjs')) {
      const marker = /^const installedPlugin = false;$/gm;
      assert.equal(script.match(marker)?.length, 1);
      script = script.replace(marker, 'const installedPlugin = true;');
    }
    writeFileSync(path.join(scripts, name), script);
  }
  writeFileSync(verifier, [
    'export function verifyPlugin(root, digest) {',
    '  if (root !== ' + JSON.stringify(pkg) + ') throw Error("unexpected package root");',
    '  if (digest !== "' + receipt + '") throw Error("missing or wrong receipt");',
    '  return ' + JSON.stringify(source) + ';',
    '}',
  ].join('\n'));

  function run(script, args, { cwd = root, digest = receipt, error } = {}) {
    const env = { PATH: '', HOME: home, USERPROFILE: home };
    if (digest) env.SPE_PLUGIN_MANIFEST_SHA256 = digest;
    const result = spawnSync(process.execPath, [path.join(scripts, script), ...args], {
      cwd, env, encoding: 'utf8', timeout: 15000, windowsHide: true,
    });
    if (result.error) throw result.error;
    assert.equal(result.status, error ? 1 : 0, result.stderr);
    if (error) {
      assert.equal(result.stdout, '');
      assert.match(result.stderr, error);
    } else assert.equal(result.stderr, '');
    return result.stdout;
  }
  return {
    root, home, pkg, scripts, verifier,
    draft: (...args) => run('draft.mjs', ['draft', ...args]),
    ask: (...args) => JSON.parse(run('draft.mjs', ['questions', ...args])),
    check: (args, options) => run('check-target.mjs', args, options),
    preview: (args, options) => run('draft.mjs', args, options),
  };
}

test('SPC · 安装模式只问缺项，复用选择联动和目标布局，预览不写入', t => {
  const { root, ask, draft } = fixture(t);
  const first = ask('governance=full', 'hosting=local');
  assert.deepEqual(first.source, source);
  assert.deepEqual(first.questions.map(q => q.id), ['workspace']);
  assert.equal(ask(...axes).placement.confirmed, false);
  const bare = draft(...axes, 'assetStorage=local');
  assert.ok(bare.includes('[SPE 提交 ' + source.sourceCommit + ']'));
  assert.ok(bare.includes('spe-framework ' + source.pluginVersion + ' · manifest SHA-256 ' + receipt));
  assert.match(bare, /<project-container>\/_engineering-assets\//);
  assert.match(draft(...axes, 'workspace=clone', 'assetStorage=local'), /<repo-parent>\/<project>-assets\//);
  assert.deepEqual(readdirSync(root), []);
});

test('RLG · 安装模式只在明确启用时引用同版发布规范，切回本地清除来源', t => {
  const { root, ask, draft } = fixture(t);
  const github = ['hosting=github', 'workspace=clone', 'governance=basic'];
  const release = [...github, 'githubRelease=yes', 'versionSource=pyproject'];
  const text = draft(...release);
  assert.equal(text.match(/^### GitHub Release$/gm)?.length, 1);
  assert.ok(text.includes('/blob/' + source.sourceCommit + '/standards/collaboration/README.md#5-github-release'));
  assert.match(text, /pyproject\.toml.*project\.version/);
  assert.doesNotMatch(draft(...github), /### GitHub Release|唯一版本来源/);
  const local = ask(...release, 'hosting=local');
  assert.ok(['githubRelease', 'versionSource'].every(key => local.cleared.includes(key)));
  assert.doesNotMatch(draft(...release, 'hosting=local'), /GitHub Release|versionSource|pyproject\.toml/);
  assert.deepEqual(readdirSync(root), []);
});

test('SPC · 接续保留手写正文与授权，关闭登记清除类型，拒绝工程段和版本冲突', t => {
  const { root, ask, draft, preview } = fixture(t);
  const project = path.join(root, 'PROJECT.md');
  const text = draft(...axes, 'remoteRegistry=yes', 'remoteTypes=server')
    .replace('〈待补项目名称〉', '手写项目名')
    .replace(/责任域（治理者视角）\*\*　.+/, '责任域（治理者视角）**　负责计数，原稿由编辑维护。')
    .replace(/能力域（消费者视角）\*\*　.+/, '能力域（消费者视角）**　编辑可统计本地纯文本行数，暂不支持导出。')
    .replace('状态为待核对。', '手写授权依据。')
    .replace('目标项目事实待补证。', '已用两行文本核对计数。').replaceAll('\n', '\r\n');
  assert.match(text, /负责计数，原稿由编辑维护。\r\n.*编辑可统计本地纯文本行数，暂不支持导出/);
  writeFileSync(project, text);
  const args = ['--resume', project, 'remoteRegistry=no'];
  const state = ask(...args);
  assert.deepEqual(state.questions, []);
  assert.ok(state.cleared.includes('remoteTypes'));
  assert.equal(state.answers.remoteTypes, undefined);
  assert.equal(state.answers.workspace, 'bare');
  const next = draft(...args);
  assert.equal(next.split('## 工程选择')[0], text.split('## 工程选择')[0]);
  assert.equal(next.split('### 授权依据')[1], text.split('### 授权依据')[1]);
  assert.doesNotMatch(next, /SERVER-A|### 远程资源登记/);
  assert.equal(read(project), text);
  const sourceDraft = text.replace(' · spe-framework ' + source.pluginVersion + ' · manifest SHA-256 ' + receipt, '');
  writeFileSync(project, sourceDraft);
  assert.equal(draft('--resume', project), sourceDraft);
  for (const [changed, error] of [
    [text.replace('**仓库托管**', '手写变更'), /已有改写/],
    [text.replace('spe-framework ' + source.pluginVersion, 'spe-framework 0.1.0'), /同一 SPE 提交/],
    [text.replace('spe-framework ' + source.pluginVersion, 'spe-framework 0.1.1'), /同一 SPE 提交/],
    [text.replace(receipt, 'c'.repeat(64)), /同一 SPE 提交/],
  ]) {
    writeFileSync(project, changed);
    preview(['draft', ...args], { error });
    assert.equal(read(project), changed);
  }
});

test('SPC · 目标检查绑定自然根、客户端和原件，拒绝重复初始化及包目录重叠', t => {
  const { root, pkg, home, check, preview } = fixture(t);
  const before = ['--before', host, root, '--path', root];
  assert.match(check(before), /仍须核实授权/);
  check(before, { cwd: home, error: /自然执行根/ });
  check(before, { digest: null, error: /wrong receipt/ });
  for (const overlap of [pkg, home, path.join(pkg, 'skills')]) {
    check(['--before', host, overlap, '--path', overlap], { error: /重叠/ });
  }
  preview(['questions'], { cwd: pkg, error: /重叠/ });
  const project = path.join(root, 'PROJECT.md');
  const original = '# 已有原件\n';
  const hash = createHash('sha256').update(original).digest('hex');
  writeFileSync(project, original);
  check(before, { error: /已占用/ });
  const expected = [host, root, project, hash];
  check([...expected, '--direct'], { error: /客户端关联依据/ });
  check([...expected, host, home], { error: /关联目录/ });
  check([host, root, project, receipt, host, root], { error: /版本不匹配/ });
  for (let i = 0; i < 2; i++) assert.match(check([...expected, host, root]), /内容匹配/);
  assert.equal(read(project), original);
  assert.deepEqual(readdirSync(root), ['PROJECT.md']);
});

test('SPC · 插件续写在读入前拒绝目标外、Git 元数据、目录链接及硬链接', t => {
  const { home, root, preview, draft } = fixture(t);
  const outside = path.join(home, 'other');
  mkdirSync(outside);
  const file = path.join(outside, 'PROJECT.md');
  const text = draft(...axes);
  writeFileSync(file, text);
  symlinkSync(outside, path.join(root, 'docs'), process.platform === 'win32' ? 'junction' : 'dir');
  linkSync(file, path.join(root, 'PROJECT.md'));
  for (const [name, error] of [
    [file, /目标根内/], ['.git/PROJECT.md', /元数据/], ['.bare/PROJECT.md', /元数据/],
    ['docs/PROJECT.md', /含链接/], ['PROJECT.md', /唯一正本/],
  ]) preview(['draft', '--resume', name], { error });
  assert.equal(read(file), text);
});

test('SPC · 未核验时不载入生成器，缺验证器不回退', t => {
  const { scripts, verifier, preview, check, root } = fixture(t);
  writeFileSync(path.join(scripts, 'choices.js'), 'throw Error("unverified generator ran");');
  for (const mode of ['questions', 'draft']) {
    preview([mode, ...axes], { digest: '0'.repeat(64), error: /wrong receipt/ });
  }
  rmSync(verifier);
  preview(['questions'], { error: /verify-spe-plugin/ });
  check(['--before', host, root, '--path', root], { error: /verify-spe-plugin/ });
  assert.deepEqual(readdirSync(root), []);
});

test('SPC · 放在包路径的源码脚本即使有回执也不能在 Git 缺失时改用插件', t => {
  const { preview } = fixture(t, false);
  for (const mode of ['questions', 'draft']) preview([mode, ...axes], { error: /git/i });
});
