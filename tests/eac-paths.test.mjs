import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { relativeAssetPath, resolveAssetTarget } from '../supporting-library/automation/eac-paths.mjs'

const evidence = { kind: 'evidence', environment: 'dev', workId: 'EAC-01', runId: 'run-01' }
const backup = { kind: 'backups', environment: 'dev', assetType: 'database', assetId: 'DB-A', restorePointId: 'rp-01' }
const cases = [[evidence, 'evidence/dev/EAC-01/run-01'], [backup, 'backups/dev/database/DB-A/rp-01'],
  [{ ...evidence, kind: 'runs' }, 'runs/dev/EAC-01/run-01']]

async function fixture(t) {
  const temp = await realpath(tmpdir())
  const home = await mkdtemp(path.join(temp, 'spe-eac-paths-'))
  t.after(async () => {
    assert.equal(await realpath(home), home)
    assert.equal(path.dirname(home), temp)
    await rm(home, { recursive: true })
  })
  const dirs = ['repo-assets', 'mock-remote', 'repo', '.bare', 'retiring'].map(name => path.join(home, name))
  for (const dir of dirs) await mkdir(dir)
  const [root, remote, ...excludedRoots] = dirs
  const resolve = options => resolveAssetTarget({ root, identity: evidence, excludedRoots, ...options })
  return { home, root, remote, excludedRoots, resolve }
}

test('AC02 · 批次与恢复点身份逐字可复现，不接受混用、缺项或位置参数', () => {
  for (const [identity, expected] of cases) {
    assert.equal(relativeAssetPath(Object.freeze(identity)), expected)
    for (const key of Object.keys(identity)) {
      const copy = { ...identity }
      delete copy[key]
      assert.throws(() => relativeAssetPath(copy))
    }
    assert.throws(() => relativeAssetPath({ ...identity, root: 'other' }))
  }
  for (const bad of [null, {}, { ...backup, ...evidence }, { ...backup, kind: 'backup' }, { ...evidence, environment: 'DEV' }]) {
    assert.throws(() => relativeAssetPath(bad))
  }
})

test('AC02 · 拒绝不可移植的路径段和设备别名', () => {
  for (const id of [undefined, null, 1, ['run'], '', '.', '..', '.git', 'a/b', 'a\\b', 'C:foo', '/tmp',
    'a.', 'a ', 'a\n', 'a\0', 'NUL', 'nul.txt', 'con.X.Y', 'AUX', 'PrN', 'conin$', 'COM1', 'LPT9.txt',
    'LPT²', 'x:stream', '%2e%2e', 'a'.repeat(256), 'ＤＢ-A']) {
    assert.throws(() => relativeAssetPath({ ...evidence, runId: id }))
    assert.throws(() => relativeAssetPath({ ...backup, assetId: id }))
  }
  assert.equal(relativeAssetPath({ ...backup, assetId: 'Db_1.v2' }), 'backups/dev/database/Db_1.v2/rp-01')
})

test('AC02 · 本地和模拟远端根不同，预览不建目录，已有批次能读回同址', async t => {
  const { root, remote, resolve } = await fixture(t)
  for (const [identity, relativePath] of cases) {
    for (const dir of [root, remote]) {
      const before = await readdir(dir)
      const expected = { root: dir, relativePath, target: path.join(dir, relativePath) }
      assert.deepEqual(await resolve({ root: dir, identity }), expected)
      assert.deepEqual(await readdir(dir), before)
      await mkdir(expected.target, { recursive: true })
      assert.deepEqual(await resolve({ root: dir, identity }), expected)
    }
  }
})

test('AC02 · 边界必须明确且为本地绝对路径，阻止重叠但允许同前缀的兄弟目录', async t => {
  const { home, root, excludedRoots, resolve } = await fixture(t)
  for (const bad of [undefined, '', '.', 'repo', 'C:foo', '//invalid/share', '\\\\invalid\\share', '\\\\?\\C:\\dir',
    root + path.sep + '..' + path.sep + 'repo-assets']) {
    await assert.rejects(resolve({ root: bad }))
    await assert.rejects(resolve({ excludedRoots: [bad] }))
  }
  for (const bad of [undefined, [], 'repo']) await assert.rejects(resolve({ excludedRoots: bad }))
  await assert.rejects(resolve({ root: path.join(home, 'absent') }), { code: 'ENOENT' })
  for (const dir of excludedRoots) {
    const nested = path.join(dir, 'assets')
    await mkdir(nested)
    await assert.rejects(resolve({ root: dir }), /overlaps/)
    await assert.rejects(resolve({ root: nested }), /overlaps/)
  }
  await assert.rejects(resolve({ root: home }), /overlaps/)
  await assert.rejects(resolve({ excludedRoots: [path.join(root, 'future')] }), /overlaps/)
  assert.equal((await resolve()).root, root)
})

test('AC02 · 任一级大小写冲突、同名文件都不能接管', async t => {
  const { root, remote, resolve } = await fixture(t)
  await mkdir(path.join(root, 'evidence/dev/EAC-01/RUN-01'), { recursive: true })
  await assert.rejects(resolve(), /collision/)
  await assert.rejects(resolve({ identity: { ...evidence, workId: 'eac-01' } }), /collision/)
  await writeFile(path.join(remote, 'evidence'), '', { flag: 'wx' })
  await assert.rejects(resolve({ root: remote }), /directory/)
})

test('AC02 · 拒绝根、祖先、排除区和目标中的链接或联接点', async t => {
  const { home, root, remote, excludedRoots, resolve } = await fixture(t)
  const link = path.join(home, 'alias')
  await symlink(root, link, 'junction')
  await mkdir(path.join(root, 'sub'))
  await assert.rejects(resolve({ root: link }), /links/)
  await assert.rejects(resolve({ root: path.join(link, 'sub') }), /links/)
  await assert.rejects(resolve({ excludedRoots: [link] }), /links/)
  await symlink(excludedRoots[0], path.join(root, 'evidence'), 'junction')
  await assert.rejects(resolve(), /links/)
  const batch = (await resolve({ root: remote })).target
  await mkdir(path.dirname(batch), { recursive: true })
  await symlink(root, batch, 'junction')
  await assert.rejects(resolve({ root: remote }), /links/)
  assert.deepEqual(await readdir(excludedRoots[0]), [])
})
