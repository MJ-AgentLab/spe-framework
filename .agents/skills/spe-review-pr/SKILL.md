---
name: spe-review-pr
description: 在 SPE Framework 本仓库对主 PR 或子 PR 做技术审查，核对准确候选的差异、检查和合并条件。
---

读取[本仓库协作约定](../../../docs/PROJECT.md#6-本项目的协作约定)。由未参与实现者独立审查，记录准确版本、技术发现、阻塞和证据缺口。

1. **首次公开推送前。** 按[推送规则](../../../standards/version-control/README.md#3-同步与共享写入)核对拟公开的提交历史、差异、说明和证据引用。检查私有标识、本机路径和敏感材料是否已去除，记录公开范围与去标识独审结论。发现风险先阻止推送，不复述敏感值。候选变化后重核，交 Owner 单独确认。
2. **审查 PR。** 按[通用 PR 审查 Skill](../../../supporting-library/skills/review-github-change/SKILL.md)核对实际差异及完整 base、head。按[命名约定](../../../docs/PROJECT.md#命名约定)对照实际关联 Issue、任务分支、PR 标题与本次任务提交。命名不符时记下具体字段，补正并回读后再通过审查。
3. **核对合并条件。** 比对目标实际生效的保护与项目要求。主 PR 按 [main 规则集](../../../.github/rulesets/main.json)核对匹配范围、旁路、删除和强推限制、合并方式与严格同步。子 PR 核对实际目标和等价检查。确认必需检查的来源、运行提交和结果，测试合并提交的双亲须依次对应当前 base 和 head。核实平台批准、额外确认、讨论全部解决和无阻断意见。平台必需人工批准数为 0 时仍须独立审验。保护不符、版本过期、检查失败或关键证据不足时暂停合并。

将技术结论记回 PR 或 Issue。由 [spe-verify-delivery](../spe-verify-delivery/SKILL.md)核验成品，[任务流程](../spe-task-flow/SKILL.md)另核操作授权。
