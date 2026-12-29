# SPE Framework · 本地工程资产

先从[项目定义](PROJECT.md)核对 Local 选择、根别名、受控配置来源和责任人，按[授权依据](AUTHORIZATION.md)确认访问范围。Owner 核准根、权限及预算，维护者按[工程资产中心规则](../standards/documentation/engineering-assets.md)串行安排同一根的写入，复核者从[原执行批次索引](../standards/documentation/local-assets.md#将证据保存在工作树外)取回执。实际路径、绑定与原件留在受控环境。

## 每次新写前

1. 从当前有效的 [PROJECT 根级决定](PROJECT.md#工程资产中心eac)和根外受控记录核对实际主机、卷、根及父目录身份。核实根的读写主体、父级删除和替换能力。范围未变时在任务引用决定版本和本次结论。缺证、冲突或权限不明先停写。另核本次绑定、操作委托、材料与来源。历史归档、旧验证目录和旧批次沿原根、原路径读回，不迁移。
2. 从实际工作树执行 `git rev-parse --show-toplevel --absolute-git-dir --path-format=absolute --git-common-dir HEAD` 和 `git worktree list --porcelain`。核对受控配置中的 `project`、`assetStorage`、`rootAlias`、`commonDir`、`root` 及全部待回收区 `pendingRemoval`。根须为项目专属本地目录，与各工作树、Git 管理区和回收区互不包含。拒绝链接、联接点、网络盘及路径冲突。
3. 按[项目预算](PROJECT.md#工程资产中心eac)和根内实际占用计算剩余配额 `quotaRemaining`，最低为零。将磁盘保留量填入 `binding.space.reserve`。用 `preflight` 在可用上限 `available` 扣除预留后，与剩余配额取较小值。峰值包括新增材料、清单、暂存 `staging` 和核验副本 `verification`。`archive` 还会按实测可用量收紧上限。容量未知或不足时停止新写，保留来源和旧点，不预支回收空间。

## SPE 正式插件

按[维护者手册](plugin-build.md)在同一预算内核定项目专属的 `releases/spe-framework/<plugin-version>/`。单独核准该用途的绑定和写入范围，保留 SAD 五批的原绑定与原件。插件沿用自身清单和包外回执，不传给下方只处理证据和备份的归档工具。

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
