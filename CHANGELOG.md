# 变更记录

## 项目定义向导 · 2026-12-09

- 当时的[网页向导](https://github.com/MJ-AgentLab/spe-framework/tree/7c89d49e2cc63c9f8aa68118381d9664527e0e28/site/project-definition-wizard)支持选择工程配置、预览和下载 PROJECT.md 草稿。[需求与验收条件](docs/project-definition-wizard/INTENT.md)

## 0.5.0 · [SPR 验收清单](plans/SPR-plugin-release/ACCEPTANCE.md)

- [项目本地配置](standards/documentation/local-assets.md#项目本地配置)可在多个工作树间复用。按实际使用方核对配置归属、树外位置、各树引用和 Git 保护。项目文档只记录无值指引。
- 初始化按需保留已有配置导航。已有项目可先预览采用差异，位置、使用方或权限变化时重新核对。本仓库已[登记自用范围](docs/ADOPTION.md#项目本地配置)，无需新增配置根。
- 工程资产中心核对 SPR 双入口插件时，需通过 `binding.spcManifests` 提供同提交独立验证器的完整清单。后续同契约版本沿用此规则，历史版本保留原取件依据。

## 0.4.0 · [SPR 验收清单](https://github.com/MJ-AgentLab/spe-framework/blob/6ceba3ec9ffdd81cbd6f0dee8901ee53d2bf59ae/plans/SPR-plugin-release/ACCEPTANCE.md)

- 插件分别提供新项目初始化与存量项目采用入口。工程资产中心按版本核对入口集合、同提交验收引用及取件回执，保留历史单入口版本。
- 项目定义区分当前范围与建设历史，Agent 指令保留各层适用导航。仓库移除 GitHub Pages 迁移公告与部署工作流。

- 个人单主线已公开仓库的[首次公开推送](standards/version-control/README.md#3-同步与共享写入)可复用明确的工作委托。须核对全部新增历史和拟 PR 的去标识独审、同版候选及实际写入条件。合并和关单仍分别核对授权。

- 已有个人项目可从 [project-adoption](supporting-library/skills/project-adoption/SKILL.md) 按证据预览首次接入或增量升级。SPE 在[能力采用清单](docs/ADOPTION.md)中区分已生效来源和本地试用。历史 0.3.1 仅提供初始化入口。

- 个人单主线项目可以单独选择是否构建插件或镜像。[执行任务](supporting-library/skills/execute-task/SKILL.md)时先核对正式版本来源、接受提交和目标制品，再按[载体要求](standards/execution/README.md#构建与制品交接)验证和交接。

- [执行任务](supporting-library/skills/execute-task/SKILL.md)时可按环境、工作标识和批次保存过程材料，从同批获准输出封存必要证据。交付时凭独立保存的摘要读回，分别记录技术结果和[资产归集状态](plans/EAF-asset-flow/ACCEPTANCE.md)。

- 个人单主线项目可以[按需选择制品](supporting-library/skills/bootstrap-project/SKILL.md#工程制品可选)。[工程资产中心](standards/documentation/engineering-assets.md#工程制品)支持按版本封存和核对插件目录或镜像 TAR、逐卷预检与保留预览。[SPE 的 PSA 0.2.0 插件](docs/ENGINEERING_ASSETS.md#spe-正式插件)按旧回执只读取件。

- [PROJECT](supporting-library/templates/PROJECT.md) 首次填写时分别说明责任域和能力域。对话初始化沿用已有回答，[存量项目](EXECUTION_HANDBOOK.md#2-已有项目接入existing-project-adoption)按需补缺。[Intake](standards/requirements/README.md#2-判断哪些范围可进入任务) 用现有任务记录说明归属及边界变化。

## 已有交付与历史记录

- 源码 [0.3.1](https://github.com/MJ-AgentLab/spe-framework/releases/tag/v0.3.1) 按 [SPD 计划](plans/SPD-plugin-contract/PLAN.md) 缩短插件的唯一入口，将授权条件前置，完整操作步骤改为包内必读文档。新增[显式调用验收](plans/SPD-plugin-contract/ACCEPTANCE.md)，检查客户端交给模型的正文。

- 源码 [0.3.0](https://github.com/MJ-AgentLab/spe-framework/releases/tag/v0.3.0) 补齐插件包级 MIT 许可、使用说明、变更记录、原创图标和显式技能配置。插件单独留存，市场安装另行验收。

- SPE 自身采用[根级风险决定](docs/PROJECT.md#工程资产中心eac)和[源码发布规则](docs/PROJECT.md#github-release)。[维护者手册](docs/plugin-build.md)规定插件版本、正式包和回执的留存及核对方法。插件沿用唯一入口 `bootstrap-project`，包含已交付的可选 GitHub Release 规范。构建仅供 SPE 自用。

- 新增可选的 [GitHub Release 规范与操作示例](standards/collaboration/README.md#5-github-release)。[项目初始化](supporting-library/skills/bootstrap-project/SKILL.md#github-release可选)可引用已有版本来源，既有项目按差异接入并保留发布历史。

- 新增 [SPE 初始化插件候选](docs/plugin-bootstrap.md)的构建、来源核对与目标项目问答入口。保留源码模式。实际安装与初始化尚待独立验收。

- [Local EAC 默认路径](plans/EAP-local-eac-placement/INTENT.md)优先复用合格的项目专属根。新项目选择 Local 后，裸仓关联工作树默认推荐容器下的 `_engineering-assets`，普通单工作树推荐仓库同级的 `<project>-assets`。初始化仅给出建议，首次封存前需分别核实根的权限和父目录删除、替换根的风险。

- [SPE 自用能力对齐](plans/SAD-spe-self-adoption/INTENT.md)明确个人单主线的工作委托和首次公开推送边界。个人预设可建议由 Codex 在明确委托后合并，通用配置保留原有分工，已有项目按确认的生效版本接续。
  本仓库新增[工程宪法](docs/CONSTITUTION.md)、[无值授权依据](docs/AUTHORIZATION.md)和[本地工程资产指引](docs/ENGINEERING_ASSETS.md)。持续集成加入治理与合成资产回归。

- [工程资产中心](standards/documentation/engineering-assets.md)接入初始化和续写。Local 与模拟 Remote 共用相对路径。支持正式证据封存、读回、查找和按需恢复点登记，写入前核算峰值空间，滚动保留只预览。旧批次按原引用查找。

- [项目初始化](supporting-library/skills/bootstrap-project/SKILL.md#在目标项目接入文档和本地工程资产)默认接入长期治理与本期项目定义。复杂任务可使用[方案与计划模板](standards/documentation/README.md#工作记录放在哪里)。[本地工程资产规则](standards/documentation/local-assets.md)说明配置、脚本、运行产物的归属和树外证据的保全方式。

- [初始化](supporting-library/skills/bootstrap-project/SKILL.md#远程资源登记)可按选择生成远程资源登记表，仅提示所需参数名称。新增、变更或停用资源时，按[维护指引](supporting-library/skills/maintain-docs/SKILL.md#远程资源登记)更新唯一正本。已有手写记录时请先查看[草稿接续限制](docs/remote-resource-registry/VERIFICATION.md#手写草稿的接续限制)。

- 个人项目初始化会按已确认的选项提示[需要核对的身份与权限](standards/execution/secrets-management.md)。后续接入或停用服务时，从 PROJECT 找到原说明，只更新受影响的记录。见[数据库演进和本地 Git 保护示例](supporting-library/examples/secrets-management/README.md)。

- [项目初始化](supporting-library/skills/bootstrap-project/SKILL.md)沿用三个基础问题，在差异中确认单主线 GitHub Flow 或双主线 Git Flow。Workflow 默认执行，旧维护分支、草稿与未升级策略保持原意。显式模型补充[有序回灌和提交检查](supporting-library/examples/git-workspace/README.md)。SPE 自身仍按现行单主线、merge commit 及提交规则交付。
- GitHub 完善治理默认配套 [Rulesets](supporting-library/examples/git-workspace/rulesets.md)。可离线生成项目分支策略和逐目标保护差异，授权配置与真实生效验证另行执行。

- [启动项目](supporting-library/skills/bootstrap-project/SKILL.md#准备工作空间)时核对实际写入位置和目标仓库，固定引用 SPE，项目文件只留在目标项目。仅本地 Git 也可在普通仓库采用完善治理。

- [对话启动指南](supporting-library/skills/bootstrap-project/SKILL.md)默认采用 AI-native，从业务目标接续，依次确认仓库托管、工作区布局与工程治理。三项可按任意顺序回答。切换时保留业务回答和适用的显式选择，沿用同一份 PROJECT.md。在[工作空间就绪后](EXECUTION_HANDBOOK.md#1-新项目启动project-bootstrap)核实人工关联、执行根和正本版本，再交给目标项目。[Dot 项目初始化与交接指南](supporting-library/examples/dot-project-bootstrap/README.md)说明如何复用已有草稿、关联项目并核对接手会话。

- 项目实例化可选用[分支策略](standards/version-control/workspace-policy.md)，通过同一份配置准备工作树、核对已推送候选并[创建或复用 PR](supporting-library/skills/create-or-reuse-pr/SKILL.md)。

- 项目可从 AGENTS 引用[任务总结与交接](standards/execution/session-maintenance.md)，说明成果、决定、验证证据和中断后的恢复步骤。

- 从项目索引可查[首发前决策记录](docs/prelaunch-decisions.md)，追溯早期委托、工程取舍和试验结果。

- 提供可独立采用的 [HTML 学习制品 Site 命名规范](standards/documentation/site-naming.md)和本地示例，覆盖页面命名、既有 Site 复用及托管交付的核验。
- 为 SPE 维护者提供[工作区初始化入口](docs/PROJECT.md#工作区入口)，按 Issue 分支名建立或复用关联工作树。

- 统一 SPE 仓库的 [Issue、任务分支、PR 和任务提交命名](docs/PROJECT.md#命名约定)，同步任务和审查 Skill，并在 PR CI 中检查分支与标题。
- 从[项目里程碑](docs/PROJECT.md#5-里程碑与验收)链接首发和任务流程试用的 CI、Owner 决定及收尾记录。
- 增设 [SPE 仓库任务流程](.agents/skills/spe-task-flow/SKILL.md)，从需求和 Issue 接续到准确候选、Owner 接受及合并收尾。
- 补充[文档管理标准](standards/documentation/README.md)，明确轻量任务和复杂需求的记录位置、Working PLAN 的完成条件及长期结论的正本。

## v0.2 首次公开候选 · 2026-12-01

- 提供[核心框架](FRAMEWORK.md)、[执行手册](EXECUTION_HANDBOOK.md)以及覆盖文档、需求、Git、GitHub 协作、Agent 执行和质量保障的六项规范。[资产索引](docs/INDEX.md)
- 随附六个通用 Skill、七份模板、三个检查器和三组回归测试。PR 判定可使用合成输入和[固定的公开观测](docs/verification/github-public-observations.json)在本地复验。
- 为 SPE 自身提供 [Owner 与 Codex 维护约定](AGENTS.md)、[单主线 PR 规则](docs/PROJECT.md#6-本项目的协作约定)、GitHub 模板和检查工作流。候选已公开，首发 `main` 的 push CI 已通过。PR 流程与分支保护的验证进度见[项目定义](docs/PROJECT.md#5-里程碑与验收)。[首发 CI](https://github.com/MJ-AgentLab/spe-framework/actions/runs/46588231326)
