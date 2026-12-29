# PSA｜发布与制品自适配方案

**V0.1** · [需求](INTENT.md) · [计划](PLAN.md) · [验收](ACCEPTANCE.md)

## 从现有主线接续

[主 PR #49](https://github.com/MJ-AgentLab/spe-framework/pull/49) 合入后，初始化入口、脚本和随包规范已包含可选的 GitHub Release 能力。[ERA](../ERA-eac-root-acceptance/ACCEPTANCE.md) 的插件 0.1.1 早于这次变更，保留其原清单、回执和同版工具。后继包按新增可选能力独立选择次版本。源码与插件即使版本数字相同，也分别从[项目定义](../../docs/PROJECT.md)和[插件描述](../../supporting-library/automation/verify-spe-plugin.mjs)读取。

## 一次交付如何核对

1. 从已验收的主线合入提交读取源码版本和发布依据。沿用[现有单主线协作方式](../../docs/PROJECT.md#6-本项目的协作约定)及[GitHub Release 规范](../../standards/collaboration/README.md#5-github-release)。候选、合入结果与 Tag 对象分开记录。
2. 用该合入提交对应的[构建器](../../supporting-library/automation/build-spe-plugin.mjs)读取准确的 Git 文件内容。输出到仓库和工作树之外的空闲新位置。保留构建器对 Git 目录的保护，核验后再按项目许可将完整包和独立回执留入新版本目录。
3. 从正式位置复核包内清单、包外回执和插件描述。取件人从已核准的源码提交取得独立验证器，使用独立保存的预期摘要。两份验收引用都应能从同一提交读到[本次验收条件](ACCEPTANCE.md)。通过结论另由实际审验记录给出。
4. 取得发布授权后，核对远端 Tag 解引用到的提交与前述提交相同，回读正式 Release 及其版本、说明和制品关联。保留本地取件记录，公开说明只使用可披露的信息。

## 保存边界

[根级决定](../../docs/PROJECT.md#工程资产中心eac)与[实际存储检查](../../docs/ENGINEERING_ASSETS.md)分开核对。旧批次的许可继续按原范围有效。项目专用的 `releases/` 与通用证据、备份分开管理，计入同一根预算。串行写入，禁止覆盖、自动清理或迁移旧版。

来源冲突、记录不可读、容量不足或写入结果未知时，停止受影响的操作，先核实当前位置和已有对象。仅补齐缺少且已获授权的部分。保留最初的失败依据和取回路径。
