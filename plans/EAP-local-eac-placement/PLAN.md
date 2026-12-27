# EAP · 实施与验收计划 V0.1

[主任务 #42](https://github.com/MJ-AgentLab/spe-framework/issues/42) · [需求原意](INTENT.md) · [方案](DESIGN.md)

Owner 于 2026-12-28 审定本版范围及 AC01–07，批准实施。基线为 `884072408d859e0b9c35cafda4da7185904a5721`。[治理切换记录](https://github.com/MJ-AgentLab/spe-framework/issues/40#issuecomment-8127207053)适用于本次新工作。

## 验收清单

| 条件 | 场景与方法 | 通过标准 |
|---|---|---|
| AC01 | 裸仓关联工作树，个人和团队各用隔离实例运行 questions 与 draft | 建议容器下与裸仓、工作树同级的 `_engineering-assets`。不增加必答项、不指定盘符、不建目录、不改权限或仓库模式、不连接外部资源。 |
| AC02 | 普通单工作树，两种模式调用同一入口 | 推荐仓库同级的 `<project>-assets`。不增加提问或自动创建。共享文档不含凭据值及本机绝对路径。 |
| AC03 | 既有专属根、合法替代根、未知布局、未核实项目根、链接及与 Git、关联工作树或回收区重叠 | 合格根优先复用，允许指定合格替代位置，不迁移。未知或冲突仅预览或报告缺口，不猜测、不误报确认、不写入。验证既有拒绝行为。 |
| AC04 | 首次封存前，独立审查和试用隔离文件系统及合成权限元数据 | 区分根和父目录风险。父级可删除或替换根时先建议安全替代处，未知时停写。仅平台允许且负责人明确接受具体风险时才记录例外及限制。既往个案不通用。禁止真实权限变更及网络安全测试。 |
| AC05 | 从生成配置进入独立合成实例，分别归档、复读一份非敏感证据和一个备份，并预览保留 | `evidence` 与 `backups` 相对结构、回执、摘要和保留契约不变。跨工作树可读，回收临时工作树后资产仍在。不实际恢复业务或删除资产。 |
| AC06 | Remote 与存量项目回归，结合既有 EAC 及 SAD 只读证据 | 选择、远程登记与授权提示、模拟边界不变。核对旧回执按原绑定可读，注明复用证据的版本和限制。不得迁移、修改正式资产、配置或实际权限。 |
| AC07 | 基线、修改后、合并前后运行全套检查，同版独审独验并核对清理结果 | Node.js 22 原有 230 项及新增测试全通过，链接与内容一致。首次公开推送单独获准，准确主线 CI 通过，Issue、PR 和历史可查。仅按授权安全回收本工作临时实例、分支和重复件，保留正式证据。 |

## 工作分工与验证入口

1. 立项。Main 核实历史任务关闭、基线、唯一 Issue、独立工作树及三份正本。记录授权和证据，确认后进入实施。
2. 定向实施。一名实施者负责[规范](../../standards/documentation/engineering-assets.md)、[模板](../../supporting-library/templates/PROJECT.md)、[生成器](../../supporting-library/skills/bootstrap-project/scripts/project.js)、[接入指南](../../supporting-library/skills/bootstrap-project/SKILL.md)与定向测试。优先用[初始化回归](../../tests/eac-bootstrap.test.mjs)覆盖 AC01–04。
3. 集成。Main 使用 [draft.mjs](../../supporting-library/skills/bootstrap-project/scripts/draft.mjs) 的 questions、draft 及 [EAC CLI](../../supporting-library/automation/eac.mjs) 的 archive、readAsset、previewRetention，结合[路径测试](../../tests/eac-paths.test.mjs)和[集成测试](../../tests/eac-integration.test.mjs)验证 AC01–06。用两个可回收合成 Git 根，优先复用安全可重建夹具。按[检查工作流](../../.github/workflows/checks.yml)检查全部受跟踪 Markdown 和完整测试清单。
4. 独立签收。审查者核对固定提交相对基线的差异、边界、兼容性及公开内容。验收者从同一提交的真实入口独立实测适用条件。分别记录版本、环境、结果和限制，由 Main 核收。明确区分合成验证、历史证据与本次实测。
5. 交付。去标识审查后，Owner 单独确认首次公开推送的准确提交及范围。按[项目协作约定](../../docs/PROJECT.md#6-本项目的协作约定)核验主 PR、有效保护、同版检查和独立签件。合并与关单分别核实委托，缺少明确依据的动作保持待定。合并后复验主线与 CI。
6. 收尾。核对正式证据保留、关单条件和可恢复历史。仅在授权内回收本任务临时资源，登记未完成事项，完成交接和复核。

## 停止与恢复

使用小型非敏感材料，确认容量后才写入隔离实例。无需接入真实项目。若确需客户端关联，先说明合成入口的缺口并取得确认。范围、技术方向、运行时兼容性或实际权限变化时暂停相关动作。旧回执失败、检查或独验不通过时保留最小证据，只修复可复现问题并复验，不降低条件。恢复以固定基线为准，保留已有资产。
