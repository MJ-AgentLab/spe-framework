import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { hostname, tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { receiptFor, verifyPlugin } from '../supporting-library/automation/verify-spe-plugin.mjs'

const root = realpathSync.native(fileURLToPath(new URL('../', import.meta.url)))
const builder = path.join(root, 'supporting-library/automation/build-spe-plugin.mjs')

// One offline CLI handoff. Actual client installation and interaction need independent evidence.
test('SPC · 固定提交的包从目标目录补缺，拒绝缺失或错误的外部依据与被修改的输入', t => {
  const parent = realpathSync.native(tmpdir())
  const dir = mkdtempSync(path.join(parent, 'spc handoff '))
  t.after(() => {
    assert.equal(realpathSync.native(dir), dir)
    assert.equal(path.dirname(dir), parent)
    rmSync(dir, { recursive: true, force: true })
  })
  const target = path.join(dir, 'target project')
  mkdirSync(target)
  const options = { cwd: root, encoding: 'utf8', windowsHide: true, timeout: 60000 }
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], options).trim()
  const acceptance = 'plans/SPR-plugin-release/ACCEPTANCE.md'
  const document = execFileSync('git', ['show', commit + ':' + acceptance], options)
  assert.match(document, /^# SPR｜0\.5\.0 插件交付验收清单/)
  assert.match(document, /AC02.*bootstrap-project、project-adoption.*同提交 SPR/)
  assert.match(document, /AC04.*spc-v1.*降级/)
  const project = execFileSync('git', ['show', commit + ':docs/PROJECT.md'], options)
  assert.deepEqual(project.split(/\r?\n/).filter(row => /^\|\s*源码版本\s*\|/.test(row)), ['| 源码版本 | `0.5.0` |'])
  const historical = execFileSync('git', ['show', commit + ':plans/SPD-plugin-contract/ACCEPTANCE.md'], options)
  const oldSource = 'https://github.com/MJ-AgentLab/spe-framework/blob/29368cfc799f956d9dfd79a88daa8968e0e3057d/supporting-library/'
  const instructions = execFileSync('git', ['show', commit + ':docs/plugin-bootstrap.md'], options)
  assert.ok(instructions.includes(oldSource + 'spe-plugin/skills/bootstrap-project/references/bootstrap-workflow.md'))
  assert.ok(instructions.includes(oldSource + 'automation/verify-spe-plugin.mjs'))
  assert.match(historical, /AC02.*唯一 SKILL.md.*bootstrap-project/)
  assert.match(historical, /AC07.*独立取回/)
  assert.match(historical, /AC08.*可信回执/)
  assert.match(historical, /AC09.*完整入口.*初始化五步/)
  const destination = path.join(dir, 'candidate')
  const receipt = JSON.parse(execFileSync(process.execPath, [builder, commit, destination], options))
  const { packageRoot, manifestSha256 } = receipt
  assert.ok(realpathSync.native(packageRoot).startsWith(dir + path.sep))
  const manifest = verifyPlugin(packageRoot, manifestSha256)
  assert.equal(manifest.sourceCommit, commit)
  assert.equal(manifest.pluginVersion, '0.5.0')
  assert.deepEqual(manifest.exposedSkills, ['bootstrap-project', 'project-adoption'])
  assert.equal(manifest.acceptanceReference,
    'https://github.com/MJ-AgentLab/spe-framework/blob/' + commit + '/' + acceptance)
  const external = JSON.parse(readFileSync(receipt.receiptPath, 'utf8'))
  assert.deepEqual(external, receiptFor(manifest))
  assert.deepEqual(Object.keys(external).sort(), [
    'acceptanceReference', 'artifactSha256', 'formatVersion', 'manifestSha256',
    'name', 'pluginVersion', 'sourceCommit', 'sourceRepository',
  ])
  for (const key of Object.keys(external)) assert.equal(receipt[key], external[key], key)
  // Compare the exact source blobs, independent of the packaging inventory and checkout EOLs.
  const workflow = 'skills/bootstrap-project/references/bootstrap-workflow.md'
  for (const name of ['README.md', 'CHANGELOG.md', 'LICENSE', 'assets/icon.svg', 'assets/icon.png',
    'skills/bootstrap-project/agents/openai.yaml', 'skills/project-adoption/agents/openai.yaml', workflow]) {
    const blob = execFileSync('git', ['cat-file', 'blob', commit + ':supporting-library/spe-plugin/' + name],
      { ...options, encoding: 'buffer' })
    assert.ok(readFileSync(path.join(packageRoot, name)).equals(blob), name)
  }
  const changelog = readFileSync(path.join(packageRoot, 'CHANGELOG.md'), 'utf8')
  // The marketplace reads the first nonempty section, excluding its heading.
  const sections = changelog.split(/^## /m).slice(1)
  assert.deepEqual(sections.map(section => section.split(/\r?\n/, 1)[0]), [
    '[0.5.0]', '[0.4.0]', '[0.3.1]', '[0.3.0] - 2026-12-29', '[0.2.0] - 2026-12-29',
  ])
  const notes = sections[0].slice(sections[0].indexOf('\n')).trim()
  assert.ok(notes.length > 100 && notes.includes(manifest.pluginVersion))
  assert.match(notes, /跨工作树复用项目本地配置/)
  const entry = readFileSync(path.join(packageRoot, 'skills/bootstrap-project/SKILL.md'), 'utf8')
  assert.ok(entry.includes('](references/bootstrap-workflow.md)'))
  const steps = readFileSync(path.join(packageRoot, workflow), 'utf8')
  for (const text of [entry, steps]) assert.ok(text.includes('`spe-framework` ' + manifest.pluginVersion + ' '))
  const resource = file => readFileSync(path.join(packageRoot, 'resources', file), 'utf8')
  const bootstrap = resource('supporting-library/skills/bootstrap-project/REFERENCE.md')
  const template = resource('supporting-library/templates/PROJECT.md')
  for (const text of [entry, steps, bootstrap, template, resource('standards/documentation/engineering-assets.md')]) {
    assert.match(text, /根级风险接受/)
    assert.doesNotMatch(text, /不沿用旧例外|既往个案不能作为本次授权/)
  }
  for (const text of [steps, bootstrap, template, resource('standards/documentation/README.md'),
    resource('standards/requirements/README.md'), resource('supporting-library/skills/intake-requirement/REFERENCE.md'),
    resource('supporting-library/templates/INTAKE.md')]) {
    assert.match(text, /责任域[\s\S]*能力域/)
  }
  const scripts = path.join(packageRoot, 'resources/supporting-library/skills/bootstrap-project/scripts')

  function run(digest, script, ...args) {
    const env = { PATH: '', HOME: dir, USERPROFILE: dir }
    if (digest) env.SPE_PLUGIN_MANIFEST_SHA256 = digest
    const result = spawnSync(process.execPath, [path.join(scripts, script), ...args],
      { ...options, cwd: target, env })
    if (result.error) throw result.error
    return result
  }

  const ask = digest => run(digest, 'draft.mjs', 'questions', 'hosting=local')
  const check = () => run(manifestSha256, 'check-target.mjs', '--before', hostname(), target, '--path', target)
  const before = check()
  assert.equal(before.status, 0, before.stderr)
  const valid = ask(manifestSha256)
  assert.equal(valid.status, 0, valid.stderr)
  const state = JSON.parse(valid.stdout)
  assert.equal(state.source.sourceCommit, commit)
  assert.equal(state.source.pluginVersion, manifest.pluginVersion)
  assert.equal(state.answers.hosting, 'local')
  assert.deepEqual(state.questions.map(q => q.id), ['workspace'])
  const local = run(manifestSha256, 'draft.mjs', 'draft', 'hosting=local', 'workspace=bare',
    'governance=basic', 'assetStorage=local', 'rootAlias=EXISTING-A')
  assert.equal(local.status, 0, local.stderr)
  assert.match(local.stdout, /^- \*\*责任域（治理者视角）\*\*　待补写。.+$/m)
  assert.match(local.stdout, /^- \*\*能力域（消费者视角）\*\*　待补写。.+$/m)
  assert.match(local.stdout, /根级风险接受.*仅在适用时/)
  assert.match(local.stdout, /Work ID.*批次.*不再询问/)
  assert.match(local.stdout, /能力采用计划（待验证）.*裸仓与关联工作树.*同版验证和接受/)
  assert.doesNotMatch(local.stdout, /能力采用计划（待验证）.*GitHub 协作/)
  assert.ok(local.stdout.includes('spe-framework ' + manifest.pluginVersion + ' · manifest SHA-256 ' + manifestSha256))

  // 在同一次离线交接中核对包内入口，构建选择不隐式开启留存或发布。
  const planned = run(manifestSha256, 'draft.mjs', 'draft', 'hosting=local', 'workspace=bare',
    'governance=basic', 'model=github-flow', 'buildTypes=agent-plugin')
  assert.equal(planned.status, 0, planned.stderr)
  assert.ok(planned.stdout.includes('/blob/' + commit + '/standards/execution/README.md#构建与制品交接'))
  assert.match(planned.stdout, /Skills-only Agent Plugin/)
  assert.doesNotMatch(planned.stdout, /"artifactTypes":|### GitHub Release/)
  assert.match(resource('standards/execution/README.md'), /^### 构建与制品交接\r?$/m)

  function refused(result) {
    assert.equal(result.status, 1)
    assert.equal(result.stdout, '')
    assert.ok(result.stderr.trim())
    assert.doesNotMatch(result.stderr, /SPC_CHANGED_MODULE_RAN/)
  }
  refused(ask())
  refused(ask('0'.repeat(64)))
  const second = path.join(packageRoot, 'skills/project-adoption/SKILL.md')
  const relative = readFileSync(second, 'utf8').match(/\[采用详细步骤\]\(([^)]+)\)/)[1]
  const guide = path.resolve(path.dirname(second), relative)
  assert.equal(guide, path.join(packageRoot, 'resources/supporting-library/skills/project-adoption/REFERENCE.md'))
  const body = readFileSync(guide, 'utf8')
  assert.match(body, /Brownfield[\s\S]*Incremental[\s\S]*详细步骤结束。/)
  assert.match(body, /失败或缺证时保留旧有效值/)
  assert.match(body, /例外到期先停用.*无在途依赖.*原证据可读回/)
  const preview = path.join(path.dirname(guide), 'scripts/preview.mjs')
  const docs = { capability: '文档管理/项目定义', commit: '1'.repeat(40), scope: '项目模板' }
  const git = { capability: 'Git 工程管理/工作区', commit: '2'.repeat(40), scope: '个人' }
  const next = { ...docs, commit: '3'.repeat(40) }
  const current = [{ ...docs, evidence: 'accepted-A' }, { ...git, evidence: 'accepted-B' }]
  const missing = { ...next, capability: '工程资产/取件' }
  function plan(rows, targets, digest = manifestSha256) {
    return spawnSync(process.execPath, [preview], {
      ...options, cwd: target, input: JSON.stringify({ current: rows, targets }),
      env: { PATH: '', SPE_PLUGIN_MANIFEST_SHA256: digest },
    })
  }
  function output(result) {
    assert.equal(result.status, 0, result.stderr)
    return JSON.parse(result.stdout)
  }
  assert.deepEqual(output(plan([], [docs])), {
    scenario: 'Brownfield', plan: [{ active: null, target: docs, action: '首次核对' }],
  })
  const mixed = output(plan(current, [next, git, missing]))
  assert.equal(mixed.scenario, 'Incremental')
  assert.deepEqual(mixed.plan.map(item => item.action), ['核对变更', '无差异', '首次核对'])
  assert.deepEqual(mixed.plan.map(item => item.active), [...current, null])
  assert.equal(output(plan(current, [{ ...git, recheck: true }])).plan[0].action, '复核条件')
  assert.equal(output(plan(current, [{ ...docs, scope: '扩大范围' }])).plan[0].action, '核对变更')
  refused(plan([docs], [next]))
  refused(plan(current, [next, docs]))
  refused(plan(current, [{ ...docs, commit: 'main' }]))
  refused(plan(current, [next], ''))
  appendFileSync(path.join(scripts, 'choices.js'), '\nthrow Error("SPC_CHANGED_MODULE_RAN")\n')
  refused(ask(manifestSha256))
  refused(check())
  refused(plan(current, [next]))
  assert.deepEqual(readdirSync(target), [])

  // Isolated example with a handwritten equivalent register. Check both real paths.
  const setup = path.join(dir, 'navigation')
  mkdirSync(setup)
  const standard = resource('standards/documentation/README.md')
  const header = standard.split(/\r?\n/).find(line => line.startsWith('| 能力域与稳定能力名'))
  assert.match(header, /计划目标.*当前有效来源.*实际状态.*验证与接受依据/)
  const register = header + '\n|---|---|---|---|---|\n| 文档管理/项目定义 | 待核 | MJ-AgentLab/spe-framework ' +
    docs.commit + ' | 已采用，限项目模板 | [同版接受](work.md) |\n'
  for (const [name, text] of Object.entries({
    'AGENTS.md': '保留手写限制，仅本地验证。\n[原则](rules.md) [项目](PROJECT.md) [索引](README.md) [任务](work.md) [资产](evidence.md) [已采用的规范与 Skill](local.md)',
    'PROJECT.md': '项目范围不变。见[能力采用清单](local.md)。',
    'rules.md': '既有本地规则', 'README.md': '项目索引', 'work.md': 'accepted-A',
    'evidence.md': '同版证据索引', 'local.md': register,
  })) writeFileSync(path.join(setup, name), text)
  const checker = path.join(packageRoot, 'resources/supporting-library/automation/check-docs.mjs')
  assert.match(execFileSync(process.execPath, [checker, setup, 'AGENTS.md', 'PROJECT.md'], options), /errors=0/)
  for (const name of ['AGENTS.md', 'PROJECT.md']) {
    const nav = readFileSync(path.join(setup, name), 'utf8')
    const link = nav.match(/\[(?:已采用的规范与 Skill|能力采用清单)\]\(([^)]+)\)/)[1]
    assert.equal(readFileSync(path.join(setup, link), 'utf8'), register)
  }
})
