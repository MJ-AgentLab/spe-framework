# SPE Framework · 项目定义

| 项目属性 | 定义 |
|---|---|
| 项目 | Software Project Engineering Framework（SPE Framework），面向工程师与 Coding Agent 的软件工程框架。 |
| 目标 | 让采用项目能够定义范围、建立工程基线，并完成一次可复验的实际任务交付。 |
| 阶段 | v0.2 候选已在公开仓库 `MJ-AgentLab/spe-framework` 首发。当前按 [RLG](../plans/RLG-github-release/INTENT.md) 接入可选的 GitHub Release 规范。见[变更记录](../CHANGELOG.md)。 |
| 责任人 | Owner 担任本项目唯一的人类维护者，作出项目决定及最终接受。Codex 承担技术实施和验证。见[维护约定](../AGENTS.md)。 |

## 1. 项目定位与范围

本仓库的长期原则、角色责任及适用规范见[工程宪法](CONSTITUTION.md)。本文件维护当期选择，实际操作从[维护约定](../AGENTS.md)接续。

SPE 以工程责任和生命周期组织规范、实践和复用资产。采用项目决定自己的技术栈、工作空间、协作平台和接受方，先从一个有成功条件的任务落地。框架的责任是让规则清楚、工具可运行、证据可复查。具体业务实现与运行由采用项目负责。[核心框架](../FRAMEWORK.md) · [执行手册](../EXECUTION_HANDBOOK.md)

## 2. 当前建设范围与需求

[GitHub 版本发布治理（RLG）](../plans/RLG-github-release/INTENT.md) V0.3 将[发布规范](../standards/collaboration/README.md#5-github-release)接入工程执行、初始化与既有项目适配。采用项目可以沿用已有的版本来源和 Tag 命名。见[验收清单](../plans/RLG-github-release/ACCEPTANCE.md)与[主任务 #48](https://github.com/MJ-AgentLab/spe-framework/issues/48)。

### 历次纳入的需求

下列记录保留各期采用范围和当时的阶段说明。实际交付与接受范围以各自的任务及 PR 记录为准。

本阶段纳入 [SPE 初始化插件化适配（SPC）](../plans/SPC-spe-plugin-compatibility/INTENT.md) V0.2。按[总控方案](../plans/SPC-spe-plugin-compatibility/DESIGN.md)和[计划](../plans/SPC-spe-plugin-compatibility/PLAN.md)适配唯一公开入口与独立制品。[候选使用说明](plugin-bootstrap.md)区分离线检查和真实客户端验收。进度见[主任务 #44](https://github.com/MJ-AgentLab/spe-framework/issues/44)。

[Local EAC 默认路径优化（EAP）](../plans/EAP-local-eac-placement/INTENT.md) V0.1 按[方案](../plans/EAP-local-eac-placement/DESIGN.md)和[计划](../plans/EAP-local-eac-placement/PLAN.md)验证两种布局的初始化建议、首次封存准备及存量兼容性。见[主任务 #42](https://github.com/MJ-AgentLab/spe-framework/issues/42)与[合并记录 #43](https://github.com/MJ-AgentLab/spe-framework/pull/43)。

[SPE 自用能力对齐（SAD）](../plans/SAD-spe-self-adoption/INTENT.md) V0.4 按[总体方案](../plans/SAD-spe-self-adoption/DESIGN.md)和[实施计划](../plans/SAD-spe-self-adoption/PLAN.md)验证仓库自身接入及受影响的对外行为。[主任务 #40](https://github.com/MJ-AgentLab/spe-framework/issues/40)已关闭，后续新工作按[治理切换记录](https://github.com/MJ-AgentLab/spe-framework/issues/40#issuecomment-8127207053)接续。

本阶段纳入[工程资产中心（EAC）](../plans/EAC-engineering-asset-center/INTENT.md) V0.3。按[总体方案](../plans/EAC-engineering-asset-center/DESIGN.md)与[实施计划](../plans/EAC-engineering-asset-center/PLAN.md)核验正式证据、按需备份及两种存储位置的一致性。进度和接受决定见[主任务 #38](https://github.com/MJ-AgentLab/spe-framework/issues/38)。

本阶段纳入[文档与本地工程资产治理（DMG）](../plans/DMG-document-asset-governance/INTENT.md) V0.2。个人和团队项目共用[目标侧初始化步骤](../supporting-library/skills/bootstrap-project/SKILL.md#在目标项目接入文档和本地工程资产)。按[总体方案](../plans/DMG-document-asset-governance/DESIGN.md)和[实施计划](../plans/DMG-document-asset-governance/PLAN.md)核验正本维护、工程资产归属及证据保全。进度与各阶段决定见[主任务 #34](https://github.com/MJ-AgentLab/spe-framework/issues/34)。

本阶段纳入[远程资源登记与配置指引（RRG）](remote-resource-registry/INTENT.md) V0.1。初始化按选择生成 PROJECT 登记表，后续按同一正本维护。实际配置和可用性判断由用户负责。见[验证记录与接续限制](remote-resource-registry/VERIFICATION.md)及[主任务 #33](https://github.com/MJ-AgentLab/spe-framework/issues/33)。

本阶段纳入[个人项目身份、凭证与授权治理（SMG）](secrets-management-governance/INTENT.md)的个人模式 V2。按[个人项目规则](../standards/execution/secrets-management.md)提供初始化适配、演进提醒和无值项目说明，依据[总控方案](secrets-management-governance/DESIGN.md)及[实施与验收计划](secrets-management-governance/PLAN.md)验证。进度与交付决定见[主任务 #30](https://github.com/MJ-AgentLab/spe-framework/issues/30)。

本阶段纳入[仓库治理模型与规范完善（RGC）](repository-governance-comparison/INTENT.md)。阶段一建立[总体方案](repository-governance-comparison/DESIGN.md)和[实施与验收计划](repository-governance-comparison/PLAN.md)，后续为采用项目完善分支模型与提交约定。SPE 继续采用单主线和 merge commit，现行规则见第 6 节。进度见[主任务 #28](https://github.com/MJ-AgentLab/spe-framework/issues/28)。

本阶段纳入[工程执行入口验证（EEV）](execution-entry-verification/INTENT.md)于 2026-12-24 确认的范围。通过同一个具名项目，分别验证五类工程对象的操作入口与项目初始化、会话交接流程。见[实施与验收计划](execution-entry-verification/PLAN.md)和[主任务 #26](https://github.com/MJ-AgentLab/spe-framework/issues/26)。

本阶段纳入[项目初始化优化及试用修订](project-bootstrap/INTENT.md)，[对话启动指南](../supporting-library/skills/bootstrap-project/SKILL.md)从项目定义延伸到工作空间关联与目标项目接续。替代链路的实际验收和旧向导退役条件见[实施计划](project-bootstrap/PLAN.md)。

### 现有能力

| 领域 | 可复用的结果 |
|---|---|
| 工程资产 | [位置选择](../supporting-library/skills/bootstrap-project/SKILL.md#工程资产中心)与[正式资产规范](../standards/documentation/engineering-assets.md)衔接执行批次。用本地合成材料验证两种位置、证据读回与恢复点保留。 |
| 文档管理 | 从阅读入口找到正本，首次填写和渐进维护 PROJECT，核对相对链接与锚点。[对话入口](../supporting-library/skills/bootstrap-project/SKILL.md)可起草 PROJECT，也可接续[原网页向导](project-definition-wizard/INTENT.md)导出的草稿。交付 HTML 学习制品的项目可选用 [Site 命名规范](../standards/documentation/site-naming.md)。 |
| 需求管理 | 保存原意与成功条件，经 Intake 判断可执行范围，关联任务和成果。 |
| Git 工程管理 | 核对工作区与基线，在普通仓库或关联工作树中实施、同步并安全收尾。 |
| GitHub 协作 | 关联 Issue 和 PR，按准确版本、适用规则及检查来源判断合并条件。 |
| Agent 工程执行 | 从任务分析进入实施，遇到未决事项时只暂停受影响的步骤，中断后按真实状态恢复。采用项目可按需引用[任务总结与交接](../standards/execution/session-maintenance.md)。 |
| 工程质量保障 | 对照范围审查成果，运行有辨识力的检查，记录独立意见、限制和接受状态。 |

这六项（P0）已有规范和配套资产，可从[项目索引](INDEX.md)逐项核对。本仓库以[任务流程与文档治理](task-flow/INTENT.md)验证复杂需求的接续与验收，以[工作区初始化和任务目录](workspace-initialization/INTENT.md)管理维护入口及其正式启用边界。框架的外部验证检查点是在一个具名项目中，从项目定义走完一次真实任务交付。更广泛的工具生命周期管理、发布体系及专项技术栈扩展属于后续范围。

## 3. 工程条件与边界

规范、模板和 Skill 使用 Markdown。框架提供的三个通用检查器使用 Node.js，Git 检查及相关测试还需 Git。仓库工作流选择 Windows 和 Node.js 22，其他操作系统的结果按实际运行记录判断。公开的第三方 PR 观测仅用于复验其采集时的历史状态。[检查工作流](../.github/workflows/checks.yml) · [公开观测数据](verification/github-public-observations.json)

维护者只将有权公开的内容纳入提交。凭据留在使用者的认证环境中。操作其他仓库、生产环境或外部服务时，先确定对应对象和权限。SPE 自身的协作方式见第 6 节。

### 授权依据

身份、权限来源、适用环境与撤回方式统一见[无值授权依据](AUTHORIZATION.md)。核实此次工作委托后，再按实际操作复核权限。

### 工程资产中心（EAC）

位置选择 `{"assetStorage":"local","rootAlias":"SPE-LOCAL","confirmed":true}`。Owner 于 2026-12-28 核准本地存储设计。根别名指向维护者用户空间内的项目专属目录，实际路径由受控的本机配置提供。配置与访问控制待落实，本轮没有开通写入。

项目配额为 64 MiB（67,108,864 字节），磁盘保留 10 GiB（10,737,418,240 字节）。维护者负责串行写入、复核容量和保存回执，Owner 决定授权与处置。首次使用前按[本地工程资产](ENGINEERING_ASSETS.md)核验绑定、访问边界和预算。真实归档须另有操作授权与材料批准。

## 4. 框架维护责任

维护者核对每个领域的规范、模板、Skill 和检查器是否一致。文档事实沿用各自正本，实施决定及证据留在对应任务。涉及核心模型、阶段范围、重大风险或授权的取舍，提交 Owner 决定。

## 5. 里程碑与验收

| 检查点 | 验收依据 | 当前状态 |
|---|---|---|
| 首次公开候选 | 从仓库入口找到六项规范，以本仓库自己的文件运行引用检查及回归测试，交付可打开的成品。 | 已公开，`main` 首发提交的 `SPE checks` 已通过。[首发 push CI](https://github.com/MJ-AgentLab/spe-framework/actions/runs/46588231326) |
| GitHub 协作可用 | 在目标仓库回读真实工作流、必需检查来源、主分支保护和一条经接受的 PR。 | 首发 push 与 PR CI 已核实，前两条主 PR 均经 Owner 接受后合并。验证与最终决定见下方记录。主分支保护待启用。 |
| v0.2 经项目验证 | 一个具名外部项目完成定义、工程初始化和实际交付，接受方确认具体成果与限制。 | 具名试用项目已完成首个任务并经接受。[初始化计划](project-bootstrap/PLAN.md)对应的[对话入口](https://github.com/MJ-AgentLab/spe-framework/pull/23)已合入主线。 |
| 本仓库接入 | [AC01–09](../plans/SAD-spe-self-adoption/PLAN.md#接受矩阵)覆盖实际交付和受影响的对外能力。 | [#40](https://github.com/MJ-AgentLab/spe-framework/issues/40) 跟踪同版审验、有效保护、切换决定和证据位置。 |

首发前的取舍及其依据见[首发前决策记录](prelaunch-decisions.md)。下表记录首发后的实际交付与接受范围。

| 交付 | PR CI | 最终决定与收尾 |
|---|---|---|
| [首发状态更新](https://github.com/MJ-AgentLab/spe-framework/pull/2) | [通过](https://github.com/MJ-AgentLab/spe-framework/actions/runs/46591566747) | [Owner 接受与合并授权](https://github.com/MJ-AgentLab/spe-framework/pull/2#issuecomment-7303624259) · [合并提交](https://github.com/MJ-AgentLab/spe-framework/commit/84977227a853ae31f0891ce3a2f3d3352176b3ec) · [Issue #1](https://github.com/MJ-AgentLab/spe-framework/issues/1) |
| [任务流程与文档治理](https://github.com/MJ-AgentLab/spe-framework/pull/4) | [通过](https://github.com/MJ-AgentLab/spe-framework/actions/runs/46596509564) | [Owner 接受与合并授权](https://github.com/MJ-AgentLab/spe-framework/pull/4#issuecomment-7304198930) · [Issue #3 收尾](https://github.com/MJ-AgentLab/spe-framework/issues/3#issuecomment-7304226230) |

## 6. 本项目的协作约定

**分支与任务。** `main` 是唯一长期分支。日常改动通过短期任务分支和 PR 进入主线。每个 Issue 同时最多一个指向 `main` 的主 PR。小任务在 Issue 中保存原意和计划，一条提交及简短验证结果即可。复杂需求按[文档管理标准](../standards/documentation/README.md#1-选定正本)连接主题文档和当前任务。仓库流程见 [spe-task-flow](../.agents/skills/spe-task-flow/SKILL.md)。分段交付时各段主 PR 依次完成。需要并行集成时，子 PR 指向主 PR 的工作分支。主 PR 分支用 merge 同步主线，保留历史。部分交付注明剩余事项去向，满足整个 Issue 的关闭条件时才用关闭关联。

**生效边界。** #40 和切换前已在途的工作沿用原约定。主 PR 须有 Owner 对具名成果及范围的接受和合并授权。若候选变化影响已接受结果，复验并请 Owner 接受受影响部分。#40 首次公开推送、实际保护写入和治理变更合并分别核准。同版独立审查与独立验收通过、主线保护和规则实际生效后，在 #40 记录生效提交、适用任务及例外。缺少切换记录时继续沿用原约定。

**切换后的普通工作。** 本仓库采用个人单主线。Owner 在立项时明确目标、对象、环境、交付范围、风险边界和接受条件，一次写明是否委托合并、是否委托关单。普通低风险工作满足约定且委托仍有效时，Codex 可自行执行获准动作，无需再次申请技术合并批准。Owner 保留最终接受责任。未获委托、范围或风险实质变化、保护降级时暂停相关动作。权限变更、不可逆清理、发布另核。首次公开推送始终先完成去标识独审，再由 Owner 单独确认准确候选与公开范围。

**合并条件。** 核对核心成果、实际 base 与 head、有效保护、严格同源必需检查、同版独立审查和独立成品验收、讨论全部解决、无阻断及适用授权。草稿、冲突、检查失败、关键证据缺失或平台要求的确认未完成时不得合并。版本或规则变化时补验受影响部分。按预期 head 以 merge commit 合并。子 PR 通过等价检查后，可由已获任务分支授权的 Codex 合并，将结果和余项带回主 PR。

**检查和验收记录。** [SPE checks](../.github/workflows/checks.yml)运行 Markdown 本地引用检查和文档、Git 工作流、PR 就绪判断、项目初始化、个人项目授权治理、文档生命周期和本地工程资产回归，PR 事件另运行[命名检查](#命名约定)。核对单一主 PR、独立审验、接受依据和授权适用范围。合并后读回结果提交、主线历史及 CI，核实完整覆盖与关单授权后再关闭 Issue。主 PR 留下实际状态和证据入口。按[Git 清理规则](../standards/version-control/README.md#4-清理与恢复)另核保留位置和清理授权。

**平台配置。** [仓库规则集](../.github/rulesets/main.json)定义 `main` 通过 PR 更新，只允许 merge commit，要求解决讨论、同步目标分支，并通过 GitHub Actions（App ID `15368`）的 `SPE checks`。规则集禁止删除和强推，平台必需批准数设为 0。Owner 对成品的接受另记于任务或 PR。2026-12-01 回读时，`main` 无生效规则集或经典分支保护，仓库允许 merge commit、squash 和 rebase。规则集待获授权者启用并回读。

2026-12-27 的 [#40 立项回读](../plans/SAD-spe-self-adoption/DESIGN.md#现状与取舍)仍未发现生效保护。交付时按准确目标重新回读，核实无未授权旁路。平台必需批准数为零不免除独立审验。

本仓库的单主线配置随独立脚本分发。对外提供的通用选项见[分支策略](../standards/version-control/workspace-policy.md)，采用范围和外部试用条件见[实例化需求](workspace-adoption/INTENT.md)。

### 工作区入口

[SPE 初始化脚本](../spe-framework-clone-bare.ps1)由本仓库版本管理。在 Windows 上使用 PowerShell 和 Git。维护者将已接受版本的同名脚本放在工程父目录，与计划使用的 `spe-framework/` 同级。脚本用自身所在目录定位工作区，可从任意终端目录用绝对路径调用。正式路径有历史仓库时，须先决定其迁址和保留位置，再启用同级入口。

```powershell
$entry = 'D:\path\to\projects\spe-framework-clone-bare.ps1'
& $entry
& $entry -Branch 'docs/17-add-bootstrap-example'
```

默认打开 `main`。请把示例编号替换为真实主 Issue 的编号，并沿用[命名约定](#命名约定)。工作区使用 SPE 的 GitHub `origin`，布局如下。

```text
spe-framework/
├── .bare/
├── .git
├── main/
└── docs/
    └── 17-add-bootstrap-example/
```

根目录的 `.git` 是指向 `.bare` 的文本文件，`main/` 跟踪 `origin/main`。创建新任务分支时，脚本以本次抓取的 `origin/main` 为起点。远端已有同名任务分支时，新建的本地分支跟踪该远端分支。重复打开已登记的工作树时，以登记路径为准，保留本地提交、暂存内容及工作文件。成功返回 JSON，包含实际工作树路径、完整 head、上游及 Git 状态。`fetchedMain` 给出本次抓取的 `origin/main` 完整提交，本次没有抓取时为 `null`。发生占用冲突时，返回非零并报告具体路径。同一 Windows 会话中若已有脚本正在操作该工作区，待其退出后重试。

准备好工作树后，用 [spe-task-flow](../.agents/skills/spe-task-flow/SKILL.md)继续任务提交、PR 和收尾。已在实施的任务从原工作树接续。

### 命名约定

SPE 仓库从任务的主要交付目的选一种类型，主 Issue、任务分支、PR 和任务提交使用同一类型。类型词用小写英文，摘要写清实际结果，正文保留范围和验收证据。

| 类型 | 何时使用 |
|---|---|
| `feature` | 新增对使用者可见的能力。 |
| `fix` | 修复现有行为的缺陷。 |
| `docs` | 修订文档、说明或示例。 |
| `chore` | 维护仓库、依赖、CI 或协作流程。 |

| 对象 | 格式 | 示例 |
|---|---|---|
| Issue 标题 | `<type>: <任务摘要>` | `docs: 补充项目启动示例` |
| 任务分支 | `<type>/<Issue 编号>-<简短描述>` | `docs/17-add-bootstrap-example` |
| PR 标题 | `<type>: <变更摘要> (#<Issue 编号>)` | `docs: 添加项目启动示例 (#17)` |
| 任务提交标题 | `<type>: <改动摘要> (#<Issue 编号>)` | `docs: 添加启动步骤示例 (#17)` |

分支描述由小写英文字母或数字组成的字段构成，字段间用单个连字符分隔。一个 PR 涉及多个 Issue 时，分支和标题使用承接本次交付的主 Issue 编号，其他关联及覆盖范围写在 PR 正文。GitHub 合并提交和同步 `main` 的 merge commit 使用各自的默认标题。

建 Issue 后使用平台分配的实际编号来命名分支和 PR。送审候选须按本节命名，PR 审查核对关联 Issue 的标题、分支及 PR 标题中的类型与编号，以及本次任务提交。现有 [SPE checks](../.github/workflows/checks.yml) 用 PR 事件自动检查分支和 PR 标题的格式，以及两者的类型和 Issue 编号是否一致。关联 Issue 的实际存在、标题和提交标题由审查核对。已关闭的 Issue、已合并的 PR 和已结束的任务分支保留原名。
