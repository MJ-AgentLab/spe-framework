import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

const script = new URL('../supporting-library/automation/check-docs.mjs', import.meta.url)

function project(t) {
  const temporary = mkdtempSync(path.join(os.tmpdir(), 'spe-docs-'))
  t.after(() => rmSync(temporary, { recursive: true, force: true }))
  const root = path.join(temporary, 'project')
  mkdirSync(root)
  copyFileSync(script, path.join(temporary, 'check-docs.mjs'))
  return {
    temporary, root,
    write(name, content) {
      const file = path.join(root, name)
      mkdirSync(path.dirname(file), { recursive: true })
      writeFileSync(file, content)
    },
    run(...entries) {
      const result = spawnSync(process.execPath, ['check-docs.mjs', root, ...entries],
        { cwd: temporary, encoding: 'utf8' })
      if (result.error) throw result.error
      return result
    },
  }
}

test('follows only the declared entry points and their relative links', t => {
  const site = project(t)
  site.write('README.md', [
    '# 入口',
    '[`项目`](<docs/项目 说明.md#1-项目说明project-definition> "定义")',
    '[补充](docs/项目%20说明.md#范围-1) [附件](assets/image(1).png)',
    '[外部](https://example.invalid/) [目录](assets/)',
    '`[命令样例](missing.md)`',
    '~~~~markdown', '[围栏里的样例](missing.md)', '~~~~',
  ].join('\n'))
  site.write('docs/项目 说明.md', '# 1. 项目说明（Project Definition）\n## 范围\n## 范围\n[返回](../README.md#入口)')
  site.write('assets/image(1).png', 'attachment')
  site.write('unused.md', '[未纳入的输入](missing.md)')
  const result = site.run('README.md')
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /documents=2 local_links_ok=5 external_skipped=1 errors=0/)
  assert.equal(site.run('README.md', 'unused.md').status, 1)
})

test('reports the source line of broken indirect links and fragments', t => {
  const site = project(t)
  site.write('README.md', '[入口](docs/INDEX.md)')
  site.write('docs/INDEX.md', '# 索引\n[失效文件](lost.md)\n[失效标题](#旧标题)')
  const result = site.run('README.md')
  assert.equal(result.status, 1)
  assert.match(result.stderr, /INDEX\.md:2: lost\.md/)
  assert.match(result.stderr, /INDEX\.md:3: #旧标题 — heading not found/)
  assert.match(result.stdout, /errors=2/)
})

test('CLI entries follow host path separators while Markdown links require forward slashes', t => {
  const site = project(t)
  site.write('docs/nested/INDEX.md', '[Guide](guide.md#scope)')
  site.write('docs/nested/guide.md', '# Scope')
  const canonical = site.run('docs/nested/INDEX.md')
  assert.equal(canonical.status, 0, canonical.stderr)
  assert.match(canonical.stdout, /documents=2 local_links_ok=1 external_skipped=0 errors=0/)

  for (const entry of ['docs\\nested\\INDEX.md', 'docs/nested\\INDEX.md']) {
    if (process.platform !== 'win32') site.write(entry, '# Literal backslash in filename')
    const result = site.run(entry)
    if (process.platform === 'win32') {
      assert.equal(result.status, 0, result.stderr)
      assert.equal(result.stdout, canonical.stdout)
    } else {
      assert.equal(result.status, 1, result.stdout)
      assert.match(result.stderr, /expected a relative path with forward slashes/)
    }
  }

  site.write('README.md', '[Guide](docs\\nested\\guide.md)')
  const link = site.run('README.md')
  assert.equal(link.status, 1)
  assert.match(link.stderr, /README\.md:1:.*expected a relative path with forward slashes/)
})

test('absolute, UNC, drive-relative and escaping entries remain out of scope', t => {
  const site = project(t)
  site.write('INDEX.md', '# Inside')
  writeFileSync(path.join(site.temporary, 'outside.md'), '# Outside')
  const invalid = [path.join(site.root, 'INDEX.md'), '\\\\localhost\\share\\INDEX.md', 'C:INDEX.md',
    '..\\outside.md', '../outside.md']
  const result = site.run(...invalid, 'INDEX.md')
  assert.equal(result.status, 1)
  for (const entry of invalid) assert.ok(result.stderr.includes(entry), result.stderr)
  assert.match(result.stdout, /documents=1 local_links_ok=0 external_skipped=0 errors=5/)
})

test('checks reachable documents even when other declared entries cannot be read', t => {
  const site = project(t)
  site.write('INDEX.md', '# 入口\n[已就绪](guide.md#scope)\n[待补充](retry.md)')
  site.write('guide.md', '# Scope')
  site.write('empty.md', '')
  const entries = ['resume.md', 'empty.md', 'INDEX.md']
  for (const order of [entries, [...entries].reverse()]) {
    const result = site.run(...order)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /resume\.md/)
    assert.match(result.stderr, /empty\.md/)
    assert.match(result.stderr, /INDEX\.md:3: retry\.md/)
    assert.match(result.stdout, /documents=2 local_links_ok=1 external_skipped=0 errors=3/)
  }
  site.write('resume.md', '# 恢复记录')
  site.write('empty.md', '# 实施记录')
  site.write('retry.md', '# 已补充')
  const resumed = site.run(...entries)
  assert.equal(resumed.status, 0, resumed.stderr)
  assert.match(resumed.stdout, /documents=5 local_links_ok=2 external_skipped=0 errors=0/)
})

test('rejects empty Markdown inputs while allowing an empty attachment', t => {
  const site = project(t)
  site.write('empty.md', '')
  site.write('docs/blank.md', '\uFEFF \t\r\n')
  site.write('empty.txt', '')
  site.write('README.md', '# 入口\n[空白文档](docs/blank.md)\n[空附件](empty.txt)')
  const entry = site.run('empty.md')
  assert.equal(entry.status, 1)
  assert.match(entry.stderr, /empty Markdown document: .*empty\.md/)
  const linked = site.run('README.md')
  assert.equal(linked.status, 1)
  assert.match(linked.stderr, /README\.md:2: docs\/blank\.md — empty Markdown document:/)
  assert.match(linked.stdout, /local_links_ok=1 external_skipped=0 errors=1/)
})

test('rejects absent or invalid input and paths outside the declared root', t => {
  const site = project(t)
  site.write('README.md', '[越界](%2e%2e/check-docs.mjs)\n[绝对路径](/tmp/file)\n[本地文件](file:///tmp/file)')
  const result = site.run('README.md')
  assert.equal(result.status, 1)
  assert.match(result.stdout, /errors=3/)
  assert.equal(site.run().status, 1)
  assert.equal(site.run('missing.md').status, 1)
  assert.equal(site.run('../check-docs.mjs').status, 1)
  const missingRoot = spawnSync(process.execPath, ['check-docs.mjs', 'missing-root', 'README.md'],
    { cwd: site.temporary, encoding: 'utf8' })
  if (missingRoot.error) throw missingRoot.error
  assert.equal(missingRoot.status, 1)
})

test('rejects a directory link resolving outside the root', t => {
  const site = project(t)
  const outside = path.join(site.temporary, 'outside')
  mkdirSync(outside)
  writeFileSync(path.join(outside, 'guide.md'), '# 外部')
  symlinkSync(outside, path.join(site.root, 'alias'), process.platform === 'win32' ? 'junction' : 'dir')
  site.write('README.md', '[越界文件](alias/guide.md) [越界目录](alias/)')
  const result = site.run('README.md')
  assert.equal(result.status, 1)
  assert.match(result.stderr, /resolved path leaves the root/)
  assert.match(result.stdout, /errors=2/)
})
