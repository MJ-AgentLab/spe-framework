# 引入 SPE 任务流程与文档治理 · 实施计划

**用途与状态**　Working，候选形成时为执行中。计划覆盖实施、四项验证、候选审查与接受、合并回读和收尾。实施记录见 [Issue #3](https://github.com/MJ-AgentLab/spe-framework/issues/3) 及其主 PR，完成结果见[收尾记录](https://github.com/MJ-AgentLab/spe-framework/issues/3#issuecomment-7304226230)。[需求原意](INTENT.md)

| 步骤 | 工作与验证 |
|---|---|
| 1. 准备 | 从首发状态任务合并后的已核实 `main` 建立任务分支。确认 Issue、范围和现有工作。 |
| 2. 实施 | 增设 [spe-task-flow](../../.agents/skills/spe-task-flow/SKILL.md)，核对两个专用 Skill 的职责。更新[文档标准](../../standards/documentation/README.md)及受影响的入口和模板。 |
| 3. 复验 | 检查跟踪 Markdown 引用、现有三组回归及差异。通过真实主 PR 演练恢复。由现有 PR 检查器验证部分交付与旧检查；在隔离的真实 Git 工作树中验证未保存文件的保留。将各项输入、结果、未测项和被测版本写入任务。 |
| 4. 交付与收尾 | 取得准确候选的 PR CI 和独立试用，交给 Owner。完成接受与获准合并后，回读 `main`、Issue 和工作区保留位置。 |

上述覆盖条件均有结果可查时，在 Issue 的进度记录中标明本计划已完成。长期规则由项目约定和通用标准维护。
