# SPE Framework · 项目定义

| 项目属性 | 定义 |
|---|---|
| 项目 | Software Project Engineering Framework（SPE Framework），面向工程师与 Coding Agent 的软件工程框架。 |
| 目标 | 让采用项目能够定义范围、建立工程基线，并完成一次可复验的实际任务交付。 |
| 源码版本 | `0.5.0` |
| 阶段 | 已发布 [v0.4.0](https://github.com/MJ-AgentLab/spe-framework/releases/tag/v0.4.0)。0.5.0 候选按 [SPR 验收清单](../plans/SPR-plugin-release/ACCEPTANCE.md) 核对双入口插件与源码交付。进度见[当前建设范围](#2-当前建设范围与需求)。 |
| 责任人 | Owner 担任本项目唯一的人类维护者，作出项目决定及最终接受。Codex 承担技术实施和验证。见[维护约定](../AGENTS.md)。 |

## 1. 项目定位与范围

本仓库的长期原则、角色责任及适用规范见[工程宪法](CONSTITUTION.md)。本文件维护当期选择，实际操作从[维护约定](../AGENTS.md)接续。

### 责任域（治理者视角）

SPE 以工程责任和生命周期组织规范、实践和复用资产。维护者负责规则与工具的一致性、存量兼容、验证依据和版本维护，确保规则清楚、工具可运行、证据可复查。采用项目决定自己的技术栈、工作空间、协作平台和接受方，负责具体业务实现、运行和操作授权。[核心框架](../FRAMEWORK.md) · [执行手册](../EXECUTION_HANDBOOK.md)

### 能力域（消费者视角）

工程师与 Coding Agent 可按[项目索引](INDEX.md)选择下列规范、模板、Skill 和检查器。使用时固定采用版本，按目标项目的环境、权限和验收条件验证实际效果。

| 领域 | 可复用的结果与适用条件 |
|---|---|
| 工程资产 | 从[位置选择](../supporting-library/skills/bootstrap-project/SKILL.md#工程资产中心)和[执行入口](../supporting-library/skills/execute-task/SKILL.md)按需分配工作批次，按[正式资产规范](../standards/documentation/engineering-assets.md)封存并独立读回证据。远端位置仅以本地独立根模拟。个人单主线项目可[按版本留存和取回制品](../standards/documentation/engineering-assets.md#工程制品)。 |
| 文档管理 | 从阅读入口找到正本，按[填写规则](../standards/documentation/README.md#5-project-的填写与维护)首次填写和渐进维护 PROJECT，核对相对链接与锚点。[对话入口](../supporting-library/skills/bootstrap-project/SKILL.md)可起草 PROJECT，也可沿原文接续[原网页向导](project-definition-wizard/INTENT.md)导出的草稿。交付 HTML 学习制品的项目可选用 [Site 命名规范](../standards/documentation/site-naming.md)。 |
| 需求管理 | 保存原意与成功条件，经 [Intake](../standards/requirements/README.md) 判断可执行范围，关联任务和成果。 |
| Git 工程管理 | [核对工作区与基线](../standards/version-control/README.md)，在普通仓库或关联工作树中实施、同步并安全收尾。 |
| GitHub 协作 | 关联 Issue 和 PR，按准确版本、适用规则及检查来源判断合并条件。采用 GitHub Release 的项目可按[发布规范](../standards/collaboration/README.md#5-github-release)核对版本、Tag、提交与发布记录，发布另核授权。 |
| Agent 工程执行 | 从任务分析进入实施，遇到未决事项时只暂停受影响的步骤，中断后按真实状态恢复。个人单主线项目可按[构建与制品交接](../standards/execution/README.md#构建与制品交接)核对插件或镜像的输入与结果。采用项目可按需引用[任务总结与交接](../standards/execution/session-maintenance.md)。 |
| 工程质量保障 | 按[质量保障标准](../standards/quality/README.md)对照范围审查成果，运行有辨识力的检查，记录独立意见、限制和接受状态。 |

采用项目自行确定构建方式和制品管理流程。[插件构建与留存](plugin-build.md)仅供本仓库使用。从项目定义到首个真实任务的验证范围见[里程碑与验收](#5-里程碑与验收)。更广泛的工具生命周期管理、发布体系及专项技术栈扩展属于后续范围。

## 2. 当前建设范围与需求

本仓库已采用能力的实际来源、验证依据和适用限制见[能力采用清单](ADOPTION.md)。已接受的建设结果见[建设历史](#7-建设历史)。

[LCG #78](https://github.com/MJ-AgentLab/spe-framework/issues/78) 按[项目本地配置治理需求 V0.1](../plans/LCG-local-configuration-governance/INTENT.md)及[实施计划](../plans/LCG-local-configuration-governance/PLAN.md)完成跨工作树配置复用与双入口接续的独立审验，规则已合入主线。本仓库的[自用登记](ADOPTION.md#项目本地配置)按[主线核收与生效条件](../plans/LCG-local-configuration-governance/ACCEPTANCE.md#主线核收与生效条件)办理，收尾状态见原任务。

[SPR-02 #81](https://github.com/MJ-AgentLab/spe-framework/issues/81) 分别核定源码与插件 0.5.0，交付项目本地配置治理能力。候选、正式留存和发布分开验收。

[任务 #71](https://github.com/MJ-AgentLab/spe-framework/issues/71) 的首次公开推送规则已合入。正式自用范围与生效条件见[主线核收记录](../plans/PPG-public-push-governance/ACCEPTANCE.md#主线核收与生效条件)，交接和收尾状态见原任务。其他项目的实际采用另行安排。

## 3. 工程条件与边界

规范、模板和 Skill 使用 Markdown。框架提供的三个通用检查器使用 Node.js，Git 检查及相关测试还需 Git。仓库工作流选择 Windows 和 Node.js 22，其他操作系统的结果按实际运行记录判断。公开的第三方 PR 观测仅用于复验其采集时的历史状态。[检查工作流](../.github/workflows/checks.yml) · [公开观测数据](verification/github-public-observations.json)

维护者只将有权公开的内容纳入提交。凭据留在使用者的认证环境中。操作其他仓库、生产环境或外部服务时，先确定对应对象和权限。SPE 自身的协作方式见第 6 节。

### 授权依据

身份、权限来源、适用环境与撤回方式统一见[无值授权依据](AUTHORIZATION.md)。核实此次工作委托后，再按实际操作复核权限。

### 项目本地配置

按[本地工程资产规则](../standards/documentation/local-assets.md#项目本地配置)核对本仓库入口。[工作流](../.github/workflows/checks.yml)和[主线规则集](../.github/rulesets/main.json)随 Git 维护。身份与凭证沿用[无值授权依据](AUTHORIZATION.md)，工程资产绑定按[本机批次步骤](ENGINEERING_ASSETS.md#工作批次)核对。现有维护与测试入口未发现另需外置的项目专属运行配置，不增设配置根。

### 插件构建

本仓库选择 `{"buildTypes":["agent-plugin"]}`，仅在获准交付插件时构建。维护文档或发布源码不自动打包。本仓库不构建 Docker 镜像。

从[插件构建手册](plugin-build.md#锁定输入)进入。在 Windows 本机用 Git、Node.js 22 和同提交的 [build-spe-plugin.mjs](../supporting-library/automation/build-spe-plugin.mjs)生成 Skills-only Agent Plugin。输入限该提交指定的清单、技能与资源。源码版本取本页顶部字段，插件版本取[验证器](../supporting-library/automation/verify-spe-plugin.mjs)的 `plugin.version`。从已接受提交核准两者与目标包的对应关系，按手册核实树外暂存、独立验证和[正式取件](ENGINEERING_ASSETS.md#spe-正式插件)。留存按下节单独选择。

### 工程资产中心（EAC）

本仓库 Windows 本机工程任务的执行环境为 `local`。从当前计划或任务取得 Work ID，按[工作批次](ENGINEERING_ASSETS.md#工作批次)分配唯一批次号。按用途核定新写权限，工作输出与正式资产共用下列配额，先留足正式封存、验证和保留所需空间。

位置选择 `{"assetStorage":"local","rootAlias":"SPE-LOCAL","confirmed":true}`。沿用本机项目容器内已有的专属树外根。项目配额为 64 MiB（67,108,864 字节），磁盘保留 10 GiB（10,737,418,240 字节）。维护者按[本地工程资产](ENGINEERING_ASSETS.md)串行写入、复核容量并保存回执。Owner 决定授权与处置。

**工程制品**　`{"artifactTypes":["agent-plugin"]}`。项目 `SPE-Framework` 沿用本节 Local 根别名。维护者从根外受控的制品绑定与取件单核对来源和授权。Owner 决定保留与处置。保留现用、正式验收和历史交接版本，缺证继续保留。按[插件取件](ENGINEERING_ASSETS.md#spe-正式插件)核对同版验证器和根外摘要。镜像由各自项目独立核定。

**Local 根级风险接受 · PSA V0.1（有效）。** 2026-12-29，SPE Framework 的实际责任人 Owner 在 #50 阶段二决定中接受现有 `SPE-LOCAL` 同一根和父目录的删除及替换风险，适用于后续在该本机保留的非敏感正式制品与对应回执。按[根级规则](../standards/documentation/engineering-assets.md#local-根级风险接受)核对本节最新决定与根外受控的本机绑定核验记录、阶段决定及 Windows 有效权限依据。主机、卷、根和父目录的对象身份、真实路径与主体明细仅留在受控环境。

- 根已禁用继承，读写限获准维护主体及受控系统管理主体。父目录另有具备删除子项与创建目录权限的本机主体，可删除该根，也可用同名目录替换它。建议使用父级也仅限获准主体的专属位置。本次沿用原根，限定材料、隔离写入，在根外保存可信摘要并独立复读，仍有丢失或被替换的风险。
- 每次按当前事实分别核实根读写和父级两项能力。同范围跨工作、批次、会话直接引用本决定，不重复询问。无固定到期日。重建、改绑、主体或权限、责任、风险或用途改变，依据不明、被取代或撤回时，停用受影响的决定并复核。根越权、边界冲突或平台禁止时停写。
- SAD 原绑定批准仍只覆盖原五批。新制品另核适用绑定、操作委托、材料和来源批准及容量，原回执、位置确认及本决定均不授予新写权限。

### GitHub Release

公开仓库 [MJ-AgentLab/spe-framework](https://github.com/MJ-AgentLab/spe-framework) 采用[发布规范](../standards/collaboration/README.md#5-github-release)。唯一源码版本来源为 `docs/PROJECT.md` 顶部的“源码版本”字段，采用 SemVer，Tag 为 `v<源码版本>`。[v0.4.0](https://github.com/MJ-AgentLab/spe-framework/releases/tag/v0.4.0) 已发布，本期交付见 [SPR-02 #81](https://github.com/MJ-AgentLab/spe-framework/issues/81)。沿用个人单主线、主线保护和 merge commit。插件按[独立字段](plugin-build.md)定版。

1. 从已接受并通过 CI 的 `main` 合入提交读版本，锁定完整 SHA。维护者按 [Owner 具名委托](AUTHORIZATION.md)手动执行，分别核对 Tag、草稿与正式发布授权。写前核实远端包含关系、保护与同版占用，查全草稿和预发布，冲突或结果未知即停，不覆盖旧版。
2. 从同提交的[变更记录](../CHANGELOG.md)、实际合入范围和验收记录编写 Release Notes，注明版本、影响、限制及公开依据。涉及本仓库插件时，先按[制品手册](plugin-build.md)独立复读正式插件，关联插件版本、来源与摘要，保留包和回执在本地。不得公开本机资料。
3. 回读远端 Tag 解引用结果，与接受的完整 SHA、清单及包外回执的 `sourceCommit` 逐一比对，核对同提交验收引用。正式 Release 须有发布时间且非草稿、非预发布。在任务记录仓库、版本、Tag、完整提交、Release URL 与 ID、状态、发布时间、说明及接受依据。源码发布和制品交接分别签收。

## 4. 框架维护责任

维护者按[责任域](#责任域治理者视角)核对每个领域的规范、模板、Skill 和检查器是否一致，从真实入口验证受影响的生成、接续和交付行为。文档事实沿用各自正本，实施决定及证据留在对应任务。涉及核心模型、阶段范围、重大风险或授权的取舍，提交 Owner 决定。

## 5. 里程碑与验收

| 检查点 | 验收依据 | 当前状态 |
|---|---|---|
| 首次公开候选 | 从仓库入口找到六项规范，以本仓库自己的文件运行引用检查及回归测试，交付可打开的成品。 | 已公开，`main` 首发提交的 `SPE checks` 已通过。[首发 push CI](https://github.com/MJ-AgentLab/spe-framework/actions/runs/46588231326) |
| GitHub 协作可用 | 在目标仓库回读真实工作流、必需检查来源、主分支保护和一条经接受的 PR。 | 首发 push 与 PR CI 已核实，前两条主 PR 均经 Owner 接受后合并。主线保护见[治理切换记录](https://github.com/MJ-AgentLab/spe-framework/issues/40#issuecomment-8127207053)。 |
| v0.2 经项目验证 | 一个具名外部项目完成定义、工程初始化和实际交付，接受方确认具体成果与限制。 | 具名试用项目已完成首个任务并经接受。[初始化计划](project-bootstrap/PLAN.md)对应的[对话入口](https://github.com/MJ-AgentLab/spe-framework/pull/23)已合入主线。 |
| 本仓库接入 | [AC01–09](../plans/SAD-spe-self-adoption/PLAN.md#接受矩阵)覆盖实际交付和受影响的对外能力。 | [#40](https://github.com/MJ-AgentLab/spe-framework/issues/40) 跟踪同版审验、有效保护、切换决定和证据位置。 |
| 插件准入 | [SPD AC01–09](../plans/SPD-plugin-contract/ACCEPTANCE.md)覆盖源端契约、离线复验、显式调用和正式交接。 | [源端 #53](https://github.com/MJ-AgentLab/spe-framework/issues/53) 的 [v0.3.1](https://github.com/MJ-AgentLab/spe-framework/releases/tag/v0.3.1) 源码已发布，同提交插件已在源端核收。该版本已通过[市场安装与真实调用验收](https://github.com/MJ-AgentLab/mj-agentlab-marketplace/issues/310)。 |

首发前的取舍及其依据见[首发前决策记录](prelaunch-decisions.md)。下表记录首发后的实际交付与接受范围。

| 交付 | PR CI | 最终决定与收尾 |
|---|---|---|
| [首发状态更新](https://github.com/MJ-AgentLab/spe-framework/pull/2) | [通过](https://github.com/MJ-AgentLab/spe-framework/actions/runs/46591566747) | [Owner 接受与合并授权](https://github.com/MJ-AgentLab/spe-framework/pull/2#issuecomment-7303624259) · [合并提交](https://github.com/MJ-AgentLab/spe-framework/commit/84977227a853ae31f0891ce3a2f3d3352176b3ec) · [Issue #1](https://github.com/MJ-AgentLab/spe-framework/issues/1) |
| [任务流程与文档治理](https://github.com/MJ-AgentLab/spe-framework/pull/4) | [通过](https://github.com/MJ-AgentLab/spe-framework/actions/runs/46596509564) | [Owner 接受与合并授权](https://github.com/MJ-AgentLab/spe-framework/pull/4#issuecomment-7304198930) · [Issue #3 收尾](https://github.com/MJ-AgentLab/spe-framework/issues/3#issuecomment-7304226230) |

## 6. 本项目的协作约定

**分支与任务。** `main` 是唯一长期分支。日常改动通过短期任务分支和 PR 进入主线。每个 Issue 同时最多一个指向 `main` 的主 PR。小任务在 Issue 中保存原意和计划，一条提交及简短验证结果即可。复杂需求按[文档管理标准](../standards/documentation/README.md#1-选定正本)连接主题文档和当前任务。仓库流程见 [spe-task-flow](../.agents/skills/spe-task-flow/SKILL.md)。分段交付时各段主 PR 依次完成。需要并行集成时，子 PR 指向主 PR 的工作分支。主 PR 分支用 merge 同步主线，保留历史。部分交付注明剩余事项去向，满足整个 Issue 的关闭条件时才用关闭关联。

**生效边界。** #40 和切换前已在途的工作沿用原约定。主 PR 须有 Owner 对具名成果及范围的接受和合并授权。若候选变化影响已接受结果，复验并请 Owner 接受受影响部分。#40 首次公开推送、实际保护写入和治理变更合并分别核准。同版独立审查与独立验收通过、主线保护和规则实际生效后，在 #40 记录生效提交、适用任务及例外。缺少切换记录时继续沿用原约定。

**切换后的普通工作。** 本仓库采用个人单主线。Owner 在立项时明确目标、对象、环境、交付范围、风险边界和接受条件，一次写明是否委托合并、是否委托关单。普通低风险工作满足约定且委托仍有效时，Codex 可自行执行获准动作，无需再次申请技术合并批准。Owner 保留最终接受责任。未获委托、范围或风险实质变化、保护降级时暂停相关动作。权限变更、不可逆清理、发布另核。首次公开推送按本仓库已生效版本的[Git 推送规则](../standards/version-control/README.md#3-同步与共享写入)执行。生效范围以主线与接受记录为准，候选不能自行授权。

**合并条件。** 核对核心成果、实际 base 与 head、有效保护、严格同源必需检查、同版独立审查和独立成品验收、讨论全部解决、无阻断及适用授权。草稿、冲突、检查失败、关键证据缺失或平台要求的确认未完成时不得合并。版本或规则变化时补验受影响部分。按预期 head 以 merge commit 合并。子 PR 通过等价检查后，可由已获任务分支授权的 Codex 合并，将结果和余项带回主 PR。

**检查和验收记录。** [SPE checks](../.github/workflows/checks.yml)运行 Markdown 本地引用检查和文档、Git 工作流、PR 就绪判断、项目初始化、个人项目授权治理、文档生命周期和本地工程资产回归，PR 事件另运行[命名检查](#命名约定)。核对单一主 PR、独立审验、接受依据和授权适用范围。合并后读回结果提交、主线历史及 CI，核实完整覆盖与关单授权后再关闭 Issue。主 PR 留下实际状态和证据入口。按[Git 清理规则](../standards/version-control/README.md#4-清理与恢复)另核保留位置和清理授权。

**平台配置。** [仓库规则集](../.github/rulesets/main.json)定义 `main` 通过 PR 更新，只允许 merge commit，要求解决讨论、同步目标分支，并通过 GitHub Actions（App ID `15368`）的 `SPE checks`。规则集禁止删除和强推，平台必需批准数设为 0。Owner 对成品的接受另记于任务或 PR。2026-12-29 回读 `main` 已有 PR、必需检查、禁止删除及禁止强推规则。执行前复核当时的有效保护。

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

## 7. 建设历史

下表按各项工作的实际接受范围记录结果。首列列出工作方案版本。源码发布、制品取件和客户端验证分别以对应版本的记录为准。

| 工作与依据 | 已接受的结果与限制 | 交付记录 |
|---|---|---|
| [SPR 0.4.0](https://github.com/MJ-AgentLab/spe-framework/blob/6ceba3ec9ffdd81cbd6f0dee8901ee53d2bf59ae/plans/SPR-plugin-release/ACCEPTANCE.md) | 源码已发布，同提交双入口插件已在源端正式留存并独立取回。市场验收另计。 | [#77 合入](https://github.com/MJ-AgentLab/spe-framework/pull/77) · [任务 #76](https://github.com/MJ-AgentLab/spe-framework/issues/76) |
| [公开推送治理（PPG）](../plans/PPG-public-push-governance/DESIGN.md) V0.3 · [计划](../plans/PPG-public-push-governance/PLAN.md) · [验收清单](../plans/PPG-public-push-governance/ACCEPTANCE.md) | GitHub 协作中的首次公开推送规则已通过本仓库主线核验。迁移公告部署失败，线上内容与合入版一致，Owner 已接受该偏差。 | [#72 合入](https://github.com/MJ-AgentLab/spe-framework/pull/72) · [主线核收与生效条件](../plans/PPG-public-push-governance/ACCEPTANCE.md#主线核收与生效条件) |
| [Agent 指令文档治理（AGD）](../plans/AGD-agent-guidance-documentation/PLAN.md) V0.2 · [验收清单](../plans/AGD-agent-guidance-documentation/ACCEPTANCE.md) | SPE 自身已验证阅读入口、执行指令、局部限制、五类导航及临时指令退出。未覆盖下游采用。 | [#67 合入](https://github.com/MJ-AgentLab/spe-framework/pull/67) · [验收](https://github.com/MJ-AgentLab/spe-framework/issues/66#issuecomment-8214039367) · [收尾](https://github.com/MJ-AgentLab/spe-framework/issues/66#issuecomment-8214071379) |
| [项目能力采用治理（PAG）](../plans/PAG-project-adoption-governance/PLAN.md) V0.3 · [验收清单](../plans/PAG-project-adoption-governance/ACCEPTANCE.md) | SPE 已采用统一清单和存量项目增量核对流程，从主线维护入口复读分项来源。双入口仅经离线验证，未验证其他项目采用。 | [#69 合入](https://github.com/MJ-AgentLab/spe-framework/pull/69) · [主线核验与采用范围](../plans/PAG-project-adoption-governance/ACCEPTANCE.md#主线核验与采用范围) · [任务 #68 已完成](https://github.com/MJ-AgentLab/spe-framework/issues/68) |
| [项目定义与建设记录分层（PDS）](../plans/PDS-project-definition-separation/DESIGN.md) V0.2 · [实施计划](../plans/PDS-project-definition-separation/PLAN.md) · [验收清单](../plans/PDS-project-definition-separation/ACCEPTANCE.md) | SPE 已按[填写与维护规则](../standards/documentation/README.md#区分项目定义与建设记录)区分长期定义、当前建设与历史。已验证草稿生成和存量接续，未验证跨项目迁移或市场客户端。 | [#64 合入](https://github.com/MJ-AgentLab/spe-framework/pull/64) · [任务 #63](https://github.com/MJ-AgentLab/spe-framework/issues/63) |
| [构建治理（BLD）](../plans/BLD-build-governance/DESIGN.md) V0.3 · [计划](../plans/BLD-build-governance/PLAN.md) · [验收清单](../plans/BLD-build-governance/ACCEPTANCE.md) | 分开选择构建与留存，构建前核定正式版本和交接依据。插件与镜像复用原版本实物证据，未为新提交重新构建。 | [#62 合入](https://github.com/MJ-AgentLab/spe-framework/pull/62) · [任务 #61](https://github.com/MJ-AgentLab/spe-framework/issues/61) · [验收](https://github.com/MJ-AgentLab/spe-framework/issues/61#issuecomment-8210463582) |
| [工程资产归集与落地补强（EAF）](../plans/EAF-asset-flow/DESIGN.md) V0.2 · [计划](../plans/EAF-asset-flow/PLAN.md) · [验收清单](../plans/EAF-asset-flow/ACCEPTANCE.md) | SPE 和一个采用项目均验证了工作批次分配、证据封存及独立读回。当次迁移公告部署失败，线上内容核对一致，该偏差已获接受。 | [#60 合入](https://github.com/MJ-AgentLab/spe-framework/pull/60) · [#59 验收](https://github.com/MJ-AgentLab/spe-framework/issues/59#issuecomment-8209060036) |
| [工程制品治理（ARG）](../plans/ARG-release-artifacts/INTENT.md) V0.2 · [方案](../plans/ARG-release-artifacts/DESIGN.md) · [计划](../plans/ARG-release-artifacts/PLAN.md) · [验收清单](../plans/ARG-release-artifacts/ACCEPTANCE.md) | 已验证插件与镜像的留存和取回。镜像恢复验证不涵盖完整业务运行。SPE 只选插件，旧包按[原回执取件](ENGINEERING_ASSETS.md#spe-正式插件)。新版另行审定，正式留存与发行分别核权。 | [#58 合入](https://github.com/MJ-AgentLab/spe-framework/pull/58) · [任务 #52](https://github.com/MJ-AgentLab/spe-framework/issues/52) |
| [项目责任与能力边界治理（PBG）](../plans/PBG-project-boundaries/INTENT.md) V0.1 | 在项目定义、初始化和需求接收中区分治理责任与可依赖能力。已验证存量接续和真实需求判断。该次验收未覆盖新版插件的真实客户端加载与调用，范围判断不授予实施权限。 | [#57 合入](https://github.com/MJ-AgentLab/spe-framework/pull/57) · [任务 #56](https://github.com/MJ-AgentLab/spe-framework/issues/56) · [验收范围](https://github.com/MJ-AgentLab/spe-framework/issues/56#issuecomment-8191820876) |
| [发布与制品自适配（PSA）](../plans/PSA-publishing-self-adoption/INTENT.md) V0.1 · [验收清单](../plans/PSA-publishing-self-adoption/ACCEPTANCE.md) | SPE 采用 Local 根级风险接受和 GitHub Release 规范，发布 [v0.2.0](https://github.com/MJ-AgentLab/spe-framework/releases/tag/v0.2.0) 源码。对应插件在本地留存并完成取件交接，原制品和回执保留。 | [#51 合入](https://github.com/MJ-AgentLab/spe-framework/pull/51) · [任务 #50](https://github.com/MJ-AgentLab/spe-framework/issues/50) |
| [GitHub 版本发布治理（RLG）](../plans/RLG-github-release/INTENT.md) V0.3 · [验收清单](../plans/RLG-github-release/ACCEPTANCE.md) | 将[发布规范](../standards/collaboration/README.md#5-github-release)接入工程执行、初始化与既有项目适配。采用项目可沿用已有的版本来源和 Tag 命名。 | [#49 合入](https://github.com/MJ-AgentLab/spe-framework/pull/49) · [任务 #48](https://github.com/MJ-AgentLab/spe-framework/issues/48) |

### 历次纳入的需求

以下保留各期选择与原始入口。实际交付和接受范围见原任务及 PR。

[SPE 插件准入适配（SPD）](../plans/SPD-plugin-contract/INTENT.md) V0.2 沿用现有初始化流程与专属制品留存方式。按[独立交付计划](../plans/SPD-plugin-contract/PLAN.md)和[验收清单](../plans/SPD-plugin-contract/ACCEPTANCE.md)核对唯一显式入口、包级许可、展示资源和同提交取件依据。源端在隔离环境复核了客户端实际传入的技能正文和必读流程。市场登记、发行、安装和真实调用由 [Marketplace #310](https://github.com/MJ-AgentLab/mj-agentlab-marketplace/issues/310) 跟踪。

[SPE 初始化插件化适配（SPC）](../plans/SPC-spe-plugin-compatibility/INTENT.md) V0.2。按[总控方案](../plans/SPC-spe-plugin-compatibility/DESIGN.md)和[计划](../plans/SPC-spe-plugin-compatibility/PLAN.md)适配唯一公开入口与独立制品。[候选使用说明](plugin-bootstrap.md)区分离线检查和真实客户端验收。进度见[主任务 #44](https://github.com/MJ-AgentLab/spe-framework/issues/44)。

[Local EAC 默认路径优化（EAP）](../plans/EAP-local-eac-placement/INTENT.md) V0.1 按[方案](../plans/EAP-local-eac-placement/DESIGN.md)和[计划](../plans/EAP-local-eac-placement/PLAN.md)验证两种布局的初始化建议、首次封存准备及存量兼容性。见[主任务 #42](https://github.com/MJ-AgentLab/spe-framework/issues/42)与[合并记录 #43](https://github.com/MJ-AgentLab/spe-framework/pull/43)。

[SPE 自用能力对齐（SAD）](../plans/SAD-spe-self-adoption/INTENT.md) V0.4 按[总体方案](../plans/SAD-spe-self-adoption/DESIGN.md)和[实施计划](../plans/SAD-spe-self-adoption/PLAN.md)验证仓库自身接入及受影响的对外行为。[主任务 #40](https://github.com/MJ-AgentLab/spe-framework/issues/40)已关闭，后续新工作按[治理切换记录](https://github.com/MJ-AgentLab/spe-framework/issues/40#issuecomment-8127207053)接续。

[工程资产中心（EAC）](../plans/EAC-engineering-asset-center/INTENT.md) V0.3。按[总体方案](../plans/EAC-engineering-asset-center/DESIGN.md)与[实施计划](../plans/EAC-engineering-asset-center/PLAN.md)核验正式证据、按需备份及两种存储位置的一致性。进度和接受决定见[主任务 #38](https://github.com/MJ-AgentLab/spe-framework/issues/38)。

[文档与本地工程资产治理（DMG）](../plans/DMG-document-asset-governance/INTENT.md) V0.2。个人和团队项目共用[目标侧初始化步骤](../supporting-library/skills/bootstrap-project/SKILL.md#在目标项目接入文档和本地工程资产)。按[总体方案](../plans/DMG-document-asset-governance/DESIGN.md)和[实施计划](../plans/DMG-document-asset-governance/PLAN.md)核验正本维护、工程资产归属及证据保全。进度与各阶段决定见[主任务 #34](https://github.com/MJ-AgentLab/spe-framework/issues/34)。

[远程资源登记与配置指引（RRG）](remote-resource-registry/INTENT.md) V0.1。初始化按选择生成 PROJECT 登记表，后续按同一正本维护。实际配置和可用性判断由用户负责。见[验证记录与接续限制](remote-resource-registry/VERIFICATION.md)及[主任务 #33](https://github.com/MJ-AgentLab/spe-framework/issues/33)。

[个人项目身份、凭证与授权治理（SMG）](secrets-management-governance/INTENT.md)采用个人模式 V2。按[个人项目规则](../standards/execution/secrets-management.md)提供初始化适配、演进提醒和无值项目说明，依据[总控方案](secrets-management-governance/DESIGN.md)及[实施与验收计划](secrets-management-governance/PLAN.md)验证。进度与交付决定见[主任务 #30](https://github.com/MJ-AgentLab/spe-framework/issues/30)。

[仓库治理模型与规范完善（RGC）](repository-governance-comparison/INTENT.md)。[总体方案](repository-governance-comparison/DESIGN.md)和[实施与验收计划](repository-governance-comparison/PLAN.md)记录了采用项目的分支模型与提交约定。SPE 继续采用单主线和 merge commit，现行规则见第 6 节。进度见[主任务 #28](https://github.com/MJ-AgentLab/spe-framework/issues/28)。

[工程执行入口验证（EEV）](execution-entry-verification/INTENT.md)的范围于 2026-12-24 确认。通过同一个具名项目，分别验证五类工程对象的操作入口与项目初始化、会话交接流程。见[实施与验收计划](execution-entry-verification/PLAN.md)和[主任务 #26](https://github.com/MJ-AgentLab/spe-framework/issues/26)。

[项目初始化优化及试用修订](project-bootstrap/INTENT.md)将[对话启动指南](../supporting-library/skills/bootstrap-project/SKILL.md)从项目定义延伸到工作空间关联与目标项目接续。替代链路的实际验收和旧向导退役条件见[实施计划](project-bootstrap/PLAN.md)。

本仓库以[任务流程与文档治理](task-flow/INTENT.md)验证复杂需求的接续与验收，以[工作区初始化和任务目录](workspace-initialization/INTENT.md)管理维护入口及其正式启用边界。
