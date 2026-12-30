# PDS · 项目定义与建设记录分层方案 V0.2

[主任务 #63](https://github.com/MJ-AgentLab/spe-framework/issues/63) · [实施计划](PLAN.md) · [验收清单](ACCEPTANCE.md)

2026-12-30 审定。Project Definition Separation（PDS）完善文档管理能力，涉及需求接收和任务收尾。PDS 为工作标识，沿用现有责任域和能力域。本文记录方案，现行规则仍以[文档管理标准](../../standards/documentation/README.md#5-project-的填写与维护)为准。

## 1. 基线与差距

[立项基线](https://github.com/MJ-AgentLab/spe-framework/blob/cc1795ea1b375712bcafca825f9800a66cb2cbe6/docs/PROJECT.md)已包含项目双视角、制品留存、证据归集和构建治理。工程师需要从同一份 PROJECT 判断哪些能力已经可用、哪些工作仍在推进、哪些结论需要回查原任务。

- 项目属性表的源码版本为 `0.3.1`，阶段仍写着推进构建治理。保留首个二级标题前唯一的源码版本和阶段字段，沿用[版本来源](../../docs/PROJECT.md#github-release)和[现有回归约束](../../tests/sad-governance.test.mjs)。工作结束不表示已经发布新版本。
- 第 1 节保留治理责任与采用边界，以及工程资产、文档管理、需求管理、Git 工程管理、GitHub 协作、Agent 工程执行和工程质量保障七个能力域。表后混有 RLG、PSA 的工作沿革。后续分层要保留构建能力的适用条件、验证限制和规范链接。
- 第 2 节仍将 [PBG #56](https://github.com/MJ-AgentLab/spe-framework/issues/56#issuecomment-8191820876)、[ARG #52](https://github.com/MJ-AgentLab/spe-framework/issues/52)、[EAF #59](https://github.com/MJ-AgentLab/spe-framework/issues/59#issuecomment-8209060036) 和 [BLD #61](https://github.com/MJ-AgentLab/spe-framework/issues/61#issuecomment-8210463582) 列在当前建设中。这些任务均已关闭。自用阶段须逐项对照合入和接受记录，保持原验收范围、已接受偏差及历史入口。

## 2. 目标与职责

治理者：SPE 维护通用 PROJECT 结构、文档正本与入口的一致性，明确各事实归属和更新触点。Owner 负责长期边界和阶段范围的决定；采用项目负责真实项目内容、变更及操作授权。

消费者：工程师和 Coding Agent 能快速区分项目长期提供/承担什么、本期建设什么、已完成什么；已有项目可最小渐进适配，启动、实施、收尾不重复询问、不重复登记。

核心目标：先优化 SPE 提供的通用能力，再用其自身 Dogfooding 验证；下游真实采用统一留待 SPE 能力全部定型后的个人项目集中 Adoption。保留既有七领域及 PBG 双视角，不为每个 Work 建一个领域。

## 3. 通用内容模型

| 层次 | 说明 | 更新条件 | 正本或引用 |
|---|---|---|---|
| 长期项目定义 | 项目目标、责任域、能力域；消费者可依赖的结果、适用条件、限制、已验证或计划状态 | 责任/能力或其可依赖状态发生实质变化，获 Owner 接受后 | PROJECT 长期定义；规范/Skill/验证依据链接 |
| 当前建设 | 已纳入且尚未正式结束的建设事项、Work ID、预期结果、关联领域和需求/计划入口；区分规划和执行 | 纳入、范围调整或实际收尾 | PROJECT 当前建设简述；INTENT/Issue/PLAN 为工作事实正本 |
| 建设历史 | 已完成、取消、被取代等经核实的事项及结论/去向，保留接受依据和链接 | 实际完成或正式终止并核对结果 | PROJECT 可设简短历史索引；详细历史留原任务、PR、版本记录，不复制证据 |

三个层次是语义边界而非强制新文件；历史无内容可省略。长期领域可以链接规范与验证依据，但不以 Work ID 命名领域，不在领域描述中堆叠工作里程碑。建设历史不等于归档会话，保留旧记录及有效链接；不迁移/重写历史证据。对未核实的状态不猜测。新项目可为空的建设历史，不制造空表；既有项目不同标题仍可只读判别后原位最小修订。

## 4. 最小实现

1. 以 standards/documentation/README.md 第5节为规则正本，补充三层的语义边界、状态迁移与正本归属。
2. 同步 supporting-library/templates/PROJECT.md 的字段和指引。不新增强制字段、审批、独立清单或额外正本。已有 CONSTITUTION 不改变职责和授权。
3. 检查 bootstrap-project 入口及其 scripts/project.js（实际生成路径）、maintain-docs 的写回、standards/requirements/README.md 与 supporting-library/templates/INTAKE.md，以及实际 execute-task 收尾指引。只改与第1–2项不一致的入口或生成行为，按现有机制引用规范；Intake 判断 Work 所属责任/能力，不机械更新 PROJECT；收尾以接受记录确认状态，更新当前/历史与能力实际变化。若现有行为已匹配则不改。
4. 通用规范及入口候选通过后，使用该候选 Dogfooding SPE 自身 docs/PROJECT.md：长期段落保留现有七领域及规范链接；将 RLG/PSA 工作沿革放到建设历史/本仓库建设说明；逐条依据实际接受记录核对 ARG、PBG、EAF、BLD 等状态，缺证时保留原状并注明缺口，不改业务、旧回执、现存验收及授权。PDS 本身在当前建设，关闭后按规则迁移。
5. 统一 Adoption 交接：本 Work 不对其他项目单独试点或实施。通用能力通过自身验证后，保留准确版本、适用范围、与现行入口的差异及使用依据，供另行审定范围内的个人项目集中采用；项目环境和实际采用由各项目按其真实情况验收。后续 Adoption 单独审定，不是 PDS 的收尾前置。

能力采用版本、范围及验证记录沿用已有规范，另议的通用 Capability Adoption Manifest 不纳入 PDS 本次实现；本次仅保留候选来源、自用验证证据与后续采用交接指引，避免扩大范围。

## 5. 验收及边界

- 以同提交的通用规则、模板和实际入口为验证对象，覆盖新项目草稿、存量原位接续、已关闭/未关闭/待验证能力、有歧义时保留及提示。
- Dogfooding 为 PDS 的唯一真实项目验收载体；下游 Pilot Adoption 不在本 Work。后续统一 Adoption 承担实际可迁移性验证。不要求市场分发和客户端安装验证、不发版、不重复产品运行测试。已有检查器及相关回归按实际改动运行。
- 最小必要：不新增 Skill、审批或重复正本，不自动扫描历史仓库，不强制同步 Work ID 状态或批量迁移，不修改外部调度规则。
- 风险：同一 PROJECT/规范文件可能与 EAF/BLD 冲突。两项已合入，后续阶段重新核对主线及同文件差异；若证据不足保留原态，范围有实质变更提交 Owner 决策。

## 6. 施工时机与交付

前置工作已按[实施计划](PLAN.md)核定。通用能力通过独立审验后，才在 SPE 自身验证。其他项目的集中采用另行审定。首次公开推送、PR、合并和关单分别按[项目协作约定](../../docs/PROJECT.md#6-本项目的协作约定)核权。
