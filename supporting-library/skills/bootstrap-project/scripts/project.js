
import {
  accessHints, assetPlacement, describeChoices, platformVerification, remoteResourceTypes,
  resolveChoices, selectedModel, versionSources,
} from './choices.js';

export const continuation = [
  '请根据这份 PROJECT.md 接续项目定义。先简要复述已选工程配置与关键未决事项。',
  '保留已有选择，按原意补写项目名称、目标、用户、范围、阶段交付和成功条件。只问最影响下一步的缺项。',
  '从已有回答和证据提炼责任域与能力域。说明责任止于何处、谁在什么条件下能依赖哪些结果，区分已验证与计划。已有同义内容沿原段补缺。',
  '建设历史可省略。有接受或终止记录时，简述结论并链接原任务。任务已关闭但缺少接受依据时，保留已知状态并指出缺口。责任、能力或验证状态有实质变化时，按已接受的范围更新长期定义。',
  '先在对话中预览全文和验收条件，未经审定或缺少写入授权时不写文件。',
  '如果新信息与已有选择冲突，指出具体冲突和影响，等我决定取舍。',
  '沿用 M/P/C 及事项状态。只有取得依据后，才记录项目事实、平台生效状态、操作授权或接受决定。',
].join('\n');

export const roles = '默认采用 AI-native 协作。人负责决策、授权和最终接受，AI 负责规划与实施，由未参与实施的 AI 上下文独立验证。可用其他 Agent 或人工完成具体步骤。工具和分工不授予操作权限。';

// Only explicit answers can become an adoption policy. Presets are suggestions.
function governanceLines(answers, active, revision) {
  const { hosting, governance, pullRequests, issues } = active;
  const model = selectedModel(answers) === undefined ? undefined : active.model;
  const lines = ['**默认协作**　' + roles, '',
    '**能力采用计划（待验证）**　' + [
      '文档管理按本稿范围核对项目定义',
      ...(answers.workspace === 'bare' ? ['Git 工程管理核对裸仓与关联工作树'] :
        answers.workspace === 'clone' ? ['Git 工程管理核对普通工作树'] : []),
      ...(answers.hosting === 'github' ? ['GitHub 协作核对已选流程与实际权限'] : []),
    ].join('，') + '。逐项确认目标来源与裁剪。建议项不生效，同版验证和接受后再从项目入口引用唯一清单。', '',
    '**Workflow**　默认执行实施、审查、独立验证、接受和交接。' +
      (issues === 'yes' ? '从 Issue 接续。' : hosting === 'local' || issues === 'no' ? '保留本地任务编号与记录。' : '任务载体待确认。') +
      (pullRequests === 'yes' ? '逐目标记录 PR 审查、检查和合并结果。' :
        hosting === 'local' || pullRequests === 'no' ? '按本地审查、集成和结果回读留证。' : '平台协作待确认。'), ''];
  if (model === 'github-flow') {
    lines.push('GitHub Flow 采用 main 单主线，常规任务往返 main，紧急修复用 fix。');
    if (active.mergeRole === 'checkedAgent' && active.requiredChecks === 'yes') {
      const standard = 'standards/version-control/README.md#3-同步与共享写入';
      const link = /^[0-9a-f]{40}$/.test(revision)
        ? '[首次公开推送](https://github.com/MJ-AgentLab/spe-framework/blob/' + revision + '/' + standard + ')'
        : '首次公开推送（待固定 SPE 版本）';
      lines.push('个人单主线建议在普通低风险工作立项时明确委托范围，分别说明是否委托合并、是否委托关单。实际执行须核准范围、有效保护、同版必需检查、独立审查、独立验收及讨论解决情况。团队、组织和已有更强保护沿用原策略。',
        '个人单主线已公开仓库的' + link + '按已有明确委托核对公开范围、去标识独审和准确候选，写入前复核身份、保护和权限。' +
        '离线查阅同版 SPE 的 `standards/version-control/README.md` 第 3 节。私有仓库按明确委托执行。以上选择不授予操作权限。');
    }
  } else if (model === 'git-flow') {
    lines.push('Git Flow 采用 main、develop。常规任务往返 develop。独立 release 从 develop 切出，hotfix 从准确发布基线开始。两者先进入 main 再回灌 develop，热修还须同步受影响的活动 release。');
  } else {
    lines.push(model === 'existing' ? '沿用原策略及解释，未选择升级。' : '分支模型待确认，建议不作为执行路线。');
  }
  if (['github-flow', 'git-flow'].includes(model)) {
    lines.push('固定策略正本和采用版本。分支、任务及提交分别按项目生效约定关联，保留旧历史与恢复点。');
  }
  if (hosting === 'github' && governance === 'full') {
    lines.push(model === 'existing' ? '旧项目先核对原保护，升级前不自动迁移。' :
      '默认配套 GitHub Rulesets，逐目标核对原保护、实际检查与可信来源。生成后另核授权和生效证据，缺证时初始化未完成。');
  } else if (hosting === 'github' && governance === 'basic') {
    lines.push('基础配置不默认启用 Rulesets，保留既有保护。');
  }
  const keys = ['hosting', 'governance', 'model', 'issues', 'pullRequests', 'ci', 'requiredChecks', 'mergeMethod'];
  const confirmed = Object.fromEntries(keys.filter(key => key === 'model' || Object.hasOwn(answers, key))
    .map(key => [key, key === 'model' ? model : active[key]]));
  lines.push('', '**治理参数**　`' + JSON.stringify(confirmed) + '`', '');
  return lines;
}

function accessLines(answers) {
  const hints = Object.values(accessHints(answers));
  return [
    '**个人项目 · 按需核验**', '',
    '- 本地 Git 提交前核对 name/email 的归属及文件排除。提交身份无需额外认证。',
    ...hints.map(hint => '- ' + hint),
    '',
    ...(hints.length ? ['仅在本期实际需要时核验。优先复用匹配的已有授权，缺失或权限不足时暂停相关动作，不自动扩权。', ''] : []),
  ];
}

export function artifactLine(types, placement) {
  if (!types?.length || ['no', 'pending'].includes(types[0])) return '';
  const root = placement.confirmed && placement.rootAlias ? '沿用本节位置参数与批准根别名' : '位置或根别名待核定';
  return '**工程制品**　`' + JSON.stringify({ artifactTypes: [...types].sort() }) + '`。' +
    root + '。项目负责人按本节配置来源引用核定制品绑定、来源、保留条件与独立取件依据。未核准不写入。';
}

function assetLines(active) {
  const placement = assetPlacement(active);
  const remote = placement.assetStorage === 'remote';
  const lines = [
    '### 工程资产中心（EAC）', '',
    '**存储位置**　' + (placement.confirmed ? '已选择 ' + (remote ? 'Remote（远程）' : 'Local（本地）') : '建议 Local（本地），待确认') + '。',
    '**EAC 位置参数**　`' + JSON.stringify(placement) + '`', '',
  ];
  const artifacts = artifactLine(active.artifactTypes, placement);
  if (artifacts) lines.push(artifacts, '');
  if (remote) {
    const server = active.remoteRegistry === 'yes' && active.remoteTypes.includes('server');
    lines.push(
      '待配置。局域网 Linux Runner 或指定资产服务器优先复用已有登记。' +
        (server ? '按资源别名引用[远程资源登记](#远程资源登记)中的配置来源、用途和负责人。' :
          '当前未选服务器登记，先核对项目的 RRG 正本和资源别名，不自动更改登记选择。'),
      '登记关闭、冲突或缺项时保持待配置。个人项目沿用 [SMG 授权依据](#授权依据)，团队沿用项目授权流程。' +
        '已登记不代表已授权或可用。框架仅用第二个独立本地根模拟，实际传交由项目自行配置。', '',
    );
  } else {
    const suggestion = active.workspace === 'bare'
      ? '若核实为裸仓库与关联工作树，默认推荐项目级 `<project-container>/_engineering-assets/`，与裸仓库和各工作树同级。'
      : active.workspace === 'clone'
        ? '若核实为普通单工作树，默认推荐仓库同级 `<repo-parent>/<project>-assets/`。'
        : '待核实工作区布局。';
    lines.push(
      '优先复用已有合格的项目专属树外根，不迁移旧批次。' + suggestion + '也可另选经批准的合格专属根。无需额外远程凭据。',
      '实际根待核实。布局或项目根未核实、路径冲突时仅预览，不从当前目录推断位置。实际路径留在本机受控配置。',
      '每次新写前核实根的读写权限和父目录是否允许未授权者删除或替换根。权限未知时暂停新写。' +
        '另核边界、绑定、操作与材料授权、来源和容量，容量未知或不足不写入。', '',
      '**Local 根级风险接受**　仅在适用时保留一条无值记录或引用唯一正本。' +
        '同一项目、同一实际根的已接受父级风险经核仍适用时，跨 Work ID 或批次直接复用，不再询问。' +
        '首次发现尚未接受的父级风险时，暂停新写，先建议安全的替代位置。仅平台允许且实际负责人明确接受后才可继续。' +
        '根、有效权限、责任或风险实质条件变化才重核相应决定。风险接受不授予写权限。', '',
    );
  }
  lines.push(
    '**配置来源引用**　待补。由项目负责人确认批准根别名、权限、容量预算和余量，未确认前不写入。位置选择本身不授权。',
    '切换位置或新增环境、资产时复核绑定、预算、恢复责任与权限。新根只用于新批次，旧引用沿原根和原路径读取。' +
      '初始化不建目录，不安排备份作业。', '',
  );
  return lines;
}

function buildLines(types, revision) {
  if (!types?.length || types.includes('pending')) return [];
  if (types.includes('no')) return ['- **构建与交付**　本期不构建。', ''];
  const standard = 'standards/execution/README.md#构建与制品交接';
  const link = /^[0-9a-f]{40}$/.test(revision)
    ? '[构建与制品交接](https://github.com/MJ-AgentLab/spe-framework/blob/' + revision + '/' + standard + ')'
    : '构建与制品交接（待固定 SPE 版本）';
  const lines = [
    '### 构建与交付', '',
    '个人单主线项目按同版 SPE 的' + link + '逐项补齐计划。离线查阅 `standards/execution/README.md`。初始化不执行构建。', '',
  ];
  if (types.includes('agent-plugin')) {
    lines.push('- **Skills-only Agent Plugin**　待填实际构建命令、目标平台、插件版本映射、入包清单与独立验证入口。');
  }
  if (types.includes('docker-image')) {
    lines.push('- **Docker Image**　待填 Dockerfile 或等效入口、实际构建命令、基础镜像、目标平台、版本标签、启动约定与验证入口。');
  }
  lines.push(
    '- **版本与输入**　引用产品版本正本（文件和字段）、输入配置、依赖与工具。正式构建前从已接受的完整提交核定版本值与制品标识，缺失或冲突时停止。',
    '- **验证与交接**　待填清单与摘要的独立核验方法、工作批次证据和制品交接去向。留存与发布分别确认。', '',
  );
  return lines;
}

function releaseLines({ githubRelease, versionSource, model }, revision) {
  if (githubRelease !== 'yes') return [];
  const source = versionSources[versionSource] ?? (versionSource === 'manual'
    ? '待手写登记实际路径、字段或动态取值方式' : '待确认一个文件或字段');
  const branch = ['github-flow', 'git-flow'].includes(model) ? '`main`'
    : model === 'existing' ? '沿用现行策略，待登记正式分支名' : '建议 `main`，待确认';
  const standard = 'standards/collaboration/README.md#5-github-release';
  const link = /^[0-9a-f]{40}$/.test(revision)
    ? '[发布规范](https://github.com/MJ-AgentLab/spe-framework/blob/' + revision + '/' + standard + ')'
    : '发布规范（待固定 SPE 版本）';
  return [
    '### GitHub Release', '',
    '采用同版 SPE 的' + link + '。离线查阅 `standards/collaboration/README.md` 第 5 节。', '',
    '- **目标仓库**　待填写 `owner/repo` 或引用本项目已有的仓库登记。',
    '- **唯一版本来源**　' + source + '。发布前核实该来源，不另存版本副本。',
    '- **版本与 Tag 格式**　建议使用 SemVer（`MAJOR.MINOR.PATCH`）和 `v<version>`。已有映射按原约定登记。',
    '- **正式发布线**　' + branch + '。只发布该线已验收的准确提交，记录完整 SHA。',
    '- **触发与责任**　项目负责人或其指定维护者核实发布授权后手动触发。合并不会自动发布。',
    '- **发布授权**　按[授权依据](#授权依据)核实目标仓库、版本、提交和获准动作。合并授权不含发布。', '',
  ];
}

function registryLines({ remoteRegistry, remoteTypes }) {
  if (remoteRegistry === 'no') return [];
  if (remoteRegistry === 'pending') return ['- **远程资源登记**　待决定是否采用。', ''];
  const types = remoteResourceTypes.filter(({ id }) => remoteTypes.includes(id));
  if (!types.length) return ['- **远程资源登记**　已选择采用，资源类型待决定。', ''];
  return [
    '### 远程资源登记', '',
    '每项资源一行。请替换示例别名，新增前在项目内查重，重名时先确认，勿覆盖。只列必要参数名称，敏感信息仅写无值引用。凭据说明指向已有授权依据或无值说明。', '',
    '| 资源别名 | 类型 | 环境 | 用途 | 负责方 | 必要参数清单（仅名称） | 配置正本引用 | 凭据说明引用 | 登记状态 |',
    '|---|---|---|---|---|---|---|---|---|',
    ...types.map(({ example, label, parameters }) =>
      `| 〈如 ${example}〉 | ${label} | 待填写 | 待填写 | 待填写 | ${parameters} | 待补 | [SMG 授权依据](#授权依据) | 待填写 |`),
    '',
    '登记状态选待填写、已登记或停用。变更或停用时更新原行。已登记仅表示文档已填写，不代表已配置、可连接或已获授权。实际配置由用户自行完成。', '',
  ];
}

export function generateProject(choices, revision, answers = choices) {
  // Render these choices only in their dedicated sections, from explicit answers.
  const grouped = ['assetStorage', 'buildTypes', 'artifactTypes', 'remoteRegistry', 'remoteTypes', 'githubRelease', 'versionSource'];
  const items = describeChoices(choices, answers).filter(({ id }) => !grouped.includes(id));
  const linesFor = (phase) => items.filter((item) => item.phase === phase)
    .map(({ label, status, labels }) => '- **' + label + '**　' + status + '。' + labels.join('、'));
  const evidence = /^[0-9a-f]{40}$/.test(revision)
    ? '[SPE 提交 ' + revision + '](https://github.com/MJ-AgentLab/spe-framework/tree/' + revision + ')'
    : 'SPE 版本待载入';
  const active = resolveChoices(answers);
  const verification = platformVerification(active);
  const preview = platformVerification(choices);
  const platformStatus = [];
  if (active.hosting === 'local') platformStatus.push('GitHub 协作及托管 Runner 在当前方案中不适用。', '');
  if (verification) platformStatus.push('**待平台核实**　' + verification, '');
  if (preview && preview !== verification) {
    platformStatus.push('**建议（待确认）**　若采用此建议，下列事项待平台核实。' + preview, '');
  }
  return [
    '# 〈待补项目名称〉 · 项目定义',
    '',
    '**状态：草稿** · 生成依据：' + evidence,
    '',
    'M 表示首次定义所需，P 表示可渐进补充，C 表示按实际适用性填写。下列工程选择来自点选，可作为继续讨论的起点。',
    '',
    '## 基本信息（M）',
    '',
    '- **项目名称、简介与负责人**　待补写。项目叫什么，做什么，谁负责项目级决定？',
    '',
    '## 项目目的与范围（M）',
    '',
    '- **建设目标与用户**　待补写。为谁解决什么问题？主要使用场景是什么？',
    '- **责任域（治理者视角）**　待补写。项目长期治理什么、承担哪些责任？哪些明确不做或由其他方负责？',
    '- **能力域（消费者视角）**　待补写。谁在什么场景和条件下能依赖什么结果？写明限制、已验证范围和依据。计划能力注明依赖和待验证条件。',
    '',
    '## 本阶段纳入的需求（M）',
    '',
    '- **当前阶段与阶段目标**　待补写。现在处于哪个阶段？',
    '- **必交结果与需求依据**　待补写。当前建设有哪些工作？区分规划与执行，写明预期结果、关联领域及需求依据。有工作编号时在此注明。',
    '',
    '## 工程条件与责任（M）',
    '',
    '- **技术与环境约束、可依赖资源**　待补写。哪些已核实并会影响实施？写明可用条件与限制。',
    '- **治理约束、重大风险与安全边界**　待补写。记录依据、责任方和必须遵守的界限。',
    '',
    '## 验收依据与当前基线（M）',
    '',
    '- **交付成果与成功条件**　待补写。交给谁？在什么场景观察到什么才算完成？谁作出接受决定？',
    '- **影响启动的未决事项**　待补写。记录事项、受影响的工作、核实责任与最迟环节，以及恢复条件。',
    '',
    ...governanceLines(answers, active, revision),
    ...accessLines(answers),
    '## 渐进补充（P）',
    '',
    ...linesFor('P'),
    '',
    ...assetLines(active),
    '## 条件适用（C）',
    '',
    ...linesFor('C'),
    '',
    ...platformStatus,
    ...registryLines(active),
    ...buildLines(active.buildTypes, revision),
    ...releaseLines(active, revision),
    '### 授权依据',
    '',
    '状态为待核对。已有责任分工为计划。执行需授权的操作前，记录授权方、对象、环境、范围与依据。',
    '',
    '**身份、凭证与授权（个人项目）**　仅在此记录或用相对链接指向唯一说明。核实无额外依赖时写“无需额外凭证”。',
    '',
    '按资源安全别名记录用途、层级、主体及负责角色、执行通道、保管方式或来源引用、环境与动作、必要授权范围、状态、依据与日期、缺口及下一步。只写无值信息。建议另列，登录不证明操作权限。',
    '',
    '状态选就绪、待核验、待配置、权限不足或不适用。缺证记待核验，模拟与真实结果分列。选项变更后复核受影响记录，停用项改为不适用。',
    '',
    '### 已验证事实',
    '',
    '目标项目事实待补证。核实实际配置、适用规则、资源和检查结果后，记录来源、版本与验证日期。',
    '',
    '## 在新 AI 会话中接续',
    '',
    continuation.split('\n').map((line) => '> ' + line).join('\n>\n'),
    '',
  ].join('\n');
}
