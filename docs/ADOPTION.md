# SPE Framework · 能力采用清单

本清单记录 SPE 维护本仓库时已采用的能力及其边界。从[项目索引](INDEX.md)查找可供其他项目选用的全部工具。按[清单规则](../standards/documentation/README.md#能力采用清单)逐项核实，不将框架提供的能力一律视为本仓库已启用。

## 已采用的基线

来源均为 [MJ-AgentLab/spe-framework](https://github.com/MJ-AgentLab/spe-framework)。下表列出各项已接受的来源提交和实际使用范围。核对起点为 `main` 的 `c873be078c7af18a9562bef7082e8c9d4253b43d`。提交标识该项采用依据，后续兼容修订按当前入口读取。未列正式版本的项按提交定位，不从源码版本推定插件已交付。

| 能力域与能力 | 已接受的来源提交 | 生效范围、入口与限制 | 验证与接受依据 |
|---|---|---|---|
| Git 工程管理/任务隔离 | `884072408d859e0b9c35cafda4da7185904a5721` | [个人单主线工作区](PROJECT.md#工作区入口)，按任务隔离工作树，保护非任务改动。 | [治理切换](https://github.com/MJ-AgentLab/spe-framework/issues/40#issuecomment-8127207053) |
| 工程质量保障/独立审验 | `884072408d859e0b9c35cafda4da7185904a5721` | [技术审查](../.agents/skills/spe-review-pr/SKILL.md)与[成品验收](../.agents/skills/spe-verify-delivery/SKILL.md)分别核对同版。平台检查不能替代独立意见。 | [切换依据](https://github.com/MJ-AgentLab/spe-framework/issues/40#issuecomment-8127207053) |
| GitHub 协作/源码发布 | `ee3a2a083c1219a238d6b269b9ee7c84d80f875d` | [本仓库发布约定](PROJECT.md#github-release)自 v0.2.0 采用。按唯一源码版本核对 Tag、提交与 Release。每次另核授权。 | [自用合入](https://github.com/MJ-AgentLab/spe-framework/pull/51) · [v0.2.0](https://github.com/MJ-AgentLab/spe-framework/releases/tag/v0.2.0) |
| 工程资产/本机根级风险接受 | `ee3a2a083c1219a238d6b269b9ee7c84d80f875d` | 自 v0.2.0 沿用[同根决定](PROJECT.md#工程资产中心eac)，限同环境及已接受风险。新写仍核绑定、权限与容量。 | [建设历史](PROJECT.md#7-建设历史) · [任务 #50](https://github.com/MJ-AgentLab/spe-framework/issues/50) |
| Agent 工程执行/正式插件交接 | `29368cfc799f956d9dfd79a88daa8968e0e3057d` | 源码 v0.3.1、正式插件 0.3.1。[取件](ENGINEERING_ASSETS.md#spe-正式插件)仅按原回执与同提交验证器复读，唯一显式入口 `bootstrap-project`。 | [合入](https://github.com/MJ-AgentLab/spe-framework/pull/55) · [核收](PROJECT.md#5-里程碑与验收) |
| 需求管理/责任与能力边界判断 | `94285c3151506db0b81b4d7cf16eb0b5e9f41f11` | [需求接收](../standards/requirements/README.md#2-判断哪些范围可进入任务)区分已有能力、扩展和其他责任。范围判断不授权实施。 | [验收范围](https://github.com/MJ-AgentLab/spe-framework/issues/56#issuecomment-8191820876) |
| 工程资产/正式插件留存与取回 | `6e6437188f8cf8bed94bade6b4035a4555ec17c0` | [制品规则](../standards/documentation/engineering-assets.md#工程制品)仅选插件，旧件原位取回。`spc-v1` 仍限单入口，未选镜像。 | [合入](https://github.com/MJ-AgentLab/spe-framework/pull/58) · [已接受范围](PROJECT.md#7-建设历史) |
| 工程资产/工作批次与证据归集 | `f951376c4483fae0df54672840b02d9915e48204` | [本机工作批次](ENGINEERING_ASSETS.md#工作批次)有产物时建批，同批封存、根外依据独立读回。无产物仅保留任务记录。 | [验收及偏差](https://github.com/MJ-AgentLab/spe-framework/issues/59#issuecomment-8209060036) |
| Agent 工程执行/构建前核定 | `cc1795ea1b375712bcafca825f9800a66cb2cbe6` | [插件构建](PROJECT.md#插件构建)单独核准源码与插件版本。复用原版证据，候选验证不能转作正式构建。 | [验收](https://github.com/MJ-AgentLab/spe-framework/issues/61#issuecomment-8210463582) |
| 文档管理/项目定义与建设记录分层 | `edb75a3cce771ecb87b32ec9c0cf7f46fe223273` | [项目定义](PROJECT.md)分开长期领域、当前建设与历史。限 SPE 自用，未验证跨项目迁移。 | [分段核收](https://github.com/MJ-AgentLab/spe-framework/issues/63#issuecomment-8212117972) |
| 文档管理/Agent 指令导航 | `c873be078c7af18a9562bef7082e8c9d4253b43d` | [维护约定](../AGENTS.md)保留阅读入口、执行指令、局部限制，逐项核对五类适用导航和临时指令退出。 | [验收](https://github.com/MJ-AgentLab/spe-framework/issues/66#issuecomment-8214039367) |

[发布规范](../standards/collaboration/README.md#5-github-release)来自 [#49](https://github.com/MJ-AgentLab/spe-framework/pull/49) 的 `8db682a99146d2dd50b42a4549ead34e7a2a0b80`，表中记录本仓库实际采用该规范的提交。项目分层的规则及自用由 [#64](https://github.com/MJ-AgentLab/spe-framework/pull/64) 的 `ba847138f3b904ed65641068c723f77a52585c50` 引入，表中采用 [#65](https://github.com/MJ-AgentLab/spe-framework/pull/65) 完成历史归位后的接受基线。

## 本地试用与待核差异

| 能力 | 本次目标与范围 | 当前状态与证据 |
|---|---|---|
| Agent 工程执行/存量能力采用 | 用 [project-adoption](../supporting-library/skills/project-adoption/SKILL.md) 复原分项基线，为本仓库接入统一清单。本地试用来源为 `cf7a23cea140e1fabff680e61f7f97a220f69552`。 | [阶段二同版核收与阶段三验证](../plans/PAG-project-adoption-governance/ACCEPTANCE.md#本地核验记录)仅支持本次本地工作。尚未确认主线生效，未在外部项目采用。 |
| 文档管理/项目定义与建设记录分层 | 来源不变。[项目定义](PROJECT.md)引用本清单，把已接受的指令治理移入建设历史。 | 复核当前建设、长期领域及版本字段。 |
| 文档管理/Agent 指令导航 | 来源不变。从[维护约定](../AGENTS.md)的第五类入口直达本清单。 | 复核导航、手写限制和临时指令退出条件。 |

其余九项沿用原范围，无升级计划。

试用限[任务 #68](https://github.com/MJ-AgentLab/spe-framework/issues/68) 的获准阶段，撤回或结束即停。`0.0.0-pag.offline` 只用于两入口离线验证。正式留存仍受单入口约束。后续凭实际候选、独立审验及接受记录核对合入提交，从主线入口复读后再更新生效项。失败或未验时保留原值和限制，历史可从原任务及 Git 取回。
