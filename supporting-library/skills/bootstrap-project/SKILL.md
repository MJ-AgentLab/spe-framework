---
name: bootstrap-project
description: 用对话起草或接续同一份 PROJECT.md，确认工程选择和项目边界，核实工作空间、人工关联及正本后，在目标项目接入文档和本地工程资产规则。
---

# 用对话启动项目

新项目按下文起草或继续同一轮初始化。已有个人项目要首次采用或升级能力时，转入 [project-adoption](../project-adoption/SKILL.md)，先查证据，不重建项目。`draft.mjs adopt` 只预览制品登记。

工程师、Dot 或其他 Agent 可直接读本页，无需安装。先对照[新项目启动步骤](../../../EXECUTION_HANDBOOK.md#1-新项目启动project-bootstrap)找出首个未完成动作。已有 PROJECT 或交接记录时，先打开原文，复述已定选择、关键未知和下一步。工作空间已就绪时先[复核现场](#核实关联并交接)，不要重跑初始化。

**固定引用 SPE，实例留在目标项目。** PROJECT 正本、配置、工程文档、初始化记录、代码和交接文件都归目标。项目定义及验收条件未经负责人审定或缺少写入授权时，只在对话中预览，不写文件、不建仓、不配置服务。不要把脚本输出、日志或临时目录放到 SPE 内，包括 Git 忽略的位置。框架侧仅留获准且去除实例信息的通用验收证据。通用缺陷另立框架任务。

开始前和交接后，在固定 SPE 检出根各运行一次下列只读检查，逐项比对提交、暂存区、工作树、未跟踪和忽略项。已有改动还要核对实际内容或摘要，另查空目录、嵌套仓库和工具产生的文件。状态相同不能排除同名文件被改写。发现差异先查归属，保留恢复依据，禁止批量清扫。

```sh
git rev-parse HEAD
git ls-files --stage
git --no-optional-locks status --porcelain=v1 --ignored --untracked-files=all
```

## 从工程选择起草

1. **认准来源。** 使用可取回的固定 SPE 版本。Git 检出中核对仓库身份、`git rev-parse HEAD` 全长提交和 `git status --short`，确保采用的文件与该提交一致。已有草稿沿用其中的提交，查不到就标明缺口，先找回依据。改变采用版本须说明差异并确认影响。
2. **沿用默认分工。** SPE 默认 AI-native。人负责决策、授权和最终接受，AI 负责规划和实施，由未参与实施的上下文独立验证。可换其他 Coding Agent 或由人完成具体步骤。不问协作模式。Codex 仅为工具选项，默认待定。分工、使用工具和取得操作授权各自核对。
3. **从业务目标起步。** 先读已有回答。目标未知时先问“为谁解决什么问题，本期要交付什么？”（Q1）。接着按下面的顺序只问最早未决的一题，说明推荐理由。已有答案按任意顺序接收。三项齐备直接核对适用差异，再接续项目归属（Q5），已知归属则继续下一项。

   - **Q2 代码放在哪里？** 仅本地 Git（`hosting=local`），或 Git + GitHub 托管（`hosting=github`）。无远端需要时推荐前者，减少依赖。需要远端共享时推荐后者。
   - **Q3 工作区采用哪种布局？** 普通克隆（`workspace=clone`）适合在同一个工作目录切换分支。裸仓库＋关联工作树（`workspace=bare`）适合共享仓库、并行检出。两种布局均须明确选择，均可用于下表四种组合。实际路径和初始化权限另行核实。
   - **Q4 本阶段需要哪种工程治理？** 基础配置（`governance=basic`），或完善配置（`governance=full`）。轻量单任务可从基础开始，需要更强隔离和可追溯验证时推荐完善。

| 已选托管 | 基础配置建议 | 完善配置建议 |
|---|---|---|
| 仅本地 Git | 本地记录任务、测试与接受结果 | 本地隔离任务，保留验证、失败、修复、复测与独审证据 |
| Git + GitHub 托管 | 远端保存代码，可沿用本地任务与验证，不默认配套 Rulesets | 默认配套 Rulesets，按项目选择 Issue、PR 和 CI，逐目标核实生效情况 |

**再谈差异。** 展示适用建议及影响，可整组确认或逐项裁剪。只追问会影响下一步的差异，例如团队分工、工具、容器、服务、部署或运行限制。区分建议、已定计划、明确不采用、待决定、请 AI 提议和不适用。预选和沉默均不算同意。父项未知时暂不问子项。更改前说明失效项和冲突，等有权人决定。切换后重算建议，保留另两项、仍适用的显式选择和业务回答。不要恢复已失效的子项。

**分支模型与默认流程。** 在适用差异中确认 `model=github-flow`（常规任务往返 main）、`model=git-flow`（常规任务往返 develop，独立 release 和 hotfix 从核实基线开始并有序回灌）或 `model=existing`（沿用既有策略）。没有决定时保留建议或显式传入 `model=pending`。三者均不由托管或工作区推断。Workflow 默认执行实施、审查、独立验证、接受及交接，按已选载体存证。`workflow` 仅接续旧答案，`branches=stable` 始终保留长期维护线含义，明确切换新模型后另查失效项。旧回答 `branches=pending` 或 `branches=ai` 仍待确认。显式 `model` 优先于旧回答，包括重新设为待定。

**个人单主线。** 从项目归属和既有策略确认适用性。采用 GitHub Flow、PR 与必需 CI 的个人项目，可建议平台必需批准数为零，仍要求有效保护、解决讨论、同版独立审查与独立验收。选择 Codex 时可建议 `mergeRole=checkedAgent`，保留已明确的人工选择。不要从完善治理、单主线或工具选择推定个人模式。团队、多长期分支和更强保护沿用原策略。

立项时可一次明确委托普通低风险工作在条件满足后合并及关单。分别记录授权范围、接受标准和失效条件，草稿选项不授予权限。已公开仓库按[首次公开推送规则](../../../standards/version-control/README.md#3-同步与共享写入)核对已有委托、去标识独审和同版候选。私有仓库按明确工作授权执行。涉及保护写入、发布或不可逆处置时另核授权。

### 项目本地配置（按需）

**起草与续写。** 只有消费者需要项目专属的本地配置时，才按[项目本地配置](../../../standards/documentation/local-assets.md#项目本地配置)核对归属、已有来源与布局。向负责人预览复用或选址建议、调用入口和验证方法。未确认时只预览，没有需求就不追问、不建目录。沿用[PROJECT 模板](../../templates/PROJECT.md#在适用场景补充c)的资源与环境说明，已有导航只留指针。对话草稿把无值引用放在“工程条件与责任”手写段，避开 `--resume` 重算区。保留原约定，无差异不写。

**目标接入。** 核准目标、选择和操作权限后，按同一规则检查实际边界及各树的 Git 保护，沿原导航补缺。通过项目已有入口逐树绑定和试用，核对同一来源与失败行为。缺少依据时保留原件，标明待核项，暂停依赖操作。

### 工程资产中心

个人与团队项目默认提供[工程资产中心](../../../standards/documentation/engineering-assets.md)。在“资源与环境”单独确认存储位置。未答时建议 Local，`questions` 返回的 `placement.confirmed` 为 `false`。明确使用 `assetStorage=local` 或 `assetStorage=remote` 后，只确认位置选择。若已有批准根别名，可在选择后加 `rootAlias=ASSETS-A`。切换模式重新核对别名，不能由 CI、Runner 或资源登记推断位置。

Local 优先复用已有合格的项目专属树外根。没有可复用的根时，`draft` 按 Q3 提示默认推荐位置，不增加必答项。核实为裸仓库与关联工作树时，建议在项目容器内使用 `<project-container>/_engineering-assets/`，与裸仓库和各工作树同级。核实为普通单工作树时，建议使用仓库同级的 `<repo-parent>/<project>-assets/`。推荐处不合格或项目另有指定时，可另选经批准的专属根，核定条件相同。

布局选择不能证明实际路径。接入目标时对照交接记录和 Git 工作树登记核实项目根，不从当前目录猜测容器。布局或项目根待核、路径冲突时记录缺口，仅预览。初始化不选磁盘、不创建根、不修改权限。

```sh
node supporting-library/skills/bootstrap-project/scripts/draft.mjs questions hosting=github workspace=bare governance=full assetStorage=local rootAlias=ASSETS-A
node supporting-library/skills/bootstrap-project/scripts/draft.mjs draft hosting=github workspace=bare governance=full assetStorage=remote remoteRegistry=yes remoteTypes=server
```

在目标 PROJECT 保留一处位置参数、无值配置来源引用、责任人及状态。核对项目实际执行环境、容量预算、工作批次上限与正式资产预留依据。实际路径与访问配置留在本机受控位置。旧稿按原文补缺，已有手写配置沿用[维护步骤](../maintain-docs/SKILL.md#工程资产中心)。Remote 缺登记或授权时标待配置，复用下表及原授权依据。未确认根、预算与权限前不写入。无材料不创建空目录或作业。

### 构建（可选）

先从项目归属、分支策略和交付需求确认适用范围。个人单主线项目在“资源与环境”按需选 `buildTypes`。仅交源码可选 `no`。插件选 `agent-plugin`，镜像选 `docker-image`，也可合选。未答或 `pending` 保持未定。容器、制品留存和 GitHub Release 分别决定。

```powershell
node supporting-library/skills/bootstrap-project/scripts/draft.mjs draft hosting=local workspace=clone governance=basic model=github-flow buildTypes=agent-plugin,docker-image
```

按[构建与制品交接](../../../standards/execution/README.md#构建与制品交接)逐类补齐 PROJECT 的“构建与交付”。引用实际构建入口、产品版本正本、输入配置、依赖与工具、目标平台、独立验证及证据与制品交接方式。已有发布规则时复用版本来源和映射。正式构建前须从已接受的完整提交核准版本与目标制品的对应关系。初始化只登记计划。

同版完整草稿用 `draft --resume PROJECT.md buildTypes=docker-image` 预览。旧版、手写稿或存量项目先查原有构建约定和指针，经确认后沿原文人工补缺，在 AGENTS 引用所选入口。重访无差异就不写入，有冲突先核对。不要重建项目或用制品留存的 `adopt` 命令登记构建。

### 工程制品（可选）

确认个人单主线项目确有留存需要后，在“资源与环境”单独核对制品类型和 EAC 位置。插件选 `artifactTypes=agent-plugin`，镜像选 `artifactTypes=docker-image`，也可合选。未答、`pending` 或 `no` 不登记制品配置。GitHub Release、容器和市场选择不代替制品决定。不要从托管或治理预设推断项目归属。

```sh
node supporting-library/skills/bootstrap-project/scripts/draft.mjs draft hosting=local workspace=clone governance=basic model=github-flow assetStorage=local rootAlias=ASSETS-A artifactTypes=agent-plugin,docker-image
node supporting-library/skills/bootstrap-project/scripts/draft.mjs adopt PROJECT.md artifactTypes=docker-image
```

新稿复用同一处 EAC 位置参数。核对批准根别名、无值来源引用、责任人、保留决定和独立取件依据。未核实前只作预览。沿用[制品规范](../../../standards/documentation/engineering-assets.md#工程制品)，不复制额外工具、不创建目录、不触发构建。项目确认后仅给已选能力补目标导航。

既有项目先从目标 README、AGENTS 和 PROJECT 找到固定版本及原决定。将示例中的 PROJECT.md 换为实际正本路径。`adopt` 只向标准输出预览一处增补，要求已有唯一的 EAC 节、已确认位置、批准根别名和配置来源引用。比对原文，获准后只补缺项与采用版本，保留其他段落，重复采用无变化不写。存在手写决定、格式不同或缺项时按原处人工核对，保留历史版本与回执。仅同提交且工程段完整的对话草稿用 `draft --resume`。

### 远程资源登记

在“资源与环境”中单独问“是否在 PROJECT 登记远程资源？”开发环境、运行环境和外部服务的选择均不代替回答。个人和团队项目沿用同一流程。

| 选择 | 草稿内容 |
|---|---|
| 不采用（`remoteRegistry=no`） | 省略登记章节和参数提示。 |
| 待决定（`remoteRegistry=pending` 或尚未回答） | 只留是否采用的未决事项。 |
| 采用（`remoteRegistry=yes`） | 再选 Linux 服务器（`remoteTypes=server`）、数据库（`remoteTypes=database`）或两者（`remoteTypes=server,database`）。类型待定（`remoteTypes=pending`）时只记未决项。 |

选定类型后，按 [PROJECT 登记表](../../templates/PROJECT.md#远程资源登记)由工程师逐项填写。只提示参数名称，敏感项仅写无值引用，凭据说明指向已有 SMG 授权依据或无值说明。登记不触发授权核验，不查找、读取或复用实际连接配置，不生成或执行连接及配置命令，不测试资源。用户自行配置并判断可用性。

切回不采用或待决定会清除类型选择。已有手写登记表或 PROJECT 已链接专用正本时，直接沿原文按[文档维护指引](../maintain-docs/SKILL.md#远程资源登记)人工核对变更。不要用 `--resume` 重算登记，预览可能重复生成章节。保留唯一登记、原 SMG 引用和无关正文。

### GitHub Release（可选）

仅在 GitHub 托管且项目需要发布时确认采用意向。先盘点已有版本文件、正式线、Tag 格式与发布入口，不从托管、合并或 CI 选择推断发布意图。用下面的参数预览一个已有 `pyproject.toml` 静态版本字段的项目，实际来源以项目文件为准。

```sh
node supporting-library/skills/bootstrap-project/scripts/draft.mjs draft hosting=github workspace=bare governance=full githubRelease=yes versionSource=pyproject
```

`versionSource` 仅在启用时适用。可选 `version`（根目录 VERSION）、`package`（package.json 的 version）、`pyproject`（pyproject.toml 的 project.version）。其他路径或动态版本用 `manual`，在同一处补写实际来源和取值方式。未确定来源时保留缺口，不生成第二份版本文件。未启用或 `githubRelease=no` 时省略发布配置。

对照[GitHub Release 正本](../../../standards/collaboration/README.md#5-github-release)核实仓库、格式与 Tag 映射、正式线、触发方式、责任和授权依据。把已确认的项目选择填回 PROJECT 原段，清除不适用的建议。启用时从目标 AGENTS 经 PROJECT 打开固定版本的规范，本地未公开提交从已核实的同版检出读取。核对能否从来源推导唯一 Tag 即可，初始化不创建 Tag 或 Release。

既有项目先取回现行 PROJECT、已发布记录和采用版本，按[存量接入步骤](../../../EXECUTION_HANDBOOK.md#2-已有项目接入existing-project-adoption)对照差异。已有手写段或指针时只在原处按授权修订，勿用 `--resume` 覆盖。切换来源、停用或改为本地时保留历史，复查已失效选择与未完成任务。

### 调用与接续

在 SPE 检出根用 Node.js 22 和 Git 运行[只读脚本](scripts/draft.mjs)。业务目标由对话接续。下例依次查看工程缺项，再按已有答案的另一种顺序预览选择和裁剪。

```sh
node supporting-library/skills/bootstrap-project/scripts/draft.mjs questions
node supporting-library/skills/bootstrap-project/scripts/draft.mjs questions hosting=github
node supporting-library/skills/bootstrap-project/scripts/draft.mjs questions hosting=github workspace=bare
node supporting-library/skills/bootstrap-project/scripts/draft.mjs questions hosting=github governance=full workspace=bare
node supporting-library/skills/bootstrap-project/scripts/draft.mjs draft hosting=github governance=full workspace=bare model=github-flow issues=yes pullRequests=yes ci=yes requiredChecks=yes mergeMethod=merge "dev=local,remote" external=ai
```

- `questions` 只返回首个未决工程问题。缺失、`pending` 和 `ai` 都算未决，不能生成新草稿。三项齐备后 `questions` 数组为空，`nextStep` 提醒接续，`fields` 列出可用配置、填写时机、当前值与状态。勿把列表逐项重问。`options` 依次给出值、显示名、影响，`exclusiveChoices` 中的值只能单选。
- 三项后按顺序带上已有修改，再追加 `字段=值`。多选传完整列表。先用 `questions` 查看 `cleared` 中的失效项和 `answers` 中保留的输入。比如关闭 CI 会清除 Runner 和必需检查，保留仍适用的 PR 决定。每个已确认的具体字段都要显式传入，包括明确接受的推荐值。旧草稿的布局建议不能代替实际回答。
- `questions` 和 `draft` 均核对当前 SPE 提交中的脚本、选择定义与生成模块。来源缺失或内容不一致时停止，先核对原检出和固定版本。`draft` 输出 Markdown 到终端。预览时把已有业务回答填回原段。业务事实由对话补齐，不作为工程参数传入。本地未发布的提交从原检出取回。
- 接续本版对话草稿时，在命令模式后加 `--resume "原草稿路径"`，例如 `node supporting-library/skills/bootstrap-project/scripts/draft.mjs questions --resume "PROJECT.md" hosting=github`。把示例路径换成实际文件。核对差异后改用 `draft` 预览。脚本只重算同一 SPE 提交草稿中未改写的工程段（从 `## 工程选择（对话）` 到 `### 授权依据` 之前），原样保留段外的责任域、能力域、手写限制和授权、验证记录。不要将输出重定向到输入文件。工程段已手工修订或使用旧版、网页草稿时直接沿原文逐段核对，保留已答内容和决定依据。非零退出时先检查输入、适用性和版本。

无脚本环境可直接读[共享选择定义](scripts/choices.js)中的 `fields`，依次按 `isApplicable`、`optionsFor` 和 `resolveChoices` 判断适用性、可选值和联动结果。网页旧预设仅供内部对照。[生成模块](scripts/project.js)的 `generateProject` 直接拼接 Markdown，`continuation` 提供续写提示。[PROJECT 模板](../../templates/PROJECT.md)规定内容，不由脚本解析。项目另有做法时可直接按模板填写。

仅有显式回答时调用 `generateProject(resolveChoices(answers), revision)`。混合展示预设建议时调用 `generateProject(choices, revision, answers)`，第三参数只传仍适用的实际回答，包含三项基础选择。预设不进入已确认的治理参数。

### 个人项目的身份、凭证与授权

1. 三项基础选择齐备后，结合当前任务查看 `questions` 的 `accessHints` 和草稿的“按需核验”。它们由显式 `answers` 重算，只提示核验条件。建议、未决项和未来计划都不触发认证。仅本地 Git 核对提交归属和文件排除。GitHub 完善治理可先盘点 Rulesets，即使 CI 仍为建议。明确采用 CI 后才核对所需 job，另按已选 Runner 和实际操作核对运行条件。
2. 依[个人项目规则](../../../standards/execution/secrets-management.md)对照本阶段需要的具体操作，复用匹配的既有授权。只在获准范围内核对实际通道和目标，不索取或传入凭证值，不为起草而配置账号或令牌。将无值结果写入 `### 授权依据` 下的说明或该处相对链接指向的唯一正本。建议与事实分开，模拟与真实分列。
3. `--resume` 仅替换“工程选择（对话）”至“授权依据”之前的完整生成段。手写记录原样保留。改动后对照新提示和 `cleared`，按规则更新受影响的事实。已保留的旧结论不能直接证明新操作就绪。

如需离线比对，可从 [choices.js](scripts/choices.js) 调用 `assessAccess(answers, operation, observation)`。只传无值信息，使用 `questions` 的 `answers`，不用含建议的 `choices`。以下例子假定已选 GitHub，当前需要通过 CLI 读取受保护的仓库。

```js
const operation = {
  capability: 'github', resource: '示例库', purpose: '核对基线', role: '执行者',
  environment: '演练', channel: 'cli', action: 'read', scope: '仓库只读',
  needed: true, protected: true,
};
const sample = { ...operation, kind: 'simulation', result: 'verified', basis: '模拟回读', date: '2026-12-26' };
assessAccess({ hosting: 'github' }, operation, sample); // { status: '待核验', simulation: '就绪' }
```

`capability` 取 `accessHints` 的键，`needed` 表示当期确需操作，`protected` 表示需要认证或授权。用小写通道标识区分 `git`、`cli`、`mcp`、`codex` 等，外部正本只用 `intent` 和 `read`。真实核验从仍有效的独立证据取得对应字段，勿从预期操作复制。核验日期按 UTC 日历日填写 `YYYY-MM-DD`。真实证据的日期晚于当前 UTC 日期时，状态为待核验。仅真实证据用 `kind: 'real'`。确认覆盖、缺失、范围不足分别用 `verified`、`missing`、`insufficient`，未知时省略观测。函数只比对传入信息，不验证证据来源或授予权限。

## 从草稿到确认基线

- **每轮只问最影响下一步的问题。** 先从已有材料和回答核对用户、场景、目标、本期交付、成功条件与接受人。补齐项目名、简介、负责人、阶段、已纳入需求及其依据、可用资源和限制。授权内能查明的事实自行核实。只追问尚无依据且影响定位、交付或验收的缺项。
- **在预览中填实两个 M 项。** 按原意在“项目目的与范围”写明责任域（治理者视角）的对象、义务、非目标与交界，以及能力域（消费者视角）的使用者、场景、可依赖结果、条件和限制。已验证范围附依据，计划能力列依赖和待验证条件。已有同义段落就合并补缺，不因缺标题重问或重建。例如已知只统计本地文本行数，若空行口径会影响验收且尚未约定，只问“空行是否计入？”
- **按[填写规则](../../../standards/documentation/README.md#5-project-的填写与维护)审读。** 问法与填写时机分开。M 首次覆盖足以规划的事实，包括已知环境、技术、治理、安全边界及重大风险。P 随决定补齐。C 只在适用时展开，已影响可行性的约束首次就写。未知写清影响、可先做的工作、核实人、最迟环节与恢复条件。核心目标或验收仍无法判断就保留草稿，暂停依赖部分。已核实没有才写“无”。
- **处理冲突。** 例如已选仅本地 Git，又要求 GitHub 必需检查阻止合并。指出冲突及影响，给出本地等效检查或改用托管并配置 PR 和 CI 的成本、建议和理由，等有权人决定。保留原选择，未决期间只做无依赖的事。决定后重算选项并同步正文。选择、操作授权、已生效事实、验证和最终接受分别记录。
- **固定同一份文件。** 将已答问题替换成项目事实，清理续写参数、临时提示、占位和无用项，将未确认建议转为真实未决项或移除。呈交准确全文、验收条件、拟生效范围和剩余限制，取得负责人明确确认。写前核对目标路径和拟写内容。确认不授予写入权限。按[基线规则](../../../standards/documentation/README.md#3-命名修订与归档)记录接受方、时间、决定依据和准确版本。用提交加路径或可取回的只读快照保留当时内容，另从确认版本计算 SHA-256 供交接比对。可在决定记录中标明生效，若改写文件状态则让确认覆盖最终文件。后续原位修订，保留前版和决定链。

使用[项目策略与 Rulesets 入口](../../examples/git-workspace/rulesets.md)时，核对草稿的治理参数与正文，按真实仓库补齐仓库策略。基础信息确认后可先开展无依赖步骤。真实检查名和提供方尚未核实时保留未决，取得运行证据后另核更新版本。只对准确版本执行已授权操作，不能从草稿直接配置平台。

## 准备工作空间

从框架外的原委托或交接记录取得项目身份、主机、规范绝对根、正本路径和适用的仓库身份。每次写入前，按工具位置、参数、策略、环境覆盖和已有工作树登记推导所有真实目的地。核对父目录归属、访问条件和已有文件。执行目录不能证明写入位置。与框架重叠、发生重定向、身份不明、已有不同正本或路径不符时停止，保留现场。

**仅本地 Git。** 两种布局都无需托管、origin 或 fetch。选普通布局时，新目录核准后可用 `git init --initial-branch=main "$destination"`，核对实际根和初始文件，按授权形成初始提交。选裸仓库＋关联工作树时，分别核实共享裸仓库和工作树路径，从明确的本地提交创建关联工作树，例如 `git --git-dir="$bareRoot" worktree add -b "$branch" "$taskRoot" "$seed"`。执行根指向工作树。已有仓库按[工作区步骤](../manage-git-workspace/SKILL.md#确认工作位置与起点)核对实际工作树、公共 Git 目录、分支、基线、修改和适用的远端，勿重复初始化。

**新工作区写前检查。** 下面的 PowerShell 示例只读。先将 `$speRoot` 设为已核实的 SPE 检出绝对路径，`$expectedHost` 和 `$expectedRoot` 取自独立记录，`$destination` 取自实际命令将写入的绝对路径。父目录须已存在。只在检查成功、目标未变且授权覆盖时继续。

```powershell
$check = Join-Path $speRoot 'supporting-library/skills/bootstrap-project/scripts/check-target.mjs'
node $check --before $expectedHost $expectedRoot --path $destination
if ($LASTEXITCODE -ne 0) { throw '停止写入，核对目标' }
```

**仅选用已有远端的[独立脚本](../../../standards/version-control/workspace-policy.md#首次取得与调用)时**，将上例的 `--path $destination` 换成 `--policy $entry $policy $expectedOrigin`。传入框架外同版本脚本副本、项目显式策略的规范绝对路径和独立记录的仓库地址。检查器按脚本所在目录加策略 `workspace` 推导尚不存在的工作区根。另核实各分支路径与读写地址，创建后再核对实际工作树。框架脚本默认指向 SPE，会配置 origin、抓取远端，不能用于仅本地初始化。此检查不执行脚本或验证完整策略。

在获准位置安放同一份已确认的 PROJECT.md，核对内容和版本。聊天附件的重名后缀只用于显示，正本文件名为 `PROJECT.md`。原快照只供追溯。若尚不能安放，先补齐授权或路径，保留原文。目录为空、只有 Git 元数据或正本缺失时不能接续。写入结果不明时按[执行标准](../../../standards/execution/README.md#3-处理写入结果与中断)回读，未查清前不重复写入。

达到 `workspace-ready` 后，按[交接约定](../../../standards/execution/session-maintenance.md)在获准的原记录或当前回复中交接。仅总结时只在回复中说明。以下字段可合为一段，私有路径和身份留在获准渠道，省去凭据。

> 项目名与授权范围 · 预期主机、关联根和执行根（规范绝对路径）· 公共 Git 目录、完整分支引用、完整 HEAD 与远端身份（如有）· PROJECT 正本绝对路径、确认依据、可取回版本及摘要 · SPE 定义来源与固定提交、核验工具版本 · 已确认与未决事项 · 预期客户端项目或无需关联的依据 · 当前状态、最后已核实结果、首个未完成动作和恢复条件

## 核实关联并交接

1. **需要客户端时先查关联。** 从客户端记录、已有会话的原始启动证据或获准的只读接口核对项目归属、主机和关联根。正确就复用，无需为取证再开会话。缺失、错配或证据不足时停在 `awaiting-association`，只暂停依赖该工作区的步骤。错配时保留现场复核，只有确认缺少关联时才提醒工程师手动添加项目。禁止写内部配置、自动注册、模拟授权或索取凭据。

   > 请在（主机）的客户端中手动把（项目名）关联到（规范绝对目录），完成后告诉我。我会重新核对关联、实际执行根和（PROJECT 路径及版本），一致后才继续（下一步）。如果已关联到其他目录，请先保留原有工作。

2. **回读再比较。** 收到回复后重新取证。仅当证据仍不足且无法在正确项目自主发起核验时，请工程师从已关联项目发送首次只读核验请求，查原始启动记录中的项目归属、主机与默认工作目录。新角色是否需要另发初始化消息，由所用工具和现有会话决定，与关联补证分开判断。保留可见标识及证据限制。不得切换目录、照抄预期值或仅凭口头回复证明关联。无需客户端时直接核对实际执行位置。核对预期初始文件、仓库、分支、适用远端及正本版本。核验工具更新时另记提交，保留原定义来源和确认记录。缺失、错配或无权限时停止交接，记录重查条件，勿探查其他项目。

   在自然启动目录运行[只读核对脚本](scripts/check-target.mjs)。PowerShell 示例中的 `$speRoot` 指向已核实工具版本，`$expectedRoot` 始终是预期执行根，前四个参数来自交接记录，最后两个来自客户端独立读数。主机采用 `node -p "require('node:os').hostname()"` 对应的名称，路径采用本机真实规范绝对路径。摘要用确认时保存的 `(Get-FileHash -LiteralPath $confirmedFile -Algorithm SHA256).Hash.ToLowerInvariant()`，不可从待查文件现算回填预期值。

   **普通克隆或直接关联工作树**的执行根、关联根和自然启动目录相同。

   ```powershell
   $check = Join-Path $speRoot 'supporting-library/skills/bootstrap-project/scripts/check-target.mjs'
   node $check $expectedHost $expectedRoot $projectFile $confirmedHash --git $commonDir $expectedHead $entryProject $clientHost $clientRoot
   if ($LASTEXITCODE -ne 0) { throw '暂停交接，核查差异' }
   ```

   Git 项目从交接记录取得预期公共 Git 目录和完整 HEAD，从目标项目入口独立解析 `$entryProject`。只在可信仓库运行[Git 检查器](../../automation/inspect-git.mjs)。无 Git 时省略 `--git` 和紧随的三个参数。只有无需客户端时，才将最后两个参数替换为 `--direct`。

   **关联裸仓项目父目录**时改用下例。客户端关联根和自然启动目录均须等于独立记录的 `$expectedParent`。其 `.git` 须指向自身 `.bare`。预先指定父目录下已登记的工作树 `$expectedRoot` 和完整分支引用 `$expectedRef`（如 `refs/heads/task`）。不猜默认树，不接受 `--direct`。

   ```powershell
   $check = Join-Path $speRoot 'supporting-library/skills/bootstrap-project/scripts/check-target.mjs'
   node $check $expectedHost $expectedRoot $projectFile $confirmedHash --git $commonDir $expectedHead $entryProject --bare-parent $expectedParent $expectedRef $clientHost $clientRoot
   if ($LASTEXITCODE -ne 0) { throw '暂停交接，核查父目录和登记工作树' }
   ```

   比对工作树、仓库、分支、提交、正本绝对路径和字节摘要。同名同内容或同提交异分支均不能替代。脚本无法读取客户端、证明输入来源或确认授权，适用远端另核。无 Node 时逐项人工实核。任何一项证据缺失都不能通过。后续只在已核实的执行树工作，例如用 `git -C "$expectedRoot" status` 查看状态。

3. **接续而不重建。** 全部匹配才记录 `association-verified` 及证据，交给目标负责人进入 `instantiate`。目标端先读原委托、同一 PROJECT、交接和固定版本的[手册 2.01 与 2.02](../../../EXECUTION_HANDBOOK.md#1-新项目启动project-bootstrap)，从首个未完成动作续做。现场变化重新核验。按[目标侧接入步骤](#在目标项目接入文档和本地工程资产)落实默认规则，记录采用范围、裁剪理由、实际位置、权限与实测结果。只启用已选能力，分别验证适用的工具、远端、PR、CI、检查来源及规则生效情况。
   GitHub 完善治理在目标项目内执行[规则盘点、差异审查、授权配置与复验](../../examples/git-workspace/rulesets.md)。其他组合按适用性保留原控制。缺少必要权限、套餐、运行或生效证据时记录首个缺口，初始化未完成。
4. 交接核实且目标正本与历史可取回后，仅清理本次自建且获准清理的临时副本，复查临时位置和框架前后差异。失败或结果未知时保留恢复依据并暂停重复操作。
5. 用[最小任务](../../../EXECUTION_HANDBOOK.md#3-任务交付task-delivery)检验链路。由未参与实施者从目标入口复核，接受方确认准确成果和限制。若选用 PR 与 CI 阻断，核实真实失败能阻止通过及修复后结果，另按授权合并。本地方案保存等效失败、修复、独审和接受证据。

### 在目标项目接入文档和本地工程资产

按[能力采用清单](../../../standards/documentation/README.md#能力采用清单)逐项预览已选能力、目标来源、裁剪和验收方法。保留已有手写约定与工程选择。仅在真实适配、同版独立审验与接受后，将通过项写入首份有效清单或已有等效正本。失败项保留待办。从 AGENTS 第五类入口和 PROJECT 打开同一正本，读回版本与证据。

核实关联后，由目标项目的执行者在 `instantiate` 执行以下步骤。个人和团队、仅本地 Git 和 GitHub 托管、GitHub Flow 和 Git Flow 均默认接入，无需另选。起草命令只预览。按原委托逐项核对目标路径和写入权限，若仅获准读取，只交回现状、缺口和拟改位置。

1. **定位固定版本。** 从交接取得 SPE 仓库身份、完整提交和获准的检出根 `$speRoot`，按本页开头的检查核实来源。在项目认可的本地交接记录中保留根目录的定位方式，私有路径不进共享文件。从该根逐项打开下例中的规则、Skill、检查器和模板。缺失、版本不符或不可读时记录缺口，暂停依赖步骤，不改用浮动分支或其他候选。
2. **找正本再补缺。** 从目标 README、AGENTS 和现有索引核实实际路径及手写限制。保留已确认的 PROJECT，已有正本沿原路径引用。新项目推荐 `docs/PROJECT.md`。没有长期治理正本时，在获准位置按同版模板起草一份 `CONSTITUTION.md`，优先与 PROJECT 并列，写明长期原则、决策和修订责任、适用规范入口。按[文档管理标准](../../../standards/documentation/README.md)记录接受范围和版本，未接受的草案标明状态。版本目标和工程选择留在 PROJECT。不复制 FRAMEWORK，不按九个责任域批量建文件。
3. **补齐导航。** 在执行根从 README.md 链接两份正本，按[Agent 指令文档](../../../standards/documentation/README.md#agent-指令文档)从 AGENTS.md 核对适用入口。下例以 README 为索引，按实际采用范围裁剪。入口文件缺失时按授权创建。按实际路径和完整提交替换示例，有等效入口就复用。重复接续逐项对照，只补缺项，不整段追加或覆盖。发现正本冲突先保留现场，暂停相关改动。已有[远程资源登记](#远程资源登记)时沿原表或原指针人工回读，核对别名、SMG 引用和授权状态未被改动。

```markdown
先读[长期原则](docs/CONSTITUTION.md)和[本期项目定义](docs/PROJECT.md)。
从[项目索引](README.md)查找文档和工具，从当前任务定位计划与验收记录。复杂工作按工作标识查找 `plans/` 或已有工作目录。
从本地交接记录定位 SPE 检出根，核对仓库及提交 `〈SPE 完整提交〉`。下列路径相对该根。
文档按 `standards/documentation/README.md` 维护。按需选用 `supporting-library/templates/` 下的
`CONSTITUTION.md`、`PROJECT.md`、`INTENT.md`、`DESIGN.md`、`PLAN.md`。
配置、脚本、执行批次和运行产物按 `standards/documentation/local-assets.md` 归属。
从 PROJECT 核对实际环境、授权依据、批准根、绑定引用和预算，从任务核对 Work ID 和批次号。
按 `standards/documentation/engineering-assets.md` 使用 `supporting-library/automation/eac.mjs`。
有输出才用 `createRun` 建批。交付时核对 Git 正本，按同批次封存必要证据，凭根外回执复读。恢复点和已选制品沿用各自入口。
收到需求读 `supporting-library/skills/intake-requirement/SKILL.md`，实施和恢复读 `supporting-library/skills/execute-task/SKILL.md`。
文档变化读 `supporting-library/skills/maintain-docs/SKILL.md`，交付核验读 `supporting-library/skills/verify-delivery/SKILL.md`。
在目标项目根用 Node 运行 SPE 的 `supporting-library/automation/check-docs.mjs`，传入目标根和各入口的相对路径。
```

4. **按任务启用。** 简单任务在原任务记录中处理，复杂工作按需在 `plans/<Work-ID>-<slug>/` 创建或引用工作材料。沿[执行入口](../execute-task/SKILL.md)按[本地资产规则](../../../standards/documentation/local-assets.md)定位配置和脚本。需要项目专属配置时执行[目标接入](#项目本地配置按需)。首次需要保存产物时核对项目批准的树外位置。无材料不建空目录。
   Local 每次新写前按[核定步骤](../../../standards/documentation/engineering-assets.md#首次封存前核定-local-根)复核绑定、边界、磁盘、预算、操作和材料授权。分别核实根的读写权限和父目录是否允许未授权者删除或替换根。权限或容量未知时暂停新写。

   从 PROJECT 的 EAC 节查[根级风险接受](../../../standards/documentation/engineering-assets.md#local-根级风险接受)。同一项目的实际根、父目录、有效权限、责任和风险范围均未变且决定有效，跨 Work ID 或封存批次直接引用，不再询问。已有明确同范围决定可据实补一条记录或指针，不重签，不扩大旧单批许可。首次发现尚未接受的父级风险时，暂停新写，先建议安全的替代位置。仅平台允许且实际负责人明确接受后才可继续。条件变化只重核受影响部分，风险接受不授予操作权限。

   已实例化项目按目标入口的固定版本和局部约定接续。仅在获准采用新版 EAC 规则时预览并更新相关指引、来源版本和唯一决定引用，保留其他手写段落和历史。不得重新初始化、强制续写旧稿或自动升级。
5. **从目标入口复验。** 在已核实的执行树运行下例，`$expectedRoot` 仍指目标执行根。按实际入口调整文件名，追加未被链接的独立入口。失败时按报告定位并修复，复跑同一组输入。

```powershell
$checker = Join-Path $speRoot 'supporting-library/automation/check-docs.mjs'
node $checker $expectedRoot README.md AGENTS.md
if ($LASTEXITCODE -ne 0) { throw '暂停确认，核对目标项目引用' }
```

记下目标版本、SPE 提交、实际输入、结果及未验项。检查器跳过 HTTP(S)，拒绝根外路径，目录链接只查存在。另从目标 AGENTS 实际打开固定版本的各项材料，核对导航唯一、手写内容和局部限制保留。再次接续时无变化就不写入。引用检查不能判定重复登记或代替独立试用。
