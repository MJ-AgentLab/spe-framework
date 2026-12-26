# 仓库治理模型与规范完善（RGC）· 需求原意

[所属项目](../PROJECT.md) · [主任务 #28](https://github.com/MJ-AgentLab/spe-framework/issues/28) · [总体方案](DESIGN.md) · [实施与验收计划](PLAN.md)

## 来源与原意

2026-12-24，Owner 要求将仓库治理模型比较（Repository Governance Comparison）独立立项，在 EEV 收口后推进。采用项目需要根据交付方式选择分支模型，并从项目定义一路核对到实际集成结果。

以发布稳定期间的紧急修复为例，开发线可能已领先发布候选。维护者需要知道从哪个版本修复、哪些活动发布受影响、如何确认各目标已包含修复，以及中断后从何处接续。仅看主线 PR 的合并状态会遗漏仍待回灌的目标。

## 范围与成功条件

阶段 1 已建立唯一任务、可核实的起点与独立工作树、三份主题文档及项目入口。下表列出整体交付条件。阶段 3 的验收范围见[实施计划](PLAN.md#4-分阶段实施)，后续增量另行取证。

| 场景 | 可观察结果 | [验收矩阵](PLAN.md#5-验收矩阵) |
|---|---|---|
| 项目选择 GitHub Flow 或完整 Git Flow | 单主线常规任务往返 main，双主线常规任务往返 develop。独立 release 取自 develop，hotfix 取自准确发布基线。拒绝非法或歧义路线。 | B01–B10 |
| 发布期间热修、冲突或中断 | 逐项追溯 main、develop 及受影响活动 release 的来源、候选和结果。保留完成项，从首个缺证目标恢复，必要目标未完成时禁止提前关单。 | F01–F12 |
| 同一功能任务含修复和测试 | Issue、PR 继续标识任务类型，提交按实际变更采用 Conventional Commits 1.0.0。按生效范围核对关联、例外与历史兼容。 | C01–C10 |
| 合并方式或平台规则不同 | 逐目标查实际 CI、保护与接受范围。核实合并结果、内容覆盖及原引用保留，缺证时暂停放行与清理。 | M01–M09 |
| 新项目选择模型或旧项目升级 | 保留三个基础选择轴，按差异确认分支模型，默认采用 Workflow。PROJECT、模板、示例、Skills、脚本与检查器一致。旧草稿和策略可接续，未升级项目保持原意。 | I01–I12 |
| GitHub 托管并选择完善治理 | 默认配套 GitHub Rulesets。按采用项目生成预期、比对现状，经正常授权配置后逐目标验证。必要条件缺失时明确初始化未完成。 | [R01–R06](PLAN.md#56-增量验收) |
| 两个项目协作验收 | 框架 RGC Main 统筹，阶段 6 由实例 A1 的 Main 组织本项目独立验证。实例 Main 脱敏回传，框架 Main 实际回读。 | [R07–R08](PLAN.md#56-增量验收) |

SPE 自身保留单主线和 merge commit。排除自动迁移、未经授权的平台变更、Git Hooks、基础设施和运行环境改造、自动版本发布及部署。完整边界见[总体方案](DESIGN.md#3-范围与非目标)。

## 接受基线

| 日期（北京时间） | 决定及可追溯依据 |
|---|---|
| 2026-12-24 16:58 | Owner 接受研究范围。以 [SPE 研究版本](https://github.com/MJ-AgentLab/spe-framework/tree/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83)为比较依据。 |
| 同日 17:25 | Owner 审定阶段 0 总体方案与计划。两份原件保持不变，按审定时间及文档类别在受限规划记录中定位。[原 D01–D08](DESIGN.md#12-owner-审定的设计决定)保留对照，D08 按下列决定扩充。 |
| 同日 21:05 | Owner 批准阶段一立项。以 [EEV 收口](https://github.com/MJ-AgentLab/spe-framework/issues/26#issuecomment-8032752891)后的 [SPE 主线](https://github.com/MJ-AgentLab/spe-framework/commit/f6d6dee20a2df936473934d91d602ae776cfa063)为工程起点。 |
| 同日 21:29 | Owner 同意后续复用原验证实例并更新计划。公开代称为「实例 A1」，范围与隔离要求见[验证顺序](PLAN.md#74-实例-a1-的验证顺序)。 |
| 同日 22:27、22:31 | Owner 将默认 Rulesets 配套纳入交付，批准[两级 Main 分工](PLAN.md#9-会话与职责)和方案修订，按阶段实施。 |
| 同日 22:36、22:47 | Owner 保留[既定合并策略](DESIGN.md#75-合并方式与保留证据)，确认继续推进。方案批准与实际平台写入授权分别核实。 |

本版整理已审定原意与增量决定，正式需求文本的版本确认、准确成品的接受和合并授权分别留证。阶段一立项决定不代表其余阶段已通过验收。

## 实施关联

[主任务 #28](https://github.com/MJ-AgentLab/spe-framework/issues/28)承接全部条件，维护当前进度、候选、证据与余项。首次获准推送并核实提交后补齐三份文档的固定链接。现行规则查[项目协作约定](../PROJECT.md#6-本项目的协作约定)、[Git 工程标准](../../standards/version-control/README.md)、[分支策略](../../standards/version-control/workspace-policy.md)及[协作标准](../../standards/collaboration/README.md)。
