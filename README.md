# SPE Framework

Software Project Engineering Framework（SPE）为工程师和 Coding Agent 提供一套从项目定义到任务交付的工作方法。你可以从一个实际问题开始：项目为谁交付什么，某项需求是否具备开工条件，或者一个 PR 的证据是否足以支持合并。

**已发布 [v0.3.1](https://github.com/MJ-AgentLab/spe-framework/releases/tag/v0.3.1)。** [SPD 插件适配](plans/SPD-plugin-contract/INTENT.md)的同提交制品已在源端核收。自[首发 CI](https://github.com/MJ-AgentLab/spe-framework/actions/runs/46588231326) 通过以来，具名试用项目已交付首个任务，[对话初始化入口](https://github.com/MJ-AgentLab/spe-framework/pull/23)已合入主线。查看[项目责任与能力](docs/PROJECT.md#1-项目定位与范围)、[当前建设范围与需求](docs/PROJECT.md#2-当前建设范围与需求)及[里程碑与验收](docs/PROJECT.md#5-里程碑与验收)。

## 从哪里开始

| 要完成的工作 | 入口 |
|---|---|
| 启动新项目 | 跟着 [Dot 项目初始化与交接指南](supporting-library/examples/dot-project-bootstrap/README.md)走一遍。其他 Agent 可用[对话启动指南](supporting-library/skills/bootstrap-project/SKILL.md)，也可手填 [PROJECT 模板](supporting-library/templates/PROJECT.md)。沿[新项目启动步骤](EXECUTION_HANDBOOK.md#1-新项目启动project-bootstrap)准备工作空间并交接。 |
| 核对个人项目的身份与授权 | 按[个人项目规则](standards/execution/secrets-management.md)判断当前操作需要哪些权限。参照[报表库示例](supporting-library/examples/secrets-management/README.md)在 PROJECT 记录用途、范围与缺口，不写凭证值。 |
| 采用分支模型并核实保护 | [GitHub Flow 与 Git Flow](supporting-library/examples/git-workspace/README.md) · [从 PROJECT 生成策略并核实 Rulesets](supporting-library/examples/git-workspace/rulesets.md) |
| 为项目准备并行工作树和 PR | 选用[工作区策略](standards/version-control/workspace-policy.md)，再从实际工作树[创建或复用 PR](supporting-library/skills/create-or-reuse-pr/SKILL.md)。 |
| 从已接受的源码发布正式版本 | [GitHub Release 规范与操作示例](standards/collaboration/README.md#5-github-release) · [初始化时选择发布规则](supporting-library/skills/bootstrap-project/SKILL.md#github-release可选) |
| 给现有项目接入一项工程实践 | 从[存量采用源码入口](supporting-library/skills/project-adoption/SKILL.md)按[已有项目接入](EXECUTION_HANDBOOK.md#2-已有项目接入existing-project-adoption)核实现有做法与采用证据，预览首次接入或增量升级的差异。 |
| 从需求走到可验收的成果 | 按[任务交付](EXECUTION_HANDBOOK.md#3-任务交付task-delivery)核实原意、实施边界和成功条件。完整的规则、Skill 与模板见[资产索引](docs/INDEX.md)。 |
| 维护 SPE 仓库本身 | 先读[工程宪法](docs/CONSTITUTION.md)和[项目定义](docs/PROJECT.md)，按[维护约定](AGENTS.md)推进任务。采用裸仓库布局时，使用[工作区入口](docs/PROJECT.md#工作区入口)准备维护目录。参阅[源码发布约定](docs/PROJECT.md#github-release)、[插件制品手册](docs/plugin-build.md)与[版本记录](CHANGELOG.md)。 |

## 用对话开始

[SPR 0.5.0](plans/SPR-plugin-release/ACCEPTANCE.md) 支持跨工作树复用[项目本地配置](standards/documentation/local-assets.md#项目本地配置)。已有项目可用 `$spe-framework:project-adoption` 预览首次接入或增量升级的差异。候选仅供隔离验证。正式取件须核对对应版本和独立回执。

使用插件前，按[取件说明](docs/plugin-bootstrap.md)从包外核对获准版本、同版验证器与回执。新项目在已关联的目标项目中显式调用 `$spe-framework:bootstrap-project`，审定前只预览项目定义和验收条件。[市场接入与真实安装](https://github.com/MJ-AgentLab/mj-agentlab-marketplace/issues/310)另行验收。

已有网页向导导出的草稿时，保留原稿与来源版本，按原文接续已答内容，单独确认仍属建议的选项。无需重新下载或填写。

把固定版本的 SPE 检出位置和已有的 PROJECT.md 交给 Dot 或能读文件的 Agent。SPE 默认采用 AI-native 协作。人负责决策、授权和最终接受，AI 负责规划与实施，由未参与实施的上下文独立验证。具体工具可换，步骤也可由人完成。

三项基础选择完成后，在适用差异中确认分支模型。Workflow 默认执行。GitHub 托管且选择完善治理时，默认配套 Rulesets，按项目自身的检查和来源逐目标核实。生成策略后另核配置授权和实际效果。已有项目保持原约定直至明确升级。

固定引用 SPE，在[写入前核实目的地](supporting-library/skills/bootstrap-project/SKILL.md#准备工作空间)。项目文件和记录归目标项目，框架中不留实例副本。仅本地 Git 的完善治理可用普通仓库。

> 请读 `supporting-library/skills/bootstrap-project/SKILL.md`。从业务目标起步，依次确认仓库托管、工作区布局和工程治理。保留已有回答，只问最早的未决项，说明推荐理由。三项齐备后核对适用差异，接续项目归属等问题。在同一份 PROJECT.md 中按我的回答写清项目负责什么、谁在什么条件下能依赖哪些结果。先在对话中给我预览全文和验收条件，等我审定。按授权准备工作空间，需要我手动关联时提醒我，核实目标后再交接。

核实关联后，在目标项目[接入文档和本地工程资产](supporting-library/skills/bootstrap-project/SKILL.md#在目标项目接入文档和本地工程资产)。从 README 和 AGENTS 找到长期治理原则与本期项目定义，沿用已有正本和手写约定。

## 找回工程资产

在 PROJECT 中确认[工程资产中心的位置](supporting-library/skills/bootstrap-project/SKILL.md#工程资产中心)，再按[正式资产规范](standards/documentation/engineering-assets.md)从任务回执读回证据，或按资产查找恢复点。个人单主线项目可[选择工程制品](supporting-library/skills/bootstrap-project/SKILL.md#工程制品可选)，按[制品与版本](standards/documentation/engineering-assets.md#工程制品)取回插件目录或镜像 TAR。默认建议 Local，Remote 仅在第二个本地根模拟。无资产时不建空目录或备份作业。回收只预览。

## 在本地验证

在仓库根目录使用 Node.js 22 和 Git，可运行与本仓库工作流对应的检查。请使用 SPE 外的系统临时目录运行合成测试。PowerShell 示例读取 Git 跟踪的全部 Markdown 文件，包括隐藏目录中的仓库模板和 Skill。

```powershell
$docs = @(git -c core.quotepath=false ls-files -- '*.md')
if ($LASTEXITCODE -ne 0 -or $docs.Count -eq 0) { throw 'No Markdown inputs available' }
node supporting-library/automation/check-docs.mjs . @docs
```

```powershell
node --test tests/check-docs.test.mjs tests/git-workflow.test.mjs tests/pr-readiness.test.mjs tests/project-definition-wizard.test.mjs tests/smg-bootstrap.test.mjs tests/smg-lifecycle.test.mjs tests/dmg-bootstrap.test.mjs tests/dmg-doc-lifecycle.test.mjs tests/dmg-local-assets.test.mjs tests/eac-bootstrap.test.mjs tests/eac-paths.test.mjs tests/eac-lifecycle.test.mjs tests/eac-retention.test.mjs tests/eac-integration.test.mjs tests/eac-releases.test.mjs tests/sad-governance.test.mjs tests/sad-assets.test.mjs tests/spc-entry.test.mjs tests/spc-package.test.mjs tests/spc-handoff.test.mjs
```

文档检查会报告找不到的本地目标和锚点，外部 URL 会被跳过。Git 用例在隔离仓库内运行。[项目启动回归](tests/project-definition-wizard.test.mjs)核对共享生成函数与原有预设，用临时目录和合成的客户端读数检查交接。PR 用例使用固定输入检验合并条件与命名检查。线上 PR 工作流用事件中的标题和来源分支检查命名，实际 Issue、提交、独立试用和 Owner 决定在审查与任务记录中核对。[工作流](.github/workflows/checks.yml) · [PR 判定样例](supporting-library/examples/github-review/README.md)

维护者可单独运行[治理回归](tests/sad-governance.test.mjs)和[资产回归](tests/sad-assets.test.mjs)，核对仓库规则、无值登记及合成恢复。实际主线保护和正式归档回执按[项目定义](docs/PROJECT.md)另行核实。
