# SPE Framework · 执行手册

本文给出 v0.2 的场景化执行入口。六个 P0 体系的规范与支撑资产已建立。实例化时，按目标项目的实际环境核对适用性、可用工具及未验证的条件。

## 1. 新项目启动（Project Bootstrap）

前置：有可读取的框架定义，以及开展当前工作所需的规则和资源。项目初始信息允许不完整。初始项目定义可依据框架外部模板形成草稿，不必预先部署全量工程脚手架；正式入仓时再按采用的文档规范纳管。

按[对话启动指南](supporting-library/skills/bootstrap-project/SKILL.md)从业务目标起步，依次确认仓库托管（仅本地 Git 或 Git + GitHub 托管）、工作区布局（普通克隆或裸仓库＋关联工作树）、工程治理（基础或完善）。按任意顺序接收已有答案，只问最早未决项。三项齐备后核对差异，接续项目归属等问题。默认 AI-native，人负责决策、授权与最终接受，AI 规划实施，由未参与实施的上下文独立验证。具体工具按需选，单步可由人执行。已有网页草稿时沿原文保留回答和来源，只补未决项。也可手填 [PROJECT 模板](supporting-library/templates/PROJECT.md)。

按[填写规则](standards/documentation/README.md#5-project-的填写与维护)记录足以规划的事实、阻塞和恢复条件。能说明本阶段交付什么、怎样判断完成、哪些工作可先做，就可开始相应规划。独立需求可用 [INTENT 模板](supporting-library/templates/INTENT.md)起草，纳入本期时从 PROJECT 链接相应正本与版本。

| 阶段 | 执行事项 | 产出与通过条件 |
|---|---|---|
| 0.01 项目定义 | 确定目标、责任域与能力域、阶段范围及非目标、资源与约束、治理和验收方式。说明未决项。 | 确认同一份 `PROJECT.md` 的范围和可取回版本，固定 SPE 版本。工程选择不授予操作权限。 |
| 1.01 工作空间 | 按授权[准备工作空间](supporting-library/skills/bootstrap-project/SKILL.md#准备工作空间)，保护既有成果，核对主机、绝对路径和适用的仓库、分支、基线、变更与远端。 | `workspace-ready`，目标中可读取已确认的 PROJECT，交接记录指向正本和首个未完成动作。 |
| 人工关联检查点 | [核实关联并交接](supporting-library/skills/bootstrap-project/SKILL.md#核实关联并交接)。正确关联可复用，能直接查证时无需人工再开会话。否则在已关联项目首次只读核验。缺失、错配或证据不足时停在 `awaiting-association`。 | 同一主机、关联根（如需）、执行根、仓库、分支和正本版本均已核实，记录 `association-verified`。 |
| 2.01 执行能力就绪 | 在目标项目进入 `instantiate`，沿用同一 PROJECT 与固定 SPE 版本，从交接处核验所选工具、规则、入口与读写权限。 | 能力满足当前任务前置条件，记录裁剪及实际配置，未验证项说明验证方法。 |
| 2.02 工程初始化 | 通过已可读取的外部规则及基础执行资产建立初始化任务。按项目选定策略建分支/工作树，按[目标侧接入步骤](supporting-library/skills/bootstrap-project/SKILL.md#在目标项目接入文档和本地工程资产)复用或建立治理正本和项目导航，核实本地资产归属，再落实工程规范、必要开发配置及基础检查。 | 初始项目定义正式纳管，开发条件及适用工程控制有效；首次交付链路有证据。 |
| 3.01 最小技术链路 | 建立 Walking Skeleton，验证关键组件协作和目标运行路径。 | 代表性端到端链路可重复运行。此结果不等于 MVP 完成。 |
| 3.02 首版实现 | 按当前范围组织任务交付，逐项验证需求和风险。 | 首版要求具备对应有效证据，未决或延期项如实记录。 |
| 4.01 交付验收 | 形成可识别的成果或制品，验证目标环境和适用的恢复路径，提交成品及证据。 | 接受方对准确成果和范围作出接受决定。 |
| 5.01 持续迭代 | 重复任务交付流程，按实际变化维护项目定义、知识和工程基线。 | 每轮交付有可追溯成果、状态及恢复点。 |

阶段序号是默认组织方式，前置工作按依赖提前执行。外部资源与环境按实际使用时点验证，不统一提前建设。Owner 提供必要信息、实质决策及授权；具备权限的 Executor（工程师或 Agent）执行技术操作。具体 Git 初始化、分支创建等方法由项目选用的规范、实践、Skill 或脚本提供，不在此复制命令。

普通克隆和直接关联的工作树在关联根执行。客户端关联裸仓项目父目录时，自然启动目录须为该父目录，另行指定已登记的执行工作树。核实父目录的 `.git` 指向自身 `.bare`，按完整分支引用、提交及正本路径和摘要核对工作树。仅在该树接续。附件重名后缀只用于显示，正式文件名为 `PROJECT.md`。

实例化固定引用 SPE。按[写前检查](supporting-library/skills/bootstrap-project/SKILL.md#准备工作空间)核对真实目的地，实例文件归目标项目。交接后比对框架状态，检查忽略文件和临时副本。仅本地 Git 的完善治理可从普通仓库的本地提交建任务分支，无需远端。仅明确选择时建立关联工作树。

在三项选择后的适用差异中确认 GitHub Flow、Git Flow 或沿用旧策略。Workflow 默认执行，不另提问。仅本地或关闭 PR 时具名记录实际集成、审查、验收和恢复方式。

个人项目在 2.01 按[身份、凭证与授权规则](standards/execution/secrets-management.md)核对已确认且本期要用的能力。在 PROJECT 的“授权依据”中保留一份无值说明或指向它的相对链接。本地 Git 只需核实提交归属和文件排除，外部服务按各自的访问需求单独判断。

已有远端且选择 PR 的项目可在 2.02 选用[工作区与分支策略](standards/version-control/workspace-policy.md)。先选定任务来源、基线与 PR 目标，按采用版本取得独立脚本和项目策略，再从登记的工作树[创建或复用 PR](supporting-library/skills/create-or-reuse-pr/SKILL.md)。

GitHub 托管且选择完善治理时，2.01 核对项目权限、套餐和实际 CI，2.02 按[逐目标配置与回读](supporting-library/examples/git-workspace/rulesets.md)落实默认 Rulesets。已有保护满足时复用。生成预期、批准差异、写入和实效复验分别留证。缺少必要权限、检查入口或实际生效证据时，初始化未完成。基础治理不默认配置，原有保护继续保留。

选择 Git 的项目可从[Git 工程管理标准](standards/version-control/README.md)核对仓库、工作树和起始版本；有已知基线时，可用[本地检查器](supporting-library/automation/inspect-git.mjs)读取实际状态。

## 2. 已有项目接入（Existing Project Adoption）

已有个人项目通过同一个 [project-adoption](supporting-library/skills/project-adoption/SKILL.md) 接入。已有可取回的同版验证和接受依据时，按能力增量比较（Incremental），只对缺失项首次接入。没有可信基线时先盘点再首次接入（Brownfield）。是否曾由 SPE 初始化不能代替证据。新项目按[第 1 节](#1-新项目启动project-bootstrap)预览初次选择，与存量项目共用[能力采用清单](standards/documentation/README.md#能力采用清单)。

| 步骤 | 行动与通过条件 |
|---|---|
| 1. 核查现状 | 只读识别真实仓库、目标基线、已有规则、工作空间、工具、文档和验证证据；不凭目录名推断实际能力。 |
| 2. 识别缺口 | 按当前目标和适用责任识别阻塞、冲突、风险及可复用资产；必要时用责任模型辅助诊断。 |
| 3. 确定接入范围 | 选择当前最小必要规则及实践，记录与现有机制的差异、裁剪及采用版本。 |
| 4. 渐进接入 | 保留有效既有成果与历史，不批量覆盖；按任务建设或修正必要资产。 |
| 5. 验证与续接 | 用真实工程任务验证接入结果，记录未验证项和下一步；不以文件复制完成替代机制有效。 |

将目标与现行值并列。实际范围、版本和依赖条件均未变且原验证仍适用时，不重复写入或验收。只在同版独立审验和既有接受条件满足后更新该项，再从 AGENTS 与 PROJECT 复读。失败、未验、临时试用均不得替换原有效基线。

不要求已有项目改成与 SPE Framework 相同的目录。规范升级和历史迁移需要单独判断影响，不能从新框架的采用自动推导变更授权。

存量 PROJECT 可从已有的范围、非目标和交付证据中识别[责任域与能力域](standards/documentation/README.md#5-project-的填写与维护)。首次相关任务先按 [Intake](standards/requirements/README.md#2-判断哪些范围可进入任务) 核定归属，只对影响判断的缺口提出差异，按原确认和授权范围补入同一份正本。无需重新初始化。

采用个人单主线时，先核对项目归属、当前责任人、有效保护和在途工作。只有明确升级并记录生效版本后，新任务才采用新的委托方式。在途任务沿用已确认规则，保留历史记录、团队要求与已有更强保护。

已有项目接入 [GitHub Release](standards/collaboration/README.md#5-github-release) 时，先对照最近一次发布的版本字段、Tag 实际提交、Release 和接受记录，查明现有入口会写哪些对象。把缺失或不一致处列为差异，确认采用范围和生效版本。按授权在原 PROJECT 或其指向的正本登记一次，保留旧历史和既有命名。更新固定规范引用后，从目标 AGENTS 经 PROJECT 试读，用已发布版本只读复查，不触发重发。若自动流程需改动，交由该项目另行实施。

## 3. 任务交付（Task Delivery）

任务流程按风险和复杂度裁剪。简单且明确的单任务可以直接在任务跟踪项中保存原意和计划。复杂需求的记录位置及适用文档见[文档管理标准](standards/documentation/README.md#1-选定正本)。

接到请求时，先用[需求管理标准](standards/requirements/README.md)判断本次是保存原意、补足事实或决定，还是交给任务实施。需要操作步骤时按 [Intake Skill](supporting-library/skills/intake-requirement/SKILL.md)执行，可将 [Intake 提纲](supporting-library/templates/INTAKE.md)填入已有任务。

个人项目新增、变更或停用受保护资源时，在 Intake 标出变化，执行前复核相关授权并更新原说明。见[新增和停用报表库查询](supporting-library/examples/secrets-management/README.md)。

个人单主线项目可在普通低风险工作立项时一次明确委托合并和关单，分别记录范围和停止条件。执行前核实同版独立审查、独立验收、有效保护、必需检查与讨论解决情况。缺委托或范围改变时暂停相关动作。已公开仓库的[首次公开推送](standards/version-control/README.md#3-同步与共享写入)按既有明确委托核对去标识独审及准确候选，写入前复核实际身份和权限。私有仓库按明确工作授权执行，平台要求的确认仍须完成。

任务采用 Git 时，从 [Git 工作区 Skill](supporting-library/skills/manage-git-workspace/SKILL.md)选择与本次授权相符的分支、提交、同步或清理步骤。把实际分支、提交及保留位置记回任务。

采用 GitHub 的项目，先从[协作标准](standards/collaboration/README.md)核对已有任务与期望关闭的范围。准备提交时可套用 [Issue 模板](supporting-library/templates/github/ISSUE_TEMPLATE/task.md)和 [PR 模板](supporting-library/templates/github/PULL_REQUEST_TEMPLATE.md)。进入审查时，用[审查 Skill](supporting-library/skills/review-github-change/SKILL.md)读取该 PR 的实际 base、head、审查及检查结果；需要离线核对时，按[输入样例](supporting-library/examples/github-review/README.md)填入项目策略和观测。写入平台前重新核对目标、状态和本次授权。

项目明确选择发版时，从已接受的准确提交进入 [GitHub Release](standards/collaboration/README.md#5-github-release)。下表的普通任务流程不自动触发发布。

| 环节 | 核心动作 | 最小交付依据 |
|---|---|---|
| Intent / Intake | 保存真实需求原意，核对责任归属、能力覆盖与变化、风险、成功判断、必要决策及授权。 | 足以进入实施的需求范围，或者具体阻塞与恢复条件。 |
| Issue / Branch | 建立或复用任务追踪入口；按采用的版本策略隔离开发变更。 | 任务标识、目标基线及实际工作空间。 |
| Repo Scan / Plan | 调查现有事实和影响；判断需要创建、更新或不涉及的文档；按需形成实施计划。 | 依赖、步骤、风险及验证方式明确。 |
| SPEC / Implementation | 按需确定系统行为和技术契约，依据有效需求及设计实施；实质偏差反馈上游。 | 实际变更、适用规范与相关测试。 |
| Verification / Review | 检查任务范围漂移，执行适用检查和测试；分开记录实际验证与 Agent 自审。 | 绑定目标版本、环境和范围的证据，明确未测项。 |
| PR / Acceptance / Closeout | 按实际授权提交、推送、创建或复用 PR，检查合并条件；提交成果供接受，按授权合并及清理、同步、更新状态。 | 关联成果、接受记录、必要交付证据及续接点。 |

上表是组织顺序而非强制文档链：SPEC 可在计划前、过程中或后续按需细化，但实施所需行为契约应先明确；验证贯穿实施。没有远端协作需求时，使用等效的本地变更及验收机制。合并前技术验收、制品发布、部署及业务接受分别判断，不互相替代。

PROJECT 维护项目方向、当前阶段选择和整体约束；INTENT 维护独立需求原意和接受依据；任务跟踪项记录执行范围与进度；PLAN 记录本次实施方法；SPEC 记录行为及设计契约。详细规则由对应标准维护。

## 4. 通用执行协议（Execution Protocol）

已明确的任务按 [Agent 工程执行标准](standards/execution/README.md)确定调查范围、执行责任与恢复条件。需要逐步操作时直接读取[任务执行 Skill](supporting-library/skills/execute-task/SKILL.md)。整理进展时，可按[任务总结与交接](standards/execution/session-maintenance.md)说明成果、决定和验证证据。换人接手或结果不明时，可用[交接提纲](supporting-library/templates/TASK_HANDOFF.md)记下实际目标、已发生的操作和首个未完成步骤。

判断是否可以交付时，按[工程质量保障标准](standards/quality/README.md)逐项比对成功条件、实际变更和可复查证据。用[交付验证 Skill](supporting-library/skills/verify-delivery/SKILL.md)处置范围偏移、失败或证据缺口。可将[证据提纲](supporting-library/templates/DELIVERY_EVIDENCE.md)嵌入原任务，保留独立审查和复核结果。

1. 读取任务相关正本与真实状态；固定必要的目标、版本和工作目录。
2. 核对适用规则、依赖、权限与风险。已有有效实现和同范围授权直接复用。
3. 技术方案、操作、测试、证据收集由 Executor 完成；真实业务原意、实质取舍、额外授权和最终接受由有职责的人决定。工具权限不等于操作授权。
4. 缺少必要前置时停止受影响动作，继续无依赖的工作。不要猜测身份、数据、授权或通过结论。对超时或结果未知的写入先核对真实状态再决定是否重试。
5. 按任务范围验证成果；区分静态检查、合成验证、真实运行及最终接受。失败在授权范围内修复与复测，不能用不同目标的旧证据替代。
6. 记录实际成果、证据、未完成事项、阻塞、下一步及恢复点；按实质变化更新权威文档。

状态分开表达：适用性（适用/不适用）、执行状态（待执行/执行中/受阻/已执行）、验证状态（未验证/通过/不通过/失效），以及真实接受决定。需要时记录能力是否就绪；不额外要求独立能力台账。未执行、未验证、延期、未知不能记为通过。

## 5. 实例化及记录

Agent 或工程师直接读取框架，选择适用规则和资产，记录来源版本、采用范围、裁剪决定及实际位置，再在目标项目中验证。按需复制模板、规则或可执行资产，不要求建立 `integrations/`、通用 CLI 或自动同步服务。

采用任务总结与交接规则的团队，可在项目根 `AGENTS.md` 加入下面这一行。示例沿用框架目录布局。实例化时按项目实际位置调整链接，从该入口打开规则，再核对规则指向的交接提纲和执行标准。

```markdown
总结任务进展或准备交接时，读取[任务总结与交接](standards/execution/session-maintenance.md)。
```

项目需保留目标和范围、适用责任及计划、真实实现位置、执行与验证证据、状态及例外。可以采用阶段清单与责任视图查看同一组事实，不要求维护两套正本。详细项目技术配置以实际配置文件为准。
