# SPD｜源端实施计划

**V0.1** · [需求](INTENT.md) · [验收清单](ACCEPTANCE.md) · [源端 #53](https://github.com/MJ-AgentLab/spe-framework/issues/53)

## 设计与分工

以 `ee3a2a083c1219a238d6b269b9ee7c84d80f875d` 为起点。按[市场校验器](https://github.com/MJ-AgentLab/mj-agentlab-marketplace/blob/a1f053c77c3bce14c44a65efd4152872aaa7d9dc/scripts/validate-portable.mjs)区分可移植包结构与市场专有要求。市场校验依赖已登记的插件、能力和资源集合。源端单包验证只覆盖能独立检查的条件。

由 [构建器](../../supporting-library/automation/build-spe-plugin.mjs) 显式映射六份包专属文件，沿用普通 Git blob 读取与排他输出。包级文件保留目标路径，内部运行资料继续位于 `resources/`。[验证器](../../supporting-library/automation/verify-spe-plugin.mjs) 独立限定文件集合，核对清单、身份和路径。安装前必须从包外取得可信依据。

| 阶段 | 动作与放行条件 |
|---|---|
| A · 准备 | Main 核实范围和分工。Implementation 提交可编辑图标候选及实际尺寸预览。Review 核权利、依赖及公开边界。Validation 核实准入规则和验证入口。对应 AC01–03。 |
| B · 本地适配 | 按已确认的署名与选择接入素材、清单、技能界面和版本说明。同步构建、验证与 SPC 回归，在隔离目录验证同一候选。对应 AC02–06。 |
| C · 集成 | 与 [ARG #52](https://github.com/MJ-AgentLab/spe-framework/issues/52) 分树交付。ARG 负责通用 EAC，SPD 负责插件专属内容。共享入口、文档和版本按先后顺序更新。以实际主线复查包内容，重新验证受影响项。对应 AC06–07。 |
| D · 交接 | 核定正式提交和版本后，按授权构建一次、留存、独立取回。市场按原样复验，分别保留源端与市场结果。对应 AC07–08。 |

## 图标选择

2026-12-29，Owner 对照三案在 32、48、64 像素下的深浅背景预览，选定 C「启动项目」。文件夹中的起点与箭头表示从当前项目启动。按市场 [导出器](https://github.com/MJ-AgentLab/mj-agentlab-marketplace/blob/a1f053c77c3bce14c44a65efd4152872aaa7d9dc/scripts/export-icons.mjs) 以 `@resvg/resvg-js` 2.6.2、宽度 1024、关闭系统字体导出。选定 SVG 的 SHA-256 为 `26523d38d77969915546e14e60e73886e7fb3f4d168010e2c2f9c3760ebb016c`，PNG 为 `8b3781da694bca9b4bb6263de79a1ff3e5d7bb1fbd663ef7402a0aa78b6e187c`。

## 协作与停止条件

双方按 ARG 先合入、SPD 同步主线后再交付的顺序推进。共同文档先由 ARG 更新 EAC 和取件说明，SPD 同步后再更新项目入口、版本和同提交验收引用。0.3.0 仅作本地候选。共用正式构建的前提是最终提交包含两项成果、版本未占用、两方验收条件兼容且授权覆盖准确对象。任一条件变化时重新核定。ARG 取回旧件的实证独立保留。

首次公开推送前完成去标识独审并确认准确候选与范围。合并、关单、正式构建、制品留存和发行分别核对委托。以 #53 记录实际进展与决定。未获准的操作保持暂停。
