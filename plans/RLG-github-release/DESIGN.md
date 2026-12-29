# RLG｜设计与接口核定

**V0.3 · 阶段一接口核定记录**

[需求基线](INTENT.md) · [实施计划](PLAN.md) · [验收清单](ACCEPTANCE.md)

## 现有能力与缺口

在 [#48 的主线起点](https://github.com/MJ-AgentLab/spe-framework/commit/b4724422826c4916bf330f7f1e08ae47045d29f0) 上核对下列职责。表中记录阶段一的判断。阶段二按[计划](PLAN.md)接入[发布规范](../../standards/collaboration/README.md#5-github-release)。

| 入口 | 已有职责 | 后续最小变化 |
|---|---|---|
| [Git 管理](../../standards/version-control/README.md)与[分支策略](../../standards/version-control/workspace-policy.md) | 选择基线、分支流向、发布与回灌目标。Git Flow 已要求记录接受结果和适用 Tag。 | 复用正式线和准确接受提交，只增加必要的规范引用。单主线和 Git Flow 各沿用项目策略，不改分支生成或保护。 |
| [GitHub 协作](../../standards/collaboration/README.md) | 现有四节覆盖 Issue、PR、审查、合并和回读。 | 在这里用独立章节承载唯一的 GitHub Release 标准与最小示例。允许只用 GitHub Release 而不采用 Issues 或 PR，避免误套合并条件。 |
| [执行标准](../../standards/execution/README.md)、[授权](../../standards/execution/secrets-management.md)、[质量保障](../../standards/quality/README.md) | 执行标准已将发布指向协作标准。授权核对和独立审验分别有正本。 | 让执行入口直达发布章节，沿用已有证据，不授予自动发布权。通过 [AGENTS](../../AGENTS.md)、项目定义与[索引](../../docs/INDEX.md)检查可达性。 |
| [项目模板](../../supporting-library/templates/PROJECT.md)与[初始化指南](../../supporting-library/skills/bootstrap-project/SKILL.md) | 模板已有分支与交付、发布与运行验收提示，缺少可选的版本来源登记。 | 在既有 PROJECT 维护一处选择与规则，指向版本字段。存量项目先盘点再预览差异，保留手写内容与旧历史。 |
| [选项](../../supporting-library/skills/bootstrap-project/scripts/choices.js)、[草稿入口](../../supporting-library/skills/bootstrap-project/scripts/draft.mjs)、[生成模块](../../supporting-library/skills/bootstrap-project/scripts/project.js) | 选项按托管方式裁剪，草稿校验来源和续写参数，生成模块输出 PROJECT。 | 通过实际对话入口验证显式启用、未启用和接续。复用共享生成链路，避免通用字段与专用段落重复。仅在需要时调整参数解析。 |

在干净起点使用 Node.js 22.18.0 运行 `node supporting-library/skills/bootstrap-project/scripts/draft.mjs questions hosting=github governance=full workspace=bare`，再以 `draft` 替换 `questions`。将托管改为 `local` 重复。两组各返回 22、13 个可选字段，均无发布专项，草稿均指向该起点。此结果仅描述接入前的基线。

[插件验证器](../../supporting-library/automation/verify-spe-plugin.mjs)按固定清单收录协作标准、模板和上述脚本。复用已收录文件可避免新增资源路径。后续核对[插件入口](../../supporting-library/skills/bootstrap-project/plugin-entry.md)与源码链接差异，只做必要的兼容回归。保留既有安装包、版本与回执，不开展插件发行。

[交付检查器](../../supporting-library/skills/create-or-reuse-pr/scripts/check-delivery.mjs)在 release 和 hotfix 路径检查提交、版本与证据引用，不能单独证明 GitHub 正式发布。后续从[执行手册](../../EXECUTION_HANDBOOK.md)和[任务执行入口](../../supporting-library/skills/execute-task/SKILL.md)验证规范可达，优先扩展[项目定义回归](../../tests/project-definition-wizard.test.mjs)与[入口回归](../../tests/spc-entry.test.mjs)。

## 发布关系与验证

项目决定是否发布，默认建议 SemVer 和 `v<version>`，允许登记既有映射。单主线通常取已接受的 main 提交，团队按约定正式线核实。完整追踪记录须能把仓库、版本、Tag 解引用后的完整提交、Release URL 和状态、变更说明与接受依据对应起来。制品关联按需选用。

用一个实例验证准备、查重和准入、形成准确 Tag、形成 Release、独立回读。重点区分带注释 Tag 的对象与目标提交、Draft 或 Pre-release 与正式发布、合并授权与发布授权。冲突或未知状态先停写核查。已正确发布的同版只读复用，历史有实质变化时按项目策略另起版本。避免规定外部构建与 Tag 的相对顺序。

[验收清单](ACCEPTANCE.md#核验结果)区分轻量夹具与真实发布。现有 [CI](../../.github/workflows/checks.yml) 和[工程资产管理](../../standards/documentation/engineering-assets.md)分别承担检查与证据保全。归档写入仍受原有授权、位置和容量约束。
