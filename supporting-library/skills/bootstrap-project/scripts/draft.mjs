import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const installedPlugin = false;

function revision() {
  const cwd = fileURLToPath(new URL('../../../../', import.meta.url));
  const git = (...args) => execFileSync('git', ['--no-optional-locks', ...args], {
    cwd, encoding: 'utf8', stdio: 'pipe',
    env: {
      PATH: process.env.PATH, GIT_NO_LAZY_FETCH: '1', GIT_NO_REPLACE_OBJECTS: '1',
      GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT: '0',
    },
  });
  const [root, commit] = git('rev-parse', '--show-toplevel', 'HEAD').trimEnd().split(/\r?\n/);
  if (realpathSync.native(root) !== realpathSync.native(cwd) || !/^[0-9a-f]{40}$/.test(commit)) {
    throw Error('无法定位 SPE 工作树与提交');
  }
  // A diff alone misses new, untracked sources. Compare the actual inputs to committed blobs.
  const normalize = text => text.replaceAll('\r\n', '\n');
  for (const file of ['draft.mjs', 'choices.js', 'project.js']) {
    const source = 'supporting-library/skills/bootstrap-project/scripts/' + file;
    let saved;
    try {
      saved = git('cat-file', 'blob', commit + ':' + source);
    } catch {
      throw Error('无法从 SPE 提交读取生成来源：' + source);
    }
    if (normalize(readFileSync(new URL(file, import.meta.url), 'utf8')) !== normalize(saved)) {
      throw Error('生成来源与 SPE 提交不一致：' + source);
    }
  }
  return commit;
}

// The build selects the mode. Never load the generator before checking its source.
let commit, pluginVersion, target;
try {
  if (installedPlugin) {
    const packageRoot = realpathSync.native(fileURLToPath(new URL('../../../../../', import.meta.url)));
    const { verifyPlugin } = await import('../../../automation/verify-spe-plugin.mjs');
    ({ sourceCommit: commit, pluginVersion } = verifyPlugin(packageRoot, process.env.SPE_PLUGIN_MANIFEST_SHA256));
    target = await import('./check-target.mjs');
    target.separate(realpathSync.native(process.cwd()));
  } else {
    commit = revision();
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const {
  accessHints, assetPlacement, describeChoices, exclusiveChoices, fields, isApplicable, legacyFields, optionsFor, presets,
  resolveChoices, selectedModel,
} = await import('./choices.js');
const { artifactLine, generateProject, roles } = await import('./project.js');

const axes = [
  {
    id: 'hosting', label: '代码放在哪里？',
    options: fields.find(f => f.id === 'hosting').options.filter(([id]) => ['local', 'github'].includes(id))
      .map(([id, label, effect]) => [id, id === 'github' ? 'Git + GitHub 托管' : label, effect]),
    recommendation: '无需远端共享时建议仅本地 Git，减少平台依赖。需要远端协作时建议 Git + GitHub 托管。',
  },
  {
    id: 'workspace', label: '工作区采用哪种布局？',
    options: fields.find(f => f.id === 'workspace').options.filter(([id]) => ['clone', 'bare'].includes(id)),
    recommendation: '单目录串行开发建议普通克隆。需要并行检出不同分支时建议裸仓库＋关联工作树。',
  },
  {
    id: 'governance', label: '本阶段需要哪种工程治理？',
    options: [
      ['basic', '基础配置', '保留任务、测试、独立验证和接受记录。'],
      ['full', '完善配置', '加强任务隔离、失败与修复记录及独审证据。'],
    ],
    recommendation: '轻量单任务建议基础配置，减少维护。需要持续验证、隔离或追溯时建议完善配置。',
  },
];

// Use Web presets only as sources of suggested field values. Never infer a tool from an axis.
function recommend({ hosting, workspace, governance, branches, taskBranches }) {
  const full = governance === 'full';
  const local = hosting === 'local';
  const source = full ? 'agent' : (local ? 'local' : 'minimal');
  const preset = presets.find(p => p.id === source);
  const model = selectedModel({ branches }) ?? (taskBranches === 'direct' ? 'pending' : preset.choices.model);
  // Full governance is also used by teams. Keep its prior suggestion until an explicit choice.
  return { ...preset.choices, hosting, workspace, model, mergeMethod: 'merge', codex: 'pending',
    mergeRole: full ? 'human' : preset.choices.mergeRole };
}

function select(edits) {
  const answers = {};
  const missing = () => axes.find(({ id }) => !answers[id] || ['pending', 'ai'].includes(answers[id]));
  const cleared = new Set();
  let choices;
  for (const edit of edits) {
    const [id, answer, ...extra] = edit.split('=');
    if (!answer || extra.length) throw Error('请按 FIELD=VALUE 传入选择');
    if (id === 'rootAlias') {
      if (missing() || !answers.assetStorage) throw Error('请先明确选择 assetStorage 再引用批准根别名');
      answers.rootAlias = assetPlacement({ ...answers, rootAlias: answer }).rootAlias;
      cleared.delete(id);
      continue;
    }
    const values = answer.split(',');
    const axis = axes.find(item => item.id === id);
    const field = axis ?? [...fields, ...legacyFields].find(item => item.id === id);
    if (!axis && (missing() || !field || !isApplicable(field, choices))) {
      throw Error('请先确认托管、布局与治理，再核对未知或不适用的字段');
    }
    if (id === 'branches' && ['github-flow', 'git-flow'].includes(answers.model)) {
      throw Error('请先核对已选模型与旧分支约定的差异');
    }
    const options = axis ? axis.options : optionsFor(field, { ...choices, model: answers.model });
    const deferred = axis && ['pending', 'ai'].includes(answer);
    if (!deferred && values.some(value => !options.some(([key]) => key === value))) throw Error('请核对当前可选值 ' + id);
    if (values.length > 1 && (!field.multiple || values.some(value => exclusiveChoices.includes(value))
      || new Set(values).size !== values.length)) throw Error('不可组合 ' + id);
    if (id === 'assetStorage' && answer !== answers.assetStorage && answers.rootAlias) {
      delete answers.rootAlias;
      cleared.add('rootAlias');
    }
    answers[id] = field.multiple ? values : answer;
    cleared.delete(id);
    // A reopened decision still invalidates children, but cannot select a new preset.
    if (missing() && !choices) continue;
    choices = resolveChoices({ ...(missing() ? choices : recommend(answers)), ...answers });
    for (const key of Object.keys(answers)) {
      if (key === 'governance' || String(answers[key]) === String(choices[key])) continue;
      cleared.add(key);
      if (key in choices) answers[key] = choices[key]; // e.g. Issue text becomes pending
      else delete answers[key];
    }
  }
  const next = missing();
  if (next) choices = undefined;
  const details = choices ? describeChoices(choices, answers).filter(f => !axes.some(axis => axis.id === f.id)
    && !legacyFields.some(old => old.id === f.id)).map(field => ({
    id: field.id, label: field.label, phase: field.phase, multiple: field.multiple,
    selected: field.selected, labels: field.labels, options: optionsFor(field, { ...choices, model: answers.model }),
    status: field.status,
  })) : [];
  const nextStep = next ? undefined : '核对适用差异，再从项目归属（Q5）等首个未决事项接续。';
  return { roles, answers, questions: next ? [next] : [], nextStep, cleared: [...cleared], exclusiveChoices, fields: details, choices };
}

const start = '## 工程选择（对话）';
const end = '### 授权依据';
const sourceLabel = '**状态：草稿** · 生成依据';
const pluginEvidence = installedPlugin
  ? ' · spe-framework ' + pluginVersion + ' · manifest SHA-256 ' + process.env.SPE_PLUGIN_MANIFEST_SHA256 : '';

function render({ answers, choices, fields: details, questions }, commit) {
  if (!choices) throw Error('尚未回答 ' + questions[0].label);
  const labels = axes.map(axis => axis.options.find(([id]) => id === answers[axis.id])[1]);
  const args = [...axes, ...legacyFields, ...details, { id: 'rootAlias' }].map(f => f.id).filter(id => id in answers)
    .map(id => id + '=' + answers[id]).join(' ');
  const local = answers.hosting === 'local';
  const full = answers.governance === 'full';
  const offline = answers.workspace === 'bare' ? '从本地基线建立关联工作树，无需远端。' : '普通仓库和任务分支即可，无需远端。';
  const guidance = local
    ? full ? '建议在本地隔离任务，保留测试失败、修复、复测、独审证据及接受记录。' + offline : '建议本地记录任务、测试与接受结果。'
    : full ? '按需选择平台能力，逐项核实配置和生效情况。' : '建议远端保存代码，可沿用本地任务和验证。';
  const header = [
    start, '', '**仓库托管**　' + labels[0] + '　**工作区布局**　' + labels[1] + '　**工程治理**　' + labels[2], '',
    guidance + '下列建议可裁剪，未经确认不纳入已定计划。', '',
    '固定引用 SPE，项目文件和记录归目标项目，框架内不留实例文件。', '',
    '**续写参数**　`' + args + '`',
  ].join('\n');
  const markdown = generateProject(choices, commit, answers)
    .replace('下列工程选择来自点选，可作为继续讨论的起点。', '工程选择来自对话。')
    .replace('**默认协作**', header + '\n\n**默认协作**');
  if (markdown.includes('点选') || !markdown.includes(start) || !markdown.includes(end)) {
    throw Error('请核对共享生成格式');
  }
  return markdown;
}

// Only replace an intact generated section of a same-version draft. Preserve the rest verbatim.
function resume(file, commit) {
  const text = readFileSync(file, 'utf8');
  const args = /^\*\*续写参数\*\*　`([^`\r\n]+)`/m.exec(text)?.[1].split(' ');
  const from = text.indexOf(start);
  const to = text.indexOf(end);
  if (!args || from < 0 || to < from || from !== text.lastIndexOf(start) || to !== text.lastIndexOf(end)
      || !text.slice(0, from).includes('[SPE 提交 ' + commit + ']')) {
    throw Error('需要同一 SPE 提交的对话草稿，请核对原文并手工接续');
  }
  const previous = render(select(args), commit);
  // A same-commit source draft keeps its original provenance. A plugin draft must match the receipt too.
  const source = previous.split('\n').find(line => line.startsWith(sourceLabel));
  const recorded = text.slice(0, from).split(/\r?\n/).filter(line => line.startsWith(sourceLabel));
  if (!source || recorded.length !== 1 || ![source, source + pluginEvidence].includes(recorded[0])) {
    throw Error('无法确认同一 SPE 提交，请核对草稿状态、来源和适用的插件回执');
  }
  if (text.slice(from, to).replaceAll('\r\n', '\n') !== previous.slice(previous.indexOf(start), previous.indexOf(end))) {
    throw Error('工程段已有改写，请按原文核对差异');
  }
  const outside = text.slice(0, from) + text.slice(to);
  // A retained heading or PROJECT template entry must not get a second registration.
  const hasReleaseSection = /^ {0,3}(?:#{1,6}[ \t]+|[-*][ \t]+\*\*)GitHub[ \t]+Release(?:$|[ \t（(：:]|\*\*)/im.test(outside);
  const hasArtifacts = /工程制品|artifactTypes/.test(outside);
  const hasBuild = outside.includes('buildTypes') || outside.split(/\r?\n/).some(line => {
    const label = line.replace(/^ {0,3}(?:(?:#{1,6}|[-*+])[ \t]+)?(?:\*\*|__)?/, '');
    return /^(?:(?:Docker\s*)?镜像|插件|项目)?构建(?:$|[\s（(：:]|\*\*|__|与(?:交付|制品交接|发布)|入口|命令|配置|选择|类型)/i.test(label);
  });
  return { args, hasReleaseSection, hasArtifacts, hasBuild, update: markdown => text.slice(0, from) +
    markdown.slice(markdown.indexOf(start), markdown.indexOf(end)).replaceAll('\n', text.includes('\r\n') ? '\r\n' : '\n') +
    text.slice(to) };
}

// Preview a single insertion into an adopted PROJECT. Never regenerate its draft,
// infer project decisions from presets, or overwrite hand-maintained settings.
function adoptArtifacts(file, edits) {
  if (!file || edits.length !== 1 || !/^artifactTypes=/.test(edits[0])) {
    throw Error('Usage: node draft.mjs adopt PROJECT.md artifactTypes=TYPE[,TYPE]');
  }
  const project = path.resolve(file);
  if (installedPlugin) target.checkProjectPath(realpathSync.native(process.cwd()), project);
  const text = readFileSync(project, 'utf8');
  const types = edits[0].slice('artifactTypes='.length).split(',');
  const options = fields.find(field => field.id === 'artifactTypes').options;
  if (new Set(types).size !== types.length || types.some(type => !options.some(([key]) => key === type) ||
      (types.length > 1 && exclusiveChoices.includes(type)))) throw Error('请核对制品类型');
  if (['no', 'pending'].includes(types[0])) return text;
  const markers = [...text.matchAll(/^### 工程资产中心（EAC）[ \t]*\r?$/gm)];
  const multiBranch = /"model"\s*:\s*"git-flow"|"branches"\s*:\s*"stable"/.test(text) ||
    [...text.matchAll(/^ {0,3}\*\*续写参数\*\*\s*`([^`\r\n]+)`/gm)].some(([, args]) =>
      args.split(/\s+/).some(arg => arg === 'branches=stable' || arg === 'model=git-flow'));
  if (markers.length !== 1 || (text.includes(sourceLabel) && text.includes(start)) || multiBranch) {
    throw Error('请核对个人单主线项目的唯一 EAC 正本，草稿按原入口接续');
  }
  const section = text.slice(markers[0].index + markers[0][0].length).split(/^#{1,3} /m)[0];
  const params = [...section.matchAll(/^\*\*EAC 位置参数\*\*　`([^\r\n`]+)`[ \t]*\r?$/gm)];
  if (params.length !== 1 || !section.includes('**配置来源引用**')) throw Error('请先核对 EAC 位置与配置来源引用');
  let placement;
  try { placement = JSON.parse(params[0][1]); } catch { throw Error('请核对已有位置参数'); }
  if (placement?.confirmed !== true || !assetPlacement(placement).rootAlias) throw Error('请先核对已有位置与批准根别名');
  const line = artifactLine(types, placement);
  if (/工程制品|artifactTypes/.test(text)) {
    if (section.split(/\r?\n/).includes(line) && text.split('**工程制品**').length === 2) return text;
    throw Error('已有制品决定，请保留手写内容并核对差异');
  }
  const newline = text.includes('\r\n') ? '\r\n' : '\n';
  const at = markers[0].index + markers[0][0].length + params[0].index + params[0][0].trimEnd().length;
  return text.slice(0, at) + newline + newline + line + text.slice(at);
}

try {
  const [mode, ...edits] = process.argv.slice(2);
  if (mode === 'adopt') process.stdout.write(adoptArtifacts(edits.shift(), edits));
  else if (['questions', 'draft'].includes(mode)) run(mode, edits);
  else throw Error('Usage: node draft.mjs (questions|draft) [--resume PROJECT.md] [FIELD=VALUE[,VALUE] ...] or adopt PROJECT.md artifactTypes=TYPE');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

function run(mode, edits) {
  let prior;
  if (edits[0] === '--resume') {
    if (!edits[1]) throw Error('请指定要接续的 PROJECT.md');
    const project = path.resolve(edits[1]);
    if (installedPlugin) target.checkProjectPath(realpathSync.native(process.cwd()), project);
    prior = resume(project, commit);
    edits.splice(0, 2);
  }
  const state = select([...(prior?.args ?? []), ...edits]);
  if (prior?.hasBuild && state.answers.buildTypes && !state.answers.buildTypes.includes('pending')) {
    throw Error('工程段外已有构建决定，请按原文核对唯一登记');
  }
  if (prior?.hasArtifacts && artifactLine(state.answers.artifactTypes, assetPlacement(state.answers))) {
    throw Error('工程段外已有制品决定，请按原文核对唯一登记');
  }
  if (prior?.hasReleaseSection && state.answers.githubRelease === 'yes') {
    throw Error('工程段外已有 GitHub Release 章节，请按原文核对唯一登记');
  }
  if (mode === 'questions') {
    const { choices, ...result } = state;
    if (installedPlugin) result.source = { sourceCommit: commit, pluginVersion };
    if (choices) {
      result.accessHints = accessHints(state.answers);
      result.placement = assetPlacement(state.answers);
    }
    console.log(JSON.stringify(result, null, 2));
  } else {
    const markdown = render(state, commit);
    process.stdout.write(prior ? prior.update(markdown) :
      markdown.replace(/^\*\*状态：草稿\*\* · 生成依据.*$/m, '$&' + pluginEvidence));
  }
}
