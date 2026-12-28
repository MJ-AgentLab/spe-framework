import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { inspectPull } from '../supporting-library/skills/create-or-reuse-pr/scripts/check-pr.mjs'
import { checkMessage } from '../supporting-library/automation/check-commits.mjs'
import { fileURLToPath, pathToFileURL } from 'node:url'

const retainRef = 'refs/heads/keep'
const write = (dir, name, content) => writeFileSync(path.join(dir, name), content)
const read = (dir, name) => readFileSync(path.join(dir, name), 'utf8')

function sandbox(t) {
  const temp = realpathSync.native(os.tmpdir())
  const root = mkdtempSync(path.join(temp, 'spe-git-'))
  t.after(() => {
    assert.equal(path.dirname(realpathSync.native(root)), temp)
    rmSync(root, { recursive: true, force: true })
  })
  const home = path.join(root, 'home')
  const empty = path.join(root, 'empty')
  mkdirSync(home)
  mkdirSync(empty)
  // Whitelist OS process-launch variables; do not inherit repository/config selectors.
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([name]) => /^(path|pathext|systemroot|comspec|windir|systemdrive)$/i.test(name)))
  Object.assign(env, {
    HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, TMP: root, TEMP: root, TMPDIR: root,
    LC_ALL: 'C', GIT_CONFIG_NOSYSTEM: '1', GIT_ATTR_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: path.join(home, 'gitconfig'), GIT_TEMPLATE_DIR: empty,
    GIT_ALLOW_PROTOCOL: 'file', GIT_TERMINAL_PROMPT: '0',
    GIT_CEILING_DIRECTORIES: temp,
    GIT_AUTHOR_NAME: 'Fixture', GIT_COMMITTER_NAME: 'Fixture',
    GIT_AUTHOR_EMAIL: 'fixture@example.invalid', GIT_COMMITTER_EMAIL: 'fixture@example.invalid',
    GIT_AUTHOR_DATE: '2001-01-01T00:00:00Z', GIT_COMMITTER_DATE: '2001-01-01T00:00:00Z',
  })
  function invoke(cwd, ...args) {
    const result = spawnSync('git', args, { cwd, env, encoding: 'utf8', timeout: 30000 })
    if (result.error) throw result.error
    assert.notEqual(result.status, null, result.stderr)
    return result
  }
  function git(cwd, ...args) {
    const result = invoke(cwd, ...args)
    assert.equal(result.status, 0, `git ${args.join(' ')}\n${result.stderr}`)
    return result.stdout.trimEnd()
  }
  git(root, 'config', '--global', 'core.hooksPath', empty)
  git(root, 'config', '--global', 'core.autocrlf', 'false')
  return { root, git, env, invoke }
}

function fixture(t, initialBranch = 'keep') {
  const { root, git, env, invoke } = sandbox(t)
  const origin = path.join(root, 'origin.git')
  const author = path.join(root, 'author')
  const initialRef = `refs/heads/${initialBranch}`
  git(root, 'init', '--bare', `--initial-branch=${initialBranch}`, origin)
  git(root, 'clone', '--no-local', origin, author)
  write(author, '.gitignore', '*.local\n')
  write(author, 'work.txt', 'baseline\n')
  write(author, 'other.txt', 'preserve\n')
  git(author, 'add', '--', '.gitignore', 'work.txt', 'other.txt')
  git(author, 'commit', '-m', 'Seed known baseline')
  git(author, 'push', 'origin', `HEAD:${initialRef}`)
  const base = git(origin, 'rev-parse', initialRef)
  assert.equal(git(author, 'rev-parse', 'HEAD'), base)
  const inspector = path.join(root, 'inspect-git.mjs')
  copyFileSync(new URL('../supporting-library/automation/inspect-git.mjs', import.meta.url), inspector)
  function runInspect(cwd, ref, ...expected) {
    const result = spawnSync(process.execPath, [inspector, cwd, ref, ...expected],
      { cwd: root, env, encoding: 'utf8', timeout: 30000 })
    if (result.error) throw result.error
    assert.notEqual(result.status, null, result.stderr)
    return result
  }
  function inspect(cwd, ref, ...expected) {
    const result = runInspect(cwd, ref, ...expected)
    assert.equal(result.status, 0, result.stderr)
    return JSON.parse(result.stdout)
  }
  return { root, author, origin, base, env, invoke, git, runInspect, inspect }
}

test('RLG · 既有无前缀 Tag 保留，按接受提交创建带注释 Tag 并只读复查', t => {
  const { author, origin, base, git, invoke } = fixture(t, 'main')
  const remoteTag = tag => git(author, 'ls-remote', '--tags', 'origin',
    'refs/tags/' + tag, 'refs/tags/' + tag + '^{}')
  git(author, 'tag', '2.3.0', base)
  git(author, 'push', 'origin', 'refs/tags/2.3.0')
  const history = remoteTag('2.3.0')
  assert.equal(history, base + '\trefs/tags/2.3.0')

  write(author, 'pyproject.toml', '[project]\nversion = "2.3.1"\n')
  git(author, 'add', 'pyproject.toml')
  git(author, 'commit', '-m', 'Accept 2.3.1')
  const sha = git(author, 'rev-parse', 'HEAD')
  git(author, 'commit', '--allow-empty', '-m', 'Later work')
  git(author, 'push', 'origin', 'main')
  assert.notEqual(git(origin, 'rev-parse', 'main'), sha)
  assert.match(git(author, 'show', sha + ':pyproject.toml'), /^version = "2\.3\.1"$/m)
  assert.equal(remoteTag('2.3.1'), '')
  git(author, 'config', 'push.followTags', 'true')
  git(author, 'tag', '-a', 'unapproved', sha, '-m', 'Local only')
  git(author, 'tag', '-a', '2.3.1', sha, '-m', 'Release 2.3.1')
  const ref = 'refs/tags/2.3.1'
  assert.equal(git(author, 'rev-parse', ref + '^{commit}'), sha)
  const standard = readFileSync(new URL('../standards/collaboration/README.md', import.meta.url), 'utf8')
  assert.ok(standard.includes('git push --no-follow-tags origin "refs/tags/${tag}:refs/tags/${tag}"'))
  git(author, 'push', '--no-follow-tags', 'origin', ref + ':' + ref)
  assert.equal(remoteTag('unapproved'), '')
  assert.deepEqual(git(origin, 'tag', '--list').split(/\r?\n/), ['2.3.0', '2.3.1'])
  const object = git(author, 'rev-parse', ref)
  assert.notEqual(object, sha)
  const publishedTag = remoteTag('2.3.1')
  assert.deepEqual(publishedTag.split(/\r?\n/), [object + '\t' + ref, sha + '\t' + ref + '^{}'])
  assert.equal(remoteTag('2.3.1'), publishedTag)
  assert.notEqual(invoke(author, 'tag', '2.3.1', 'HEAD').status, 0)
  assert.equal(remoteTag('2.3.1'), publishedTag)
  assert.equal(remoteTag('2.3.0'), history)
})

const checkTarget = fileURLToPath(new URL('../supporting-library/skills/bootstrap-project/scripts/check-target.mjs', import.meta.url))
function checkLocation(env, cwd, args, failure) {
  const result = spawnSync(process.execPath, [checkTarget, ...args], { cwd, env, encoding: 'utf8', timeout: 15000 })
  if (result.error) throw result.error
  assert.equal(result.status, failure ? 1 : 0, result.stderr || result.stdout)
  if (failure) assert.match(result.stderr, failure)
}

test('new workspace preflight uses tool location and explicit policy before any write', t => {
  const { root, env } = sandbox(t)
  const other = path.join(root, 'other')
  mkdirSync(other)
  const target = path.join(root, 'product')
  const tool = path.join(root, 'entry.ps1')
  const moved = path.join(other, 'entry.ps1')
  const policy = path.join(root, 'policy.json')
  const origin = 'https://example.invalid/product.git'
  copyFileSync(new URL('../spe-framework-clone-bare.ps1', import.meta.url), tool)
  copyFileSync(tool, moved)
  const before = ['--before', os.hostname(), target, '--policy']
  const setWorkspace = workspace => writeFileSync(policy, JSON.stringify({ workspace, origin }))
  setWorkspace('product')
  checkLocation(env, other, [...before, tool, policy, origin])
  checkLocation(env, root, [...before, moved, policy, origin], /实际写入位置/)
  checkLocation(env, root, [...before, tool, policy, origin + '-wrong'], /仓库来源/)
  checkLocation({ ...env, GIT_DIR: other }, root, [...before, tool, policy, origin], /环境变量/)
  setWorkspace('wrong')
  checkLocation(env, root, [...before, tool, policy, origin], /实际写入位置/)
  const spe = realpathSync.native(fileURLToPath(new URL('../', import.meta.url)))
  checkLocation(env, root, ['--before', os.hostname(), spe, '--path', spe], /与 SPE 重叠/)
  for (const dest of [target, path.join(other, 'product'), path.join(root, 'wrong')]) assert.ok(!existsSync(dest))
})

test('offline handoff checks the recorded repository and entry, then cleans only the temporary draft', t => {
  const { root, env, git } = sandbox(t)
  env.GIT_ALLOW_PROTOCOL = ''
  const host = os.hostname()
  const target = path.join(root, 'product')
  const copy = path.join(root, 'other', 'product')
  const temp = path.join(root, 'draft.md')
  writeFileSync(temp, '# 示例\n仅本地 Git，完善配置。\n')
  write(root, 'keep.md', 'unrelated')
  const hash = createHash('sha256').update(readFileSync(temp)).digest('hex')
  const project = path.join(target, 'PROJECT.md')
  checkLocation(env, root, ['--before', host, target, '--path', copy], /实际写入位置/)
  checkLocation(env, root, ['--before', host, target, '--path', target])
  for (const dir of [target, copy]) {
    git(root, 'init', '--initial-branch=main', dir)
    copyFileSync(temp, path.join(dir, 'PROJECT.md'))
    git(dir, 'add', 'PROJECT.md')
    git(dir, 'commit', '-m', 'Local seed')
    assert.equal(git(dir, 'remote'), '')
  }
  const seed = git(target, 'rev-parse', 'HEAD')
  assert.equal(git(copy, 'rev-parse', 'HEAD'), seed)
  checkLocation(env, root, ['--before', host, target, '--path', target], /已占用/)
  const common = path.join(target, '.git')
  const expected = [host, target, project, hash]
  const recorded = [...expected, '--git', common, seed, project]
  git(target, 'switch', '-c', 'task', seed)
  assert.equal(git(target, 'worktree', 'list', '--porcelain').match(/^worktree /gm).length, 1)
  checkLocation(env, target, [...expected, '--direct'], /仓库身份/)
  checkLocation(env, copy, [...recorded, '--direct'], /执行根/)
  checkLocation(env, target, [...recorded, host, copy], /关联目录/)
  checkLocation(env, target, [...expected, '--git', path.join(copy, '.git'), seed, project, '--direct'], /仓库身份/)
  checkLocation(env, target, [...expected, '--git', common, seed, path.join(copy, 'PROJECT.md'), '--direct'], /正本路径/)
  assert.ok(existsSync(temp))
  checkLocation(env, target, [...recorded, host, target])
  unlinkSync(temp)
  assert.ok(!existsSync(temp))
  assert.equal(read(root, 'keep.md'), 'unrelated')
  checkLocation(env, target, [...recorded, '--direct'])
  // Only the explicitly selected linked variant creates another tree, from the same local seed.
  const linked = path.join(root, 'linked')
  checkLocation(env, root, ['--before', host, linked, '--path', linked])
  git(target, 'worktree', 'add', '-b', 'parallel', linked, seed)
  const entry = path.join(linked, 'PROJECT.md')
  checkLocation(env, linked, [host, linked, entry, hash, '--git', common, seed, entry, '--direct'])
  assert.equal(git(linked, 'remote'), '')
  git(target, 'commit', '--allow-empty', '-m', 'Changed baseline')
  checkLocation(env, target, [...recorded, '--direct'], /基线/)
})

test('a bare parent requires a real pointer and the explicitly registered worktree, ref and revision', async t => {
  const { root, env, git, invoke } = sandbox(t)
  env.GIT_ALLOW_PROTOCOL = ''
  const host = os.hostname()
  const parent = path.join(root, 'project')
  const bare = path.join(parent, '.bare')
  const tree = path.join(parent, 'task')
  const sibling = path.join(parent, 'other', 'task')
  const entry = path.join(tree, 'PROJECT.md')
  const ref = 'refs/heads/topic'
  const pointer = 'gitdir: ./.bare\n'
  git(root, 'init', '--bare', '--initial-branch=main', bare)
  write(parent, '.git', pointer)
  git(bare, 'worktree', 'add', '--orphan', '-b', 'topic', tree)
  write(tree, 'PROJECT.md', '# Fixture\n')
  git(tree, 'add', 'PROJECT.md')
  git(tree, 'commit', '-m', 'Seed')
  const head = git(tree, 'rev-parse', 'HEAD')
  git(bare, 'worktree', 'add', '-b', 'sibling', sibling, head)
  const hash = createHash('sha256').update(readFileSync(entry)).digest('hex')
  const expected = [host, tree, entry, hash, '--git', bare, head, entry]
  const mode = ['--bare-parent', parent, ref]
  const client = [host, parent]
  const args = [...expected, ...mode, ...client]
  assert.equal(git(parent, 'symbolic-ref', 'HEAD'), 'refs/heads/main')
  assert.equal(invoke(parent, 'rev-parse', '--verify', '--quiet', 'HEAD').status, 1)
  checkLocation(env, parent, args)
  await t.test('the parent must resolve as a bare repository even when its HEAD is unborn', child => {
    const saved = read(bare, 'HEAD')
    child.after(() => write(bare, 'HEAD', saved))
    for (const invalid of ['', 'not a reference\n']) {
      write(bare, 'HEAD', invalid)
      assert.notEqual(invoke(parent, 'rev-parse', '--is-bare-repository').status, 0)
      checkLocation(env, parent, args, /父目录.*裸仓/)
    }
  })
  await t.test('a sibling index cannot substitute for the registered tree at the same ref and HEAD', child => {
    git(sibling, 'switch', '--ignore-other-worktrees', 'topic')
    const saved = read(tree, '.git')
    child.after(() => {
      write(tree, '.git', saved)
      git(sibling, 'switch', 'sibling')
    })
    // Git for Windows marks this fixture's .git file hidden, preventing truncation.
    unlinkSync(path.join(tree, '.git'))
    write(tree, '.git', read(sibling, '.git'))
    assert.equal(git(tree, 'symbolic-ref', 'HEAD'), ref)
    assert.equal(git(tree, 'rev-parse', 'HEAD'), head)
    assert.equal(git(tree, 'rev-parse', '--absolute-git-dir'), git(sibling, 'rev-parse', '--absolute-git-dir'))
    checkLocation(env, parent, args, /反向/)
  })
  checkLocation(env, tree, [...expected, host, tree])
  checkLocation(env, parent, [...expected, ...mode, '--direct'], /Usage/)
  checkLocation(env, parent, [...expected, ...mode], /Usage/)
  checkLocation(env, parent, [...expected, ...mode, 'other-' + host, parent], /主机/)
  checkLocation(env, parent, [...expected, ...mode, host, tree], /关联目录/)
  checkLocation(env, tree, args, /执行根/)
  checkLocation(env, parent, [...expected, '--bare-parent', parent, 'topic', ...client], /完整分支/)
  checkLocation(env, parent, [...expected, '--bare-parent', parent, 'refs/heads/sibling', ...client], /分支/)
  const forTree = dir => args.map(value => value === tree ? dir : value === entry ? path.join(dir, 'PROJECT.md') : value)
  checkLocation(env, parent, forTree(sibling), /分支/)
  const spe = realpathSync.native(fileURLToPath(new URL('../', import.meta.url)))
  checkLocation(env, parent, forTree(spe), /与 SPE 重叠/)
  const alias = path.join(parent, 'alias')
  symlinkSync(tree, alias, process.platform === 'win32' ? 'junction' : 'dir')
  checkLocation(env, parent, forTree(alias), /工作树路径/)
  const empty = path.join(parent, 'empty')
  mkdirSync(empty)
  checkLocation(env, parent, forTree(empty), /ENOENT/)
  copyFileSync(entry, path.join(empty, 'PROJECT.md'))
  copyFileSync(path.join(tree, '.git'), path.join(empty, '.git'))
  checkLocation(env, parent, forTree(empty), /裸仓登记/)
  const foreign = path.join(root, 'foreign.git')
  const unrelated = path.join(parent, 'unrelated')
  git(root, 'init', '--bare', '--initial-branch=main', foreign)
  git(foreign, 'worktree', 'add', '--orphan', '-b', 'topic', unrelated)
  checkLocation(env, parent, forTree(unrelated), /登记目录/)
  write(parent, '.git', 'gitdir: ' + foreign + '\n')
  checkLocation(env, parent, args, /自身 .bare/)
  write(parent, '.git', pointer)
  checkLocation(env, parent, args.map(v => v === bare ? foreign : v), /自身 .bare/)
  checkLocation(env, parent, args.map(v => v === hash ? '0'.repeat(64) : v), /正本版本/)
  checkLocation(env, parent, args.map(v => v === entry ? path.join(tree, 'PROJECT (1).md') : v), /正本|PROJECT.md/)
  checkLocation(env, parent, args)
  git(bare, 'worktree', 'repair', '--relative-paths', tree)
  const admin = git(tree, 'rev-parse', '--absolute-git-dir')
  assert.equal(path.isAbsolute(read(admin, 'gitdir').trimEnd()), false)
  checkLocation(env, parent, args)
  git(tree, 'commit', '--allow-empty', '-m', 'Changed HEAD')
  checkLocation(env, parent, args, /基线/)
})

test('framework status comparison detects untracked and ignored instance residue', t => {
  const { root, git } = sandbox(t)
  const framework = path.join(root, 'framework')
  git(root, 'init', '--initial-branch=main', framework)
  write(framework, '.gitignore', '*.local\n')
  git(framework, 'add', '.gitignore')
  git(framework, 'commit', '-m', 'Framework seed')
  const status = () => git(framework, '--no-optional-locks', 'status', '--porcelain=v1', '--ignored', '--untracked-files=all')
  const before = status()
  write(framework, 'PROJECT.md', 'fixture')
  write(framework, 'handoff.local', 'fixture')
  assert.match(status(), /\?\? PROJECT.md/)
  assert.match(status(), /!! handoff.local/)
  unlinkSync(path.join(framework, 'PROJECT.md'))
  assert.notEqual(status(), before)
  unlinkSync(path.join(framework, 'handoff.local'))
  assert.equal(status(), before)
})

function commitWork(git, dir, content) {
  assert.equal(git(dir, 'status', '--porcelain=v1', '--', 'work.txt'), '', 'work.txt already has changes')
  assert.equal(git(dir, 'diff', '--cached', '--name-only'), '', 'index contains another staged change')
  write(dir, 'work.txt', content + '\n')
  const blob = git(dir, 'hash-object', '--', 'work.txt')
  git(dir, 'add', '--', 'work.txt')
  git(dir, 'diff', '--cached', '--check')
  assert.equal(git(dir, 'diff', '--cached', '--name-only'), 'work.txt')
  assert.equal(git(dir, 'rev-parse', ':work.txt'), blob)
  git(dir, 'commit', '-m', content)
  assert.equal(git(dir, 'rev-parse', 'HEAD:work.txt'), blob)
  return git(dir, 'rev-parse', 'HEAD')
}

test('an occupied clone keeps its changes while a clean task worktree commits the reviewed index', t => {
  const { root, author, origin, base, git, runInspect, inspect } = fixture(t)
  write(author, 'other.txt', 'user staged\n')
  git(author, 'add', '--', 'other.txt')
  write(author, 'other.txt', 'user unstaged\n')
  write(author, 'notes.txt', 'private notes\n')
  write(author, 'settings.local', 'local override\n')
  const indexBlob = git(author, 'rev-parse', ':other.txt')
  assert.throws(() => commitWork(git, author, 'Requested correction'), /index contains another staged change/)
  const isolated = path.join(root, 'isolated')
  git(author, 'worktree', 'add', '-b', 'topic', isolated, base)
  const tip = commitWork(git, isolated, 'Requested correction')
  assert.equal(git(isolated, 'rev-parse', 'HEAD^'), base)
  assert.equal(git(isolated, 'diff', '--name-only', base, tip), 'work.txt')
  assert.equal(git(isolated, 'show', 'HEAD:work.txt'), 'Requested correction')
  assert.equal(git(isolated, 'show', 'HEAD:other.txt'), 'preserve')
  assert.equal(git(author, 'rev-parse', ':other.txt'), indexBlob)
  assert.equal(read(author, 'other.txt'), 'user unstaged\n')
  assert.equal(read(author, 'notes.txt'), 'private notes\n')
  assert.equal(read(author, 'settings.local'), 'local override\n')
  const info = inspect(author, retainRef, base)
  assert.equal(info.kind, 'checkout')
  assert.deepEqual(info.head, { ref: retainRef, oid: base })
  assert.deepEqual(info.baseline, { input: retainRef, oid: base, expectedOid: base })
  assert.deepEqual(info.changes, [
    { code: 'MM', path: 'other.txt' }, { code: '??', path: 'notes.txt' }, { code: '!!', path: 'settings.local' },
  ])
  const mismatch = runInspect(author, retainRef, tip)
  assert.equal(mismatch.status, 1)
  assert.equal(JSON.parse(mismatch.stdout).baseline.oid, base)
  assert.match(mismatch.stderr, /differs from the expected commit/)
  assert.equal(runInspect(author, 'refs/heads/absent').status, 1)
  const subdir = path.join(author, 'subdir')
  mkdirSync(subdir)
  assert.equal(runInspect(subdir, retainRef).status, 1)

  // A pathspec would commit this whole file. Leave the user's index and bytes in place.
  write(author, 'work.txt', 'user staged on task path\n')
  git(author, 'add', '--', 'work.txt')
  write(author, 'work.txt', 'user edits still in progress\n')
  const mixedBlob = git(author, 'rev-parse', ':work.txt')
  assert.throws(() => commitWork(git, author, 'Independent follow-up'), /work.txt already has changes/)
  const followUp = commitWork(git, isolated, 'Independent follow-up')
  assert.equal(git(isolated, 'rev-parse', 'HEAD^'), tip)
  assert.equal(git(author, 'rev-parse', 'HEAD'), base)
  assert.equal(git(author, 'rev-parse', ':work.txt'), mixedBlob)
  assert.equal(read(author, 'work.txt'), 'user edits still in progress\n')
  assert.equal(git(origin, 'rev-parse', retainRef), base)
  t.diagnostic(`scoped commit=${tip} parent=${base}; isolated topic follow-up=${followUp}; shared keep unchanged`)
})

test('two clones fast-forward explicitly and preserve both sides of a divergence', t => {
  const { root, author, origin, base, invoke, git, inspect } = fixture(t)
  const peer = path.join(root, 'peer')
  git(root, 'clone', '--no-local', origin, peer)
  const fetched = commitWork(git, peer, 'Peer update')
  git(peer, 'push', 'origin', `HEAD:${retainRef}`)
  assert.equal(git(author, 'rev-parse', 'refs/remotes/origin/keep'), base)
  git(author, 'fetch', '--no-tags', '--no-recurse-submodules', '--refmap=', 'origin', retainRef)
  const fetchedOid = git(author, 'rev-parse', '--verify', 'FETCH_HEAD^{commit}')
  assert.equal(fetchedOid, fetched)
  assert.equal(git(author, 'rev-parse', 'HEAD'), base)
  assert.equal(git(author, 'rev-parse', 'refs/remotes/origin/keep'), base)
  git(author, 'merge', '--ff-only', fetchedOid)
  assert.equal(git(author, 'rev-parse', 'HEAD'), fetched)

  const localTip = commitWork(git, author, 'Local change')
  const remoteTip = commitWork(git, peer, 'Peer independent change')
  git(peer, 'push', 'origin', `HEAD:${retainRef}`)
  git(author, 'fetch', 'origin', `${retainRef}:refs/remotes/origin/keep`)
  assert.equal(git(author, 'rev-parse', 'refs/remotes/origin/keep'), remoteTip)
  const diverged = inspect(author, 'refs/remotes/origin/keep', remoteTip)
  assert.equal(diverged.upstream, 'refs/remotes/origin/keep')
  assert.deepEqual(diverged.comparison, { ahead: 1, behind: 1 })
  assert.equal(git(author, 'merge-base', localTip, remoteTip), fetched)
  assert.notEqual(invoke(author, 'merge', '--ff-only', remoteTip).status, 0)
  const push = invoke(author, 'push', '--porcelain', 'origin', `HEAD:${retainRef}`)
  assert.notEqual(push.status, 0)
  assert.match(push.stdout, /\[rejected\] \(non-fast-forward\)/)
  assert.equal(git(author, 'rev-parse', 'HEAD'), localTip)
  assert.equal(read(author, 'work.txt'), 'Local change\n')
  assert.equal(git(origin, 'rev-parse', retainRef), remoteTip)
  t.diagnostic(`ff ${base} -> ${fetched}; divergence kept local=${localTip} origin/keep=${remoteTip}`)
})

test('bare repository with linked worktrees checks its named retention branch before cleanup', t => {
  const { root, origin, base, invoke, git, inspect } = fixture(t)
  const common = path.join(root, 'common.git')
  const keep = path.join(root, 'keep-tree')
  const task = path.join(root, 'task-tree')
  const notes = path.join(root, 'notes-tree')
  git(root, 'clone', '--bare', '--no-local', origin, common)
  git(common, 'worktree', 'add', keep, 'keep')
  assert.equal(git(common, 'rev-parse', '--is-bare-repository'), 'true')
  assert.equal(git(keep, 'rev-parse', '--is-bare-repository'), 'false')
  assert.equal(realpathSync.native(git(keep, 'rev-parse', '--path-format=absolute', '--git-common-dir')), common)
  const start = git(common, 'rev-parse', `${retainRef}^{commit}`)
  assert.equal(start, base)
  git(common, 'worktree', 'add', '-b', 'feature', task, start)
  const tip = commitWork(git, task, 'Feature complete')
  assert.equal(git(task, 'rev-parse', 'HEAD^'), start)
  assert.equal(invoke(common, 'merge-base', '--is-ancestor', tip, retainRef).status, 1)
  git(common, 'branch', 'unmerged-copy', tip)
  assert.notEqual(invoke(keep, 'branch', '-d', 'unmerged-copy').status, 0)
  assert.equal(git(common, 'rev-parse', 'refs/heads/unmerged-copy'), tip)

  git(common, 'worktree', 'add', '-b', 'local-notes', notes, start)
  write(notes, 'settings.local', 'keep ignored\n')
  git(notes, 'update-index', '--assume-unchanged', 'other.txt')
  write(notes, 'other.txt', 'private local adjustment\n')
  assert.equal(git(notes, 'status', '--porcelain=v1', '--untracked-files=all'), '')
  const linked = inspect(notes, start)
  assert.equal(linked.kind, 'linked-worktree')
  assert.equal(linked.commonDir, common)
  assert.deepEqual(linked.changes, [{ code: '!!', path: 'settings.local' }])
  assert.deepEqual(linked.indexExceptions, [{ flag: 'h', path: 'other.txt' }])
  write(notes, 'notes.txt', 'keep untracked\n')
  assert.notEqual(invoke(common, 'worktree', 'remove', notes).status, 0)

  const deliveryRef = 'refs/heads/lab-delivery'
  assert.equal(realpathSync.native(git(task, 'remote', 'get-url', '--push', 'origin')), origin)
  assert.equal(invoke(task, 'ls-remote', '--exit-code', '--refs', 'origin', deliveryRef).status, 2)
  git(task, 'push', 'origin', `${tip}:${deliveryRef}`)
  assert.equal(git(task, 'ls-remote', '--exit-code', '--refs', 'origin', deliveryRef), tip + '\t' + deliveryRef)
  git(keep, 'fetch', '--no-tags', '--no-recurse-submodules', '--refmap=', 'origin', deliveryRef)
  const incoming = git(keep, 'rev-parse', '--verify', 'FETCH_HEAD^{commit}')
  assert.equal(incoming, tip)
  assert.equal(git(keep, 'symbolic-ref', 'HEAD'), retainRef)
  assert.equal(git(keep, 'rev-parse', 'HEAD'), start)
  assert.deepEqual(inspect(keep, incoming).changes, [])
  git(keep, 'merge', '--ff-only', '--no-overwrite-ignore', incoming)
  git(common, '--no-replace-objects', 'merge-base', '--is-ancestor', tip, retainRef)
  const retained = inspect(common, retainRef, tip)
  assert.equal(retained.kind, 'bare')
  assert.equal(retained.changes, null)
  assert.deepEqual(new Set(retained.worktrees.map(tree => realpathSync.native(tree.path))),
    new Set([common, keep, task, notes]))
  assert.deepEqual(inspect(task, retainRef, tip).changes, [])
  git(common, 'worktree', 'remove', task)
  git(keep, 'branch', '-d', 'feature')
  assert.equal(existsSync(task), false)
  assert.equal(invoke(common, 'show-ref', '--verify', '--quiet', 'refs/heads/feature').status, 1)
  assert.equal(git(common, 'rev-parse', retainRef), tip)
  assert.equal(git(notes, 'rev-parse', 'HEAD'), base)
  assert.equal(read(notes, 'settings.local'), 'keep ignored\n')
  assert.equal(read(notes, 'notes.txt'), 'keep untracked\n')
  assert.equal(read(notes, 'other.txt'), 'private local adjustment\n')
  assert.equal(git(origin, 'rev-parse', retainRef), base)
  assert.equal(git(keep, 'ls-remote', '--exit-code', '--refs', 'origin', deliveryRef), tip + '\t' + deliveryRef)
  t.diagnostic(`pushed and fetched ${deliveryRef}=${tip}; cleaned local feature; local ${retainRef}=${tip}; shared keep=${base}; dirty sibling preserved`)
})

test('preflight identifies an unborn branch, a detached HEAD and an unresolved merge', t => {
  const { root, author, base, git, inspect, invoke, runInspect } = fixture(t)
  const emptyRepo = path.join(root, 'unborn')
  git(root, 'init', '--initial-branch=pending', emptyRepo)
  const empty = runInspect(emptyRepo, 'refs/heads/pending')
  assert.equal(empty.status, 1)
  assert.match(empty.stderr, /HEAD has no resolvable commit/)

  git(author, 'switch', '--detach', base)
  assert.deepEqual(inspect(author, retainRef).head, { ref: null, oid: base })
  git(author, 'switch', '-c', 'alternative', base)
  const alternative = commitWork(git, author, 'Alternative wording')
  git(author, 'switch', 'keep')
  const keep = commitWork(git, author, 'Current wording')
  assert.notEqual(invoke(author, 'merge', '--no-edit', alternative).status, 0)
  const indexPath = path.join(author, '.git', 'index')
  const before = readFileSync(indexPath)
  const blocked = inspect(author, alternative)
  assert.equal(blocked.head.oid, keep)
  assert.ok(blocked.operationMarkers.includes('MERGE_HEAD'))
  assert.deepEqual(blocked.changes, [{ code: 'UU', path: 'work.txt' }])
  assert.deepEqual(readFileSync(indexPath), before)
  assert.equal(git(author, 'rev-parse', 'MERGE_HEAD'), alternative)
})

const speOrigin = 'https://github.com/MJ-AgentLab/spe-framework.git'
const mainRef = 'refs/heads/main'
const powershellMissing = process.platform !== 'win32' &&
  spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', '$null']).error?.code === 'ENOENT'
const bootstrapOptions = { skip: powershellMissing ? 'PowerShell 7 is unavailable' : false }

function bootstrapFixture(t) {
  const repo = fixture(t, 'main')
  const scriptDir = path.join(repo.root, 'tool home')
  const script = path.join(scriptDir, 'spe-framework-clone-bare.ps1')
  const workspace = path.join(scriptDir, 'spe-framework')
  const common = path.join(workspace, '.bare')
  const main = path.join(workspace, 'main')
  mkdirSync(scriptDir)
  copyFileSync(new URL('../spe-framework-clone-bare.ps1', import.meta.url), script)

  function launch(cwd, branch, traceFile) {
    const args = branch === undefined ? [] : ['-Branch', branch]
    const env = {
      ...repo.env,
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: `url.${pathToFileURL(repo.origin).href}.insteadOf`,
      GIT_CONFIG_VALUE_0: speOrigin,
      ...(traceFile && { GIT_TRACE2_EVENT: traceFile }),
    }
    const result = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-File', script, ...args],
      { cwd, env, encoding: 'utf8', timeout: 30000 })
    if (result.error) throw result.error
    assert.notEqual(result.status, null, result.stderr)
    return result
  }

  function open(cwd, branch, expectedWorktree = path.join(workspace, ...(branch ?? 'main').split('/'))) {
    const result = launch(cwd, branch)
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`)
    const report = JSON.parse(result.stdout)
    assert.equal(realpathSync.native(report.workspace), workspace)
    assert.equal(report.branch, branch ?? 'main')
    assert.equal(realpathSync.native(report.worktree), expectedWorktree)
    assert.ok(Array.isArray(report.status))
    return report
  }

  function expectBlocked(cwd, occupied, branch) {
    const trace = path.join(repo.root, 'blocked-git.jsonl')
    const result = launch(cwd, branch, trace)
    assert.notEqual(result.status, 0, result.stdout)
    const asGitPath = value => value.replace(/\\/g, '/').toLowerCase()
    const output = asGitPath(`${result.stdout}\n${result.stderr}`)
    assert.ok(output.includes(asGitPath(occupied)), output)
    if (existsSync(trace)) {
      const commands = readFileSync(trace, 'utf8').trim().split('\n').filter(Boolean)
        .map(line => JSON.parse(line)).filter(event => event.event === 'cmd_name').map(event => event.name)
      assert.equal(commands.includes('fetch') || commands.includes('clone'), false, commands.join(', '))
    }
  }

  return { ...repo, workspace, common, main, open, expectBlocked }
}

test('SPE bootstrap opens its script-relative main worktree from different directories', bootstrapOptions, t => {
  const { root, author, base, git, workspace, common, main, open } = bootstrapFixture(t)
  const first = open(root)
  assert.equal(first.head, base)
  assert.equal(first.upstream, 'origin/main')
  assert.equal(first.fetchedMain, base)
  assert.deepEqual(first.status, [])
  assert.match(read(workspace, '.git'), /^gitdir: /)
  assert.equal(git(common, 'rev-parse', '--is-bare-repository'), 'true')
  assert.equal(realpathSync.native(git(workspace, 'rev-parse', '--absolute-git-dir')), common)
  assert.equal(realpathSync.native(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir')), common)
  assert.equal(git(common, 'config', '--local', '--get', 'remote.origin.url'), speOrigin)
  assert.equal(git(main, 'rev-parse', '--symbolic-full-name', '@{upstream}'), 'refs/remotes/origin/main')
  assert.equal(git(main, 'rev-parse', 'HEAD'), base)

  const repeated = open(author)
  assert.equal(repeated.head, base)
  assert.equal(repeated.upstream, 'origin/main')
  assert.equal(repeated.fetchedMain, null)
  assert.deepEqual(repeated.status, [])
})

test('SPE bootstrap starts a new task from fetched main and preserves a reused dirty task', bootstrapOptions, t => {
  const { root, author, base, git, common, main, open } = bootstrapFixture(t)
  open(root)
  const upstream = commitWork(git, author, 'Remote main advanced')
  git(author, 'push', 'origin', `HEAD:${mainRef}`)
  assert.equal(git(common, 'rev-parse', 'refs/remotes/origin/main'), base)

  const branch = 'feature/17-bootstrap'
  const created = open(author, branch)
  const taskRoot = realpathSync.native(created.worktree)
  assert.equal(created.head, upstream)
  assert.equal(created.fetchedMain, upstream)
  assert.equal(created.upstream, null)
  assert.equal(git(taskRoot, 'symbolic-ref', 'HEAD'), `refs/heads/${branch}`)
  assert.equal(git(taskRoot, 'rev-parse', 'HEAD'), upstream)
  assert.equal(git(common, 'rev-parse', 'refs/remotes/origin/main'), upstream)
  assert.equal(git(main, 'rev-parse', 'HEAD'), base)

  const local = commitWork(git, taskRoot, 'An independent local task commit')
  write(taskRoot, 'other.txt', 'operator staged this\n')
  git(taskRoot, 'add', '--', 'other.txt')
  const staged = git(taskRoot, 'rev-parse', ':other.txt')
  write(taskRoot, 'other.txt', 'operator unstaged this\n')
  write(taskRoot, 'notes.txt', 'operator notes\n')
  commitWork(git, author, 'Remote main advanced again')
  git(author, 'push', 'origin', `HEAD:${mainRef}`)
  const repeated = open(root, branch)
  assert.equal(repeated.head, local)
  assert.equal(repeated.upstream, null)
  assert.equal(repeated.fetchedMain, null)
  assert.equal(git(taskRoot, 'rev-parse', 'HEAD'), local)
  assert.equal(git(taskRoot, 'rev-parse', ':other.txt'), staged)
  assert.equal(read(taskRoot, 'other.txt'), 'operator unstaged this\n')
  assert.equal(read(taskRoot, 'notes.txt'), 'operator notes\n')
  const status = git(taskRoot, 'status', '--porcelain=v1', '--untracked-files=all').split(/\r?\n/)
  assert.deepEqual(status, ['MM other.txt', '?? notes.txt'])
  assert.deepEqual(repeated.status, status)
  assert.equal(git(common, 'rev-parse', 'refs/remotes/origin/main'), upstream)
  t.diagnostic(`old main=${base}; fetched main=${upstream}; reused local task=${local} with staged and unstaged edits`)
})

test('SPE bootstrap tracks an existing remote task branch', bootstrapOptions, t => {
  const { root, author, git, open } = bootstrapFixture(t)
  open(root)
  const branch = 'fix/18-restore-index'
  git(author, 'switch', '-c', branch)
  const remoteTask = commitWork(git, author, 'Existing remote task commit')
  git(author, 'push', 'origin', `HEAD:refs/heads/${branch}`)

  const report = open(root, branch)
  assert.equal(report.head, remoteTask)
  assert.equal(report.upstream, `origin/${branch}`)
  assert.equal(git(report.worktree, 'symbolic-ref', 'HEAD'), `refs/heads/${branch}`)
  assert.equal(git(report.worktree, 'rev-parse', 'HEAD'), remoteTask)
  assert.equal(git(report.worktree, 'rev-parse', '--symbolic-full-name', '@{upstream}'), `refs/remotes/origin/${branch}`)
})

test('SPE bootstrap rejects an unregistered task directory before fetching or changing Git state', bootstrapOptions, t => {
  const { root, author, git, workspace, common, open, expectBlocked } = bootstrapFixture(t)
  open(root)
  const branch = 'docs/19-preserve-notes'
  const occupied = path.join(workspace, ...branch.split('/'))
  mkdirSync(occupied, { recursive: true })
  write(occupied, 'operator.txt', 'operator owns this task path\n')
  commitWork(git, author, 'Remote main must remain unfetched')
  git(author, 'push', 'origin', `HEAD:${mainRef}`)
  const refs = git(common, 'show-ref')
  const registration = git(common, 'worktree', 'list', '--porcelain')
  const config = readFileSync(path.join(common, 'config'))

  expectBlocked(author, occupied, branch)

  assert.equal(read(occupied, 'operator.txt'), 'operator owns this task path\n')
  assert.equal(existsSync(path.join(occupied, '.git')), false)
  assert.equal(git(common, 'show-ref'), refs)
  assert.equal(git(common, 'worktree', 'list', '--porcelain'), registration)
  assert.deepEqual(readFileSync(path.join(common, 'config')), config)
})

test('SPE bootstrap leaves a different repository occupying its workspace root unchanged', bootstrapOptions, t => {
  const { root, author, base, git, workspace, common, expectBlocked } = bootstrapFixture(t)
  git(root, 'clone', '--no-local', author, workspace)
  write(workspace, 'operator.txt', 'operator owns this repository\n')
  const registration = git(workspace, 'worktree', 'list', '--porcelain')
  const refs = git(workspace, 'show-ref')
  const configPath = path.join(workspace, '.git', 'config')
  const config = readFileSync(configPath)

  expectBlocked(root, workspace)

  assert.equal(read(workspace, 'operator.txt'), 'operator owns this repository\n')
  assert.equal(git(workspace, 'rev-parse', 'HEAD'), base)
  assert.equal(git(workspace, 'show-ref'), refs)
  assert.equal(git(workspace, 'worktree', 'list', '--porcelain'), registration)
  assert.deepEqual(readFileSync(configPath), config)
  assert.equal(existsSync(common), false)
})

test('SPE bootstrap rejects an invalid task name without creating the workspace', bootstrapOptions, t => {
  const { root, workspace, expectBlocked } = bootstrapFixture(t)
  expectBlocked(root, workspace, 'feature/0-invalid')
  assert.equal(existsSync(workspace), false)
})

test('SPE bootstrap reuses the registered location of a moved task worktree', bootstrapOptions, t => {
  const { root, base, git, workspace, common, open } = bootstrapFixture(t)
  open(root)
  const branch = 'chore/20-move-worktree'
  const nominal = path.join(workspace, ...branch.split('/'))
  const relocated = path.join(root, 'relocated task')
  git(common, 'worktree', 'add', '-b', branch, nominal, base)
  git(common, 'worktree', 'move', nominal, relocated)
  write(relocated, 'notes.txt', 'keep the relocated worktree edit\n')
  mkdirSync(nominal, { recursive: true })
  write(nominal, 'other-operator.txt', 'keep the occupied nominal path\n')
  const registration = git(common, 'worktree', 'list', '--porcelain')

  const report = open(root, branch, relocated)

  assert.equal(report.head, base)
  assert.equal(report.fetchedMain, null)
  assert.deepEqual(report.status, ['?? notes.txt'])
  assert.equal(read(relocated, 'notes.txt'), 'keep the relocated worktree edit\n')
  assert.equal(read(nominal, 'other-operator.txt'), 'keep the occupied nominal path\n')
  assert.equal(existsSync(path.join(nominal, '.git')), false)
  assert.equal(git(common, 'worktree', 'list', '--porcelain'), registration)
})


test('one project policy drives feature, hotfix and release worktrees and submitted candidates', bootstrapOptions, t => {
  const { root, author, origin, git, env, base } = fixture(t, 'main')
  const script = path.join(root, 'spe-framework-clone-bare.ps1')
  copyFileSync(new URL('../spe-framework-clone-bare.ps1', import.meta.url), script)
  const policy = JSON.parse(readFileSync(new URL('../supporting-library/examples/git-workspace/two-branches.json', import.meta.url)))
  policy.origin = pathToFileURL(origin).href
  const policyPath = path.join(root, 'policy.json')
  writeFileSync(policyPath, JSON.stringify(policy))
  git(author, 'remote', 'set-url', 'origin', policy.origin)
  git(author, 'switch', '-c', 'develop')
  const development = commitWork(git, author, 'Distinct develop base')
  git(author, 'push', 'origin', 'develop')

  function invoke(...args) {
    const result = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-File', script, '-Policy', policyPath, ...args],
      { cwd: author, env, encoding: 'utf8', timeout: 30000 })
    if (result.error) throw result.error
    return result
  }
  function inspect(...args) {
    const result = invoke(...args)
    assert.equal(result.status, 0, result.stderr)
    return JSON.parse(result.stdout)
  }

  const feature = inspect('-Branch', 'feature/search')
  assert.equal(feature.head, development)
  assert.equal(feature.fetchedBaseline, development)
  assert.equal(feature.prTarget, 'develop')
  const hotfix = inspect('-Branch', 'hotfix/search')
  assert.equal(hotfix.head, base)
  assert.equal(hotfix.prTarget, 'main')
  const release = inspect('-Branch', 'develop')
  assert.equal(release.head, development)
  assert.equal(release.prTarget, 'main')
  assert.equal(release.fetchedBaseline, null)
  assert.equal(inspect('-PrWorktree', author).head, development) // ordinary clone
  const tip = commitWork(git, feature.worktree, 'Implement search')
  assert.notEqual(tip, feature.head)
  assert.notEqual(invoke('-PrWorktree', feature.worktree).status, 0)
  git(feature.worktree, 'push', 'origin', 'feature/search')
  const candidate = inspect('-PrWorktree', feature.worktree)
  assert.equal(candidate.head, tip)
  assert.equal(candidate.prTarget, 'develop')
  write(feature.worktree, 'notes.txt', 'preserve me\n')
  git(feature.worktree, 'add', '--', 'notes.txt')
  write(feature.worktree, 'notes.txt', 'preserve edit\n')
  const reopened = inspect('-Branch', candidate.branch)
  assert.equal(reopened.worktree, feature.worktree)
  assert.equal(reopened.head, tip)
  assert.deepEqual(reopened.status, ['AM notes.txt'])
  git(feature.worktree, 'push', 'origin', tip + ':refs/heads/feature/remote')
  const remote = inspect('-Branch', 'feature/remote')
  assert.equal(remote.head, tip)
  assert.equal(remote.upstream, 'origin/feature/remote')
  const registration = git(feature.worktree, 'worktree', 'list', '--porcelain')
  assert.notEqual(invoke('-Branch', 'feature/../escape').status, 0)
  assert.equal(git(feature.worktree, 'worktree', 'list', '--porcelain'), registration)
})

test('PR readback accepts the published candidate and reports conflicting targets, repositories and old SHAs', () => {
  const repo = { html_url: 'https://github.com/example/product' }
  const head = 'a'.repeat(40)
  const candidate = { origin: repo.html_url + '.git', branch: 'feature/search', prTarget: 'develop', head }
  const pull = { number: 8, html_url: repo.html_url + '/pull/8', state: 'open',
    head: { repo, ref: candidate.branch, sha: head }, base: { repo, ref: 'develop' } }
  for (const view of [pull, structuredClone(pull)]) {
    assert.deepEqual(inspectPull(candidate, view), { url: pull.html_url, head, target: 'develop', problems: [] })
  }
  assert.deepEqual(inspectPull(candidate, { ...pull, base: { repo, ref: 'main' } }).problems, ['unexpected target branch'])
  assert.deepEqual(inspectPull(candidate, { ...pull, head: { ...pull.head, sha: 'b'.repeat(40) } }).problems, ['candidate head changed'])
  assert.deepEqual(inspectPull(candidate, { ...pull, head: { ...pull.head, repo: { html_url: 'https://github.com/other/product' } } }).problems,
    ['unexpected source or target repository'])
  const child = { ...candidate, childPrTarget: 'parent-head', branch: 'feature/part' }
  const sub = { ...pull, number: 9, head: { ...pull.head, ref: child.branch }, base: { repo, ref: pull.head.ref } }
  assert.deepEqual(inspectPull(child, sub, pull).problems, [])
  assert.ok(inspectPull(child, sub, { ...pull, state: 'closed' }).problems.length)
})

// File-only remotes and a copy of the PowerShell entry with no adjacent dependencies.
function modelFixture(t, template = 'examples/git-workspace/git-flow.json') {
  const repo = fixture(t, 'main')
  const { root, author, origin, git, env } = repo
  copyFileSync(new URL('../spe-framework-clone-bare.ps1', import.meta.url), path.join(root, 'entry.ps1'))
  const policy = JSON.parse(readFileSync(new URL('../supporting-library/' + template, import.meta.url)))
  policy.origin = pathToFileURL(origin).href
  git(author, 'remote', 'set-url', 'origin', policy.origin)
  const taskPath = path.join(root, 'task.json')
  const policyPath = path.join(root, 'policy.json')
  const save = task => writeFileSync(taskPath, JSON.stringify(task))
  function invoke(...args) {
    writeFileSync(policyPath, JSON.stringify(policy))
    const run = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-File', path.join(root, 'entry.ps1'),
      '-Policy', policyPath, ...args], { cwd: author, env, encoding: 'utf8', timeout: 30000 })
    if (run.error) throw run.error
    assert.notEqual(run.status, null, run.stderr)
    return run
  }
  function open(...args) {
    const r = invoke(...args)
    assert.equal(r.status, 0, r.stderr)
    return JSON.parse(r.stdout)
  }
  function reject(pattern, ...args) {
    const r = invoke(...args)
    assert.notEqual(r.status, 0, r.stdout)
    assert.match(r.stderr, pattern)
  }
  return { ...repo, policy, save, taskPath, policyPath, open, reject }
}

test('unmarked dual-line policy keeps existing develop publication and unnumbered tasks', bootstrapOptions, t => {
  const { open, reject, policy } = modelFixture(t, 'examples/git-workspace/two-branches.json')
  assert.equal(policy.model, undefined)
  assert.equal(open('-ShowRoute', '-Branch', 'develop').prTarget, 'main')
  assert.equal(open('-ShowRoute', '-Branch', 'hotfix/search').baseline, 'main')
  reject(/model/i, '-ShowRoute', '-Branch', 'hotfix/search', '-Target', 'develop')
})

test('explicit single line accepts ordinary tasks only and cannot override the primary target', bootstrapOptions, t => {
  const { policy, open, reject } = modelFixture(t, 'templates/git/branch-policy.json')
  for (const type of ['feature', 'fix', 'docs', 'chore']) {
    const route = open('-ShowRoute', '-Branch', type + '/17-test')
    assert.equal(route.model, 'github-flow')
    assert.deepEqual(route.targets, ['main'])
    assert.equal(route.issue, 17)
  }
  for (const name of ['release/1.2', 'hotfix/1-test', 'feature/0-test', 'fix/no-issue']) {
    reject(/branch|route/i, '-ShowRoute', '-Branch', name)
  }
  reject(/target/i, '-ShowRoute', '-Branch', 'feature/17-test', '-Target', 'develop')
  policy.routes[0].prTarget = 'develop'
  reject(/route/i, '-ShowRoute', '-Branch', 'feature/17-test')
})

test('Git Flow rejects ambiguous, illegal and silently downgraded policy routes', bootstrapOptions, t => {
  const { open, reject, policy, root } = modelFixture(t)
  const regular = ['-Branch', 'feature/17-search']
  const route = open('-ShowRoute', ...regular)
  assert.deepEqual([route.baseline, route.target], ['develop', 'develop'])
  reject(/target/i, ...regular, '-Target', 'main')
  reject(/target|route/i, '-ShowRoute', '-Branch', 'develop', '-Target', 'main')
  reject(/target/i, '-ShowRoute', '-Branch', 'release/2.0', '-Target', 'release/2.0')
  reject(/target|task/i, '-ShowRoute', '-Branch', 'hotfix/7-timeout', '-Target', 'release/2.0')
  const release = open('-ShowRoute', '-Branch', 'release/2.0', '-Target', 'develop')
  assert.deepEqual([release.prTarget, release.target, release.baseline], ['main', 'develop', 'develop'])
  const original = structuredClone(policy)
  for (const change of [
    p => { p.model = 'unknown' }, p => { delete p.model }, p => { p.longLived.push('stable') },
    p => p.routes.push(p.routes[0]), p => { p.routes[1].action = 'existing' },
    p => { p.routes[0].prTarget = 'main' }, p => { p.routes[1].followUpTargets = ['main'] },
    p => { p.routes[2].includeAffectedReleases = 'true' }, p => { p.routes[1].source = '.*' },
  ]) {
    Object.assign(policy, structuredClone(original))
    change(policy)
    reject(/model|route|policy/i, '-ShowRoute', ...regular)
  }
  assert.ok(!existsSync(path.join(root, policy.workspace)))
})

test('independent release uses develop, verifies the published head and supports two actual integrations', bootstrapOptions, t => {
  const { author, git, policy, save, taskPath, open, reject } = modelFixture(t)
  git(author, 'switch', '-c', 'develop')
  const start = commitWork(git, author, 'feat: add reports (#8)')
  git(author, 'push', 'origin', 'develop')
  const branch = 'release/2.0'
  const task = { branch, origin: policy.origin, issue: 42, baselineRef: 'refs/heads/develop',
    baselineOid: start, baselineEvidence: 'release scope 42' }
  save(task)
  const args = ['-Task', taskPath]
  const rel = open('-Branch', branch, ...args)
  assert.equal(rel.head, start)
  const head = commitWork(git, rel.worktree, 'fix: fix report (#42)')
  const check = ['-PrWorktree', rel.worktree, ...args]
  reject(/not pushed|changed/i, ...check)
  git(rel.worktree, 'push', 'origin', branch)
  const candidate = open(...check)
  assert.equal(candidate.head, head)
  save({ ...task, head: start })
  reject(/head/i, ...check)
  save({ ...task, head })
  assert.deepEqual(candidate.targets, ['main', 'develop'])
  assert.equal(candidate.targetOid, git(author, 'rev-parse', 'main'))
  reject(/target/i, ...check, '-Target', 'release/other')
  git(author, 'fetch', 'origin')
  git(author, 'switch', 'main')
  git(author, 'merge', '--no-ff', '--no-edit', head)
  git(author, 'push', 'origin', 'main')
  git(author, 'switch', 'develop')
  write(author, 'next.txt', 'next version\n')
  git(author, 'add', 'next.txt')
  git(author, 'commit', '-m', 'feat: next version (#43)')
  git(author, 'push', 'origin', 'develop')
  git(rel.worktree, 'fetch', 'origin')
  const next = open(...check, '-Target', 'develop')
  assert.equal(next.targetOid, git(author, 'rev-parse', 'develop'))
  assert.equal(next.prTarget, 'main')
  assert.equal(next.target, 'develop')
  git(author, 'merge', '--no-ff', '--no-edit', head)
  git(author, 'push', 'origin', 'develop')
  for (const ref of ['main', 'develop']) git(author, 'merge-base', '--is-ancestor', head, ref)
  assert.equal(git(author, 'ls-tree', 'main', 'next.txt'), '')
  save({ ...task, baselineOid: git(author, 'rev-parse', 'develop') })
  reject(/ancestor|baseline/i, ...check)
})

test('hotfix pins a published tag and rechecks live release inventory in a clone and linked tree', bootstrapOptions, t => {
  const { author, git, invoke, policy, base, save, taskPath, open, reject } = modelFixture(t)
  git(author, 'tag', '-a', 'v1', '-m', 'published', base)
  const current = commitWork(git, author, 'feat: next (#9)')
  git(author, 'branch', 'develop')
  git(author, 'branch', 'release/2.0')
  git(author, 'push', 'origin', 'main', 'develop', 'release/2.0', 'refs/tags/v1')
  const branch = 'hotfix/73-timeout'
  const release = { branch: 'release/2.0', oid: current, issue: 42, impact: 'affected', evidence: 'affected by timeout' }
  const task = { branch, origin: policy.origin, issue: 73, baselineRef: 'refs/tags/v1',
    baselineOid: base, baselineEvidence: 'published v1', releases: [release], inventoryEvidence: 'release survey' }
  const args = ['-Task', taskPath]
  save({ ...task, baselineOid: current })
  reject(/tag/i, '-Branch', branch, ...args)
  save(task)
  const fix = open('-Branch', branch, ...args)
  assert.equal(fix.head, base)
  assert.equal(fix.fetchedMain, current)
  const head = commitWork(git, fix.worktree, 'fix: retry (#73)')
  git(fix.worktree, 'push', 'origin', branch)
  const select = ['-Target', release.branch, ...args]
  const linked = open('-PrWorktree', fix.worktree, ...select)
  assert.deepEqual(linked.targets, ['main', 'develop', release.branch])
  git(author, 'fetch', 'origin')
  git(author, 'switch', '-c', branch, '--track', 'origin/' + branch)
  const clone = open('-PrWorktree', author, ...select)
  assert.equal(clone.head, head)
  assert.equal(clone.targetOid, current)
  assert.equal(clone.policyHash, linked.policyHash)
  save({ ...task, releases: [{ ...release, impact: 'unaffected' }] })
  reject(/target/i, '-PrWorktree', author, ...select)
  save({ ...task, issue: 74 })
  reject(/identity|issue/i, '-PrWorktree', author, ...select)
  save(task)
  // All three lines have changed since v1. Stop with a real conflict at
  // each target, recover only its file, and keep the published fix intact.
  for (const target of ['main', 'develop', release.branch]) {
    git(fix.worktree, 'fetch', 'origin')
    const step = open('-PrWorktree', fix.worktree, '-Target', target, ...args)
    assert.equal(step.head, head)
    assert.equal(step.targetOid, current)
    git(author, 'switch', target)
    assert.equal(invoke(author, 'merge', '--no-ff', '--no-edit', head).status, 1)
    assert.equal(git(author, 'rev-parse', 'MERGE_HEAD'), head)
    assert.equal(git(author, 'status', '--short'), 'UU work.txt')
    write(author, 'work.txt', 'next version with retry\n')
    git(author, 'add', '--', 'work.txt')
    git(author, 'commit', '-m', 'fix: preserve timeout change (#73)')
    git(author, 'push', 'origin', target)
    git(author, 'merge-base', '--is-ancestor', head, target)
    assert.equal(git(author, 'show', target + ':work.txt'), 'next version with retry')
  }
  reject(/inventory/i, '-PrWorktree', fix.worktree, ...select)
  release.oid = git(author, 'rev-parse', release.branch)
  save(task)
  assert.equal(open('-PrWorktree', fix.worktree, ...select).targetOid, release.oid)
  git(author, 'push', 'origin', 'main:refs/heads/release/3.0')
  reject(/inventory/i, '-PrWorktree', fix.worktree, ...select)
})

test('commit grammar separates task type, optional scopes, breaking footers and exact references', () => {
  for (const m of ['feat(io)!: use UTF-8 (#42)', 'docs: migration\n\nRefs: #42',
    'chore: remove flag (#42)\n\nBREAKING-CHANGE: flag removed', 'fix: correct value\n\nBREAKING CHANGE: change (#42)']) {
    assert.deepEqual(checkMessage(m, '#42'), [])
  }
  for (const m of ['feat(): missing (#42)', 'feature: old (#42)', 'feat: desc (#420)', 'fix:desc (#42)',
    'docs: title\nRefs: #42', 'feat: desc (#42)\n\nbreaking change: update', 'feat: desc (#42)\n\nBREAKING CHANGE:']) {
    assert.ok(checkMessage(m, '#42').length, m)
  }
  assert.deepEqual(checkMessage('fix: update\n\nRefs: TASK-12', 'TASK-12'), [])
})

test('commit CLI pins history, applies the approved boundary and rejects invented exceptions', t => {
  const f = fixture(t, 'main')
  const { git, author, base } = f
  const branch = 'feature/42-search'
  git(author, 'switch', '-c', branch)
  const old = commitWork(git, author, 'feature: old (#42)')
  const task = { branch, issue: 42, head: old, baselineOid: base, commitRule: { mode: 'legacy', decision: 'current PROJECT' } }
  const run = expected => commitReport(f, task, expected)?.commits
  run(0)
  const fix = commitWork(git, author, 'fix(api): encode (#42)')
  run(2) // stale head
  task.head = fix
  run(1)
  task.commitRule = { mode: 'conventional', decision: 'approved transition', effectiveAfter: old }
  assert.deepEqual(run(0).map(x => x.rule), ['historical', 'conventional'])
  task.head = commitWork(git, author, 'test: check encoding\n\nRefs: #42')
  run(1)
  task.commitRule.extraTypes = ['test']
  run(0)
  task.commitRule.exceptions = [{ oid: fix, kind: 'sync-merge', evidence: 'not a merge' }]
  run(2)
  delete task.commitRule.exceptions
  git(author, 'switch', 'main')
  write(author, 'other.txt', 'sync\n')
  git(author, 'commit', '-am', 'docs: unrelated previously accepted guide (#99)')
  const incoming = git(author, 'rev-parse', 'HEAD')
  git(author, 'switch', branch)
  git(author, 'merge', '--no-ff', '--no-edit', 'main')
  task.head = git(author, 'rev-parse', 'HEAD')
  run(1)
  task.commitRule.exceptions = [{ oid: task.head, kind: 'sync-merge', evidence: 'reviewed sync' }]
  run(1) // foreign task needs its exact import boundary
  task.commitRule.exceptions[0].incomingOid = incoming
  run(0)
  task.head = commitWork(git, author, 'feature: post-transition (#42)')
  assert.deepEqual(run(1).filter(c => c.errors.length).map(c => c.id), [task.head])
})

function commitReport({ root, author, env }, task, expected) {
  const entry = fileURLToPath(new URL('../supporting-library/automation/check-commits.mjs', import.meta.url))
  write(root, 'task.json', JSON.stringify(task))
  const r = spawnSync(process.execPath, [entry, author, 'task.json'], { cwd: root, env, encoding: 'utf8', timeout: 10000 })
  assert.equal(r.status, expected, r.stdout + r.stderr)
  if (expected !== 2) return JSON.parse(r.stdout)
}

test('merge format exceptions still check closure on the actual synchronization commit', t => {
  const f = fixture(t, 'main')
  const { git, author, base } = f
  const branch = 'hotfix/42-timeout'
  git(author, 'switch', '-c', branch)
  commitWork(git, author, 'fix: timeout (#42)')
  const task = { branch, issue: 42, baselineOid: base,
    commitRule: { mode: 'conventional', decision: 'approved', effectiveAfter: base, exceptions: [] } }
  for (const close of [false, true]) {
    git(author, 'switch', 'main')
    write(author, 'other.txt', String(close) + '\n')
    git(author, 'commit', '-am', 'accepted task: Closes #88')
    const incomingOid = git(author, 'rev-parse', 'HEAD')
    git(author, 'switch', branch)
    git(author, 'merge', '--no-ff', '-m', 'Sync main\n\n' + (close ? 'Closes' : 'Refs') + ' #42', 'main')
    task.head = git(author, 'rev-parse', 'HEAD')
    task.commitRule.exceptions.push({ oid: task.head, kind: 'sync-merge', incomingOid, evidence: 'reviewed' })
    const { commits } = commitReport(f, task, close ? 1 : 0)
    assert.equal(commits.find(c => c.id === incomingOid).rule, 'imported')
    assert.deepEqual(commits.at(-1).errors, close ? ['premature issue closure'] : [])
  }
})

test('zero stabilization commits on a release do not certify differences against main', t => {
  const f = fixture(t, 'main')
  const { git, author, base } = f
  git(author, 'switch', '-c', 'develop')
  const head = commitWork(git, author, 'feat: work (#88)')
  const branch = 'release/2.0'
  git(author, 'switch', '-c', branch)
  assert.equal(git(author, 'rev-list', '--count', 'main..HEAD'), '1')
  const task = { branch, issue: 42, head, baselineRef: 'refs/heads/develop', baselineOid: head, baselineEvidence: 'cut',
    commitRule: { mode: 'conventional', decision: 'approved', effectiveAfter: base } }
  const report = commitReport(f, task, 0)
  assert.deepEqual(report.commits, [])
  assert.equal(report.formatStatus, 'not-applicable')
  commitReport(f, { ...task, baselineRef: 'refs/heads/main' }, 2)
  commitReport(f, { ...task, baselineEvidence: '' }, 2)
  for (const branch of ['feature/42-empty', 'hotfix/42-empty']) {
    git(author, 'switch', '-c', branch)
    commitReport(f, { ...task, branch }, 2)
  }
})

test('Model B stabilization pins one release in both workspace layouts and commit checks', bootstrapOptions, t => {
  const f = modelFixture(t)
  const { git, author, base, open, reject, policy, save, taskPath } = f
  git(author, 'branch', 'develop')
  const release = 'release/2.0', branch = 'fix/43-timeout'
  git(author, 'switch', '-c', release)
  const cut = commitWork(git, author, 'chore: stabilize (#42)')
  git(author, 'push', 'origin', release, 'develop')
  const task = { model: 'git-flow', origin: policy.origin, branch, issue: 43, scope: 'timeout',
    baselineRef: 'refs/heads/' + release, baselineOid: cut, baselineEvidence: 'observed release tip',
    stabilization: { branch: release, issue: 42, scope: 'reports', status: 'active', tip: cut, evidence: 'fix for 42' },
    commitRule: { mode: 'conventional', decision: 'adopted', effectiveAfter: cut } }
  const args = ['-Branch', branch, '-Task', taskPath]
  save(task)
  const route = open('-ShowRoute', ...args)
  assert.deepEqual([route.route, route.baseline, route.prTarget, route.targets], ['stabilization', release, release, [release]])
  assert.equal(open('-ShowRoute', '-Branch', branch).prTarget, 'develop')
  reject(/target/i, '-ShowRoute', ...args, '-Target', 'develop')
  reject(/target/i, '-ShowRoute', '-Branch', branch, '-Target', release)
  for (const edit of [{ status: 'inactive' }, { issue: 43 }, { scope: '' }, { branch: 'main' }, { tip: base }]) {
    save({ ...task, stabilization: { ...task.stabilization, ...edit } })
    reject(/stabilization/i, '-ShowRoute', ...args)
  }
  save({ ...task, branch: 'feature/43-timeout' })
  reject(/stabilization/i, '-ShowRoute', '-Branch', 'feature/43-timeout', '-Task', taskPath)
  save(task)
  const fix = open(...args)
  assert.equal(fix.head, cut)
  assert.equal(fix.fetchedBaseline, cut)
  task.head = commitWork(git, fix.worktree, 'fix: bound timeout (#43)')
  git(fix.worktree, 'push', 'origin', branch)
  git(author, 'fetch', 'origin')
  git(author, 'switch', '-c', branch, '--track', 'origin/' + branch)
  save(task)
  for (const dir of [fix.worktree, author]) {
    const c = open('-PrWorktree', dir, '-Task', taskPath)
    assert.equal(c.targetOid, cut)
    assert.deepEqual(c.stabilization, task.stabilization)
  }
  commitReport(f, task, 0)
  commitReport(f, { ...task, stabilization: { ...task.stabilization, tip: base } }, 2)
  task.head = commitWork(git, author, 'fix: tighten (#43)\n\nCloses #42')
  commitReport(f, task, 1)
  git(author, 'switch', 'main')
  write(author, 'other.txt', 'unrelated change\n')
  git(author, 'commit', '-am', 'chore: unrelated (#99)')
  git(author, 'switch', branch)
  git(author, 'merge', '--no-ff', '-m', 'Sync main', 'main')
  task.head = git(author, 'rev-parse', 'HEAD')
  git(author, 'push', 'origin', branch)
  commitReport(f, task, 2)
  reject(/merged history/i, '-PrWorktree', author, '-Task', taskPath)
  git(author, 'switch', release)
  commitWork(git, author, 'chore: another release change (#42)')
  git(author, 'push', 'origin', release)
  git(author, 'switch', branch)
  reject(/release tip changed/i, '-PrWorktree', author, '-Task', taskPath)
})
