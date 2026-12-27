# SPE 自用能力对齐 · 总体方案

SAD V0.4 · 采用范围已确认，治理规则待生效 · [需求原意](INTENT.md) · [实施计划](PLAN.md) · [任务 #40](https://github.com/MJ-AgentLab/spe-framework/issues/40)

## 现状与取舍

按[执行手册第 2 节](../../EXECUTION_HANDBOOK.md#2-已有项目接入existing-project-adoption)识别现状，逐项补齐缺口。2026-12-27 立项时，本地、远端和平台的 main 均指向 `926d4f10d309bbc59d79d6197be0e79f6f302957`。主线工作树干净。[主线检查](https://github.com/MJ-AgentLab/spe-framework/actions/runs/52123689236)来自 GitHub Actions，200 项通过，无失败或跳过。[站点工作流](https://github.com/MJ-AgentLab/spe-framework/actions/runs/52123689207)只发布迁移提示。

[目标规则集](../../.github/rulesets/main.json)已有配置。平台返回的仓库及继承规则集、main 有效规则均为空，经典保护也未启用。仓库允许 merge、squash 和 rebase。当前执行身份具有仓库管理能力，实际变更仍需操作授权。保留仓库其他分支的合并选择，将约束限定在 main。

## 个人单主线的执行决定

1. 立项记录目标、环境、交付范围、风险、接受条件及是否明确委托合并和关单。普通、低风险、同范围工作可复用该委托。未委托时停在相应操作前。
2. 公开首次推送先独立审查公开内容，按准确候选和范围单独确认。私有仓库按已明确的工作授权执行。平台额外确认始终保留。
3. 合并前回读 base、head、测试合并父提交、有效保护、检查来源、讨论、阻断意见、独立技术审查和成品实测。平台人工批准数为零与独立审验分别核实。版本或规则变化使受影响证据失效。
4. 只有授权与证据全部匹配才执行 merge commit。回读结果提交、主线包含关系和 CI，再核对关闭条件、实际 Issue 状态与证据位置。重大选型变化、风险上升、保护降级和超范围写入交维护者决定。
5. 本次涉及治理变更，按原规则接受准确成果，另核保护写入及合并授权。拟议流程只在同版独审独验、主线实际生效并记录切换点后适用于新工作。既有在途工作沿已确认规则完成。

保护目标为仅匹配 `refs/heads/main`，禁止删除、非快进和旁路，要求 PR、仅 merge、解决讨论、零必需批准、严格同步的 `SPE checks`（GitHub Actions 15368）。写前保留当时的规则与有效结果，逐项比较。若权限不足、规则冲突或回读不符，停止合并，保留原状和差异。恢复方案只针对本次新增或变更的具体规则，另行核准后回读，禁止自动撤保护。

## 当前资产及适配矩阵

下表按实际职责分类。保留既有文件名、路径、公开接口及历史链接。拟新增文件只承载缺失职责。若发现必须改名，先列出全部调用者和兼容路径，复验通过后再切换。

| 对象与调用关系 | 内容、引用与行为决定 | 验收 |
|---|---|---|
| [维护入口](../../AGENTS.md)、[项目定义](../../docs/PROJECT.md)、[索引](../../docs/INDEX.md)、[首页](../../README.md) | 新增 docs/CONSTITUTION.md，入口指向长期原则与当前选择。校正过时的当前状态、任务和授权说明，保留历史表格。FRAMEWORK.md 继续定义对外产品。 | 03、04、08 |
| .agents/skills 下的 spe-task-flow、spe-review-pr、spe-verify-delivery | 核对任务流中逐次接受的要求，分开工作授权、平台批准与成品证据。保留真实候选、独立审验及例外。 | 02、03、07 |
| standards 的协作、版本控制、执行与质量规则，通用审查及交付 Skill | 仅补个人模式实际缺口。保留现有目标规则优先级、团队批准与发布回灌约束。 | 03、08、09 |
| EXECUTION_HANDBOOK.md、bootstrap-project 的 SKILL.md、choices.js、project.js、draft.mjs、rulesets.mjs、check-target.mjs，PROJECT、CONSTITUTION 与分支策略模板 | 对照新建与接续时的推荐值、手写内容保留和生成结果。按实际差异决定是否改动。现有项目只做接入。 | 03、04、09 |
| 仓库及通用 Issue、PR 模板，check-pr-naming.mjs、check-commits.mjs、check-pr-readiness.mjs、inspect-git.mjs、工作区脚本 | 维持类型和编号、准确版本、策略参数及既有调用。个人模式不得全局清零批准阈值。核对旧入口兼容性。 | 01、02、03、08、09 |
| [无值说明规则](../../standards/execution/secrets-management.md)、PROJECT 授权入口 | 以单一无值正本登记 Git、GitHub、执行客户端、Actions 与 Pages 的用途、权限来源、负责方、状态、撤回及轮换。无实际远程资源需求，保留原登记能力。 | 05、09 |
| [资产规范](../../standards/documentation/engineering-assets.md)、eac-paths.mjs、eac.mjs | 在项目定义登记 Local 根别名与责任，配置留在受控环境。优先复用路径与归档接口，无需迁移旧材料。 | 06、08、09 |
| .github/rulesets/main.json、checks.yml、pages.yml、site/migration/index.html | 核对目标与有效保护的差异。检查工作流覆盖新增回归，迁移提示原样保留。 | 02、07、08 |
| 已完成事项与存量引用 | 立项前无开放 Issue 或 PR。保留 #34、#38 本地任务引用和 #38 已登记工作树，以及 #28、#33 远端任务引用。已关闭任务不代表分支可清理。历史 docs 主题、验证材料、既有 plans、变更记录旧条目、标签和运行记录保持原件。 | 01、08 |

## 树外证据

选择 Local。阶段一曾考虑与工作树并列的目录。核对继承写权限后，2026-12-28 改采维护者用户空间内的独立位置，采用[已核准的存储设计](../../docs/PROJECT.md#工程资产中心eac)。本次决定只覆盖设计。实际绑定前核实操作授权、规范路径、真实目录、写入主体、链接风险、全部排除区及回收区，按可用空间、预留与剩余配额核算峰值。

- 正式材料使用 `evidence/<environment>/<work-id>/<run-id>/manifest.json`，独立保存根别名、相对路径、摘要和回执。重新打开核对身份与材料，禁止覆盖原批次。
- 合成恢复演练使用 `backups/<environment>/<asset-type>/<asset-id>/<restore-point-id>/manifest.json`。恢复到单独目标，比较摘要并预览限额、过期和最后合格点保护。真实删除数应为零。

复验范围及历史证据入口见[计划](PLAN.md)。未通过的核心条件保持开放。
