---
name: manage-git-workspace
description: 确认 Git 仓库和任务基线，在指定工作树准备分支与提交，核对同步方向，或清理已获准回收的工作树和分支。
---

# 管理 Git 工作区

直接读取本文件及项目采用的 [Git 工程管理标准](../../../standards/version-control/README.md)。下文是 PowerShell 命令示例。按委托选用相应段落，逐项执行并检查输出和 `$LASTEXITCODE`；依赖的前一步失败即停。变量取自本次任务已核实的对象。只要求调查时，交付检查结果，到此结束。

采用[分支策略与裸工作区](../../../standards/version-control/workspace-policy.md)时，从实际返回的 worktree 继续；开发后把该路径交给[创建或复用 PR](../create-or-reuse-pr/SKILL.md)，重新读取候选。

使用[显式模型](../../examples/git-workspace/README.md)时先对照已确认的 PROJECT 和策略版本，逐目标固定基线与实际来源。发布从 develop 分出独立 release，热修从准确的发布提交开始。回灌及恢复位置核实前保留所需来源。本地或未启用 PR 的项目按实际集成方式留证。

## 确认工作位置与起点

将 `$workRoot` 设为具名工作树的绝对根路径，`$baseRef` 设为项目选定的完整引用（如 `refs/heads/main`）或完整提交 ID。先确认目录和 Git 识别的根一致。可从框架根调用[只读工作区检查器](../../automation/inspect-git.mjs)。当任务已给定预期基线时，加上独立取得的完整 ID 作为最后一个参数。

```powershell
node supporting-library/automation/inspect-git.mjs "$workRoot" "$baseRef"
```

检查 JSON 中的仓库、分支与基线，并核对工作树占用、暂存与文件变化。工具使用本地 Git 查询，`git status` 可能调用仓库配置的内容过滤器。在信任仓库与其 Git 配置时使用；要求严格无副作用且过滤器未经核实时，仅查询引用和工作树登记，将文件状态列为未知。没有 Node 时，可逐条运行以下查询。裸仓库从工作树清单选取实际检出目录；尚无首个提交时按标准处理初始化。

```powershell
git -C "$workRoot" rev-parse --show-toplevel --absolute-git-dir --path-format=absolute --git-common-dir
git -C "$workRoot" worktree list --porcelain
git -C "$workRoot" status --short --branch --untracked-files=all
git -C "$workRoot" rev-parse --verify --end-of-options "${baseRef}^{commit}"
```

将核实后的完整基线提交记为 `$baseOid`。若分支已存在，从登记的工作树核对其尖端与未提交修改；已被占用或存在任务外暂存时，可在获准的新位置独立开展。新建时，将 `$taskBranch` 设为未占用的分支名，`$taskRoot` 设为已核实的空闲绝对路径。执行 `git -C "$workRoot" worktree add -b "$taskBranch" "$taskRoot" "$baseOid"`。在新目录用检查器核对根、公共 Git 目录、分支和 HEAD。复用现有工作树时，`$taskRoot` 指向该工作树。

## 按任务范围提交

先用 `git -C "$taskRoot" diff --cached --name-status` 检查整个暂存区，用 `git -C "$taskRoot" status --short --untracked-files=all` 找出暂存外变化。先按文件名排除不宜读取的内容。发现任务外的既有暂存项时，保留当时的索引，选择独立工作树或等待归属明确。在独立树只重做或转入已核实的任务修改。

令 `$taskFile` 为相对工作树根的文件名。整文件都属本次时用 `git --literal-pathspecs -C "$taskRoot" add -- "$taskFile"`；已跟踪文件混有其他人的修改时可用 `git --literal-pathspecs -C "$taskRoot" add -p -- "$taskFile"` 逐块选择。无交互终端或无法拆开时，使用独立树。核对完整的 `git -C "$taskRoot" diff --cached` 和保留在工作树的 `git -C "$taskRoot" diff`，逐项确认新建、修改、改名或删除的内容；涉及未获准读取的敏感文件，暂停相关提交。

记录当前 HEAD。已获本地提交授权且暂存内容准确时，给 `$commitMessage` 赋本次提交说明，执行 `git -C "$taskRoot" commit -m "$commitMessage"`。按暂存块提交时使用这个无路径形式；给 commit 附文件路径会取该路径的工作树内容。提交后用 `git -C "$taskRoot" show --format=fuller --stat HEAD`、`git -C "$taskRoot" rev-list --parents -n 1 HEAD` 和工作树状态核对实际变更、父提交与保留内容。测试曾读入额外修改时，说明其影响或在干净的该提交上复核。

## 获取并比较指定分支

先确认是更新本地同名分支，还是把另一条基线集成到任务分支。核对当前分支和上游、远端身份、获准读取的完整远端分支名 `$remoteRef`（如 `refs/heads/main`）及远端名 `$remoteName`。只用本地缓存时注明时效。允许获取该分支时，下面的获取使用明确的源，并清空本次获取的引用映射；获取成功后立即读取本工作树的 FETCH_HEAD 并保存其完整提交 ID。同一工作树有并行获取时，FETCH_HEAD 可能被覆盖；整合前另查指定远端分支的实际尖端与所得 ID 一致，无法确认时保留当前分支。

```powershell
git -C "$taskRoot" fetch --no-tags --no-recurse-submodules --refmap= "$remoteName" "$remoteRef"
if ($LASTEXITCODE -ne 0) { throw '获取失败，保留当前分支' }
$incomingOid = git -C "$taskRoot" rev-parse --verify 'FETCH_HEAD^{commit}'
if ($LASTEXITCODE -ne 0) { throw '无法确定获取的提交' }
$localOid = git -C "$taskRoot" rev-parse --verify HEAD
if ($LASTEXITCODE -ne 0) { throw '无法确定当前提交' }
git -C "$taskRoot" rev-list --left-right --count "$localOid...$incomingOid"
```

左、右计数分别表示仅在本地和仅在获取来源中的提交。两项为零时已一致；只有左项时记录本地领先。只有右项时，若允许更新本地分支，复核仍在目标分支、HEAD 仍等于 `$localOid`、工作区可安全更新，再用 `git -C "$taskRoot" merge --ff-only --no-overwrite-ignore "$incomingOid"` 并核对 HEAD。双方均有提交时先查独有变更；浅克隆缺失比较依据或查询失败时保留未知。分叉或进行中操作按项目策略确认恢复点。只有另有推送委托才核实目标引用并推送；结果不明先查实际远端引用。

## 回收具名工作树或分支

从另一个已核实并保留的工作树 `$keepRoot` 操作。确认目标是获准回收的关联工作树，逐项查工作树登记、目标分支与尖端、锁定、进行中的操作及用户文件。用下面命令查出忽略文件和未跟踪文件；遇到未知文件、嵌套仓库、子模块或尚在使用的工作树时，先保留并厘清归属。

```powershell
git -C "$keepRoot" worktree list --porcelain
git -C "$taskRoot" status --short --ignored --untracked-files=all
git -C "$taskRoot" ls-files --others --ignored --exclude-standard
git -C "$taskRoot" ls-files -v | Select-String -CaseSensitive '^[a-zS] '
git --no-replace-objects -C "$keepRoot" merge-base --is-ancestor "$taskTipOid" "$keepOid"
```

索引标记为 assume-unchanged 或 skip-worktree 的路径可能没有出现在普通状态输出中。用上面 `ls-files -v` 的结果或检查器的 `indexExceptions` 找到这些路径，核对实际文件及保留需求。清理依据应使用原始提交关系；存在旧式 graft 或历史不完整而无法可靠核对时，保留引用。

`$taskTipOid` 和 `$keepOid` 分别取自准确的待清理尖端和项目指定的保留引用。祖先检查 0 表示可从保留提交到达该尖端，1 表示不可达，其他错误表示结果未知。清理前再次确认两引用仍指向核对过的提交，目标绝对路径、公共 Git 目录和占用仍一致。已获准移除工作树时使用 `git -C "$keepRoot" worktree remove "$taskRoot"`；重新读取清单、确认其分支已释放。只有本地分支也被点名且仍满足保留条件时，才执行 `git -C "$keepRoot" branch -d -- "$taskBranch"`。拒绝或中断时重查实际引用、登记与残留路径，记录已完成部分及尚需处理的对象。
