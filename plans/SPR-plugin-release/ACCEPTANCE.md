# SPR｜0.5.0 插件交付验收清单

[SPR-02 #81](https://github.com/MJ-AgentLab/spe-framework/issues/81) 跟踪各阶段的提交、证据、限制和授权。清单随源码提交，结果按实际版本另记。候选仅供隔离验证，禁止转作正式包。[0.4.0 原清单](https://github.com/MJ-AgentLab/spe-framework/blob/6ceba3ec9ffdd81cbd6f0dee8901ee53d2bf59ae/plans/SPR-plugin-release/ACCEPTANCE.md)与[交付记录](https://github.com/MJ-AgentLab/spe-framework/issues/76)按原提交保留。

| 编号 | 通过条件 |
|---|---|
| AC01 | [PROJECT](../../docs/PROJECT.md) 源码版本和[验证器](../../supporting-library/automation/verify-spe-plugin.mjs)的插件版本分别核为 0.5.0。确认提交、基线、同版占用及历史回执。 |
| AC02 | 仅显式公开 bootstrap-project、project-adoption。两处入口、策略、必读步骤、脚本和资源齐全。原生清单及八字段回执绑定同提交 SPR 验收清单。 |
| AC03 | 按[构建手册](../../docs/plugin-build.md)在树外构建准确候选。用独立同版验证器和包外摘要复核，试用初始化补缺、首次接入与增量预览。按[项目本地配置规则](../../standards/documentation/local-assets.md#项目本地配置)核对跨工作树复用、手写指引保留和条件变化时复核，预览不写入。缺依据、篡改、截断或额外入口均停止。 |
| AC04 | 在隔离根按 spc-v1 预检、模拟封存、凭根外摘要复读。用同提交独立验证器的完整清单核对双入口和逐件摘要。沿用同一 EAC 模拟后继版本，复核 0.4.0 原取件路径和更早版本的单入口约束。拒绝缺证、错版、错误引用、漏项、多项、伪造、离线身份及格式降级。 |
| AC05 | 同一候选通过回归、独审和独验。按[首次公开推送规则](../../standards/version-control/README.md#3-同步与共享写入)复核全部新增历史、拟 PR 与授权。另核合并条件、接受提交及主线 CI。 |
| AC06 | 仅从已接受的主线提交按授权正式构建。独立核验，按[取件规则](../../docs/ENGINEERING_ASSETS.md#spe-正式插件)在批准根封存并独立复读外层回执、内包和同级回执。 |
| AC07 | 分别核准 Tag、草稿和正式 Release。v0.5.0 解引用提交与两份来源记录一致，回读发布状态、时间、URL、ID、说明和摘要。插件交接与源码发布分别签收，市场验收另计。 |
