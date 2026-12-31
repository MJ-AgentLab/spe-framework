import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { appendFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const checker = fileURLToPath(new URL('../supporting-library/automation/check-docs.mjs', import.meta.url))
const skill = new URL('../supporting-library/skills/execute-task/SKILL.md', import.meta.url)
const standard = '../../../standards/documentation/local-assets.md'
const read = file => readFileSync(file, 'utf8')
const rules = read(new URL(standard, skill)).replaceAll('\r\n', '\n')
const example = rules.match(/^```markdown\n([\s\S]*?)^```$/m)?.[1]
assert.ok(example, '本地资产规则应包含可复验的项目导航示例')

function project(t) {
  const temp = realpathSync.native(tmpdir())
  const home = mkdtempSync(path.join(temp, 'spe-dmg-'))
  t.after(() => {
    assert.equal(realpathSync.native(home), home)
    assert.equal(path.dirname(home), temp)
    rmSync(home, { recursive: true, force: true })
  })
  const env = {
    HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, GIT_CONFIG_NOSYSTEM: '1', GIT_ATTR_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: path.join(home, 'empty'), GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0',
    GIT_AUTHOR_NAME: 'Fixture', GIT_COMMITTER_NAME: 'Fixture',
    GIT_AUTHOR_EMAIL: 'fixture@example.invalid', GIT_COMMITTER_EMAIL: 'fixture@example.invalid',
  }
  const marker = randomUUID()
  function run(cwd, program, ...args) {
    const { error, status, stdout, stderr } = spawnSync(program, args, { cwd, env, encoding: 'utf8', timeout: 15000 })
    if (error) throw error
    assert.ok(!stdout.includes(marker) && !stderr.includes(marker), '合成私有标记进入输出')
    return { status, stdout, stderr }
  }
  function git(cwd, ...args) {
    const result = run(cwd, 'git', ...args)
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.trimEnd().replaceAll('\r\n', '\n')
  }
  const root = path.join(home, 'report')
  git(home, 'init', '-q', '--template=', root)
  const files = {
    'README.md': example,
    '.gitignore': '.env*\n',
    'config/report.example.json': '{"title":""}\n',
    'scripts/check-example.mjs': `import { readFileSync } from 'node:fs'
      if (JSON.parse(readFileSync('config/report.example.json', 'utf8')).title !== '') process.exitCode = 1`,
    'scripts/check-local.mjs': `import { openSync, readFileSync, fstatSync, closeSync } from 'node:fs'
      const file = process.env.REPORT_CONFIG
      if (!file) process.exit(2)
      let fd
      try { fd = openSync(file, 'r') } catch (error) {
        if (error.code === 'ENOENT') process.exit(3)
        throw error
      }
      try {
        const { dev, ino, nlink } = fstatSync(fd, { bigint: true })
        // 本夹具只核准了一个名称，其他名称的授权及隔离未证实，暂停读取。
        if (nlink > 1n) process.exitCode = 5
        else if (readFileSync(fd, 'utf8') !== 'format=csv') process.exitCode = 4
        else console.log(dev + '/' + ino)
      } finally { closeSync(fd) }`,
    'src/report.mjs': "export const title = value => value || 'Report'",
    'tests/report.test.mjs': `import { title } from '../src/report.mjs'
      import assert from 'node:assert/strict'
      assert.equal(title(''), 'Report')`,
  }
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(root, name)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, text, { flag: 'wx' })
  }
  assert.match(git(root, 'check-ignore', '-v', '--no-index', '--', '.env'), /^\.gitignore:1:\.env\*\t\.env$/)
  writeFileSync(path.join(root, '.env'), 'PRIVATE=' + marker, { flag: 'wx' })
  git(root, 'add', '.')
  assert.deepEqual(git(root, 'ls-files').split('\n'), Object.keys(files).sort())
  git(root, 'commit', '-qm', 'local report')
  return { home, root, run, git, env }
}

test('AC03 · 从执行入口取用导航示例，核对真实脚本、源码、测试和 Git 排除', t => {
  assert.ok(read(skill).includes('](' + standard + ')'))
  const { root, run } = project(t)
  assert.match(example, /`node scripts\/check-example\.mjs`/)
  assert.equal(run(root, process.execPath, 'scripts/check-example.mjs').status, 0)
  assert.equal(run(root, process.execPath, 'tests/report.test.mjs').status, 0)
  writeFileSync(path.join(root, 'config/report.example.json'), '{}')
  assert.equal(run(root, process.execPath, 'scripts/check-example.mjs').status, 1)
})

test('LCG · 两树加载同一份合成配置，区分副本和三种失败，回收后仍能加载', t => {
  const { home, root, run, git, env } = project(t)
  const task = path.join(home, 'feature', 'trial')
  git(root, 'worktree', 'add', '-q', '--detach', task)
  const dir = path.join(home, 'report-local-config')
  mkdirSync(dir)
  const source = path.join(dir, 'report.conf')
  const copy = path.join(dir, 'copy.conf')
  const invalid = path.join(dir, 'invalid.conf')
  for (const file of [source, copy]) writeFileSync(file, 'format=csv', { flag: 'wx' })
  writeFileSync(invalid, 'invalid', { flag: 'wx' })

  // 仅在合成夹具中比对实际读取的文件句柄。不同来源即使内容相同也不能混用。
  const { dev, ino } = statSync(source, { bigint: true })
  const expected = dev + '/' + ino
  function load(tree, file, status = 0) {
    if (file) env.REPORT_CONFIG = file
    else delete env.REPORT_CONFIG
    const result = run(tree, process.execPath, 'scripts/check-local.mjs')
    assert.equal(result.status, status)
    assert.equal(result.stderr, '')
    if (status) assert.equal(result.stdout, '')
    return result.stdout.trim()
  }
  assert.match(rules, /REPORT_CONFIG.*node scripts\/check-local\.mjs/)
  for (const tree of [root, task]) {
    assert.equal(load(tree, source), expected)
    assert.notEqual(load(tree, copy), expected)
    load(tree, undefined, 2)
    load(tree, path.join(dir, 'missing.conf'), 3)
    load(tree, invalid, 4)
    assert.equal(git(tree, 'status', '--porcelain'), '')
  }
  assert.equal(realpathSync.native(task), task)
  git(root, 'worktree', 'remove', task)
  assert.equal(existsSync(task), false)
  assert.equal(load(root, source), expected)
})

test('LCG · 工作树中的硬链接与树外配置身份相同，仍须暂停读取', t => {
  const { home, root, run, env } = project(t)
  const dir = path.join(home, 'report-local-config')
  mkdirSync(dir)
  const source = path.join(dir, 'report.conf')
  const alias = path.join(root, 'report.conf')
  writeFileSync(source, 'format=csv', { flag: 'wx' })
  env.REPORT_CONFIG = source
  const load = () => run(root, process.execPath, 'scripts/check-local.mjs')
  const first = load()
  assert.equal(first.status, 0)
  linkSync(source, alias)
  const { dev, ino } = statSync(alias, { bigint: true })
  assert.equal(dev + '/' + ino, first.stdout.trim())
  assert.deepEqual(load(), { status: 5, stdout: '', stderr: '' })
})

// 用合成材料演练手工记录，实际退出状态来自 Git 和 check-docs。Agent 行为另行独验。
test('AC04–06 · 两个版本分别保留断链和修复结果，回收任务树前后按批次读回', t => {
  const { home, root, run, git } = project(t)
  const task = path.join(home, 'task')
  git(root, 'worktree', 'add', '-q', '-b', 'trial', task)
  assert.equal(existsSync(path.join(task, '.env')), false)
  assert.equal(git(task, 'check-ignore', '--', '.env'), '.env')
  const taskRecord = path.join(home, 'R17.txt')
  const base = path.join(home, 'project-artifacts', 'R17', 'local')
  mkdirSync(base, { recursive: true })
  const observed = new Map()
  for (const batch of ['run-01', 'run-02']) {
    const broken = batch === 'run-01'
    const entry = broken ? example.replace('config/report.example.json', 'config/missing.json') : example
    writeFileSync(path.join(task, 'README.md'), entry)
    git(task, 'commit', '-qm', batch, '--', 'README.md')
    const dir = path.join(base, batch)
    mkdirSync(dir)
    const file = path.join(dir, 'index.json')
    const index = {
      repository: 'report', commit: git(task, 'rev-parse', 'HEAD'), work: 'R17', environment: 'local', batch,
      time: new Date().toISOString(), owner: 'Fixture', command: 'check-docs.mjs . README.md',
      previous: broken ? null : 'run-01', scope: 'local links only', evidence: 'evidence/check.json',
    }
    writeFileSync(file, JSON.stringify(index), { flag: 'wx' })
    appendFileSync(taskRecord, `project-artifacts/R17/local/${batch}/index.json\n`)
    const result = run(task, process.execPath, checker, '.', 'README.md')
    assert.equal(result.status, broken ? 1 : 0, result.stderr)
    if (broken) assert.match(result.stderr, /README\.md:\d+: config\/missing\.json/)
    else assert.match(result.stdout, /local_links_ok=4 .*errors=0/)
    mkdirSync(path.join(dir, 'evidence'))
    writeFileSync(path.join(dir, index.evidence), JSON.stringify(result), { flag: 'wx' })
    writeFileSync(file, JSON.stringify({ ...index, exit: result.status }))
    observed.set(batch, { entry, result })
    assert.throws(() => mkdirSync(dir), { code: 'EEXIST' })
  }

  const first = path.join(base, 'run-01')
  mkdirSync(path.join(first, 'temp'))
  writeFileSync(path.join(first, 'temp', 'once.mjs'), '// disposable experiment')
  writeFileSync(path.join(first, 'temp', 'run.log'), 'local replay')
  assert.equal(git(task, 'status', '--porcelain', '--ignored'), '')
  assert.equal(git(root, 'status', '--porcelain'), '')
  const outside = run(root, process.execPath, checker, '.', '../project-artifacts/R17/local/run-01/index.json')
  assert.equal(outside.status, 1)
  assert.match(outside.stderr, /path leaves the root/)

  function verifyFromRetainedTree() {
    const refs = read(taskRecord).trimEnd().split('\n')
    assert.ok(rules.includes(refs[0]))
    assert.equal(new Set(refs).size, 2)
    for (const ref of refs) {
      const file = path.resolve(root, '..', ref)
      const dir = path.dirname(file)
      assert.equal(realpathSync.native(file), path.join(base, path.basename(dir), 'index.json'))
      const index = JSON.parse(read(file))
      assert.equal(index.batch, path.basename(dir))
      const { entry, result } = observed.get(index.batch)
      assert.equal(git(root, 'show', index.commit + ':README.md'), entry.trimEnd())
      assert.equal(index.exit, result.status)
      const evidence = path.join(dir, index.evidence)
      assert.equal(realpathSync.native(evidence), path.join(dir, 'evidence', 'check.json'))
      assert.deepEqual(JSON.parse(read(evidence)), result)
    }
  }
  verifyFromRetainedTree()
  assert.equal(realpathSync.native(task), path.join(home, 'task'))
  git(root, 'worktree', 'remove', task)
  assert.equal(existsSync(task), false)
  verifyFromRetainedTree()
})
