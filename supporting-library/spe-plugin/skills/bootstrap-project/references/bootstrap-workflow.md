# SPE 项目初始化与接续详细步骤

本流程只适用于已核验的同版插件。候选仅限隔离验证。先完整阅读五步，再执行其中的命令。下文的入口指 `skills/bootstrap-project/SKILL.md`。未读完或无法核实来源时停止。

直接留在获准的目标项目中。先核对插件来源和项目关联，再读已有材料。审定前只读，在对话中预览。无需切换到 SPE 源仓、另装内部 Skill 或预先建 Git 仓库。

## 核对插件来源与入口

1. 从实际加载位置核对插件包根、版本和入口的绝对路径。只使用 `spe-framework` 0.5.0 的 `skills/bootstrap-project/SKILL.md`。重名、路径重定向、来源不明或缺件时停止。包根及其全部内容只读。
2. **先用包外可信依据核验，之后才能执行包内代码。** 从独立取件回执取得获准的源仓、完整提交、插件版本、同提交 SPR 验收引用、制品摘要和 `manifestSha256`。用独立可信的同版验证器对照回执核验实际副本，或核实覆盖该副本、仍然有效的独立验证证据。不得从待验包的 `spc-manifest.json` 现算期望值，不凭包内脚本自证可信。缺少依据就停在此处。
3. 使用 Node.js 22。下例在目标自然启动目录的独立临时 PowerShell 进程中执行，`$entry` 为已核实的入口绝对路径，`$receipt` 来自包外。摘要只在这个进程及其子进程中有效，结束即退出该进程，不写入用户、项目或系统配置。下文每次调用检查退出码，非零即停止，保留现场。

```powershell
$packageRoot = Split-Path (Split-Path (Split-Path $entry -Parent) -Parent) -Parent
$resources = Join-Path $packageRoot 'resources'
$scripts = Join-Path $resources 'supporting-library/skills/bootstrap-project/scripts'
$draft = Join-Path $scripts 'draft.mjs'
$check = Join-Path $scripts 'check-target.mjs'
$verify = Join-Path $resources 'supporting-library/automation/verify-spe-plugin.mjs'
$env:SPE_PLUGIN_MANIFEST_SHA256 = $receipt.manifestSha256
node $verify $packageRoot $env:SPE_PLUGIN_MANIFEST_SHA256
if ($LASTEXITCODE -ne 0) { throw '停止，核对制品与回执' }
```

脚本相对已核实的包根找资源。每次起草与核对目标都会复核清单。包校验失败不切换到 Git、其他副本或开发机文件。下文手册、规则、模板和内部参考路径均相对 `resources/`，脚本名相对上述 `$scripts`。需要更多选项说明时查 `supporting-library/skills/bootstrap-project/REFERENCE.md`，其中源码检出、准备新关联和脚本路径的说明不适用于本入口。

## 核实目标与原件

- 用原委托或交接确认预期项目、主机和规范绝对根。从目标环境独立回读实际项目归属、主机、关联根和未换目录的自然启动位置。隔离样例不能证明真实客户端关联。核实实际权限。不能用切换目录、抄写预期值或同名目录证明关联。缺失、错配或证据不足时停在 `awaiting-association`，不探查别的项目。关联正确就复用。
- 按 `EXECUTION_HANDBOOK.md` 的新项目启动步骤只读盘点。核对隐藏项、路径重定向、父级仓库、Git 环境覆盖及实际写入位置。目标、工作树和 Git 元数据均须与整个插件包隔离。已有 Git 时从可信仓库核对公共目录、工作树登记、完整分支、HEAD、变更和适用的远端，使用 `supporting-library/automation/inspect-git.mjs`。关联裸仓父目录时先核对其 `.git` 指向自身 `.bare`，另确认将执行的登记工作树，不能猜默认树。
- 从 README、AGENTS、索引和交接定位唯一 PROJECT.md，核对原路径、版本、摘要、手写内容和已有规划。拒绝越界、链接、多个候选或身份冲突，保留原件。已初始化就核对并从首个未完成动作接续，不重建、不自动升级旧项目。重复调用无变化就不写。 已有项目拟接入或升级能力时，停止初始化，改用同版插件的 `project-adoption` 显式入口。

## 只问会改变下一步的缺项

先复述已定事实和依据。从自然语言或原稿提取项目名、负责人、用户与场景、目标、范围和非目标、本期交付、资源约束、可观察的成功条件及接受人。能只读查明的事实自行核实。每次只问最早影响推进的缺项，冲突时说明影响和建议，等负责人取舍。已确认内容不重问。

从已有回答和证据提炼两个首次必填项。责任域（治理者视角）说明项目治理的对象、义务、非目标和与其他方的交界。能力域（消费者视角）说明谁在什么场景和条件下能依赖什么结果、有哪些限制。已验证的注明范围与依据，计划中的列明依赖和待验证条件。缺少标题时沿原段合并补缺，只追问会影响定位或验收的问题。

1. 按任意顺序接收已有答案。依次补齐托管 `hosting=local|github`、布局 `workspace=clone|bare` 和治理 `governance=basic|full`。例如已说“只在本机用 Git，完善治理”，运行下例，直接问布局。说明普通克隆便于串行开发，裸仓加关联工作树便于并行隔离。

   ```powershell
   node $draft questions hosting=local governance=full
   ```

2. 按 `questions` 的首个问题和推荐理由补缺。`pending`、`ai`、沉默和预设均未确认。三项齐备后，接上已知的项目归属与适用差异，检查 `fields` 中的状态、可选值和影响，不逐项重问。每轮带上已答项，先传三项再传适用的细项。父项未定时保留用户意向，暂不追问子项。以 `answers` 和 `cleared` 核对保留项与失效项，变更前说明影响。关闭 CI 清除 Runner 和必需检查，关闭登记清除类型，不自动恢复。选择逻辑和生成格式复用 `choices.js` 与 `project.js`。
3. 按需确认个人或团队、分支模型、任务流程、工具、PR、CI 和权限分工。单主线、托管和完善治理互不推定。依据 `accessHints` 与 `standards/execution/secrets-management.md` 仅核实本期必要权限，本地 Git 核对提交归属与文件排除。区分个人和团队策略。授权依据只留无值说明或唯一引用。
4. 单独确认远程资源登记 `remoteRegistry`。仅 `yes` 时询问 `remoteTypes` 的服务器或数据库选择。按原表或指针维护唯一登记，保留 SMG 引用，不读凭据、不配置、不连接、不测试。工程资产中心默认提供，单独确认 `assetStorage=local|remote`，建议 Local，只有明确选择才确认。按目标布局优先复用合格的专属树外根。裸仓建议容器内与工作树同级的 `_engineering-assets/`，普通单工作树建议仓库同级的 `<project>-assets/`。不从插件包路径推导，不自动建根或改权限。

   有项目专属本地配置需求时，按同版 `supporting-library/skills/bootstrap-project/REFERENCE.md` 的“项目本地配置（按需）”起草与续写。未确认时只预览，保留手写导航，无需求不新增提问或目录。
5. 仅对有发布需求的 GitHub 项目确认 `githubRelease`。选择 `yes` 时按实际来源传 `versionSource`，例如 `pyproject`。从同版资源 `supporting-library/skills/bootstrap-project/REFERENCE.md` 的“GitHub Release（可选）”核对选项，按 `standards/collaboration/README.md` 第 5 节检查 PROJECT 唯一登记。旧项目先预览差异，保留手写段、既有版本与历史。只接入规则，不发版。
6. 个人单主线项目按需选择 `buildTypes=no`（不构建）、`agent-plugin`、`docker-image` 或后两项合选。未答或 `pending` 保持未定。独立确认容器、制品留存 `artifactTypes` 与发布。按同版 `standards/execution/README.md` 的“构建与制品交接”逐类核对真实入口、产品版本来源、输入与依赖、目标平台、验证和交接。沿原 PROJECT 补缺，初始化不构建。

## 预览并请负责人审定

下例只向终端输出。按真实回答替换参数。已有同版、生成段完整的对话草稿时，改用后两条命令，`$project` 必须是已核实的目标内正本。先比较选择，再预览。不要将输出重定向到原件。

```powershell
node $draft draft hosting=local workspace=bare governance=full model=github-flow
node $draft questions --resume $project
node $draft draft --resume $project assetStorage=local
```

只接续同一份 PROJECT.md。`--resume` 只重算完整工程段，从 `## 工程选择（对话）` 到 `### 授权依据` 之前。原样保留段外业务回答、手写限制、授权与验证记录。同一源提交的源码草稿保留原出处，插件草稿还须匹配插件版本与清单摘要。手写稿、旧版、手工修订的工程段、已有手写登记或外部登记指针按原文逐段核对，禁止强制重生成。来源变化先找回原依据，说明差异并确认影响。按 `supporting-library/templates/PROJECT.md` 和 `standards/documentation/README.md` 补齐必要项，清理占位、续写参数和未采纳建议。保留未决事项、影响、责任方与恢复条件，记录采用的 SPE 源提交、插件版本和回执引用。

在对话预览的“项目目的与范围”中按原意填入责任域和能力域，不把脚本占位当成答案。旧稿在全文中标明必要差异，不重复登记或推定能力和权限。 依同版 `standards/documentation/README.md` 的“能力采用清单”预览初次采用计划。逐项列出选择、目标来源、裁剪及验证方法，验证和接受前不写成已采用。

**写入前停下。** 呈交准确全文、验收条件、目标路径和拟写范围。取得 Owner 对项目定义及验收条件的明确审定，保留可取回的准确版本、字节 SHA-256、决定依据和时间。内容变化要复核受影响的决定。未审定、核心条件不明或缺少操作授权时只给预览，不写文件、不建 Git、不配置服务。Full Access、角色或选择均不授予操作权限。

## 按授权初始化并复核

1. 核对本次授权、原件和所有真实目的地。新空目录在写前运行 `node $check --before $expectedHost $expectedRoot --path $destination`，预期值来自委托，目的地从实际命令推导。非空目录不能按空目录处理。已有材料沿原路径比对原始摘要和拟改差异，仅更新获准部分。新文件独占创建，不覆盖已有文件。发现冲突或写入结果不明时停止并回读。
2. 按 `standards/version-control/README.md` 与 `supporting-library/skills/manage-git-workspace/REFERENCE.md` 落实已选布局。仅本地 Git 无需 origin 或 fetch。普通布局在核准根初始化。裸仓布局在容器内建立 `.bare`、父目录指针和明确指定的关联工作树。只在核定的执行树安放审定版本，新项目建议 `docs/PROJECT.md`。已有正本不另建。若需改变位置，先解决归属与迁移授权。按授权核实初始提交，不推送。
3. 从自然启动目录运行下例。预期主机、执行根、PROJECT 绝对路径、确认时保存的 SHA-256、公共 Git 目录和完整 HEAD 来自核准记录。独立解析项目入口的正本路径，独立实测目标主机与关联根，缺证即停。无 Git 的正本核对省略 `--git` 及紧随的三个值。关联裸仓父目录时在关联参数前加 `--bare-parent $expectedParent $fullRef`，执行根仍为工作树。不得使用 `--direct` 或用待查文件现算摘要代替审定依据。

   ```powershell
   node $check $expectedHost $root $project $confirmedHash --git $commonDir $head $entryProject $observedHost $observedRoot
   if ($LASTEXITCODE -ne 0) { throw '停止，复查目标和原件' }
   ```

4. 对照手册 2.01、2.02，在目标 README 和 AGENTS 补齐正本导航与已选入口。从 AGENTS 按同版 `standards/documentation/README.md` 的“Agent 指令文档”逐项核对适用路径和局部限制。按 `supporting-library/templates/CONSTITUTION.md` 补缺长期原则。固定同版资源定位方式，私有路径留在本机。按需引用 `supporting-library/skills/` 下 `intake-requirement`、`execute-task`、`maintain-docs`、`verify-delivery` 的 `REFERENCE.md`，不复制整套技能。文档和工程资产按 `standards/documentation/local-assets.md` 与 `standards/documentation/engineering-assets.md` 核验。按需用 `supporting-library/automation/eac.mjs` 读回。

   已确认需要项目本地配置时，执行上述同版参考中的“目标接入”。按 `standards/documentation/local-assets.md` 的“项目本地配置”逐树复验，只在获准范围补缺，无差异不写。

   Local 每次新写前复核根边界、绑定、真实读写权限、父目录删除或替换根的能力、操作与材料授权、来源和容量预算。权限或容量未知时暂停新写。从 PROJECT 查根级风险接受记录或唯一引用。同一项目、同一实际根的已接受风险经核仍有效时，跨 Work ID 和批次复用，不再询问。首次发现尚未接受的父级风险时，暂停新写，先建议安全的替代位置。仅平台允许且实际负责人明确接受后才可继续。根、有效权限、责任或风险实质条件改变才重核相应决定。风险接受不授权写入，单批许可不得扩大。旧项目仅按明确委托定向更新 EAC 指引、版本和引用，保留历史及原件。
5. 仅落实已选能力。GitHub 完善治理参考 `supporting-library/examples/git-workspace/rulesets.md` 和 `rulesets.mjs`，区分计划、授权、真实配置与实效。保护写入、首次公开、合并、关单和发布各核授权。用 `node <resources>/supporting-library/automation/check-docs.mjs <执行根> README.md AGENTS.md` 检查实际入口，再从目标端逐项打开所选资源并复核制品。记录已验证结果、限制、首个未完成动作及恢复条件，交由未参与实施者独立试用。缺少必要条件时说明待配置项，不能宣称初始化完成。 已验且接受的项才可更新唯一正本，从 AGENTS 第五类入口和 PROJECT 复读同一清单、逐项来源与证据。

**详细步骤结束。**
