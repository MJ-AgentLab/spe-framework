# AGD · Agent 指令文档治理实施计划 V0.2

[主任务 #66](https://github.com/MJ-AgentLab/spe-framework/issues/66) · [总控方案](DESIGN.md) · [验收清单](ACCEPTANCE.md)

## 1. 立项与依据

2026-12-30，Owner 审定 V0.2，授权阶段一立项。Work ID 为 AGD，独立分支为 `feature/66-agd-agent-guidance-documentation`。以 [#65 合入主线](https://github.com/MJ-AgentLab/spe-framework/commit/edb75a3cce771ecb87b32ec9c0cf7f46fe223273) 的 `edb75a3cce771ecb87b32ec9c0cf7f46fe223273` 为起点。原预编参考点 `6e64371` 之后的下列结果已获接受，三项任务均已关闭。

| 工作与主线检查 | 接续差异 |
|---|---|
| [EAF #59 验收](https://github.com/MJ-AgentLab/spe-framework/issues/59#issuecomment-8209060036) · [#60 检查](https://github.com/MJ-AgentLab/spe-framework/actions/runs/52672748855) | 已有工作批次、证据归集和独立读回。保留迁移公告部署偏差的原接受记录。 |
| [BLD #61 验收](https://github.com/MJ-AgentLab/spe-framework/issues/61#issuecomment-8210463582) · [#62 检查](https://github.com/MJ-AgentLab/spe-framework/actions/runs/52681827038) | 已有插件构建选择、版本核定、复用与制品交接。保留缺少定版依据时停止构建的限制。 |
| [PDS #63 验收](https://github.com/MJ-AgentLab/spe-framework/issues/63#issuecomment-8212117972) · [#64 检查](https://github.com/MJ-AgentLab/spe-framework/actions/runs/52690316790) · [#65 检查](https://github.com/MJ-AgentLab/spe-framework/actions/runs/52692887413) | 已分离长期定义、当前建设与历史。保留首个二级标题前唯一源码版本、阶段字段和 RLG 版本来源。 |

## 2. 现行入口与差异

以下为阶段一静态盘点。实际采用、取件和行为验证留在后续阶段。

| 从[维护约定](../../AGENTS.md)出发 | 现状与后续核对点 |
|---|---|
| [工程宪法](../../docs/CONSTITUTION.md)与[项目定义](../../docs/PROJECT.md) | 首段直达。沿用文档管理能力域，按 PDS 区分三层内容。 |
| [项目索引](../../docs/INDEX.md)与[首页](../../README.md) | 首段直达索引，索引可达首页、维护及工具入口。复用既有分工。 |
| [工作记录规则](../../standards/documentation/README.md#工作记录放在哪里)与[任务流程](../../.agents/skills/spe-task-flow/SKILL.md) | 可定位计划和任务。主线当前建设尚无 AGD 条目，现由 #66 关联三稿。后续按实际建设与收尾状态复核项目定义、索引及变更记录。 |
| [项目 EAC 选择](../../docs/PROJECT.md#工程资产中心eac)、[工作批次](../../docs/ENGINEERING_ASSETS.md#工作批次)和[资产规则](../../standards/documentation/engineering-assets.md) | 已有本地环境、批准根别名、配额、工作输出和证据规则。按实际绑定区分制品、备份及相应读回权限。本阶段仅工作记录，无新运行产物。 |
| [适用规范](../../docs/CONSTITUTION.md#适用规范)、[工具索引](../../docs/INDEX.md)与[构建手册](../../docs/plugin-build.md) | 核对当前版本的规则、Skill 和检查器，保留 BLD 入口。尚无统一采用清单，不提前启动 PAG。 |

[文档管理标准](../../standards/documentation/README.md)已有正本分工和停用原则，待明确 AGENTS 临时指令的必要性、时效和退出条件。[项目启动](../../supporting-library/skills/bootstrap-project/SKILL.md)通过实例化步骤和示例补齐 AGENTS，[文档维护](../../supporting-library/skills/maintain-docs/SKILL.md)保留手写限制，[执行任务](../../supporting-library/skills/execute-task/SKILL.md)与本仓库任务流程已有长期规则写回和证据交接。仅在实际差异处引用同一规范。

[#40 切换登记](https://github.com/MJ-AgentLab/spe-framework/issues/40#issuecomment-8127207053)已生效。[治理回归](../../tests/sad-governance.test.mjs)仍检查 [SAD 计划](../SAD-spe-self-adoption/PLAN.md)链接、切换条件和在途约定。保留有依赖的指针，逐项判断时效。后续核对[项目接续](../../tests/dmg-bootstrap.test.mjs)、[文档生命周期](../../tests/dmg-doc-lifecycle.test.mjs)、[引用检查](../../supporting-library/automation/check-docs.mjs)及实际受影响的回归。

## 3. 阶段与分工

| 阶段 | 范围与证据 |
|---|---|
| 1 · 立项与基线 | AC01。主责兼实施建立唯一任务、隔离工作树和三稿关联。独立审查核范围、职责和依赖。独立验证复核版本、实际入口与前置证据。两岗分别签回同一版本。 |
| 2 · 通用规则 | AC02–04。原位完善三职责、五类导航与临时指令生命周期。核实最小差异及同版独立审验。 |
| 3 · SPE 自用 | AC05–07。真实采用，查验在途与过期行为、历史恢复、局部限制与相关回归。保留原工作边界。 |
| 4 · 工程交付 | AC08。核对准确候选、主线实际入口、检查、工作接受与安全收尾。交接已生效的规则与兼容限制。 |

阶段一、二已通过。2026-12-30，Owner 批准阶段三在本仓库隔离工作树实际采用并独立审验 AC05–07。AC08 正式交付另行核准。未授权推送、PR 或发布，未委托合并，未委托关单。后续沿用[项目协作约定](../../docs/PROJECT.md#6-本项目的协作约定)。首次公开推送前需完成去标识独审及 Owner 对准确候选与公开范围的确认。基线、范围、证据或风险变化时暂停受影响事项并复核。
