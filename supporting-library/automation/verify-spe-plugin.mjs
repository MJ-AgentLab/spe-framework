// Trust a separately obtained verifier and receipt before running ANY code from a package.
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const sourceRepository = 'https://github.com/MJ-AgentLab/spe-framework';
export const plugin = Object.freeze({
  $schema: 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json',
  name: 'spe-framework',
  // Reserved for local candidate checks. Never an installable release identity.
  version: '0.0.0-pag.offline',
  description: 'PAG 离线候选。预览新项目初始化或已有项目能力采用差异。',
  author: { name: 'MJ-AgentLab' },
  homepage: sourceRepository,
  repository: sourceRepository,
  license: 'MIT',
  keywords: ['spe', 'project', 'bootstrap', 'adoption'],
  extensions: {
    'com.openai': {
      interface: {
        displayName: 'SPE Framework · PAG 离线候选',
        shortDescription: '在隔离目标中预览新项目初始化或存量项目能力采用。',
        longDescription: '新项目起草或接续项目定义。已有项目按能力核对当前版本和证据，区分首次接入与增量采用。仅供离线验证，不得安装、发布或正式留存。',
        logo: './assets/icon.png',
        composerIcon: './assets/icon.png',
        developerName: 'MJ-AgentLab',
        category: 'Developer Tools',
        capabilities: ['Read', 'Write'],
        defaultPrompt: [
          '$spe-framework:bootstrap-project 请核对当前项目和已有规划，只追问缺项及冲突，先给我审定项目定义和验收条件。',
          '$spe-framework:project-adoption 只读核实已有项目的能力版本、范围与证据，先给出差异预览。',
        ],
      },
    },
  },
});
const bootstrapWorkflow = 'skills/bootstrap-project/references/bootstrap-workflow.md';
export const workflows = Object.freeze({
  'bootstrap-project': bootstrapWorkflow,
  'project-adoption': 'resources/supporting-library/skills/project-adoption/REFERENCE.md',
});
const skills = Object.keys(workflows);
const entries = skills.map(skill => 'skills/' + skill + '/SKILL.md');
const policies = skills.map(skill => 'skills/' + skill + '/agents/openai.yaml');
export const acceptancePath = 'plans/PAG-project-adoption-governance/ACCEPTANCE.md';
export const manifestName = 'spc-manifest.json';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export const json = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');

// Keep choices.js and project.js in ESM mode even under a CommonJS installation directory.
export const descriptors = Object.freeze({
  'plugin.json': plugin,
  'resources/package.json': { private: true, type: 'module' },
});

const under = (root, names) => names.map(name => root + '/' + name);
// Closed inventory, independent of the received manifest. No globbing in the checkout or package.
export const resources = Object.freeze([
  'EXECUTION_HANDBOOK.md',
  'supporting-library/skills/project-adoption/scripts/preview.mjs',
  'spe-framework-clone-bare.ps1',
  ...under('supporting-library/skills/bootstrap-project/scripts', [
    'draft.mjs', 'choices.js', 'project.js', 'check-target.mjs', 'rulesets.mjs',
  ]),
  ...under('supporting-library/skills/create-or-reuse-pr/scripts', ['check-delivery.mjs', 'check-pr.mjs']),
  ...under('supporting-library/automation', [
    'verify-spe-plugin.mjs', 'inspect-git.mjs', 'check-commits.mjs', 'check-pr-readiness.mjs',
    'check-docs.mjs', 'eac.mjs', 'eac-paths.mjs',
  ]),
  ...under('supporting-library/skills', [
    'bootstrap-project', 'create-or-reuse-pr', 'execute-task', 'intake-requirement',
    'maintain-docs', 'manage-git-workspace', 'project-adoption', 'review-github-change', 'verify-delivery',
  ]).map(dir => dir + '/REFERENCE.md'),
  ...under('standards', [
    'collaboration/README.md', 'documentation/README.md', 'documentation/engineering-assets.md',
    'documentation/local-assets.md', 'documentation/site-naming.md', 'execution/README.md',
    'execution/secrets-management.md', 'execution/session-maintenance.md', 'quality/README.md',
    'requirements/README.md', 'version-control/README.md', 'version-control/workspace-policy.md',
  ]),
  ...under('supporting-library/templates', [
    'CONSTITUTION.md', 'DELIVERY_EVIDENCE.md', 'DESIGN.md', 'INTAKE.md', 'INTENT.md', 'PLAN.md',
    'PROJECT.md', 'TASK_HANDOFF.md', 'git/branch-policy.json', 'github/ISSUE_TEMPLATE/task.md',
    'github/PULL_REQUEST_TEMPLATE.md',
  ]),
  ...under('supporting-library/examples', [
    'git-workspace/README.md', 'git-workspace/rulesets.md', 'git-workspace/git-flow.json',
    'git-workspace/two-branches.json', 'github-review/README.md', 'github-review/policy.json',
    'github-review/snapshot.json', 'secrets-management/README.md', 'site-naming/map-legend.html',
  ]),
]);

// Package files retain their relative paths and original bytes, including the PNG.
export const packageFiles = Object.freeze([
  'README.md', 'CHANGELOG.md', 'LICENSE', 'assets/icon.svg', 'assets/icon.png',
  ...policies, bootstrapWorkflow,
]);
const payload = [...Object.keys(descriptors), ...entries, ...packageFiles, ...under('resources', resources)].sort();
const record = (name, bytes) => ({ path: name, size: bytes.length, sha256: sha256(bytes) });

function checkEntry(bytes, entry, skill) {
  const header = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]+)$/.exec(bytes.toString('utf8'));
  const names = header?.[1].split(/\r?\n/).filter(line => /^name\s*:/.test(line));
  if (names?.length !== 1 || names[0] !== 'name: ' + skill ||
      !/^description:\s*\S/m.test(header[1]) || !header[2].trim()) {
    throw Error('公开入口必须是 ' + skill + '，且包含说明和正文');
  }
  const link = path.posix.relative(path.posix.dirname(entry), workflows[skill]);
  if (!header[2].includes('](' + link + ')')) throw Error('公开入口缺少必读流程链接 ' + link);
  if (!header[2].trimEnd().endsWith('\n**入口结束。**')) throw Error('公开入口缺少结束标识');
}

// Build from the expected paths only. Never use a path supplied by a manifest for I/O.
export function createManifest(sourceCommit, read) {
  if (typeof sourceCommit !== 'string' || !/^[0-9a-f]{40}$/.test(sourceCommit) || /^0+$/.test(sourceCommit)) {
    throw Error('无效的 SPE 来源提交');
  }
  const files = payload.map(name => {
    const bytes = read(name);
    if (!bytes.length) throw Error('空文件 ' + name);
    if (Object.hasOwn(descriptors, name) && !bytes.equals(json(descriptors[name]))) {
      throw Error('插件身份、版本或模块声明不符 ' + name);
    }
    const index = entries.indexOf(name);
    if (index !== -1) checkEntry(bytes, name, skills[index]);
    const policy = policies.indexOf(name);
    if (policy !== -1) {
      const lines = bytes.toString('utf8').trimEnd().split(/\r?\n/);
      if (lines.length !== 6 || lines[0] !== 'interface:' || lines[4] !== 'policy:' ||
          lines[5] !== '  allow_implicit_invocation: false' ||
          !lines[3].startsWith('  default_prompt: "$spe-framework:' + skills[policy] + ' ')) {
        throw Error('显式调用策略不符 ' + name);
      }
    }
    if (Object.values(workflows).includes(name) && !bytes.toString('utf8').trimEnd().endsWith('\n**详细步骤结束。**')) {
      throw Error('必读流程缺少结束标识');
    }
    return record(name, bytes);
  });
  return {
    formatVersion: 1, name: plugin.name, pluginVersion: plugin.version, sourceRepository, sourceCommit,
    exposedSkills: [...skills],
    runtimeDependencies: { node: '22', git: '目标 Git 检查', powershell: '仅使用独立工作区脚本时需要' },
    acceptanceReference: sourceRepository + '/blob/' + sourceCommit + '/' + acceptancePath,
    files,
  };
}

// The directory digest covers all payload records plus the manifest's own record, outside the package.
export function receiptFor(manifest) {
  const { formatVersion, name, pluginVersion, sourceRepository, sourceCommit, acceptanceReference } = manifest;
  const index = record(manifestName, json(manifest));
  const records = [...manifest.files, index].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  return {
    formatVersion, name, pluginVersion, sourceRepository, sourceCommit, acceptanceReference,
    manifestSha256: index.sha256, artifactSha256: sha256(json(records)),
  };
}

function checkTree(root) {
  const files = new Set([...payload, manifestName]);
  const directories = new Set(['.']);
  for (const file of files) {
    for (let dir = path.posix.dirname(file); dir !== '.'; dir = path.posix.dirname(dir)) directories.add(dir);
  }
  function visit(dir) {
    for (const name of readdirSync(path.join(root, dir))) {
      const item = path.posix.join(dir, name);
      const info = lstatSync(path.join(root, item));
      if (info.isDirectory() && directories.has(item)) visit(item);
      else if (!info.isFile() || info.nlink !== 1 || !files.delete(item)) throw Error('非预期文件、目录或链接 ' + item);
    }
  }
  visit('.');
  if (files.size) throw Error('缺少插件文件 ' + files.values().next().value);
}

export function verifyPlugin(packageRoot, expectedManifestSha256) {
  if (typeof expectedManifestSha256 !== 'string' || !/^[0-9a-f]{64}$/.test(expectedManifestSha256)) {
    throw Error('需要独立受信回执的 manifestSha256');
  }
  if (!packageRoot || !lstatSync(packageRoot).isDirectory() ||
      path.relative(path.resolve(packageRoot), realpathSync.native(packageRoot))) {
    throw Error('插件根目录无效或为链接');
  }
  checkTree(packageRoot);
  const read = name => readFileSync(path.join(packageRoot, name));
  const bytes = read(manifestName);
  if (sha256(bytes) !== expectedManifestSha256) throw Error('插件清单 SHA-256 与外部回执不符');
  const { sourceCommit } = JSON.parse(bytes);
  const manifest = createManifest(sourceCommit, read);
  if (!json(manifest).equals(bytes)) throw Error('插件清单、来源、版本或文件摘要不符');
  return manifest;
}

if (import.meta.main ?? (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)) {
  try {
    if (process.argv.length !== 4) throw Error('Usage: node verify-spe-plugin.mjs PACKAGE_ROOT EXPECTED_MANIFEST_SHA256');
    console.log(JSON.stringify(receiptFor(verifyPlugin(process.argv[2], process.argv[3]))));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
