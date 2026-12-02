# GitHub 协作标准

适用于选择 GitHub Issues 或 Pull Requests（PR）协作的项目。需求范围与任务拆分沿用[需求管理标准](../requirements/README.md)，分支、基线与提交的确认沿用[Git 工程管理标准](../version-control/README.md)。项目指定适用仓库、目标分支、审查职责、验证要求和可用的合并方式。

采用项目可按[同一份分支策略](../version-control/workspace-policy.md)准备工作树并[创建或复用 PR](../../supporting-library/skills/create-or-reuse-pr/SKILL.md)，再核对本标准的实际审查条件。

## 1. 从 Issue 到 PR

Issue 可承载一次任务的原意、范围、成功条件及执行进度，也可引用独立需求。提出 PR 时关联实际 Issue 或项目采用的任务记录，说明本次覆盖哪些条件、改动的理由及边界、验证对象与结果、风险和仍待完成的部分。多项需求共用一个 PR 时逐项说明去向。

部分覆盖使用普通引用，保留剩余工作的负责人或任务入口。只有覆盖全部关闭条件且项目同意由合并触发关闭时，才使用自动关闭关联。GitHub 会在合入默认分支时处理适用的关联，面向其他分支的 PR 描述中的关闭关键词不会触发该机制。应同时留意手动关联和提交消息中的关闭关系。[GitHub 的 Issue 与 PR 关联规则](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue)

在本地起草正文、审查意见或操作方案即可交付草稿。创建 Draft PR 同样会写入平台。创建、更新、提交审查、入队、合并和关闭各自核对实际授权。写入前查找同一任务的已有对象，核对主机、仓库、编号、状态、源与目标分支，优先复用。写入后回读实际对象与关键字段。超时或响应不明时，先用原任务关联、仓库与分支、事件或审查记录确定上次结果。遇到多条候选或并发修改时先消除歧义，保留其他人的内容。

## 2. 审查准确的变更

审查要能定位到主机、目标仓库和 PR 编号、目标分支及当时的 base SHA、源仓库/分支和完整 head SHA。读取实际差异、关联任务与测试证据。提出问题时指明文件或行为、风险、复核方式。提交正式 review 时再次确认 PR 目标及 head，保存审查者、决定、依据和被审版本。纯本地审读可记录在任务中。

按目标分支的实际保护规则、规则集和项目约定核对有效审查。区分普通评论、批准、要求修改和已撤回的 review。统计当前仍有效的批准时排除已撤回记录，核实审查者具备所需资格，PR 作者自评不能计作独立批准。人数、代码所有者和最后一次推送的审批要求依适用设置判断。出现新提交、改目标或基线影响差异时，重新评估范围、已有审查和检查。先前针对旧 SHA 的意见仍可作历史依据。它对新差异的覆盖与平台当前是否承认该批准需分别核实。[GitHub 的审查机制](https://docs.github.com/en/pull-requests/reference/pull-request-reviews) · [分支保护设置](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)

## 3. 判断合并或入队条件

明确本次判断针对哪个版本、目标和动作。输入有误，或快照中的仓库、PR、目标分支、head 与固定目标不符时，对目标给出 unknown，重新取得正确快照。身份与版本相符后，再读取适用规则与平台当前状态，按下表逐项检查。确认为不适用的条件记录依据，权限不足、状态缺失或记录过期时注明未知项。

| 条件 | 核对依据 |
|---|---|
| 身份、范围与 PR 状态 | 仓库、PR、base 与 head 符合任务，当前开放并可进入相应阶段。Draft PR 须先完成相应评审准备。实际差异、验收条件与变更范围一致。 |
| 有效审查与讨论 | 需要的批准来自合格且不同的审查者。对要求修改的 review，查明它在目标规则下是否阻止合并，并核对平台当前的审查结论。按适用规则逐项处理阻断意见和未解决的讨论。 |
| 必需检查 | 核实目标规则要求的检查名称和来源、实际运行的 SHA、有效的重跑结果及该规则接受的结论。分别定位 PR head、平台测试合并提交或队列组合提交。若平台允许 skipped 或 neutral，仍需单独举证任务所需的测试确已执行。 |
| 集成条件 | 核对冲突、目标更新要求、规则集或分支保护、允许的合并策略及目标分支的其他限制。项目启用合并队列时，先判定当下可否入队，入队后继续跟踪队列组合的必需检查及最终结果。[GitHub 的合并队列机制](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue) |

**blocked** 表示有证据显示至少一项适用条件当前未满足，例如 PR 仍是草稿、已知冲突或必需检查仍在运行。**unknown** 表示尚无确定阻断但关键证据不足或已失效。**eligible** 表示此刻针对所选动作的全部适用条件有证据支持。报告列出具体阻断及未知项、被测版本和复查条件。只有 eligible 可进入该动作的授权核对，技术结论本身不产生操作权限。

## 4. 执行与回读

具名授权覆盖本次动作后，临执行前再核对仓库、PR、目标分支、head 及适用条件。可用时传入期望的 head SHA，发生变化或平台拒绝时回读并重判。采用队列时按该项目的队列流程操作。[GitHub 合并 API 的版本匹配条件](https://docs.github.com/en/rest/pulls/pulls#merge-a-pull-request)

提交请求或进入队列后继续核对实际 PR 状态。完成合并时记录目标分支、平台给出的合并结果 SHA，并确认目标历史含该结果。squash 或 rebase 可能生成新的提交 ID，使用实际采用方式的结果核对。逐项回读关联 Issue 的实际开闭状态、剩余验收条件及后续任务。生产发布、业务接受和 Git 清理按各自的证据与授权另行判断。本地模拟只能验证草稿、规则及判断过程，真实平台结果须以实际对象回读为据。
