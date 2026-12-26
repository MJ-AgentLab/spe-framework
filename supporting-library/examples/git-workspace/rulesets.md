# 从 PROJECT 核对 GitHub Rulesets

按[对话启动指南](../../skills/bootstrap-project/SKILL.md)确认项目选择。[离线入口](../../skills/bootstrap-project/scripts/rulesets.mjs)只读文件并向标准输出生成 JSON。它不联网、不授予权限。按下表选择适用步骤。

| 采用范围 | 路径 |
|---|---|
| 本地 Git | 按[分支模型](../../../standards/version-control/workspace-policy.md)记录本地基线、任务编号、集成和验证。无需远端或平台策略。 |
| 沿用原策略 | 保留原版本、门禁和任务记录。显式升级后才使用新策略。 |
| GitHub 基础治理 | 可生成分支策略。保留现有保护，不默认配置 Rulesets。 |
| GitHub 完善治理 | 默认配套 Rulesets。模型 A 核 main，模型 B 核 main、develop 和适用的每条 release。生成、授权、配置、验证分别留证。 |

## 1. 固定项目决定

在采用项目的 PROJECT.md 工程治理部分保留唯一的“治理参数”行，补入“仓库策略”行。两行均为行内 JSON。下面是模拟的单主线例子，仓库、要求与运行均为示例。真实值来自采用项目，禁止复制 SPE 的检查名、应用编号或规则。每个字段在正文独占一行。围栏代码块、HTML 注释与代码示例中的字段不计，正文重复或边界不明时先核实。

```markdown
**治理参数**　`{"hosting":"github","governance":"full","model":"github-flow","issues":"yes","pullRequests":"yes","ci":"yes","requiredChecks":"yes","mergeMethod":"merge"}`
**仓库策略**　`{"repository":"github.com/example/ledger","workspace":"ledger","targets":{"main":{"approvals":1,"checks":[{"context":"ledger-test","integration_id":123,"event":"pull_request","workflow":"build@1"}]}}}`
```

- 核对项目正文与两行一致。去除草稿标记与续写提示，取得对准确文件的确认，独立保存版本、决定和字节 SHA-256。仅建议、未决或旧版本无此字段时，先沿原文确认差异。模型 B 用 `git-flow`，targets 逐名列出 `main`、`develop`、例如 `release/2` 的适用分支。结合发布任务复核增减，发生变化时更新采用依据。
- GitHub 项目明确 issues、pullRequests、ci 的 yes/no。启用 PR 才填 mergeMethod 和每个目标的 approvals。沿用实际合并约定，默认优先 merge commit，入口不更改仓库合并设置。PR 和 CI 同时启用才填 requiredChecks。选 yes 时，每个目标按实测填唯一的检查名、可信 GitHub App ID、事件和工作流依据。实际工作流尚未运行时先补测，必要时另行确认补充后的 PROJECT。
- 关闭 PR 时写明本地集成和独审路径。无 CI 或仅用反馈检查时保留适用保护，各目标用 `"checks":[]` 和非空 `"reason"` 说明依据。没有 PR 时也省略 approvals。项目仍要求强制检查却缺入口时停止，不能自行改为反馈或关闭 CI。

下例使用 PowerShell 7、Node.js 22 和已核实的 SPE 检出。实例文件全部放在获准的采用项目位置。令 `$project` 为确认版正本，`$hash` 为从接受记录取得的小写 SHA-256。各输出文件使用新的受控路径，检查退出码后才保存，禁止覆盖原策略。

```powershell
$entry = Join-Path $spe 'supporting-library/skills/bootstrap-project/scripts/rulesets.mjs'
$policyText = node $entry policy $project $hash
if ($LASTEXITCODE) { throw '核对确认版本与采用模型' }
$policyText | Out-File -LiteralPath $policy -Encoding utf8NoBOM -NoClobber -ErrorAction Stop
```

对照[单主线模板](../../templates/git/branch-policy.json)或[双主线示例](git-flow.json)，此入口生成 github.com HTTPS 仓库的同版分支策略。已有策略先核差异，保持旧约定直至明确升级。仅在选用相应能力时运行[工作区和 PR 入口](README.md)。未用 Issue 时保留真实任务编号，不能向需要数字 Issue 的检查器传入虚构身份。关闭 PR 时不要执行 PR 步骤。仅本地、基础治理或沿用旧策略可用 `node $entry plan $project $hash` 查看不适用原因。

## 2. 独立盘点规则和实际保护

先查[套餐、权限与规则叠加](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)。以下是正常只读入口，须在实际项目核实身份和读取范围后执行。令 `$repo` 取目标的 `owner/repo`，`$branch` 为一个实测目标名。按 [GitHub Rules REST API](https://docs.github.com/en/rest/repos/rules) 分页查全每个目标。每次失败均先核实原因，禁止把无权读取当成空清单。

```powershell
$base = "repos/$repo"
$ref = [Uri]::EscapeDataString($branch)
gh api --hostname github.com --method GET $base
if ($LASTEXITCODE) { throw '核对仓库和身份' }
gh api --hostname github.com --method GET --paginate "$base/branches?per_page=100"
if ($LASTEXITCODE) { throw '分支清单未核实' }
gh api --hostname github.com --method GET --paginate "$base/rulesets?includes_parents=true&targets=branch&per_page=100"
if ($LASTEXITCODE) { throw '规则清单未核实' }
# 对每个实际规则集编号 $id 读取详情
gh api --hostname github.com --method GET "$base/rulesets/${id}?includes_parents=true"
if ($LASTEXITCODE) { throw '规则详情未核实' }
gh api --hostname github.com --method GET --paginate "$base/rules/branches/${ref}?per_page=100"
if ($LASTEXITCODE) { throw '生效规则未核实' }
gh api --hostname github.com --method GET "$base/branches/$ref/protection"
if ($LASTEXITCODE) { throw '另核经典保护是否存在及读取权限' }
```

对照[经典分支保护](https://docs.github.com/en/rest/branches/branch-protection)、例外和实际可合并性。[检查运行](https://docs.github.com/en/rest/checks/runs)由准确 PR、提交及相关工作流独立回读。核实事件、分支过滤、来源应用、检查名及运行链接。相同名称或 main 上的绿灯不能证明另一目标。只在本地整理统一结构的观察，保存完整原始响应及脱敏索引。

以下为 `$before` 的模拟输入。后续每次重新采集使用新的 observation，保留独立读数和证据索引。禁止根据预期反填实测值。检查、合并方式等集合仅排列变化不算漂移，重复或含义变化需核实。Git 父提交的顺序必须保留。

```json
{
  "repository": "github.com/example/ledger", "observation": "read-1",
  "entitlement": "supported", "read": "complete", "write": "allowed",
  "accessEvidence": "plan and role", "operation": "settled",
  "defaultBranch": "main", "mergeMethods": ["merge"],
  "refs": {"main": "1111111111111111111111111111111111111111"},
  "releases": {}, "inventoryEvidence": "all pages and release survey", "inventory": [],
  "targets": {
    "main": {
      "tip": "1111111111111111111111111111111111111111",
      "evidence": "active rules by branch", "effective": [],
      "classic": null, "classicEvidence": "independently verified none",
      "candidate": {
        "pr": 17, "head": "2222222222222222222222222222222222222222",
        "base": "1111111111111111111111111111111111111111",
        "oid": "2222222222222222222222222222222222222222"
      },
      "runs": [{
        "context": "ledger-test", "integration_id": 123, "event": "pull_request",
        "workflow": "build@1", "run": "run-17", "target": "main", "pr": 17,
        "head": "2222222222222222222222222222222222222222",
        "base": "1111111111111111111111111111111111111111",
        "oid": "2222222222222222222222222222222222222222", "conclusion": "success"
      }]
    }
  }
}
```

- 记录实际套餐支持、完整读取、管理写入能力及判断依据。write 表示实际能力，另核具名授权。仅在前次写入结果已查明时使用 settled。refs 按分支名记录完整尖端。模型 B 的 releases 按全部实际 release 名称记录 tip、status（applicable、inactive、excluded）和 evidence。适用目标必须与 PROJECT、targets 一致。
- inventory 保留分支规则集详情（含上级来源、id、name、target、source_type、source、enforcement、conditions、bypass_actors、rules）。effective 保留该分支实际生效项（ruleset_id、ruleset_source_type、ruleset_source、type 和适用的 parameters）。classic 为该分支原经典保护对象，另有确证无保护时才用 null。规则列表不证明某分支已受保护，生效查询也不证明分支真实存在。
- 有必需检查时每个目标提供当前 candidate 及 runs，被检 oid 为 head 或实测测试合并提交，后者另存有序 parents 数组（base、head）。同一次运行的多个检查沿用同一规范 run 标识。保留工作流版本、触发与通过证据，按目标重新读数。离线入口核对直接 PR 事件和可信应用，合并队列、其他事件、复杂匹配和绕过例外等未覆盖条件须另核，保留阻塞。
- 跨目标和前后观察核对同一 run 的事件、工作流、目标、PR 与候选，同一提交只能有一组有序父项。同一 head 可以送往不同目标。`verify` 允许同一候选有独立可核的新运行，`prepare` 前运行变化须重新核差异和授权。

### 首次保护和补证

仅当 Git Flow 新适用的具体 release 还没有真实入站 PR，且已确认 Issue、PR、CI 和必需检查时，按以下步骤分开记录配置和运行。已有失败、历史不明、缺工作流入口或发生漂移时停止复核，禁止删掉观察改报首次。

1. 在 PROJECT 的仓库策略中增加 `firstRelease`，写明 target（如 `release/2.0`）、tip、发布 issue、scope 和 decision。对应目标的每条 checks 增加实际工作流版本 `revision`（完整提交 ID）。核实目标上的触发条件、工作流文件和可信 App。保留全部目标、原保护和完整期望检查。
2. 在 releases 的该条 applicable 记录补上同一 issue、scope。观察顶层 `firstRelease` 给出相同的 target、tip、issue、scope，另附新发布的 historyEvidence 和逐项 workflows。每项独立记录 context、integration_id、workflow、event（pull_request）、revision、实际 target、base（该 tip）和核实触发范围的 evidence。
3. 经查全确认没有入站 PR 的目标行，仅用 `"noPull":{"target":"release/2.0","tip":"<准确尖端>","pulls":[],"searchEvidence":"<检索依据>"}` 替代 candidate、runs 和 inbound。无本次 PR 的其他目标只能复核已生效的完整保护。仅新发布目标可按第 3、4 节授权补齐差异。配置后先保留独立回读。此时 `plan` 或 `verify` 返回 `protected-pending-ci`（退出 2），仍欠实际检查，禁止放行集成。
4. 首个合法入站 PR 出现后另取观察。该行去掉 noPull，给出真实 candidate、带 revision 的 runs 和 `inbound` 对象。用[稳定修复或有序热修](README.md#稳定修复与发布入站)的 task、candidate、record 三份输入核实同一开放 PR、base、head、被检提交及适用的有序双亲。gate 的 checks 按 context 和 `app:<integration_id>` 对应，须要求解决讨论，批准数不得低于项目和生效保护的较高值。
5. 用已生效的保护观察与新观察执行 `verify`。引用、策略或候选漂移时先重核，按需重新 `plan`（`release-ci-observed`）再独立回读。`release-ci-verified` 仅核实该目标该候选的运行，`protectionOnly` 中的目标只核实了保护。不得据此认定全局检查、合并或发布成功。后续按常规逐目标核验。

首次配置时无需虚构尚未建立的来源。实际推送后重新盘点完整 refs，纳入同仓开放 PR 的实际来源及准确 head，包括获准的转送。建立新比较基线后独立重读，禁止回填旧观察。检索中存在同一目标尖端的开放 PR 时不能填 noPull。检查测试合并时，开放 PR 已返回的 `merge_commit_sha` 须与被检提交一致，核对有序父项及前序提交关系。只检 head 时按真实 head 核实。

热修的现行 releases 须与平台全部 release 分支逐一对应，核对尖端、任务、范围和活动状态。适用保护的活动版本也可能不受热修影响。旧归档使用旧尖端。逐目标核对入站与前序交付的实际保护、批准下限、讨论解决和可信检查。PR 运行须对应本次 PR、工作流和受检提交，等价覆盖另核目标尖端。历史门禁或回执存在实质差异时保留原始快照，暂停并核实过渡依据。

## 3. 比对与授权

```powershell
$report = node $entry plan $project $hash $policy $before
if ($LASTEXITCODE) { throw '保留缺口，核实权限、目标、检查及规则' }
$report
```

按目标比较 expected、active、classic 和 change。预期限制删除和强推，适用时要求 PR、项目批准数、解决讨论和严格的指定来源检查。先确认既有门禁、分支退役及恢复路径。reuse 表示现有保护满足所列要求，跳过配置并复验。needs-authorization 只列出可叠加的缺项，已有保护继续保留。同名碰撞、策略冲突、未知限制或可能削弱保护时先查明差异。

一次只处理一个目标。在独立授权记录中核实仓库、目标、环境、准确请求、执行人、时限及恢复位置。将批准依据整理为 `$auth` JSON，包含 action（create）、target、报告原样的 binding 对象、该行 changeHash、授权方 authority、依据 evidence 和恢复依据 recovery。授权范围须实际覆盖当前操作，填写参数不能代替批准。

在写入前再次按第 2 节取得 `$fresh`。漂移时停在首个变化项，重新核差异、恢复点及授权。每次新增后重新盘点，禁止批量重放旧授权。

```powershell
$payload = node $entry prepare $project $hash $policy $before $fresh $auth
if ($LASTEXITCODE) { throw '暂停配置，回读差异和授权' }
$payload | Out-File -LiteralPath $request -Encoding utf8NoBOM -NoClobber -ErrorAction Stop
```

## 4. 经授权配置与回读

**以下命令实际写入平台。** 仅在采用项目的授权范围内由有权执行者使用。对照 `binding.repository` 再核实际主机、账号及 `$repo`，核实请求文件与受审 change 内容一致、只含目标分支缺项且无例外。按[正常 CLI 入口](https://cli.github.com/manual/gh_api)仅创建一个新规则集，保存返回的实际编号及回执。不得自动覆盖、停用或删除已有规则。

```powershell
gh api --hostname github.com --method POST "repos/$repo/rulesets" --input $request
if ($LASTEXITCODE) { throw '先回读实际规则和结果，禁止自动重试' }
```

拒绝时停止并记录原因。超时或结果不明时先查全规则集、目标生效规则和实际变更，核实是否已创建。保留旧保护和恢复依据，恢复操作另核授权。逐项比对写入回执、实际编号及目标，不能用成功响应替代生效证据。

按第 2 节取得 `$after`。用相应配置前的观察和最新读数逐目标复核。仍有目标待配置时保留未完成，按最新观察从第 3 节接续。目标、候选或原规则变化时先调查，再重建比较基线，保留全程历史。

```powershell
node $entry verify $project $hash $policy $before $after
if ($LASTEXITCODE) { throw '初始化未完成，核对实际差异及余项' }
```

matched-readback 仅说明输入中的保护和检查符合预期。独立复核权限、证据来源、实际生效范围、适用的失败与修复及原保护保留情况。缺套餐、权限、必要检查入口或验证证据时标记初始化未完成，写明责任人和恢复条件。真实操作与模拟验证分别记录，按[启动步骤](../../../EXECUTION_HANDBOOK.md#1-新项目启动project-bootstrap)交接。
