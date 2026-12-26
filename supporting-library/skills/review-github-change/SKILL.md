---
name: review-github-change
description: 采用 GitHub 的项目起草 Issue 或 PR、审查变更或判断合并条件时，核对关联任务、当前提交、检查及审查证据。
---

# 审查 GitHub 变更

直接读取本文件和项目采用的[GitHub 协作标准](../../../standards/collaboration/README.md)。先从委托确定仓库、Issue 或 PR 编号、目标分支和允许的动作。只做本地准备时用现有材料起草，将平台状态列为待核实。

逐目标核对[规则集与生效保护](../../examples/git-workspace/rulesets.md)。比对实际适用的旧规则、例外、检查名与可信应用，缺证时保持阻塞。回灌另查[任务整体完成条件](../create-or-reuse-pr/SKILL.md#显式模型)。单 PR 通过不代表所有目标完成。

## 从任务到 PR

1. 查找已有任务，按 [Issue 模板](../../templates/github/ISSUE_TEMPLATE/task.md) 记录原意、交付边界和成功条件。需要独立 INTENT 时引用其生效版本。决定用 GitHub 原生模板的项目可把它复制为 `.github/ISSUE_TEMPLATE/task.md`，并把 [PR 模板](../../templates/github/PULL_REQUEST_TEMPLATE.md) 复制为 `.github/PULL_REQUEST_TEMPLATE.md`；已有模板时先比较再裁剪。
2. 从准确的 base 和 head 检查实际差异，逐项对应任务条件，按 PR 模板写入已验证的提交及未覆盖部分。部分参与的 Issue 使用普通链接。只有确认该 Issue 全部关闭条件、预期关闭效果及相应委托后才使用关闭关联。PR 正文中的关闭关键词在目标为仓库默认分支时生效，还应核对提交消息及已有手动关联。[GitHub 的 Issue 关联规则](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue)

## 读取与审查

获得目标仓库的读取委托后，使用可用的 GitHub 页面、CLI 或 API。使用 CLI 时，把下例变量替换为已核实的目标。先读元数据确认 PR 身份，复核来源仓库、目标分支、base 和 head 的完整提交 ID，再读取任务范围内的差异。[GitHub CLI 的 PR 查询字段](https://cli.github.com/manual/gh_pr_view)

```powershell
gh issue view "$issueNumber" --repo "$repo" --json url,state,title,body
gh pr view "$prNumber" --repo "$repo" --json url,state,isDraft,baseRefName,baseRefOid,headRefName,headRefOid,headRepositoryOwner,headRepository,mergeable,mergeStateStatus,reviewDecision
```

- 在仓库适用的规则和保护设置中查明必需检查、审查与会话要求。对照当前提交实际读取检查的名称、来源、目标 SHA、状态和结论；遇到同名结果、重跑、合并候选提交或队列，查明规则匹配的准确运行和目标。查明批准人、有效审查状态及适用的提交，逐个核对未解决讨论。提交有更新时重新检查受影响的证据。
- 对照 Issue 的成功条件和实际差异，定位可复现的问题及其影响。区分阻塞项、建议和未测项。每个分页列表独立读取到末页；GraphQL 查询检查各连接的 `hasNextPage` 并沿 `endCursor` 继续。权限不足、查询失败或仅看到摘要时，记明哪些条件未知及如何补证。[GitHub GraphQL 分页](https://docs.github.com/en/graphql/guides/using-pagination-in-the-graphql-api)
- 已取得策略和快照时，按[样例与字段说明](../../examples/github-review/README.md)填写主机、所有者和仓库。部分交付在 `remainder` 中记录剩余条件及承接人或任务。对有效更改请求，按当前规则核实其 `blocking`，单独核对平台审查结论。从框架根运行 `node supporting-library/automation/check-pr-readiness.mjs "policy.json" "snapshot.json"`，将参数换成实际文件。[本地检查器](../../automation/check-pr-readiness.mjs)只读取这两个输入。`eligible` 表示输入支持策略所列条件，`blocked` 指向已查明的阻塞项，`unknown` 指出证据缺口。回到原始证据复核结论，给委托方准确的 PR、base、head、判断和限制。

## 操作与读回

草拟、创建 Draft PR、发表审查意见、批准、合并、关闭 Issue 和清理分支分别核对委托范围。创建前查找同任务已有的对象。执行获准动作前，重新读取该 PR 的 head、base、适用规则和平台状态；对象或条件有变化时重新评估。合并接口支持时传入预期 head。项目要求合并队列时，入队后继续查询最终状态。

写操作后从同一仓库读回准确对象。Issue 或 PR 核对编号、正文和关联；审查核对提交及决定；合并核对实际合并状态、合并提交和目标分支。逐个查被关联 Issue 的实际状态与剩余条件。超时或响应不明时先查询现状，再判断是否需要重试。交付技术结果和证据，把最终接受记到对应范围和版本。
