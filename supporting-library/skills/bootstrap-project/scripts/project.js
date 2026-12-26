
import { describeChoices, platformVerification, selectedModel } from './choices.js';

export const continuation = [
  '请根据这份 PROJECT.md 接续项目定义。先简要复述已选工程配置与关键未决事项。',
  '保留已有选择。项目名称、目标、用户、范围、阶段交付和成功条件尚待补写时，先问一个最影响定义的问题，再根据我的回答逐步补写。',
  '如果新信息与已有选择冲突，指出具体冲突和影响，等我决定取舍。',
  '沿用 M/P/C 及事项状态。只有取得依据后，才记录项目事实、平台生效状态、操作授权或接受决定。',
].join('\n');

export const roles = '默认采用 AI-native 协作。人负责决策、授权和最终接受，AI 负责规划与实施，由未参与实施的 AI 上下文独立验证。可用其他 Agent 或人工完成具体步骤。工具和分工不授予操作权限。';

// Only explicit answers can become an adoption policy. Presets are suggestions.
function governanceLines(answers) {
  const { hosting, governance, pullRequests, issues } = answers;
  const model = selectedModel(answers);
  const lines = ['**默认协作**　' + roles, '',
    '**Workflow**　默认执行实施、审查、独立验证、接受和交接。' +
      (issues === 'yes' ? '从 Issue 接续。' : hosting === 'local' || issues === 'no' ? '保留本地任务编号与记录。' : '任务载体待确认。') +
      (pullRequests === 'yes' ? '逐目标记录 PR 审查、检查和合并结果。' :
        hosting === 'local' || pullRequests === 'no' ? '按本地审查、集成和结果回读留证。' : '平台协作待确认。'), ''];
  if (model === 'github-flow') {
    lines.push('GitHub Flow 采用 main 单主线，常规任务往返 main，紧急修复用 fix。');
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
  const confirmed = Object.fromEntries(keys.map(key => [key, key === 'model' ? model : answers[key]]));
  lines.push('', '**治理参数**　`' + JSON.stringify(confirmed) + '`', '');
  return lines;
}

export function generateProject(choices, revision, answers = choices) {
  const items = describeChoices(choices, answers);
  const linesFor = (phase) => items.filter((item) => item.phase === phase)
    .map(({ label, status, labels }) => '- **' + label + '**　' + status + '。' + labels.join('、'));
  const evidence = /^[0-9a-f]{40}$/.test(revision)
    ? '[SPE 提交 ' + revision + '](https://github.com/MJ-AgentLab/spe-framework/tree/' + revision + ')'
    : 'SPE 版本待载入';
  const verification = platformVerification(choices);
  const platformStatus = choices.hosting === 'local'
    ? ['GitHub 协作及托管 Runner 在当前方案中不适用。', '']
    : verification ? ['**待平台核实**　' + verification, ''] : [];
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
    '- **对外能力与边界**　待补写。项目提供哪些能力，责任到哪里为止？',
    '',
    '## 本阶段纳入的需求（M）',
    '',
    '- **当前阶段与阶段目标**　待补写。现在处于哪个阶段？',
    '- **必交结果与需求依据**　待补写。该阶段必须做到什么？已确认的需求记录在哪里？',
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
    ...governanceLines(answers),
    '## 渐进补充（P）',
    '',
    ...linesFor('P'),
    '',
    '## 条件适用（C）',
    '',
    ...linesFor('C'),
    '',
    ...platformStatus,
    '### 授权依据',
    '',
    '状态为待核对。已有责任分工为计划。执行需授权的操作前，记录授权方、对象、环境、范围与依据。',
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
