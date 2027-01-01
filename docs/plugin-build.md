# SPE 维护者手册 · 正式插件制品

本手册仅供 SPE Framework 仓库使用。[源码发布](PROJECT.md#github-release)和插件交接分别记录结果。采用项目从[取件与调用](plugin-bootstrap.md)开始，无需构建。[SPD #53](https://github.com/MJ-AgentLab/spe-framework/issues/53) 独立沿用 SPE 专属留存方式。市场登记、发行和安装由 [#310](https://github.com/MJ-AgentLab/mj-agentlab-marketplace/issues/310) 跟踪。

## 版本与交接边界

ARG 沿用 PSA 0.2.0 的[原位取件](ENGINEERING_ASSETS.md#spe-正式插件)独立验证记录。SPD 0.3.1 沿用专属版本目录、同级回执和原提交的独立验证器。两版均不含 ARG 扩展，保留原件与验收依据，不补写外层清单，不重建或重发同版。

## PAG 离线候选

历史 PAG 双入口候选 `0.0.0-pag.offline` 仅作隔离验证，沿用[原验收限制](../plans/PAG-project-adoption-governance/ACCEPTANCE.md)，不安装、不发布、不转作正式包。

## SPR 双入口交付

按 [SPR 验收清单](../plans/SPR-plugin-release/ACCEPTANCE.md) 核对 0.5.0。只允许 `bootstrap-project` 和 `project-adoption` 两个显式入口。分别检查正文、调用策略与必读流程，验证初始化补缺和存量采用预览。候选仅在隔离根模拟封存复读。正式留存须另获授权，使用原生 `spc-v1`，禁止降级。

旧 SPD 取件须使用[原提交的验证器](https://github.com/MJ-AgentLab/spe-framework/blob/29368cfc799f956d9dfd79a88daa8968e0e3057d/supporting-library/automation/verify-spe-plugin.mjs)和验收依据，不能使用当前双入口验证器。

## 锁定输入

1. 按获准版本的验收清单（[SPR 0.5.0](../plans/SPR-plugin-release/ACCEPTANCE.md)）核对仓库、合并结果、CI、独立审验和本次授权。正式构建只用已接受且远端 `main` 包含的合入提交。将该记录的完整 SHA 赋给 `$commit`。候选检查另用获准的候选 SHA 和隔离目录，不能转作正式包。
2. 在该提交读取 [`plugin.version`](../supporting-library/automation/verify-spe-plugin.mjs)，这是插件版本的唯一来源。源码版本另读 PROJECT。两者分别核定，上次交付版本均为 0.4.0，沿用[原验收清单](https://github.com/MJ-AgentLab/spe-framework/blob/6ceba3ec9ffdd81cbd6f0dee8901ee53d2bf59ae/plans/SPR-plugin-release/ACCEPTANCE.md)和[原验证器](https://github.com/MJ-AgentLab/spe-framework/blob/6ceba3ec9ffdd81cbd6f0dee8901ee53d2bf59ae/supporting-library/automation/verify-spe-plugin.mjs)取件。核对历史回执、输出和正式目录均无同版占用。保留 SPC 0.1.0、ERA 0.1.1、PSA 0.2.0、SPD 0.3.0、0.3.1 及各自的验证器、回执与原验收材料。内容变化另定新版。
3. 核对[根级决定](PROJECT.md#工程资产中心eac)和[写入条件](ENGINEERING_ASSETS.md#每次新写前)。确认适用的制品绑定及本次操作、来源和材料批准。按根内全部占用、完整包、回执、暂存、核验副本和实际分配空间计算峰值，逐卷核余量。容量未知、超配额或侵占磁盘保留量时停止。

### 正式构建前核定

沿用[项目的构建选择](PROJECT.md#插件构建)和[交接规则](../standards/execution/README.md#构建与制品交接)。用原任务核准的完整提交、源码版本和目标插件版本分别设置 `$commit`、`$sourceVersion`、`$pluginVersion`。预期值不能从待构建工作树反填。先核对远端包含关系、接受依据及同版占用，再在干净的同提交工作树执行下列只读核对。任何一项不符都停在构建前。

```powershell
$ErrorActionPreference = 'Stop'
$head = git rev-parse --verify HEAD
if ($LASTEXITCODE -ne 0 -or $commit -cnotmatch '^[0-9a-f]{40}$' -or $head -cne $commit) { throw '提交不符' }
$changes = git status --porcelain
if ($LASTEXITCODE -ne 0 -or $changes) { throw '工作树未核净' }
$project = git show "${commit}:docs/PROJECT.md"
if ($LASTEXITCODE -ne 0) { throw '无法读取源码版本正本' }
$rows = @($project | Where-Object { $_ -match '^\|\s*源码版本\s*\|' })
if ($rows.Count -ne 1 -or $rows[0] -notmatch '^\|\s*源码版本\s*\|\s*`([^`]+)`\s*\|$' -or $Matches[1] -cne $sourceVersion) { throw '源码版本缺失、重复或不符' }
$actual = node --input-type=module -e "import {plugin} from './supporting-library/automation/verify-spe-plugin.mjs'; console.log(plugin.version)"
if ($LASTEXITCODE -ne 0 -or !$actual -or $actual -cne $pluginVersion) { throw '目标插件版本不符' }
```

在同一任务中记录两处版本来源、接受提交、目标 `spe-framework/<插件版本>` 和验收引用。只读核对通过不代表取得构建授权。切换提交、版本、输入或工作树后重新核定。

## 在树外构建一次

候选检查只在独立目录使用候选 SHA，跳过正式留存与发行。正式构建须先完成上节核定。执行前查明是否已有成功或结果不明的构建。已覆盖本次条件的结果优先复用。

在该提交的干净 SPE 工作树根使用 Git、Node.js 22 和同版[构建器](../supporting-library/automation/build-spe-plugin.mjs)。把 `$stagingParent` 设为已核准的本地暂存父目录，位于 EAC、所有仓库和工作树之外。裸仓容器的 `.git` 会被构建器识别，不能直接输出到其中的 EAC。保持原有检查。

```powershell
$ErrorActionPreference = 'Stop'
$head = git rev-parse --verify HEAD
if ($LASTEXITCODE -ne 0 -or $commit -cnotmatch '^[0-9a-f]{40}$' -or $head -cne $commit) { throw '提交不符' }
$changes = git status --porcelain
if ($LASTEXITCODE -ne 0 -or $changes) { throw '工作树未核净' }
$acceptance = 'plans/SPR-plugin-release/ACCEPTANCE.md'
git show "${commit}:$acceptance"
if ($LASTEXITCODE -ne 0) { throw '无法读取同提交验收清单' }
$output = Join-Path $stagingParent ('spe-plugin-' + [guid]::NewGuid())
$json = node supporting-library/automation/build-spe-plugin.mjs $commit $output
if ($LASTEXITCODE -ne 0) { throw '构建失败，保留现场' }
$built = $json | ConvertFrom-Json
```

按[工作批次](ENGINEERING_ASSETS.md#工作批次)关联输入、工具版本、暂存位置引用、退出状态和必要验证证据。构建失败或中断时保留现场，暂停交接。核实输出只有完整包 `spe-framework/` 和同级包外回执 `spc-receipt.json`。从已核准提交单独导出 `supporting-library/automation/verify-spe-plugin.mjs` 的 Git blob，保留原始字节。将回执和验证器各自的文件 SHA-256、清单和目录摘要独立保存到根外受控取件记录。仅从独立来源取得期望值，避免使用待验副本自证。

## 核验、留存与复读

第 3、4 步仅适用于获准使用通用 `releases` 的新版本。历史版本按[原取件单](ENGINEERING_ASSETS.md#spe-正式插件)只读复核。

1. 从已核准的同一提交独立取得[验证器](../supporting-library/automation/verify-spe-plugin.mjs)。按[取件校验示例](plugin-bootstrap.md#维护者构建与交接)，以包外可信回执的 `manifestSha256` 验证实际包，逐项比较返回值，含 `artifactSha256`。先验暂存件，正式留存后再由独立验收者从保留位置复读，使用根外原始依据。
2. 分别读取实际包的 `plugin.json`、`spc-manifest.json` 和同级包外回执。插件名、版本、公开入口集合及来源仓库须符合预期。两份 `sourceCommit` 必须等于 `$commit`，两份 `acceptanceReference` 须一致且指向同提交的获准验收清单。SPR 双入口版本必须各自引用同提交的 `plans/SPR-plugin-release/ACCEPTANCE.md`。历史 PAG 离线候选引用同提交的 `plans/PAG-project-adoption-governance/ACCEPTANCE.md`，核毕停止。历史 SPD 的引用必须等于 `https://github.com/MJ-AgentLab/spe-framework/blob/<完整提交>/plans/SPD-plugin-contract/ACCEPTANCE.md`，并能读回该提交的正本。发布后再核对远端 Tag 解引用提交和 Release 制品信息。
3. 对 SPR 新封存件，在包外用同提交独立验证器调用 `verifyPlugin(packageRoot, trustedReceipt.manifestSha256)`，将返回的完整清单记作 `verified`。核对 `receiptFor(verified)` 与独立取件单八字段相同。将 `verified` 保存到根外受控记录，按获准插件版本传入 `binding.spcManifests[pluginVersion]`，预检、封存和独立复读均须使用。验证器的命令行输出仅是回执，不能替代完整清单。

   暂存核验通过后，把含包和回执的输出目录 `$output` 绑定为批准来源 `bundle`。按[统一接口](../standards/documentation/engineering-assets.md#工程制品)填入该来源的 `release`。使用 `agent-plugin` 和 `spc-v1`，从独立回执映射 `name → artifactId`、`pluginVersion → artifactVersion`、`acceptanceReference → acceptanceRef`，沿用 `sourceCommit` 和 `manifestSha256`。首项材料 `spe-framework` 用完整包字节总数及 `artifactSha256`。第二项 `spc-receipt.json` 用原始文件字节数和独立记录的文件 SHA-256。补入源码版本、可用的发布引用与验收限制。
4. 调用 `preflight` 复算峰值，核实权限、绑定和路径各级身份，拒绝链接、重定向及已有目标，再由 `archive` 独占封存至 `SPE-LOCAL` 下的 `releases/spe-framework/<plugin-version>/`。保留完整包、同级回执及新外层 `manifest.json`。仅在 `confirmed` 后独立登记 EAC 回执。按[外层回执复读步骤](ENGINEERING_ASSETS.md#spe-正式插件)重开核对版本、权限、容量及全部材料，重复第 1、2 步。失败、冲突或结果不明时保全来源和现场，先读回，不覆盖或重建。
5. 在受控取件单记录实际位置、插件及源码版本、完整提交、独立验证器来源、包外回执、清单与目录摘要、验收引用、许可和限制。经独立复读并核对源码发布结果后，向市场交接原样制品。保留已使用或正式验收的版本，历史不迁移，清理另行核准。
