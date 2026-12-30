# SPE Framework

本包为 PAG 隔离离线候选 `0.0.0-pag.offline`。仅限已获准的隔离验证，不得安装、分发、正式留存或用于真实下游。历史正式版 0.3.1 仍只有初始化入口。

## 离线候选来源和核验

核对获准的完整提交与同提交 `plans/PAG-project-adoption-governance/ACCEPTANCE.md`。从获准的隔离目录定位候选包根，无需客户端或安装。

运行包内代码前，从交付方独立取得可信的 `spc-receipt.json` 和同一源提交的 `verify-spe-plugin.mjs`。核实来源仓库为 [MJ-AgentLab/spe-framework](https://github.com/MJ-AgentLab/spe-framework)，提交与插件版本均符合预期。在临时 PowerShell 进程中，将下列变量指向包外验证器、可信回执和实际候选包根。从独立取件单将回执和验证器的 SHA-256 分别赋给 `$trustedReceiptSha256` 和 `$trustedVerifierSha256`。

```powershell
if (!$trustedReceiptSha256 -or (Get-FileHash -Algorithm SHA256 -LiteralPath $trustedReceipt).Hash -ne $trustedReceiptSha256) { throw '回执摘要不符' }
if (!$trustedVerifierSha256 -or (Get-FileHash -Algorithm SHA256 -LiteralPath $trustedVerifier).Hash -ne $trustedVerifierSha256) { throw '验证器摘要不符' }
$receipt = Get-Content -LiteralPath $trustedReceipt -Raw | ConvertFrom-Json
$result = node $trustedVerifier $packageRoot $receipt.manifestSha256
if ($LASTEXITCODE -ne 0) { throw '插件验证失败' }
$verified = $result | ConvertFrom-Json
foreach ($key in 'formatVersion','name','pluginVersion','sourceRepository','sourceCommit','manifestSha256','artifactSha256','acceptanceReference') {
    if (!$verified.$key -or $verified.$key -cne $receipt.$key) { throw "回执字段不符 $key" }
}
```

缺少独立依据、来源冲突或任一字段不符时停止。不要从待验包内计算期望摘要，也不要执行包内的验证器来建立初始信任。

## 使用

需要 Node.js 22。采用 Git 时准备 Git。上例和独立工作区脚本使用 PowerShell。在候选包根下显式选择 `skills/bootstrap-project/SKILL.md` 或 `skills/project-adoption/SKILL.md`，按下列示例核对场景。

> $spe-framework:bootstrap-project 请根据现有规划起草项目定义，只问缺项和冲突，先展示验收条件，暂不写入。

> $spe-framework:project-adoption 先检查已有项目各项能力的生效依据，预览接入或升级差异。

核验副本后，从各自入口读完必读流程。初始化或续写草稿使用 `bootstrap-project`。已有项目使用 `project-adoption`，按证据分流首次与增量采用。如果入口末尾缺失或无法读全步骤，请停止并报告缺失内容。

插件可读取和写入项目文件。审定前只预览，写入范围以你的授权为准。遇到已有手写内容或配置冲突时保留原件。初始化不授予推送、发布或安装权限。

[变更记录](CHANGELOG.md) · [MIT 许可](LICENSE)
