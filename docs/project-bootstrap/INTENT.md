# PBO · 项目初始化优化

[SPE Framework](../PROJECT.md) · [Issue #22](https://github.com/MJ-AgentLab/spe-framework/issues/22) · [总体实施方案](DESIGN.md) · [实施与验收计划](PLAN.md)

## 原意与接受基线

首次采用 SPE 时，工程师先在网页选择工程配置，下载草稿后还要切换到对话中补充业务目标、资源和成功条件。项目目录准备好后，执行者也可能还在框架工作区。工程师希望在 Dot 中完成定义和启动调度，让目标项目以同一份已确认的 PROJECT.md 继续，免去重复输入和误入其他目录的风险。

Owner 于 2026-12-23 12:23:59（北京时间）批准 Project Bootstrap Optimization（PBO）需求、总体实施方案和实施计划 v1，授权正式实施。本文与同目录的方案、计划是该范围的仓内记录。起点为 [main 7c89d49e](https://github.com/MJ-AgentLab/spe-framework/tree/7c89d49e2cc63c9f8aa68118381d9664527e0e28)。操作授权、实际验证和最终接受分别留证，适用[项目协作约定](../PROJECT.md#6-本项目的协作约定)。

## 成功条件

1. 工程师通过预设、封闭题和按需追问的开放题确认项目定义。PROJECT 能区分已定、待定和不适用，说明未知项影响，符合 [M/P/C 规则](../../standards/documentation/README.md#5-project-的填写与维护)。选择一项能力不授予操作权限，也不能证明它已生效。
2. 在全新具名轻量项目上，工作空间就绪后真实经历未关联暂停、用户收到提醒、人工关联、核实同一主机与目标路径再继续。能复用正确关联，拒绝错误目录。
3. 目标项目沿用同一份定义和固定 SPE 版本，只实例化已选能力。记录裁剪、实际配置与验证结果，完成一次从需求到独立审查和接受的最小任务。
4. 迁移期间旧向导可用。同一输入下，通用入口与旧向导的预设、条件裁剪和生成结果核心语义一致。真实替代通过独审后才退役独立表单与专用维护机制，保留可复用资产、回归与历史。其他 AI 和人工流程仍可采用 SPE。

## 排除范围

不覆盖已有试点或占用其他项目资源，不强制统一的 Git、托管或 CI 模式。保留 [#17](https://github.com/MJ-AgentLab/spe-framework/issues/17) 与 [PR #18](https://github.com/MJ-AgentLab/spe-framework/pull/18) 的交付历史及 [#20](https://github.com/MJ-AgentLab/spe-framework/issues/20) 确立的职责边界。不增加重复问卷、专用平台、常驻服务、自动注册、会话命名或额外权限体系。不改变无关 Pages 内容与公共 CI 的职责。
