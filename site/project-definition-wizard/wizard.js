
import { changeChoice, describeChoices, fields, isApplicable, optionsFor, platformVerification, presets, resolveChoices, steps } from './choices.js';
import { continuation, generateProject } from './project.js';

const element = (id) => document.getElementById(id);
const form = element('choices');
const prompt = element('prompt');
const revision = document.querySelector('meta[name="spe-revision"]').content;
const published = /^[0-9a-f]{40}$/.test(revision);
const finalStep = steps.length - 1;
let current = 0;
let activePreset = presets[0].id;
let choices = resolveChoices(presets[0].choices);

function create(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

const presetButtons = presets.map((preset) => {
  const button = create('button', 'preset');
  button.type = 'button';
  button.append(create('strong', '', preset.label), create('span', '', preset.description));
  button.addEventListener('click', () => {
    choices = resolveChoices(preset.choices);
    activePreset = preset.id;
    showStep(0);
  });
  element('presets').append(button);
  return button;
});

const stepButtons = steps.map(({ title }, index) => {
  const item = create('li');
  const button = create('button', 'step');
  button.type = 'button';
  button.append(create('span', 'step-number', String(index + 1).padStart(2, '0')), create('span', '', title));
  button.addEventListener('click', () => showStep(index));
  item.append(button);
  element('steps').append(item);
  return button;
});

function renderForm() {
  const panels = fields.filter((field) => field.step === current && isApplicable(field, choices)).map((field) => {
    const group = create('fieldset', 'choice-group');
    group.append(create('legend', '', field.label));
    if (field.multiple) group.append(create('p', 'mode', '可多选'));
    for (const [value, title, description] of optionsFor(field, choices)) {
      const label = create('label', 'option');
      const input = create('input');
      input.type = field.multiple ? 'checkbox' : 'radio';
      input.name = field.id;
      input.value = value;
      input.checked = field.multiple ? choices[field.id].includes(value) : choices[field.id] === value;
      const copy = create('span', 'option-copy');
      copy.append(create('strong', '', title), create('span', '', description));
      label.append(input, copy);
      group.append(label);
    }
    return group;
  });
  form.replaceChildren(...panels);
}

function renderSummary() {
  const items = describeChoices(choices);
  const sections = steps.slice(0, finalStep).map(({ title }, step) => {
    const section = create('section', 'summary-section');
    const heading = create('h3');
    const change = create('button', 'summary-link', title + ' · 修改');
    change.type = 'button';
    change.addEventListener('click', () => showStep(step));
    heading.append(change);
    const list = create('dl');
    for (const item of items.filter((choice) => choice.step === step)) {
      const value = create('dd', item.status === '待决定' || item.status === '交给 AI 补充' ? 'unresolved' : '');
      value.textContent = item.label + '　' + item.labels.join('、');
      list.append(create('dt', '', item.status), value);
    }
    if (step === 1 && choices.hosting === 'local') {
      list.append(create('dt', '', '不适用'), create('dd', '', 'GitHub 协作能力'));
    }
    if (step === 1) {
      const verification = platformVerification(choices);
      if (verification) list.append(create('dt', '', '待平台核实'), create('dd', 'unresolved', verification));
    }
    section.append(heading, list);
    return section;
  });
  element('summary-content').replaceChildren(...sections);
}

function render() {
  presetButtons.forEach((button, index) => button.setAttribute('aria-pressed', presets[index].id === activePreset));
  stepButtons.forEach((button, index) => {
    if (index === current) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
  element('step-title').textContent = steps[current].title;
  element('step-description').textContent = steps[current].description;
  const previewing = current === finalStep;
  form.hidden = previewing;
  element('result').hidden = !previewing;
  element('back').disabled = current === 0;
  element('next').hidden = previewing;
  element('next').textContent = current === finalStep - 1 ? '预览草稿' : '下一步';
  if (previewing) element('preview').textContent = generateProject(choices, revision);
  else renderForm();
  renderSummary();
}

function showStep(index) {
  current = index;
  render();
  element('step-title').focus();
}

form.addEventListener('change', ({ target }) => {
  const field = fields.find(({ id }) => id === target.name);
  if (!field) return;
  choices = changeChoice(choices, field, target.value);
  render();
  form.querySelector('input[name="' + field.id + '"][value="' + target.value + '"]')?.focus({ preventScroll: true });
});
element('back').addEventListener('click', () => showStep(current - 1));
element('next').addEventListener('click', () => showStep(current + 1));

element('download').disabled = !published;
element('version-notice').hidden = published;
element('download').addEventListener('click', () => {
  const markdown = new Blob([element('preview').textContent], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(markdown);
  const link = create('a');
  link.href = url;
  link.download = 'PROJECT.md';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

prompt.value = continuation;
element('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(prompt.value);
    element('copy-status').textContent = '已复制提示词。';
  } catch {
    prompt.focus();
    prompt.select();
    element('copy-status').textContent = '提示词已选中，请按设备的复制快捷键。';
  }
});

if (published) {
  const link = create('a', '', 'SPE 提交 ' + revision.slice(0, 12));
  link.href = 'https://github.com/MJ-AgentLab/spe-framework/tree/' + revision;
  element('revision').append(link);
}

render();
