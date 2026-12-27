---
name: spe-verify-delivery
description: 在 SPE Framework 本仓库从实际入口独立核验候选成品和成功条件，记录交付证据或复核修复。
---

按[通用交付验证 Skill](../../../supporting-library/skills/verify-delivery/SKILL.md)把原任务的每项成功条件对应到可打开或运行的成品和准确候选。由未参与实现者从实际入口独立试用，与 [spe-review-pr](../spe-review-pr/SKILL.md) 核对同一 base 和 head。记录环境、输入、预期、实际结果与限制。独验失败或关键证据缺失时暂停交付，修复后复验受影响的条件。

将独验结论交回[任务流程](../spe-task-flow/SKILL.md#接续-spe-任务)。按原规则执行的主 PR 交 Owner 接受准确成果与范围。切换后符合工作委托的普通任务，记录接受条件的逐项证据，供执行者核对委托，无需逐次申请合并批准。不得把试用结果记作 Owner 的接受或操作授权。

验证项目初始化或[治理策略](../../../supporting-library/examples/git-workspace/rulesets.md)变更时，用工作区外隔离副本核对准确脚本版本。分别记录模拟回归和采用项目的真实回执，缺少实际生效证据时不得宣称初始化完成。SPE 自身的单主线检查不能代替采用项目的逐目标验证。
