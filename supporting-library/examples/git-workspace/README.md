# 从分支策略到逐目标回读

按[分支策略](../../../standards/version-control/workspace-policy.md)选择采用版本。下面是与本目录同版本的[独立 PowerShell 脚本](../../../spe-framework-clone-bare.ps1)和 [PR 入口](../../skills/create-or-reuse-pr/SKILL.md)的用法。先核对部署副本、策略正本和运行环境。实例文件、观察记录和临时 JSON 留在采用项目获准的位置，公开材料只保留脱敏证据。

从已确认的 PROJECT [生成项目策略并逐目标核实 Rulesets](rulesets.md)。本地 Git 沿用任务记录和实际集成方式。下文的远端 PR 路径仅用于已选择并具备相应能力的项目。

| 入口 | 常规任务 | 发布与热修 |
|---|---|---|
| SPE 内置或未声明 `model` | 按原配置 | [旧双分支示例](two-branches.json)保留 `feature/search`、`hotfix/search` 和已有 develop 发布。沿用原命令。 |
| [github-flow](../../templates/git/branch-policy.json) | 四类编号任务从 main 回 main | 紧急修复走 fix，不能选专用 release 或 hotfix。 |
| [git-flow](git-flow.json) | 四类编号任务从 develop 回 develop | 独立 release 从 develop 开始。hotfix 从发布基线开始。两者先到 main，再回灌 develop。热修还须逐个同步受影响的活动 release。 |

模型与工作树布局分开选择。两个显式示例采用数字任务号，版本段允许字母数字及分隔符点、下划线、连字符。策略的 `source` 仍须唯一匹配。`prTarget` 是主目标，`followUpTargets` 保存有序后续目标，`includeAffectedReleases` 仅用于热修。不要向旧脚本传入新策略并期望它检查新增条件。

## 准备任务和基线

下面采用 Windows、PowerShell 7、Git 和 Node.js 22。把脚本放在工作区父目录，替换示例策略中的 origin 和 workspace。令 `$entry`、`$policy`、`$taskFile`、`$candidateFile`、`$recordFile` 分别指向脚本、项目策略、任务、候选输出和实际观察的完整路径。`$spe` 是已核实的 SPE 版本根目录。以下占位文本仅说明输入位置，不是可用证据。

```json
{
  "origin": "https://github.com/example/product.git",
  "branch": "hotfix/73-timeout",
  "issue": 73,
  "scope": "修复已发布版本的请求超时",
  "baselineRef": "refs/tags/v1.2",
  "baselineOid": "<发布提交>",
  "baselineEvidence": "<发布记录和支持范围>",
  "inventoryEvidence": "<活动版本与实际分支的核对记录>",
  "releases": [
    { "branch": "release/2.0", "issue": 74, "oid": "<当前尖端>", "impact": "affected", "evidence": "<影响依据>" }
  ],
  "head": "<提交后固定的候选>",
  "commitRule": {
    "mode": "conventional",
    "effectiveAfter": "<最后一个沿用旧规则的提交>",
    "decision": "<已接受的生效决定>",
    "extraTypes": ["test", "refactor"]
  }
}
```

- 提交 ID 使用完整小写十六进制值。普通任务和 release 的 `baselineRef` 为对应长期分支的完整 `refs/heads/...` 引用。新建时固定的 `baselineOid` 应与本次抓取结果一致。建树阶段可省略 `head`。不传任务文件新建普通或 release 分支时，记录脚本实际返回的起点。复用原分支时从留存记录找回原基线，不能改用最新尖端。
- 热修建树必须给任务文件。发布起点可用 main、指向发布提交的远端 Tag，或已核实在 main 历史内的完整提交 ID。Tag 须与远端解析结果相符。仍须人工核对该版本的支持范围。候选复核需要本地已有相关对象，缺失时按授权取得后重查。
- 仅热修填写 `inventoryEvidence` 和 `releases`。查全远端 `release/*`，与发布任务核对，每条写明发布任务号、尖端、依据和 `affected`、`unaffected` 或 `inactive`。按同步次序排列。无发布分支时给空数组和查证依据。分支删除、版本完成、候选或影响变化时重读。不要把无法判断的项目标成未受影响。

```powershell
& $entry -Policy $policy -Branch hotfix/73-timeout -Task $taskFile -ShowRoute
if (-not $?) { throw '核实路线与发布基线' }
# 以下一步仅适用于获准建立或接续裸仓工作区时
& $entry -Policy $policy -Branch hotfix/73-timeout -Task $taskFile
if (-not $?) { throw '检查工作区和实际基线' }
```

`-ShowRoute` 只解析路线。未给任务时只显示静态目标。普通克隆按[工作区步骤](../../skills/manage-git-workspace/SKILL.md)从核实的提交建立或接续任务分支。两种布局均将实际检出根目录给 `$worktree`。执行前核对策略版本与审查依据一致。

### 稳定修复与发布入站

仅显式 Git Flow 支持稳定修复。仍使用已采用的普通 fix 策略和独立修复 Issue。在任务文件中保留 origin、提交规则和真实修复范围，按下例固定唯一获准的活动发布。普通 fix 仍从 develop 回 develop。

```json
{
  "model": "git-flow", "branch": "fix/75-timeout", "issue": 75, "scope": "限制超时",
  "baselineRef": "refs/heads/release/2.0", "baselineOid": "<发布尖端>", "baselineEvidence": "<实际引用>",
  "stabilization": {
    "branch": "release/2.0", "issue": 74, "scope": "报表发布", "status": "active",
    "tip": "<发布尖端>", "evidence": "<该修复归属本次发布的决定>"
  }
}
```

1. 按上例把命令中的分支改为 `fix/75-timeout`。从准确发布尖端分出，独立核对变更范围，禁止合入主线历史。提交关联修复 Issue，不能提前关单。保存已推送版本的 `-PrWorktree` 输出，路线为 `stabilization`，唯一目标和基线均为该发布。发布尖端变化时停下重核。
2. 在修复任务的观察中独立回读 `stabilization` 各字段，补上修复的 `fixIssue`、`fixScope`。查实目标保护和必需检查。合入后用留存候选核对原 base 和新结果，按下文保留 step、内容验证和发布重验。热修仍从发布基线先到 main，再到 develop，再按序同步受影响版本。此时任务和观察的对应 releases 条目都记录发布范围 `scope`。
3. 发布方在 `pulls` 保留完整检索，包括入站、出站及已关闭项。其他目标的无关记录不抵扣义务。未合并关闭的入站写明 `disposition`。开放、未处置、来源冲突、重复或缺证时暂停。每个合入发布的 PR 对应观察中一个 `inbound` 数组项，给出 PR 的 `number` 和来源任务关单复核时保存的完整 `task`、`candidate`、`record`，含同一 PR 回执、实际门禁、运行、合入结果及有序依赖。独立核对同仓身份和真实可达性。
4. 每项另附 `revalidation`，记录发布的 issue、scope、当前 tip、实际入站提交 result，以及在该尖端核对内容并重新验收的 evidence。尖端变化须更新重验及发布候选，旧证据另存。入站不算作子 PR 或发布自身的 main、develop 结果。按下文分别检查来源任务提交及发布历史，真实同步合并可按已核实的第二父提交记录例外。

核对同仓同号 PR 的双方引用、任务、范围、提交及合入事实。列表可省略与状态和合入时间一致的 `merged`。保存早期开放快照和实际合入回执，分清测试合并与最终结果。已开发布 PR 在入站后按新尖端重验，实际合入不得早于所含入站。依赖前序合入的 PR 在前序完成后才创建。保留实际 `created_at`、`merged_at`，缺失时独立查证顺序。发布状态在收尾时另核。

稳定修复与热修入站均须有生效保护和真实必需检查，不能带 `parentNumber`。按同仓来源、准确提交和实际目标比对已合入记录。不能靠改写 Issue 或范围另开 PR 或改报等价覆盖。共享 main 转送也须排除开放冲突。已处置的关闭记录、无关旧合入和按下文明确留存的归档分开核对。

## 检查提交

在任务文件中固定 `head`。按[提交规范](../../../standards/version-control/README.md#任务与提交命名)从项目采用记录取得 `commitRule`，不得从希望通过的候选反推生效点。

```powershell
node "$spe/supporting-library/automation/check-commits.mjs" $worktree $taskFile
if ($LASTEXITCODE) { throw '逐笔核对提交范围、关联和生效决定' }
```

此命令只读本地 Git。检查 `baselineOid..head`，要求准确根、分支、历史和候选。显式采用 `conventional` 时排除 `effectiveAfter` 及其可达历史，默认支持 feat、fix、docs、chore。核对标题结构、破坏性变更标记与任务引用，类型语义、实际差异和引用真实性另审。发布或热修提交不应提前关闭任务。明确豁免的平台合并或同步合并放在 `commitRule.exceptions`，逐项提供 `oid`、`kind`（`platform-merge` 或 `sync-merge`）和 `evidence`。只有真实多父提交可用该例外。

例外只接受双父合并。同步合并带入已核实的其他任务时，可在该条 `sync-merge` 记录中提供独立核实的第二父提交 `incomingOid`。仅将第二父独有的提交标为 imported，原任务提交仍逐项检查。格式例外不豁免发布或热修合并消息的提前关单检查。

Git Flow 发布通过平台双父合并接收了独立稳定修复时，使用下节交付检查的同一份策略原文件、发布任务、当前候选和完整观察，显式检查入站归属。逐笔保留发布任务的 `platform-merge` 例外，不填 `incomingOid`，不得改报同步。普通调用不会推断归属。

```powershell
node "$spe/supporting-library/automation/check-commits.mjs" $worktree $taskFile --release-inbound $policy $candidateFile $recordFile
if ($LASTEXITCODE) { throw '停下核对发布历史、修复归属与交付证据' }
```

保留上文 `inbound` 各项的修复关单前快照及当前发布 `revalidation`。修复的 `task.commitRule` 取自当时逐笔检查的采用记录。快照未附此项时，按同仓、分支、Issue、范围、基线、尖端和稳定修复归属核对原修复任务，只在独立输入副本中补回原值并留存出处。缺证停查，不改生效点、旧快照或实际关单状态。

工具先重验完整交付，再从发布切点沿第一父核对合入。两父须依次为修复分出时的发布尖端和修复头，合入内容树须与修复头一致。两方约定均须覆盖修复范围。第二父独有的线性提交逐笔按修复约定和修复 Issue 检查，输出 `reference`、`pull`、`merge`。发布自己的提交仍按发布 Issue 检查，双方及合入均检查提前关单。真实平台回执、采用决定和验收依据仍需独立核实。

此入口的例外仅限发布第一父链。同步可带入外部历史，不能再把其中的合并列为发布例外，或跳过发布及修复提交。存在 `info/grafts` 或设置了 `GIT_GRAFT_FILE` 时停查并保留现场。交付检查按已知合入结果与下一合入基线的对应关系核对 `merged_at`，本地提交检查还按第一父链核对入站先后。允许同一时刻，不以列表顺序、提交日期或 PR 早建推定倒序。

独立 release 在已记录的 develop 切出点尚无稳定提交时，须有 `baselineRef=refs/heads/develop`、`baselineEvidence` 和准确相等的 `baselineOid`、`head`。此时返回空 commits 和 `formatStatus=not-applicable`。仍要从发布记录取得上次发布提交，逐笔核对它至切出点的变更、原任务与采用时的提交约定。再对准确目标和来源执行 `git log <目标>..<来源>`、`git diff <目标>...<来源>` 并核对平台实际差异。提出或复用该发布的 PR 前，在对应目标的 `diff` 中记录实测 `base`、`head` 和非空差异依据 `evidence`。没有差异时停止提议，回灌已有覆盖的按等价路径核验。

SPE 自身在新约定生效前用 `legacy`，给 `decision` 并省略 `effectiveAfter`，按现行任务类型与标题核对。自定义旧项目保持原约定。仅本地提交检查可省略 origin，以 `localId` 替代 issue，例如 `TASK-42` 对应 `fix/TASK-42-timeout` 和 `Refs: TASK-42`。退出码 0 表示所选范围未检出格式问题，1 表示存在不符合项，2 表示范围或输入待核实。

## 选择本次目标

提交与推送各自先核对授权。下例在来源已推送后执行。令 `$target` 取当前待核目标，如 main、develop 或已确认受影响的 release/2.0。改变目标时重新生成候选。

```powershell
$json = & $entry -Policy $policy -PrWorktree $worktree -Task $taskFile -Target $target
if (-not $?) { throw '重新核实来源、远端目标及发布清单' }
$json | Set-Content -Encoding utf8 -LiteralPath $candidateFile
node "$spe/supporting-library/skills/create-or-reuse-pr/scripts/check-delivery.mjs" $policy $taskFile $candidateFile $recordFile
if ($LASTEXITCODE) { throw '保留现场，查明缺证步骤' }
```

`-PrWorktree` 核实实际来源、远端同名分支、基线祖先关系及选定目标尖端，热修另核远端发布清单。它输出 `target`、`targetOid`、有序 `targets`、主目标及策略文件 SHA-256。可选目标不代表依赖已满足。保留原来源和已核实的候选，直至完成回灌与恢复点核验。

## 准备逐目标观察

[任务检查器](../../skills/create-or-reuse-pr/scripts/check-delivery.mjs)离线比较四份输入。它处理同仓库、具名 Issue 的 PR，不能访问平台或验证证据出处。按[协作标准](../../../standards/collaboration/README.md)独立采集 `recordFile`。可对照[受控用例](../../../tests/pr-readiness.test.mjs)中的 `deliveryFixture` 查看完整结构。示例使用模拟数据，正式记录须指向真实对象。

| 观察字段 | 来源和约束 |
|---|---|
| `repository`、`issue`、`issueTitle`、`issueState`、`scope` | 主机/组织/仓库、数字任务号、真实标题、开放状态 open 和本次覆盖范围。任务类型取原分支前缀，本示例约定发布和热修分别用 release、hotfix。 |
| `policyHash`、`branch`、`head`、`baselineOid` | 采用策略原始字节的小写 SHA-256、原始任务来源、准确候选与任务起点。 |
| `refs`、`retention` | refs 以完整引用名映射实测提交，含来源、各目标和恢复点。retention 按来源分支列出恢复引用 ref、原尖端 oid 和 evidence。同名来源有多个尖端时给记录数组，每个尖端都须有可回读的引用。关单前重查。 |
| `releases`、`inventoryEvidence` | 热修时按发布分支名映射独立回读的 issue、oid、impact、evidence，并附清单依据。 |
| `searchEvidence`、`pulls` | 分页查重依据及相关 PR 清单。保留 REST 身份、state、head、base、merged_at 和 merge_commit_sha，补入经核对的 issue、scope、link、closingIssues。列表可省略 merged，若返回则须与状态和合并时间一致。开放 PR 可有测试合并 SHA，未合并时 merged_at 为 null。仅关闭未合并项用 disposition 说明处置。 |
| `proposal` | 无可复用 PR 时给拟提交的 title、body、link 和 closingIssues。示例标题为 `hotfix: 修复请求超时 (#73)`。待最终回读的任务使用 reference 普通关联，关闭清单须为空。 |
| `targets` | 按实际目标分支名映射当前 tip、gate 和已完成步骤 step。待处理目标省略 step。 |

每个 gate 记录 repository、target、version、evidence、实际 protection（active 或 none）、minApprovals、requireResolvedThreads、route 和 checks。checks 逐项列出必需名称 name 和来源 source。查实无保护时提供项目对缺口的决定 gapDecision，确无适用检查时说明 noCiReason。读取失败保留未知，不能按无保护或无检查处理。

每个 step 保存以下记录。

1. 固定 issue、scope、policyHash、branch、head、target、实际 source 与 sourceOid、当前 tip、gateVersion。dependencies 按序列出所有前置结果提交，首步为空数组。另附 reviewEvidence、acceptanceEvidence、retentionEvidence。活动 release 还需 revalidation。
2. 保存合并前的 [policy 和 snapshot](../github-review/README.md)，其中 tasks 关联完整的 `主机/组织/仓库#编号`，用普通引用。每条实际检查补充 target、event、workflow 和 run。需核实目标上确实执行且成功，不能借用其他分支的通过记录。
3. result 给出 method、实际 oid、contentEvidence 和 reachabilityEvidence。merge 记录有序 parents，squash 记录 parent 与 comparison，rebase 或 cherry-pick 记录 comparison 及逐项 from、to 的 mapping。后续目标已有等价内容且无需 PR 时用 equivalent，另给 comparison、verification 和当前目标的 runs，省略该步的 PR 与合并前快照。
4. 默认复用原来源。确需另用主线结果或隔离分支时，任务文件的 transfers 以目标名映射 ref、sha、originalHead、主目标 result 及差异核对 evidence。主线来源只接受准确的主交付结果，隔离分支按同一任务号命名。另查其工作树及已推送版本，排除无关内容。
5. 发布和热修收尾时在观察顶层给 publication 的 version、对应主线结果 oid 和实际状态依据 evidence。逐目标重新检查内容、当前规则和保留位置。仅在缺口都补齐后进入关单复核。

按 [PR 入口的输出说明](../../skills/create-or-reuse-pr/SKILL.md#显式模型)处理。检查结果只针对所给输入，外部审批、真实运行、验收、发布与清理分别留证。

### 核对运行与 PR 关系

PR 快照和等价修复的 `runs` 均按 name、source、准确 oid 唯一匹配必需检查。发布入站须核实 pull_request 或相应队列的 merge_group。等价修复须有当前目标 tip 上实际执行的可信检查，不得借用 PR 运行或以无检查为由推断通过。给出实际 target、event、workflow、run 和 SUCCESS 状态。run 使用规范运行地址或提供方内唯一的运行标识，同次运行的不同检查沿用同一标识。一次运行的工作流、事件、目标和候选须一致，pull_request 还要对应同一 PR 及其两端。重复、矛盾或缺证时重新回读。来源与目标尖端相同也须核实覆盖，不能直接新建或复用 PR。

显式单主线允许 `parent-head` 时，按 [PR 入口](../../skills/create-or-reuse-pr/SKILL.md)核实开放父子 PR。主任务的 pulls 保留已合入的子 PR 和主 PR。核对同仓库、任务号、范围、标题和分支，子 PR 目标必须是主 PR 的实际来源。如记录 `parentNumber`，须对应主 PR 编号。子 PR 结果之后主分支又有提交时，在子 PR 的 `parentIntegration` 提供主 PR 编号 number、当前主 PR 尖端 head、子 PR 合入结果 result 和仍含该结果的 evidence。未完成的子 PR 先单独处理。

### 发布状态变化后的接续

热修按最新清单重算 targets、transfers、picks 与步骤依赖。refs 中所有 `refs/heads/release/*` 都须符合清单，包括未受影响和已结束的分支。删除分支后保留历史观察，与当前引用分开。已完成的原始记录另存，不能覆盖。

- 在观察的 `releaseHistory` 数组按原顺序保存退出当前义务的发布记录。每项保留原 `release`（branch、issue、oid、impact 为 affected、evidence）、状态变化依据 `evidence`、原目标整行 `row`（含 tip、gate、step 及适用的 resultCommits）。如使用补充来源或挑拣，另存该目标原 `transfer`、`picks`。
- 已合并 PR 原样保留在 pulls，以归档项的 `number` 对应。原等价步骤无 PR，省略 number。若仅存已合并回执且无现行义务，保留 release、evidence、number 和适用的 transfer，省略 row。此时只能核对回执身份，不能作为步骤结果或后续依赖。
- 历史步骤按原尖端复核门禁、来源、主线和开发线结果及此前发布依赖，关单前重查恢复点。历史不计入当前 completed。同名分支重新启用时，按实际发布任务和最新尖端另核当前义务。同一发布任务仍受影响时，先复核旧交付，不能仅凭归档再开 PR。

### 复核 rebase 与 cherry-pick

从 Git 分别回读两段线性历史，按从旧到新的顺序保存每笔提交的 `oid`、唯一父提交 `parent` 和补丁标识 `patchId`。不要从待核的 mapping 反填历史。

- 在对应 PR 的 `sourceCommits` 中记录任务基线之后至准确来源尖端的完整提交链。使用补充来源时，以 `transfers` 对应条目的 `baselineOid` 为起点并保留该来源尖端。
- 在 `targets` 对应目标的 `resultCommits` 中记录合并前 base 之后至实际结果的完整提交链。逐项比对 mapping 的 from、to、顺序和补丁。rebase 默认覆盖全部来源提交。
- 只挑拣部分提交或调整顺序时，在任务文件的 `picks` 下按目标名记录准确 `sourceOid`、按批准顺序排列的 `commits` 和选取依据 `evidence`。说明其余提交的去向。未指定时按完整来源顺序核对。

可用 `git rev-list --reverse <起点>..<尖端>` 列出范围，核实父关系后，用相同参数逐笔执行 `git show --format= --patch <提交> | git patch-id --stable`，取首列。离线检查只核对所给记录的一致性。仍须独立复核引用可达性、实际差异、冲突调整、遗漏及目标上的验证结果。补丁标识相同不能证明语义等价。非线性历史、补丁变化或证据不足时保留阻塞，交由独审核实，禁止改填观察值。
