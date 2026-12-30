# BLD · 实施计划 V0.3

[主任务 #61](https://github.com/MJ-AgentLab/spe-framework/issues/61) · [总控方案](DESIGN.md) · [验收清单](ACCEPTANCE.md)

对应 2026-12-30 审定的 PLAN.md。Work ID 为 BLD，任务分支为 `feature/61-build-governance`。阶段一基线为 [#60 合入提交](https://github.com/MJ-AgentLab/spe-framework/commit/f951376c4483fae0df54672840b02d9915e48204)。此前 [#57](https://github.com/MJ-AgentLab/spe-framework/pull/57) 已接入项目双视角与需求判断，[#58](https://github.com/MJ-AgentLab/spe-framework/pull/58) 已接入制品留存。

| 阶段 | 范围与分工 | 放行依据 |
|---|---|---|
| 0 准备 | 核对三稿和主责、实施、独审、独验分工 | V0.3 已审定 |
| 1 基线与范围 | 主责核对主线、真实入口、采用条件与授权，登记主任务，隔离工作树。独审范围与公开内容，独验依据和缺口 | AC01–02 的现状核定，后续实施另批 |
| 2 标准与入口 | 获准后由实施岗对照现有模板、初始化与任务执行入口做最小补充。分别核对正式构建前的版本来源、完整提交、目标制品和构建后的实物交接 | AC03–04，独审受影响差异 |
| 3 真实验收 | 同一候选独审独验。本仓库插件自用和一个真实采用项目的镜像，核对缺少版本来源与修正后的记录。优先复用，确有必要且另获准时才做最少实际构建 | AC05–07，缺真实实例或授权时保留缺口 |
| 4 交付 | 去标识独审、唯一主 PR、实际 CI、主线核收与最终接受 | AC08，按授权收尾 |

## 阶段二范围与待决

[PROJECT 模板](../../supporting-library/templates/PROJECT.md)已有构建与交付提示。[初始化](../../supporting-library/skills/bootstrap-project/SKILL.md)的制品选择用于留存，[执行任务](../../supporting-library/skills/execute-task/SKILL.md)已衔接批次和证据。Owner 已批准阶段二最小实施与同版独立审验。新增的 `buildTypes` 只表达构建选择。按[本仓库入口](../../docs/PROJECT.md#插件构建)核对正式构建前的版本来源和目标，沿用原有暂存与取件限制。用初始化正反例、同版隔离回归和只读版本核对检验改动。

阶段三须另核采用项目适用版本、实际请求与验证授权。当前无正式构建、公开推送、合并、关单或发布委托。
