// Read only the operator's confirmed SPE facts. No project discovery or persistence.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const installedPlugin = false;

function index(rows, current) {
  if (!Array.isArray(rows)) throw Error('请提供 current 和 targets 两组能力');
  const items = new Map();
  const text = value => typeof value === 'string' && value.trim() && value === value.trim();
  for (const row of rows) {
    const { capability, commit, scope, evidence, recheck } = row ?? {};
    if (!text(capability) || !text(scope) || !text(commit) || !/^[a-f0-9]{40}$/.test(commit) ||
        /^0+$/.test(commit) || (current && !text(evidence)) ||
        Object.keys(row).some(key => !['capability', 'commit', 'scope', current ? 'evidence' : 'recheck'].includes(key)) ||
        (!current && recheck !== undefined && typeof recheck !== 'boolean')) {
      throw Error('请核对能力、完整提交、适用范围与已验依据');
    }
    if (items.has(capability)) throw Error('同组能力重复，请先核对正本');
    items.set(capability, row);
  }
  return items;
}

try {
  if (installedPlugin) {
    const { verifyPlugin } = await import('../../../automation/verify-spe-plugin.mjs');
    verifyPlugin(fileURLToPath(new URL('../../../../../', import.meta.url)), process.env.SPE_PLUGIN_MANIFEST_SHA256);
  }
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const current = index(input.current, true);
  const targets = index(input.targets, false);
  if (!targets.size) throw Error('缺少选定的目标能力');
  const plan = Array.from(targets, ([key, target]) => {
    const active = current.get(key);
    const action = !active ? '首次核对' :
      active.commit !== target.commit || active.scope !== target.scope ? '核对变更' :
      target.recheck ? '复核条件' : '无差异';
    return { active: active ?? null, target, action };
  });
  console.log(JSON.stringify({ scenario: current.size ? 'Incremental' : 'Brownfield', plan }, null, 2));
} catch (error) {
  console.error(error instanceof SyntaxError ? '请通过标准输入提供有效 JSON' : error.message);
  process.exitCode = 1;
}
