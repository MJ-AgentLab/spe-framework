# 首发前历史依据摘记

这份摘记供读者核对[首发前决策记录](../prelaunch-decisions.md)中的归属和理由。以下用 SPE 自己的表述整理早期委托的范围、试验输入及观察。旧提交号用于标识来源。每节同时给出能公开打开的版本，以便对照当时实际交付的规则、模板或文件树。早期委托的转述和试验摘要可以在此阅读，公开 Git 中可独立复查的部分逐节列明。

## 需求追溯

**2026-11-27，旧基线 `9502b0a`。** 批次 2 的需求原意分别记载了三件事，复核时也与当时的任务委托核对过。

| 归属 | 当时记录的内容 |
|---|---|
| Owner 的委托 | 接续需求管理批次，把原意、Intake 和任务追溯连起来，交付实际产物与验证结果。 |
| 执行者的解释 | 把要求拆成四种可观察结果：有据可查的原意、可交接的 Intake、能追到任务的条件、可以核对的交付。 |
| 接受状态 | 委托足以开展这批工作。记录将对上述解释的单独核对和对成品的最终接受都留待确认。 |

当时的隔离演练把一项计数条件的证据由结果报告改指使用说明。两份文件都存在，结构检查仍得到 24 份文档、72 条有效链接、0 个错误；读说明找不到计数观察，恢复原指向后才读到结果。这个反例解释了为什么 Intake 要写明每项条件可观察的结果。公开版本可对照首发已经采用的规则和填写位置；数字是历史演练的记录，原演练包未随首发收入。[首发需求标准](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/standards/requirements/README.md) · [首发 Intake 提纲](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/supporting-library/templates/INTAKE.md)

## PROJECT 治理

**2026-11-28，旧修订 `fe339af`。** Owner 委托按五项调整完善治理，并补齐 SPE 本地 Git 仓库。修订记录分别说明了五项调整的落点：统一规则及填写入口、关联阶段范围与纳入的需求、让首版信息足以规划、使前版可恢复、校正 SPE 自身的阶段描述。[首发填写规则](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/standards/documentation/README.md#5-project-的填写与维护) · [首发模板](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/supporting-library/templates/PROJECT.md)

隔离试填使用虚构的离线借阅清点任务。首版有三条合成状态、预期未还册数 2、环境限制及待核实的解释器，读者可以规划输入和验收。独立首读发现只知道报告交给谁，还不知道谁最终接受产品。第二版在同一份 PROJECT 补入模拟环境、接受方的核实责任和最迟核实时点。试填记录的是预期计数和读者判断；产品运行、真人采用、具名外部项目端到端交付仍需各自的证据。[首发启动手册](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/EXECUTION_HANDBOOK.md#1-新项目启动project-bootstrap) · [首发里程碑](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/docs/PROJECT.md#5-里程碑与验收)

## 分支与首发范围

| 历史来源 | 可公开复述的依据 | 公开侧如何查证 |
|---|---|---|
| 旧主线 `f3c808f` | Owner 要求统一 SPE 的本地主分支命名。改名前后分支都指向 `fe339af`，随后单独提交文档更新。任务约束限定在 SPE 本地，通用 Git 标准仍由采用方选择基线。 | [首发协作约定](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/docs/PROJECT.md#6-本项目的协作约定)采用 `main`，[首发 Git 标准](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/standards/version-control/README.md)要求先查明目标项目实际选用的基线。 |
| 旧治理分支 `91ad625` | 筹备记录把 Owner 已指定的仓库、公开可见性和仍待确认的文件范围分开记录。工程提案建议采用独立公开根，避免通过父提交携带本地材料。 | [首发根提交](https://github.com/MJ-AgentLab/spe-framework/commit/d798076deff96d8aa5f71942d3c8b06939595189)可查父提交与实际纳入的文件；[首发 PROJECT](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/docs/PROJECT.md)可查当时的公开边界及候选状态。 |

按路径和 Git blob 比对，治理分支当时的 57 个文件中，37 个以原内容进入首发，5 个在同路径整理，15 个只留在当时的本地树中。五个整理后的入口是 README、AGENTS、CHANGELOG、项目定义和索引。读者可在公开首根独立核对 42 个文件及其内容，也可以在公开克隆中运行以下命令。37 / 5 / 15 的划分来自两侧比对，只凭公开根能复核的是公开的一侧。[首发树](https://github.com/MJ-AgentLab/spe-framework/tree/d798076deff96d8aa5f71942d3c8b06939595189)

```sh
git rev-list --parents -n 1 d798076deff96d8aa5f71942d3c8b06939595189
git ls-tree -r --name-only d798076deff96d8aa5f71942d3c8b06939595189
```
