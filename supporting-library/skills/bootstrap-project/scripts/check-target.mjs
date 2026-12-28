import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { hostname } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const installedPlugin = false;
const spe = realpathSync.native(fileURLToPath(new URL('../../../../', import.meta.url)));
const boundary = installedPlugin ? path.dirname(spe) : spe;
const stat = name => lstatSync(name, { throwIfNoEntry: false });
const contains = (parent, child) => {
  const relative = path.relative(parent, child);
  return !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep);
};

export function separate(root) {
  if (contains(boundary, root) || contains(root, boundary)) throw Error('目标与 SPE 重叠');
}

function outsideRepository(dir) {
  for (let p = dir; ; p = path.dirname(p)) {
    if (stat(path.join(p, '.git')) || (stat(path.join(p, 'HEAD')) && stat(path.join(p, 'objects')))) {
      throw Error('已有 Git 仓库，请核实仓库身份');
    }
    if (path.dirname(p) === p) break;
  }
}

// Only for a new workspace. Existing registrations can point elsewhere.
function before(host, expected, mode, ...args) {
  if (host !== hostname()) throw Error('主机不匹配');
  if (['GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY']
    .some(key => process.env[key])) throw Error('Git 写入位置被环境变量覆盖');
  if (installedPlugin && mode !== '--path') throw Error('插件仅核对已关联的目标目录，请使用 --path');
  let actual;
  if (mode === '--path' && args.length === 1) {
    actual = args[0];
  } else if (mode === '--policy' && args.length === 3) {
    const [tool, policy, origin] = args;
    if (realpathSync.native(tool) !== tool || realpathSync.native(policy) !== policy ||
        !readFileSync(tool).equals(readFileSync(path.join(spe, 'spe-framework-clone-bare.ps1')))) {
      throw Error('脚本位置、版本或策略路径无效');
    }
    const config = JSON.parse(readFileSync(policy, 'utf8').replace(/^\uFEFF/, ''));
    if (!origin || config.origin !== origin || typeof config.workspace !== 'string' ||
        !/^[a-z0-9][a-z0-9._-]*$/i.test(config.workspace) || config.workspace.endsWith('.')) {
      throw Error('仓库来源或工作区策略不匹配');
    }
    actual = path.join(path.dirname(tool), config.workspace);
  } else throw Error('Usage: --before HOST ROOT (--path DEST | --policy SCRIPT POLICY ORIGIN)');
  if (!path.isAbsolute(expected) || path.resolve(expected) !== expected || actual !== expected) {
    throw Error('实际写入位置与目标不匹配');
  }
  separate(actual);
  if (installedPlugin && (process.cwd() !== actual || realpathSync.native(actual) !== actual)) {
    throw Error('自然执行根与目标不匹配');
  }
  const parent = path.dirname(actual);
  if (realpathSync.native(parent) !== parent || !lstatSync(parent).isDirectory()) throw Error('父目录重定向或无效');
  outsideRepository(parent);
  if (stat(actual) && (mode === '--policy' || realpathSync.native(actual) !== actual ||
      !lstatSync(actual).isDirectory() || readdirSync(actual).length)) throw Error('目的地已占用或重定向');
  console.log('新工作区位置匹配。仍须核实授权及其他写入位置。');
}

function gitPointer(dir, name = '.git') {
  const file = path.join(dir, name);
  if (!lstatSync(file).isFile()) throw Error('需要常规 Git 指针文件');
  const format = name === '.git' ? /^gitdir: ([^\r\n]+)\r?\n?$/ : /^([^\r\n]+)\r?\n?$/;
  const match = format.exec(readFileSync(file, 'utf8'));
  if (!match) throw Error('无效的 Git 指针');
  const target = path.resolve(dir, match[1]);
  // Both directions may use paths relative to the pointer's directory.
  const raw = match[1].replaceAll('/', path.sep);
  if (raw !== target && raw !== path.relative(dir, target) && raw !== '.' + path.sep + path.relative(dir, target)) {
    throw Error('非规范 Git 指针');
  }
  return target;
}

function checkParent(parent, root, common, ref) {
  separate(parent);
  const bare = path.join(parent, '.bare');
  if (common !== bare || gitPointer(parent) !== bare ||
      !lstatSync(bare).isDirectory() || realpathSync.native(bare) !== bare) {
    throw Error('关联父目录未指向自身 .bare');
  }
  // Discover the repository from the client root. Its HEAD may still be unborn.
  const probe = spawnSync('git', [
    '--no-optional-locks', '-C', parent, 'rev-parse', '--is-bare-repository',
    '--absolute-git-dir', '--path-format=absolute', '--git-common-dir',
  ], { encoding: 'utf8', windowsHide: true });
  const [isBare, ...dirs] = probe.stdout?.trimEnd().split(/\r?\n/) ?? [];
  if (probe.status !== 0 || isBare !== 'true' || dirs.length !== 2 ||
      dirs.some(dir => path.normalize(dir) !== bare)) throw Error('父目录未识别为预期裸仓');
  if (!ref?.startsWith('refs/heads/') || !contains(parent, root) || root === parent ||
      contains(bare, root) || realpathSync.native(root) !== root) throw Error('执行工作树路径或完整分支引用无效');
  const admin = gitPointer(root);
  if (path.dirname(admin) !== path.join(bare, 'worktrees') || realpathSync.native(admin) !== admin) {
    throw Error('工作树未指向该裸仓的登记目录');
  }
  if (gitPointer(admin, 'gitdir') !== path.join(root, '.git')) {
    throw Error('裸仓登记的 gitdir 未反向指向该工作树');
  }
  return admin;
}

function handoff(host, root, project, digest, ...association) {
  const git = association[0] === '--git' ? association.splice(0, 4) : null;
  const parentMode = association[0] === '--bare-parent' ? association.splice(0, 3) : null;
  const associatedRoot = parentMode ? parentMode[1] : root;
  const direct = association.length === 1 && association[0] === '--direct';
  if (installedPlugin && direct) throw Error('插件需要客户端关联依据，不能使用 --direct');
  if (!digest || (parentMode && (!git || direct)) || (!direct && association.length !== 2)) {
    throw Error('Usage: HOST ROOT PROJECT SHA256 [--git COMMON_DIR HEAD ENTRY [--bare-parent PARENT REF]] (CLIENT_HOST CLIENT_ROOT | --direct)');
  }
  if (host !== hostname() || (!direct && association[0] !== host)) throw Error('主机不匹配');
  if (!path.isAbsolute(root) || !path.isAbsolute(associatedRoot) || (!direct && association[1] !== associatedRoot)) {
    throw Error('关联目录不匹配或非绝对路径');
  }
  if (realpathSync.native(process.cwd()) !== associatedRoot || ((installedPlugin || parentMode) && process.cwd() !== associatedRoot)) {
    throw Error('自然执行根与交接目录不匹配');
  }
  separate(root);
  if (git) {
    const [, common, head, entry] = git;
    if (entry !== project) throw Error('项目入口与确认的正本路径不匹配');
    const admin = parentMode && checkParent(associatedRoot, root, common, parentMode[2]);
    const inspector = path.join(spe, 'supporting-library/automation/inspect-git.mjs');
    const report = JSON.parse(execFileSync(process.execPath, [inspector, root, head], { encoding: 'utf8' }));
    if (report.root !== root || report.kind === 'bare' || report.commonDir !== common || report.head.oid !== head) {
      throw Error('仓库身份或基线不匹配');
    }
    separate(report.commonDir);
    separate(report.gitDir);
    for (const tree of report.worktrees) separate(tree.path);
    if (parentMode) {
      const ref = parentMode[2];
      const registered = report.worktrees.find(tree => path.normalize(tree.path) === root);
      if (report.kind !== 'linked-worktree' || report.gitDir !== admin || report.head.ref !== ref ||
          !report.worktrees.some(tree => tree.bare && path.normalize(tree.path) === common) ||
          !registered || registered.prunable || registered.ref !== ref || registered.oid !== head) {
        throw Error('裸仓登记、工作树、分支或提交不匹配');
      }
    }
  } else outsideRepository(root);

  checkProjectPath(root, project);
  const contents = readFileSync(project);
  if (!contents.toString('utf8').trim()) throw Error('正本为空');
  if (createHash('sha256').update(contents).digest('hex') !== digest) throw Error('正本版本不匹配');
  console.log('本机目录与 PROJECT 内容匹配。另核实关联依据、适用远端、SPE 版本与授权。');
}

export function checkProjectPath(root, project) {
  if (!path.isAbsolute(project) || path.basename(project) !== 'PROJECT.md' ||
      path.normalize(project) !== project || !project.startsWith(root + path.sep)) {
    throw Error('须指定目标根内的 PROJECT.md 规范绝对路径');
  }
  // Reject a redirected component before reading through it.
  let current = root;
  for (const name of project.slice(root.length + 1).split(path.sep)) {
    if (['.git', '.bare'].includes(name.toLowerCase())) throw Error('正本不能位于 Git 元数据目录');
    current = path.join(current, name);
    if (lstatSync(current).isSymbolicLink()) throw Error('正本路径含链接');
  }
  const info = lstatSync(project);
  if (realpathSync.native(project) !== project || !info.isFile() || (installedPlugin && info.nlink !== 1)) {
    throw Error('无法定位唯一正本文件');
  }
}

if (process.argv[1] && realpathSync.native(process.argv[1]) === realpathSync.native(fileURLToPath(import.meta.url))) {
  try {
    if (installedPlugin) {
      const { verifyPlugin } = await import('../../../automation/verify-spe-plugin.mjs');
      verifyPlugin(boundary, process.env.SPE_PLUGIN_MANIFEST_SHA256);
    }
    const args = process.argv.slice(2);
    if (args[0] === '--before') before(...args.slice(1));
    else handoff(...args);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
