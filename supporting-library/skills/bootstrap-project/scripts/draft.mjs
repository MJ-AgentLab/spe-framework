import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  describeChoices, exclusiveChoices, fields, isApplicable, optionsFor, presets, resolveChoices,
} from '../../../../site/project-definition-wizard/choices.js';
import { generateProject } from '../../../../site/project-definition-wizard/project.js';

function revision() {
  const cwd = fileURLToPath(new URL('../../../../', import.meta.url));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trimEnd();
  const [root, commit] = git('rev-parse', '--show-toplevel', 'HEAD').split(/\r?\n/);
  if (realpathSync.native(root) !== realpathSync.native(cwd) || !/^[0-9a-f]{40}$/.test(commit)) {
    throw Error('无法定位 SPE 工作树与提交');
  }
  git('diff', '--quiet', commit, '--', 'site/project-definition-wizard/choices.js',
    'site/project-definition-wizard/project.js');
  return commit;
}

function select(presetId, edits) {
  const preset = presets.find(({ id }) => id === presetId);
  if (!preset) throw Error('未知预设，请先查看 presets');
  let choices = resolveChoices(preset.choices);
  for (const edit of edits) {
    const [id, answer, ...extra] = edit.split('=');
    if (!answer || extra.length) throw Error('请按 FIELD=VALUE 传入选择');
    const values = answer.split(',');
    const field = fields.find((item) => item.id === id);
    if (!field || !isApplicable(field, choices)) throw Error('未知或不适用的字段 ' + id);
    const available = optionsFor(field, choices).map(([value]) => value);
    if (values.some((value) => !available.includes(value))) {
      throw Error('请核对当前可选值 ' + edit);
    }
    if (values.length > 1 && (!field.multiple || values.some((value) => exclusiveChoices.includes(value))
      || new Set(values).size !== values.length)) throw Error('不可组合 ' + edit);
    // Each answer replaces a field. Re-resolve immediately so old children cannot reappear.
    choices = resolveChoices({ ...choices, [id]: field.multiple ? values : values[0] });
  }
  return choices;
}

try {
  const [mode, presetId, ...edits] = process.argv.slice(2);
  if (mode === 'presets' && presetId === undefined) {
    console.log(JSON.stringify(presets, null, 2));
  } else if (mode === 'questions') {
    const choices = select(presetId, edits);
    const questions = describeChoices(choices).map((field) => ({
      id: field.id, label: field.label, phase: field.phase, multiple: field.multiple,
      selected: choices[field.id], status: field.status, labels: field.labels,
      options: optionsFor(field, choices),
    }));
    console.log(JSON.stringify({ exclusiveChoices, questions }, null, 2));
  } else if (mode === 'draft') {
    process.stdout.write(generateProject(select(presetId, edits), revision()));
  } else {
    throw Error('Usage: node draft.mjs presets | (questions|draft) PRESET [FIELD=VALUE[,VALUE] ...]');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
