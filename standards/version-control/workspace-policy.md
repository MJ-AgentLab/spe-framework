# 可选的分支策略与工作区

从项目的交付节奏选择分支模型。**模型约定**说明采用后应满足的条件。查阅[显式模型调用](../../supporting-library/examples/git-workspace/README.md)或[既有单目标配置](#现有脚本的单目标策略)。已有项目沿用所选版本，显式升级时才切换模型。

## 先选定流向

仓库托管、工作区布局、工程治理程度仍是三个基础选择。需要一条持续交付线时选模型 A，需要稳定发布与下一轮开发并行时选模型 B。两种模型都可用普通克隆或裸仓库加关联工作树，也都可在本地 Git 中使用。选择 GitHub 托管后仍须确认是否采用 Issue、PR 和 CI。仅本地或关闭 PR 时，按[Git 工程管理标准](README.md)记录实际集成、审查和验证方式。

在 PROJECT 中写明模型、长期分支、任务基线、策略正本及版本、任务和发布关联、命名与生效范围、集成方式、实际保护、发布及回灌条件。尚未决定的差异列出影响，先核实再选择路线。工作树用于隔离文件，跟踪上游用于同步，两者都不能决定集成目标。

| 模型与用途 | 新分支起点 | 来源 | 主目标 | 后续目标 |
|---|---|---|---|---|
| A · GitHub Flow，单线持续交付 | `main` | 常规任务分支 | `main` | 通常无 |
| B · Git Flow，日常开发 | `develop` | 常规任务分支 | `develop` | 随选定发布范围交付 |
| B · 独立发布 | 选定的 `develop` 提交 | `release/<version>` | `main` | 回灌 `develop` |
| B · 已发布版本热修 | 已核实的发布提交，通常在 `main` | `hotfix/<Issue>-<slug>` | `main` | 回灌 `develop`，并同步每条受影响的活动 release |

常规分支用 `feature/<Issue>-<slug>`、`fix/<Issue>-<slug>`、`docs/<Issue>-<slug>`、`chore/<Issue>-<slug>`，分别承接功能、修复、文档和维护任务。`<Issue>` 用实际主任务编号，GitHub Issue 用正整数。未采用 Issue 时，用项目约定的可追溯任务编号，记录到本地任务的映射。`<slug>` 用小写字母或数字组成，词间用一个连字符。发布版本格式由项目约定，分支不含任务编号时另核对发布任务。

一条来源须唯一匹配任务路线。先核对起点的完整提交，再按任务进度选择本次唯一目标。主目标沿用 `prTarget` 的含义，后续目标由路线、已完成的依赖和实际发布状态确定。来源无匹配或多重匹配、基线错误、源与目标相同、目标不在允许范围内时停止。条件目标尚不明确时记为 `unknown`，先补证。已有任务从实际分支接续，核实原起点及后续同步，保留已有提交和工作文件。

### 模型 A 的交付

`main` 是唯一长期分支。常规任务经审查、验证后集成到 `main`，采用 PR 时通过 PR 集成。紧急修复用 `fix/` 路线。以明确接受的主线提交或指向该提交的 Tag 标识版本。该模型没有专用的 `release/` 和 `hotfix/` 路线。

选择模型 A 只确定分支流向。个人项目采用 PR 时可按[个人单主线的工作委托](../collaboration/README.md#个人单主线的工作委托)在立项时明确合并与关单权限。团队即使采用同一模型也保留原有审批要求。接续已有项目时核对实际保护，禁止因模型选择降低门槛。

### 模型 B 的发布与热修

`main` 承接正式版本，`develop` 承接下一轮开发。常规任务不得直接转向 `main`。下列顺序适用于通常的发布与热修。项目可按发布风险明确同步顺序和依赖，保留每个必要目标的核验责任。

1. **划定发布范围。** 建立或复用发布 Issue 或本地发布任务，固定版本、范围和 `develop` 起点，创建独立的 `release/<version>`。发布稳定期间只纳入必要修复、版本准备与验收调整。新功能继续进入 `develop`。模型 B 禁止直接以 `develop` 作为发布来源，即使起初两个分支指向同一提交。
2. **交付发布。** 准确的 release 候选经审查和验收通过，并核实合并授权后，才可合入 `main`。合并后记录结果提交、版本接受决定和适用的 Tag。核实发布条件，把稳定期间需保留的变更回灌 `develop`。回灌后、关单前重新核实 `main` 和 `develop` 的集成结果与内容覆盖、发布状态及适用的保留引用和恢复点，确认仍能从保留位置找回原发布分支尖端。回灌未完成或证据不足时，保持发布任务开放。清理另行核实授权。
3. **发生热修时固定受影响版本。** 从发布记录核对实际提交，使用 Tag 时解析到提交。从核实的起点建立独立 hotfix，验证后通常先集成到 `main`，再回灌 `develop`。若修复非当前版本，建分支前先明确支持范围、准确起点、适用目标和后续集成方式，按项目确认的路线执行，避免直接使用最新 `main`。
4. **逐条核实活动发布。** 热修开始、送审及收尾时，结合版本、发布任务、分支和发布状态重查活动 release。无活动发布时核实两条长期线即可。有活动发布时，逐条说明影响，同步受影响分支并复验。已含等价修复时提交内容与验证依据，未受影响时记录原因。发布候选已获接受但尚未合入时，重评受影响的检查和接受范围。发布已结束或又有新热修时，按最新状态重算剩余目标。

例如，`release/2.0` 稳定期间 `develop` 已有下一版功能。若 `hotfix/73-fix-timeout` 同时影响当前版本和 2.0，核实它进入 `main` 和 `develop` 后，还须把修复同步到 `release/2.0`。直接合入整个 `develop` 会带进范围外的功能。按[回灌与恢复](README.md#回灌与恢复)选择来源，逐目标留证。

## 现有脚本的单目标策略

以下为已有远端的工作区入口。使用脚本时，把策略 JSON 纳入版本管理，在项目定义记录策略位置、采用的 SPE 完整提交和运行环境。普通检出也可以只使用[提出 PR 的流程](../../supporting-library/skills/create-or-reuse-pr/SKILL.md)。仅本地初始化不调用这个会配置远端并抓取分支的入口。

从[单主线模板](../../supporting-library/templates/git/branch-policy.json)或[双长期分支示例](../../supporting-library/examples/git-workspace/two-branches.json)开始。把示例 origin 和工作区名替换为自己的值。工作区脚本与 PR Skill 读取同一份策略；同时需要离线副本时，核对正本版本及文件哈希。

| 字段 | 采用项目填写的内容 |
|---|---|
| `origin`、`workspace` | 仓库的完整 URL 和父目录下的单个文件夹名。使用不含凭据的 HTTPS 或 SSH URI；隔离 Git 试验也可使用 file URI。GitHub PR 需可核对的平台仓库身份。 |
| `longLived` | 已有远端提交的长期分支列表，首项为默认打开的分支。每项使用单层目录名，初始化为每项建立跟踪工作树。 |
| `routes[].name`、`source` | 任务场景名称和区分大小写、整串匹配的 .NET 分支正则。分支按斜杠映射为任务目录，各段使用字母、数字、点、下划线或连字符并以字母或数字开头。命名模式由项目决定。 |
| `action`、`baseline`、`prTarget` | `task` 允许从指定长期分支创建任务；`existing` 复用已列入长期分支的来源（如发布用 develop），其 baseline 填该来源。prTarget 是应合入的长期分支。每个 PR 来源须恰好匹配一条路线。 |
| `requireIssue`、`oneMainPrPerIssue` | 是否要求实际 Issue，是否限制同一 Issue 的开放主 PR 数。由提出 PR 的步骤查平台对象及范围。 |
| `childPrTarget`（可选） | 需要子 PR 时可设为 `parent-head`，在平台核对已关联的开放主 PR 后使用它的来源分支作为子 PR 目标。 |

**旧示例的含义。** 双分支示例允许 `feature/search` 从 develop 开工并回到 develop，`hotfix/search` 从 main 开工并回到 main，发布用已有 develop 向 main 提 PR。它不强制 Issue 编号，回灌由项目另行记录。这些路线继续按原配置解释。旧向导的 `branches=stable` 表示主线加长期维护分支。两者都不自动转为模型 B，已有草稿和缺少新字段的策略保留原意。

显式切换模型时，对照原 PROJECT 和策略列出改变的基线、来源、目标和交付义务。只替换已确认失效的选项，保留业务内容、仍有效的答案和在途任务的原约定。核对脚本、模板和实际环境能否执行新路线，记录缺口及处理方式。

**工具边界。** 内置和未声明 `model` 的策略沿用单目标解释。[显式模型](../../supporting-library/examples/git-workspace/README.md)另校验特殊基线、发布清单、有序目标及本次候选。`-ShowRoute` 只解析路线，`-PrWorktree` 不证明回灌完成。按[任务检查入口](../../supporting-library/skills/create-or-reuse-pr/SKILL.md#显式模型)核对各目标的实际集成和恢复证据。GitHub 完善治理默认配套 [Rulesets](../../supporting-library/examples/git-workspace/rulesets.md)，依据采用项目的实际门禁核差异，获准配置后逐目标验证生效。

## 首次取得与调用

在 Windows 上准备 PowerShell、Git 和已选定的 SPE 版本。尚无目标检出时，可用浏览器打开该 SPE 提交的[独立脚本](../../spe-framework-clone-bare.ps1)与策略模板，选择原始文件下载。把脚本放到工程父目录，把采用项目提供的策略正本或已核验的副本放到可读取的位置。脚本可单文件分发。默认策略供 SPE 自用，其他项目显式传入策略。初始化工作区时，脚本将自身所在目录（`$PSScriptRoot`）与策略中的 `workspace` 名称拼成目标工作区根目录。例如，脚本放在 `D:\projects`、`workspace` 为 `product` 时，从任意终端目录调用都定位到 `D:\projects\product`。若把脚本放进目标项目内部，初始化会按该内部目录继续拼接 `product`。要使用原版脚本初始化预期位置，请调用放在目标工作区父目录的脚本副本。

下例的 `product.json` 采用上述双长期分支示例，已替换为项目自己的远端。最后一行查询的是旧示例的发布路线。

```powershell
$entry = 'D:\projects\spe-framework-clone-bare.ps1'
$policy = 'D:\policies\product.json'
& $entry -Policy $policy
& $entry -Policy $policy -Branch feature/search
& $entry -Policy $policy -Branch develop -ShowRoute
```

每次调用先检查退出状态，成功后解析 JSON。默认打开首个长期分支。以双分支示例为例，工作树分别在父目录的 `product/main`、`product/develop`、`product/feature/search`。已有登记时以实际路径为准。返回的 `fetchedBaseline` 只表示本次抓取的基线，重开时可为空；已有远端任务从任务自身的提交检出。按[工作区 Skill](../../supporting-library/skills/manage-git-workspace/SKILL.md)处理占用与用户文件。目标路径已有其他仓库时，报出路径，保留内容并另行选择保留位置。

在开发完成并推送后，将返回的 worktree 路径交给[创建或复用 PR](../../supporting-library/skills/create-or-reuse-pr/SKILL.md)，从实际工作树重新读取候选。
