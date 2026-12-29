# SPD｜源端实施计划

**V0.3 · 显式入口补丁** · [需求](INTENT.md) · [验收清单](ACCEPTANCE.md) · [源端 #53](https://github.com/MJ-AgentLab/spe-framework/issues/53)

## 0.3.1 后继候选

从 [0.3.0 合入提交](https://github.com/MJ-AgentLab/spe-framework/commit/9fc074264718edc87641a7f8b12e4061381dcfcc) 建立独立工作树。保留原包、回执和市场候选。缩短唯一技能入口，前置权限及停止条件，将[完整操作步骤](../../supporting-library/spe-plugin/skills/bootstrap-project/references/bootstrap-workflow.md)作为必读文件加入原包清单。按 AC01–06 复验受影响部分，按 AC09 复现原调用并对照实际输入。独立审验与市场核收后，另核公开范围。合入及正式制品仍按 AC07–08 分别核准。

## 0.3.0 设计与分工

以 `ee3a2a083c1219a238d6b269b9ee7c84d80f875d` 为起点。按[市场校验器](https://github.com/MJ-AgentLab/mj-agentlab-marketplace/blob/a1f053c77c3bce14c44a65efd4152872aaa7d9dc/scripts/validate-portable.mjs)区分可移植包结构与市场专有要求。市场校验依赖已登记的插件、能力和资源集合。源端单包验证只覆盖能独立检查的条件。

由 [构建器](../../supporting-library/automation/build-spe-plugin.mjs) 显式映射六份包专属文件，沿用普通 Git blob 读取与排他输出。包级文件保留目标路径，内部运行资料继续位于 `resources/`。[验证器](../../supporting-library/automation/verify-spe-plugin.mjs) 独立限定文件集合，核对清单、身份和路径。安装前必须从包外取得可信依据。

| 阶段 | 动作与放行条件 |
|---|---|
| A · 准备 | Main 核实范围和分工。Implementation 提交可编辑图标候选及实际尺寸预览。Review 核权利、依赖及公开边界。Validation 核实准入规则和验证入口。对应 AC01–03。 |
| B · 本地适配 | 按已确认的署名与选择接入素材、清单、技能界面和版本说明。同步构建、验证与 SPC 回归，在隔离目录验证同一候选。对应 AC02–06。 |
| C · 独立交付 | 从主线基线审查 #53 的完整增量，核对源码与插件版本、文档和实包。完成同版审验并确认公开范围后，另按授权提出主 PR，核实保护、CI、讨论与实际合入提交。对应 AC06。 |
| D · 交接 | 核定正式提交和版本后，按授权构建一次、留存、独立取回。市场按原样复验，分别保留源端与市场结果。对应 AC07–08。 |

## 图标选择

2026-12-29，Owner 对照三案在 32、48、64 像素下的深浅背景预览，选定 C「启动项目」。文件夹中的起点与箭头表示从当前项目启动。按市场 [导出器](https://github.com/MJ-AgentLab/mj-agentlab-marketplace/blob/a1f053c77c3bce14c44a65efd4152872aaa7d9dc/scripts/export-icons.mjs) 以 `@resvg/resvg-js` 2.6.2、宽度 1024、关闭系统字体导出。选定 SVG 的 SHA-256 为 `26523d38d77969915546e14e60e73886e7fb3f4d168010e2c2f9c3760ebb016c`，PNG 为 `8b3781da694bca9b4bb6263de79a1ff3e5d7bb1fbd663ef7402a0aa78b6e187c`。

## 协作与停止条件

2026-12-29，Owner 决定暂停 [ARG #52](https://github.com/MJ-AgentLab/spe-framework/issues/52)，由 #53 独立推进。V0.1 中先合入 ARG、共用一次构建的安排已取消。保留原有 EAC 实现、项目专属留存路径和历史验收依据，取件不依赖 #52 的工具或模板。以后恢复 #52 时，由该任务重新核对共同文档和制品影响。

[源码版本](../../docs/PROJECT.md)与[插件版本](../../supporting-library/automation/verify-spe-plugin.mjs)分别以 0.3.1 送审。保留唯一显式入口和既有初始化能力。先在隔离目录核验准确候选，复查相对主线的全部可达提交与对象。主线或候选变化后重核差异和受影响证据。

合入后按[手册](../../docs/plugin-build.md)核对最终主线 SHA、版本占用及独立授权。正式插件仅从该合入提交构建一次。独立取回并核验后，按[发布约定](../../docs/PROJECT.md#github-release)另核源码发行，回读 Tag 和 Release 后将原样制品交接市场。

首次公开推送前完成去标识独审并确认准确候选与范围。合并、关单、正式构建、制品留存和发行分别核对委托。以 #53 记录实际进展与决定。未获准的操作保持暂停。
