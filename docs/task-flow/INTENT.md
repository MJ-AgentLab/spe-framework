# 引入 SPE 任务流程与文档治理 · 需求原意

**设计依据**　本文将 Owner 于 2026-12-01 确认的第二阶段设计整理为需求原意。所属项目见[项目定义](../PROJECT.md#2-当前建设范围与需求)。[Issue #3](https://github.com/MJ-AgentLab/spe-framework/issues/3)记录公开范围、成功条件及本文的送审版本。送审版本的 [Owner 接受和合并授权](https://github.com/MJ-AgentLab/spe-framework/pull/4#issuecomment-7304198930)与最终结果均已有记录。[收尾记录](https://github.com/MJ-AgentLab/spe-framework/issues/3#issuecomment-7304226230)

## 原意与范围

SPE 维护者需要从一个实际任务接续工作，知道哪些交付已完成，哪些证据仍适用，什么时候可以合并，以及怎样安全收尾。轻量任务在 Issue 中保存原意和计划。跨任务或需独立接受的需求按主题保存 INTENT 与必要的 Working PLAN，多阶段可分别规划。通用 SPEC 入口链接各项契约的唯一正本，相关主题引用适用契约。长期有效的结论写回对应正本，实施历史可在 Issue、PR 和 Git 追溯。

本需求覆盖 SPE 仓库的维护入口与受影响的文档规则和模板。首发状态更新的交付记录见 [Issue #1](https://github.com/MJ-AgentLab/spe-framework/issues/1)。具名外部项目采用与线上规则启用各自保留原有的验证和授权入口。

## 成功条件

- 仓库任务 Skill 串联需求、Issue、计划、实施、审查、合并、Issue 关闭及清理，重入从首个未完成步骤继续。一个 Issue 同时至多有一个指向 `main` 的主 PR。
- 专用 PR 审查入口核对准确版本，交付验证入口核对实际成品与成功条件，复用现有通用 Skill 和检查器。Owner 对准确成品决定接受，并另确认合并动作。
- 轻量与复杂任务按上面的文档选择落地。Working PLAN 依据覆盖条件标记草稿、执行中或已完成。
- 验证重入复用已有 PR、部分交付保留 Issue、旧版检查无法支持新候选合并、含未保存文件的工作树得到保留。

## 实施关联

[本次实施计划](PLAN.md)记录接续和验证路径。[文档管理标准](../../standards/documentation/README.md)维护通用文档规则，[项目协作约定](../PROJECT.md#6-本项目的协作约定)维护 SPE 自身的合并条件，[spe-task-flow](../../.agents/skills/spe-task-flow/SKILL.md)串联实际操作入口。
