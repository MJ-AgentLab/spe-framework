---
name: spe-task-flow
description: 在 SPE Framework 本仓库接手、实施、恢复或收尾工程任务时使用，将需求、Issue、候选、Owner 决定和实际合并结果连起来。
---

# 接续 SPE 任务

先读 [项目协作约定](../../../docs/PROJECT.md#6-本项目的协作约定)。从委托或已有 Issue 确定任务、交付范围与授权。每次接手先回读有可能已经发生的写入。查 Issue、相关开放及已合并的 PR、实际工作区、远端分支、候选验证和 Owner 决定，区分当前交付与先前已完成的部分。从下列首个缺少有效结果的步骤继续。写入结果不明时，按 [执行任务 Skill](../../../supporting-library/skills/execute-task/SKILL.md) 补证后再重试。

**贯穿各步的工作批次。** 从[项目定义](../../../docs/PROJECT.md#工程资产中心eac)与任务核对环境、Work ID、准确版本及已有批次。有产物时按[工作批次](../../../docs/ENGINEERING_ASSETS.md#工作批次)取得索引，再按需保存脚本、日志和输出。交付前核对 Git 工作正本和正式证据，由独立验收者凭根外摘要复读。技术通过但核心证据缺失时标记 `pending-archive`，保留来源，暂停相关收尾。无需留存产物时只记任务结论。

1. **需求与 Issue。** 用 [需求接收 Skill](../../../supporting-library/skills/intake-requirement/SKILL.md)核实原意、边界和成功条件。先查并复用承接同一请求的 Issue。确认无匹配且已有写入授权时，按[任务模板](../../../.github/ISSUE_TEMPLATE/task.md)起草正文，按[命名约定](../../../docs/PROJECT.md#命名约定)选择类型和标题，再创建 Issue 并回读编号与内容。核对[切换边界](../../../AGENTS.md)及立项时的目标、环境、范围、风险和接受条件，分别记录合并与关单的委托依据。
2. **计划。** 按[文档管理标准](../../../standards/documentation/README.md#1-选定正本)选择记录位置。轻量任务在 Issue 保存原意、计划和验证入口。复杂工作先按稳定标识查找原目录，按[工作记录规则](../../../standards/documentation/README.md#工作记录放在哪里)组织材料。在 Issue 引用适用版本的 INTENT、方案和计划，保留既有接受依据。开始实施前确认当前交付范围、依赖、验证方法和阻塞项。
3. **实施与提出主 PR。** 用 [工作区 Skill 与检查器](../../../supporting-library/skills/manage-git-workspace/SKILL.md)核对 Git 根、`main` 基线、任务分支和既有文件。采用 SPE 裸工作区时用[工作区入口](../../../docs/PROJECT.md#工作区入口)准备新任务，已有任务沿登记的工作树继续。新建任务分支前按[命名约定](../../../docs/PROJECT.md#命名约定)核对类型、实际 Issue 编号和分支名，再按[执行任务 Skill](../../../supporting-library/skills/execute-task/SKILL.md)实施。提交时按同一命名约定写标题。首次公开推送按[推送规则](../../../standards/version-control/README.md#3-同步与共享写入)核对委托与[去标识独审](../spe-review-pr/SKILL.md)。推送及 PR 写入前分别复核同版候选、说明及引用、实际身份、目标、有效保护和权限。越界、缺证或不一致即停，修复后按影响复验。按[创建或复用 PR](../../../supporting-library/skills/create-or-reuse-pr/SKILL.md)从实际工作树回读已推送的候选。SPE 采用独立脚本的内置策略，同一 Issue 同时至多一个开放主 PR。子 PR 核实关联主 PR 的来源分支。使用[本仓库 PR 模板](../../../.github/pull_request_template.md)与命名约定，部分覆盖写明余项。
4. **技术审查与成品核验。** 用 [spe-review-pr](../spe-review-pr/SKILL.md)独立审查准确 base 和 head 的实际差异、检查与平台条件。用 [spe-verify-delivery](../spe-verify-delivery/SKILL.md)对照成功条件独立试用同版成品。base、head 或规则变化时，先暂停合并，复核授权和证据，重做受影响的审验与检查。
5. **接受与合并。** 按[项目合并条件](../../../docs/PROJECT.md#6-本项目的协作约定)核对适用路径，将依据记回 Issue 或 PR。

   - #40 和沿原规则执行的在途主 PR 须有 Owner 对准确成果与范围的接受，另核合并授权。候选变化影响已接受结果时，复验并请 Owner 重新接受受影响部分。#40 的保护写入须单独核准。
   - 切换后新立的普通低风险工作，按[工作委托](../../../standards/collaboration/README.md#个人单主线的工作委托)核实范围未变、明确委托合并、同版审验与全部条件通过，可自主合并。缺少委托时暂停相应操作。重大选型、目标或范围变化、风险上升或保护降级时交 Owner 决定。
   - 合并前按 [spe-review-pr](../spe-review-pr/SKILL.md) 重读当前 base、head、有效保护、检查、审查与讨论、平台状态及额外确认。还有合并后检查、其他关闭条件或缺关单授权时，核对正文、提交消息和手动关联，排除提前关单。按预期 head 以 merge commit 合入，回读 PR、合并 SHA、双亲、目标历史包含关系和适用的 CI 结果。

6. **Issue 关闭。** 回读关联 Issue。部分交付保留开放状态及余项去向。若本任务引入临时指令，按[Agent 指令文档](../../../standards/documentation/README.md#agent-指令文档)核实生效范围和退出条件。确认主线 CI 通过、证据可取回且全部关闭条件满足后，按明确的关单授权执行并回读最终状态。合并授权不含关单时保持开放。
7. **清理与交接。** 按[工作区清理步骤](../../../supporting-library/skills/manage-git-workspace/SKILL.md#回收具名工作树或分支)查证保留提交、工作树占用、用户文件和授权。存在未保存的用户文件时保留工作树并记录位置。将长期有效的决定写回[文档正本](../../../standards/documentation/README.md#2-区分用途与状态)，把合并、Issue 状态、保留位置、证据和首个未完成步骤记回任务，并在主 PR 留下最终记录的入口。
