# PAG｜Project Adoption Governance（项目能力采用治理）实施计划 V0.3

[主任务 #68](https://github.com/MJ-AgentLab/spe-framework/issues/68) · [总控方案](DESIGN.md) · [验收清单](ACCEPTANCE.md)。2026-12-30，Owner 已审定 V0.3，阶段一仅核定 AC01。Owner 已明确双入口只做离线候选验证，正式留存兼容另核。

## 1. 准入、会话与执行时机

独立分支为 `feature/68-pag-project-adoption-governance`。起点为 [#67 合入主线](https://github.com/MJ-AgentLab/spe-framework/commit/c873be078c7af18a9562bef7082e8c9d4253b43d) 的 `c873be078c7af18a9562bef7082e8c9d4253b43d`，[主线检查](https://github.com/MJ-AgentLab/spe-framework/actions/runs/52703286889)成功。Main 核收，实施岗核对影响，独立审查与独立验收分别签回同一版本。依[项目协作约定](../../docs/PROJECT.md#6-本项目的协作约定)，本阶段不实施能力、不变更保护、不推送或创建 PR，未委托合并或关单。基线或风险变化时暂停受影响部分。

| 主线依据 | 本次复核结果 |
|---|---|
| [PBG #56](https://github.com/MJ-AgentLab/spe-framework/issues/56) 与 [需求核定](../../standards/requirements/README.md) | 归 Agent 工程执行，文档管理承接清单。沿用现有七域和任务决策。 |
| [EAF 收尾](https://github.com/MJ-AgentLab/spe-framework/issues/59#issuecomment-8209060036) 与 [工作批次](../../docs/ENGINEERING_ASSETS.md#工作批次) | 有产物时复用同批封存与独立读回，无产物只留任务记录。 |
| [BLD 核收](https://github.com/MJ-AgentLab/spe-framework/issues/61#issuecomment-8210463582) 与 [构建交接](../../standards/execution/README.md#构建与制品交接) | 按获准候选隔离验证，源码与插件分别定版。 |
| [PDS 收尾](https://github.com/MJ-AgentLab/spe-framework/issues/63#issuecomment-8212131239) 和 [AGD 收尾](https://github.com/MJ-AgentLab/spe-framework/issues/66#issuecomment-8214071379) | PROJECT 的 AGD 在建描述对应合入前时点，实际已关闭。保留三层分工，按[第五类导航](../../standards/documentation/README.md#agent-指令文档)直达采用正本。 |
| [SPD #53](https://github.com/MJ-AgentLab/spe-framework/issues/53) 与 [ARG #52](https://github.com/MJ-AgentLab/spe-framework/issues/52) | [v0.3.1](https://github.com/MJ-AgentLab/spe-framework/releases/tag/v0.3.1) 解引用为 `29368cfc799f956d9dfd79a88daa8968e0e3057d`。现行构建器、验证器与正式制品核验分别限制入口。 |

## 2. 执行阶段

| 阶段 | 实施内容 | 验收/放行 |
|---|---|---|
| 1 · 立项核定 | 复核最新 PBG/ARG/EAF/BLD/PDS/AGD 成果，能力域与现有入口。核实际消费者示例、固定源、明确现有兼容边界、三稿V0.3审定 | AC01。只做安全阶段准入，重复/失真或必要决策未定 HOLD |
| 2 · 通用采用能力 | 定义三场景判定、统一Project Adoption两存量路径，能力清单语义、源/状态/证据、计划与有效基线。原位维护相关标准与模板、实际入口。统一存量源端 Skill `project-adoption`、复用现有手册判定及既有执行 Skill。核定两显式入口、现有构建/校验脚本及插件配件的准确最小范围 | AC02–AC04，精确候选、独审独验合格。对源端候选补齐两入口构建/离线验核。仅在新候选调整 SPD 单入口限制及配套验收引用，保留 v0.3.1 和历史证据，不对外发行 |
| 3 · Dogfooding 与差异化验证 | SPE自身实际采用、生效 AGENTS 第五类入口真实读回，正式清单由其正本维护。前置能力用已接受固定来源，本工作自用通过准确候选、PR与合入后证据核验，禁止自引用尚未生成的提交SHA。以轻量隔离样本验证bootstrap、brownfield、incremental、混合版本、失败/未验/无差异/临时例外。测试现有项目手写约定及本地证据保全。不改真实下游项目 | AC05–AC08，相关回归和同版R/V PASS。不以模拟声称真实下游采用通过 |
| 4 · 工程交付 | 汇总实际候选、回归、限制、采用清单格式与统一Adoption交接说明。按现行授权精确推/PR/CI/合并/主线核收、安全收尾 | AC09。正式源版本/固定提交及交接依据已确定。不发布插件或 Marketplace、不自动执行消费者适配 |
| 后继 · 统一个人项目 Adoption（独立工作） | 使用已定型通用能力在 Owner 选定的现有个人项目实际采用。依据既有清单/固定引用判定首次或增量，核每项差异、必要适配、同版验证、实用性签收 | AC10 延后真实验证，由后继工作承担，非PAG技术收尾前置。未验不宣称真实下游成功。保留已定排除项，仅覆盖另行获准的项目，不再做重复Pilot |

## 3. 具体控制点

- 新项目初始化仍由既有 bootstrap-project 承担。已确认 PROJECT 草稿及工程选择不得被重写。三种情景共享清单格式和接受状态，不生成额外能力清单正本。
- 既有项目先读现有 README/AGENTS/PROJECT/CONSTITUTION、实际工具、分支、CI、固定版本与工作证据。识别有效的本地机制及未知，不机械生成全套配置。首次采用仅补必要缺口。有可靠旧基线增量采用仅核目标变化。
- 升级分项核对目标正式版本、实际固定提交、规则/工具依赖、兼容与恢复点，保留现有权限及更强保护。如本地项目采用多个源 SHA，按能力记录。等效项不标成 SPE 实际采用。
- 清单采用计划与当前有效状态分列。新状态仅在同版本真实验证和已有工程接受后写回。失败、缺证、不适用、临时例外按真实情况记录。不额外设置项目准入审批。只读差异及普通明确授权内适配可继续，其他独立授权照旧。
- 文档规范/模板、bootstrap 已有实际入口、Existing Project Adoption、maintain-docs、Intake、execute-task 只改真实不一致处。AGENTS 按 AGD 三职责五类导航保当前有效入口和局部限制，清单仅链接其正本。临时指引退出需确认无在途依赖、原证据可读回，历史归工作/EAC。保留 PROJECT 核心版本/阶段字段（现有 SAD/RLG 合约）。不新增自动扫描或全仓强制门禁。
- 复用 EAF 工作批次与证据读回。正式制品与恢复仍由ARG/BLD/RLG既有规范处理。必要 CI/测试仅相关范围。用隔离离线候选包验证两显式入口和唯一名称集合及现有 bootstrap 回归，非正式构建留存/市场端到端，不额外推理或部署。
- 统一采用后继工作应先审范围、各项目实际状态/依赖与对应版本，避免同一项目跨 Work 平行覆盖。过期单批试用只保留历史证据，不重开原任务。

### 两个入口的最小影响与限制

1. [既有项目流程](../../EXECUTION_HANDBOOK.md#2-已有项目接入existing-project-adoption)已有盘点、缺口、范围、渐进接入与验证五步。[初始化脚本](../../supporting-library/skills/bootstrap-project/scripts/draft.mjs)的 `adopt` 只预览制品登记。保留该语义，新增一个存量 Skill 按证据分流。优先复用等效清单，避免另设强制台账。
2. [构建器](../../supporting-library/automation/build-spe-plugin.mjs)按同版 Git 输入映射两个显式入口。[验证器](../../supporting-library/automation/verify-spe-plugin.mjs)核对准确名称集合、各入口正文和必读流程、封闭文件清单与摘要。按需同步插件配件、[构建手册](../../docs/plugin-build.md)、[包检查](../../tests/spc-package.test.mjs)及[交接检查](../../tests/spc-handoff.test.mjs)。检验少项、多项、错名、截断和错误引用。候选指向同提交的 PAG 验收清单，不沿用仅覆盖单入口的 SPD 结论。
3. [工程资产规则](../../standards/documentation/engineering-assets.md#工程制品)及 [EAC 的 inspectPlugin](../../supporting-library/automation/eac.mjs) 要求 `spc-v1` 只公开 `bootstrap-project`。双入口离线候选即使通过插件验证，仍无法按现行规则完成正式制品预检、封存和读回。保留[额外入口与格式降级拒绝测试](../../tests/eac-releases.test.mjs)，不改报便携格式。未来正式留存前另核可信来源、适用验收合同、历史单入口与新双入口的精确区分和独立回归。在此之前不得据此留存或发布双入口制品。

## 4. 收尾约束

PAG 合并、CI、最终接受和清理按项目既有授权及独立R/V。真实采用验证状态保持「待统一 Adoption」并将明确清单和交接项交给后继工作，不能以隔离测试冒充实际消费者成功。PAG不自行启动后继项目。
