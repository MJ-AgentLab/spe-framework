import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  acceptancePath, createManifest, descriptors, json, manifestName, packageFiles, plugin,
  receiptFor, resources, sourceRepository, verifyPlugin, workflows,
} from './verify-spe-plugin.mjs';

const repository = realpathSync.native(path.resolve(import.meta.dirname, '../..'));
const bootstrap = 'supporting-library/skills/bootstrap-project/';
const entrySources = Object.keys(workflows).map(skill => 'supporting-library/skills/' + skill + '/plugin-entry.md');
const packageSource = name => 'supporting-library/spe-plugin/' + name;
const sourcePath = name => name.replace(/\/REFERENCE\.md$/, '/SKILL.md');
const builder = 'supporting-library/automation/build-spe-plugin.mjs';
const verifier = 'supporting-library/automation/verify-spe-plugin.mjs';

function git(args, input) {
  return execFileSync('git', ['--no-optional-locks', ...args], {
    cwd: repository, input, stdio: 'pipe', windowsHide: true, maxBuffer: 16 * 1024 * 1024,
    env: {
      PATH: process.env.PATH, GIT_NO_LAZY_FETCH: '1', GIT_NO_REPLACE_OBJECTS: '1',
      GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0',
    },
  });
}

function readSources(commit) {
  if (!/^[0-9a-f]{40}$/.test(commit) || git(['cat-file', '-t', commit]).toString().trim() !== 'commit') {
    throw Error('必须指定完整的 40 位 Git 提交');
  }
  const root = git(['rev-parse', '--show-toplevel']).toString().trimEnd();
  const origin = git(['config', '--local', '--get-all', 'remote.origin.url']).toString().trimEnd();
  if (realpathSync.native(root) !== repository ||
      !/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)MJ-AgentLab\/spe-framework(?:\.git)?$/i.test(origin)) {
    throw Error('请核对 SPE 工作树和 origin 身份');
  }

  const paths = [builder, acceptancePath, ...entrySources, ...packageFiles.map(packageSource), ...resources.map(sourcePath)];
  const tree = git(['ls-tree', '-r', '-z', '--full-tree', commit, '--', ...paths]);
  const regular = new Map();
  for (const line of tree.toString().split('\0')) {
    const match = /^100(?:644|755) blob ([a-f0-9]{40})\t(.+)$/.exec(line);
    if (match) regular.set(match[2], match[1]);
  }
  const ids = paths.map(name => {
    if (!regular.has(name)) throw Error('指定提交缺少普通文件 ' + name);
    return regular.get(name);
  });
  // Batch the exact blob IDs. Read byte counts, never split file bodies on line endings.
  const batch = git(['cat-file', '--batch'], ids.join('\n') + '\n');
  let offset = 0;
  const sources = new Map();
  for (const [index, name] of paths.entries()) {
    const end = batch.indexOf(10, offset);
    const header = /^([a-f0-9]{40}) blob (\d+)$/.exec(batch.toString('ascii', offset, end));
    if (!header || header[1] !== ids[index]) throw Error('Git blob 身份不符 ' + name);
    offset = end + 1 + Number(header[2]);
    if (batch[offset] !== 10) throw Error('Git blob 不完整 ' + name);
    sources.set(name, batch.subarray(end + 1, offset));
    offset++;
  }
  if (!sources.get(acceptancePath).toString('utf8').trim()) throw Error('验收清单为空');
  // The trusted packaging rules and version must match this revision. Never execute code from a blob.
  const normalize = data => data.toString('utf8').replaceAll('\r\n', '\n');
  for (const tool of [builder, verifier]) {
    if (normalize(readFileSync(path.join(repository, tool))) !== normalize(sources.get(tool))) {
      throw Error('请使用指定提交同版的打包工具 ' + tool);
    }
  }
  return sources;
}

// Only source-repository examples and maintenance evidence are external. Runtime links stay local.
const sourceOnly = new Set([
  '.github/workflows/checks.yml', '.github/scripts/check-pr-naming.mjs', 'FRAMEWORK.md', 'docs/PROJECT.md',
  'tests/eac-lifecycle.test.mjs', 'tests/eac-retention.test.mjs', 'tests/pr-readiness.test.mjs',
]);

function resourceBytes(name, bytes, commit) {
  if ([bootstrap + 'scripts/draft.mjs', bootstrap + 'scripts/check-target.mjs',
    'supporting-library/skills/project-adoption/scripts/preview.mjs'].includes(name)) {
    const script = bytes.toString('utf8');
    const marker = /^const installedPlugin = false;$/m;
    if (!marker.test(script) || script.match(/\bconst\s+installedPlugin\b/g)?.length !== 1) {
      throw Error('安装模式常量缺失或重复 ' + name);
    }
    return Buffer.from(script.replace(marker, 'const installedPlugin = true;'));
  }
  if (!name.endsWith('.md')) return bytes;
  let text = bytes.toString('utf8');
  if (name.endsWith('/REFERENCE.md')) {
    text = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
    if (name === bootstrap + 'REFERENCE.md') {
      text = '> 本文仅供查阅原流程。插件模式下按公开入口核验来源、定位资源和调用脚本，跳过源码检出步骤。\n\n' + text;
    }
  }
  text = text.replaceAll('SKILL.md', 'REFERENCE.md').replace(/\]\((\.\.\/[^)#\s]+)/g, (match, target) => {
    const resolved = path.posix.join(path.posix.dirname(name), target);
    return sourceOnly.has(resolved) ? '](' + sourceRepository + '/blob/' + commit + '/' + resolved : match;
  });
  return Buffer.from(text);
}

function outputRoot(destination) {
  const absolute = path.resolve(destination);
  const parent = realpathSync.native(path.dirname(absolute));
  if (path.relative(path.dirname(absolute), parent)) throw Error('输出目录的父路径发生重定向');
  const exists = file => lstatSync(file, { throwIfNoEntry: false });
  for (let dir = parent; ; dir = path.dirname(dir)) {
    if (exists(path.join(dir, '.git')) || (exists(path.join(dir, 'HEAD')) && exists(path.join(dir, 'objects')))) {
      throw Error('必须输出到 Git 工作树和仓库之外');
    }
    if (dir === path.dirname(dir)) break;
  }
  if (exists(absolute)) throw Error('输出目录已存在');
  return path.join(parent, path.basename(absolute));
}

function build(commit, destination) {
  const output = outputRoot(destination);
  const sources = readSources(commit);
  const files = new Map();
  for (const [skill, workflow] of Object.entries(workflows)) {
    const source = 'supporting-library/skills/' + skill + '/plugin-entry.md';
    const entry = 'skills/' + skill + '/SKILL.md';
    // Adoption shares its source workflow as a non-discoverable reference.
    const original = workflow.startsWith('resources/') ? sourcePath(workflow.slice('resources/'.length)) : packageSource(workflow);
    const before = '](' + path.posix.relative(path.posix.dirname(source), original) + ')';
    const after = '](' + path.posix.relative(path.posix.dirname(entry), workflow) + ')';
    const text = sources.get(source).toString('utf8');
    if (!text.includes(before)) throw Error('公开入口缺少必读流程链接 ' + skill);
    files.set(entry, Buffer.from(text.replace(before, after)));
  }
  for (const name of packageFiles) files.set(name, sources.get(packageSource(name)));
  for (const [name, value] of Object.entries(descriptors)) files.set(name, json(value));
  for (const name of resources) {
    files.set('resources/' + name, resourceBytes(name, sources.get(sourcePath(name)), commit));
  }
  const manifest = createManifest(commit, name => files.get(name));
  files.set(manifestName, json(manifest));
  const receipt = receiptFor(manifest);
  const packageRoot = path.join(output, plugin.name);
  const receiptPath = path.join(output, 'spc-receipt.json');

  mkdirSync(output);
  for (const [name, bytes] of files) {
    const file = path.join(packageRoot, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, bytes, { flag: 'wx' });
  }
  verifyPlugin(packageRoot, receipt.manifestSha256);
  writeFileSync(receiptPath, json(receipt), { flag: 'wx' });
  return { packageRoot, receiptPath, ...receipt };
}

try {
  const [commit, destination] = process.argv.slice(2);
  if (process.argv.length !== 4 || !destination) throw Error('Usage: node build-spe-plugin.mjs FULL_COMMIT NEW_OUTPUT_DIRECTORY');
  console.log(JSON.stringify(build(commit, destination)));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
