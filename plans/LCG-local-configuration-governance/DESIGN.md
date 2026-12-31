# LCG · 项目本地配置治理总控方案

**V0.1 · Owner 已审定，待实施**　[需求](INTENT.md) · [实施计划](PLAN.md) · [验收清单](ACCEPTANCE.md)

## 位置与生命周期

项目负责人确认项目容器、已有约定和消费者。先复用合格的专属位置。裸仓加关联工作树时，推荐在项目容器下用 `_local-config/`，与 `.bare/`、`main/`、任务树目录和 `_engineering-assets/` 并列。普通克隆的检出根本身是工作树，建议在其同级使用项目专属目录，如 `<project>-local-config/`。名称可换，无需求不建目录。

从实际工作树登记、Git 管理目录及公共目录确认边界。核对已有父目录、链接解析后的目标和访问权限。配置根须独立于所有工作树、Git 管理目录、EAC 和待回收范围。发现位置冲突、来源歧义或权限不明，保留原状，暂停依赖该位置的操作。EAC 的位置批准及风险接受不延伸到配置根。

在项目现有配置导航中说明用途、负责方、适用环境、来源别名、调用入口和复验方法。实际路径留在受控环境。消费者沿用项目已有的启动参数、环境变量或配置引用，不按当前目录、分支名或固定层数推算。各树可独立绑定同一来源，逐树核实。回收工作树前确认仍需保留的配置可独立取回。配置更新和处置由项目单独决定。

## 归属与保护

| 对象 | 处理方式 |
|---|---|
| 可共享策略、无值模板 | 沿用 Git 中的既有路径。逐项确认模板无值。 |
| 项目专属 CA 公共证书、非敏感运行配置 | 按需使用项目配置根。核实来源和用途，只开放给需要的消费者。 |
| 密码、令牌、私钥及含秘密的文件 | 沿用 [SMG](../../standards/execution/secrets-management.md) 和原受控来源。确需文件时由有权方单独核定保管和访问。根目录约定不授予读值、复制或改权权限。 |
| 系统信任库、共用证书和宿主机工具配置 | 原责任方管理。项目只记录必要的无值依赖，不改变系统信任或归集共享资源。 |
| 批次日志、验证证据及正式制品 | 按[工程资产管理](../../standards/documentation/engineering-assets.md)保全，配置根不随批次清理。 |

已有工具若要求树内本地文件，沿用 [Git 保护示例](../../supporting-library/examples/secrets-management/README.md#本地-git-保护)，先核对忽略来源、索引和暂存范围。发现已跟踪或疑似敏感内容，停止相关提交与传播，不读值、不自动清索引。

**脱敏案例依据。** 既有项目将专用 CA 公共证书归集至稳定的树外位置，保留原件，调整配置引用，合成配置检查显示仅指定消费者只读挂载。既有回执未证明整条路径可防替换，也不能证明真实服务连通。只提炼位置、归属与引用关系，不要求其他项目复制证书。

## 入口与影响

- [本地工程资产](../../standards/documentation/local-assets.md)承接位置、导航和生命周期。SMG 保持秘密与授权边界。[执行任务](../../supporting-library/skills/execute-task/SKILL.md)已引用本地资产规则，仅补实际缺口。
- [Bootstrap](../../supporting-library/skills/bootstrap-project/SKILL.md)在新建或续写时按需确认位置，沿用 [PROJECT 模板](../../supporting-library/templates/PROJECT.md)和原导航。未确认只预览，不增加无条件必答项。
- [Adoption](../../supporting-library/skills/project-adoption/SKILL.md)按能力核实原版本与已验范围，先预览复用、差异、冲突和恢复点。保留等效机制与手写约定，不重跑初始化。迁移另核授权。
- 核对[插件初始化步骤](../../supporting-library/spe-plugin/skills/bootstrap-project/references/bootstrap-workflow.md)和[包内资源来源](../../supporting-library/automation/verify-spe-plugin.mjs)。共用资源复用同一正本。保留现有双入口、版本和发布流程。

不引入统一解析器、强制清单、常驻扫描或新的权限体系。用[实际消费者和反例](ACCEPTANCE.md)检验约定，文档检查只证明导航有效。
