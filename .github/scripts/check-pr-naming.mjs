import { readFileSync } from 'node:fs'

const taskType = '(feature|fix|docs|chore)'
const branchPattern = new RegExp('^' + taskType + '/([1-9][0-9]*)-[a-z0-9]+(?:-[a-z0-9]+)*$')
const titlePattern = new RegExp('^' + taskType + ': \\S(?:[^\\r\\n]*\\S)? \\(#([1-9][0-9]*)\\)$')

try {
  const eventPath = process.argv[2]
  if (!eventPath) throw new Error('Usage: node check-pr-naming.mjs <pull_request-event.json>')

  const event = JSON.parse(readFileSync(eventPath, 'utf8').replace(/^\uFEFF/, ''))
  const branchName = event?.pull_request?.head?.ref
  const title = event?.pull_request?.title
  const branch = typeof branchName === 'string' && branchName === branchName.trim() && branchPattern.exec(branchName)
  const pr = typeof title === 'string' && title === title.trim() && titlePattern.exec(title)

  if (!branch) throw new Error('来源分支应使用 <type>/<Issue 编号>-<小写连字符描述>。')
  if (!pr) throw new Error('PR 标题应使用 <type>: <变更摘要> (#<Issue 编号>)。')
  if (branch[1] !== pr[1] || branch[2] !== pr[2]) {
    throw new Error('PR 标题和来源分支的任务类型及 Issue 编号必须一致。')
  }

  console.log('PR 标题与来源分支命名通过。')
} catch (error) {
  console.error(error.message)
  console.error('命名规则见 docs/PROJECT.md 的「命名约定」。')
  process.exitCode = 1
}
