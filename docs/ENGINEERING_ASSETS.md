# SPE Framework · 本地工程资产

先从[项目定义](PROJECT.md)核对 Local 选择、根别名、受控配置来源和责任人，按[授权依据](AUTHORIZATION.md)确认访问范围。Owner 核准根、权限及预算，维护者按[工程资产中心规则](../standards/documentation/engineering-assets.md)串行安排同一根的写入，复核者从[原执行批次索引](../standards/documentation/local-assets.md#将证据保存在工作树外)取回执。实际路径、绑定与原件留在受控环境。

## 每次新写前

1. 从当前有效的 [PROJECT 根级决定](PROJECT.md#工程资产中心eac)和根外受控记录核对实际主机、卷、根及父目录身份。核实根的读写主体、父级删除和替换能力。范围未变时在任务引用决定版本和本次结论。缺证、冲突或权限不明先停写。另核本次绑定、操作委托、材料与来源。历史归档、旧验证目录和旧批次沿原根、原路径读回，不迁移。
2. 从实际工作树执行 `git rev-parse --show-toplevel --absolute-git-dir --path-format=absolute --git-common-dir HEAD` 和 `git worktree list --porcelain`。核对受控配置中的 `project`、`assetStorage`、`rootAlias`、`commonDir`、`root` 及全部待回收区 `pendingRemoval`。根须为项目专属本地目录，与各工作树、Git 管理区和回收区互不包含。拒绝链接、联接点、网络盘及路径冲突。
3. 按[项目预算](PROJECT.md#工程资产中心eac)和根内实际占用计算剩余配额 `quotaRemaining`，最低为零。将磁盘保留量填入 `binding.space.reserve`。用 `preflight` 在可用上限 `available` 扣除预留后，与剩余配额取较小值。峰值包括新增材料、清单、暂存 `staging` 和核验副本 `verification`。`archive` 还会按实测可用量收紧上限。容量未知或不足时停止新写，保留来源和旧点，不预支回收空间。

## 工作批次

在本仓库，从 [AGENTS](../AGENTS.md) 和[任务记录](../.agents/skills/spe-task-flow/SKILL.md)取得 Work ID 与版本。Windows 本机执行用 `local`，存储根用 `SPE-LOCAL`。例如 EAF 的一个新批次对应 `runs/local/EAF/<run-id>/` 和 `evidence/local/EAF/<run-id>/`。以任务实际分配的批次号替换占位符。先核对上述边界、权限和预算，不修改历史绑定或沿用旧批次的批准标志。

1. **有输出再建批。** 在任务工作树从[资产工具](../supporting-library/automation/eac.mjs)调用 `createRun`。按[执行步骤](../supporting-library/skills/execute-task/SKILL.md)核实完整 HEAD、实际差异和本次获准输入。将本批输出预计最大分配量计入 `outputBytes`，将正式资产所需空间另计入 `binding.formalReserve`。只要求本次会写入的子目录。无产物只保留任务记录。
2. **保存接点。** 取得 `created` 后，在根外受控任务记录保存 `indexRef`、`indexSha256`、本次根级决定与核验结论。保持原索引不变。把测试日志和必要报告分开写入实际批次，在原任务补记执行结果与去向。增长超出预计前停写并复核容量。重名或中断先查原现场，不覆盖。
3. **交付核对。** 检查 Git 中本次应有的正式工作文件。按[工程资产规则](../standards/documentation/engineering-assets.md)核对选中的同批原件和可信摘要，仅对缺少合格回执的证据调用 `archive`。将正式回执与清单摘要留在根外。独立验收者在保留工作树用同版工具和 `expectedSha256` 调用 `readAsset`，核对身份、原索引、版本、逐件摘要及限制。

建批前同时确认工作目录和配对证据目录未被占用。已有残件或同名冲突时先复核原任务，不接管该批次。建批后仅用获准的 `runSource` 封存同批必要原件。旧回执继续按原清单识别，旧索引路径即使与新布局相同也不改变取件方式。

在原任务分别记录技术结论、资产状态和临时材料保留或处置决定。必要证据待归档或无法读回时标记 `pending-archive` 并保留现场。工作批次始终按原索引定位，正式取件、保留预览和回收授权各自独立。

## SPE 正式插件

按[维护者手册](plugin-build.md)在同一预算内核定 `releases/spe-framework/<plugin-version>/`。项目为 `SPE-Framework`，位置为 Local，根别名为 `SPE-LOCAL`。单独核准制品绑定和操作范围，保留 SAD 五批的原绑定与原件。沿用[工程制品契约](../standards/documentation/engineering-assets.md#工程制品)，按实测分配占用核剩余配额，并核对 `overhead` 和所有相关卷。项目未核定淘汰条件时不列候选。

**原位取回 PSA 0.2.0。** 从根外取件单独立取得原八字段回执 `trustedReceipt`。先与 [v0.2.0](https://github.com/MJ-AgentLab/spe-framework/releases/tag/v0.2.0) 公示的两项摘要及提交 `ee3a2a083c1219a238d6b269b9ee7c84d80f875d` 核对。以下 `base` 为已核实的只读调用参数，含项目、位置、别名、`confirmed`、保留工作树和受控 `binding`。

```js
import { readAsset } from './supporting-library/automation/eac.mjs'

const identity = { kind: 'releases', artifactId: 'spe-framework', artifactVersion: '0.2.0' }
const old = await readAsset({ ...base, identity, legacy: { format: 'psa-0.2.0', receipt: trustedReceipt } })
if (old.status !== 'legacy-verified') throw Error(old.status)
```

从原根下的 `old.relativePath` 打开 `spe-framework/` 和同级 `spc-receipt.json`，再按[取件校验](plugin-bootstrap.md#维护者构建与交接)使用原提交的独立验证器复核。原件没有外层清单，不补写、不改名、不换发回执。组查询会将其标为 `incomplete`，新旧共存时保留预览冻结全组。

**按原回执取回 SPD 0.3.1。** 按原取件单从专属目录 `releases/spe-framework/0.3.1/` 只读取得 `spe-framework/` 和同级 `spc-receipt.json`，用原提交的[独立验证器](plugin-bootstrap.md#维护者构建与交接)和根外可信摘要复核。该版没有 EAC 外层清单，不补写，也不使用 PSA 专用的 `legacy` 参数。

**经通用 `releases` 封存且具有外层回执的版本。** [SPR 0.4.0](https://github.com/MJ-AgentLab/spe-framework/blob/6ceba3ec9ffdd81cbd6f0dee8901ee53d2bf59ae/plans/SPR-plugin-release/ACCEPTANCE.md) 和 [SPR 0.5.0](../plans/SPR-plugin-release/ACCEPTANCE.md) 分别使用各自的验收清单和同提交验证器，严格核对双入口与原生回执。候选只在隔离根模拟。以插件实际版本替换身份中的 `artifactVersion`。按[原生契约](../standards/documentation/engineering-assets.md#工程制品)从根外取同提交独立验证器的完整核验结果，按版本填入 `base.binding.spcManifests`。新封存与独立复读均须提供，原 0.4.0 仍按旧回执取件。从独立取件单取得新外层回执 `receipt`，调用 `readAsset({ ...base, identity, expectedSha256: receipt.sha256 })`，核对 `confirmed` 和完整回执，再用同版独立验证器复核内包和同级回执。根外记录须同时可取回。不要从组查询结果生成预期摘要。

## 封存和复读

在框架根用 Node.js 22 调用[资产工具](../supporting-library/automation/eac.mjs)。模块与 CLI 使用[同一输入约定](../standards/documentation/engineering-assets.md#绑定与输入)。操作前核对项目与 `binding` 一致，仅在绑定和材料各自获准后传入 `binding.approved` 和 `approvedMaterials`。

| 类型 | 清单相对路径 | 身份示例（仅预览） |
|---|---|---|
| 正式证据 | `evidence/<environment>/<work-id>/<run-id>/manifest.json` | `{"kind":"evidence","environment":"local","workId":"SAD","runId":"run-01"}` |
| 合成恢复点 | `backups/<environment>/<asset-type>/<asset-id>/<restore-point-id>/manifest.json` | `{"kind":"backups","environment":"local","assetType":"fixture","assetId":"SAD","restorePointId":"rp-01"}` |

1. [SAD #40 的 AC06](../plans/SAD-spe-self-adoption/PLAN.md#接受矩阵) 需单独取得真实 Local 回执。选本次已审查、可保留的小型无敏感证据，用实际环境和唯一批次号，记录完整提交 `version`、责任角色 `owner`、原索引相对引用 `sourceRef` 和限制 `limitations`。在 `binding.sources` 指定获准来源，通过 `materials` 的 `source` 复制原件。不得传凭据、私有配置或生产数据。
2. 调用 `archive`，仅在返回 `confirmed` 后将 `receipt` 的 `rootAlias`、`relativePath`、`sha256`、`status` 独立保存到原索引。换到保留的工作树，以原绑定、完整身份和索引中的清单摘要 `expectedSha256` 调用 `readAsset`。核对回执、项目、版本、来源、材料大小与 SHA-256，确认 `integrity`、`retrieval` 均为 `passed`。将结果与限制记回原任务。
3. 结果未知或内容不符时保留现场，先按原身份读回。相同输入可复核，禁止覆盖冲突批次或改写已封存清单。换根后旧回执仍使用原绑定。工作树回收前另核证据可从保留位置读回。

## 合成恢复与保留预览

恢复演练先将 `backup.recovery` 记为 `unknown`。从已复读的恢复点把合成原件复制到单独的空目标，重开文件并与原始摘要和清单比较。将实测结果与证明引用放在按回执摘要关联的 `reviews` 中。取回成功不等于恢复通过。

用 `previewRetention` 分组试算。按确认序号保护最近两个合格恢复点，只有一个时也保留。新点未确认或恢复失败时不释放旧点。证据按项目核定的到期时间和保护理由另算，期限未定时继续保留。候选只供复核，实际处置另需授权。工作树清理不含资产删除。

在框架根运行 `node --test tests/sad-assets.test.mjs` 复验[隔离样例](../tests/sad-assets.test.mjs)。测试只操作临时裸仓、工作树和合成文件，不能证明真实绑定、实际回执或业务恢复。
