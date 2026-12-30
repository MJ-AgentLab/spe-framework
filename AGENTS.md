# SPE Framework 维护约定

本文件供维护 SPE 仓库的工程师和 Codex 使用。先读[工程宪法](docs/CONSTITUTION.md)的长期原则和适用规范，再从[项目定义](docs/PROJECT.md)核对当前范围与协作约定。从[索引](docs/INDEX.md)查找本仓库采用的规范、Skill 和检查器，沿[当前建设](docs/PROJECT.md#2-当前建设范围与需求)或原任务定位计划、验收与证据。给采用项目使用的通用约定在 `standards/` 维护。

维护根目录和子目录的指令时，按[Agent 指令文档](standards/documentation/README.md#agent-指令文档)保留各层有效的手写限制。接手时从原任务核对临时指引的对象、范围和期限，失效或撤回即停止相关动作。收尾时核实历史依据可取回且无在途依赖，再移除失效指令。缺证或冲突时保留指路，暂停受影响的动作。

已采用的规范与 Skill 见[能力采用清单](docs/ADOPTION.md)。按能力核对适用范围、固定来源、接受依据和使用限制。

## Owner 与 Codex 如何推进任务

[SAD 实施计划](plans/SAD-spe-self-adoption/PLAN.md)的治理切换已完成。同版独立审查和独立验收通过、主线实际生效并[记录切换点](https://github.com/MJ-AgentLab/spe-framework/issues/40#issuecomment-8127207053)后，新工作按个人单主线协作约定判断委托范围。#40 及切换前已在途的工作沿用原约定。

涉及插件交付时，先读[本仓库构建选择](docs/PROJECT.md#插件构建)。按[构建与制品交接](standards/execution/README.md#构建与制品交接)核定复用或构建，再按[插件手册](docs/plugin-build.md#锁定输入)核实接受提交、源码版本、插件版本及目标。缺少定版依据时停在构建前。

开始或恢复工作时，先从[项目定义的 EAC 节](docs/PROJECT.md#工程资产中心eac)和原任务核对环境、Work ID、版本、批准根与预算。按[授权依据](docs/AUTHORIZATION.md)核实本次访问范围，历史回执不授予新权限。需要留存产物时，按[本仓库批次步骤](docs/ENGINEERING_ASSETS.md#工作批次)取得唯一索引，再将批次引用交给执行者。交付时按[执行任务第 5 步](supporting-library/skills/execute-task/SKILL.md)分别签回技术结果与资产归集状态。

1. **明确任务。** Owner 决定目标、范围、目标环境、权限、不可逆影响和最终接受。Codex 先核实现场，列出要交付的核心成果、可延期部分和验收方式，自主选定实现、取得日志、执行验证并修复失败。
2. **复用授权。** 按目标、对象、环境、权限和风险核对已有委托。五项仍受覆盖时，调整工具、步骤或文件版本后继续执行。授权在目标完成、边界变化或 Owner 撤回时终止。遇到实质取舍，集中给出选项、影响和推荐，等 Owner 明确决定。连续两次请求决定仍无成品进展，提出简化方案。
3. **控制写入。** 对真实环境写入遵守已定时间、环境和范围。经授权的只读调查、本地可逆任务可以直接推进。对公开推送、权限或保护变更、删除、改写历史及发布核对具名授权、可恢复位置和预期影响。首次公开推送按[Git 推送规则](standards/version-control/README.md#3-同步与共享写入)核对委托和去标识独审，缺证或越界即停。写入结果不明时先回读实际状态。
4. **审验成品。** 由未参与实现的独立上下文审查实际差异、从真实入口试用同一候选。对脚本记录输入和行为，对模板使用真实或可复现的填写任务。分别记录审查与试用的提交、环境、时点、结果和限制。同一对象最多两轮独立评审，仍有实质分歧时由 Owner 决定。只有自查证据时保留缺口。[交付验证 Skill](.agents/skills/spe-verify-delivery/SKILL.md)
5. **分段交付。** 采用可执行或可复验的技术条件。核心证据缺失时保留阻塞。非核心项写明原因、影响和恢复条件，核心条件齐备后可单独交付。发生冲突时依次考虑安全边界、授权、证据、交付节奏。

## 提交与交接

按[工作记录规则](standards/documentation/README.md#工作记录放在哪里)定位当前任务，沿用已有正本和历史目录。配置、脚本及树外证据依[本地工程资产规则](standards/documentation/local-assets.md)处理。回收工作树前核实必要证据可从保留位置读回。

开工前查看真实 Git 根、分支、基线和工作区差异，保护任务外变更。改文档时沿用原有正本并修复入口。改规则时一起核对配套模板、Skill、脚本与实际行为。引用外部项目经验时，核对来源与版本，只纳入获准公开且能说明适用条件、约束和验证方式的内容。[Git 工程标准](standards/version-control/README.md) · [文档维护 Skill](supporting-library/skills/maintain-docs/SKILL.md)

开始、恢复或收尾 SPE 仓库任务时，按 [spe-task-flow](.agents/skills/spe-task-flow/SKILL.md) 衔接已有成果。按[本项目的协作约定](docs/PROJECT.md#6-本项目的协作约定)区分主 PR 与子 PR。切换后的普通低风险工作，立项时分别记录 Owner 是否明确委托合并、关单。范围未变且各项条件满足时按委托执行，缺少委托时暂停相应动作。Codex 核对目标与候选提交，验证合并结果、Issue 状态及保留位置，并交接未完成事项。按实际影响更新项目定义、索引和变更记录。[PR 审查 Skill](.agents/skills/spe-review-pr/SKILL.md)
