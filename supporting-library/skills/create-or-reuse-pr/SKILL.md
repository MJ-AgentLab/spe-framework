---
name: create-or-reuse-pr
description: 从普通 Git 检出或关联工作树向 GitHub 提出 PR、恢复已有 PR 或排查来源与目标冲突时使用。按采用项目的分支策略核实已推送的准确候选，再创建或复用对应任务的 PR。
---

# 创建或复用 PR

准备实际工作树根、任务与本段交付范围、目标仓库、授权，以及[采用项目的分支策略](../../../standards/version-control/workspace-policy.md)。履行项目的提交与推送约定。工作区入口提供 `worktree`，普通检出直接给根目录。

先核对策略版本。SPE 内置策略和没有 `model` 的旧策略沿用[原入口](#单目标与旧策略)。显式 `github-flow` 或 `git-flow` 使用下方入口。两种入口均须按[协作标准](../../../standards/collaboration/README.md)核对实际授权与目标保护。只读检查不产生写入、接受、合并或清理权限。

## 显式模型

1. 从已采用的策略、任务记录和实际平台回读分别准备输入。见[模型、命令与记录示例](../../examples/git-workspace/README.md)。记录准确基线、候选、关联任务、原始来源和版本。按已生效的规则运行[提交检查](../../automation/check-commits.mjs)。复核人工例外和实际差异，禁止用候选自行决定规则生效点。
2. 按下方第 3 步查询所有相关 PR，包括同一来源的其他目标。另读当前任务、目标引用、规则、检查和历史结果，补齐本次观察。只在受控目录保存临时输入。热修要查全发布任务及实际 release 分支，逐条判断活动状态和影响。缺证时保留现场。
3. 从普通克隆或关联工作树运行 `-PrWorktree`，用 `-Task` 和 `-Target` 指定任务记录与本次目标。将结果原样连同策略和观察交给[任务检查器](scripts/check-delivery.mjs)。先完成主目标，再逐个核实必要回灌。已存在等价内容时核实对应提交、内容、独立验证与当前检查。冲突或中断后重新读取结果，从首个缺证目标恢复。
4. 按下表办理。创建前立即重读 origin、实际来源和目标尖端，并核实结果仍与输出 `head`、`base` 相同。确认操作授权后，才可用下方第 4 步的命令，将 `--head` 和 `--base` 分别取自本次检查输出的 `source` 和 `target`。有补充分支时须另核其工作树、原始变更与差异。每次创建、复用、重新送审或结果不明时，重新采集并核对，禁止修改 JSON 使检查通过。

| 输出 | 下一步 |
|---|---|
| `create` | 仅表示当前目标没有可复用项。核对拟提交标题、正文、关闭关联、证据与授权。 |
| `reuse` | 保留实际 PR 编号与地址，核实 head、base 和范围后进入[审查](../review-github-change/SKILL.md)。创建后回读也应得到该编号。 |
| `hold` | 按 `resume`、`completed` 和 `reason` 补证或处理冲突。不得按无匹配重建 PR。 |
| `review-close` | 逐目标证据已通过离线核对。另查事实是否仍有效、所有成功条件、接受决定与关单权限。回读关闭结果，清理另核授权。 |

显式单主线策略允许 `parent-head` 时，子 PR 按下方父子关系流程单独核实。取得任务分支的显式模型候选后，传入子 PR、开放主 PR 的最新 REST 记录核对父分支与双方提交。子 PR 的合入不能代替主交付。没有 Issue 或关闭 PR 的项目按本地任务记录核对，不能用本入口模拟平台成功。

双主线发布还要查全以该发布分支为目标的 PR。按[稳定修复与发布入站](../../examples/git-workspace/README.md#稳定修复与发布入站)区分独立修复、有序热修同步与冲突。新目标[首次保护和补证](../../examples/git-workspace/rulesets.md#首次保护和补证)分开留证，缺真实运行时不得放行集成。

## 单目标与旧策略

旧双分支示例的发布来源仍为 `develop`。未显式选择模型时保留既有路由与命名，不能加 `-Target` 改写它的目标。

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
