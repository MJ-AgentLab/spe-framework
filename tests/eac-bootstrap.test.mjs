import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { assetPlacement, changeChoice, describeChoices, fields, presets, resolveChoices } from '../supporting-library/skills/bootstrap-project/scripts/choices.js'
import { generateProject } from '../supporting-library/skills/bootstrap-project/scripts/project.js'

const spe = fileURLToPath(new URL('../', import.meta.url))
const script = path.join(spe, 'supporting-library/skills/bootstrap-project/scripts/draft.mjs')
const checker = path.join(spe, 'supporting-library/automation/check-docs.mjs')
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: spe, encoding: 'utf8' }).trim()
const local = ['hosting=local', 'workspace=clone', 'governance=basic']
const suggested = { assetStorage: 'local', rootAlias: null, confirmed: false }
const heading = '### 工程资产中心（EAC）'
const section = text => text.slice(text.indexOf(heading), text.indexOf('## 条件适用（C）'))
const read = file => readFileSync(file, 'utf8')

function placement(text) {
  const lines = text.split(/\r?\n/).filter(line => line.startsWith('**EAC 位置参数**'))
  assert.equal(lines.length, 1)
  assert.equal(text.split(heading).length, 2)
  return JSON.parse(lines[0].split('`')[1])
}

function fixture(t) {
  const temp = realpathSync.native(tmpdir())
  const cwd = mkdtempSync(path.join(temp, 'spe-eac-bootstrap-'))
  t.after(() => {
    assert.equal(realpathSync.native(cwd), cwd)
    assert.equal(path.dirname(cwd), temp)
    rmSync(cwd, { recursive: true })
  })
  const env = {
    PATH: process.env.PATH, HOME: cwd, USERPROFILE: cwd, GIT_CONFIG_GLOBAL: path.join(cwd, 'empty'),
    GIT_CONFIG_NOSYSTEM: '1', GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0',
  }
  function run(args, failure, entry = script) {
    const result = spawnSync(process.execPath, [entry, ...args], { cwd, env, encoding: 'utf8', timeout: 15000 })
    if (result.error) throw result.error
    assert.equal(result.status, failure ? 1 : 0, result.stderr)
    if (failure) {
      assert.equal(result.stdout, '')
      assert.match(result.stderr, failure)
      assert.doesNotMatch(result.stderr, /UNSAFE-EXAMPLE/)
    } else assert.equal(result.stderr, '')
    return result.stdout
  }
  return { cwd, file: path.join(cwd, 'PROJECT.md'), run,
    ask: (...args) => JSON.parse(run(['questions', ...args])), draft: (...args) => run(['draft', ...args]) }
}

test('AC01 · 资源与环境只选位置，旧选择和预设反复解析仍未确认', () => {
  const field = fields.find(f => f.id === 'assetStorage')
  assert.equal(field.step, 4)
  assert.equal(field.multiple, false)
  assert.deepEqual(field.when, {})
  assert.deepEqual(field.options.map(([id]) => id), ['local', 'remote'])
  assert.deepEqual(assetPlacement(suggested), suggested)
  for (const { choices } of presets) {
    const legacy = resolveChoices(resolveChoices(choices))
    assert.ok(!Object.hasOwn(legacy, 'assetStorage'))
    assert.deepEqual(placement(generateProject(legacy, head)), suggested)
    const explicit = changeChoice(legacy, field, 'local')
    assert.deepEqual(placement(generateProject(explicit, head)), { ...suggested, confirmed: true })
    const remote = resolveChoices({ ...legacy, assetStorage: 'remote', rootAlias: 'REMOTE-A' })
    assert.deepEqual(placement(generateProject(remote, head, legacy)), suggested)
    assert.equal(describeChoices(remote, legacy).find(f => f.id === field.id).status, '建议（待确认）')
    assert.deepEqual(changeChoice(remote, field, 'local'), explicit)
    assert.deepEqual(changeChoice(remote, field, 'remote'), remote)
  }
})

test('AC01 · 根别名以字母或数字开头，保留大小写，长度限 1–64', () => {
  for (const rootAlias of ['A', '0', '0_a-B', 'A' + '9'.repeat(63)]) {
    const input = { assetStorage: 'remote', rootAlias }
    assert.deepEqual(assetPlacement(input), { ...input, confirmed: true })
    assert.equal(resolveChoices(input).rootAlias, rootAlias)
  }
  for (const rootAlias of ['', '_a', '-b', 'a.b', 'A ', 'A\n', '中', ['A'], 7, '1'.repeat(65)]) {
    assert.throws(() => assetPlacement({ assetStorage: 'local', rootAlias }), /安全别名/)
  }
})

test('AC01 · 实际入口区分 Local 建议和确认，无额外访问提示或磁盘写入', t => {
  const { cwd, ask, draft, run } = fixture(t)
  for (const workspace of ['clone', 'bare']) {
    const axes = [...local, 'workspace=' + workspace]
    const state = ask(...axes)
    const item = state.fields.find(f => f.id === 'assetStorage')
    assert.equal(item.selected, 'local')
    assert.equal(item.status, '建议（待确认）')
    assert.deepEqual(state.placement, suggested)
    assert.equal(state.answers.assetStorage, undefined)
    const initial = draft(...axes)
    assert.ok(initial.includes('[SPE 提交 ' + head + ']'))
    assert.deepEqual(placement(initial), suggested)
    assert.doesNotMatch(initial.match(/^\*\*续写参数\*\*.+/m)[0], /assetStorage|rootAlias/)
    assert.match(section(initial), /建议 Local.*待确认/)
    assert.match(section(initial), workspace === 'clone' ? /同级 .*<project>-assets/ : /项目级 .*_engineering-assets/)
    const args = [...axes, 'assetStorage=local', 'rootAlias=ARCH-A']
    const confirmed = ask(...args)
    assert.deepEqual(confirmed.placement, { assetStorage: 'local', rootAlias: 'ARCH-A', confirmed: true })
    assert.deepEqual(confirmed.accessHints, {})
    const md = draft(...args)
    assert.deepEqual(placement(md), confirmed.placement)
    assert.match(section(md), /已选择 Local/)
    assert.match(section(md), /权限.*预算.*余量.*未确认前不写入/)
    assert.doesNotMatch(section(md), /Runner|服务器|SMG|RRG|[A-Z]:[\\/]/)
  }
  run(['questions', ...local, 'assetStorage=local,remote'], /不可组合/)
  run(['draft', ...local, 'assetStorage=no'], /可选值/)
  run(['draft', ...local, 'rootAlias=ARCH-A'], /先明确选择/)
  for (const alias of ['../UNSAFE-EXAMPLE', 'C:\\UNSAFE-EXAMPLE', 'https://UNSAFE-EXAMPLE', '_a', '-a', 'a,b', 'a'.repeat(65)]) {
    run(['draft', ...local, 'assetStorage=remote', 'rootAlias=' + alias], /安全别名/)
  }
  assert.deepEqual(readdirSync(cwd), [])
})

test('AC01 · Remote 不启用登记或 CI，只有明确的服务器登记才产生引用', t => {
  const { cwd, ask, draft } = fixture(t)
  for (const args of [[], ['remoteRegistry=no'], ['remoteRegistry=yes'], ['remoteRegistry=yes', 'remoteTypes=database'],
    ['remoteRegistry=yes', 'remoteTypes=server,database'], ['remoteRegistry=yes', 'remoteTypes=server', 'remoteRegistry=no']]) {
    const before = ask(...local, ...args)
    const input = [...local, ...args, 'assetStorage=remote']
    const state = ask(...input)
    assert.deepEqual(state.answers, { ...before.answers, assetStorage: 'remote' })
    assert.deepEqual(state.accessHints, before.accessHints)
    assert.deepEqual(state.placement, { assetStorage: 'remote', rootAlias: null, confirmed: true })
    const md = draft(...input)
    const asset = section(md)
    const server = state.answers.remoteTypes?.includes('server') ?? false
    assert.deepEqual(placement(md), state.placement)
    assert.match(asset, /已选择 Remote/)
    assert.match(asset, /待配置.*局域网 Linux Runner.*指定资产服务器.*已有登记/)
    assert.match(asset, /个人项目.*\[SMG 授权依据\]\(#授权依据\).*团队.*项目授权/)
    assert.match(asset, /已登记不代表已授权或可用.*独立本地根模拟/)
    assert.equal(asset.includes('](#远程资源登记)'), server)
    assert.equal(md.split('### 授权依据').length, 2)
    assert.equal(md.split('### 远程资源登记').length, state.answers.remoteTypes ? 2 : 1)
    assert.equal(md.split('SERVER-A').length, server ? 2 : 1)
    assert.doesNotMatch(md, /CI Runner|待平台核实|SSH|已连接/)
    if (server) assert.match(asset, /资源别名.*配置来源.*用途.*负责人/)
  }
  assert.deepEqual(readdirSync(cwd), [])
})

test('AC01–02 · 同版续写切换根只清除原绑定，保留旧引用、手写事实和无关计划', t => {
  const { cwd, file, ask, draft, run } = fixture(t)
  const args = ['hosting=github', 'workspace=bare', 'governance=full', 'ci=yes', 'runner=self',
    'remoteRegistry=yes', 'remoteTypes=server', 'dev=local,remote', 'assetStorage=local', 'rootAlias=OLD-A']
  const old = '旧批次 OLD-A/R17/local/run-01/evidence/check.json，原索引不变。'
  const initial = draft(...args).replace('〈待补项目名称〉', '合成项目').replace('目标项目事实待补证。', old)
    .replaceAll('\n', '\r\n')
  writeFileSync(file, initial, { flag: 'wx' })
  const prior = ['--resume', file]
  assert.equal(draft(...prior, 'assetStorage=local'), initial)
  const next = ask(...prior, 'assetStorage=remote')
  assert.deepEqual(next.cleared, ['rootAlias'])
  assert.equal(next.placement.rootAlias, null)
  assert.equal(next.answers.runner, 'self')
  assert.deepEqual(next.answers.dev, ['local', 'remote'])
  const edits = [...prior, 'assetStorage=remote', 'rootAlias=NEW-A', 'ci=no']
  const state = ask(...edits)
  assert.equal(state.answers.runner, undefined)
  assert.deepEqual(state.answers.remoteTypes, ['server'])
  assert.deepEqual(state.placement, { assetStorage: 'remote', rootAlias: 'NEW-A', confirmed: true })
  const updated = draft(...edits)
  assert.deepEqual(placement(updated), state.placement)
  assert.equal(updated.split('## 工程选择')[0], initial.split('## 工程选择')[0])
  assert.equal(updated.split('### 远程资源登记')[1], initial.split('### 远程资源登记')[1])
  assert.ok(updated.includes(old))
  assert.equal(read(file), initial)
  writeFileSync(file, updated)
  assert.equal(draft(...prior, 'assetStorage=remote', 'rootAlias=NEW-A'), updated)
  assert.deepEqual(ask(...prior).answers, state.answers)
  const edited = updated.replace('**配置来源引用**　待补。', '**配置来源引用**　手写来源。')
  writeFileSync(file, edited)
  run(['draft', ...prior, 'assetStorage=local'], /工程段已有改写/)
  assert.equal(read(file), edited)
  assert.deepEqual(readdirSync(cwd), ['PROJECT.md'])
})

test('AC01 · 手写或旧 Web 草稿沿原文补缺，已有登记、SMG 与版本不变', t => {
  const { file, run, draft } = fixture(t)
  const template = read(path.join(spe, 'supporting-library/templates/PROJECT.md'))
  assert.deepEqual(placement(template), suggested)
  assert.match(template, /个人和团队项目默认提供 EAC/)
  const preview = draft(...local, 'assetStorage=remote', 'remoteRegistry=yes', 'remoteTypes=server')
  const previous = '0123456789012345678901234567890123456789'
  const web = generateProject(resolveChoices({ ...presets[0].choices, remoteRegistry: 'yes', remoteTypes: ['server'] }), previous)
  const legacy = web.replace(section(web), '').replace('〈如 SERVER-A〉', 'ARCHIVE-SERVER')
    .replace('待填写 | 待填写 | 待填写', 'dev | 保存证据 | 维护者').replace('待补 | [SMG', '配置说明 | [SMG')
    .replace('](#授权依据) | 待填写', '](#授权依据) | 已登记')
  assert.match(legacy, /ARCHIVE-SERVER.*保存证据.*维护者.*配置说明.*SMG.*已登记/)
  writeFileSync(file, legacy)
  run(['draft', '--resume', file, 'assetStorage=remote'], /同一 SPE 提交/)
  assert.equal(read(file), legacy)
  // Replay the manual step using only the placement fragment, never the generated registry.
  const fragment = section(preview).replace('**配置来源引用**　待补。', '**配置来源引用**　见 ARCHIVE-SERVER 原登记。')
  const filled = legacy.replace('## 条件适用（C）', fragment + '## 条件适用（C）')
  assert.equal(filled.replace(fragment, ''), legacy)
  assert.ok(filled.includes(previous))
  assert.equal(filled.split('### 远程资源登记').length, 2)
  assert.equal(filled.split('### 授权依据').length, 2)
  assert.equal(filled.split('| ARCHIVE-SERVER |').length, 2)
  assert.match(section(filled), /待配置/)
  writeFileSync(file, filled)
  assert.match(run(['.', 'PROJECT.md'], undefined, checker), /errors=0/)
  assert.equal(read(file), filled)
})
