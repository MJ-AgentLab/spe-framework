# ERA｜EAC 根级风险接受优化 · 总控方案

**V0.2 · 已审定**　SPE Framework · Work ID `ERA`（EAC Root Acceptance）· 工程模式 / Fast

[需求与审定依据](INTENT.md)　·　[Owner 验收清单](ACCEPTANCE.md)　·　[实施计划](PLAN.md)　·　[只读基线](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/docs/PROJECT.md)

**适用范围**　Owner 已审定方案和验收清单并批准阶段一。项目侧的风险决定与具体操作授权分别核实。本方案尚未改变现行规则。

## 1. Owner 的目标与本次取舍

同一项目、同一个已核实的 Local EAC 根、同一项仍在有效范围内的父级删除或替换风险，实际负责人只决定一次。跨 Work ID、封存批次、执行会话和已登记工作树时，执行者先核实当前事实，再引用已有决定。只有根、有效权限、责任或实质风险条件变化，才重新处理受影响的风险。

**真实对象只用一个已实例化项目。** 该项目已有树外 Local 根，两项历史工作曾为同一父级风险重复确认。它们用于说明问题，后续验收使用两个新的 Work ID。实际绑定、有效权限、接受范围与前序工作收尾状态留待获准后核实。

**根级决定依据。** 实际负责人已明确要求后续不再提醒同一根的同一项已知风险。原决定由项目受控记录保存，见[接受基线](INTENT.md#接受基线)。实施时若实际项目、根与父目录身份、有效权限及主体、责任、具体风险、授权范围均与该决定明确一致，且平台允许，则直接把这条指令作为根级接受依据。尚未整理成记录时只登记一次或补指针，已有记录直接引用，**两个真实批次均为 0 次重复询问**。不得要求 Owner 为试验重签或重述。

这条后续指令独立于过去两项工作的单批许可。它不批准其他根、其他权限或任何写操作。无法核明一致性时先停受影响的写入并补证，不再提示同一已知风险。原话仅供受控审定追溯，实例共享说明保留无值依据，公开内容去标识。

**V0.2 调整。** 采用现有项目的两个小型跨 Work ID 真实封存批次验证复用，取消另建项目及重复全流程演练。真正新根的首次确认 1 次、随后 0 次只用隔离夹具验证。其他合成负例仅补安全、变化、拒绝、不串用和旧记录兼容缺口。其余沿用可比的已有证据。前版保留在受控交接材料中。

**采用项目侧规则与记录，沿用现有工具接口。** 具体风险由有权人接受，执行者依据项目证据核对。无需给归档工具添加审批系统、权限探测器或跳过检查的开关。此次只处理 Local 父目录允许未获授权者删除或替换根的已知残余风险。根本身的越权读写、边界违规、平台禁止及任何未知权限均不可用该决定放行。

## 2. 基线核定

SPE `main` · `35d49be572eda3f496e04ee84fb327c4c2b9c323`。以下行号均指向该提交。

| 核查位置 | 当前事实与 ERA 要解决的缺口 |
|---|---|
| [工程资产规范 27–34](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/standards/documentation/engineering-assets.md#L27-L34) · [初始化指引 199–200](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/supporting-library/skills/bootstrap-project/SKILL.md#L199-L200) | 第 33 行规定个案例外不能作为本次授权，第 200 行要求不沿用旧例外。保留操作授权独立判断，明确可引用已核实的根级决定。历史 EAP 方案及 AC04 说明当时的约定，原文保留。 |
| [PROJECT 模板 30–44](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/supporting-library/templates/PROJECT.md#L30-L44) · [位置选择](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/supporting-library/skills/bootstrap-project/scripts/choices.js#L206-L214) · [生成段](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/supporting-library/skills/bootstrap-project/scripts/project.js#L60-L94) | 位置参数只有 `assetStorage`、`rootAlias`、`confirmed`。模板、生成器已有根及父目录提示，缺少查找、复用和失效指引。维持三字段、默认建议和两种布局，不加启动问题或默认接受值。 |
| [草稿来源](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/supporting-library/skills/bootstrap-project/scripts/draft.mjs#L8-L52) · [续写](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/supporting-library/skills/bootstrap-project/scripts/draft.mjs#L183-L205) · [目标侧接入](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/supporting-library/skills/bootstrap-project/SKILL.md#L179-L209) | 源码对照提交中的生成输入。自动续写要求同源、完整的工程段，插件草稿还要匹配回执。已确认、手写、旧版内容按原路径做局部差异核对。 |
| [插件入口 12、34、48、75](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/supporting-library/skills/bootstrap-project/plugin-entry.md#L12) · [构建器](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/supporting-library/automation/build-spe-plugin.mjs#L76-L137) · [验证器](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/supporting-library/automation/verify-spe-plugin.mjs#L8-L119) | 包的公开入口来自 `plugin-entry.md`，源码 Skill 转成内部 `REFERENCE.md`。包含标准、模板、生成脚本和 EAC 工具。入口与验证器固定 `0.1.0`，清单的 `acceptanceReference` 指向 SPC。只改源码 Skill 会遗漏公开入口。 |
| [路径解析](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/supporting-library/automation/eac-paths.mjs#L75-L108) · [绑定](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/supporting-library/automation/eac.mjs#L146-L191) · [新写与读回](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/supporting-library/automation/eac.mjs#L342-L405) | 工具消费项目给出的批准结果，实查 Git、路径、来源、容量、批次与摘要。工具不判断人的接受范围或主机有效权限。`reused: true` 表示原批次相同输入复核成功，不能证明跨批次复用风险决定。 |
| [初始化测试](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/tests/eac-bootstrap.test.mjs#L181-L196) · [生命周期测试](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/tests/eac-lifecycle.test.mjs#L159-L193) · [集成测试](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/tests/eac-integration.test.mjs#L16-L39) | 已查提示、合成权限、未批准根拒绝、替代根、跨树读回与测试清单一致性。合成判定只覆盖父级风险均为否的正例。尚需验证有效决定复用、条件变化和真实入口的询问次数。 |

## 3. 一份根级决定，四类独立判断

| 判断 | 依据和职责 | 生效范围 |
|---|---|---|
| 存储选择 | PROJECT 的 `confirmed` | 只确认 Local 或 Remote。别名、路径和 Full Access 均不授予写权限。 |
| 风险接受 | 项目的实际有权负责人明确接受，执行者核对范围和现状 | 只覆盖列明的父级风险。可以跨工作复用，不转授权限。 |
| 绑定与操作 | 执行者核对独立项目依据、真实权限、绑定批准及适用委托 | `binding.approved` 仍由项目按原条件提供。目标、对象、环境、动作、权限及风险须在授权内。已有授权有效则沿用。 |
| 材料与执行 | 项目核对内容、来源和材料授权，工具实测新写容量并读回 | `approvedMaterials` 与适用的 `sources.*.approved` 仍须有依据。成功回执只证明相应封存结果。 |

### 记录归属与最小内容

从目标项目唯一 PROJECT 的 EAC 节找到一份根级记录。建议优先复用项目已有的工程资产或风险决定正本，PROJECT 只留无值引用。没有独立正本的项目可直接用该节的一条记录。记录及其核验依据须能从受此风险影响的根之外取回，避免根被替换后由它自身证明可信。跨工作树核对当前生效版本，旧检出中的副本不能覆盖撤回决定。

| 应能查明 | 最小内容 |
|---|---|
| 对象 | 项目标识、Local、根别名、受控绑定引用及可区分实际根与父目录对象的身份依据。绑定须能区分主机、卷、项目及同路径重建。 |
| 风险 | 根允许的读写范围、父目录可删除和可替换两项的分别核定结果、适用主体范围、平台允许依据、风险和可能影响、已建议的安全替代位置。 |
| 决定 | 决定引用和版本、有权接受人及责任归属、决定时间及可查依据、获接受的具体能力、环境和用途范围、限制、剩余风险与保护措施。 |
| 生命周期 | 当前状态、核验依据引用、失效条件、已有期限或撤回与取代关系。未明确期限时不增加按日、按任务或按批次到期规则。 |

共享文件只留安全别名、角色、必要的无值结论与证据引用。实际路径、主机身份、文件系统对象标识、权限明细和主体清单留在项目受控来源。沿用既有正本和版本历史，不设中央登记库。新批次仅在已有索引或任务中引用决定版本及核对结论，既不逐批改 PROJECT，也不改变封存清单或回执结构。

## 4. 从下一次封存看判定顺序

1. **先核事实。** 有获准材料且拟新写时，从项目记录独立核实实际项目、绑定、规范根、父目录和本地磁盘。真实根须专属，和所有工作树、Git 管理区、待回收区及其他项目互不包含。拒绝链接、联接点、歧义、网络路径和映射网络盘。分别核实根本身的有效读写主体，以及父目录对根的删除、替换能力。读取获准的有效权限依据，不以能写入、目录名、旧截图或上次成功推断。核不清就停新写。
2. **按下表核对决定。** 同一实际根及父目录、当前权限与主体范围、责任和风险范围都能证明一致，且决定仍有效，才可复用。别名相同或规范路径相同均不够。仅别名调整时重核映射和绑定，证明对象及条件未变即可复用。能从原依据查清的事实由执行者查清。多个变化合并说明一次，只处理差异。
3. **独立核准本次操作。** 核对操作授权、绑定批准、材料审查、来源和版本，拒绝秘密、私有拓扑及未经许可数据。保留文件身份、硬链接、待回收区持久引用检查。按批准上限与 `statfs` 实测可用量取小，扣除预留后再受剩余配额约束。峰值含新增材料、清单、暂存和核验副本。未知或不足即停，保留旧点和来源，不预支清理空间。
4. **封存和独立读回。** 继续串行安排同根写入，独占建批。按 `archive` 结果保存独立回执，以原身份和 `expectedSha256` 从保留工作树调用 `readAsset`。结果未知先查原批次，冲突不覆盖。`queryAssets` 和 `previewRetention` 沿用原契约，只预览处置。安全、获准的历史读回沿用原绑定，根级接受不补授读取、删除或恢复权限。

| 当前事实 | 执行者动作 | 同风险询问 |
|---|---|---|
| 父级两项风险均无，或风险已消除 | 按普通路径核定。原风险消除后不把旧决定留作未来通行依据。 | 0 |
| 已知风险首次出现，无可覆盖的决定 | 暂停该处新写，先建议安全替代根。仍用原根须平台允许且实际负责人明确接受范围、限制与残余风险。决定落在项目根级记录。 | 首次一次，待决期间沿用同一待办 |
| 已有效接受，事实与适用范围一致 | 引用既有决定并继续其余检查。切换 Work ID、批次、会话、工作树或仅工具版本变化不重问。 | 0 |
| 根或父目录实际对象变化、权限主体或能力变化、责任转移、影响或用途超出已接受范围 | 旧记录不覆盖变更部分。重核边界、权限和风险，仍有可接受的风险时先给安全替代位置，再由有权人决定新范围。 | 仅变更部分一次 |
| 证据缺失、相互冲突、权限未知、判断中发生替换 | 停止受影响的新写，先回读、补证。确认原条件未变就复用。平台禁止、根本身越权、边界冲突均不得用接受替代修复。 | 不用反复询问代替查证 |
| 明确拒绝、撤回或原决定有明确期限且已到期 | 停止依赖该决定，保留原依据。选安全根或待有权人给出新的有效决定，不随下一批自动重提。 | 0 次自动追问 |
| 仅容量不足、材料未准、操作授权缺失 | 仅处理相应缺口。恢复后核实当前条件，仍匹配则继续复用。 | 0 |

**历史依据的处理。** 先查原文和当时的决定人。若原文已明确覆盖该项目根的同一风险，核实仍有效后可在获准的当前记录中直接引用，无需重签。明确只限单批的许可、一次成功回执、旧的 `approved` 布尔值不能推导出根级接受。范围模糊时先补证，确无覆盖才处理一次根级决定。拒绝、未决或已撤回均不因重试而复位。前序工作的原记录、历史 EAP / EAC / SPC 工作文档、旧索引和封存件保持原状。

## 5. 目标项目定向采用与后继插件

### 真实实例验收

**待指定前序工作实际正式收尾并有依据后，才开始目标侧验收。** 不得提前探查、建树、试写或干扰在途工作，不增加轮询、定时任务或循环提醒。按目标项目的授权与约定，从真实入口定位独立登记的 worktree，核对根、分支和固定版本。不得借用前序工作的工作树、材料或历史批次。无需新建另一项目，也不将 SPE 的 `SPE-LOCAL` 与目标项目的根混用。

| 环节 | 可观察的行为及证据 |
|---|---|
| 定向采用 | 从目标入口找到当前 EAC 正本和受控依据，核对来源。经授权最小调整当前 EAC 指引、适用版及根级记录或指针。保留原有位置、手写限制及授权边界。 |
| 首批 A | 在已核实的目标根上，核对原风险决定的适用性。明确一致则据此登记或引用同一个决定，新增风险询问 0 次。其余条件满足后封存一份小型、无敏感、获准的本次验收材料。 |
| 次批 B | 以另一独立 Work ID 从目标项目入口重新接续。执行者自行取回同一决定及有效依据，重新核查相同事实、真实权限、授权、材料与容量，条件一致时风险重问 0 次。封存第二份小型材料，身份、回执均独立。 |
| 回读 | 通过原任务索引找到两份独立回执和一份决定，逐一按原身份和清单摘要读回。能从当前有效入口重建两次核对及问答次数，且无需改动任何旧批次。 |

真实验收只允许同条件下 A、B 各 0 次风险重问，不能将首批补登记计作新接受。若现场已无该风险，正常核定且不征求虚假接受，单列缺少真实风险复用证据的影响，交 Owner 核定剩余范围。遇到根或实质条件变化按第 4 节处理，不将变化场景计作同条件复用通过。无论何种情况均不修改主机 ACL、不扩权、不访问或操作目标业务服务，不动在途工作、历史工作记录及正式证据。

### 适用入口

**已实例化项目。** SPE 主线变化不会自动刷新目标端固定版本。先核对目标 README、AGENTS、PROJECT 的唯一正本、固定来源、局部规则与手写内容。先做差异预览，实际写入限获准的目标项目当前采用范围。沿用当前绑定，在 EAC 节补决定或唯一指针，必要时仅调整 EAC 相关执行指引和版本依据。按目标项目实际使用的来源固定获准的源码完整提交，或经核验的后继包和外部回执。局部采用时写清新旧适用范围和优先关系，不能静默混用两版资源。复核后重复接入应零差异。无授权只交差异清单，旧版继续按其有效规则运行。

不整库升级，不重新 bootstrap，不用新版 `--resume` 重生旧稿，不更换位置、修改目标权限或迁移历史资产。SPE 自用也遵守同一边界。[当前 PROJECT](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/docs/PROJECT.md#L66-L70) 的 `SPE-LOCAL` 只说明存储选择和预算设计，[自用操作说明](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/docs/ENGINEERING_ASSETS.md#L5-L13) 与 [授权登记](https://github.com/MJ-AgentLab/spe-framework/blob/35d49be572eda3f496e04ee84fb327c4c2b9c323/docs/AUTHORIZATION.md#L18) 不能用来推定现有根风险已接受。实际使用时另据项目受控事实判断。

**正式插件。** [SPC #44 验收记录](https://github.com/MJ-AgentLab/spe-framework/issues/44#issuecomment-8145531635) 给出 `spe-framework` 0.1.0 正式目录制品 SHA-256 为 `aca4c2f2354a6906f799d824973db38cb102f54174f01bd3f0223ce8a3457278`。它与清单摘要用途不同。本轮只核对记录，未打开或重算封版包。旧目录、包、清单、取件回执、签件、安装副本及版本指向原样保留。不得就地补丁、重用旧版号替换内容或以新验证器重签旧包。

计划从核准的新提交以独立新版本生成后继制品，沿用唯一公开入口 `bootstrap-project`、内部资源布局和外部信任链。新清单的验收引用指向同一提交可定位的 ERA 验收清单，沿用 SPC 约束的部分由该清单引用。核对源码、公开入口、内部参考、模板、生成结果和下游验证器。新回执只绑定新包。正式来源与候选有差异时按影响补验，拒绝错配和静默回退。向 SPD 提供独立取件依据，市场登记、发布、安装切换另按授权处理。

## 6. 审定边界

Owner 已审定 [AC01–AC10](ACCEPTANCE.md)。优先沿用项目判断、当前 CLI 和回执格式，目标项目定向采用并实测两批，插件另版交付。无主机 ACL 变更、扩权、数据库、定时任务、每批审批或历史改写。若独立试用证明入口仍在重复询问，先修正可定位的规则或入口，涉及运行时接口或权限模型变化时另交 Owner 决定。
