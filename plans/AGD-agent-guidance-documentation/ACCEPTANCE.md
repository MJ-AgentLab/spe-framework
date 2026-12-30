# AGD｜Agent Guidance Documentation（Agent 指令文档治理）验收清单 V0.2

[主任务 #66](https://github.com/MJ-AgentLab/spe-framework/issues/66) · [总控方案](DESIGN.md)、[实施计划](PLAN.md)。本次只采用 Dogfooding（SPE 自身真实使用）。从本项目正常入口完成实际可达性、必要相关回归及独立审验。不另开展隔离试点项目、额外下游 Pilot 或 Marketplace 端到端。

| 编号 | 验收项 | 通过标准 | 状态 |
|---|---|---|---|
| AC01 | 前置与实际基线 | EAF、BLD、PDS 已收尾，核实主线准确提交、唯一任务与隔离工作树。AGD 归文档管理域，核对实际入口、三稿和授权。见[立项依据](PLAN.md#1-立项与依据) | 通过 |
| AC02 | 三职责及正本边界 | 阅读入口、现行指令、局部限制清晰。PROJECT 及工作记录、历史证据、实际权限独立归属，短引用非授权 | 通过 |
| AC03 | 临时指令生命周期 | 必要写入、对象范围、有效期和原任务依据具备。结束、撤回、取消时按原收尾判断，只清活动指令，保留历史及有效限制，无新增审批 | 通过 |
| AC04 | 真实入口一致性 | 实际 bootstrap 实例化的 AGENTS、maintain-docs、execute-task、SPE 自身工作入口按最小差异同步并引用同一规则。真实访问五类适用路径（宪法与项目定义、索引、任务、EAC 规则与绑定、已采用规范与 Skill），不编造未存在清单，无重复正本或门禁 | 通过 |
| AC05 | Dogfooding | SPE AGENTS 实际有效入口保留，过期段或 SAD 任务历史经核定确无依赖再清理，必要历史切换指针保留。原规范、手写限制、PROJECT 版本字段及 RLG 来源不受影响 | 通过 |
| AC06 | 独立语义审查与相关回归 | 下列典型情形从 SPE 自身实际指令及既有受影响检查核对。无单独模拟项目。文档引用与五类适用导航通过，独立审查与独立验证分别签回同一版本 | 通过 |
| AC07 | 证据保全及 PAG 衔接 | 历史事项/授权证据可从正确正本取回。不改变 LDC 已关闭状态、不在真实下游重做。后续 PAG 统一采用清单只指当前有效规范，不增设独立准入 | 通过 |
| AC08 | 交付与收尾 | 适用能力正式进入 SPE 自身生效入口并随主线交付。核对准确提交、CI、接受及安全收尾。不发版，交接规范及兼容限制 | 待验 |

### Dogfooding 核查情形与边界

| 输入 | 预期 |
|---|---|
| AGENTS 现有长期执行限制含一个历史 Work ID 来源 | 若规则现行仍必要，保留有效指令或稳定规范引用，不按关键词删除 |
| 当前 Work 的特殊限制在有效期内 | 默认任务授权/PLAN 记录。仅需要作为实际入口的最短有效指引可留，范围与到期明确 |
| 某单批候选接入已经结束 | 原 Issue/授权/EAC 读回。从活动 AGENTS 退役临时说明，不变更正式固定版本 |
| 另一个工作仍引用此指令或缺历史依据 | 保留必要指路、不盲删，不继续执行已失效授权。核实后收尾 |
| 真实权限或项目规则变化 | 仍由实际权限及原项目流程处理。AGENTS 文字不赋权 |
| 用户自定义 AGENTS 的特殊约束或层级规则 | 只修受影响条款，不覆盖其他手写有效限制，不统一所有项目全文 |

记录真实候选、验证环境与入口、受影响行为、证据位置、限制及独立意见。AC01–AC08 通过并已获工作级接受才称完成。未验证下游，不宣称统一采用已经成功。

## 阶段一签收记录

2026-12-30，主责依据转达的 Owner 阶段一决定与 #66 回读两岗签件。独立审查于 14:36:51、独立验证于 14:37:37（UTC+8）分别签回 AC01 PASS。两岗在 Windows 本机只读核对同一未提交候选。工作树 HEAD、本地及远端主线均为 `edb75a3cce771ecb87b32ec9c0cf7f46fe223273`。

| 签回时的文件 | SHA-256 |
|---|---|
| ACCEPTANCE.md | `DB38119ACC4F9CBF440CDC1EDF0E3C0FC551C8EA8EC5C6AD21B9482AD9CE9CD2` |
| DESIGN.md | `F99CB2F70AE96A393D6AB362D8DAF339ED61797391EA1687F1B07EC122622988` |
| PLAN.md | `73ABE7DEA8E8C81CE26AF8E18D089FAC68BC5D11E7C4F2A9E83526B80455809E` |

审查确认三稿与授权范围一致，保留 SAD 切换依赖。验证确认隔离、前置接受、主线检查与五类入口静态定位。主责从三稿检查本地引用，1,331 条通过，394 条外部链接跳过。阶段一仅工作记录，无新增运行产物。签回后仅将本表 AC01 状态从“阶段一独立核对中”改为“通过”，并追加本节。

后续按 PDS 对照 PROJECT 当前建设和 INDEX 同步 AGD 入口。按原审定计划，正式执行前提醒后续采用工作的负责人更新 AGD 前置依据。本阶段不启动 PAG。AC02–08 仍待验，未核验资产实际取件、临时指令行为或自身采用效果。

## 阶段二签收记录

2026-12-30，按 Owner 对阶段二最小实施及独立审验的决定，主责在阶段一的隔离树核对实际候选。[文档管理标准](../../standards/documentation/README.md#agent-指令文档)是三职责、五类适用入口及临时指令生命周期的唯一规范。项目定义只更新当前建设，索引关联工作与规范。未修改根 AGENTS、SAD 切换条件或既有测试。

独立审查于 14:48:22、独立验证于 14:48:55（UTC+8）分别签回 AC02、AC03、AC04 通过。基线为 `edb75a3cce771ecb87b32ec9c0cf7f46fe223273`。本地未提交候选含 8 个已跟踪文件的修改和 3 份工作记录。两岗核对的清单 SHA-256 为 `D85B2134E3E17A2F3AD93BD605619201CDF56750F192C7C7A6F8F47035E99E9C`。

清单按仓库相对路径排序，每行由大写文件 SHA-256、两个空格和正斜杠路径组成，以 LF 连接，UTF-8 无末尾换行。签回后仅将 AC02–04 的“待验”改为“通过”并追加本节。签回时本文件摘要为 `04BFC5AD69A69B5982FEB214D7BB2A81752C311D4D38D0C01CEC321873FDE4FF`。

| 检查 | 结果与限制 |
|---|---|
| Windows、Node.js 22.18.0，候选文档与入口 | 129 份文档，1,344 条本地引用通过，395 条外链跳过。独立验证另从 AGENTS 进入，覆盖一致。 |
| 主责定向回归 | 113 项通过，另有 1 项插件必读流程检查通过。以下为工作树根目录下的命令。 |
| 独立验证 | 22 项定向回归通过，含接续、生命周期、SAD、资产、分层、版本及插件入口。与主责检查有重叠。 |
| 同版核对 | 既有接续测试部分读取 HEAD，另从实际候选直接打开示例引用、模板、规范及 Skill。五类适用入口可定位，EAC 仅核导航及授权边界。 |

```sh
node --test tests/check-docs.test.mjs tests/dmg-bootstrap.test.mjs tests/dmg-doc-lifecycle.test.mjs tests/dmg-local-assets.test.mjs tests/sad-governance.test.mjs tests/project-definition-wizard.test.mjs tests/eac-bootstrap.test.mjs tests/eac-integration.test.mjs tests/smg-lifecycle.test.mjs
node --test --test-name-pattern="short entry gates execution" tests/spc-package.test.mjs
```

检查只用终端结果及既有自清理夹具，无新增留存产物。未实际取回受控资产、构建、推送或发布。AC05–08 待验。后续获准后，从 SPE 根入口验证实际采用、临时指令的保留和退出、在途依赖与历史取回，再按授权核对主线实际生效范围。

## 阶段三签收记录

2026-12-30，SPE 在 #66 隔离工作树的根 AGENTS.md 实际采用本次规则。以 `edb75a3cce771ecb87b32ec9c0cf7f46fe223273` 为基线，阶段二签收后的清单摘要为 `19E1A457FE82AE6700F04B4815C9961B7DBA8E9164361517664C59D321307FB2`。阶段三送审前仅调整根指令与实施计划的阶段范围。以下为本地候选运行结果，主线交付仍待 AC08。

### 从根入口实际核对

| 入口与输入 | 观察结果 |
|---|---|
| 宪法和项目定义 | 由首段打开长期原则、文档管理和当前建设。PROJECT 长期定义、历史、唯一源码版本与阶段字段保持不变。 |
| 索引与首页 | 经 INDEX 打开 README、工具索引和本仓库的工作记录。 |
| 工作任务 | 从当前建设进入实施计划，从索引打开三稿和 #66。当前有效委托仅到阶段三，推送、合并和关单不在范围内。阶段安排留在任务与计划内，未写成通用指令。 |
| 授权和资产 | 经项目选择、授权依据与工程资产手册找到绑定引用、工作批次、证据、制品和备份的取回依据，按实际授权区分可读范围。 |
| 规范与 Skill | 根入口、索引、启动、维护、执行和本仓库任务流程均可定位同一规范。已打开引用检查器及插件构建手册，未触发构建。 |

### 有效与失效指令的辨识

- **保留。** [SAD 计划](../SAD-spe-self-adoption/PLAN.md)仍有治理回归及切换前在途约定依赖。根指令保留计划、适用条件与切换登记。原有五项协作约定及其后交接段与基线一致。
- **退出。** 原计划的阶段文字不能证明今天仍在执行。取回 [#41 合入时的指令](https://github.com/MJ-AgentLab/spe-framework/blob/884072408d859e0b9c35cafda4da7185904a5721/AGENTS.md)，核对 [#40 切换登记](https://github.com/MJ-AgentLab/spe-framework/issues/40#issuecomment-8127207053)、完成状态及合入点的祖先关系。已将当次操作提示改为历史指针。首次公开推送、保护写入与合并原有授权要求继续适用。
- **阻止越界。** 复读 [EAF 验收](https://github.com/MJ-AgentLab/spe-framework/issues/59#issuecomment-8209060036)和本仓库原批次的授权、索引及回执记录。核对原授权摘要、来源索引摘要、回执摘要与历史读回结果一致。单批许可不覆盖 #66。未复用旧权限取件、改写证据或变更固定版本。
- **保全。** 原依据有缺口或仍有依赖时保留指路，暂停相关动作。本次未修改其他项目或重开已结束的工作。后续能力采用清单只需引用生效正本，不在本阶段创建。

### 版本与独立结论

独立审查于 14:55:35、独立验证于 14:56:40（UTC+8）分别签回 AC05、AC06、AC07 通过。按阶段二相同算法和下表顺序复算的清单 SHA-256 为 `C01607EB46C51AA41C71378741398D583901532E8D6776A490AB5D60E2C5168B`。核验前后文件一致。签收时仅将 AC05–07 从“待验”改为“通过”并追加本节。

| 相对仓库根的文件 | 送审 SHA-256 |
|---|---|
| `.agents/skills/spe-task-flow/SKILL.md` | `56D5BF70F003D2801E1889730BFD70685BB29F5CBE7063D190608633FA518452` |
| `AGENTS.md` | `50AB1289E53545F88995E3599F549DB44EAC0F0B0E5961F505496FD066E0043E` |
| `docs/INDEX.md` | `CDE51EAFAF75F0A1BC9B1762B1EC628121489DBA07BBBD070A1EE414514700EA` |
| `docs/PROJECT.md` | `2CDAE64F616258A18039BD3E5371466B5C2CF4D064BFC106B4D81C7C10BE1E8D` |
| `plans/AGD-agent-guidance-documentation/ACCEPTANCE.md` | `63BE2FE0010535EC690EEBFB8334D6ACEADE263D1B5AA7ACF69A5443F717A4DA` |
| `plans/AGD-agent-guidance-documentation/DESIGN.md` | `F99CB2F70AE96A393D6AB362D8DAF339ED61797391EA1687F1B07EC122622988` |
| `plans/AGD-agent-guidance-documentation/PLAN.md` | `239802D11F65F1F3DBBFB369C1511C4A5330FCAF354B844250296F37B7A536DD` |
| `standards/documentation/README.md` | `96D8194C66294F4398F1C2EA3697B4EF82F6FA51FD4E79FFEE1DC049EF247EB6` |
| `supporting-library/skills/bootstrap-project/SKILL.md` | `85CF12E5DA92332D13310922097D77BF5D18DD6935528733CB3EC95372522BC2` |
| `supporting-library/skills/execute-task/SKILL.md` | `01B137D022BD04E3EB8D61C8182C09747E69A962F6A942DF9AE4A16C53622A34` |
| `supporting-library/skills/maintain-docs/SKILL.md` | `07A1BA35F94A4D777F7BB99122A128668D926122BE4AFFBD9F900695E0033603` |
| `supporting-library/spe-plugin/skills/bootstrap-project/references/bootstrap-workflow.md` | `A2343AA9D3DA46326C3ACCF732400C11E485E72F7D8170D88E38F913D39B80AD` |

Windows、Node.js 22.18.0。主责运行阶段二的两条回归命令，在第一条追加 `tests/sad-assets.test.mjs`，118 项及 1 项入口检查均通过。独立审查运行 27 项，独立验证运行 38 项，均通过，覆盖有重叠。从 AGENTS 递归检查与全部候选 Markdown 检查均覆盖 129 份文档、1,348 条本地引用，零错误，396 条外链跳过。关键 GitHub 记录另行回读。

历史资产核对限于授权与回执元数据，未读取受控原件或封存副本。既有回归使用自清理夹具，未新增留存产物。未在下游试点，未启动统一采用、构建或发布。工作树内的采用不代表主线已经生效。
