# SPD｜源端插件验收清单

**V0.3 · 显式入口补丁** · [需求](INTENT.md) · [实施计划](PLAN.md) · [源端 #53](https://github.com/MJ-AgentLab/spe-framework/issues/53)

本清单定义通过条件。按准确提交记录环境、检查者、时间、实际结果、限制和证据。合成测试、离线候选、正式制品和市场安装分别记录。

| 编号 | 检查与通过条件 |
|---|---|
| AC01 | 核对包内代码、文档、模板、示例和图标的来源与许可，核实署名、年份和必要的第三方声明。包内 LICENSE 与根清单 MIT 一致。区分外部运行条件、开发工具和随包依赖。 |
| AC02 | `plugin.json` 使用 1.0.0 schema，根级无 skills 字段，唯一 SKILL.md 位于 `skills/bootstrap-project/`。OpenAI 扩展含长描述、Developer Tools、Read/Write 和 1–3 条仅调用自有入口的提示，每条原文至多 128 个 Unicode 标量值。技能的 `agents/openai.yaml` 有名称、短说明、自有入口提示和布尔值 `allow_implicit_invocation: false`。 |
| AC03 | 按[品牌规则](https://github.com/MJ-AgentLab/mj-agentlab-marketplace/blob/a1f053c77c3bce14c44a65efd4152872aaa7d9dc/docs/rule/%5BSTANDARD%5D_Brand_Identity.md)核对选定 SVG 与导出的 1024 方形 PNG。复验导出字节、解码、5 MiB 上限、透明外角和 32、48、64 像素深浅背景效果。logo 与 composerIcon 同指 `./assets/icon.png`。 |
| AC04 | 指定提交的 README.md、CHANGELOG.md、LICENSE、两份图标、技能 UI 文件和必读操作步骤逐字节进入相应路径。入口仅转换必读链接为安装相对路径，核对包内链接、逐文件摘要和目录闭包。隔离重复构建同一测试提交所得回执一致。拒绝非普通源文件、工具错版和覆盖。 |
| AC05 | 用同版独立验证器拒绝缺件、额外入口、篡改、别名链接、错版及错误外部依据。以 [SPC 包测试](../../tests/spc-package.test.mjs) 验证反例，以 [交接测试](../../tests/spc-handoff.test.mjs) 验证包外核验、项目补缺与草稿流程，复查入口和 EAC 初始化回归。 |
| AC06 | 源提交、清单、插件版本来源、入口与交接说明一致。实际读回该提交的本清单。独立审查差异、权利及公开范围，独立验收同一候选。确认相对主线的变更仅覆盖 #53，沿用原有 EAC 和初始化行为。再核主 PR、检查和主线提交。 |
| AC07 | 从获准正式提交构建一次，经核准留存并独立取回。比对文件数、字节数和下列八字段。旧件与回执可按原版本核验。复核包外回执和同提交验证器各自的 SHA-256，候选不得转作正式件。 |
| AC08 | 交接准确制品、独立验证器来源、可信回执、许可和限制。受控材料留在包外。由市场跟踪注册与原样复验，源端回读交接结果，记录接受决定和余项。 |
| AC09 | 隔离安装同一候选，先用包外独立依据核实副本。用 Codex CLI 0.147.0 实查普通发现与显式选择，确认唯一命中安装缓存。两次显式调用均须在实际模型输入中读到完整入口，包括前置停止条件、必读引用和结束标识。按入口解析实际文件，复核摘要、可读性和初始化五步。单独执行补缺与草稿，确认目标无写入，验后卸载并清退临时安装和测试目录。分别记录指令送达、脚本结果及未覆盖的模型行为。 |

## 回执一致性

逐项对照可信的 `spc-receipt.json`，核实 `formatVersion`、`name`、`pluginVersion`、`sourceRepository`、`sourceCommit`、`acceptanceReference`、`manifestSha256` 和 `artifactSha256`。验收引用指向本仓库同一完整提交下的 `plans/SPD-plugin-contract/ACCEPTANCE.md`。目录摘要覆盖逐文件记录和清单自身记录，回执独立于包目录。
