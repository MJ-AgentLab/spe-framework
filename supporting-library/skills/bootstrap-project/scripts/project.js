
import { describeChoices, platformVerification } from './choices.js';

export const continuation = [
  '请根据这份 PROJECT.md 接续项目定义。先简要复述已选工程配置与关键未决事项。',
  '保留已有选择。项目名称、目标、用户、范围、阶段交付和成功条件尚待补写时，先问一个最影响定义的问题，再根据我的回答逐步补写。',
  '如果新信息与已有选择冲突，指出具体冲突和影响，等我决定取舍。',
  '沿用 M/P/C 及事项状态。只有取得依据后，才记录项目事实、平台生效状态、操作授权或接受决定。',
].join('\n');

export function generateProject(choices, revision) {
  const items = describeChoices(choices);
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
