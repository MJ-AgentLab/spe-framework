---
name: spe-verify-delivery
description: 在 SPE Framework 本仓库从实际入口核验候选成品和成功条件，准备 Owner 验收或复核修复。
---

按[通用交付验证 Skill](../../../supporting-library/skills/verify-delivery/SKILL.md)把原任务的每项成功条件对应到可打开或运行的成品和准确候选。依据[本仓库维护约定](../../../AGENTS.md#owner-与-codex-如何推进任务)取得并记录独立试用，说明覆盖、缺口和待决定事项，交给 Owner 验收。PR 平台与技术条件由 [spe-review-pr](../spe-review-pr/SKILL.md)核对。

验证项目初始化或[治理策略](../../../supporting-library/examples/git-workspace/rulesets.md)变更时，用工作区外隔离副本核对准确脚本版本。分别记录模拟回归和采用项目的真实回执，缺少实际生效证据时不得宣称初始化完成。SPE 自身的单主线检查不能代替采用项目的逐目标验证。
