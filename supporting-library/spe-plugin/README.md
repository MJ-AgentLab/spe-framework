# SPE Framework

在已关联的目标项目中，用 `$spe-framework:bootstrap-project` 起草或接续项目定义。你可以先查看草稿，确认目标、范围和验收条件后再决定是否初始化。

## 安装来源和核验

如使用 MJ AgentLab Marketplace，先在已注册的市场核对 `spe-framework` 的来源和获准版本。可用状态见[市场接入记录](https://github.com/MJ-AgentLab/mj-agentlab-marketplace/issues/310)。GitHub 源码归档不包含可直接安装的成品。

运行包内代码前，从交付方独立取得可信的 `spc-receipt.json` 和同一源提交的 `verify-spe-plugin.mjs`。核实来源仓库为 [MJ-AgentLab/spe-framework](https://github.com/MJ-AgentLab/spe-framework)，提交与插件版本均符合预期。在临时 PowerShell 进程中，将下列变量指向包外验证器、可信回执和实际安装目录。从独立取件单将回执和验证器的 SHA-256 分别赋给 `$trustedReceiptSha256` 和 `$trustedVerifierSha256`。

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

需要 Node.js 22。采用 Git 时准备 Git。上例和独立工作区脚本使用 PowerShell。直接在目标项目中显式调用唯一技能，例如

> $spe-framework:bootstrap-project 请根据现有规划起草项目定义，只问缺项和冲突，先展示验收条件，暂不写入。

核验安装副本后，从技能入口打开[必读操作步骤](skills/bootstrap-project/references/bootstrap-workflow.md)，读至文末再继续。如果入口末尾缺失或无法读全步骤，请停止并报告缺失内容。

插件可读取和写入项目文件。审定前只预览，写入范围以你的授权为准。遇到已有手写内容或配置冲突时保留原件。初始化不授予推送、发布或安装权限。

[变更记录](CHANGELOG.md) · [MIT 许可](LICENSE)
