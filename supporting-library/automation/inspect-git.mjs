// node inspect-git.mjs ROOT FULL_REF_OR_COMMIT [EXPECTED_BASE_OID]
import { spawnSync } from 'node:child_process'
import { existsSync, realpathSync } from 'node:fs'
import path from 'node:path'

const fullOid = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i
const repositoryOverrides = [
  'GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE',
  'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_NAMESPACE', 'GIT_SHALLOW_FILE',
]

function inspect(rootArg, baselineInput, expectedOid = null) {
  const root = realpathSync.native(rootArg)
  const override = repositoryOverrides.find(name => process.env[name])
  if (override) throw Error('Repository location overridden by ' + override)

  const env = {
    ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_NO_LAZY_FETCH: '1',
    GIT_TERMINAL_PROMPT: '0', GIT_ALLOW_PROTOCOL: '', GIT_NO_REPLACE_OBJECTS: '1',
  }
  function git(args, allowedFailure) {
    const result = spawnSync('git', [
      '--no-optional-locks', '-c', 'core.fsmonitor=false', '-C', root, ...args,
    ], { env, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, windowsHide: true })
    if (result.error) throw result.error
    if (result.status === 0) return result.stdout
    if (result.status !== null && result.status === allowedFailure) return null
    throw Error(result.stderr.trim() || 'Git query failed: ' + args[0])
  }
  function line(args) {
    return git(args).replace(/[\r\n]+$/, '')
  }

  const bare = line(['rev-parse', '--is-bare-repository']) === 'true'
  const gitDir = realpathSync.native(line(['rev-parse', '--absolute-git-dir']))
  const commonDir = realpathSync.native(line(['rev-parse', '--path-format=absolute', '--git-common-dir']))
  const actualRoot = bare ? gitDir : realpathSync.native(line(['rev-parse', '--show-toplevel']))
  if (path.relative(root, actualRoot) !== '') throw Error('Expected exact repository root: ' + actualRoot)

  if (expectedOid !== null && !fullOid.test(expectedOid)) throw Error('Expected baseline must be a full commit OID')
  const headOid = git(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}'], 1)?.trimEnd()
  if (!headOid) throw Error('HEAD has no resolvable commit. Check initialization and the selected repository.')
  let object = baselineInput
  if (baselineInput.startsWith('refs/')) {
    git(['check-ref-format', baselineInput])
    object = line(['show-ref', '--verify', '--hash', baselineInput])
  } else if (!fullOid.test(baselineInput)) {
    throw Error('Baseline must be a full refs/... name or a full commit OID')
  }
  const baseOid = line(['rev-parse', '--verify', object + '^{commit}'])
  if (!baselineInput.startsWith('refs/') && baseOid !== object.toLowerCase()) {
    throw Error('The supplied object is not a commit')
  }
  const headRef = git(['symbolic-ref', '--quiet', 'HEAD'], 1)?.trimEnd() ?? null
  const [ahead, behind] = line(['rev-list', '--left-right', '--count', headOid + '...' + baseOid])
    .split(/\s+/).map(Number)
  const worktrees = git(['worktree', 'list', '--porcelain', '-z']).split('\0\0')
    .filter(Boolean).map(record => {
      const fields = record.split('\0')
      const value = key => fields.find(field => field.startsWith(key + ' '))?.slice(key.length + 1)
      return {
        path: value('worktree'), ref: value('branch') ?? null, oid: value('HEAD') ?? null,
        bare: fields.includes('bare'), locked: fields.some(f => /^locked(?: |$)/.test(f)),
        prunable: fields.some(f => /^prunable(?: |$)/.test(f)),
      }
    })
  const changes = bare ? null : git([
    'status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=normal',
    '--ignored=matching', '--ignore-submodules=none',
  ]).split('\0').filter(Boolean).map(row => ({ code: row.slice(0, 2), path: row.slice(3) }))
  // Lowercase tags indicate assume-unchanged; S/s denotes skip-worktree.
  const indexExceptions = bare ? null : git(['ls-files', '-v', '-z']).split('\0')
    .filter(row => /^[a-zS] /.test(row)).map(row => ({ flag: row[0], path: row.slice(2) }))
  const remoteList = line(['remote'])
  const upstream = headRef && !bare
    ? line(['for-each-ref', '--format=%(upstream)', '--count=1', headRef]) || null
    : null
  const operationMarkers = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply', 'sequencer', 'BISECT_START']
    .filter(name => existsSync(path.join(gitDir, name)))
  if (line(['rev-parse', '--verify', 'HEAD^{commit}']) !== headOid ||
      (git(['symbolic-ref', '--quiet', 'HEAD'], 1)?.trimEnd() ?? null) !== headRef ||
      (baselineInput.startsWith('refs/') && line(['show-ref', '--verify', '--hash', baselineInput]) !== object)) {
    throw Error('HEAD or the baseline changed during inspection. Inspect again.')
  }
  const linked = path.relative(gitDir, commonDir) !== ''
  return {
    root, gitDir, commonDir, kind: bare ? 'bare' : linked ? 'linked-worktree' : 'checkout',
    head: { ref: headRef, oid: headOid }, upstream, remotes: remoteList ? remoteList.split(/\r?\n/) : [],
    baseline: { input: baselineInput, oid: baseOid, expectedOid }, comparison: { ahead, behind },
    shallow: line(['rev-parse', '--is-shallow-repository']) === 'true', worktrees, changes, indexExceptions, operationMarkers,
  }
}

try {
  const args = process.argv.slice(2)
  if (args.length < 2 || args.length > 3) throw Error('Usage: node inspect-git.mjs ROOT FULL_REF_OR_COMMIT [EXPECTED_BASE_OID]')
  const report = inspect(...args)
  process.stdout.write(JSON.stringify(report, null, 2) + '\n')
  if (report.baseline.expectedOid && report.baseline.oid !== report.baseline.expectedOid.toLowerCase()) {
    throw Error('Baseline OID differs from the expected commit')
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
