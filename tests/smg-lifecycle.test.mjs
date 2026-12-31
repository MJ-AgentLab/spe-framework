import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const skills = 'supporting-library/skills/';
const example = read('supporting-library/examples/secrets-management/README.md');
const draft = fileURLToPath(new URL('../' + skills + 'bootstrap-project/scripts/draft.mjs', import.meta.url));

function block(language) {
  const parts = example.split('```' + language + '\n');
  assert.equal(parts.length, 2, language);
  return parts[1].split('```')[0];
}

// Never pass the synthetic content as an argument or include raw output in diagnostics.
function fixture(t) {
  const temp = realpathSync.native(tmpdir());
  const home = mkdtempSync(path.join(temp, 'spe-smg-'));
  t.after(() => {
    assert.equal(path.dirname(realpathSync.native(home)), temp);
    rmSync(home, { recursive: true, force: true });
  });
  const root = path.join(home, 'project');
  mkdirSync(root);
  const env = {
    HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, GIT_CONFIG_NOSYSTEM: '1', GIT_ATTR_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: path.join(home, 'empty'), GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0',
  };
  const markers = new Set();
  function checked(text) {
    for (const marker of markers) {
      if (text.includes(marker)) throw Error('合成标记进入输出');
    }
    return text;
  }
  function run(cwd, program, args) {
    const result = spawnSync(program, args, { cwd, env, encoding: 'utf8', timeout: 15000 });
    checked(result.stderr ?? '');
    checked(result.stdout ?? '');
    assert.equal(result.status, 0, args[0] + ' 失败');
    return result.stdout.replaceAll('\r\n', '\n');
  }
  const git = (...args) => run(root, 'git', args);
  const write = (name, text) => writeFileSync(path.join(root, name), text, { flag: 'wx' });
  function synthetic(name, cwd = root) {
    const marker = randomUUID();
    assert.ok(!markers.has(marker));
    markers.add(marker);
    const content = 'REPORT_DB=' + marker + '\n';
    assert.throws(() => checked(content), /合成标记进入输出/);
    writeFileSync(path.join(cwd, name), content, { flag: 'wx' });
  }
  const commit = () => git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'fixture');
  git('init', '-q', '--template=');
  return { root, git, run, write, synthetic, commit, checked };
}

test('V03 · Intake 与执行入口指向同一规则，区分本次需求、建议与停用', () => {
  const intake = read(skills + 'intake-requirement/SKILL.md');
  const execute = read(skills + 'execute-task/SKILL.md');
  for (const entry of [intake, execute, example]) {
    assert.ok(entry.includes('](../../../standards/execution/secrets-management.md)'));
  }
  assert.match(intake, /已确认.*适用.*本次操作.*未确认建议.*不预配/);
  assert.match(execute, /PROJECT.*唯一说明.*环境.*目标动作.*通道.*复用/);
  assert.match(execute, /。停用时解除对应凭证要求并标为不适用，保留无关项。/);
  assert.match(example, /未确认建议.*通知 API.*不配置/);
  assert.match(example, /模拟核验.*待配置.*权限不足.*实际访问仍待核验/);
  assert.match(example, /测试环境.*不覆盖生产环境.*写入操作.*通道/);
});

test('V03–04 · 模拟报表库新增和停用，同版本草稿续写保留唯一说明和无关事实', t => {
  const { root, run, write, synthetic, checked } = fixture(t);
  const render = (...args) => run(root, process.execPath, [draft, 'draft', ...args]);
  synthetic('.env');
  const initial = render('hosting=local', 'workspace=clone', 'governance=basic');
  const heading = '### 授权依据\n';
  assert.equal(initial.split(heading).length, 2);
  const table = example.split('\n\n').find(section => section.startsWith('| 资源 |'));
  const [header, divider, local, active, ...extra] = table.split('\n');
  const retired = block('markdown').trim();
  assert.equal(extra.length, 0);
  assert.ok([header, divider, local, active, retired].every(line => line.split('|').length === 12));
  assert.match(local, /本地 Git.*提交归属.*就绪/);
  assert.match(active, /报表库.*汇总查询.*测试环境.*应用连接.*REPORT_DB.*仅读汇总视图 \| 待核验 \|.*访问未验/);
  assert.ok(retired.startsWith(active.split('应用连接')[0]));
  assert.match(retired, /已停用.*不适用.*无需配置/);
  assert.doesNotMatch(retired, /REPORT_DB/);

  // Replay the documented manual edits, then exercise the actual --resume boundary.
  const base = [header, divider, local].join('\n');
  let project = initial.replace(heading, heading + '\n' + base + '\n');
  for (const [step, row, previous, governance] of [
    ['add', active, local, 'full'], ['stop', retired, active, 'basic'],
  ]) {
    project = project.replace(previous, step === 'add' ? local + '\n' + row : row);
    const file = step + '.md';
    write(file, checked(project));
    const next = render('--resume', file, 'governance=' + governance);
    assert.ok(next.includes('governance=' + governance));
    assert.ok(next.slice(next.indexOf(heading)) === project.slice(project.indexOf(heading)));
    assert.ok(next.includes(base + '\n' + row));
    assert.equal(next.split('| 报表库 |').length, 2);
    assert.equal(next.split('| 本地 Git |').length, 2);
    project = next;
  }
  assert.ok(!project.includes('REPORT_DB'));
});

test('V05 · 真实 Git 常规暂存只收空值示例和规则，新工作树独立排除个人文件', t => {
  const { root, git, run, write, synthetic, commit } = fixture(t);
  const template = block('dotenv');
  assert.ok(template === 'REPORT_DB=\n');
  write('.env.example', template);
  write('.gitignore', block('gitignore'));
  mkdirSync(path.join(root, 'app'));
  const privateFiles = ['.env', '.env.local', '.env.bak', '.env~', '.env.example.bak', 'app/.env.personal'];
  for (const name of privateFiles) synthetic(name);
  git('add', '.');
  assert.equal(git('ls-files'), '.env.example\n.gitignore\n');
  assert.equal(git('diff', '--cached', '--name-only'), '.env.example\n.gitignore\n');
  assert.ok(git('show', ':.env.example') === template);
  const sources = git('check-ignore', '-v', '--no-index', '--', ...privateFiles, '.env.example');
  assert.deepEqual(sources.trimEnd().split('\n'), [
    ...privateFiles.map(name => '.gitignore:1:.env*\t' + name),
    '.gitignore:2:!/.env.example\t.env.example',
  ]);
  commit();
  const other = path.join(root, '..', 'other');
  git('worktree', 'add', '-q', '--detach', other);
  for (const name of privateFiles) assert.ok(!existsSync(path.join(other, name)));
  mkdirSync(path.join(other, 'app'));
  for (const name of privateFiles) synthetic(name, other);
  run(other, 'git', ['add', '.']);
  assert.equal(run(other, 'git', ['check-ignore', '-v', '--no-index', '--', ...privateFiles, '.env.example']), sources);
  assert.equal(run(other, 'git', ['ls-files', '--', ...privateFiles, '.env.example']), '.env.example\n');
  assert.equal(run(other, 'git', ['diff', '--cached', '--name-only']), '');
});

test('V05 · 真实 Git 反例，先跟踪的合成 .env 命中规则仍留在索引中', t => {
  const { git, write, synthetic, commit } = fixture(t);
  synthetic('.env');
  git('add', '.env');
  commit();
  write('.gitignore', block('gitignore'));
  git('add', '.');
  assert.equal(git('check-ignore', '-v', '--no-index', '--', '.env'), '.gitignore:1:.env*\t.env\n');
  assert.equal(git('ls-files', '--', '.env'), '.env\n');
  assert.equal(git('diff', '--cached', '--name-only'), '.gitignore\n');
  assert.match(example, /已在索引中.*停止相关提交与共享/);
});
