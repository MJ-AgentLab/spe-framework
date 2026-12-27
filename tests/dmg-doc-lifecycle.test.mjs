import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const checker = fileURLToPath(new URL('../supporting-library/automation/check-docs.mjs', import.meta.url))

// 按模板中的提示顺序试填。任务分流和模拟决定是样例输入，测试只核对成文后的引用、差异与历史。
function fill(name, ...answers) {
  const template = readFileSync(new URL(`../supporting-library/templates/${name}.md`, import.meta.url), 'utf8')
  const text = template.replaceAll('\r\n', '\n').replace(/〈[^〉]+〉/g, prompt => {
    assert.ok(answers.length, `${name} 缺少试填内容 ${prompt}`)
    return answers.shift()
  })
  assert.deepEqual(answers, [], name)
  return text
}

function isolatedProject(t) {
  const temp = realpathSync.native(tmpdir())
  const root = mkdtempSync(path.join(temp, 'spe-dmg-docs-'))
  t.after(() => {
    assert.equal(realpathSync.native(root), root)
    assert.equal(path.dirname(root), temp)
    rmSync(root, { recursive: true, force: true })
  })
  const env = {
    HOME: root, USERPROFILE: root, GIT_CONFIG_NOSYSTEM: '1', GIT_ATTR_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: path.join(root, 'empty'), GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0',
  }
  const options = { cwd: root, encoding: 'utf8', env, timeout: 15000, windowsHide: true }
  const git = (...args) => execFileSync('git', args, options)
  const save = message => {
    git('add', '--', '.')
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', message)
    return git('rev-parse', 'HEAD').trim()
  }
  const write = (name, body) => {
    const file = path.join(root, name)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, body)
  }
  const check = (...entries) => spawnSync(process.execPath, [checker, root, 'AGENTS.md', ...entries], options)
  const reachable = (count, ...entries) => {
    const result = check(...entries)
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout.split(' ')[0], `documents=${count}`)
  }

  git('init', '-q', '--template=')
  return { root, git, save, write, check, reachable }
}

test('离线词表 · 从项目入口检查试填模板，按提交和原路径恢复改订前的方案与宪法', t => {
  const { root, git, save, write, check, reachable } = isolatedProject(t)
  const constitution = 'docs/CONSTITUTION.md'
  const project = 'docs/PROJECT.md'
  const intake = 'docs/terms/INTENT.md'
  const work = 'plans/LEX-export'
  const design = `${work}/DESIGN.md`
  const plan = `${work}/PLAN.md`
  const agents = `先读[工程宪法](${constitution})和[本期范围](${project})。见[任务](TASKS.md)。\n`
  const simple = '# 本地任务\n决定的时间与版本以登记该项的提交为准。\n\n' +
    '- G1 · 项目负责人批准本仓库工程宪法，授权本地编辑。\n' +
    '- T1 · 把词条入口改为“词条表”。修改后从项目定义打开词表，核对标题。\n'
  const charter = fill('CONSTITUTION', '离线词表', '仅本仓库，已生效，见[决定](../TASKS.md)',
    '[项目定义](PROJECT.md)', '项目负责人决定范围与风险取舍。', '本地操作以负责人在任务中的授权为准。',
    '项目负责人在任务中签收交付。', 'QV · [词表校对规则](quality.md)', '项目负责人')
  write('AGENTS.md', agents)
  write('TASKS.md', simple)
  write(constitution, charter)
  write(project, '# 词表 v1\n本期仅维护[词条表](terms/list.md#词条表)。\n')
  write('docs/quality.md', '# 词表校对\n逐项对照词条和释义。\n')
  write('docs/terms/list.md', '# 词条表\n湖 — 内陆水体。\n')
  reachable(6)
  const first = save('G1 and T1')

  const request = '# 导出需求\n[项目](../PROJECT.md)需离线导出全部词条，释义保持原文。\n'
  const tasks = simple + `- T1 · 标题链接检查通过。G1、T1 的版本见 ${first}。\n` +
    `- LEX · 负责人批准[需求](${intake})、[方案](${design})和[计划](${plan})的第一版。\n`
  const proposal = fill('DESIGN', '词条导出', 'LEX v1 已确认，见[任务](../../TASKS.md)',
    '[原意 v1](../../docs/terms/INTENT.md)，遵守[校对规则](../../docs/quality.md)',
    '只导出本地词表，选用逐行文本以方便阅读。', '每行输出一个词条和释义，写入失败时报告错误。',
    '多行释义可能被误分行，需约定转义。', '比较导出前后的词条数与原文，加入含换行符的释义。',
    '范围和格式见任务决定，执行见[计划](PLAN.md)。')
  const schedule = fill('PLAN', '词条导出', 'LEX v1 执行中，见[进度](../../TASKS.md)',
    '只验证[需求 v1](../../docs/terms/INTENT.md)的离线导出，采用任务中已确认的[方案](DESIGN.md#验收策略)版本。',
    '导出样本', '任务已授权本地写入', '开发者导出词表', '校对员回读原文一致',
    '校对员比对空表、单词和多行释义，在任务中附结果。', '不一致则留存样本，修复后由校对员复测。',
    '按[职责](../../docs/CONSTITUTION.md#决策与授权)签收，核实校对规则是否受影响，余项和证据留在任务中。',
    '按任务决定采用本版。')
  write(intake, request)
  write('TASKS.md', tasks)
  write(design, proposal)
  write(plan, schedule)
  const scope = '维护[词条表](terms/list.md#词条表)，新增[导出](terms/INTENT.md)。'
  write(project, `# 词表 v2\n${scope}本期还包括打印预览。\n`)
  reachable(9)
  const accepted = save('LEX v1')

  write(project, `# 词表 v2 修订\n${scope}打印预览延期。\n`)
  const scoped = save('负责人批准本期推迟打印预览')
  assert.equal(git('diff', '--name-only', accepted, scoped), project + '\n')
  assert.deepEqual(readFileSync(path.join(root, constitution)), Buffer.from(charter))

  const revision = proposal.replace('v1 已确认', 'v2 已确认')
    .replace('选用逐行文本以方便阅读', '改用 JSON 数组以保留换行符')
    .replace('每行输出一个词条和释义', '每个数组元素包含词条和释义')
    .replace('多行释义可能被误分行，需约定转义。', `原逐行方案可能拆散释义，前版见 ${accepted}:${design}。`)
  write(design, revision)
  write('TASKS.md', tasks + `- LEX #7 · 负责人批准方案 v2 改用 JSON，沿用需求与计划 v1。前版见 ${accepted}。\n`)
  const revised = save('LEX v2')
  assert.equal(git('diff', '--name-only', scoped, revised), `TASKS.md\n${design}\n`)
  assert.equal(git('show', `${revised}:${intake}`), request)

  const decision = `- G2 · 项目负责人批准将交付接受权移交给编辑。前版见 ${first}:${constitution}。`
  write('TASKS.md', git('show', `${revised}:TASKS.md`) + decision + '\n')
  write(constitution, charter.replace('项目负责人在任务中签收交付', '编辑在任务中签收交付'))
  const dependency = agents.replace(`(${constitution})`, `(${constitution}#交付接受)`)
  write('AGENTS.md', dependency)
  const broken = check()
  assert.equal(broken.status, 1)
  assert.match(broken.stderr, /AGENTS\.md:1: docs\/CONSTITUTION\.md#交付接受 — heading not found/)
  write('AGENTS.md', dependency.replace('#交付接受', '#决策与授权'))
  reachable(9)
  const latest = save('G2')
  assert.equal(git('diff', '--name-only', revised, latest), `AGENTS.md\nTASKS.md\n${constitution}\n`)
  // 从本例交接材料中的实际引用取回前版，不借用试填时保存在变量中的提交号。
  for (const [source, original] of [[design, proposal], ['TASKS.md', charter]]) {
    const ref = git('show', `${latest}:${source}`).match(/[0-9a-f]{40,64}:[\w./-]+\.md/)
    assert.ok(ref, source)
    assert.equal(git('show', ref[0]), original)
  }
})

// 两条手工维护路径都从虚拟项目原文开始。编辑是试用输入，查重和取舍仍由维护者负责。
for (const separate of [false, true]) {
  test(`离线词表 · ${separate ? '专用登记正本' : 'PROJECT 手写表'}的版本改订与 SMG 引用`, t => {
    const { root, git, save, write, check, reachable } = isolatedProject(t)
    const project = 'docs/PROJECT.md'
    const registry = separate ? 'docs/resources.md' : project
    const template = readFileSync(new URL('../supporting-library/templates/PROJECT.md', import.meta.url), 'utf8')
    const example = template.replaceAll('\r\n', '\n').split('\n\n').find(block => block.startsWith('| 资源别名 |'))
    const table = example.replace('〈如 SERVER-A〉', 'SERVER-A').replace('〈如 DB-B〉', 'DB-B')
      .replaceAll('〈测试〉', '测试').replaceAll('〈维护者〉', '编辑')
      .replace('〈运行测试〉', '校对词表').replace('〈保存测试数据〉', '保存样本')
      .replaceAll('](#授权依据)', separate ? '](PROJECT.md#授权依据)' : '](#授权依据)')
    const smg = '### 授权依据\n\n仅虚拟登记。见[无值说明](access.md#操作边界)。'
    const body = separate ? '[唯一登记表](resources.md#词表资源)' : table
    const original = '# 离线词表\n\n本期导出词条。编辑对照原文逐条核对导出内容，由负责人签收。\n\n' +
      '负责人已限定使用本地合成数据。未决的远程用途不影响本期导出。\n\n' +
      `### 远程资源登记\n\n${body}\n\n${smg}\n\n## 手写约定\n\n校对中保留原书页码。\n`
    write('AGENTS.md', '只允许本地校对。\n')
    write('docs/access.md', '# 操作边界\n仅可离线编辑样本，无远程操作授权。\n')
    write(project, original)
    if (separate) write(registry, `# 词表资源\n\n${table}\n`)
    const first = save('负责人确认词表 v1，登记尚待补全')

    // PROJECT 先确认。再从目标项目接入宪法，保留已确认的全文和手写限制。
    const entry = '[本期定义](docs/PROJECT.md) · [治理](docs/CONSTITUTION.md)\n'
    write('README.md', '# 离线词表\n' + entry)
    write('AGENTS.md', git('show', `${first}:AGENTS.md`) + entry)
    write('docs/CONSTITUTION.md', '# 项目宪法\n由负责人确认范围和交付。\n')
    const count = separate ? 5 : 4
    reachable(count + 1, 'README.md')
    const attached = save('接入治理入口')
    const before = git('show', `${first}:${project}`)
    assert.deepEqual(readFileSync(path.join(root, project)), Buffer.from(before))
    write(project, before.replace('本期导出词条', '本期导出词条和释义'))
    const scoped = save('负责人确认 v2 纳入释义')
    assert.equal(git('diff', '--name-only', attached, scoped), project + '\n')
    const revised = git('show', `${scoped}:${project}`)
    assert.equal(revised.replace('本期导出词条和释义', '本期导出词条'), original)
    reachable(count)

    const saved = git('show', `${scoped}:${registry}`)
    const edited = saved.replace('| 保存样本 |', '| 保存校对样本 |')
    write(registry, edited.replace('#授权依据)', '#失效锚点)'))
    const broken = check()
    assert.equal(broken.status, 1)
    assert.match(broken.stderr, /#失效锚点 — heading not found/)
    write(registry, edited)
    reachable(count)
    const latest = save('仅改 DB-B 的登记用途')
    assert.equal(git('diff', '--name-only', scoped, latest), registry + '\n')
    assert.equal(git('show', `${latest}:${registry}`).replace('| 保存校对样本 |', '| 保存样本 |'), saved)
    for (const field of ['资源别名', 'SERVER-A', 'DB-B']) {
      assert.equal(git('grep', '-cF', `| ${field} |`, '--', '*.md'), `${registry}:1\n`)
    }
  })
}
