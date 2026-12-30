# PPG | 实施计划 V0.3

2026-12-30 · [总控方案](DESIGN.md) · [验收清单](ACCEPTANCE.md)。本轮仅修订规划，R/V 只读复签。PAG #68 已完成，固定基线为 main `999e074e20ed56a5412b1e69a2a1acdb0d05bec0`。Owner 审定三稿并另行授权、Dot 明确启动后方可进入阶段 1。通信授权不授予工程权限。

| 阶段 | 工作与交付 | 出口 |
|---|---|---|
| 1 范围核定 | 对照固定基线复核届时 main 差异、工作委托、真实入口和更强约束。获准后建立唯一 Issue、任务分支和独立工作树。 | Main 与 Review 核定影响清单和权界，AC01 |
| 2 最小修订 | 按下表修订规则正本、受影响消费者和测试。逐项记录修改或保留理由，复核生成结果与入口链接。 | 独立审查和独立验收同版通过，AC02–03 |
| 3 自用候选 | 在 SPE 实际入口对照同一候选、原委托、拟 PR、完整历史和有效保护。隔离推演正反例及修复复验，预览采用差异。 | R/V 分别签回 AC04–05，记录未验证项，不提前登记采用 |
| 4 交付与核收 | 沿用旧规，首推独审后由 Owner 单独确认准确候选与范围。按各项实际授权推送、创建或复用 PR、核实 CI、合并并读回。核收后按既有流程登记自用，复读清单、主线检查和证据。 | AC06–07，Main 签收并交 Owner 最终接受，按委托关单和具名安全收尾 |

## 固定基线上的影响定位

行号只供定位。按现行职责和实际输出判断，禁止全仓替换。

| 位置 | 处理与定向验证 |
|---|---|
| `standards/version-control/README.md:76`、`standards/collaboration/README.md` 第 1 节 | 前者独占首推业务规则。后者已链接前者，核实引用，保持合并与关单各自委托。 |
| `AGENTS.md:19`、`EXECUTION_HANDBOOK.md:71`、`docs/AUTHORIZATION.md:13`、`.github/ISSUE_TEMPLATE/task.md:16` | 根入口按 AGD 简述职责并指路。手册和 GitHub 传输行消除固定逐次确认，保留实际主体及权限核查。任务模板的“另核”指向正本，草稿不授权。核对 PR 模板对说明与证据的承接。 |
| `docs/PROJECT.md`、`docs/ADOPTION.md` | PROJECT 第 1、4 节维持长期分层。第 2 节按事实衔接当前建设（基线仍写 #68 待收尾，核对正式回执），第 6 节只同步适用条款，保留 #40 切换前特例。按实际影响更新阶段、里程碑、索引和变更记录，完成后归入第 7 节建设历史。核收后按既有清单登记。 |
| `.agents/skills/spe-review-pr/SKILL.md:8`、`.agents/skills/spe-task-flow/SKILL.md:14` | 分别核对完整独审及执行前同版复核。联查 `spe-verify-delivery`、通用 `execute-task`、`create-or-reuse-pr`、`project-adoption`，仅在有冲突时同步。 |
| `supporting-library/` 下的 `templates/PROJECT.md:122`、`skills/bootstrap-project/SKILL.md:43`、`skills/bootstrap-project/scripts/project.js:38` | 核对模板、Skill 与真实生成文本。复现 `github-flow`、`checkedAgent`、`requiredChecks=yes` 分支，并对照团队、私有及未选委托的输出。检查 `examples/dot-project-bootstrap/README.md:27,86`，区分现行提示、首次建仓公开和历史异常恢复。插件入口与工作流中“各核授权”按实际含义保留。 |
| `tests/sad-governance.test.mjs:102,147`、`tests/project-definition-wizard.test.mjs:52` | 前两处锁定旧版单独确认，改验正本与流程一致、越界必停。向导仅匹配关键词，补验真实输出无固定逐次确认、选择不授权。保留私仓、强保护、独审和合并关单断言。 |

阶段 2 定向回归用 `node --test tests/sad-governance.test.mjs tests/project-definition-wizard.test.mjs`，再按实际影响运行仓库既有文档、入口、生成器和采用检查。不得删除失败断言来换取通过。保留既有计划、验收、旧版发布及自用来源等正式历史。

Main 总控权界和签收，Implementation 仅实施获准范围，Review 独审规则和披露边界，Validation 独立复验入口、反例和主线。四岗沿用 Standard。仅 SPE Dogfooding，不新增真实公开测试、不动其他项目或保护设置。沿用方案中的 ARG、BLD、EAF 边界。
