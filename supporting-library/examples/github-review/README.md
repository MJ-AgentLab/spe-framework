# 演练一次 GitHub 合并判断

模拟 Issue #42 要求“作废的行不计入月报”。验收输入是三行，其中一行作废，期望结果为 2。模拟 PR #17 修改计数逻辑，向默认分支交付该 Issue 的全部条件。独立审查者检查了本版差异，指定 CI 应用在本版运行了月报用例，讨论已解决。示例中的仓库名、编号、提交和审批仅用于离线练习。

从框架根直接运行下面的命令。示例应输出 `eligible`、`next: merge`，退出 0。试验时复制两份输入到临时目录，再单独修改观察值。例如把运行状态改成 `FAILURE` 会得到 `blocked`；只将检查的 SHA 改为旧版则得到 `unknown`。

```sh
node supporting-library/automation/check-pr-readiness.mjs supporting-library/examples/github-review/policy.json supporting-library/examples/github-review/snapshot.json
```

## 怎样填写两个输入

先从项目选择、任务和目标分支适用的规则整理[策略及预期目标](policy.json)。另从 PR、任务、审查、检查和讨论整理[只读快照](snapshot.json)。这是检查器的输入格式，GitHub API 返回的数据需要先核实和整理。原始链接、取得时间、分页范围、核对者和证据保存在本次任务记录中。两份文件均按 UTF-8 JSON 提供。

| 字段 | 要核实的事实 |
|---|---|
| 两份输入的 `target` | `repository` 和 `headRepository` 均填写 `host[:port]/owner/repo`，例如 `code.example.test:8443/team/reports`。预期的 PR 号、base 分支与提交、源仓库（可为 fork）、head 分支与提交取自任务。发生改目标、推送或目标分支前移时重新取得证据。 |
| 策略的 `tasks`、快照的 `tasks`、`assessed` | 每项预期任务一个实际标识。观察中逐项说明本 PR 承担的范围（complete/partial）、关联意图（reference/close）、该部分的实测结论（pass/fail 或未知）和证据位置或可核对的具体结果。`assessed` 是此次范围、审查与讨论复核所针对的 base/head。部分交付须在 `remainder` 中写明剩余条件及负责人或任务入口，例如“导出格式仍在原 Issue #42 跟踪”。预计靠此次合并关闭 Issue 时还需核对 `defaultBranch` 与实际关闭条件。 |
| `minApprovals`、`reviews`、`author` | 对此次目标要求的、已核对当前 head 的独立批准数，可为 0。快照含平台有效结论及每位审查者一条有效记录，账号填原始 login。先处理撤回、更新及权限，再填审查者资格 `eligible` 和被审 `oid`。作者自评不计入独立批准。明确无平台必需审批时可记 NOT_REQUIRED。需要代码所有者或最近推送以外的批准人时，须先查实际规则与平台决定。 |
| 有效更改请求的 `blocking` | 对每条合格独立审查者的 CHANGES_REQUESTED，核实它对当前目标和动作的效力。确实阻断填 true，仅供参考填 false，缺失或相互矛盾的效力依据记为未知。平台 `reviews.decision` 单独核对，平台要求更改或补充审查仍判 blocked。 |
| `requiredChecks`、`checkOid`、`checks` | 按名称、来源（如 GitHub App ID）、准确提交和该检查允许的结论匹配。先确认每次重跑的顺序，保留当前有效尝试；有多个无法判明的匹配项时保留歧义。明确无必需检查才填空数组。要求检查实际测试合并提交时，可在 `testMerge` 中填入该提交的 `oid` 及从真实对象取得的 `parents: [baseOid, headOid]`。本工具一次处理一个检查目标；多个不同目标需分别复核。 |
| `requireResolvedThreads`、`threads.unresolved` | 由适用规则确定是否需要解决所有会话，再从完整讨论列表核对未解决数量。 |
| `complete`、`rulesVerified` | 完整读取适用的任务、有效审查、检查和讨论后才标记相应分项为 true。仅在已核对本次策略与实际保护、规则集、允许的合并方式及其他适用门槛时填写 `rulesVerified: true`。权限不足或分页不全时保留未知。策略有变化时重新采集。 |
| `state`、`draft`、`mergeable`、`platformState`、`route` | 从当前 PR 和适用规则核对开放状态、草稿、冲突、平台综合状态及获准考虑的路径。策略和观察的路径都应明确为 direct 或 queue。只有 CLEAN 可用于本工具的肯定结论；BEHIND、UNSTABLE、HAS_HOOKS 等需要进一步解释的状态留作 unknown。有独立的已知失败时仍优先报告 blocked。 |

## 如何使用输出

| 输出与退出码 | 下一步 |
|---|---|
| `eligible` · 0 | 证据支持按 `next` 所列路径进入授权核对。queue 仅代表可考虑入队。实际写入前重新读取对象、规则和状态。 |
| `blocked` · 1 | 修复列出的已知阻断，同时保留尚缺的证据。 |
| `unknown` · 2 | 纠正目标、输入或证据缺口，再判断。输入缺失、格式错误也使用此退出码。 |

工具仅处理提供的观察，无网络访问、凭据读取或平台写入。审查是否忠实、检查是否真正测试了验收条件、规则是否完整，均需回到原始证据核对。队列组合提交及最终合并须在平台另行回读。采用流程见[GitHub 协作标准](../../../standards/collaboration/README.md)。
