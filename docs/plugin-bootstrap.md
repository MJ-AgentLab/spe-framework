# 在目标项目调用 SPE

[SPR 0.5.0](../plans/SPR-plugin-release/ACCEPTANCE.md) 在新项目初始化和已有项目采用预览中支持[项目本地配置](../standards/documentation/local-assets.md#项目本地配置)。先核对获准版本、来源提交、包外回执及独立验证器。候选仅供隔离验证，正式交接与客户端安装另行核准。

**历史插件 0.3.1 已在 [SPD 源端 #53](https://github.com/MJ-AgentLab/spe-framework/issues/53) 核收，并通过[市场 #310 的安装与真实调用验收](https://github.com/MJ-AgentLab/mj-agentlab-marketplace/issues/310)。** 有已核验的安装包和配套取件回执时，在已关联的目标项目中使用唯一公开入口 `bootstrap-project`。目标端需要 Node.js 22，采用 Git 时准备 Git。无需另取 SPE 仓库。已有源码检出的使用者可沿用[源码指南](../supporting-library/skills/bootstrap-project/SKILL.md)。

[SPC 0.1.0](https://github.com/MJ-AgentLab/spe-framework/issues/44#issuecomment-8145531635)、[ERA 0.1.1](https://github.com/MJ-AgentLab/spe-framework/issues/46)、[PSA 0.2.0](https://github.com/MJ-AgentLab/spe-framework/issues/50) 和 SPD [0.3.0](https://github.com/MJ-AgentLab/spe-framework/releases/tag/v0.3.0) 及其原清单、回执和验证器按原版本保留。不得覆盖旧制品、安装副本或混用不同版本的取件依据。

## 给项目负责人

核对客户端列出的插件来源、版本和实际加载的 Skill。初始化入口为 `$spe-framework:bootstrap-project`，以客户端回读为准。如出现同名副本、来源不明或回退到源码目录，先停止。独立核验安装副本后，先按入口指向的必读文档完整读取执行步骤。入口截断、引用失效或步骤不全时停止，不凭记忆补写。示例请求如下。

> $spe-framework:bootstrap-project 我想在这个目录做一个个人读书记录工具，只在本机用 Git，先支持录入和检索。请先看已有规划，只问还缺的选择。把项目定义和验收条件交我审定，先不要初始化。

应先核对项目关联、自然启动目录和已有原件。上述例子已选择本地 Git，无需再问是否托管到 GitHub。工作区布局和治理方式仍需确认。保留已有规划和手写内容，选项、推荐和明确决定分开记录。审定前只查看草稿。对准确的 PROJECT、验收条件和实际写入范围取得确认后，按所选布局初始化并核实结果。在目标项目只维护一份 PROJECT。已有冲突或版本不符时保留原件。

## 已有项目定向采用

使用固定源码时，按[项目采用流程](../supporting-library/skills/project-adoption/SKILL.md)核对首次接入或增量差异。0.5.0 使用 `$spe-framework:project-adoption` 显式调用。先用包外摘要和独立验证器核验副本，再从实际入口读完 `resources/supporting-library/skills/project-adoption/REFERENCE.md`，按授权预览。以下 0.3.1 取件说明与单入口约定仍对应历史正式包。

选择项目本地配置时，逐树核对配置来源、引用与 Git 保护，保留已有的合格位置。使用方、位置或权限变化时，即使版本相同也要复核条件。迁移需另行授权。

以工程资产中心为例，从目标 README、AGENTS 和 PROJECT 回读当前采用的 SPE 版本、局部约定及根别名。先预览差异，经授权后只调整 EAC 指引、固定来源及[根级风险接受](../standards/documentation/engineering-assets.md#local-根级风险接受)记录或引用。个人单主线项目需留存工程制品时，先确认采用的版本包含[可选制品入口](../supporting-library/skills/bootstrap-project/SKILL.md#工程制品可选)。已交付的 PSA 0.2.0 和 SPD 0.3.1 均不含此扩展。使用源码时固定准确提交，使用插件时核对新包版本、来源提交和包外回执。写明适用范围，保留其他原文。不得对旧稿强制续写、重建项目、迁移旧批次或修改权限。再次进入项目时从目标入口核对决定仍可定位，无变化不写。

## 维护者构建与交接

SPE 维护者按[本仓库制品手册](plugin-build.md)构建和留存。取件方先核对获准版本、来源提交与独立回执。从 SPE 存储取件时，维护者按[版本与回执](ENGINEERING_ASSETS.md#spe-正式插件)区分 PSA 原位取件、SPD 专属取件和以后带外层回执的通用封存。EAC 外层摘要只核对封存记录，以下包验证始终使用原生清单摘要。

对 SPR 0.5.0，取同提交的[独立验证器](../supporting-library/automation/verify-spe-plugin.mjs)。0.4.0 按[原清单](https://github.com/MJ-AgentLab/spe-framework/blob/6ceba3ec9ffdd81cbd6f0dee8901ee53d2bf59ae/plans/SPR-plugin-release/ACCEPTANCE.md)使用[原验证器](https://github.com/MJ-AgentLab/spe-framework/blob/6ceba3ec9ffdd81cbd6f0dee8901ee53d2bf59ae/supporting-library/automation/verify-spe-plugin.mjs)。两项入口均在 `skills/<名称>/SKILL.md`，各自的 `agents/openai.yaml` 禁止隐式调用。初始化须读完 `skills/bootstrap-project/references/bootstrap-workflow.md`。

对 SPD 0.3.1，包根的 `plugin.json` 描述插件，`skills/bootstrap-project/SKILL.md` 是唯一公开入口。`skills/bootstrap-project/agents/openai.yaml` 声明显式调用。[必读操作步骤](https://github.com/MJ-AgentLab/spe-framework/blob/29368cfc799f956d9dfd79a88daa8968e0e3057d/supporting-library/spe-plugin/skills/bootstrap-project/references/bootstrap-workflow.md)位于技能目录的 `references/bootstrap-workflow.md`。验证器将该文件、包级 MIT 许可、README、CHANGELOG 与两份图标一并纳入完整性核验。其余运行资料在 `resources/` 下按 SPE 的相对路径组织。`spc-manifest.json` 绑定来源、插件版本和逐件摘要。打包时将入口的必读链接改为安装目录内的相对路径，并为入口的脚本选择安装模式。源码脚本继续核 Git 提交及生成输入，不会在 Git 失败时改用安装包。

构建结果为 `spe-framework/` 和同级的 `spc-receipt.json`。取件方从可信渠道单独取得回执及同版的独立验证器，参见 [SPD 0.3.1 原提交](https://github.com/MJ-AgentLab/spe-framework/blob/29368cfc799f956d9dfd79a88daa8968e0e3057d/supporting-library/automation/verify-spe-plugin.mjs)。验证器只依赖 Node.js 内置模块。不要把待验目录里现算的摘要当作预期值。缺件、摘要不符或越界时停止。

下例供目标端在加载包内代码之前使用。`$trustedVerifier` 和 `$trustedReceipt` 指向包外、已核准来源的文件，`$packageRoot` 指向此次实际取件或安装的目录。先对照批准的版本和源提交，再复核制品。 从独立取件单将回执和验证器的 SHA-256 分别赋给 `$trustedReceiptSha256` 和 `$trustedVerifierSha256`。

```powershell
if (!$trustedReceiptSha256 -or (Get-FileHash -Algorithm SHA256 -LiteralPath $trustedReceipt).Hash -ne $trustedReceiptSha256) { throw '回执摘要不符' }
if (!$trustedVerifierSha256 -or (Get-FileHash -Algorithm SHA256 -LiteralPath $trustedVerifier).Hash -ne $trustedVerifierSha256) { throw '验证器摘要不符' }
$receipt = Get-Content -LiteralPath $trustedReceipt -Raw | ConvertFrom-Json
$result = node $trustedVerifier $packageRoot $receipt.manifestSha256
if ($LASTEXITCODE -ne 0) { throw '停止，制品校验失败' }
$verified = $result | ConvertFrom-Json
foreach ($key in 'formatVersion','name','pluginVersion','sourceRepository','sourceCommit','manifestSha256','artifactSha256','acceptanceReference') {
    if (!$verified.$key -or $verified.$key -cne $receipt.$key) { throw "回执字段不符 $key" }
}
```

仅将核对后的清单摘要经 `SPE_PLUGIN_MANIFEST_SHA256` 传给本次脚本进程，不把它写进项目配置。

| 插件取件字段 | 核对方法 |
|---|---|
| `name`、`pluginVersion`、`sourceRepository`、`sourceCommit` | 对照获准来源、完整提交和包内版本。插件版本与 SPE 提交各自记录。 |
| `formatVersion`、`manifestSha256` | 核对清单格式和原始字节摘要。清单列出公开入口、运行依赖与每个载荷文件的相对路径、长度和 SHA-256。 |
| `artifactSha256` | 对照按原取件单取得的同版验证器返回的目录摘要。它覆盖按路径排序的全部文件记录，包含清单自身。重新压缩时须另记压缩文件摘要。 |
| `acceptanceReference` 与外部签件 | 清单和回执均须指向来源提交的验收条件。0.5.0 对应 [SPR 验收清单](../plans/SPR-plugin-release/ACCEPTANCE.md)，0.4.0 使用原提交的同路径清单，0.3.1 和 0.3.0 分别在各自源提交中对应 [SPD 验收清单](../plans/SPD-plugin-contract/ACCEPTANCE.md)，历史 0.2.0 对应 [PSA 验收清单](../plans/PSA-publishing-self-adoption/ACCEPTANCE.md)。独立审验、真实调用和接受结论分别留证。 |

0.5.0 的 [MIT 许可](../supporting-library/spe-plugin/LICENSE)、[0.4.0 的 MIT 许可](https://github.com/MJ-AgentLab/spe-framework/blob/6ceba3ec9ffdd81cbd6f0dee8901ee53d2bf59ae/supporting-library/spe-plugin/LICENSE) 和 SPD 的 [MIT 许可](https://github.com/MJ-AgentLab/spe-framework/blob/29368cfc799f956d9dfd79a88daa8968e0e3057d/supporting-library/spe-plugin/LICENSE) 适用于插件包。核实回执和验证器的文件摘要、原始来源及授权范围后再交接，市场按原件逐字节复验。源码发布、市场发行和真实安装分别核准。

## 获准后的临时安装验证

下列步骤仅用于另行获准的临时验证。市场正式验收从已注册的市场取件，不能用临时目录的结果代替。准备与 SPE、目标项目及正式分发仓库分离的临时本地目录。将完整插件包放到该目录的 `plugins/spe-framework/`，保持包内文件不变，回执置于包外。仅在这个临时目录的 `.agents/plugins/marketplace.json` 中写入以下取件索引。

```json
{
  "name": "spe-local-check",
  "interface": { "displayName": "SPE Local Check" },
  "plugins": [
    {
      "name": "spe-framework",
      "source": { "source": "local", "path": "./plugins/spe-framework" },
      "policy": { "installation": "AVAILABLE", "authentication": "ON_INSTALL" },
      "category": "Developer Tools"
    }
  ]
}
```

在获准的客户端环境核实同名来源没有被占用。以下命令按本机 Codex CLI 0.147.0 帮助编写，`$catalog` 指向临时目录。命令会改变该环境的插件配置。使用独立的用户目录、CLI 配置、缓存和临时目录。

```powershell
codex plugin marketplace add $catalog --json
if ($LASTEXITCODE -ne 0) { throw '未能登记临时目录' }
codex plugin add spe-framework@spe-local-check --json
if ($LASTEXITCODE -ne 0) { throw '未能安装指定插件' }
codex plugin list --marketplace spe-local-check --json
```

核对真实桌面客户端与安装环境是否一致，回读实际缓存目录和命中入口，再用同一外部清单摘要复核已安装副本。只在已关联的目标项目完成获准步骤。依据 [AC09](../plans/SPD-plugin-contract/ACCEPTANCE.md) 比对实际显式调用传入的正文和安装入口，检查首段、必读链接及末行。CLI 枚举和脚本运行结果各自记录，不能代替正文比对。实际安装由 SPD 另行验收。未改变的行为可引用 [ERA 验收清单](../plans/ERA-eac-root-acceptance/ACCEPTANCE.md)和[原 SPC 验收范围](../plans/SPC-spe-plugin-compatibility/DESIGN.md#5-人工审定验收清单v02差异化端到端)内的有效证据。临时来源和安装仅在核准收尾后按具名对象清理。
