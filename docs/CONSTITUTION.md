# SPE Framework · 工程宪法

本文件是 SPE 仓库长期治理原则的正本。首次采用须由 Owner 确认并在[任务 #40](https://github.com/MJ-AgentLab/spe-framework/issues/40)记录生效版本与范围。切换前沿用[项目协作约定](PROJECT.md#6-本项目的协作约定)中的原规则。框架对采用项目提供的能力由 [FRAMEWORK](../FRAMEWORK.md) 定义。

## 工程原则

- 按实际需求建立最小必要的工程能力。同一事实只维护一份正本，其他入口引用它。接续工作时保留原有路径、版本和决定依据。
- 限定每项操作的目标、权限和影响。保护任务外成果、凭据与私有信息。对外只交付有权公开的内容，敏感配置仅留无值引用。
- 从实际入口验证准确候选。保留可复查的成功与失败证据、限制和恢复位置，分开记录技术结论、接受决定和执行结果。

## 决策与授权

- **Owner** 决定目标、范围、重大取舍和风险边界，授予或撤回操作权限，确定接受条件并负责最终接受。任务记录保留决定、适用范围和依据。
- **执行者** 在有效委托内选择实现方式、实施、自查和交接。逐项核对授权与实际对象，权限不明、越界或风险上升时暂停相关动作，交 Owner 决定。
- **独立审查者与验收者** 由未参与该项实现的人或 Agent 担任，分别核查实际差异和试用成品。自查、平台批准及独立审验各自留证，技术通过不授予操作权限。

## 适用规范

| 责任域 | 本仓库采用的入口 |
|---|---|
| PM 项目与需求、EG 工程治理 | [需求管理](../standards/requirements/README.md)与[文档管理](../standards/documentation/README.md)规定接受基线和正本分工。 |
| VC 版本与配置、DE 开发环境 | [Git 工程管理](../standards/version-control/README.md)与[本地工程资产](../standards/documentation/local-assets.md)规定工作区隔离和配置归属。 |
| ER 外部资源、SR 安全与风险 | [身份、凭证与授权](../standards/execution/secrets-management.md)规定访问边界与无值记录。 |
| SI 软件实现、QV 质量与验证 | [工程执行](../standards/execution/README.md)与[质量保障](../standards/quality/README.md)规定实施、独立审查和验证责任。 |
| DO 交付与运行 | [协作标准](../standards/collaboration/README.md)与[工程资产管理](../standards/documentation/engineering-assets.md)规定集成、证据保全和恢复。 |

## 修订

仅在长期原则、职责边界或适用规范入口实质变化时修订。经独立审验，由 Owner 确认修订内容和生效范围。保留前版提交、路径和决定依据，复核受影响的入口与实际行为。仅调整里程碑、分工或版本范围时，更新[项目定义](PROJECT.md)和受影响的计划，保持宪法原文。
