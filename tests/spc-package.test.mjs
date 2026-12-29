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
import { resources, verifyPlugin } from '../supporting-library/automation/verify-spe-plugin.mjs';

const builder = 'supporting-library/automation/build-spe-plugin.mjs';
const verifier = 'supporting-library/automation/verify-spe-plugin.mjs';
const bootstrap = 'supporting-library/skills/bootstrap-project/';
const entry = bootstrap + 'plugin-entry.md';
const publicSkill = 'skills/bootstrap-project/SKILL.md';
const draft = bootstrap + 'scripts/draft.mjs';
const check = bootstrap + 'scripts/check-target.mjs';
const marker = 'const installedPlugin = false;';
const read = name => readFileSync(new URL('../' + name, import.meta.url));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const parse = file => JSON.parse(readFileSync(file));
const origin = 'https://github.com/MJ-AgentLab/spe-framework';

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
    [entry, Buffer.from('---\r\nname: bootstrap-project\r\ndescription: 离线夹具\r\n---\r\n[手册](../../resources/EXECUTION_HANDBOOK.md)\r\n')],
    [draft, Buffer.from(marker + '\n// fixture\n')],
    [check, Buffer.from('// fixture\r\n' + marker + '\r\n')],
    ['.env', Buffer.from('EXCLUDED_FIXTURE')],
    ['supporting-library/skills/extra/SKILL.md', Buffer.from('EXCLUDED_FIXTURE')],
  ]);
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

test('SPC package · exact Git blobs, portable metadata, internal references and external receipt', t => {
  const { dir, repo, files, snapshot, build, options } = fixture(t);
  writeFileSync(path.join(dir, 'package.json'), '{"type":"commonjs"}');
  const commit = snapshot();
  snapshot({ [entry]: Buffer.from('wrong HEAD') });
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
  assert.equal(manifest.pluginVersion, '0.2.0');
  assert.deepEqual(manifest.exposedSkills, ['bootstrap-project']);
  const metadata = parse(file('plugin.json'));
  assert.equal(metadata.$schema, 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json');
  assert.equal(metadata.name, 'spe-framework');
  assert.equal(metadata.version, manifest.pluginVersion);
  assert.ok(!('skills' in metadata) && !('license' in metadata));
  const ui = metadata.extensions['com.openai'].interface;
  assert.deepEqual(ui.capabilities, ['Read', 'Write']);
  assert.match(ui.defaultPrompt[0], /\$spe-framework:bootstrap-project/);
  const names = manifest.files.map(item => item.path);
  assert.ok(!names.some(name => name.endsWith('/build-spe-plugin.mjs') || name.endsWith('/plugin-build.md')));
  assert.deepEqual(names.filter(name => /(^|\/)SKILL\.md$/i.test(name)), [publicSkill]);
  assert.deepEqual(names, [...new Set(names)].sort());
  assert.deepEqual(readFileSync(file(publicSkill)), files.get(entry));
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
  refused(snapshot({ [check]: null }), /缺少普通文件/);
  refused(snapshot({ [draft]: Buffer.from('../untrusted') }, draft), /缺少普通文件/);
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
    { acceptanceReference: origin + '/blob/main/plans/PSA-publishing-self-adoption/ACCEPTANCE.md' },
    { exposedSkills: ['extra'] }, { files: [{ path: '../../outside' }] },
  ]) {
    const rewritten = JSON.stringify({ ...source, ...change }, null, 2) + '\n';
    writeFileSync(manifest, rewritten);
    assert.throws(() => verify(manifestSha256), /外部/);
    assert.throws(() => verify(hash(rewritten)), /来源/);
  }
  writeFileSync(manifest, original);
  const resource = path.join(packageRoot, 'resources', draft);
  const bytes = readFileSync(resource);
  writeFileSync(resource, 'changed');
  assert.throws(() => verify(manifestSha256), /摘要/);
  unlinkSync(resource);
  assert.throws(() => verify(manifestSha256), /缺少/);
  writeFileSync(resource, bytes);
  const hardlink = path.join(dir, 'external-copy');
  linkSync(resource, hardlink);
  assert.throws(() => verify(manifestSha256), /链接/);
  unlinkSync(hardlink);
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
