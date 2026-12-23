import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { hostname } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const spe = realpathSync.native(fileURLToPath(new URL('../../../../', import.meta.url)));
const stat = name => lstatSync(name, { throwIfNoEntry: false });
const contains = (parent, child) => {
  const relative = path.relative(parent, child);
  return !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep);
};

function separate(root) {
  if (contains(spe, root) || contains(root, spe)) throw Error('目标与 SPE 重叠');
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
  const parent = path.dirname(actual);
  if (realpathSync.native(parent) !== parent || !lstatSync(parent).isDirectory()) throw Error('父目录重定向或无效');
  outsideRepository(parent);
  if (stat(actual) && (mode === '--policy' || realpathSync.native(actual) !== actual ||
      !lstatSync(actual).isDirectory() || readdirSync(actual).length)) throw Error('目的地已占用或重定向');
  console.log('新工作区位置匹配。仍须核实授权及其他写入位置。');
}

function handoff(host, root, project, digest, ...association) {
  const git = association[0] === '--git' ? association.splice(0, 4) : null;
  const direct = association.length === 1 && association[0] === '--direct';
  if (!digest || (!direct && association.length !== 2)) {
    throw Error('Usage: HOST ROOT PROJECT SHA256 [--git COMMON_DIR HEAD ENTRY] (CLIENT_HOST CLIENT_ROOT | --direct)');
  }
  if (host !== hostname() || (!direct && association[0] !== host)) throw Error('主机不匹配');
  if (!path.isAbsolute(root) || (!direct && association[1] !== root)) throw Error('关联目录不匹配或非绝对路径');
  if (realpathSync.native(process.cwd()) !== root) throw Error('执行根与交接目录不匹配');
  separate(root);
  if (git) {
    const [, common, head, entry] = git;
    if (entry !== project) throw Error('项目入口与确认的正本路径不匹配');
    const inspector = path.join(spe, 'supporting-library/automation/inspect-git.mjs');
    const report = JSON.parse(execFileSync(process.execPath, [inspector, root, head], { encoding: 'utf8' }));
    if (report.root !== root || report.kind === 'bare' || report.commonDir !== common || report.head.oid !== head ||
        contains(spe, report.commonDir) || contains(spe, report.gitDir) ||
        report.worktrees.some(tree => path.relative(spe, tree.path) === '')) throw Error('仓库身份或基线不匹配');
  } else outsideRepository(root);

  if (!path.isAbsolute(project) || path.basename(project) !== 'PROJECT.md' ||
      path.normalize(project) !== project || !project.startsWith(root + path.sep)) {
    throw Error('须指定目标根内的 PROJECT.md 规范绝对路径');
  }
  // Reject a redirected component before reading through it.
  let current = root;
  for (const name of project.slice(root.length + 1).split(path.sep)) {
    if (name.toLowerCase() === '.git') throw Error('正本不能位于 Git 元数据目录');
    current = path.join(current, name);
    if (lstatSync(current).isSymbolicLink()) throw Error('正本路径含链接');
  }
  if (realpathSync.native(project) !== project || !lstatSync(project).isFile()) throw Error('无法定位正本文件');
  const contents = readFileSync(project);
  if (!contents.toString('utf8').trim()) throw Error('正本为空');
  if (createHash('sha256').update(contents).digest('hex') !== digest) throw Error('正本版本不匹配');
  console.log('本机目录与 PROJECT 内容匹配。另核实关联依据、适用远端、SPE 版本与授权。');
}

try {
  const args = process.argv.slice(2);
  if (args[0] === '--before') before(...args.slice(1));
  else handoff(...args);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
