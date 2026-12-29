# SPD｜SPE 插件准入适配

**V0.1 · 2026-12-29** · [项目定义](../../docs/PROJECT.md) · [源端 #53](https://github.com/MJ-AgentLab/spe-framework/issues/53) · [实施计划](PLAN.md) · [验收清单](ACCEPTANCE.md)

## 需求来源

[Marketplace #310](https://github.com/MJ-AgentLab/mj-agentlab-marketplace/issues/310) 需要原样接收一个能独立验证的 SPE 插件。现有 [0.2.0](https://github.com/MJ-AgentLab/spe-framework/releases/tag/v0.2.0) 缺少市场要求的包级许可、使用说明、版本记录、展示资源和技能界面配置。Owner 选定保留市场准入规则，由 SPE 补齐后交付新版。

## 源端范围

1. 保持 Skills-only 形态。根清单遵循 Agent Plugin 1.0.0，唯一公开入口为 `$spe-framework:bootstrap-project`。保留从目标项目起草、补缺、审定及按授权初始化的流程。
2. 为 MJ AgentLab Marketplace 补齐展示和分发材料。Owner 已确认 MIT 再分发权。按实际包核实署名、第三方声明与原创图标选择，许可范围不外推到整个仓库。
3. 从指定提交生成封闭文件清单，由接收者借助包外可信回执和独立取得的验证器复核同一制品。保留 [PSA 原验收依据](../PSA-publishing-self-adoption/ACCEPTANCE.md) 和旧版原件。

本任务不扩展通用框架能力，不增加技能、MCP 服务或安装器。市场登记、发行、安装与客户端实测由 #310 跟踪。Owner 依据本次验收结果决定接受范围。
