---
name: bootstrap-project
description: 用对话起草或接续同一份 PROJECT.md，确认工程选择和项目边界，核实工作空间、人工关联及正本后交给目标项目。
---

# 用对话启动项目

工程师、Dot 或其他 Agent 可直接读本页，无需安装。先对照[新项目启动步骤](../../../EXECUTION_HANDBOOK.md#1-新项目启动project-bootstrap)找出首个未完成动作。已有 PROJECT 或交接记录时，先打开原文，复述已定选择、关键未知和下一步。工作空间已就绪时先[复核现场](#核实关联并交接)，不要重跑初始化。

## 从工程选择起草

1. **认准来源。** 使用可取回的固定 SPE 版本。Git 检出中核对仓库身份、`git rev-parse HEAD` 全长提交和 `git status --short`，确保采用的文件与该提交一致。已有草稿沿用其中的提交，查不到就标明缺口，先找回依据。改变采用版本须说明差异并确认影响。
2. **沿用默认分工。** SPE 默认 AI-native。人负责决策、授权和最终接受，AI 负责规划和实施，由未参与实施的上下文独立验证。可换其他 Coding Agent 或由人完成具体步骤。不问协作模式。Codex 仅为工具选项，默认待定。分工、使用工具和取得操作授权各自核对。
3. **只问未决定的维度。** 先读已有回答，按下面的顺序一次问一题。给出符合项目需要的推荐和理由，不代选。已经回答两题就直接核对差异。

   - **代码放在哪里？** 仅本地 Git（`hosting=local`），或 Git + GitHub 托管（`hosting=github`）。无远端需要时推荐前者，减少依赖。需要远端共享时推荐后者。
   - **本阶段需要哪种工程治理？** 基础配置（`governance=basic`），或完善配置（`governance=full`）。轻量单任务可从基础开始，需要更强隔离和可追溯验证时推荐完善。托管不决定治理。

| 已选托管 | 基础配置建议 | 完善配置建议 |
|---|---|---|
| 仅本地 Git | 本地记录任务、测试与接受结果 | 本地隔离任务，保留验证、失败、修复、复测与独审证据 |
| Git + GitHub 托管 | 远端保存代码，可沿用本地任务与验证，无需启用 PR 或 CI | 按需采用 Issue、PR、CI 和合并条件，逐项验证实际生效情况 |

**再谈差异。** 展示适用建议及影响，可整组确认或逐项裁剪。只追问会影响下一步的差异，例如团队分工、工具、容器、服务、部署或运行限制。区分建议、已定计划、明确不采用、待决定、请 AI 提议和不适用。预选和沉默均不算同意。父项未知时暂不问子项。更改前说明失效项和冲突，等有权人决定。切换后重算建议，保留另一维度、仍适用的显式选择和业务回答。不要恢复已失效的子项。

### 调用与接续

在 SPE 检出根用 Node.js 22 和 Git 运行[只读脚本](scripts/draft.mjs)。下例先查看两次缺项，再预览选择和裁剪。示例值只用于演示。

```sh
node supporting-library/skills/bootstrap-project/scripts/draft.mjs questions
node supporting-library/skills/bootstrap-project/scripts/draft.mjs questions hosting=local
node supporting-library/skills/bootstrap-project/scripts/draft.mjs questions hosting=local governance=full
node supporting-library/skills/bootstrap-project/scripts/draft.mjs draft hosting=local governance=full "dev=local,remote" external=ai
```

- `questions` 只返回下一道缺题。已知治理时可单传 `governance=full`。两题齐备后 `questions` 数组为空，`fields` 列出可用配置、填写时机、当前值与状态，供核对差异。勿把列表逐项重问。`options` 依次给出值、显示名、影响，`exclusiveChoices` 中的值只能单选。
- 两题后按顺序带上已有修改，再追加 `字段=值`。多选传完整列表。先用 `questions` 查看 `cleared` 中的失效项和 `answers` 中保留的输入。比如关闭 CI 会清除 Runner 和必需检查，保留仍适用的 PR 决定。每个已确认的具体字段都要显式传入，包括明确接受的推荐值。未确认建议仅供讨论。
- `draft` 读取 SPE 检出提交，输出 Markdown 到终端。把已有业务回答填回原段，在获准位置维护同一份 PROJECT.md。无写入授权时在回复中给出正文。本地未发布的提交从原检出取回。
- 接续本版对话草稿时，在命令模式后加 `--resume "原草稿路径"`，例如 `node supporting-library/skills/bootstrap-project/scripts/draft.mjs questions --resume "PROJECT.md" hosting=github`。把示例路径换成实际文件。核对差异后改用 `draft` 预览。脚本依据草稿中的续写参数重算工程段，保留业务内容和授权、验证记录。不要将输出重定向到输入文件。已有手工修订、旧版或网页草稿时直接沿原文逐段核对，保留已答内容和决定依据。非零退出时先检查输入、适用性和版本。

无脚本环境可直接读[共享选择定义](../../../site/project-definition-wizard/choices.js)中的 `fields`，依次按 `isApplicable`、`optionsFor` 和 `resolveChoices` 判断适用性、可选值和联动结果。网页旧预设仅供内部对照。[生成模块](../../../site/project-definition-wizard/project.js)的 `generateProject` 直接拼接 Markdown，`continuation` 提供续写提示。[PROJECT 模板](../../templates/PROJECT.md)规定内容，不由脚本解析。项目另有做法时可直接按模板填写。

## 从草稿到确认基线

- **每轮只问最影响下一步的问题。** 先读已有材料，沿草稿中的开放题追问。比如“谁在什么场景遇到什么问题？”回答后把目标写回原段，再问“本期必须交给他什么，哪些明确不做？”用可观察的输入和结果追问“怎样才算完成，由谁接受？”同步补齐项目名、简介、负责人、阶段、已纳入需求及其依据、可用资源和限制。能在授权内查明的事实由执行者核实。
- **按[填写规则](../../../standards/documentation/README.md#5-project-的填写与维护)审读。** 问法与填写时机分开。M 首次覆盖足以规划的事实，包括已知环境、技术、治理、安全边界及重大风险。P 随决定补齐。C 只在适用时展开，已影响可行性的约束首次就写。未知写清影响、可先做的工作、核实人、最迟环节与恢复条件。核心目标或验收仍无法判断就保留草稿，暂停依赖部分。已核实没有才写“无”。
- **处理冲突。** 例如已选仅本地 Git，又要求 GitHub 必需检查阻止合并。指出冲突及影响，给出本地等效检查或改用托管并配置 PR 和 CI 的成本、建议和理由，等有权人决定。保留原选择，未决期间只做无依赖的事。决定后重算选项并同步正文。选择、操作授权、已生效事实、验证和最终接受分别记录。
- **固定同一份文件。** 将已答问题替换成项目事实，清理续写参数、临时提示、占位和无用项，将未确认建议转为真实未决项或移除。呈交准确全文、拟生效范围和剩余限制，取得负责人明确确认。按[基线规则](../../../standards/documentation/README.md#3-命名修订与归档)记录接受方、时间、决定依据和准确版本。用提交加路径或可取回的只读快照保留当时内容，另从确认版本计算 SHA-256 供交接比对。可在决定记录中标明生效，若改写文件状态则让确认覆盖最终文件。后续原位修订，保留前版和决定链。

## 准备工作空间

按手册 1.01 核实授权的主机、规范绝对目录、已有文件和访问条件。检查父目录归属、重定向与上层仓库。非空时先辨认项目及已有成果，身份不明或已有不同正本就停，保留现场。仅按已选方案和操作授权建立或复用最小工作空间。采用 Git 时按[工作区步骤](../manage-git-workspace/SKILL.md#确认工作位置与起点)核对实际工作树根、公共仓库、分支、基线、修改和适用的远端身份。裸仓库选择具体工作树。创建仓库、推送和改平台规则各自核对授权。

在获准位置安放同一份已确认的 PROJECT.md，核对内容和版本。原快照只供追溯。若尚不能安放，先补齐授权或路径，保留原文。目录为空、只有 Git 元数据或正本缺失时不能接续。写入结果不明时按[执行标准](../../../standards/execution/README.md#3-处理写入结果与中断)回读，未查清前不重复写入。

达到 `workspace-ready` 后，按[交接约定](../../../standards/execution/session-maintenance.md)在获准的原记录或当前回复中交接。仅总结时只在回复中说明。以下字段可合为一段，私有路径和身份留在获准渠道，省去凭据。

> 项目名与授权范围 · 实际主机和规范绝对根 · 仓库身份与基线（如有）· PROJECT 正本绝对路径、确认依据、可取回版本及摘要 · SPE 来源与固定提交 · 已确认与未决事项 · 预期客户端项目和关联位置或无需关联的依据 · 当前状态、最后已核实结果、首个未完成动作和恢复条件

## 核实关联并交接

1. **需要客户端时先查关联。** 协调入口从客户端可见的项目详情或获准的只读接口核对关联对象、主机和规范绝对根。缺失、错配或无法证明时停在 `awaiting-association`，只暂停依赖该工作区的步骤。Dot 在用户可见处发出下面的具体提醒，替换括号内容。禁止写内部配置、自动注册、模拟授权或索取凭据。

   > 请在（主机）的客户端中手动把（项目名）关联到（规范绝对目录），完成后告诉我。我会重新核对关联、实际执行根和（PROJECT 路径及版本），一致后才继续（下一步）。如果已关联到其他目录，请先保留原有工作。

2. **回读再比较。** 收到回复后重新取证。已正确关联直接复用并做相同复核。只在匹配的目标上下文做只读核验，检查实际主机与自然执行根，不能先切目录制造匹配。项目名相同、相对路径、同路径不同机器、上级目录或仅口头确认均不足。无需客户端的工程师或其他工具直接核对实际执行位置。重新核对仓库身份、预期初始文件、正本内容及确认版本，取回同一版 SPE 并核对提交和采用文件。缺失、错配或无权限时停止交接，记录差异及重查条件，勿探查其他项目。

   可在实际执行根用[只读核对脚本](scripts/check-target.mjs)比对本机、目录和正本字节。下例用 PowerShell，`$speRoot` 为已核实的 SPE 检出绝对路径，前四个参数来自交接记录，最后两个来自客户端独立读数。主机采用 `node -p "require('node:os').hostname()"` 对应的名称，路径采用本机真实规范绝对路径。摘要用确认时保存的 `(Get-FileHash -LiteralPath $confirmedFile -Algorithm SHA256).Hash.ToLowerInvariant()`，不可从待查文件现算回填预期值。

   ```powershell
   $check = Join-Path $speRoot 'supporting-library/skills/bootstrap-project/scripts/check-target.mjs'
   node $check $expectedHost $expectedRoot $projectFile $confirmedHash $clientHost $clientRoot
   if ($LASTEXITCODE -ne 0) { throw '暂停交接，核查差异' }
   ```

   只有流程本就无需客户端时，才将最后两个参数替换为 `--direct`。脚本要求根内常规 PROJECT.md 文件且路径不经过链接。它无法读取客户端、证明输入来源或确认授权。无 Node 时逐项人工实核，取回确认版与现场文件比较。任何一项证据缺失都不能通过。

3. **接续而不重建。** 全部匹配才记录 `association-verified` 及证据，交给目标负责人进入 `instantiate`。目标端先读原委托、同一 PROJECT、交接和固定版本的[手册 2.01 与 2.02](../../../EXECUTION_HANDBOOK.md#1-新项目启动project-bootstrap)，从首个未完成动作续做。现场变化重新核验。目标工作留在目标项目。链接正本到项目入口，记录采用范围、裁剪理由、实际位置、权限与实测结果。只启用已选能力，分别验证适用的工具、远端、PR、CI、检查来源及规则生效情况。
4. 用[最小任务](../../../EXECUTION_HANDBOOK.md#3-任务交付task-delivery)检验链路。由未参与实施者从目标入口复核，接受方确认准确成果和限制。若选用 PR 与 CI 阻断，核实真实失败能阻止通过及修复后结果，另按授权合并。本地方案保存等效失败、修复、独审和接受证据。
