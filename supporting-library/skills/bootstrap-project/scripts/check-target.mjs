import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { hostname } from 'node:os';
import path from 'node:path';

// Compare the handoff with a fresh client observation and the actual execution root.
// This cannot discover client associations, approve work or validate a repository.
try {
  const [host, root, project, digest, ...association] = process.argv.slice(2);
  const direct = association.length === 1 && association[0] === '--direct';
  if (!digest || (!direct && association.length !== 2)) {
    throw Error('Usage: node check-target.mjs HOST ROOT PROJECT SHA256 (CLIENT_HOST CLIENT_ROOT | --direct)');
  }
  if (host !== hostname() || (!direct && association[0] !== host)) throw Error('主机不匹配');
  if (!path.isAbsolute(root) || (!direct && association[1] !== root)) throw Error('关联目录不匹配或非绝对路径');
  if (realpathSync.native(process.cwd()) !== root) throw Error('执行根与交接目录不匹配');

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
  console.log('本机目录与 PROJECT 内容匹配。另核实关联依据、仓库身份、SPE 版本与授权。');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
