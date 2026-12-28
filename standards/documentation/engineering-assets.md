# 工程资产中心（EAC）

个人与团队项目从 PROJECT 查存储选择、批准根别名、配置来源和责任人。从[执行批次索引](local-assets.md#将证据保存在工作树外)取回执，或按环境与资产别名查找恢复点。本规则管理正式证据和按需备份。执行过程、失败现场、临时日志和脚本留在原批次。无需另建中心索引、数据库或定时任务。

## 1. 选择位置与材料

默认提供 EAC，初始化只选 Local 或 Remote。未回答时建议 Local，待项目确认。个人和团队选择 Local 时，优先复用已有合格的项目专属树外根。没有可复用的根时，按核实后的布局推荐位置，便于回收工作树后仍能按原回执读回。

| 实际布局 | 默认推荐的 Local 根 |
|---|---|
| 裸仓库与关联工作树 | `<project-container>/_engineering-assets/`，在项目容器内，与裸仓库和各工作树同级。 |
| 普通单工作树 | `<repo-parent>/<project>-assets/`，与仓库根同级，用项目名区分。 |

推荐位置不合格或项目另有指定时，可另选经批准的本地专属根，按同一标准核定。布局、项目根、绑定或授权未核实，或路径有冲突时，记录缺口，仅预览相对路径。不要从当前目录推断容器。PROJECT 记录位置选择、根别名、无值配置来源、责任人和状态。Local 有适用的[根级风险接受](#local-根级风险接受)时保留一条无值记录或指向唯一正本。实际路径与访问配置留在本机受控位置。初始化不选磁盘、不建目录。首次有获准材料时再准备根。

| 用途 | 两种位置共用的相对目录 | 保留内容 |
|---|---|---|
| Evidence | `evidence/<environment>/<work-id>/<run-id>` | 必要验收报告、审查结论、唯一证明和不可重建原件。沿用执行身份。 |
| Backup | `backups/<environment>/<asset-type>/<asset-id>/<restore-point-id>` | 有恢复价值的资产或受控引用。恢复点可独立于工作批次，记录依赖和恢复方法。 |

环境沿用统一小写标识。每段只用一个安全标识，保留合法大小写。缺项、混用、点段、分隔符、设备名、绝对路径和混淆碰撞均停止。用 `eac-paths.mjs` 的 `relativeAssetPath(identity)` 预览，例如 `evidence/dev/EAC-01/run-01` 与 `backups/dev/database/DB-A/rp-01`。每批只有一份 `manifest.json` 及必要材料。切换位置、增加环境或资产时复核受影响的绑定、权限、预算和恢复责任。新批次用新根，旧回执及旧 DMG 的 `evidence/` 沿原根、原路径读回，不迁移或替换前缀。

- 可重建制品优先核实精确版本、摘要及可取回引用。配置只留必要无值模板或受控引用。仅传入获准的无敏感材料。不得读取或保存真实凭据、秘密值摘要、私有拓扑或未授权业务数据。授权判断与内容审查由项目负责。
- Remote 沿用项目已有资源登记和[授权依据](../execution/secrets-management.md)。登记、获权、可用和操作成功分别判断。缺项时待配置。框架仅以第二个独立本地根模拟传交，不发现主机、不处理凭据、不连接服务器。实例自行负责真实配置与恢复验证。
- 只用可信的本地 Git 工作树和项目控制的本地文件系统。禁止网络路径、映射网络盘和不可信的并发写者。项目须限制目录写权限，安排同一根的容量分配与写入顺序。工具复核路径和文件身份，无法替代主机隔离或跨进程空间预留。

### 首次封存前核定 Local 根

首次有获准材料时由项目负责人核定。此后每次新写前，执行者从当前有效的项目依据复核以下条件，适用于证据和备份。无材料或只预览时不征求风险接受。

1. **核对边界。** 对照独立的项目记录和[工作树登记](local-assets.md#将证据保存在工作树外)，核实项目容器或仓库根、实际工作树和公共 Git 目录。候选根不得与 Git 管理区、任何工作树、待回收区或其他项目互相包含。拒绝歧义路径、链接、联接点和网络位置。
2. **分别核实有效权限。** 查根本身允许哪些主体读写，再查父目录是否允许未获授权的主体删除或替换该根。仅限制根的访问无法排除父级风险。任一处权限未知时暂停新写，不自动修改权限。
3. **查已有决定。** 根本身存在越权读写、边界冲突或平台禁止时停止新写，不能以接受风险放行。父目录没有未授权删除或替换能力时无需接受记录。存在已核实的父级风险时，按下节核对已有决定，再判断是否需要首次接受。
4. **确认绑定与预算。** 核实本地磁盘、[容量预算和余量](#3-空间预检与滚动保留)。容量未知或不足时暂停新写。缺根时按授权另行准备，复核实际边界和权限。核定通过并获准后才将 `binding.approved` 设为 `true`。每次另核实际操作委托、材料和来源授权。工具检查绑定与路径，不代替项目核定有效权限或判断决定是否适用。

### Local 根级风险接受

同一项目、同一实际根和父目录、同一已接受的父级风险，核实权限、责任及适用范围未变后，直接引用仍有效的决定。更换 Work ID、批次、会话或已登记工作树时不再询问，也不重复提醒或要求签字。每批只在原任务或索引中引用决定版本及本次核查结论。风险接受不授予操作权限，不能代替位置确认、绑定批准、容量核查或材料保护。

从 PROJECT 的 EAC 节找到当前决定。优先引用项目已有的受控正本，没有独立正本时直接在该节维护一条无值记录。决定和核验依据须能从该根之外取回。核对以下内容。

| 记录内容 | 核对方法 |
|---|---|
| 项目、Local 根别名与绑定依据 | 从受控配置核对主机、卷、实际根和父目录对象身份。仅凭同名别名或同一路径无法排除改绑或目录重建。 |
| 有效权限与具体风险 | 分别核对根的读写主体、父目录允许哪些主体删除根、哪些主体替换根。只接受删除风险不能覆盖新增的替换能力。 |
| 决定及适用范围 | 记录实际责任与接受人、时间、决定来源与版本、平台依据、安全替代位置的建议、环境与用途、限制、保护措施和残余风险。核对当前状态、撤回、到期或取代依据。共享内容只用角色、安全别名和无值引用，身份及 ACL 明细留在受控来源。 |

例如，已有独立决定正本时，PROJECT 可写“Local 根级风险接受 · 根 `ASSETS-A` · 见项目风险记录 `R-07` 第 2 版”。新批次只引用 `R-07` 的适用版本。换工作树时须从当前正本核实状态，不能用旧检出里的副本覆盖后续撤回。

- **首次或范围改变。** 先查原始决定。已有明确面向后续的同范围决定可直接据实登记，不要求重签。旧单批许可、成功回执或 `approved` 标记不能升格为根级接受。确无覆盖该项删除或替换风险的决定时，暂停该处新写，先建议安全的替代位置。若仍选择原根，仅在平台允许且实际负责人明确接受时，才记录依据、范围、限制和残余风险。
- **复核变化。** 根或父目录换址、重建，权限主体或能力、责任、风险或用途范围实质变化时，停止沿用受影响部分，重新核定。只对仍需接受的新风险作一次决定。仅改别名时先核映射，实际条件不变即可复用。风险消除后按普通路径核定，不把旧决定自动用于将来重现的风险。
- **不明或失效。** 依据缺失或冲突时先停写补证，证明仍适用后继续。待决、拒绝、撤回或到期时不得放行或随批次反复催问。无既定期限时不设周期复批。切换根不迁移旧资产，也不改写历史记录。

## 2. 从工具封存和读回

用 Node.js 22 和 Git 运行[资产工具](../../supporting-library/automation/eac.mjs)。模块导出下表五个函数。命令行用同名动作，从标准输入接收一个 UTF-8 JSON 对象。结果为 JSON，完成返回 0，未确认、部分失败或受阻返回 1，调用格式错误返回 2。只将安全回执和结果写回任务。勿提交机器绑定或传入秘密。

| 动作 | 输入和观察 |
|---|---|
| `archive` | 批准绑定、完整 `identity`、元数据及 `materials`。空列表返回 `no-assets`。新写先预检并独占创建，逐项写入并核对，最后封存清单。 |
| `readAsset` | 同一绑定和身份。持有回执时传 `expectedSha256` 校对清单，再逐件取回核实。可从同一仓库的另一工作树调用。 |
| `queryAssets` | 将 `identity` 换为去掉 `runId` 或 `restorePointId` 的 `group`。只查该组的实际目录和清单。逐项返回 `entries`，缺件或不符时报告 `partial`。 |
| `preflight` | 用同一单位试算预算、峰值与缺口。独立试算不写入，也不授予写权限。 |
| `previewRetention` | 按组重新读回，结合复核记录列出候选与保护原因。仅预览。 |

### 绑定与输入

调用者从项目已批准的本地配置取得 `binding`，与已确认的位置选择逐项核对。单独的别名、路径或草稿默认值不足以授权。`rootAlias` 用字母或数字开头，后续限字母、数字、下划线和连字符，总长 1–64。项目、版本、责任人、来源别名、限制和证明均用安全短标识。工具接受 1–128 位英文字母、数字、点、下划线或连字符，以字母或数字开头。`sourceRef` 用 `/` 分隔这些标识，指向原执行索引或独立备份任务。

下面是模块调用示例。`worktree`、`commonDir` 与 `root` 由调用方提供已核实的本地绝对路径，`version` 是实际版本。Git 项目使用完整提交，工作树差异及可恢复版本记回原批次。可从 `git rev-parse --show-toplevel --path-format=absolute --git-common-dir HEAD` 依次核对工作树根、公共管理区和提交。示例中的确认值只用于已获准的合成输入。

```js
import { archive, readAsset, queryAssets } from './supporting-library/automation/eac.mjs'

const site = { project: 'Fixture', assetStorage: 'local', rootAlias: 'ASSETS-A' }
const binding = {
  ...site, approved: true, commonDir, root, pendingRemoval: [],
  space: { available: 100000, reserve: 1000, staging: 0, verification: 0 },
}
const base = { ...site, confirmed: true, worktree, binding }
const group = { kind: 'evidence', environment: 'dev', workId: 'EAC-01' }
const identity = { ...group, runId: 'run-01' }
const result = await archive({
  ...base, identity, owner: 'Tester', version, sourceRef: 'DMG/EAC-01/dev/run-01/index.json',
  limitations: ['synthetic'], approvedMaterials: true,
  materials: [{ name: 'report.txt', text: 'demo' }],
})
if (!result.receipt) throw Error(result.status)
const checked = await readAsset({ ...base, identity, expectedSha256: result.receipt.sha256 })
const list = await queryAssets({ ...base, group })
```

工具核对实际工作树、当前 Git 目录、公共管理区 `commonDir`、所有关联工作树和明确列出的待回收区 `pendingRemoval`。没有待回收区时传空数组。根必须已存在且与排除区互不包含。每次读写用共享解析器复核边界，拒绝链接、联接点、材料硬链接和越界。只在核实父级后按需创建子目录。

- 直接生成只用于 Local。工具面向小型合成材料，在内存中核对字节。`{ name, text }` 在独占批次内生成一份 UTF-8 原件。`name` 是单个文件名，不能与清单、设备名或同批文件重名，拒绝尾点与大小写碰撞。
- 从来源封存用 `{ name, source: 'report' }`，在 `binding.sources.report` 提供 `{ approved: true, path }`，指向目标根外的获准普通文件。模拟 Remote 将两处 `assetStorage` 设为 `remote`，使用对应别名和独立的 `binding.root`，在绑定中另给 `simulated: true` 和已存在的本地根绝对路径 `localRoot`。保留本地来源。
- 受控引用用 `{ name, reference: 'build', version, sha256 }`，在 `binding.sources.build` 提供 `{ approved: true, path, version, sha256 }`。每次都实际打开本地材料，核对版本和 SHA-256，只保存引用。不可用或不符时停止。持久引用的真实路径在 `pendingRemoval` 内时，新封存在建批前以 `reference-pending-removal` 拒绝。普通 `source` 可从待回收区复制出独立原件。
- 备份身份示例为 `{ kind: 'backups', environment: 'dev', assetType: 'database', assetId: 'DB-A', restorePointId: 'rp-01' }`。另传 `backup: { dependencies: ['demo-v1'], method: 'restore-demo', recovery: 'unknown' }`。有独立恢复证据时用 `passed` 或 `failed`，并给 `proof` 引用。

### 正式引用与重试

清单保留项目、位置、完整身份、版本、来源、时间、责任人、限制、材料名、大小、SHA-256、封存状态和核验方法。备份另记取回、依赖、恢复方法和验证状态。`sealed` 表示已封存，清单中的 `backup.retrieval` 只记录封存时取回材料的结果。重新打开目标清单并核对身份、目录内容和全部材料后，才返回 `receipt`。Local 为 `confirmed`，模拟 Remote 仅为 `simulated-confirmed`。把回执的根别名、清单相对路径、摘要和状态登记到原索引。仅凭目录查得的清单无法排除原件和清单被同时改写，交接时须比对独立保存的回执。后续验收结论在任务中追加引用，原件与清单保持不变。

封存后引用位置才列入待回收区时，读回仍核对清单与原件。若材料可取回且完整，返回 `at-risk` 和 `reference-pending-removal`，保留清单和核验结果供救援，不发成功回执。组查询报告 `partial`，该点不计入有效窗口，暂停释放旧点。解除冲突后按原回执重新读回，不改写清单。

缺配置为 `pending-configuration`，目标尚未确认或缺失为 `pending-archive`。另记 `failed`、`interrupted` 或 `unknown` 及原因。目录边界确实违规时报告 `failed/boundary`。目录检查遇到 `EINTR` 或 `AbortError` 时报告 `interrupted`，其他结果未明的 I/O 错误报告 `unknown`。即使清单已落盘也不发成功回执。无成功回执时保全来源与现场。重试先按原身份读回。相同已完成输入只核对并返回 `reused: true`，冲突、半成品或在途操作不得覆盖、接管或复制成第二套正式记录。缺件、大小不符和摘要不符分别报告 `missing`、`size`、`digest`。归档确认、业务验收与实际恢复分别判断。

## 3. 空间预检与滚动保留

每个新批次在写入前按批准根用 `statfs` 实测可用字节。实测与批准上限 `available` 取小，扣除系统及其他工作的余量 `reserve`，最低为零，再与项目剩余配额 `quotaRemaining` 取小。未设配额可省略该字段。`space` 各值均为非负安全整数。暂存 `staging` 和核验副本 `verification` 必须给出，无额外磁盘副本时均为零。峰值只计新增材料、清单及同时存在的暂存和核验副本。已占空间与受控引用的原件不重复计入。

在框架根用 PowerShell 单独试算，下例预算 100、峰值 110、缺口 10，预期返回 `insufficient` 和退出码 1。

```powershell
'{"available":150,"reserve":40,"quotaRemaining":100,"materials":70,"manifest":10,"staging":30,"verification":0}' |
  node supporting-library/automation/eac.mjs preflight
```

预检恰好够写时为 `sufficient`。实测或估算未知时为 `unknown`，超预算时报告 `gap`，两者均停止新写，旧点保留，当前操作的回收候选为空。负责人可缩小范围、安排空间或另行审批处置，不能预支未来回收的容量。

**备份。** 按环境、资产类型和资产别名分组。传 `group`、本次新点 `newPointId` 和由任务复核结果组成的 `reviews`。每项为 `{ id, sha256, order, holds }`，用清单摘要关联回执。`order` 是不重复的正整数确认序号，不按文件名或时间猜测。`holds` 是当前保护原因列表，已核实无保护才传空数组。现用、在写、未确认、被引用、锁定或唯一材料分别可标 `in-use`、`writing`、`unconfirmed`、`referenced`、`locked`、`unique`。任一保护原因均阻止该点进入候选。

1. 逐点分列完整性 `integrity`、取回 `retrieval` 和实际恢复 `recovery`。后续完成恢复核验时可在对应复核项附 `recovery: { status: 'passed', proof: 'trial-01' }`，失败用 `failed`。恢复状态来自项目提供的独立证明，工具不执行业务恢复。默认要求恢复通过。仅当项目明确允许只核实取回时，才传 `requireRecovery: false` 允许未验证恢复的点。已知失败仍受阻。
2. 新点必须是最新确认的有效点。组内有缺件、未确认、在写或不满足条件的点时先保留旧点。默认保护最近两个有效点，只有一个时也保留。重大变更可另设一个 `protectedPoint: { id: 'rp-01', name: 'upgrade', release: 'owner-approval' }`，由项目决定解除。
3. 例如 `rp-01`、`rp-02`、`rp-03` 依次确认，只有超窗且无保护的 `rp-01` 可列入 `candidates`。给它设置具名保护或引用后，候选为空。每项判断见 `points` 和 `reasons`。

**证据。** 使用项目保留期，复核项为 `{ id, sha256, retainUntil, holds }`。`retainUntil` 使用 UTC ISO 时间，如 `2030-01-01T00:00:00.000Z`。仅到期且无保护的材料可列候选。验收中、唯一、审计及法定保留分别可标 `acceptance`、`unique`、`audit`、`legal`。不套用备份窗口。

`previewRetention` 只返回预览或拒绝原因，不执行删除。回收工作树的权限不延伸到工程资产。真实处置须由项目另行确定授权、范围和复核方法。

在框架根运行 `node --test tests/eac-lifecycle.test.mjs tests/eac-retention.test.mjs`，从[封存与读回](../../tests/eac-lifecycle.test.mjs)和[预算与保留](../../tests/eac-retention.test.mjs)复验完整合成示例。框架验证不证明真实远端、灾备或业务恢复就绪。
