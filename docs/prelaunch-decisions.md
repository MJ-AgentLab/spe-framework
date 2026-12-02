# 首发前决策记录

SPE 在 2026 年 12 月 1 日首次公开 v0.2 候选。下面按维护者需要回答的问题记录当时的取舍，以及截至同日公开主线的变化。早期委托和试验的可公开部分见[历史依据摘记](verification/prelaunch-evidence.md)。固定的首发链接可还原当时交付的内容，文中的现行入口随主线维护。

## 为什么首发只做六项工程实践？

**首发采用的设计。** 目标是让一个项目从定义走到一次可验收的任务交付。按责任检查哪些工程结果需要有人保证，按生命周期判断何时准备相应条件，可以随项目需要选用资产。首批据此覆盖文档、需求、Git、GitHub 协作、Agent 执行和质量保障。在这条路径上先验证实际用到的工具和规则，更广的发布体系和专项技术栈留待后续。九个候选责任域用于检查遗漏，采用方无须逐域建立系统。[首发核心框架](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/FRAMEWORK.md) · [首发范围与验收条件](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/docs/PROJECT.md)

**仍有效。** 使用者按场景进入手册。六项资产已有公开实现；要达到 v0.2 的项目验证里程碑，仍需一个具名外部项目完成定义、工程初始化、真实任务交付，并由接受方确认。[现行核心框架](../FRAMEWORK.md) · [当前建设范围](PROJECT.md#2-当前建设范围与需求) · [里程碑与验收](PROJECT.md#5-里程碑与验收)

## 谁确定需求，谁判断证据够不够？

**Owner 委托与工程解释。** 11 月 27 日，Owner 要求把需求原意、Intake 和任务追溯连起来，并查看产物和验证结果。执行者据此拟定了可检验的条件，包括逐项从任务找到成果、需求变动后重新判断证据。这样接手者能发现一种容易漏掉的错误：链接能打开，所指材料却回答不了验收问题。当时的记录明确将这些条件列为工程解释，未记载 Owner 逐项确认解释或最终接受该批成果。[委托和错引试验](verification/prelaunch-evidence.md#需求追溯) · [首发需求标准](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/standards/requirements/README.md)

**仍有效，记录位置后来细化。** 需求来源、实施依据和最终接受分别留证。首发后，Owner 接受了 #4 的任务流程与文档治理：一次可交付的简单需求可写在 Issue，跨任务或需独立接受的需求用主题 INTENT，按需另设 PLAN。[现行需求标准](../standards/requirements/README.md) · [文档载体选型](../standards/documentation/README.md#1-选定正本) · [#4 的接受与合并授权](https://github.com/MJ-AgentLab/spe-framework/pull/4#issuecomment-7304198930)

## PROJECT 第一版要写到什么程度？

**Owner 委托，工程方案已落地。** 首版模板已有填写主题，但接手人还得猜哪些未知会妨碍开工。11 月 28 日，Owner 同意按五项调整完善 PROJECT 治理，并为 SPE 建立本地 Git 基线以便找回修订前版本。填写规则区分首次必填、可渐进补充及条件触发三种时机。首版交代用户、成果、边界和影响规划的未知；随后在同一路径补充已确定的技术和资源。[治理修订与两次试填](verification/prelaunch-evidence.md#project-治理) · [首发填写规则](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/standards/documentation/README.md#5-project-的填写与维护)

**仍有效。** 隔离试填表明，在部分技术条件待查时仍可准备规划，也暴露出最终接受人缺失的问题。这次试验只覆盖模板使用和首次阅读。现行正本给出填写时机，模板和启动手册提供实际入口。[文档标准 §5](../standards/documentation/README.md#5-project-的填写与维护) · [PROJECT 模板](../supporting-library/templates/PROJECT.md) · [新项目启动](../EXECUTION_HANDBOOK.md#1-新项目启动project-bootstrap)

## 本地主线为什么叫 main，公开历史从哪里开始？

**Owner 决定。** 本地第一次建立 Git 基线后，Owner 要求把 SPE 主分支从 `master` 改为 `main`，以便沿用自己的项目命名习惯。这项决定只约束 SPE。筹备首发时，Owner 还指定了公开目的地 `MJ-AgentLab/spe-framework` 和公开可见性。[分支与首发筹备摘记](verification/prelaunch-evidence.md#分支与首发范围)

**工程提议及实际结果。** 因为旧提交中仍可取回未选入首发的材料，工程提案建议从核准的文件建立独立根提交。公开首根 `d798076` 没有父提交，包含 42 个文件。五份项目入口按公开读者需要整理，测试依赖的公开观测数据随代码收入。首根的提交树可以证明实际发布内容；筹备提案只记载当时的建议，不能单独证明 Owner 逐项批准了该清单。[首根及父提交信息](https://github.com/MJ-AgentLab/spe-framework/commit/d798076deff96d8aa5f71942d3c8b06939595189) · [首发文件树](https://github.com/MJ-AgentLab/spe-framework/tree/d798076deff96d8aa5f71942d3c8b06939595189)

**首次推送已完成。** 现在从公开 `main` 用短分支和 PR 延续这段历史。SPE 的分支名、工作区入口由项目定义维护，采用方自行选取基线。旧工作区的处置仍需另行决定。[首发 push CI](https://github.com/MJ-AgentLab/spe-framework/actions/runs/46588231326) · [本项目协作约定](PROJECT.md#6-本项目的协作约定) · [工作区入口](PROJECT.md#工作区入口) · [通用 Git 标准](../standards/version-control/README.md#1-认准仓库和工作区)

## 单人维护时，什么证据足以合并？

**首发采用的仓库约定。** Owner 决定目标、权限和最终接受，Codex 在授权范围内实施、取证并交付准确候选。一个 Issue 同时至多一个指向 `main` 的主 PR，让接受方能指明成果、范围和版本。为适应单人维护，规则集配置将平台必需批准数设为 0。项目另把独立试用、候选检查和 Owner 对成品的决定列为主 PR 合并条件。[首发维护分工](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/AGENTS.md) · [首发项目协作约定](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/docs/PROJECT.md#6-本项目的协作约定)

**后来取得的接受证据。** 首发的 push CI 只验证了首根。首个主 PR #2 随后取得 PR CI 和明确接受：Owner 接受的是 `d0ed11e` 上的三份首发状态文档，并授权合并。这个决定的范围止于该候选。规则集文件描述预期门槛，项目里程碑仍将主分支保护列为待启用。[#2 的 CI](https://github.com/MJ-AgentLab/spe-framework/actions/runs/46591566747) · [#2 的接受记录](https://github.com/MJ-AgentLab/spe-framework/pull/2#issuecomment-7303624259) · [现行协作约定](PROJECT.md#6-本项目的协作约定) · [现行维护分工](../AGENTS.md)

## 首发前的试验能证明什么？

**工程试验。** Git 工作流用隔离仓库验证了保护占用工作区、同步和按保留分支清理。GitHub 合并条件则用固定快照判断：来源或版本对不上时保留未知，失败检查会阻断。执行与质量两批还用了 SPE 自身的引用检查器检验修复，分别覆盖多入口的错误汇总和 Windows 路径输入。分开取证，是因为本机 Git 操作、离线判断和真实平台写入各有不同的验证对象。[首发 Git 用例](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/tests/git-workflow.test.mjs) · [首发 PR 用例](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/tests/pr-readiness.test.mjs) · [首发引用用例](https://github.com/MJ-AgentLab/spe-framework/blob/d798076deff96d8aa5f71942d3c8b06939595189/tests/check-docs.test.mjs#L62-L123)

**今天如何使用这些结果。** 首发保留的两条第三方 PR 观测只说明采集时看到的状态。SPE 后续真实 PR 的 CI 和接受记录补充了本仓库的协作证据；早期试验仍只支持当时测过的行为。判断新交付需核对本次目标、候选和接受方。[公开观测](verification/github-public-observations.json) · [执行标准](../standards/execution/README.md) · [协作标准](../standards/collaboration/README.md) · [质量标准](../standards/quality/README.md) · [项目验收进度](PROJECT.md#5-里程碑与验收)
