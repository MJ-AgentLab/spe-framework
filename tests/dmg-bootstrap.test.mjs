import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { hostname, tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const spe = realpathSync.native(fileURLToPath(new URL('../', import.meta.url)))
const bootstrap = path.join(spe, 'supporting-library/skills/bootstrap-project')
const draft = path.join(bootstrap, 'scripts/draft.mjs')
const check = path.join(bootstrap, 'scripts/check-target.mjs')
const checker = path.join(spe, 'supporting-library/automation/check-docs.mjs')
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
const guide = read(path.join(bootstrap, 'SKILL.md'))
const navigation = guide.match(/^```markdown\n([\s\S]*?)^```$/m)?.[1]
assert.ok(navigation, '需要可直接填写的 AGENTS 示例')

function fixture(t) {
  const temp = realpathSync.native(tmpdir())
  const home = mkdtempSync(path.join(temp, 'spe-dmg-bootstrap-'))
  t.after(() => {
    assert.equal(realpathSync.native(home), home)
    assert.equal(path.dirname(home), temp)
    rmSync(home, { recursive: true, force: true })
  })
  const root = path.join(home, 'local project')
  mkdirSync(root)
  const env = {
    PATH: process.env.PATH, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home,
    GIT_CONFIG_NOSYSTEM: '1', GIT_ATTR_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(home, 'empty'),
    GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0',
  }
  function run(program, args, failure) {
    const result = spawnSync(program, args, { cwd: root, env, encoding: 'utf8', timeout: 15000 })
    if (result.error) throw result.error
    assert.equal(result.status, failure ? 1 : 0, result.stderr)
    if (failure) assert.match(result.stderr, failure)
    return result.stdout
  }
  const git = (...args) => run('git', args).trimEnd().replaceAll('\r\n', '\n')
  const node = (script, args, failure) => run(process.execPath, [script, ...args], failure)
  const revision = git('-C', spe, 'rev-parse', 'HEAD')
  return { root, git, node, revision }
}

test('16 组托管、布局、治理与分支模型选择只起草，保留显式参数和 SPE 来源', t => {
  const { root, node, revision } = fixture(t)
  for (const hosting of ['local', 'github']) for (const workspace of ['clone', 'bare']) {
    for (const governance of ['basic', 'full']) for (const model of ['github-flow', 'git-flow']) {
      const choices = { hosting, workspace, governance, model }
      const args = Object.entries(choices).map(([name, value]) => name + '=' + value)
      const selection = JSON.parse(node(draft, ['questions', ...args]))
      assert.deepEqual(selection.questions, [])
      assert.deepEqual(selection.answers, choices)
      const text = node(draft, ['draft', ...args])
      assert.ok(text.includes('/tree/' + revision))
      const policy = text.split('\n').find(line => line.startsWith('**治理参数**'))
      assert.deepEqual(JSON.parse(policy.split('`')[1]), { hosting, governance, model })
    }
  }
  assert.deepEqual(readdirSync(root), [])
})

// 按示例手工填入导航。只运行已有的核对与引用检查命令，目标 Agent 的判断由实例试用验证。
for (const separate of [false, true]) {
  test(`目标接续 · ${separate ? 'PROJECT 原指针' : '手写登记表'}、SMG 引用和局部约定`, t => {
    const { root, git, node, revision } = fixture(t)
    const docs = path.join(root, 'docs')
    const project = path.join(docs, 'PROJECT.md')
    const agents = path.join(root, 'AGENTS.md')
    const entry = '[项目定义](docs/PROJECT.md)\n'
    const localRule = '# 本地约定\n只使用合成样本。\n'
    const link = separate ? 'PROJECT.md#授权依据' : '#授权依据'
    const table = [
      '| 资源别名 | 类型 | 环境 | 用途 | 负责方 | 必要参数清单（仅名称） | 配置正本引用 | 凭据说明引用 | 登记状态 |',
      '|---|---|---|---|---|---|---|---|---|',
      `| SERVER-A | Linux 服务器 | 测试 | 演示 | 维护者 | 地址或位置引用、端口或服务标识、连接方式说明 | 待补 | [SMG 授权依据](${link}) | 待填写 |`,
    ].join('\n')
    const original = [
      '# 报表示例', '保留手写说明。', '### 远程资源登记', separate ? '[唯一登记](registry.md)' : table,
      '### 授权依据', 'SERVER-A 保持待核验，不连接。', '',
    ].join('\n\n')
    const digest = createHash('sha256').update(original).digest('hex')
    git('init', '-q', '--template=', '--initial-branch=main')
    mkdirSync(docs)
    writeFileSync(project, original)
    if (separate) writeFileSync(path.join(docs, 'registry.md'), table)
    writeFileSync(path.join(docs, 'CONSTITUTION.md'), '# 长期原则\n负责人决定授权与接受。\n')
    writeFileSync(path.join(root, 'README.md'), entry)
    writeFileSync(agents, localRule)
    git('add', 'docs', 'README.md', 'AGENTS.md')
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'local baseline')
    const head = git('rev-parse', 'HEAD')
    const entryProject = path.resolve(root, read(path.join(root, 'README.md')).match(/\]\(([^)]+)\)/)[1])
    const handoff = [hostname(), root, project, digest, '--git', path.join(root, '.git'), head, entryProject, '--direct']
    node(check, handoff)

    const snippet = navigation.replace('〈SPE 完整提交〉', revision)
    appendFileSync(agents, '\n' + snippet)
    appendFileSync(path.join(root, 'README.md'), '[长期原则](docs/CONSTITUTION.md)\n')
    // 目标项目的 check-docs 不遍历根外材料，单独按目标入口给出的版本读取 SPE。
    const installed = read(agents)
    const pinned = installed.match(/`([0-9a-f]{40})`/)[1]
    assert.equal(pinned, revision)
    const paths = [...installed.matchAll(/`((?:supporting-library|standards)\/[^`]+)`/g)].map(m => m[1])
    assert.ok(paths.includes('standards/documentation/local-assets.md'))
    assert.ok(paths.includes('supporting-library/skills/execute-task/SKILL.md'))
    assert.ok(paths.includes('supporting-library/automation/check-docs.mjs'))
    const templates = paths.find(source => source.endsWith('/templates/'))
    const files = paths.filter(source => source !== templates)
    for (const name of ['CONSTITUTION.md', 'PROJECT.md', 'INTENT.md', 'DESIGN.md', 'PLAN.md']) {
      assert.ok(installed.includes('`' + name + '`'), name)
      files.push(templates + name)
    }
    for (const file of files) assert.ok(git('-C', spe, 'cat-file', 'blob', pinned + ':' + file), file)
    const inputs = [root, 'README.md', 'AGENTS.md']
    const baseline = node(checker, inputs)
    assert.match(baseline, separate ? /documents=5 / : /documents=4 /)
    const registry = separate ? path.join(docs, 'registry.md') : project
    const saved = readFileSync(registry)
    writeFileSync(registry, saved.toString().replace('#授权依据)', '#失效引用)'))
    node(check, handoff, separate ? undefined : /正本版本不匹配/)
    node(checker, inputs, /#失效引用.*heading not found/)
    writeFileSync(registry, saved)

    node(check, handoff)
    assert.equal(node(checker, inputs), baseline)
    assert.equal(read(agents), localRule + '\n' + snippet)
    assert.equal(read(project), original)
    if (separate) assert.equal(read(registry), table)
    assert.equal(git('status', '--porcelain', '--untracked-files=all'), ' M AGENTS.md\n M README.md')
  })
}
