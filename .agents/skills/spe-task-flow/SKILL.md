---
name: spe-task-flow
description: 在 SPE Framework 本仓库接手、实施、恢复或收尾工程任务时使用，将需求、Issue、候选、Owner 决定和实际合并结果连起来。
---

# 接续 SPE 任务

先读 [项目协作约定](../../../docs/PROJECT.md#6-本项目的协作约定)。从委托或已有 Issue 确定任务、交付范围与授权。每次接手先回读有可能已经发生的写入。查 Issue、相关开放及已合并的 PR、实际工作区、远端分支、候选验证和 Owner 决定，区分当前交付与先前已完成的部分。从下列首个缺少有效结果的步骤继续。写入结果不明时，按 [执行任务 Skill](../../../supporting-library/skills/execute-task/SKILL.md) 补证后再重试。

1. **需求与 Issue。** 用 [需求接收 Skill](../../../supporting-library/skills/intake-requirement/SKILL.md)核实原意、边界和成功条件。先查并复用承接同一请求的 Issue。确认无匹配且已有写入授权时，按[任务模板](../../../.github/ISSUE_TEMPLATE/task.md)起草正文，按[命名约定](../../../docs/PROJECT.md#命名约定)选择类型和标题，再创建 Issue 并回读编号与内容。
2. **计划。** 按[文档管理标准](../../../standards/documentation/README.md#1-选定正本)选择记录位置。轻量任务在 Issue 保存原意、计划和验证入口。复杂需求在 Issue 引用对应版本的 INTENT，采用独立 PLAN 时引用本次适用的计划。开始实施前确认当前交付范围、依赖、验证方法和阻塞项。
3. **实施与提出主 PR。** 用 [工作区 Skill 与检查器](../../../supporting-library/skills/manage-git-workspace/SKILL.md)核对 Git 根、`main` 基线、任务分支和既有文件。采用 SPE 裸工作区时用[工作区入口](../../../docs/PROJECT.md#工作区入口)准备新任务，已有任务沿登记的工作树继续。新建任务分支前按[命名约定](../../../docs/PROJECT.md#命名约定)核对类型、实际 Issue 编号和分支名，再按[执行任务 Skill](../../../supporting-library/skills/execute-task/SKILL.md)实施。提交时按同一命名约定写标题。提出 PR 前按 Issue 关联、来源仓库、任务分支、目标分支和交付范围核对现有主 PR。同一 Issue 已有开放主 PR 时，核对其准确版本。当前段匹配则复用，前一段尚开放则等该段收尾。匹配的同一段已合并时转到收尾。确认该 Issue 没有开放主 PR、当前段仍需交付且授权覆盖时再创建。匹配有歧义时先查直接关联和历史。按命名约定填写 PR 标题，使用[本仓库 PR 模板](../../../.github/pull_request_template.md)填写正文。部分覆盖使用普通引用并写明余项的去向。
4. **技术审查与成品核验。** 用 [spe-review-pr](../spe-review-pr/SKILL.md)审查准确 base 和 head 的实际差异、检查与平台条件。用 [spe-verify-delivery](../spe-verify-delivery/SKILL.md)对照成功条件试用成品、取得独立证据。base、head 或规则变化时，复核证据的适用范围并补跑受影响的检查。把准确候选、结果和限制交给 Owner。
5. **接受与合并。** 在 Issue 或 PR 记下 Owner 对具体候选和范围的接受。合并前另核对授权是否覆盖合并，并用 [spe-review-pr](../spe-review-pr/SKILL.md)重读当前 base、head、检查、审查与讨论、适用规则和平台合并状态。满足[项目合并条件](../../../docs/PROJECT.md#6-本项目的协作约定)后，由 Owner 或获准的 Codex 以 merge commit 合入，按预期 head 执行并回读 PR、合并 SHA 和目标分支，确认目标历史包含该合并提交。
6. **Issue 关闭。** 回读关联 Issue 状态。部分交付核实 Issue 仍开放且余项有承接位置。全量交付核实关闭条件和平台实际状态。确需补做关闭时，先核对剩余条件及操作授权。
7. **清理与交接。** 按[工作区清理步骤](../../../supporting-library/skills/manage-git-workspace/SKILL.md#回收具名工作树或分支)查证保留提交、工作树占用、用户文件和授权。存在未保存的用户文件时保留工作树并记录位置。将长期有效的决定写回[文档正本](../../../standards/documentation/README.md#2-区分用途与状态)，把合并、Issue 状态、保留位置、证据和首个未完成步骤记回任务，并在主 PR 留下最终记录的入口。
