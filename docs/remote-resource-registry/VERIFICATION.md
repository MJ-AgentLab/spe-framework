# 远程资源登记验证记录

[任务 #33](https://github.com/MJ-AgentLab/spe-framework/issues/33) 的[原意](INTENT.md)、[设计](DESIGN.md)和[计划](PLAN.md)保留 V0.1 审定时的阶段描述。本页记录 2026-12-27 已完成的本地检查。主 PR 中另行记录交付提交、平台检查和 Owner 决定。

## 验证对象

- 发布基线为 [PR #31 的合并提交](https://github.com/MJ-AgentLab/spe-framework/commit/a4bea90bbcb3465e5fa02f6d025291a0b4aa41f1)。
- 实施候选为 [14abd8e77e4d8c173dd67d1bde993963022d6882](https://github.com/MJ-AgentLab/spe-framework/commit/14abd8e77e4d8c173dd67d1bde993963022d6882)。独审、独验和 Main 的阶段四签收均针对这个版本。后续补入的交付文档另行复核。
- 使用 Windows 和 Node.js v22.18.0。只用虚拟文本和本地样例。未核实任何实际资源的配置、权限或连通性。

## 复验入口与结果

| 条件 | 复验步骤 | 已取得的证据 |
|---|---|---|
| AC01 初始化 | 从[初始化指引](../../supporting-library/skills/bootstrap-project/SKILL.md#远程资源登记)分别选择不采用、待决定和采用。切换服务器、数据库及两者，撤回选择后重新采用。 | 不采用时无表，待决定时只留未决项。按类型给出参数名称，重新采用时不恢复已清除的类型。 |
| AC02 演进 | 按[维护指引](../../supporting-library/skills/maintain-docs/SKILL.md#远程资源登记)登记虚拟 SERVER-A，新增 DB-B、变更其用途，再停用 SERVER-A。尝试复用两个别名。 | 工程师按指引查重，保留停用行，确认前不覆盖。无关正文和授权依据保留。查重由人执行。 |
| AC03 集中查询 | 从 [PROJECT 登记表](../../supporting-library/templates/PROJECT.md#远程资源登记)查九个字段，另试迁至专用文档，在 PROJECT 仅保留链接。 | 两种样例均能查到唯一正本、配置说明及 SMG 引用。独验将一处 SMG 锚点故意改错，引用检查器报告断链。 |
| AC04 边界与回归 | 对照[共享选择](../../supporting-library/skills/bootstrap-project/scripts/choices.js)、[生成模块](../../supporting-library/skills/bootstrap-project/scripts/project.js)和[回归用例](../../tests/project-definition-wizard.test.mjs)。 | 审查对照 4,800 组基线与候选输入，旧选项及授权提示一致。独立试用覆盖 14 组 CLI 选择、7 组非法输入、11 次状态切换和 7 次草稿接续。 |

在实施候选的检出根执行以下本地回归。CLI 会核对生成来源和当前提交。

```sh
node --test tests/check-docs.test.mjs tests/project-definition-wizard.test.mjs tests/smg-bootstrap.test.mjs tests/smg-lifecycle.test.mjs
```

阶段三共通过 58 项，含文档检查 8 项、项目初始化 38 项、SMG 初始化 8 项和生命周期 4 项。失败及跳过均为零。[引用检查器](../../supporting-library/automation/check-docs.mjs)检查了当时 63 份跟踪文档的 570 个本地引用，以及三份审定原件的 2 个本地引用。跳过 175 个外部引用。两岗复核了同一份原始结果，独审另行重跑引用检查。

## 手写草稿的接续限制

如在自动生成段以外手写了登记表，再用 `--resume` 选择采用登记，预览可能同时保留手写表并生成第二个同名章节。复现时原文件未被改写，引用检查也不会发现章节重复。独审将此项记为 P3，未阻断按指引操作的流程。

已有手写登记或专用正本链接时，直接沿原文逐项维护。先核对已有入口，再改动目标记录，保留唯一正本。不要用重算的草稿覆盖原文件。
