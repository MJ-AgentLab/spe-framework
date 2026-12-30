# SPE Framework · 授权依据

本表是 [SPE 项目](PROJECT.md)的唯一无值登记，适用于本地工作区和公开仓库 `MJ-AgentLab/spe-framework`。Owner 确定操作边界，维护者按[个人项目规则](../standards/execution/secrets-management.md)逐通道核验。表中状态只覆盖所列用途。执行前另核[协作约定](PROJECT.md#6-本项目的协作约定)与当次委托，操作结果和接受决定记回任务。

## 身份与最小权限

2026-12-28 按 [SAD 立项基线](../plans/SAD-spe-self-adoption/DESIGN.md#现状与取舍)、[阶段分工](../plans/SAD-spe-self-adoption/PLAN.md#工作树与文件责任)及两份工作流核对。2026-12-29 按 [PSA](../plans/PSA-publishing-self-adoption/PLAN.md)更新 Local EAC 和正式发布的核验范围。历史运行仅覆盖当时的版本和动作。

| 资源与层级 | 使用主体 / 负责方 | 环境、通道与来源 | 用途与必要范围 | 状态 | 依据、有效期与下一步 |
|---|---|---|---|---|---|
| Git 本地提交（用户） | 提交者 / 维护者 | 本地 Git，有效作者与提交者配置 | 在分配的工作树核对差异、暂存具名文件、提交任务分支 | 就绪 | 阶段二本地归属与立项提交一致，无需远端凭证。换工作树或身份后重核归属、排除规则和索引。 |
| Codex（工具） | 受派执行者 / Owner | 已关联的本地客户端、当前会话和文件权限 | 仅按派工读写、运行离线检查和本地 Git | 就绪 | 阶段二已核工作树、分支及起点。限本次委托，结束、撤回或范围变化时停用相应权限。 |
| GitHub 传输（仓库） | 推送者 / 维护者 | Git 的 `origin`，沿用受控认证通道 | 读目标引用，按需仅写具名任务分支。涉及工作流文件时另核对应修改权限 | 待核验 | 立项已比对主线。[首次公开推送](../standards/version-control/README.md#3-同步与共享写入)前核对读写目标、实际主体和权限，以及委托范围与准确候选的去标识独审依据。 |
| GitHub 协作（仓库） | 任务执行者 / 维护者 | 实际使用的网页、CLI 或连接各自的受控会话 | 读 Issue、PR、检查和讨论。按需分别核 Issue 更新或关单、PR 创建或更新、目标分支合并权限 | 待核验 | [#40](https://github.com/MJ-AgentLab/spe-framework/issues/40) 已立项。每项写入前核对当时的通道、授权、目标和平台条件。 |
| GitHub 保护（仓库） | 获准的管理员 / Owner | 仓库管理通道及平台角色 | 读取规则和有效保护。仅具名调整目标规则时才需管理写权限 | 待核验 | 立项记录有管理能力。变更前重核当前权限、差异及单独授权，完成后回读实际生效范围。 |
| Actions 检查（job） | `verify` / 维护者 | GitHub 托管的 Windows Runner，[检查工作流](../.github/workflows/checks.yml) 的 `GITHUB_TOKEN` | PR 与 main 推送触发 `SPE checks`，仅 `contents: read` | 待核验 | 基线检查通过。每个 job 独立签发，按候选提交复核新运行、来源与结果。 |
| Pages 发布（job） | 原 `publish` / 维护者 | [历史工作流](https://github.com/MJ-AgentLab/spe-framework/blob/f5504a49222c65c3e913d811ee3f0781e548f609/.github/workflows/pages.yml) | 原用于发布迁移公告，随工作流移除停止使用 | 不适用 | 2026-12-30 [GPR #74](https://github.com/MJ-AgentLab/spe-framework/issues/74) 移除发布任务。站点停用结果另在该任务核验。 |
| Local EAC（项目） | 维护者与复核人员 / Owner | [本地资产绑定](ENGINEERING_ASSETS.md)及文件系统访问控制 | 按批准范围保留、复读制品和回执，历史批次沿原绑定 | 待核验 | 引用[根级决定](PROJECT.md#工程资产中心eac)。每次核对实际主体、适用绑定、预算及操作、材料与来源授权。 |
| GitHub Release（仓库） | 发布维护者 / Owner | 受控 Git 传输及 GitHub 发布通道 | 读取 Tag、保护与全部发布记录，按委托创建准确 Tag、草稿或正式 Release | 待核验 | 按[项目发布约定](PROJECT.md#github-release)逐项核实 Owner 对仓库、版本、完整提交和动作的明确授权，合并授权不含发布。 |

## 复核、撤回与轮换

- 执行者先核目标、角色、通道、动作和时效。缺证暂停对应操作，已证实缺权记为“权限不足”。Git 作者归属、客户端登录、读取成功均不能推定可写。SAD 本次治理变更沿用[原规则](../plans/SAD-spe-self-adoption/DESIGN.md#个人单主线的执行决定)。
- 委托到期或 Owner 撤回时立即停止相关动作。用途停用标为“不适用”，保留依据。需撤权或轮换时由签发方在受控来源处理，维护者以同一通道的无值证据复核后更新该行和日期。工作流沿用平台按 job 签发的短期身份，不另设个人凭证。
- 本期无需局域网资源或自托管 Runner。新增依赖时再核适用项。不得读取、复制或记录秘密值、片段、摘要、私人账户或环境转储。发现可疑内容时停止相关暂存和传播，交有权人处置。
