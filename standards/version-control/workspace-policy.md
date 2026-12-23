# 可选的分支策略与工作区

采用 Git 且需要并行开发的项目，可选择裸仓库加关联工作树。项目将策略 JSON 纳入版本管理，在项目定义记录策略位置、采用的 SPE 完整提交和运行环境。普通检出也可以只使用[提出 PR 的流程](../../supporting-library/skills/create-or-reuse-pr/SKILL.md)。

## 先选定流向

从[单主线模板](../../supporting-library/templates/git/branch-policy.json)或[双长期分支示例](../../supporting-library/examples/git-workspace/two-branches.json)开始。把示例 origin 和工作区名替换为自己的值。工作区脚本与 PR Skill 读取同一份策略；同时需要离线副本时，核对正本版本及文件哈希。

| 字段 | 采用项目填写的内容 |
|---|---|
| `origin`、`workspace` | 仓库的完整 URL 和父目录下的单个文件夹名。使用不含凭据的 HTTPS 或 SSH URI；隔离 Git 试验也可使用 file URI。GitHub PR 需可核对的平台仓库身份。 |
| `longLived` | 已有远端提交的长期分支列表，首项为默认打开的分支。每项使用单层目录名，初始化为每项建立跟踪工作树。 |
| `routes[].name`、`source` | 任务场景名称和区分大小写、整串匹配的 .NET 分支正则。分支按斜杠映射为任务目录，各段使用字母、数字、点、下划线或连字符并以字母或数字开头。命名模式由项目决定。 |
| `action`、`baseline`、`prTarget` | `task` 允许从指定长期分支创建任务；`existing` 复用已列入长期分支的来源（如发布用 develop），其 baseline 填该来源。prTarget 是应合入的长期分支。每个 PR 来源须恰好匹配一条路线。 |
| `requireIssue`、`oneMainPrPerIssue` | 是否要求实际 Issue，是否限制同一 Issue 的开放主 PR 数。由提出 PR 的步骤查平台对象及范围。 |
| `childPrTarget`（可选） | 需要子 PR 时可设为 `parent-head`，在平台核对已关联的开放主 PR 后使用它的来源分支作为子 PR 目标。 |

双分支示例让 feature 从 develop 开工并回到 develop，hotfix 从 main 开工并回到 main，release 用已有 develop 向 main 提 PR。是否需要回灌及其任务由采用项目记录。上游跟踪引用用于同步同名来源分支；PR 目标由路线给出。

## 首次取得与调用

在 Windows 上准备 PowerShell、Git 和已选定的 SPE 版本。尚无目标检出时，可用浏览器打开该 SPE 提交的[独立脚本](../../spe-framework-clone-bare.ps1)与策略模板，选择原始文件下载。把脚本放到工程父目录，把采用项目提供的策略正本或已核验的副本放到可读取的位置。脚本可单文件分发；默认策略供 SPE 自用，其他项目显式传入策略。初始化工作区时，脚本将自身所在目录（`$PSScriptRoot`）与策略中的 `workspace` 名称拼成目标工作区根目录。例如，脚本放在 `D:\projects`、`workspace` 为 `product` 时，从任意终端目录调用都定位到 `D:\projects\product`。若把脚本放进目标项目内部，初始化会按该内部目录继续拼接 `product`；要使用原版脚本初始化预期位置，请调用放在目标工作区父目录的脚本副本。

```powershell
$entry = 'D:\projects\spe-framework-clone-bare.ps1'
$policy = 'D:\policies\product.json'
& $entry -Policy $policy
& $entry -Policy $policy -Branch feature/search
& $entry -Policy $policy -Branch develop -ShowRoute
```

每次调用先检查退出状态，成功后解析 JSON。默认打开首个长期分支。以双分支示例为例，工作树分别在父目录的 `product/main`、`product/develop`、`product/feature/search`。已有登记时以实际路径为准。返回的 `fetchedBaseline` 只表示本次抓取的基线，重开时可为空；已有远端任务从任务自身的提交检出。按[工作区 Skill](../../supporting-library/skills/manage-git-workspace/SKILL.md)处理占用与用户文件。目标路径已有其他仓库时，报出路径，保留内容并另行选择保留位置。

在开发完成并推送后，将返回的 worktree 路径交给[创建或复用 PR](../../supporting-library/skills/create-or-reuse-pr/SKILL.md)，从实际工作树重新读取候选。
