# SPC · SPE 初始化插件化适配需求

[项目定义](../../docs/PROJECT.md) · [主任务 #44](https://github.com/MJ-AgentLab/spe-framework/issues/44) · [总控方案](DESIGN.md) · [实施计划](PLAN.md)

## 来源与原意

2026-12-28，Owner 要求用户直接在已关联的目标项目中调用 SPE，描述项目或提供已有规划。用户无需在 SPE 源仓和目标项目之间切换，也无需逐个安装内部 Skill。沿用原有选择和问答机制，只追问缺项与冲突，保留已经确认的答案。形成或续写唯一 PROJECT，待用户审定项目定义和验收条件后再按实际授权初始化。

同日 15:08，Owner 明确以一个具名真实实例贯穿插件模式端到端验收，复用 PBO 等已有有效证据，仅对变化部分补验。15:18:26 审定 V0.2 与 AC01–07，批准 Fast 模式阶段一。当前范围为基线、需求和任务登记。阶段二须另行放行。

## 范围与成功条件

- SPE 继续维护八个源 Skill。独立包仅公开 `bootstrap-project`，按实际依赖携带内部资源。安装后无需另取 SPE 检出，保留源码模式的 Git 来源核验。
- 依[验收清单](DESIGN.md#5-人工审定验收清单v02差异化端到端)，AC01–04 在同一真实目标核实安装、来源、交互、人工审定、写入及能力实效。已有材料续接按变化补验。AC05 证明新增风险下拒绝误写，AC06 核固定来源与可重复制品，AC07 核同版独立审验、Owner 接受及交接。
- SPC 交付 SPE 源版本、独立制品、契约和证据。SPD 另行承担 Marketplace 注册、发行与消费者验证。排除通用旧项目改造、自动跨仓发布、新服务、额外公开 Skill 及重新开发既有能力。

## 接受基线与实施关联

Owner 审定的输入由下列原始文件和 SHA-256 标识。原稿保留，归档时更新审定状态、任务映射、工程基线及接口说明，对其他业务项目代称作去标识处理。需求、验收条件和范围沿用 V0.2。技术验证、公开与最终接受分开记录。

| 输入 | SHA-256 |
|---|---|
| `SPC-DESIGN-V0.2.md` | `ea249ace9295e6727ef86871657fc0e810689cdfefba88fce6ac786a37440b26` |
| `SPC-PLAN-V0.2.md` | `9be0bdd1f367eee5642424dd65591523354227c7ac83bb6ccea1a55a6fdaee2b` |

早期调研基线为 `884072408d859e0b9c35cafda4da7185904a5721`。正式立项依据远端 main，采用 [#43 合并提交](https://github.com/MJ-AgentLab/spe-framework/commit/39d57f2f809dd75e05363a278208bfea5feb7cdc) `39d57f2f809dd75e05363a278208bfea5feb7cdc`，共前进 5 个提交。新增的 [EAP #42](../EAP-local-eac-placement/INTENT.md) 已修改初始化指南、项目生成器、PROJECT 模板、EAC 规范和回归用例。保留两种布局的位置建议、优先复用合格根、建议与确认分离及首次封存前核验，不能因插件安装路径改变推导结果。

任务分支为 `feature/44-spe-plugin-compatibility`。按[治理切换记录](https://github.com/MJ-AgentLab/spe-framework/issues/40#issuecomment-8127207053)执行。未委托合并，未委托关单。首次公开推送、保护变更和发布均未授权。
