---
name: create-or-reuse-pr
description: 从普通 Git 检出或关联工作树向 GitHub 提出 PR、恢复已有 PR 或排查来源与目标冲突时使用。按采用项目的分支策略核实已推送的准确候选，再创建或复用对应任务的 PR。
---

# 创建或复用 PR

准备实际工作树根、任务与本段交付范围、目标仓库、授权，以及[采用项目的分支策略](../../../standards/version-control/workspace-policy.md)。履行项目的提交与推送约定。工作区入口提供 `worktree`，普通检出直接给根目录。

1. **重新读取已发布的来源。** 在提交和获准推送后，运行下列命令。入口可用[候选中的独立脚本](../../../spe-framework-clone-bare.ps1)的完整路径。SPE 默认策略省略 `-Policy`，采用项目传入同一份项目文件。脚本核对工作树根、当前分支、策略与 origin 的实际拉取和推送 URL，以及远端同名分支的完整 SHA。失败时保留现场，按授权补推或调查差异。

   ```powershell
   $json = & $entry -Policy $policy -PrWorktree $worktree
   if (-not $?) { throw '重新核实来源工作树及已推送版本' }
   $candidate = $json | ConvertFrom-Json
   $json | Set-Content -Encoding utf8 -LiteralPath $candidateFile
   ```

2. **确定目标与任务。** 从 `origin` 核实 GitHub 主机和 owner/repo，显式传给平台命令。主 PR 采用 `prTarget`；如项目允许子 PR，从关联的开放主 PR 取得并核对其来源分支与所属仓库。保存实际 Issue、主或子 PR 身份和本段覆盖条件。若策略要求 Issue，先回读其存在、标题、任务关联及命名。部分交付用普通引用并记录余项。

3. **查重和接续。** 按同一任务的关联记录和来源分别查询全部相关开放、已合并及已关闭 PR。可分页执行 `gh api --paginate "repos/$repo/pulls?state=all&per_page=100"`，结合 Issue 时间线、PR 正文及既有交付记录核实范围。逐项比对来源仓库、分支、目标、角色和本段覆盖条件。同一段已合并，转收尾；已关闭未合并，先核实关闭原因。匹配的开放 PR 执行第 5 步并返回原 URL。发现同源目标错误、同任务范围有冲突、或违反同 Issue 主 PR 数量约定时，报告 PR 及差异，保留现场。有多个候选或范围不清时，回读直接关联与历史决定；平台读取失败时先补证。

4. **按授权提出。** 准备符合采用项目模板的标题及正文文件。确认没有可复用对象后，重新核对已推送候选，然后显式指定 head 和 base。
   ```powershell
   gh pr create --repo $repo --head $candidate.branch --base $target --title $title --body-file $bodyFile
   ```
   `$target` 取自第 2 步。创建超时、重复或返回不明时重新执行查重；已有人创建同一对象时转入复用。该流程处理选定 origin 内的分支；遇到其他来源仓库时保留其身份并按项目实际的跨仓库流程处理。

5. **回读并交付。** 从核实的目标仓库读取实际 PR 元数据。再次执行第 1 步，确认来源和 SHA 仍与本次送审版本相同，再将两个结果输入[核对脚本](scripts/check-pr.mjs)。每次创建、复用或恢复都执行这步。可用 PowerShell 7 和 Node.js 22：
   ```powershell
   $pull = gh api "repos/$repo/pulls/$number"
   if ($LASTEXITCODE) { throw '无法回读 PR' }
   $pull | Set-Content -Encoding utf8 -LiteralPath $pullFile
   node $checker $candidateFile $pullFile
   ```
   `$checker` 指向本 Skill 的 `scripts/check-pr.mjs`；临时 JSON 放在工作树外。子 PR 追加第三个文件参数，传入刚回读的主 PR REST JSON。错误目标或旧 SHA 会返回非零。保存通过的 PR URL、head、base 与范围，将准确对象交给[审查 Skill](../review-github-change/SKILL.md)。候选变化后重新核对。
