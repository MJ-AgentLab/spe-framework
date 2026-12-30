# PDS · 项目定义与建设记录分层实施计划 V0.2

[主任务 #63](https://github.com/MJ-AgentLab/spe-framework/issues/63) · [总控方案](DESIGN.md) · [验收清单](ACCEPTANCE.md)

## 1. 立项与范围

2026-12-30，按已审定 V0.2 启动阶段一。Work ID 为 PDS，独立分支为 `feature/63-pds-project-definition-separation`。由主责兼实施，独立审查和独立验证分别签回。阶段一仅核对 AC01。后续阶段另行调度，未委托公开推送、合并、关单或发布。

[工程资产归集 #59](https://github.com/MJ-AgentLab/spe-framework/issues/59#issuecomment-8209060036) 已完成真实采用验证并收尾，其迁移公告部署偏差按原决定保留。[构建治理 #61](https://github.com/MJ-AgentLab/spe-framework/issues/61#issuecomment-8210463582) 已完成 AC01–08。以 [#62 合入提交](https://github.com/MJ-AgentLab/spe-framework/commit/cc1795ea1b375712bcafca825f9800a66cb2cbe6) 为起点，主线为 `cc1795ea1b375712bcafca825f9800a66cb2cbe6`，[主线检查](https://github.com/MJ-AgentLab/spe-framework/actions/runs/52681827038)通过。

### 现行入口与最小变更建议

| 入口 | 已有行为及后续核对点 |
|---|---|
| [维护约定](../../AGENTS.md)、[宪法](../../docs/CONSTITUTION.md)、[项目定义](../../docs/PROJECT.md)、[索引](../../docs/INDEX.md) | 现有导航可定位正本、资产批次和构建入口。沿用原责任与授权，不改导航结构。 |
| [文档管理第 5 节](../../standards/documentation/README.md#5-project-的填写与维护)与 [PROJECT 模板](../../supporting-library/templates/PROJECT.md) | 已区分双视角与本期需求。拟补足工作结束后的归位依据、长期能力变化的判据和可选历史引用。 |
| [草稿命令](../../supporting-library/skills/bootstrap-project/scripts/draft.mjs)与[生成正文](../../supporting-library/skills/bootstrap-project/scripts/project.js) | 实际正文独立生成。对照模板调整必要提示，保留原有同提交与手写内容保护。旧稿不满足续写条件时沿原文维护。 |
| [需求判断](../../standards/requirements/README.md#2-判断哪些范围可进入任务)与 [Intake](../../supporting-library/templates/INTAKE.md) | 已按责任、能力和真实差异判断范围。无实质缺口则沿用。 |
| [文档维护](../../supporting-library/skills/maintain-docs/SKILL.md)与[任务收尾](../../supporting-library/skills/execute-task/SKILL.md) | 已要求获接受后更新正本。核对是否需要简短引用工作归位规则，保留既有证据、制品与交付步骤。 |

## 2. 执行与放行

| 阶段 | 任务 | 完成条件 | 放行/停止条件 |
|---|---|---|---|
| 1 · 立项与基线 | 核定 EAF、BLD 完成，最新 PROJECT、规范、模板、入口、任务状态和唯一 Work ID；三稿转入 plans，创建 Issue/独立树 | AC01；变更范围、Dogfooding 载体与依据明确 | 阶段一结果交 Owner 审定；发现重复 Work/冲突或不明基线 HOLD |
| 2 · 通用能力 | 按 DESIGN §4 修订文档管理正本、PROJECT 模板，按真实差异同步 bootstrap 草稿生成、maintain-docs、Intake、收尾入口；独审独验 | AC02–AC04，候选完整 SHA、规范和入口同版、回归通过 | 独立签回通过才进入真实验证；禁止未经确认的额外行为 |
| 3 · Dogfooding | 以阶段2同候选指导 SPE 自身 docs/PROJECT.md 最小调整，逐项核定七领域与工作状态、原规范与历史链接 | AC05–AC06；真实差异、确切提交、实际任务证据和独立意见 | Owner 按现有阶段授权；任务状态未知时保留并列缺口，不改历史证据 |
| 4 · 工程交付 | 汇总准确源码候选、CI 范围、本项目证据及后续统一 Adoption 交接说明，按授权推送、PR、合并、关单；更新 PDS 完成状态与历史入口，收尾独立核查 | AC07–AC08；已有主线保护、正式版本和历史保持，Main 实际签收 | 首推/PR/合并按既定授权核对；不自行发版或 Marketplace 发布 |

阶段3 Dogfooding 验收后进入阶段4交付。统一 Adoption 为后续独立工作，不阻塞 PDS 本身收尾；本工作不调度下游项目。

## 3. 实施控制

- 工作层：稳定 Work ID 对应一个目录，有 Issue 后引用实际编号；工作真实进度以任务跟踪与 Main 回执为准，PROJECT 只保长期定义、当前纳入与简短历史，不复制进度数据。
- 文档层：先读已接受 PROJECT 和 PBG、EAF、BLD 相关变更；核定引用路径、旧模板兼容、已关闭及未完成状态。
- 入口层：用真实 bootstrap 草稿入口核对输出；旧草稿 --resume 若不适用则原文渐进维护，不强行重生成。收尾复用现有执行/维护流程，不新建门禁。
- 验证层：保留相应实际 check-docs 输出、受影响单测/回归与独立审验记录；按已生效 EAF 批次规则留存，不在项目顶层散落临时文件。验收结果不明时停止受影响步骤。
- 交付层：SPE 自身 Dogfooding 足够，后续统一 Adoption 承担跨项目实用性验证，无 Marketplace 客户端 E2E。正式插件构建、分发、发版不在本 Work。
- 遇到真实范围、长期责任/能力变化、难以回退或额外权限，提交 Owner 决策；按已确认范围继续其他独立事项。
