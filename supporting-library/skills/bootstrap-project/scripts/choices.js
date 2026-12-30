
export const steps = [
  { title: 'Git 与工作区', description: '决定代码在哪里管理，日常改动怎么进入长期分支。' },
  { title: 'GitHub 协作', description: '先决定是否托管，再选择需要开启的协作能力。' },
  { title: '工程文档与工作流', description: '决定需求、计划和行为规格保存在哪里，以及任务如何推进。' },
  { title: 'Codex 与权限', description: '选择 Agent 的项目入口，并指定各环节的计划责任方。' },
  { title: '资源与环境', description: '记录环境和资源意向。版本、地址和可用性可在实际使用前核实。' },
  { title: '预览与下载', description: '核对工程选择，下载 Markdown 草稿，再到新的 AI 会话补全项目定义。' },
];

export const presets = [
  {
    id: 'local', label: '仅本地 Git',
    description: '普通克隆，单主线。工程决定记录在本地。',
    choices: { workspace: 'clone', model: 'github-flow', taskBranches: 'short', hosting: 'local',
      intent: 'docs', plan: 'docs', spec: 'tests', codex: 'no',
      reviewRole: 'human', dev: ['local'], runtime: ['local'], container: 'no', external: 'no' },
  },
  {
    id: 'minimal', label: 'Git＋GitHub 最小托管',
    description: '用 GitHub 保存代码，按需开启 Issue、PR 和 CI。',
    choices: { workspace: 'clone', model: 'github-flow', taskBranches: 'short', hosting: 'github',
      issues: 'no', pullRequests: 'no', ci: 'no', intent: 'docs', plan: 'docs', spec: 'tests',
      codex: 'no', pushRole: 'human', reviewRole: 'human',
      dev: ['local'], runtime: ['local'], container: 'no', external: 'no' },
  },
  {
    id: 'agent', label: '个人 AI-native 工程项目',
    description: '用关联工作树、GitHub 和 Codex，保留验收与授权边界。',
    choices: { workspace: 'bare', model: 'github-flow', taskBranches: 'short', hosting: 'github',
      issues: 'yes', pullRequests: 'yes', ci: 'yes', requiredChecks: 'yes', mergeMethod: 'merge',
      intent: 'docs', plan: 'docs', spec: 'tests', codex: 'yes',
      agentTools: ['agents', 'skills'], pushRole: 'checkedAgent', prRole: 'checkedAgent',
      reviewRole: 'human', mergeRole: 'checkedAgent', dev: ['local'], runtime: ['local'],
      container: 'no', runner: 'hosted', external: 'pending' },
  },
];

const pending = ['pending', '待决定', '在需要这项决定的步骤前确认。'];
const ai = ['ai', '交给 AI 补充', '把选择和适用条件带到下一次 AI 对话。'];
const toggle = [
  ['yes', '计划采用', '将该能力纳入项目计划，之后核实实际配置。'],
  ['no', '不采用', '当前方案无需依赖该能力。'],
  pending,
  ai,
];
const roles = [
  ['human', 'Owner 或指定维护者', '由人负责决定或执行。'],
  ['checkedAgent', 'Codex 经明确委托后执行', '使用前另行核对操作对象、范围、环境和授权依据。'],
  pending,
  ai,
];
const trackedHosting = { hosting: 'github' };
const withPr = { hosting: 'github', pullRequests: 'yes' };
const withCi = { hosting: 'github', ci: 'yes' };

export const versionSources = {
  version: 'VERSION',
  package: 'package.json 的 version 字段',
  pyproject: 'pyproject.toml 的 project.version 字段',
};

export const remoteResourceTypes = [
  { id: 'server', label: 'Linux 服务器', example: 'SERVER-A', parameters: '地址或位置引用、端口或服务标识、连接方式说明' },
  { id: 'database', label: '数据库', example: 'DB-B', parameters: '地址或位置引用、端口或服务标识、数据库名称、连接方式说明' },
];

function field(id, step, label, phase, options, { multiple = false, when = {} } = {}) {
  return { id, step, label, phase, options, multiple, when };
}

// Retained only for callers carrying forward explicit answers from older versions.
export const legacyFields = [
  field('branches', 0, '原长期分支', 'P', [
    ['main', '单一主线', '沿用原单线约定。'],
    ['stable', '主线＋长期维护分支', '沿用独立维护线，不自动升级为 Git Flow。'],
    pending, ai,
  ]),
  field('workflow', 2, '原 Workflow 记录方式', 'P', [
    ['local', '以本地任务记录接续', '保留原记录。'],
    ['tracked', '按任务跟踪项接续', '保留原跟踪项。'],
    pending, ai,
  ]),
];

export const fields = [
  field('workspace', 0, 'Git 工作区', 'P', [
    ['clone', '普通克隆', '在常规检出目录里管理和切换分支。'],
    ['bare', '裸仓库＋关联工作树', '让不同任务使用独立目录，共享 Git 对象和引用。'],
    pending, ai,
  ]),
  field('model', 0, '分支模型', 'P', [
    ['github-flow', 'GitHub Flow', '单主线，常规任务从 main 开始并回到 main。'],
    ['git-flow', 'Git Flow', '常规任务往返 develop，独立发布、热修及回灌逐目标复核。'],
    ['existing', '沿用既有策略', '按原项目的固定版本接续，暂不迁移。'],
    pending, ai,
  ]),
  field('taskBranches', 0, '任务分支', 'P', [
    ['direct', '小改动直接在主线完成', '在本地串行推进，按项目约定提交。'],
    ['short', '短期任务分支', '按任务隔离工作，在验收后集成。'],
    pending, ai,
  ]),
  field('hosting', 1, '代码托管', 'P', [
    ['local', '仅本地 Git', '只记录本地版本控制选择。'],
    ['github', 'GitHub', '将代码托管在 GitHub，按需增加协作能力。'],
    pending, ai,
  ]),
  field('issues', 1, 'GitHub Issue', 'C', toggle, { when: trackedHosting }),
  field('pullRequests', 1, 'Pull Request（PR）', 'C', toggle, { when: trackedHosting }),
  field('ci', 1, 'CI 自动检查', 'C', toggle, { when: trackedHosting }),
  field('requiredChecks', 1, '合并前的必需检查', 'C', [
    ['yes', '计划将 CI 设为合并条件', '需确认检查名、来源及规则是否生效。'],
    ['no', 'CI 提供反馈', '当前方案由审查者查看检查结果。'],
    pending, ai,
  ], { when: { ...withPr, ci: 'yes' } }),
  field('mergeMethod', 1, '合并策略', 'C', [
    ['merge', 'Merge commit', '保留分支提交与合并节点。'],
    ['squash', 'Squash merge', '将 PR 改动合为目标分支上的一条提交。'],
    ['rebase', 'Rebase merge', '将任务提交顺序接在目标分支之后。'],
    pending, ai,
  ], { when: withPr }),
  field('githubRelease', 1, 'GitHub Release', 'C', [
    ['no', '不采用', '省略发布规则。'],
    ['yes', '采用', '登记唯一版本来源与正式发布规则，发布时另核授权。'],
    pending,
  ], { when: trackedHosting }),
  field('versionSource', 1, '唯一版本来源', 'C', [
    ...Object.entries(versionSources).map(([id, label]) => [id, label, '复用项目根目录下的已有文件，核实版本值。']),
    ['manual', '手写登记', '在原 PROJECT 中写明实际文件路径和适用字段，保留已有版本来源。'],
    pending,
  ], { when: { ...trackedHosting, githubRelease: 'yes' } }),
  field('intent', 2, '需求原意', 'P', [
    ['docs', '仓库主题 INTENT.md', '将原意、边界和成功条件留在可版本化的文档中。'],
    ['issue', 'GitHub Issue 正文', '在同一跟踪项中保存原意与成功条件。'],
    ['external', '项目指定的外部正本', '在项目定义或任务中补上版本与访问入口。'],
    pending, ai,
  ]),
  field('plan', 2, '实施计划', 'P', [
    ['docs', '仓库主题 PLAN.md', '将实施范围、顺序和依赖与需求关联。'],
    ['task', '任务记录', '在适合本项目的跟踪记录里管理短计划。'],
    pending, ai,
  ]),
  field('spec', 2, '行为规格', 'P', [
    ['tests', '可执行测试与任务验收条件', '从可观察的行为判断结果，并把检查连回任务。'],
    ['specDoc', '单独维护行为规格文档', '为需要长期引用的行为保存独立正本。'],
    pending, ai,
  ]),
  field('codex', 3, 'Codex', 'P', [
    ['yes', '计划使用 Codex', '用于适合委托的实施或验证任务。'],
    ['no', '当前不采用 Codex', '继续由人或项目另选的工具承接。'],
    pending, ai,
  ]),
  field('agentTools', 3, 'Codex 的项目入口', 'C', [
    ['agents', 'AGENTS.md', '提供项目级工作规则。'],
    ['skills', '项目 Skill', '保存可复用的项目工作方法。'],
    ['mcp', 'MCP', '接入项目需要且另行授权的工具或数据。'],
    ['no', '暂不配置项目入口', '按任务提供必要说明。'],
    pending, ai,
  ], { when: { codex: 'yes' }, multiple: true }),
  field('pushRole', 3, '推送责任', 'C', roles, { when: trackedHosting }),
  field('prRole', 3, '创建 PR 责任', 'C', roles, { when: withPr }),
  field('reviewRole', 3, '验收责任', 'P', [
    ['human', 'Owner 或指定验收方', '审阅实际成果、接受范围和限制。'],
    ['assisted', 'Codex 核验，由验收方接受', '由 Codex 收集结果，由有职责的人决定接受。'],
    pending, ai,
  ]),
  field('mergeRole', 3, '合并责任', 'C', roles, { when: withPr }),
  field('dev', 4, '开发环境', 'P', [
    ['local', '本机环境', '确认所需操作系统、工具链和版本。'],
    ['remote', '远程或云开发环境', '确认实例、网络和配额，实际访问受保护环境时核对权限。'],
    pending, ai,
  ], { multiple: true }),
  field('runtime', 4, '目标运行环境', 'P', [
    ['local', '使用者本机', '明确支持的操作系统与运行时。'],
    ['server', '服务器或云环境', '明确部署位置、运行条件和管理方。'],
    ['browser', '浏览器', '明确支持的浏览器、设备和部署条件。'],
    ['library', '由调用方提供环境', '确认集成方式及受支持的运行时和平台。'],
    pending, ai,
  ], { multiple: true }),
  field('container', 4, '容器', 'C', toggle),
  field('runner', 4, 'CI Runner', 'C', [
    ['hosted', '平台托管 Runner', '确认所需镜像、权限和额度。'],
    ['self', '自托管 Runner', '确认资源可用、安全隔离和维护责任。'],
    pending, ai,
  ], { when: withCi }),
  field('external', 4, '外部服务', 'C', toggle),
  field('assetStorage', 4, '工程资产中心（EAC）存储位置', 'P', [
    ['local', 'Local（本地）', '建议复用项目专属的树外根，先确认位置、预算和余量。'],
    ['remote', 'Remote（远程）', '沿用已有资源登记和授权依据，另核容量。框架只用独立本地根模拟。'],
  ]),
  field('buildTypes', 4, '个人单主线项目需要构建什么？', 'C', [
    ['no', '不构建', '本期无需生成制品。'],
    ['agent-plugin', 'Skills-only Agent Plugin', '登记插件构建入口、包边界和验证方式。'],
    ['docker-image', 'Docker Image', '登记镜像构建入口、目标平台和启动约定。'],
    pending,
  ], { multiple: true }),
  field('artifactTypes', 4, '个人单主线是否留存工程制品？', 'C', [
    ['no', '不留存', '保持现有 EAC 选择。'],
    ['agent-plugin', 'Skills-only Agent Plugin', '保留插件目录及适用的包外回执。'],
    ['docker-image', 'Docker Image', '保留镜像 TAR、镜像 ID 与实际平台依据。'],
    pending,
  ], { multiple: true }),
  field('remoteRegistry', 4, '远程资源登记', 'C', [
    ['no', '不采用', '省略登记章节。'],
    ['yes', '采用', '选择资源类型，在 PROJECT 中按需登记。实际配置由用户自行完成。'],
    ['pending', '待决定', '仅保留是否登记的未决事项。'],
  ]),
  field('remoteTypes', 4, '登记的资源类型', 'C', [
    ...remoteResourceTypes.map(({ id, label, parameters }) => [id, label, '按需列出参数名称，如' + parameters + '。']),
    pending,
  ], { multiple: true, when: { remoteRegistry: 'yes' } }),
];

const singleMainFields = ['buildTypes', 'artifactTypes'];

export function isApplicable(field, choices) {
  if (singleMainFields.includes(field.id) && (choices.model === 'git-flow' || choices.branches === 'stable')) return false;
  return Object.entries(field.when).every(([key, value]) => choices[key] === value);
}

export function optionsFor(field, choices) {
  if (field.id === 'taskBranches' && ['github-flow', 'git-flow'].includes(choices.model)) {
    return field.options.filter(([value]) => value !== 'direct');
  }
  if (field.id === 'intent' && choices.issues !== 'yes') {
    return field.options.filter(([value]) => value !== 'issue');
  }
  if (choices.codex !== 'yes' && ['pushRole', 'prRole', 'reviewRole', 'mergeRole'].includes(field.id)) {
    return field.options.filter(([value]) => !['checkedAgent', 'assisted'].includes(value));
  }
  return field.options;
}

export const exclusiveChoices = ['pending', 'ai', 'no'];

// Confirmation covers the location choice only. Neither this nor the alias grants access.
export function assetPlacement(answers) {
  const confirmed = answers.confirmed !== false && Object.hasOwn(answers, 'assetStorage') &&
    ['local', 'remote'].includes(answers.assetStorage);
  const rootAlias = confirmed && Object.hasOwn(answers, 'rootAlias') ? answers.rootAlias : null;
  if (rootAlias !== null && (typeof rootAlias !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(rootAlias))) {
    throw Error('rootAlias 只接受安全别名，限 1–64 位英文字母、数字、下划线或连字符，首位须为字母或数字');
  }
  return { assetStorage: confirmed ? answers.assetStorage : 'local', rootAlias, confirmed };
}

// A reopened model decision takes precedence over any retained historical answer.
export function selectedModel({ model, branches }) {
  if (model !== undefined) return model;
  if (['main', 'stable'].includes(branches)) return 'existing';
  if (['pending', 'ai'].includes(branches)) return branches;
}

export function resolveChoices(previous) {
  const choices = {};
  if (['basic', 'full', 'pending', 'ai'].includes(previous.governance)) choices.governance = previous.governance;
  previous = { ...previous, model: selectedModel(previous) };
  for (const field of fields) {
    if (!isApplicable(field, choices) || (singleMainFields.includes(field.id) && previous.branches === 'stable' &&
        !['github-flow', 'git-flow'].includes(previous.model))) continue;
    // A legacy Web export can be passed back as explicit answers. Keep suggestions out of it.
    if (field.id === 'assetStorage') {
      const placement = assetPlacement(previous);
      if (placement.confirmed) choices.assetStorage = placement.assetStorage;
      if (placement.rootAlias) choices.rootAlias = placement.rootAlias;
      continue;
    }
    const available = optionsFor(field, choices).map(([value]) => value);
    if (field.multiple) {
      const values = Array.isArray(previous[field.id]) ? previous[field.id].filter((value) => available.includes(value)) : [];
      const exclusive = values.find((value) => exclusiveChoices.includes(value));
      choices[field.id] = exclusive ? [exclusive] : values.length ? values : ['pending'];
    } else {
      choices[field.id] = available.includes(previous[field.id]) ? previous[field.id] : 'pending';
    }
  }
  for (const field of legacyFields) {
    if (field.id === 'branches' && ['github-flow', 'git-flow'].includes(choices.model)) continue;
    if (field.options.some(([value]) => previous[field.id] === value)) choices[field.id] = previous[field.id];
  }
  return choices;
}

export function changeChoice(choices, field, value) {
  if (field.id === 'assetStorage' && value !== choices.assetStorage) {
    const next = { ...choices, assetStorage: value };
    delete next.rootAlias;
    return resolveChoices(next);
  }
  if (!field.multiple) return resolveChoices({ ...choices, [field.id]: value });
  const previous = choices[field.id] ?? [];
  let selected = [value];
  if (previous.includes(value)) {
    selected = previous.filter((item) => item !== value);
  } else if (!exclusiveChoices.includes(value)) {
    selected = [...previous.filter((item) => !exclusiveChoices.includes(item)), value];
  }
  return resolveChoices({ ...choices, [field.id]: selected });
}

export function describeChoices(choices, answers = choices) {
  const retained = legacyFields.filter(f => Object.hasOwn(choices, f.id));
  const placement = assetPlacement(answers);
  return [...fields, ...retained].filter((field) => isApplicable(field, choices)).map((field) => {
    const storage = field.id === 'assetStorage';
    const answered = storage ? placement.confirmed : Object.hasOwn(answers, field.id);
    let value = storage ? placement.assetStorage : choices[field.id];
    // A filtered preset and a cleared explicit delegation can both resolve to pending.
    // Only an unanswered field gets a suggestion. Basic governance has no merge preset.
    if (field.id === 'mergeRole' && !answered) {
      const personal = value === 'checkedAgent' && selectedModel(answers) === 'github-flow' &&
        choices.requiredChecks === 'yes';
      if (choices.governance === 'basic') value = 'pending';
      else if (!personal) value = 'human';
    }
    // A saved wizard state may predate a multi-select field.
    if (field.multiple && value === undefined) value = ['pending'];
    const selected = field.multiple ? value : [value];
    const status = { no: '当前方案不采用', pending: '待决定', ai: '交给 AI 补充' };
    return {
      ...field,
      selected: value,
      status: !answered && !['pending', 'ai'].includes(selected[0])
        ? '建议（待确认）' : status[selected[0]] ?? (isApplicable(field, answers) ? '已选择 · 计划' : '父项待确认'),
      labels: optionsFor(field, choices).filter(([id]) => selected.includes(id)).map(([, label]) => label),
    };
  });
}

export function platformVerification(choices) {
  if (choices.ci !== 'yes') return '';
  if (choices.requiredChecks === 'yes') return '核实必需检查名称、检查来源及目标分支规则的生效状态。';
  return '核实 CI 工作流和运行结果，选定 Runner 后核对可用性。';
}

// Resolve explicit answers alone so a suggested parent cannot activate a child.
// These are conditions for a future check, never a list of required credentials.
export function accessHints(answers) {
  const a = resolveChoices(answers);
  const hints = {};
  if (a.hosting === 'github') {
    hints.github = '访问 GitHub 时，按所用通道核对具名仓库的读取或推送权限，分别验证。';
    if (a.governance === 'full' && a.model !== 'existing') {
      hints.rulesets = '逐目标核对 Rulesets 读取权限，确需变更才另核管理权限和操作授权。';
    }
    if (a.issues === 'yes') hints.issues = '使用 Issue 时核对目标仓库的具体读写动作。';
    if (a.pullRequests === 'yes') hints.pullRequests = '使用 PR 时分别核对创建、审查或合并权限。';
    if (a.githubRelease === 'yes') hints.githubRelease = '按实际通道分别核对目标仓库的 Tag 写入和版本发布权限。';
    if (a.ci === 'yes') {
      hints.ci = '运行 CI 时优先使用原生 GITHUB_TOKEN，按 job 授予最小权限，无需新建 PAT。';
      if (a.runner === 'self') hints.runner = '实际接入自托管 Runner 时，分开核对注册权限与运行身份。';
    }
  }
  if (a.codex === 'yes') {
    hints.codex = '使用 Codex 时核对登录和实际工具权限，项目规则和 Skill 不保存凭证。';
    if (a.agentTools.includes('mcp')) hints.mcp = '经 MCP 访问受保护资源时，单独核对该连接对目标动作的权限。';
  }
  if (a.intent === 'external') hints.intent = '本期需读取外部 INTENT 时，仅核对具名正本的读取权限。';
  if (a.dev.includes('remote')) hints.remote = '本期连接受保护的远程开发环境时，核对该环境的访问范围。';
  if (a.runtime.includes('server')) hints.server = '实际使用受保护的服务器时，按目标和动作核对运行权限。';
  if (a.container === 'yes') hints.container = '本地容器本身无需额外认证，仅在访问受保护的镜像库等资源时核对权限。';
  if (a.external === 'yes') hints.external = '本期调用受保护的外部服务时，只核对所需环境、资源和操作。';
  return hints;
}

// Compare one current operation with one scoped observation. Never echo either input.
export function assessAccess(answers, operation, observation) {
  const hints = accessHints(answers);
  const { capability, needed, protected: restricted, channel, action } = operation;
  if (typeof capability !== 'string' || !Object.hasOwn(hints, capability) || needed !== true || restricted === false ||
      (capability === 'intent' && action !== 'read') ||
      (channel === 'mcp' && !hints.mcp) || (channel === 'codex' && !hints.codex)) {
    return { status: '不适用' };
  }
  const unknown = { status: '待核验' };
  const keys = ['capability', 'resource', 'purpose', 'role', 'environment', 'channel', 'action', 'scope'];
  const present = value => typeof value === 'string' && value.trim() !== '' && value.trim() === value;
  if (restricted !== true || !observation ||
      !keys.every(key => present(operation[key]) && operation[key] === observation[key]) ||
      channel !== channel.toLowerCase() || (capability === 'mcp' && channel !== 'mcp') ||
      !present(observation.basis) || !present(observation.date)) return unknown;
  const observedDay = new Date(observation.date); // YYYY-MM-DD starts at midnight UTC.
  if (observedDay.toJSON()?.slice(0, 10) !== observation.date) return unknown;
  const outcomes = { verified: '就绪', missing: '待配置', insufficient: '权限不足' };
  if (typeof observation.result !== 'string' || !Object.hasOwn(outcomes, observation.result)) return unknown;
  const status = outcomes[observation.result];
  if (observation.kind === 'simulation') return { ...unknown, simulation: status };
  return observation.kind === 'real' && observedDay.getTime() <= Date.now() ? { status } : unknown;
}
