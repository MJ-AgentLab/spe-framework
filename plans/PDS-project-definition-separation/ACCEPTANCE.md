# PDS｜Project Definition Separation（项目定义与建设记录分层）验收清单 V0.2

[主任务 #63](https://github.com/MJ-AgentLab/spe-framework/issues/63) · 2026-12-30 审定 V0.2。依据 [总控方案](DESIGN.md)、[实施计划](PLAN.md)。本次只采用 Dogfooding（自身使用验证）；取消单独 Pilot Adoption，后续集中 Adoption 承担下游真实采用验证。不强制完整市场发布和客户端更新链路。

| 编号 | 验收项 | 通过标准/证据 | 当前 |
|---|---|---|---|
| AC01 | 确切基线与范围 | EAF/BLD 已正式收口；锁定 SPE main SHA、Issue/工作树、三稿版本，检查所有相关正本；PBG 双视角保留、PDS 归文档管理领域 | 通过，见[基线与范围](PLAN.md) |
| AC02 | 通用规范和模板 | 三层概念、状态归属、写回时机及原正本清楚；生成 PROJECT 示例把责任、能力与工作分开；未发生实质变化不回写长期领域；历史可省略或引用 | 通过 |
| AC03 | 实际入口一致性 | 通过当前 bootstrap draft 入口验证必要字段与工作记录归属；旧版/手写 PROJECT 可沿原入口接续，已有字段、决定及引用不丢；Intake 与收尾指引以同一正本判别，不加审批或强制门禁 | 通过 |
| AC04 | 独立语义及相关检查 | Review/Validation 各自核同一候选；check-docs 与受影响既有测试通过，覆盖下面的辨识场景；已知未测范围和实际限制注明，不以通过链接检查替代语义核对 | 通过 |
| AC05 | SPE Dogfooding 长期定义 | docs/PROJECT.md 七个既有领域及治理边界保留；领域中无以 Work ID 充当领域或建设进度的内容，RLG/PSA 来源归适当位置、规范入口仍可用；已验证与待验证能力不混淆 | 通过 |
| AC06 | SPE Dogfooding 建设状态 | 核真实 Issue/PR/接受记录：已完成工作归历史，进行中及待决不冒充完成。PDS 自身按实际生命周期归类。旧历史、证据引用可取回，不含无关改动 | 通过 |
| AC07 | 统一 Adoption 交接准备 | 准确候选、能力/适用范围、规范入口、Dogfooding 证据与已知限制可追溯，说明后续既有项目如何渐进采用。不要求下游项目变更、单独试点或签收，实际采用由后续工作验收 | 通过 |
| AC08 | 最终交付与收尾 | 源码候选准确、审查与实际 CI、主线验收、工作状态及证据索引对齐；安全收尾后旧历史可追溯；无发版/市场分发额外验证 | 工程交付通过，收尾实况见 [#63](https://github.com/MJ-AgentLab/spe-framework/issues/63) |

### 阶段一签收

2026-12-30，独立审查核对三稿、公开任务和范围，独立验证复核前置接受记录、[主线检查](https://github.com/MJ-AgentLab/spe-framework/actions/runs/52681827038/job/163037506491)、任务树起点和实际入口。两岗均通过，主责签收 AC01。审查提出的后续采用范围已明确为另行审定。主线检查仅证明立项基线。当时尚未执行 AC02–08。

### 交付与接受记录

2026-12-30，独立审查与独立验证分别核对下列同版成果，主责按范围签收。验证环境为 Windows、Node.js 22.18.0。

- **AC02–04**　候选 [`495ec8f20a74260a7313fa463ceea8cd94e8f7f6`](https://github.com/MJ-AgentLab/spe-framework/commit/495ec8f20a74260a7313fa463ceea8cd94e8f7f6)。对照[文档管理标准](../../standards/documentation/README.md#区分项目定义与建设记录)、模板和 [bootstrap-project](../../supporting-library/skills/bootstrap-project/SKILL.md) 的实际草稿入口，核验新建、空历史、手写接续、能力变化及缺证场景。工作编号仍为可选项。同版兼容草稿可预览接续，提交变化时即使内容树一致也须保留原文，按实际差异维护。
- **AC05–06**　候选 [`9da8804410aa5a5d75b25d10ef138a6788fbe60e`](https://github.com/MJ-AgentLab/spe-framework/commit/9da8804410aa5a5d75b25d10ef138a6788fbe60e)。[当时的 PROJECT](https://github.com/MJ-AgentLab/spe-framework/blob/9da8804410aa5a5d75b25d10ef138a6788fbe60e/docs/PROJECT.md) 保留七个能力域、责任边界、版本来源和手写决定。六项工作按依据归入历史，PDS 当时仍在建设。原有 123 个不同链接目标和 15 份历史工作材料均保留。
- **AC07**　同一候选的[采用交接](https://github.com/MJ-AgentLab/spe-framework/pull/64)说明了新建与存量项目的入口、使用条件和限制。验证仅覆盖 SPE 自用。下游实际采用、发行、市场分发及客户端端到端验证不在此次范围。
- **AC08**　[#64 检查](https://github.com/MJ-AgentLab/spe-framework/actions/runs/52689141938/job/163061437558)与[主线检查](https://github.com/MJ-AgentLab/spe-framework/actions/runs/52690316790/job/163065266080)各通过 300/300。[合入提交 `ba847138f3b904ed65641068c723f77a52585c50`](https://github.com/MJ-AgentLab/spe-framework/commit/ba847138f3b904ed65641068c723f77a52585c50) 与候选树均为 `c59cf4c032a8bdd5447c8a7a1e324ef32c3c17fb`。主线 126 份文档、1,295 条本地引用无错误，371 条外链未检查。[既有迁移公告](https://github.com/MJ-AgentLab/spe-framework/actions/runs/52690316830/job/163065266928)随主线自动部署成功。

Owner 已接受上述交付与复盘，批准安全收尾。PDS 据此从[当前建设转入历史](../../docs/PROJECT.md#7-建设历史)。收尾变更的独立审验、合入与检查、关单及保留位置以[任务 #63](https://github.com/MJ-AgentLab/spe-framework/issues/63)的实际回执为准。

### 关键负例与边界（不做额外真实运行）

| 场景 | 期望 |
|---|---|
| 某 Work 修复文档拼写，未改变能力 | 只记 Work 事实，不新增/重写长期领域 |
| 某 Work 新增或实质改进消费者能力 | 验收及接受后更新相应长期能力描述与依据，Work 留当前/历史区，不把工作编号变成新领域 |
| 已关闭 Work 缺正式接受或状态依据 | 保留实际可证状态与缺口，不错误标已完成 |
| 已有非标准标题、旧 PROJECT 含手写选择 | 语义核对并最小原位修订，不强制迁移路径和重写全部 |
| 新项目尚无已完结工作 | 不生成虚假历史/空的强制章节 |
| 下游仍固定旧正式版 | PDS 不改下游项目或其固定版本；正式统一 Adoption 时核定真实版本与必要差异 |

### 验收记录要求

每项记录实际候选完整 SHA、入口、验证结果和证据引用，独立 Review 与 Validation 签回，Main 接受；真实缺失如实标 HOLD/FAIL，确认为不适用须记录理由与范围。现行 EAF/ARG/RLG 既有证据及制品留存规则不变。满足 AC01–AC08 并完成 Owner 既有收尾确认后方可称工作完成。本清单不授予写入、发布或业务操作权限。
