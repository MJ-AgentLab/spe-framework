# SPE 资产索引

第一次使用可以从[首页](../README.md)选一个场景，再按[执行手册](../EXECUTION_HANDBOOK.md)推进。下表按要完成的工作定位规则与工具。[核心框架](../FRAMEWORK.md)定义责任与生命周期，[项目定义](PROJECT.md)记录 SPE 自身的选择。

## 按任务找规则、Skill 和工具

| 工作 | 规则与执行入口 | 可复用的资产 |
|---|---|---|
| 判断是否构建、核对版本与交接 | [构建与制品交接](../standards/execution/README.md#构建与制品交接) · [执行任务](../supporting-library/skills/execute-task/SKILL.md) | [项目选择](../supporting-library/templates/PROJECT.md) · [SPE 插件构建](PROJECT.md#插件构建) · [验收范围](../plans/BLD-build-governance/ACCEPTANCE.md) |
| 在已关联目标中启动项目 | [插件取件与调用](plugin-bootstrap.md) · [适用范围](../plans/SPC-spe-plugin-compatibility/INTENT.md) | [SPR 0.5.0 验收](../plans/SPR-plugin-release/ACCEPTANCE.md) · [SPD 0.3.1 包验证](https://github.com/MJ-AgentLab/spe-framework/blob/29368cfc799f956d9dfd79a88daa8968e0e3057d/supporting-library/automation/verify-spe-plugin.mjs) |
| 已有个人项目首次接入或增量采用 | [已有项目接入](../EXECUTION_HANDBOOK.md#2-已有项目接入existing-project-adoption) · [能力采用清单](../standards/documentation/README.md#能力采用清单) | [project-adoption 源码入口](../supporting-library/skills/project-adoption/SKILL.md) |
| 分配工作批次、取回正式证据或恢复点 | [选择存储位置](../supporting-library/skills/bootstrap-project/SKILL.md#工程资产中心) · [工程资产中心规则](../standards/documentation/engineering-assets.md) | [统一路径](../supporting-library/automation/eac-paths.mjs) · [建批、归档、读回与保留预览](../supporting-library/automation/eac.mjs) · [批次测试](../tests/eac-lifecycle.test.mjs) · [集成测试](../tests/eac-integration.test.mjs) |
| 留存与取回插件或镜像 | [按需采用](../supporting-library/skills/bootstrap-project/SKILL.md#工程制品可选) · [制品契约](../standards/documentation/engineering-assets.md#工程制品) | [隔离样例](../tests/eac-releases.test.mjs) · [SPE 取件](ENGINEERING_ASSETS.md#spe-正式插件) |
| 用对话启动项目 | [新项目启动](../EXECUTION_HANDBOOK.md#1-新项目启动project-bootstrap) · [对话启动指南](../supporting-library/skills/bootstrap-project/SKILL.md) | [Dot 项目初始化与交接指南](../supporting-library/examples/dot-project-bootstrap/README.md) · [选择与起草](../supporting-library/skills/bootstrap-project/scripts/draft.mjs) · [核实关联并交接](../supporting-library/skills/bootstrap-project/SKILL.md#核实关联并交接) |
| 核对个人项目的身份、凭证与授权 | [规则与五种状态](../standards/execution/secrets-management.md) · [启动指南](../supporting-library/skills/bootstrap-project/SKILL.md) | [数据库演进和 Git 保护示例](../supporting-library/examples/secrets-management/README.md) · [初始化测试](../tests/smg-bootstrap.test.mjs) · [演进与隔离 Git 测试](../tests/smg-lifecycle.test.mjs) |
| 定义项目，维护文档及入口 | [文档管理标准](../standards/documentation/README.md) · [文档维护 Skill](../supporting-library/skills/maintain-docs/SKILL.md) | [PROJECT 模板](../supporting-library/templates/PROJECT.md) · [本地引用检查器](../supporting-library/automation/check-docs.mjs) |
| 组织长期原则和工作目录 | [长期治理与版本选择](../standards/documentation/README.md#长期治理与版本选择) · [选择记录位置](../standards/documentation/README.md#工作记录放在哪里) | [CONSTITUTION](../supporting-library/templates/CONSTITUTION.md) · [DESIGN](../supporting-library/templates/DESIGN.md) · [PLAN](../supporting-library/templates/PLAN.md) |
| 查找配置、脚本与树外证据 | [本地工程资产规则](../standards/documentation/local-assets.md) · [目标侧接入](../supporting-library/skills/bootstrap-project/SKILL.md#在目标项目接入文档和本地工程资产) | [执行与恢复](../supporting-library/skills/execute-task/SKILL.md) · [核验交付](../supporting-library/skills/verify-delivery/SKILL.md) |
| 命名与验收 HTML 学习制品 | [Site 命名规范（可选）](../standards/documentation/site-naming.md) | [认识地图图例（本地 HTML 示例）](../supporting-library/examples/site-naming/map-legend.html) |
| 确认分支模型与目标保护 | [模型与逐目标回读](../supporting-library/examples/git-workspace/README.md) · [Rulesets 配置及验证](../supporting-library/examples/git-workspace/rulesets.md) | [分支策略与规则生成器](../supporting-library/skills/bootstrap-project/scripts/rulesets.mjs) · [双主线 Git Flow](../supporting-library/examples/git-workspace/git-flow.json) |
| 从任务工作树提出 PR | [项目分支策略](../standards/version-control/workspace-policy.md) | [单主线模板](../supporting-library/templates/git/branch-policy.json) · [双长期分支示例](../supporting-library/examples/git-workspace/two-branches.json) · [创建或复用 PR](../supporting-library/skills/create-or-reuse-pr/SKILL.md) |
| 接收需求，判断开工条件 | [需求管理标准](../standards/requirements/README.md) · [需求接收 Skill](../supporting-library/skills/intake-requirement/SKILL.md) | [INTENT 模板](../supporting-library/templates/INTENT.md) · [Intake 提纲](../supporting-library/templates/INTAKE.md) |
| 核对 Git 基线、推进分支及收尾 | [Git 工程标准](../standards/version-control/README.md) · [工作区 Skill](../supporting-library/skills/manage-git-workspace/SKILL.md) | [工作区检查器](../supporting-library/automation/inspect-git.mjs) |
| 发布或复查 GitHub 正式版本 | [GitHub Release 规范](../standards/collaboration/README.md#5-github-release) · [存量接入](../EXECUTION_HANDBOOK.md#2-已有项目接入existing-project-adoption) | [初始化选择](../supporting-library/skills/bootstrap-project/SKILL.md#github-release可选) · [操作示例](../standards/collaboration/README.md#操作示例与记录) |
| 关联 Issue、审查 PR、判定合并条件 | [GitHub 协作标准](../standards/collaboration/README.md) · [PR 审查 Skill](../supporting-library/skills/review-github-change/SKILL.md) | [Issue 模板](../supporting-library/templates/github/ISSUE_TEMPLATE/task.md) · [PR 模板](../supporting-library/templates/github/PULL_REQUEST_TEMPLATE.md) · [就绪检查器](../supporting-library/automation/check-pr-readiness.mjs) · [运行样例](../supporting-library/examples/github-review/README.md) |
| 实施、暂停或接续一项任务 | [Agent 执行标准](../standards/execution/README.md) · [执行任务 Skill](../supporting-library/skills/execute-task/SKILL.md) | [任务交接提纲](../supporting-library/templates/TASK_HANDOFF.md) |
| 总结任务进展、交接未完成事项 | [任务总结与交接（可选）](../standards/execution/session-maintenance.md) | [在项目 AGENTS 中挂接](../EXECUTION_HANDBOOK.md#5-实例化及记录) |
| 判断交付范围与证据 | [质量保障标准](../standards/quality/README.md) · [交付验证 Skill](../supporting-library/skills/verify-delivery/SKILL.md) | [交付证据提纲](../supporting-library/templates/DELIVERY_EVIDENCE.md) |

## 维护本仓库

- [首次公开推送规则](../standards/version-control/README.md#3-同步与共享写入)的修订见公开推送治理（PPG）[任务 #71](https://github.com/MJ-AgentLab/spe-framework/issues/71)、[方案](../plans/PPG-public-push-governance/DESIGN.md)、[计划](../plans/PPG-public-push-governance/PLAN.md)和[验收清单](../plans/PPG-public-push-governance/ACCEPTANCE.md)。

- 从[能力采用清单](ADOPTION.md)核对本仓库的已采用版本和适用范围。项目能力采用治理（PAG）见[任务 #68](https://github.com/MJ-AgentLab/spe-framework/issues/68)、[方案](../plans/PAG-project-adoption-governance/DESIGN.md)、[计划](../plans/PAG-project-adoption-governance/PLAN.md)和[验收记录](../plans/PAG-project-adoption-governance/ACCEPTANCE.md)。

- Agent 指令文档治理（AGD）的[方案](../plans/AGD-agent-guidance-documentation/DESIGN.md)、[计划](../plans/AGD-agent-guidance-documentation/PLAN.md)和[验收清单](../plans/AGD-agent-guidance-documentation/ACCEPTANCE.md)对应[主任务 #66](https://github.com/MJ-AgentLab/spe-framework/issues/66)。指令职责与时效见[文档管理标准](../standards/documentation/README.md#agent-指令文档)。

- 工程资产归集（EAF）的[方案](../plans/EAF-asset-flow/DESIGN.md)、[计划](../plans/EAF-asset-flow/PLAN.md)和[验收清单](../plans/EAF-asset-flow/ACCEPTANCE.md)对应[主任务 #59](https://github.com/MJ-AgentLab/spe-framework/issues/59)。从[工作批次](ENGINEERING_ASSETS.md#工作批次)定位输出和正式证据。

- 工程制品治理（ARG）的[需求](../plans/ARG-release-artifacts/INTENT.md)、[方案](../plans/ARG-release-artifacts/DESIGN.md)、[计划](../plans/ARG-release-artifacts/PLAN.md)与[验收清单](../plans/ARG-release-artifacts/ACCEPTANCE.md)对应[主任务 #52](https://github.com/MJ-AgentLab/spe-framework/issues/52)。

- [项目责任与能力边界治理 #56](https://github.com/MJ-AgentLab/spe-framework/issues/56) 的[需求与成功条件](../plans/PBG-project-boundaries/INTENT.md)对应 [PROJECT 填写规则](../standards/documentation/README.md#5-project-的填写与维护)、[Intake 范围判断](../standards/requirements/README.md#2-判断哪些范围可进入任务)和[本项目的责任与能力](PROJECT.md#1-项目定位与范围)。

- [SPD 源端 #53](https://github.com/MJ-AgentLab/spe-framework/issues/53) 的[需求](../plans/SPD-plugin-contract/INTENT.md)、[计划](../plans/SPD-plugin-contract/PLAN.md)和[验收清单](../plans/SPD-plugin-contract/ACCEPTANCE.md)对应[插件说明](https://github.com/MJ-AgentLab/spe-framework/blob/29368cfc799f956d9dfd79a88daa8968e0e3057d/supporting-library/spe-plugin/README.md)、[必读操作步骤](https://github.com/MJ-AgentLab/spe-framework/blob/29368cfc799f956d9dfd79a88daa8968e0e3057d/supporting-library/spe-plugin/skills/bootstrap-project/references/bootstrap-workflow.md)、[构建与留存](plugin-build.md)及[取件与调用](plugin-bootstrap.md)。

- SPE [源码发布](PROJECT.md#github-release)与[插件构建、留存和交接](plugin-build.md)由本仓库维护者执行。发布与制品自适配（PSA）的[需求](../plans/PSA-publishing-self-adoption/INTENT.md)、[方案](../plans/PSA-publishing-self-adoption/DESIGN.md)、[计划](../plans/PSA-publishing-self-adoption/PLAN.md)与[验收清单](../plans/PSA-publishing-self-adoption/ACCEPTANCE.md)对应[主任务 #50](https://github.com/MJ-AgentLab/spe-framework/issues/50)。

- GitHub 版本发布治理（RLG）的[需求](../plans/RLG-github-release/INTENT.md)、[接口核定](../plans/RLG-github-release/DESIGN.md)、[计划](../plans/RLG-github-release/PLAN.md)与[验收清单](../plans/RLG-github-release/ACCEPTANCE.md)对应[主任务 #48](https://github.com/MJ-AgentLab/spe-framework/issues/48)。

- SPE 初始化插件化适配（SPC）的[需求](../plans/SPC-spe-plugin-compatibility/INTENT.md)、[总控方案](../plans/SPC-spe-plugin-compatibility/DESIGN.md)和[实施计划](../plans/SPC-spe-plugin-compatibility/PLAN.md)对应[主任务 #44](https://github.com/MJ-AgentLab/spe-framework/issues/44)。

- Local EAC 默认路径优化（EAP）的[需求](../plans/EAP-local-eac-placement/INTENT.md)、[方案](../plans/EAP-local-eac-placement/DESIGN.md)和[验收计划](../plans/EAP-local-eac-placement/PLAN.md)对应[主任务 #42](https://github.com/MJ-AgentLab/spe-framework/issues/42)。

- 从[工程宪法](CONSTITUTION.md)查看长期原则，从[项目定义](PROJECT.md)核对本期范围。执行前查[无值授权依据](AUTHORIZATION.md)，查找回执和恢复点时按[本地工程资产](ENGINEERING_ASSETS.md)操作。

- SPE 自用能力对齐（SAD）的[需求](../plans/SAD-spe-self-adoption/INTENT.md)、[方案](../plans/SAD-spe-self-adoption/DESIGN.md)和[计划](../plans/SAD-spe-self-adoption/PLAN.md)对应[主任务 #40](https://github.com/MJ-AgentLab/spe-framework/issues/40)。
  相关入口包括[对外差异回归矩阵](../plans/SAD-spe-self-adoption/AC09.md)、[治理回归](../tests/sad-governance.test.mjs)和[资产回归](../tests/sad-assets.test.mjs)。

- 工程资产中心（EAC）的[需求](../plans/EAC-engineering-asset-center/INTENT.md)、[方案](../plans/EAC-engineering-asset-center/DESIGN.md)和[计划](../plans/EAC-engineering-asset-center/PLAN.md)对应[主任务 #38](https://github.com/MJ-AgentLab/spe-framework/issues/38)。

- 文档与本地工程资产治理（DMG）的[需求](../plans/DMG-document-asset-governance/INTENT.md)、[方案](../plans/DMG-document-asset-governance/DESIGN.md)和[计划](../plans/DMG-document-asset-governance/PLAN.md)对应[主任务 #34](https://github.com/MJ-AgentLab/spe-framework/issues/34)。本地回归覆盖[目标接续](../tests/dmg-bootstrap.test.mjs)、[文档生命周期](../tests/dmg-doc-lifecycle.test.mjs)及[本地工程资产](../tests/dmg-local-assets.test.mjs)。

- 远程资源登记与配置指引（RRG）的[需求](remote-resource-registry/INTENT.md)、[设计](remote-resource-registry/DESIGN.md)、[实施计划](remote-resource-registry/PLAN.md)和[验证记录与接续限制](remote-resource-registry/VERIFICATION.md)对应[主任务 #33](https://github.com/MJ-AgentLab/spe-framework/issues/33)。

- SMG 个人模式 V2 的[需求与成功条件](secrets-management-governance/INTENT.md)、[总控方案](secrets-management-governance/DESIGN.md)和[实施分工与验收矩阵](secrets-management-governance/PLAN.md)用于[主任务 #30](https://github.com/MJ-AgentLab/spe-framework/issues/30)。

- 查阅 RGC 的[需求与成功条件](repository-governance-comparison/INTENT.md)、[分支模型与提交规范设计](repository-governance-comparison/DESIGN.md)和[实施与验收计划](repository-governance-comparison/PLAN.md)。进度见[主任务 #28](https://github.com/MJ-AgentLab/spe-framework/issues/28)，当前执行依据见[项目协作约定](PROJECT.md#6-本项目的协作约定)。
- 选择工程操作入口或判断证据能支持哪些结论时，查阅 EEV [入口选择与验收报告](execution-entry-verification/REPORT.md)。范围与进度见[需求与成功条件](execution-entry-verification/INTENT.md)、[实施与验收计划](execution-entry-verification/PLAN.md)及[主任务 #26](https://github.com/MJ-AgentLab/spe-framework/issues/26)。

- 查阅[首发前决策记录](prelaunch-decisions.md)，了解早期取舍的理由、证据及现行规则。

- 准备裸仓库和任务工作树时，查阅[工作区入口](PROJECT.md#工作区入口)及[初始化脚本](../spe-framework-clone-bare.ps1)。

- 开始、恢复或收尾任务使用 [spe-task-flow](../.agents/skills/spe-task-flow/SKILL.md)。技术审查使用 [spe-review-pr](../.agents/skills/spe-review-pr/SKILL.md)，成品核验使用 [spe-verify-delivery](../.agents/skills/spe-verify-delivery/SKILL.md)。工作分工见[维护约定](../AGENTS.md)，分支与接受条件见[项目协作约定](PROJECT.md#6-本项目的协作约定)，Issue、分支、PR 和任务提交的格式见[命名约定](PROJECT.md#命名约定)。
- SPE 实际采用的 [Issue 模板](../.github/ISSUE_TEMPLATE/task.md)和 [PR 模板](../.github/pull_request_template.md)位于 GitHub 识别的目录。[检查工作流](../.github/workflows/checks.yml)与[主分支规则集](../.github/rulesets/main.json)供目标仓库配置与核验。
- 本地回归覆盖[文档引用](../tests/check-docs.test.mjs)、[Git 工作流](../tests/git-workflow.test.mjs)和 [PR 就绪判断](../tests/pr-readiness.test.mjs)。PR 测试读取[公开观测数据](verification/github-public-observations.json)以及样例的[策略](../supporting-library/examples/github-review/policy.json)和[快照](../supporting-library/examples/github-review/snapshot.json)。
- 面向使用者的变化从[变更记录](../CHANGELOG.md)查阅。

## 项目初始化与向导迁移

- 项目初始化优化（PBO） · [需求原意](project-bootstrap/INTENT.md) · [总体实施方案](project-bootstrap/DESIGN.md) · [实施与验收计划](project-bootstrap/PLAN.md)
- [离线回归](../tests/project-definition-wizard.test.mjs) · [本地验证命令](../README.md#在本地验证)
- [原网页向导的需求与验收条件](project-definition-wizard/INTENT.md) · [沿用原草稿](../README.md#用对话开始)
