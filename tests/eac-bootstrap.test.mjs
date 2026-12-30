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

test('EAP AC01–02 · 个人和团队按已选布局预览 Local，保留归属且不增问、不落盘', t => {
  for (const workspace of ['bare', 'clone']) {
    const bare = workspace === 'bare'
    const expected = bare ? '<project-container>/_engineering-assets/' : '<repo-parent>/<project>-assets/'
    for (const owner of ['个人', '团队']) {
      const { cwd, file, ask, draft } = fixture(t)
      // Q5 的归属由对话写入业务段，不能从托管、治理或工具推断。
      const project = '合成项目，归属为' + owner + '。'
      const original = draft('hosting=local', 'workspace=' + workspace, 'governance=basic')
        .replace('待补写。项目叫什么，做什么，谁负责项目级决定？', project)
      writeFileSync(file, original, { flag: 'wx' })
      const args = ['--resume', file, 'assetStorage=local']
      const state = ask(...args)
      assert.deepEqual(state.questions, [])
      assert.deepEqual(state.answers, { hosting: 'local', workspace, governance: 'basic', assetStorage: 'local' })
      assert.deepEqual(state.placement, { ...suggested, confirmed: true })
      const md = draft(...args)
      const asset = section(md)
      assert.deepEqual(placement(md), state.placement)
      assert.ok(md.includes(project))
      assert.match(asset, bare ? /裸仓库.*关联工作树.*默认推荐.*与裸仓库和各工作树同级/ : /普通单工作树.*默认推荐.*仓库同级/)
      assert.ok(asset.includes(expected))
      assert.doesNotMatch(asset, bare ? /<project>-assets/ : /_engineering-assets/)
      assert.match(asset, /实际根待核实.*仅预览/)
      assert.match(asset, /父目录.*删除或替换.*根.*权限未知时暂停新写/)
      assert.match(asset, /初始化不建目录/)
      assert.doesNotMatch(md, /\b[A-Za-z]:[\\/]|\\\\|\/(?:home|Users|tmp)\//)
      assert.ok(!md.includes(cwd))
      assert.equal(read(file), original)
      assert.deepEqual(readdirSync(cwd), ['PROJECT.md'])
    }
  }
})

test('EAP AC03 · 已有别名优先复用，保留替代选择，未知布局不套用预设或推断路径', t => {
  const { cwd, ask, draft, run } = fixture(t)
  const input = [...local, 'assetStorage=local', 'rootAlias=EXISTING-A']
  const planned = draft(...input)
  assert.deepEqual(placement(planned), { ...suggested, confirmed: true, rootAlias: 'EXISTING-A' })
  assert.match(section(planned), /优先复用.*合格.*项目专属.*默认推荐.*另选.*批准/)
  assert.match(section(planned), /旧引用沿原根和原路径读取/)
  for (const workspace of ['pending', 'ai']) {
    const args = [...input, 'workspace=' + workspace]
    const state = ask(...args)
    assert.deepEqual(state.questions.map(q => q.id), ['workspace'])
    assert.equal(state.placement, undefined)
    run(['draft', ...args], /尚未回答.*布局/)
  }
  const preset = resolveChoices({ workspace: 'bare' })
  for (const answers of [{}, { workspace: 'pending' }, { workspace: 'ai' }, { workspace: 'other' }]) {
    const preview = generateProject(preset, head, answers)
    assert.deepEqual(placement(preview), suggested)
    assert.match(section(preview), /待核实工作区布局。/)
    assert.match(section(preview), /仅预览/)
    assert.doesNotMatch(section(preview), /_engineering-assets|<project>-assets|默认推荐|已选择/)
  }
  assert.deepEqual(readdirSync(cwd), [])
})

test('EAP AC03–04 · 手填、接入和首次封存均区分位置选择、根与父目录权限', () => {
  const standard = read(path.join(spe, 'standards/documentation/engineering-assets.md'))
  const guide = read(path.join(spe, 'supporting-library/skills/bootstrap-project/SKILL.md'))
  const template = read(path.join(spe, 'supporting-library/templates/PROJECT.md'))
  for (const text of [standard, guide, template]) {
    assert.ok(text.includes('<project-container>/_engineering-assets/'))
    assert.ok(text.includes('<repo-parent>/<project>-assets/'))
    assert.match(text, /优先复用.*合格.*项目专属/)
    assert.match(text, /父目录.*删除或替换.*根/)
    assert.match(text, /权限.*未知.*暂停.*写/)
  }
  assert.match(standard, /删除或替换.*先建议.*安全.*替代/)
  assert.match(standard, /平台允许.*负责人明确接受.*范围.*限制.*残余风险/)
  assert.match(standard, /不自动修改权限/)
  assert.match(standard, /binding\.approved.*true/)
})

test('ERA AC01/07 · 根级决定只给查阅入口，Local 不增问题，Remote 不继承', t => {
  const { ask, draft, cwd, file, run } = fixture(t)
  const standard = read(path.join(spe, 'standards/documentation/engineering-assets.md'))
  const bootstrap = path.join(spe, 'supporting-library/skills/bootstrap-project')
  const guide = read(path.join(bootstrap, 'SKILL.md'))
  const plugin = read(path.join(bootstrap, 'plugin-entry.md'))
  const workflow = read(path.join(spe, 'supporting-library/spe-plugin/skills/bootstrap-project/references/bootstrap-workflow.md'))
  const template = read(path.join(spe, 'supporting-library/templates/PROJECT.md'))
  const args = [...local, 'assetStorage=local', 'rootAlias=EXISTING-A']
  const before = ask(...local)
  const after = ask(...args)
  assert.deepEqual(after.questions, before.questions)
  assert.deepEqual(after.placement, { assetStorage: 'local', rootAlias: 'EXISTING-A', confirmed: true })
  const preview = draft(...args)
  const generated = section(preview)
  for (const text of [standard, guide, plugin, workflow, template, generated]) {
    assert.match(text, /根级风险接受/)
    assert.match(text, /Work ID.*批次.*不再询问/)
    assert.match(text, /暂停.*新写.*先建议安全的替代位置.*平台允许.*负责人明确接受/)
    assert.doesNotMatch(text, /不沿用旧例外|既往个案不能作为本次授权/)
  }
  assert.match(standard, /单批.*不能.*根级/)
  assert.match(standard, /同名.*重建/)
  // 核对停写与恢复条件，避免只有登记表列出了状态、正文却没有处置要求。
  assert.match(standard, /根本身存在越权读写、边界冲突或平台禁止时停止新写，不能以接受风险放行/)
  assert.match(standard, /没有未授权删除或替换能力时无需接受记录/)
  assert.match(standard, /风险消除后按普通路径核定，不把旧决定自动用于将来重现的风险/)
  assert.match(standard, /依据缺失或冲突时先停写补证，证明仍适用后继续/)
  assert.match(standard, /待决、拒绝、撤回或到期时不得放行或随批次反复催问/)
  assert.match(generated, /根级风险接受.*仅在适用时/)
  assert.doesNotMatch(generated, /已接受风险|riskAccepted|approvedMaterials/)
  assert.doesNotMatch(section(draft(...local, 'assetStorage=remote')), /根级风险接受/)
  assert.deepEqual(readdirSync(cwd), [])
  const manual = preview.replace(/^\*\*Local 根级风险接受\*\*.*$/m, '**Local 根级风险接受**　见 R-07 第 2 版。')
  assert.notEqual(manual, preview)
  writeFileSync(file, manual, { flag: 'wx' })
  run(['draft', '--resume', file, 'assetStorage=remote'], /工程段已有改写/)
  assert.equal(read(file), manual)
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
    assert.doesNotMatch(asset, /_engineering-assets|<project>-assets|父目录/)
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

test('ARG AC02 · 个人项目选一种或两种制品，不采用时不生成配置，位置变化清除原根别名', t => {
  const { cwd, file, ask, draft, run } = fixture(t)
  const args = [...local, 'model=github-flow', 'assetStorage=local', 'rootAlias=FIXTURE-A']
  assert.equal(ask(...args).answers.artifactTypes, undefined)
  const field = ask(...args).fields.find(item => item.id === 'artifactTypes')
  assert.equal(field.multiple, true)
  assert.deepEqual(field.options.map(([key]) => key), ['no', 'agent-plugin', 'docker-image', 'pending'])
  for (const extra of [[], ['artifactTypes=no'], ['artifactTypes=pending']]) {
    assert.doesNotMatch(section(draft(...args, ...extra)), /工程制品|artifactTypes|releases\//)
  }
  for (const value of ['no,agent-plugin', 'docker-image,docker-image', 'docker-image,pending']) {
    run(['draft', ...args, 'artifactTypes=' + value], /不可组合/)
  }
  run(['draft', ...args, 'artifactTypes=database'], /可选值/)
  run(['draft', ...args, 'model=git-flow', 'artifactTypes=agent-plugin'], /不适用/)
  const first = draft(...args, 'artifactTypes=agent-plugin')
  assert.match(section(first), /工程制品.*"artifactTypes":\["agent-plugin"\].*项目负责人.*配置来源引用/)
  assert.deepEqual(readdirSync(cwd), [])
  writeFileSync(file, first)
  assert.equal(draft('--resume', file, 'artifactTypes=agent-plugin'), first)
  const remote = draft('--resume', file, 'assetStorage=remote', 'artifactTypes=docker-image,agent-plugin')
  assert.match(section(remote), /"artifactTypes":\["agent-plugin","docker-image"\].*位置或根别名待核定/)
  assert.equal(placement(remote).rootAlias, null)
  assert.match(section(remote), /独立本地根模拟/)
  assert.equal(read(file), first)
  assert.deepEqual(readdirSync(cwd), ['PROJECT.md'])
})

for (const policy of ['**治理参数**　`{"branches":"stable"}`', '**治理参数**　`{"model": "git-flow"}`',
  '**续写参数**　`hosting=github branches=stable`', '**续写参数**　`model=git-flow hosting=github`',
  '**续写参数**　`branches=main`', '**治理参数**　`{"model":"github-flow"}`']) {
  test('ARG adopt · 已有分支选择 ' + policy, t => {
    const { file, run } = fixture(t)
    const original = ['# 已有项目', policy, heading,
      '**EAC 位置参数**　`{"assetStorage":"local","rootAlias":"OLD","confirmed":true}`',
      '**配置来源引用**　手写。'].join('\n')
    writeFileSync(file, original)
    const args = ['adopt', file, 'artifactTypes=agent-plugin']
    if (/stable|git-flow/.test(policy)) run(args, /单主线/)
    else assert.match(run(args), /工程制品.*agent-plugin/)
    assert.equal(read(file), original)
  })
}

test('ARG AC02 · 既有项目只预览一处登记，保留原配置、手写决定及换行，拒绝歧义', t => {
  const { cwd, file, run } = fixture(t)
  const adopt = (...args) => run(['adopt', file, ...args])
  for (const assetStorage of ['local', 'remote']) {
    const choice = { assetStorage, rootAlias: 'EXISTING', confirmed: true }
    const original = ['# 原项目', '', heading, '', '**EAC 位置参数**　`' + JSON.stringify(choice) + '`', '',
      '**配置来源引用**　见原登记。责任人维护甲。', '', '### 授权依据', '保留手写授权。', ''].join('\r\n')
    writeFileSync(file, original)
    assert.equal(adopt('artifactTypes=no'), original)
    const arg = 'artifactTypes=docker-image'
    const preview = adopt(arg)
    assert.equal(preview.replace(/\r\n\r\n\*\*工程制品\*\*.*?。未核准不写入。/, ''), original)
    assert.match(preview, /工程制品.*docker-image/)
    assert.equal(read(file), original)
    writeFileSync(file, preview)
    assert.equal(adopt(arg), preview)
    run(['adopt', file, 'artifactTypes=agent-plugin'], /已有制品决定/)
    const handwritten = preview.replace('未核准不写入。', '原手写限制。')
    writeFileSync(file, handwritten)
    run(['adopt', file, arg], /已有制品决定/)
    assert.equal(read(file), handwritten)
    writeFileSync(file, original + original)
    run(['adopt', file, arg], /唯一 EAC/)
    assert.deepEqual(readdirSync(cwd), ['PROJECT.md'])
  }
})

test('BLD AC02 · 向导兼容旧答卷，构建独立于留存、容器和发布', () => {
  const build = fields.find(field => field.id === 'buildTypes')
  const old = resolveChoices({ ...presets[2].choices, container: 'yes', githubRelease: 'yes',
    versionSource: 'package', artifactTypes: ['docker-image'] })
  delete old.buildTypes
  assert.equal(describeChoices(old).find(field => field.id === build.id).status, '待决定')
  const plugin = changeChoice(old, build, 'agent-plugin')
  assert.equal(generateProject(plugin, head, old), generateProject(old, head))
  assert.doesNotMatch(generateProject(old, head), /构建与交付|buildTypes/)
  const md = generateProject(plugin, head)
  assert.match(md, /Skills-only Agent Plugin.*实际构建命令/)
  assert.doesNotMatch(md, /Docker Image/)
  assert.match(section(md), /"artifactTypes":\["docker-image"\]/)
  assert.equal(md.match(/唯一版本来源/g)?.length, 1)
  const both = changeChoice(plugin, build, 'docker-image')
  assert.deepEqual(both.buildTypes, ['agent-plugin', 'docker-image'])
  const combined = generateProject(both, head)
  assert.match(combined, /Docker Image.*Dockerfile.*目标平台.*启动约定/)
  assert.ok(combined.includes('/blob/' + head + '/standards/execution/README.md#构建与制品交接'))
  assert.equal(combined.match(/^### 构建与交付$/gm)?.length, 1)
  assert.deepEqual(changeChoice(both, build, 'no').buildTypes, ['no'])
  assert.deepEqual(changeChoice(both, build, 'pending').buildTypes, ['pending'])
  for (const policy of [{ model: 'git-flow' }, { model: 'existing', branches: 'stable' }]) {
    const switched = resolveChoices({ ...both, ...policy })
    assert.equal(switched.buildTypes, undefined)
    assert.doesNotMatch(generateProject(switched, head), /构建与交付|buildTypes/)
    assert.deepEqual(resolveChoices({ ...switched, model: 'github-flow' }).buildTypes, ['pending'])
  }
})

test('BLD AC02 · CLI 只接受适用的构建选择，明确不构建与未定分开', t => {
  const { cwd, ask, draft, run } = fixture(t)
  const args = [...local, 'model=github-flow']
  const initial = ask(...args)
  assert.equal(initial.answers.buildTypes, undefined)
  assert.deepEqual(initial.fields.find(f => f.id === 'buildTypes').selected, ['pending'])
  assert.doesNotMatch(draft(...args, 'buildTypes=pending'), /构建与交付/)
  assert.match(draft(...args, 'buildTypes=no'), /构建与交付.*本期不构建/)
  for (const value of ['no,agent-plugin', 'docker-image,pending', 'docker-image,docker-image']) {
    run(['draft', ...args, 'buildTypes=' + value], /不可组合/)
  }
  run(['draft', ...args, 'buildTypes=jar'], /可选值/)
  for (const policy of ['model=git-flow', 'branches=stable']) {
    run(['draft', ...local, policy, 'buildTypes=agent-plugin'], /不适用/)
  }
  const switched = ask(...args, 'buildTypes=docker-image', 'model=git-flow')
  assert.ok(switched.cleared.includes('buildTypes'))
  assert.equal(switched.answers.buildTypes, undefined)
  assert.deepEqual(readdirSync(cwd), [])
})

test('BLD AC02 · CLI 同版草稿按需加选、复用或停止，保留手写与原件', t => {
  const { file, draft, run } = fixture(t)
  const original = draft(...local, 'model=github-flow', 'container=no').replaceAll('\n', '\r\n') +
    '## 构建用户画像\r\n构建一个供个人使用的工具。\r\n原授权不变。\r\n'
  assert.doesNotMatch(original, /buildTypes|构建与交付/)
  writeFileSync(file, original)
  const resume = ['--resume', file]
  const image = draft(...resume, 'buildTypes=docker-image')
  assert.match(image, /Docker Image.*Dockerfile.*目标平台.*启动约定/)
  assert.doesNotMatch(image, /Skills-only Agent Plugin|artifactTypes|### GitHub Release/)
  assert.match(image, /版本正本.*已接受的完整提交.*停止/)
  assert.match(image, /独立核验方法.*制品交接/)
  assert.ok(image.endsWith('原授权不变。\r\n'))
  assert.equal(read(file), original)
  writeFileSync(file, image)
  const both = draft(...resume, 'buildTypes=agent-plugin,docker-image')
  assert.match(both, /Skills-only Agent Plugin.*独立验证/)
  assert.equal(both.match(/^### 构建与交付$/gm)?.length, 1)
  writeFileSync(file, both)
  assert.equal(draft(...resume), both)
  writeFileSync(file, both.replace('实际构建命令', '手写入口'))
  run(['draft', ...resume, 'buildTypes=no'], /工程段已有改写/)
  for (const existing of ['### 构建与交付', '## 镜像构建', '## 构建与发布', '### Docker 镜像构建',
    '- **构建入口**　见原手册', '- **Docker 镜像构建**　沿用旧入口', '**构建与发布**　不构建', '已有 buildTypes=no']) {
    writeFileSync(file, original + existing)
    run(['draft', ...resume, 'buildTypes=docker-image'], /工程段外已有构建决定/)
    assert.equal(read(file), original + existing)
  }
})
