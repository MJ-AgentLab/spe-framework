# RGC · 仓库治理模型与规范完善总控方案

> [需求原意](INTENT.md) · [实施与验收计划](PLAN.md) · [主任务 #28](https://github.com/MJ-AgentLab/spe-framework/issues/28)
>
> **工作编号** RGC
>
> **英文名称** Repository Governance Comparison
>
> **文档用途** Working · 总体方案
>
> **状态** 阶段 6 验收中。[热修差异化验收方案](PLAN.md#步骤-4-的差异化验收)已获批准。准确成品须经独审及两级 Main 回读，由 Owner 另行决定阶段 6 限定验收。现行规则以[项目协作约定](../PROJECT.md#6-本项目的协作约定)为准。
>
> **研究范围接受时间** 2026-12-24 16:58
>
> **研究基线** `39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83`
>
> **正式实施基线** [`f6d6dee20a2df936473934d91d602ae776cfa063`](https://github.com/MJ-AgentLab/spe-framework/commit/f6d6dee20a2df936473934d91d602ae776cfa063)

## 1. 背景与目标

SPE 已提供单主线工作流、双长期分支策略示例、Git 工作区初始化、PR 创建与复用、PR 就绪判断及项目定义生成能力。

研究基线能够处理常规任务的一次目标分支选择。独立发布分支、紧急修复、多目标回灌、发布期间的并发变更及相应验收证据需要统一、可执行的完整定义。

RGC 的目标是使采用项目能够：

1. 根据实际开发和发布需求选择适合的分支模型。
2. 从项目定义得到一致的分支策略、任务命名和提交约定。
3. 从工程入口确定正确的任务基线、来源分支和目标分支。
4. 对需要多次集成的变更逐项确认完成情况。
5. 在失败、冲突、中断、重新送审和历史变化后安全接续。
6. 在满足完整验收条件后关闭任务和清理分支。
7. 保留已有项目、历史提交和既往验收证据的有效边界。
8. 将适用的治理要求落实到各目标分支，核实实际生效的保护及检查来源。

SPE 自身继续采用单主线模型。RGC 计划向采用项目提供两种正式模型。

## 2. 研究依据与适用边界

### 2.1 GitHub Flow

[GitHub 官方 GitHub Flow](https://docs.github.com/en/get-started/using-github/github-flow) 描述了基于短期分支、PR、审查、合并和分支清理的轻量协作流程。

RGC 采用其主要协作结构，并为 SPE 补充任务关联、验收证据、发布基线和授权要求。

### 2.2 Git Flow

[Vincent Driessen 的 Git Flow 原设计](https://nvie.com/posts/a-successful-git-branching-model/) 定义了长期开发线、正式版本线以及 feature、release、hotfix 的职责与合入方向。

原作者在后续说明中也指出，持续交付类项目可以采用更简单的工作流。RGC 保留两种模型供项目按需求选择。

本方案将原设计的 `master` 对应为 `main`，采用 SPE 的分支命名和证据要求。

原设计允许存在活动 release 时先将热修纳入 release，再随发布回灌 develop。RGC 根据已接受的研究范围，要求同时核实 develop 和受影响活动 release 的覆盖情况，避免长发布周期遗漏修复。

### 2.3 Conventional Commits

[Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) 提供提交类型、可选 scope、摘要、正文、页脚及破坏性变更的约定。

RGC 采用该标准，并增加 SPE 的任务可追溯要求。

Issue 编号、分支命名、PR 标题及项目允许的类型集合属于 SPE 的项目治理约定。

## 3. 范围与非目标

### 3.1 纳入范围

| 领域 | 交付内容 |
|---|---|
| 分支模型 | GitHub Flow、完整 Git Flow 的定义、选择和适用边界 |
| 分支策略 | 基线、来源、目标、有序回灌、条件目标、完成条件 |
| 分支命名 | 两种模型共用的常规分支及双主线专用分支 |
| 提交规范 | Conventional Commits、任务关联、兼容及迁移 |
| PR 流程 | 创建、复用、冲突识别、逐目标回读和恢复 |
| 治理检查 | 策略检查、命名检查、目标核对、合并及保留证据 |
| 项目初始化 | PROJECT 中的模型选择、默认机制和一致性约束 |
| GitHub Rulesets | GitHub 托管且选择完善治理时，默认生成预期、核对差异、经授权配置并逐目标验证，见[初始化约束](#84-project-所需信息) |
| 维护资产 | 标准、模板、Skills、示例、索引、变更记录 |
| 验收 | 自动化回归、独立试用、实际适用范围与证据说明 |

### 3.2 明确排除

- Git Hooks、pre-commit、pre-push 等本地预防机制。
- 运行环境隔离、容器、数据库和基础设施改造。
- 自动版本计算、自动发布、制品管理及生产部署系统。
- 第三种分支模型或通用分支流程编排平台。
- 对现有采用项目的批量迁移。
- 未经授权改动平台保护、自动覆盖或削弱已有规则，以及更改仓库权限和无关设置。
- EEV、PBO 及其他独立任务的重开或附带改造。
- 独立的 Workflow 选择问题及新增治理角色类型。两级 Main 沿用[工程模式职责](PLAN.md#9-会话与职责)。

## 4. 两种正式分支模型

### 4.1 模型比较

| 维度 | A · GitHub Flow | B · Git Flow |
|---|---|---|
| 长期分支 | `main` | `main`、`develop` |
| 日常开发基线 | `main` | `develop` |
| 日常集成目标 | `main` | `develop` |
| 发布准备 | 已验收主线提交 | 独立 `release/<version>` |
| 正式版本 | 已验收提交或 Tag | 发布验收后的 main 提交或 Tag |
| 紧急修复 | 普通 `fix/` 路线 | 专用 `hotfix/` 路线 |
| 回灌 | 通常无跨长期线回灌 | 发布及热修需要回灌 |
| 适合场景 | 单一持续集成线、轻量交付 | 稳定发布与后续开发并行 |
| 主要成本 | 保持主线持续可用 | 多目标同步、冲突及证据维护 |

两种模型均可采用普通克隆或裸仓库加关联工作树。

分支模型、代码托管、工作区布局和 CI 能力分别记录。使用 GitHub 托管不会自动决定分支模型，选择双主线也不会自动授予平台能力。

### 4.2 模型 A：单主线 GitHub Flow

```text
main
  └── feature/<Issue>-<slug>
      fix/<Issue>-<slug>
      docs/<Issue>-<slug>
      chore/<Issue>-<slug>
          │
          └── PR → 审查与验收 → main
                                  │
                                  └── 已验收提交 / Tag
```

规则：

1. `main` 是唯一长期分支。
2. 常规任务从核实的 `main` 基线开始。
3. 任务通过 PR 完成审查和集成。
4. 正式版本以明确接受的提交或 Tag 标识。
5. 默认无需独立 release 分支。
6. 紧急修复可沿用 `fix/<Issue>-<slug>`。
7. 合并、版本接受、发布、部署分别记录适用证据。

仅本地 Git 或关闭 PR 的项目可以采用相同的单线分支结构，并明确记录本地集成方式及审查证据。未发生的 GitHub PR 操作不得登记为已验证。

### 4.3 模型 B：双主线完整 Git Flow

```text
develop ──→ 常规任务分支 ──→ develop
   │
   └──→ release/<version>
              ├──→ main ──→ 正式版本
              └──→ develop（回灌）

已核实的发布基线
   └──→ hotfix/<Issue>-<slug>
              ├──→ main
              ├──→ develop（回灌）
              └──→ 受影响的活动 release（条件同步）
```

#### 常规任务

常规功能、修复、文档和维护任务从 `develop` 开始，完成后回到 `develop`。

常规工作不得通过错误目标绕过开发集成线。

#### 发布任务

1. 建立或复用具名 release Issue。
2. 固定发布范围、版本及 `develop` 起点。
3. 从准确的 `develop` 创建 `release/<version>`。
4. 发布稳定期间允许必要修复、版本准备和验收调整。
5. 发布准备完成后，按实际候选审查并合入 `main`。
6. 记录正式发布提交及适用的 Tag 和接受决定。
7. 将发布期间需要保留的变更回灌 `develop`。
8. 核实全部目标、保留位置及发布状态后结束任务。

发布稳定期间，新的常规功能继续进入 `develop`，避免未经确认的开发内容进入当前发布。

新适用的具体发布分支经明确确认后，可在首个入站 PR 前按真实工作流配置完整保护。缺少入站运行时只记录保护状态。首个合法 PR 须另核准确候选、实际触发、检查来源与结果，见[首次保护和补证](../../supporting-library/examples/git-workspace/rulesets.md#首次保护和补证)。

仅获准进入该版本的独立稳定修复，才从该活动发布的准确尖端分出 `fix/<Issue>-<slug>` 并只回该发布。保留修复与发布各自的任务和范围。发布方对照完整 PR 检索，分别复核稳定修复和有序热修同步，按最新发布尖端重新验收。入站结果不能抵扣发布到主线及后续回灌。见[稳定修复与发布入站](../../supporting-library/examples/git-workspace/README.md#稳定修复与发布入站)。

#### 紧急修复任务

1. 确认受影响版本和正确发布基线。
2. 通常从 `main` 开始。若实际受影响版本对应其他已发布提交或 Tag，先明确该提交及适用支持范围。
3. 建立 `hotfix/<Issue>-<slug>`。
4. 验证修复并完成向 `main` 的集成。
5. 完成向 `develop` 的回灌。
6. 查明是否存在受影响的活动 release，逐项确认同步情况。
7. 重新评估受影响发布候选的验收状态。
8. 全部必要目标有证据后才具备关闭条件。

非当前版本热修涉及不同维护范围时，由项目明确目标及后续集成方式，不在本次扩展长期维护分支体系。

### 4.4 发布期间热修

发布期间出现紧急修复时，需形成独立、可核实的处理链。

| 状态 | 处理要求 |
|---|---|
| 无活动 release | 核实 main 和 develop 的修复结果 |
| 存在受影响 release | 增加该 release 的同步及复验 |
| 存在不受影响 release | 记录判断依据 |
| release 已包含等价修复 | 核对具体内容及验证结果，避免重复集成 |
| release 已验收尚未合入 | 重新核实受影响的接受范围 |
| 同步发生冲突 | 暂停该目标送审，保留其他已完成结果 |
| 发布已完成或目标发生变化 | 回读最新实际状态，重新确定剩余路线 |

活动 release 的判断应结合版本、范围、实际分支、任务记录和发布状态。仅凭分支名称不能认定其仍然活动。

## 5. 回灌、回退与交付边界

### 5.1 Backmerge

回灌是将已确认的变更同步到仍需包含这些变更的开发线或发布线。

优先复用已有来源分支和实际 PR。只有发生隔离、冲突、历史重写或来源已变化等具体需要时，才建立最小必要的补充工作分支，并关联原任务、原始变更和目标。

无需为每一次回灌单独创建角色、Issue 或固定类型分支。

### 5.2 Rollback

回退用于撤销或恢复某项变更造成的影响，必须明确：

- 需要恢复的版本和范围。
- 已影响的集成分支、发布版本及实际环境。
- 采用的恢复方式。
- 需要重新验证的内容。
- 相应操作授权。

回灌完成不能证明回退完成，回退完成也不能自动免除仍适用的同步义务。

### 5.3 交付状态

| 状态 | 证明内容 |
|---|---|
| 已集成 | 指定目标包含经核实的变更 |
| 已验收 | 接受方已接受准确候选及范围 |
| 已标记版本 | 已识别版本与提交的对应关系 |
| 已发布 | 项目定义的发布条件已经满足 |
| 已部署 | 指定运行环境已有实际部署结果 |
| 已回灌 | 需要同步的目标均已核实 |
| 可清理 | 任务、保留证据、占用及授权条件满足 |

每个状态按实际适用性维护，禁止相互替代。

## 6. 命名与提交规范

### 6.1 分支命名

| 分支 | 模型 A | 模型 B | 用途 |
|---|---|---|---|
| `feature/<Issue>-<slug>` | 支持 | 支持 | 新增能力 |
| `fix/<Issue>-<slug>` | 支持 | 支持 | 常规修复 |
| `docs/<Issue>-<slug>` | 支持 | 支持 | 文档与示例 |
| `chore/<Issue>-<slug>` | 支持 | 支持 | 工程维护 |
| `release/<version>` | 不采用 | 支持 | 发布准备，关联 release Issue |
| `hotfix/<Issue>-<slug>` | 不采用 | 支持 | 已发布版本的紧急修复 |

`slug` 沿用小写字母、数字及单连字符组成的命名规则。

版本格式由采用项目明确。RGC 不强制所有项目采用语义化版本管理。

仅本地任务采用项目已定义的可追溯任务编号，不伪造 GitHub Issue。

### 6.2 Commit Convention

本节及下节以虚构编号 42 演示新规则。RGC 实际编号为 28，适用[过渡约定](PLAN.md#25-规则迁移期间的自身提交)。

采用以下提交结构：

```text
<type>[optional scope][!]: <description>

[optional body]

[optional footer(s)]
```

| 类型 | 含义 |
|---|---|
| `feat` | 新增功能 |
| `fix` | 修复缺陷 |
| `docs` | 文档变更 |
| `chore` | 工程维护 |
| `refactor` | 按需采用的重构 |
| `test` | 按需采用的测试变更 |

其他类型按真实需要扩展，保留 Conventional Commits 对破坏性变更的表达。

示例：

```text
feat(policy): 支持发布分支的回灌目标 (#42)
test(policy): 覆盖发布期间的紧急修复 (#42)
fix(pr): 拒绝指向错误发布分支的候选 (#42)
docs: 补充分支模型选择说明 (#42)
```

上述提交可以属于同一条 `feature/42-repository-governance` 分支。

分支类型描述任务路线，提交类型描述实际变更。任务关联通过标题、正文或标准页脚中的明确引用实现，具体形式由采用项目记录。

### 6.3 Issue 与 PR 标题

SPE 保留现行 Issue 和 PR 的任务类型约定。

```text
Issue    feature: 完善仓库治理模型与提交规范
Branch   feature/42-repository-governance
PR       feature: 完善仓库治理模型与提交规范 (#42)
Commit   feat(policy): 支持双主线发布路线 (#42)
```

这样可以控制迁移范围，并保留现有分支与 PR 类型一致检查。

采用项目的双主线 release、hotfix 需要分别定义标题及任务关联规则。release 分支没有 Issue 编号，应从实际 release Issue 和 PR 关联取得编号。

### 6.4 兼容与生效

- 保留已有 `feature:` 提交和历史 PR 的原始名称。
- 不改写提交历史。
- 明确新规则的生效提交及适用任务。
- 已开始任务遵循已确认的适用规则，变更时记录切换依据。
- 新提交检查仅针对适用范围内的任务提交。
- 平台生成的合并提交和必要同步提交采用明确的例外规则。
- 采用项目通过确认版本和更新自身配置选择迁移。

## 7. 分支策略与执行机制

### 7.1 已核实的现有能力

研究基线的[workspace-policy.md 第 9–18 行](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/standards/version-control/workspace-policy.md#L9-L18) 定义了：

- `longLived`
- `routes[].source`
- `action`
- `baseline`
- `prTarget`
- `requireIssue`
- `oneMainPrPerIssue`
- `childPrTarget`

已有脚本可以校验来源、工作树、基线及推送后的准确 head。

其实际限制是每条路线只表达一个 `prTarget`，且 baseline 和目标必须属于 `longLived`。

研究时的双分支示例将已有 `develop` 作为发布来源，尚未表达独立 release 分支、动态活动 release 目标和有序回灌。

### 7.2 建议的最小扩展

保留单一主目标，并增加可选的后续集成要求。

| 配置概念 | 作用 |
|---|---|
| 模型标识 | 明确已选择的分支模型及适用规则 |
| 来源与基线 | 识别任务路线及允许的起点 |
| 主目标 | 维持现有 `prTarget` 的主要用途 |
| 后续目标 | 表达发布和热修所需回灌 |
| 条件目标 | 依据实际活动 release 判断适用目标 |
| 任务关联 | 核对常规编号或 release Issue |
| 提交约定 | 记录适用提交规则及扩展类型 |

概念示例，字段名称尚待实施设计确认：

```json
{
  "model": "git-flow",
  "longLived": ["main", "develop"],
  "routes": [
    {
      "name": "release",
      "action": "task",
      "baseline": "develop",
      "prTarget": "main",
      "followUpTargets": ["develop"]
    },
    {
      "name": "hotfix",
      "action": "task",
      "baseline": "main",
      "prTarget": "main",
      "followUpTargets": ["develop"],
      "includeAffectedReleases": true
    }
  ]
}
```

该片段只说明策略方向，省略 origin、来源匹配、版本约束及任务配置。研究基线的检查器尚不具备完整支持能力。

设计要求：

1. 同一来源仍需唯一匹配其任务路线。
2. 每次实际 PR 只允许一个明确目标。
3. 多目标通过多个有真实身份的集成步骤完成。
4. 路线配置表达预期，任务记录保存实际进度。
5. 动态目标必须来自已核实的具体分支和发布任务。
6. 无法确定适用目标时保留 `unknown`。
7. 旧策略缺少新字段时保留原有含义，不能自动宣布已采用完整 Git Flow。
8. 允许在必要情况下显式指定经核实的发布基线，不允许任意覆盖策略目标。

### 7.3 多目标有序证据

一个任务可以对应多个实际 PR。每个 PR 独立判断其适用规则和当前候选。

建议在原 Issue、PR 或交付证据模板中形成统一记录：

| 顺序 | 来源 | 目标 | 依赖 | 实际 PR | 结果提交 | 验证状态 |
|---|---|---|---|---|---|---|
| 1 | hotfix | main | 修复验收 | 待记录 | 待记录 | 待验证 |
| 2 | hotfix 或已核实来源 | develop | 主目标结果 | 待记录 | 待记录 | 待验证 |
| 3 | 已核实修复来源 | 活动 release | 确认受影响 | 待记录 | 待记录 | 按需 |

具体先后关系应允许项目根据发布风险明确安排。所有必要目标的证据必须在任务关闭前齐备。

对已包含等价内容的目标，允许以实际覆盖证据说明无需再次合并。

`oneMainPrPerIssue` 应明确约束当前主交付 PR。后续回灌通过目标及范围区分，避免旧的查重逻辑将合法后续 PR 识别为冲突，也避免同一目标重复创建 PR。

### 7.4 冲突及恢复

出现冲突时：

1. 固定来源和目标的准确提交。
2. 确认冲突涉及的实际变更和责任范围。
3. 保护已有提交、工作文件及其他开发内容。
4. 按项目策略决定在原分支解决或建立必要的隔离分支。
5. 重新核实实际差异和受影响的验收条件。
6. 将新 head、base、验证及决定关联到原任务。
7. 从首个缺少有效证据的目标继续。

禁止通过覆盖共享历史、强推或跳过目标来消除表面冲突。

### 7.5 合并方式与保留证据

| 合并方式 | 结果核实 |
|---|---|
| Merge commit | 核对合并结果、父提交及目标历史包含关系 |
| Squash merge | 核对实际结果提交、变更内容、来源 PR 和相应验证 |
| Rebase merge | 核对重写后的结果提交集合、变更对应关系及目标覆盖 |
| Cherry-pick 等必要同步 | 核对原始提交、目标提交、冲突调整及内容差异 |

实际远端沿用采用项目的合并策略，默认优先 merge commit。SPE 自身使用 merge commit。squash、rebase 仅作必要兼容及反例验证，不要求为验证切换远端策略。

GitHub 对 squash 和 rebase 的处理会影响提交身份及后续分支比较，相关行为按照 [GitHub PR 合并说明](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges) 核实。

清理继续遵循 SPE 已有的保守原则。无法通过祖先关系证明保留时，须独立核对内容覆盖，并取得具体处置决定。完成内容核验本身不产生删除授权。

## 8. 项目初始化与 PROJECT

### 8.1 保留现有初始化结构

PBO 已确立三个基础工程选择轴：

1. 仓库托管。
2. 工作区布局。
3. 工程治理程度。

保留三个基础问题，将分支模型放入后续适用的工程选择中。对于已经明确发布、并行维护或多发布线要求的项目，及时提请确认模型。

### 8.2 模型选择

采用项目应能够明确记录：

- 单主线 GitHub Flow。
- 双主线 Git Flow。
- 尚待决定。
- 已有项目沿用既有策略及版本。

初始化应解释实际影响，包括长期分支、任务来源、发布与回灌责任、审查条件和必要证据。

当前 `branches=stable` 表示主线加长期维护分支。该选项不能直接映射为 `main + develop`。

建议新模型引入明确标识，旧值保留其历史语义和接续方式。

### 8.3 Workflow 默认机制

实施、审查、验证、接受及交接是默认工程机制。

本次取消将 Workflow 作为需要用户单独选择的独立问题。根据项目已经确认的任务载体和托管能力决定记录方式：

- 本地任务使用本地记录。
- 使用 Issue 的项目通过相应跟踪项接续。
- 使用 PR 的项目补充审查、检查和合并证据。

已有草稿中的 Workflow 选择应保留原有解释，并在用户主动升级时说明差异。

### 8.4 PROJECT 所需信息

PROJECT 应在现有版本控制与工程治理部分记录：

- 已采用的分支模型和策略正本。
- 长期分支及任务基线。
- 分支与提交命名。
- 任务及发布关联方式。
- 合并方式与实际生效的保护规则。
- 发布和回灌的适用条件。
- 已采用的 SPE 版本及迁移边界。

不增加独立的仓库治理配置向导。

**Rulesets 适用范围。** GitHub 托管且选择完善治理时默认配套。GitHub Flow 覆盖 `main`，Git Flow 覆盖 `main`、`develop` 和适用的 `release/*`，发布分支增减时重新核对。仅用本地 Git 时不适用平台配置，基础治理不默认启用，均保留既有决定和保护。

未采用 PR 或 CI 时，按 PROJECT 记录实际集成方式、仍适用的保护及不适用依据。不得要求无法触发的 PR 检查或虚构 CI 成功。项目要求的检查缺少运行入口时，保留缺口，不能降为不适用。

1. 分别盘点已有规则与各目标实际生效的保护。按采用项目的 PROJECT、分支模型、真实 CI 事件和运行，核对检查名称、可信提供方与目标覆盖，不套用 SPE 的检查清单。
2. 生成逐目标预期并比较差异。已有保护满足要求时复用，遇冲突或可能削弱保护时先暂停并明确处置。生成不写入平台。
3. 需要配置时，核对仓库、目标、差异、恢复依据和实际授权，经正常入口配置。逐目标回读生效状态并对照准确候选上的实际检查。套餐不支持、权限不足、必要检查缺失或生效未证实，均标记初始化未完成，列出补证条件。

## 9. 基线影响分析

以下资产行号均对应[固定研究基线](https://github.com/MJ-AgentLab/spe-framework/tree/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83)。[实施基线差异](https://github.com/MJ-AgentLab/spe-framework/compare/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83...f6d6dee20a2df936473934d91d602ae776cfa063)仅涉及 PROJECT、INDEX 及 EEV 的 INTENT、PLAN、REPORT。两处入口需保留 EEV 引用，新增三份文档提供证据依据。策略、脚本、工作流及测试均未变。

### 9.1 标准与项目约定

| 文件及行号 | 已核实事实 | 建议处理 |
|---|---|---|
| [Git 工程标准 L3、27、31–47](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/standards/version-control/README.md#L3-L47) | 项目自行确定命名、提交及集成策略，已有同步、保留要求 | 补充模型、提交规范及回灌规则 |
| [分支策略 L7–34](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/standards/version-control/workspace-policy.md#L7-L34) | 一个长期目标，develop 直接发布 | 重点修订 |
| [GitHub 协作标准 L11–38](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/standards/collaboration/README.md#L11-L38) | 已有关闭条件、实际规则、准确候选和合并结果 | 增加多目标适用说明 |
| [质量标准 L13–21](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/standards/quality/README.md#L13-L21) | 已区分受控样例与真实环境证据 | 复用，按需补充 |
| [文档标准 L11–47](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/standards/documentation/README.md#L11-L47) | 已定义 INTENT、PLAN、Working 和基线确认 | 直接复用 |
| [SPE PROJECT L56–64、93–111](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/docs/PROJECT.md#L56-L111) | 单主线、merge commit、任务与提交同类型 | 保留本仓库路线，迁移提交规则 |
| [执行手册 L31](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/EXECUTION_HANDBOOK.md#L31) | 从任务来源、基线和 PR 目标接续 | 引入模型选择及后续目标 |

### 9.2 策略、脚本与检查

| 文件及行号 | 已核实事实 | 建议处理 |
|---|---|---|
| [单主线模板 L4–18](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/templates/git/branch-policy.json#L4-L18) | 四种编号任务分支进入 main | 补充模型与兼容说明 |
| [双分支示例 L4–32](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/examples/git-workspace/two-branches.json#L4-L32) | 仅 feature、hotfix、develop 发布，编号非必需 | 提供完整 Git Flow 示例，保留旧语义测试 |
| [工作区脚本 L29–86](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/spe-framework-clone-bare.ps1#L29-L86) | 配置校验、唯一匹配及单目标返回 | 扩展配置和路线解析 |
| [工作区脚本 L286–317](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/spe-framework-clone-bare.ps1#L286-L317) | 核对来源工作树、origin、远端 head | 增加本次目标及路线依据 |
| [工作区脚本 L375–417](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/spe-framework-clone-bare.ps1#L375-L417) | 从抓取的长期基线建立任务 | 核对 release 和特殊发布基线支持 |
| [PR 回读脚本 L5–29](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/skills/create-or-reuse-pr/scripts/check-pr.mjs#L5-L29) | 校验单目标、来源仓库、head、父 PR | 支持选定的合法后续目标 |
| [PR 就绪检查 L32–80](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/automation/check-pr-readiness.mjs#L32-L80)、[L150–177](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/automation/check-pr-readiness.mjs#L150-L177) | 已有准确目标、规则核实和三态结论 | 保留逐 PR 判定，补充任务整体完成核对 |
| [命名检查 L3–23](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/.github/scripts/check-pr-naming.mjs#L3-L23) | 只比较 PR 标题和来源分支 | 保留 SPE 自身规则，明确检查边界 |
| [CI L24–35](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/.github/workflows/checks.yml#L24-L35) | 已运行命名检查、文档检查和四组回归 | 接入必要新增测试 |

[现行命名脚本](../../.github/scripts/check-pr-naming.mjs)只读取 PR 的 `head.ref` 和 `title`，接受 `feature`、`fix`、`docs`、`chore` 四类普通来源。脚本不读取 `base.ref`，无法区分同一来源的合法和非法目标，也无法据此判定 release、hotfix 或回灌来源。后续须分开验证命名、路线和[实际工作流](../../.github/workflows/checks.yml)触发条件。SPE 的 PR 事件和 main 推送检查不能证明实例的逐目标覆盖。

**当前 CI 没有自动检查每条任务提交的 Conventional Commits 格式。** 现行提交标题主要由审查核对。新增提交检查需要单独定义输入范围、历史兼容和执行方式。

建议通过现有工作流及可复用检查逻辑完成必要验证，避免引入本地 Hooks。

### 9.3 Skills 与模板

| 文件及行号 | 调整方向 |
|---|---|
| [manage-git-workspace L64–69](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/skills/manage-git-workspace/SKILL.md#L64-L69) | 补充多目标保留及历史重写情况 |
| [create-or-reuse-pr L19–36](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/skills/create-or-reuse-pr/SKILL.md#L19-L36) | 查重、目标选择、分段恢复 |
| [review-github-change L13–30](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/skills/review-github-change/SKILL.md#L13-L30) | 逐目标检查及关闭条件 |
| [verify-delivery L12–13](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/skills/verify-delivery/SKILL.md#L12-L13) | 复用实际入口及独立证据要求 |
| [spe-task-flow L10–16](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/.agents/skills/spe-task-flow/SKILL.md#L10-L16) | 更新本仓库新提交规则，保留主 PR 约束 |
| [spe-review-pr L6](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/.agents/skills/spe-review-pr/SKILL.md#L6) | 分开核对任务路线与提交类型 |
| [PROJECT 模板 L55–57](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/templates/PROJECT.md#L55-L57) | 增加模型、提交和发布治理的记录位置 |
| [通用 Issue 模板 L6–20](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/templates/github/ISSUE_TEMPLATE/task.md#L6-L20) | 按需表达发布范围和全部目标 |
| [通用 PR 模板 L1–11](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/templates/github/PULL_REQUEST_TEMPLATE.md#L1-L11) | 增加当前目标、剩余目标及关联证据 |
| [交付证据模板 L5–17](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/templates/DELIVERY_EVIDENCE.md#L5-L17) | 复用现有表格，按需增加逐目标结果 |

SPE 自用 `.github/` 模板与通用模板分别核对。保持 SPE 自用的单主线表达，避免要求普通文档任务填写无关的发布字段。

### 9.4 初始化与一致性

| 文件及行号 | 已核实事实 |
|---|---|
| [bootstrap-project/SKILL.md L24–35](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/skills/bootstrap-project/SKILL.md#L24-L35) | 已有三项工程选择及差异确认 |
| [choices.js L11–36](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/skills/bootstrap-project/scripts/choices.js#L11-L36)、[L67–95](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/skills/bootstrap-project/scripts/choices.js#L67-L95) | 预设使用 main，另有 stable、direct、short 选项 |
| [choices.js L112–116](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/skills/bootstrap-project/scripts/choices.js#L112-L116) | Workflow 当前仍为独立字段 |
| [choices.js L158–219](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/skills/bootstrap-project/scripts/choices.js#L158-L219) | 已有选项适用性、失效清除及平台待核实逻辑 |
| [draft.mjs L59–65、99–136](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/skills/bootstrap-project/scripts/draft.mjs#L59-L136) | Workflow 参与预设推荐和草稿输出 |
| [draft.mjs L145–164](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/skills/bootstrap-project/scripts/draft.mjs#L145-L164) | 自动续写要求同一 SPE 提交及未改写工程段 |
| [project.js L11–21、53–68](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/supporting-library/skills/bootstrap-project/scripts/project.js#L11-L68) | 根据共享选择定义生成 PROJECT 及平台待核实内容 |

已有跨版本接续限制应保留。不得借 RGC 升级自动覆盖旧草稿。

## 10. 既有验证与新增验证的边界

### 10.1 已有可复用基础

- [Issue #15 的验收收口](https://github.com/MJ-AgentLab/spe-framework/issues/15#issuecomment-7977060878) 已记录工作区和 PR 机制的具名外部试用及其实际限制。
- [PBO #22](https://github.com/MJ-AgentLab/spe-framework/issues/22) 已关闭，可将其项目初始化成果作为回归依据。
- [EEV 报告](../execution-entry-verification/REPORT.md)记录五类入口的实际路径。[#26 最终收口](https://github.com/MJ-AgentLab/spe-framework/issues/26#issuecomment-8032752891)补齐报告候选时尚待完成的 C09。历史权限只说明当时条件，当前权限与每个目标的规则须重新核实。

现有 Git 回归中的双分支用例实际使用 `feature/search`、`hotfix/search` 和已有 `develop`，详见 [git-workflow.test.mjs L683–726](https://github.com/MJ-AgentLab/spe-framework/blob/39f2c07b4f8d2a38d914bd3800dd4a053dbd3f83/tests/git-workflow.test.mjs#L683-L726)。

这些用例可以证明旧示例中的基线及目标选择，不能证明完整 Git Flow 已经实现。

### 10.2 RGC 必须新增验证

- 独立 release 分支及其生命周期。
- hotfix 对 main、develop、活动 release 的覆盖。
- 多目标有序完成及部分失败恢复。
- 合并方式变化后的实际结果与保留证据。
- 新提交规则和旧历史兼容。
- PROJECT 选择与策略、Skills、检查器一致。
- 新规则不会改变未选择升级的既有项目。
- [Rulesets 与两级 Main 增量验收](PLAN.md#56-增量验收)，区分受控回归、实例 A1 实测与框架回读。

外部双主线项目的两组生产缺陷修复和一组版本准备均先合入主线，再隔离回灌开发线，保留了两端结果。前两组为 F03 的通用路线提供历史依据，版本准备只佐证隔离回灌方法。这些记录无法证明当时的保护均未被绕过或当时存在活动 release，也不能证明 SPE 当前候选或实例 A1 已实测业务热修。唯一具名验证对象仍为实例 A1。

## 11. 验收原则

RGC 的最终验收应同时覆盖：

1. **规则正确**。两种模型及例外有明确、可判定的结果。
2. **配置一致**。相同选择在 PROJECT、模板、策略和脚本中含义一致。
3. **行为正确**。实际工程入口能够接受合法路线并拒绝非法路线。
4. **历史兼容**。旧策略、历史提交、已有项目定义仍可追溯和使用。
5. **证据完整**。逐目标结果、遗漏、冲突及恢复均可复查。
6. **独立试用**。未参与实现的上下文能按公开说明完成指定任务。
7. **Owner 接受**。明确接受准确候选、覆盖范围和限制。
8. **保护生效**。适用目标取得规则、实际生效范围和必要检查的独立证据，仅生成配置或收到写入回执不足以完成验收。

北京时间 2026-12-26 09:51:35，Owner 仅对指定候选承接[实施计划列明的剩余业务热修实测风险](PLAN.md#步骤-4-的差异化验收)。未实测项仍记为「尚未验证」。原设计决定、验收期望、实际保护和严格 CI 要求不变，未承接的核心缺口继续阻塞。

## 12. Owner 审定的设计决定

研究范围及以下具体方案已于北京时间 2026-12-24 17:25:03 经 Owner 审定。原表保留历史对照，D01–D07 不变，原 D08 仅说明修订前的边界。

| 决策 | 审定方案 |
|---|---|
| D01 立项规模 | 一个主 Issue、一条任务分支、一个主 PR |
| D02 SPE 自身模型 | 继续使用单主线及 merge commit |
| D03 策略结构 | 保留 `prTarget`，按需扩展后续目标及条件目标 |
| D04 初始化 | 保留三个基础工程问题，在适用差异中确认分支模型 |
| D05 Issue 与 PR 标题 | 保留 `feature:` 等任务类型，提交采用 `feat:` 等实际变更类型 |
| D06 提交规则生效 | 默认从获接受的新版本开始适用，提前切换需明确过渡决定 |
| D07 实际验证 | 复用 EEV 已验收入口，新增验证集中于 RGC 特有行为 |
| D08 分支保护 | 记录当前缺口并完善核验规则，本任务不直接启用平台保护 |

D03–D06 的兼容边界保持不变。RGC 自身遵循现行提交约定，提前切换须另有明确决定。

D07 的唯一后续验证对象为实例 A1。按[实施计划](PLAN.md#74-实例-a1-的验证顺序)隔离原有证据和新候选，先验证原基线的模型 A，再升级验证模型 B，保留原 main 门禁。

**D08 当前生效的扩充。** 依据[同日追加决定](INTENT.md#接受基线)，阶段 3 保持原核验边界。阶段 4 起按[第 8.4 节](#84-project-所需信息)交付默认 GitHub Rulesets 配套、授权配置入口与实际生效验证。此决定确定交付范围，实例写入须在阶段 6 按具体对象和操作另核授权。
