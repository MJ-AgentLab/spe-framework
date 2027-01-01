# SPE Framework · 能力采用清单

本清单记录 SPE 维护本仓库时已采用的能力及其边界。从[项目索引](INDEX.md)查找可供其他项目选用的全部工具。按[清单规则](../standards/documentation/README.md#能力采用清单)逐项核实，不将框架提供的能力一律视为本仓库已启用。

## 已采用的基线

来源均为 [MJ-AgentLab/spe-framework](https://github.com/MJ-AgentLab/spe-framework)。下表列出各项已接受的来源提交和实际使用范围。原有十一项的核对起点为 `main` 的 `c873be078c7af18a9562bef7082e8c9d4253b43d`。提交标识该项采用依据，后续兼容修订按当前入口读取。未列正式版本的项按提交定位，不从源码版本推定插件已交付。

| 能力域与能力 | 已接受的来源提交 | 生效范围、入口与限制 | 验证与接受依据 |
|---|---|---|---|
| Git 工程管理/任务隔离 | `884072408d859e0b9c35cafda4da7185904a5721` | [个人单主线工作区](PROJECT.md#工作区入口)，按任务隔离工作树，保护非任务改动。 | [治理切换](https://github.com/MJ-AgentLab/spe-framework/issues/40#issuecomment-8127207053) |
| 工程质量保障/独立审验 | `884072408d859e0b9c35cafda4da7185904a5721` | [技术审查](../.agents/skills/spe-review-pr/SKILL.md)与[成品验收](../.agents/skills/spe-verify-delivery/SKILL.md)分别核对同版。平台检查不能替代独立意见。 | [切换依据](https://github.com/MJ-AgentLab/spe-framework/issues/40#issuecomment-8127207053) |
| GitHub 协作/首次公开推送 | `4a37925b701596dc2e988b35865c509cc9fbc53c` | 本项经 Owner 接受并从主线读回登记后生效。仅限本仓库个人单主线下已有明确公开委托的任务。按[Git 推送规则](../standards/version-control/README.md#3-同步与共享写入)核对同版独审和实际写入条件。合并、关单和发布另核授权。 | [#72 合入](https://github.com/MJ-AgentLab/spe-framework/pull/72) · [主线核收与生效条件](../plans/PPG-public-push-governance/ACCEPTANCE.md#主线核收与生效条件) |
| GitHub 协作/源码发布 | `ee3a2a083c1219a238d6b269b9ee7c84d80f875d` | [本仓库发布约定](PROJECT.md#github-release)自 v0.2.0 采用。按唯一源码版本核对 Tag、提交与 Release。每次另核授权。 | [自用合入](https://github.com/MJ-AgentLab/spe-framework/pull/51) · [v0.2.0](https://github.com/MJ-AgentLab/spe-framework/releases/tag/v0.2.0) |
| 工程资产/本机根级风险接受 | `ee3a2a083c1219a238d6b269b9ee7c84d80f875d` | 自 v0.2.0 沿用[同根决定](PROJECT.md#工程资产中心eac)，限同环境及已接受风险。新写仍核绑定、权限与容量。 | [建设历史](PROJECT.md#7-建设历史) · [任务 #50](https://github.com/MJ-AgentLab/spe-framework/issues/50) |
| Agent 工程执行/正式插件交接 | `29368cfc799f956d9dfd79a88daa8968e0e3057d` | 源码 v0.3.1、正式插件 0.3.1。[取件](ENGINEERING_ASSETS.md#spe-正式插件)仅按原回执与同提交验证器复读，唯一显式入口 `bootstrap-project`。 | [合入](https://github.com/MJ-AgentLab/spe-framework/pull/55) · [核收](PROJECT.md#5-里程碑与验收) |
| 需求管理/责任与能力边界判断 | `94285c3151506db0b81b4d7cf16eb0b5e9f41f11` | [需求接收](../standards/requirements/README.md#2-判断哪些范围可进入任务)区分已有能力、扩展和其他责任。范围判断不授权实施。 | [验收范围](https://github.com/MJ-AgentLab/spe-framework/issues/56#issuecomment-8191820876) |
| 工程资产/正式插件留存与取回 | `6e6437188f8cf8bed94bade6b4035a4555ec17c0` | [制品规则](../standards/documentation/engineering-assets.md#工程制品)仅选插件，旧件原位取回。`spc-v1` 仍限单入口，未选镜像。 | [合入](https://github.com/MJ-AgentLab/spe-framework/pull/58) · [已接受范围](PROJECT.md#7-建设历史) |
| 工程资产/工作批次与证据归集 | `f951376c4483fae0df54672840b02d9915e48204` | [本机工作批次](ENGINEERING_ASSETS.md#工作批次)有产物时建批，同批封存、根外依据独立读回。无产物仅保留任务记录。 | [验收及偏差](https://github.com/MJ-AgentLab/spe-framework/issues/59#issuecomment-8209060036) |
| Agent 工程执行/构建前核定 | `cc1795ea1b375712bcafca825f9800a66cb2cbe6` | [插件构建](PROJECT.md#插件构建)单独核准源码与插件版本。复用原版证据，候选验证不能转作正式构建。 | [验收](https://github.com/MJ-AgentLab/spe-framework/issues/61#issuecomment-8210463582) |
| Agent 工程执行/存量能力采用 | `b4dd6693f639d77d8b54ceca3f0c766590568fd8` | SPE 自用 [project-adoption](../supporting-library/skills/project-adoption/SKILL.md)，按本清单核对分项来源、范围和增量差异。 | [#69 合入](https://github.com/MJ-AgentLab/spe-framework/pull/69) · [主线核验与采用依据](../plans/PAG-project-adoption-governance/ACCEPTANCE.md#主线核验与采用范围) |
| 文档管理/项目定义与建设记录分层 | `edb75a3cce771ecb87b32ec9c0cf7f46fe223273` | [项目定义](PROJECT.md)分开长期领域、当前建设与历史。限 SPE 自用，未验证跨项目迁移。 | [分段核收](https://github.com/MJ-AgentLab/spe-framework/issues/63#issuecomment-8212117972) |
| 文档管理/Agent 指令导航 | `c873be078c7af18a9562bef7082e8c9d4253b43d` | [维护约定](../AGENTS.md)保留阅读入口、执行指令、局部限制，逐项核对五类适用导航和临时指令退出。 | [验收](https://github.com/MJ-AgentLab/spe-framework/issues/66#issuecomment-8214039367) |

[发布规范](../standards/collaboration/README.md#5-github-release)来自 [#49](https://github.com/MJ-AgentLab/spe-framework/pull/49) 的 `8db682a99146d2dd50b42a4549ead34e7a2a0b80`，表中记录本仓库实际采用该规范的提交。项目分层的规则及自用由 [#64](https://github.com/MJ-AgentLab/spe-framework/pull/64) 的 `ba847138f3b904ed65641068c723f77a52585c50` 引入，表中采用 [#65](https://github.com/MJ-AgentLab/spe-framework/pull/65) 完成历史归位后的接受基线。

## 项目本地配置

| 能力域与能力 | 计划目标与差异 | 当前有效来源及范围 | 验证与生效条件 |
|---|---|---|---|
| 工程资产/项目本地配置 | 固定 [#79](https://github.com/MJ-AgentLab/spe-framework/pull/79) 合入主线的 `641d8a6c252e71174f9747b776b163412f764488`，仅补 SPE 自用治理登记。 | 主线已有[位置规则](../standards/documentation/local-assets.md#项目本地配置)和[本仓库入口](PROJECT.md#项目本地配置)，无需增设配置根。登记生效前无单列的 LCG 有效基线。 | [主线核收与生效条件](../plans/LCG-local-configuration-governance/ACCEPTANCE.md#主线核收与生效条件)。Owner 接受且登记合入主线并经独立读回后，按该来源核对配置归属、跨树引用和无值保护。 |

本项不涵盖配置部署或迁移、真实凭据操作、全项目采用或升级、下游采用或正式插件交付。

## 采用限制与后续验证

本仓库已复核项目分层与 Agent 指令导航，原有十一项沿用各自的来源和范围。其他项目的实际采用由后继工作单独验证。

`0.0.0-pag.offline` 的双入口仅经离线验证。正式插件 0.3.1 和 ARG 正式留存仍限单入口，[SPR 0.4.0](https://github.com/MJ-AgentLab/spe-framework/blob/6ceba3ec9ffdd81cbd6f0dee8901ee53d2bf59ae/plans/SPR-plugin-release/ACCEPTANCE.md) 单独核对双入口兼容，候选验证不改变已接受范围。
