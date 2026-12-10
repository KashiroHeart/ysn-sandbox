// Hard / Extreme の生成を実際の設定で集計し、設計書（2026-12-07）10 章の受け入れ基準と比べる。
// テストではなく手で走らせる（数分かかる）: node tests/17/stats.js <hard|extreme> [シード数=30]
'use strict';

const { R } = require('./helpers.js');

const MODE = process.argv[2];
if (!R.MODES[MODE] || !R.MODES[MODE].sectioned) {
  console.error('usage: node tests/17/stats.js <hard|extreme> [seeds]');
  process.exit(2);
}
const m = R.MODES[MODE];
const N = Number(process.argv[3]) || 30;
// 鍵のあるステージで、ゴールの 8 近傍に空きが無いか
function enclosed(s) {
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const c = s.goal.c + dc;
      const r = s.goal.r + dr;
      if ((dc || dr) && c >= 0 && c < R.COLS && r >= 0 && r < R.ROWS && s.grid[r * R.COLS + c] === R.EMPTY) return false;
    }
  }
  return true;
}

const rows = [];
for (let seed = 1; seed <= N; seed++) {
  const t0 = Date.now();
  const s = R.generateStage(MODE, seed);
  const ms = Date.now() - t0;
  const sections = s.sections || [];
  const row = {
    seed, ms, valid: s.valid, tries: s.tries, presses: s.presses,
    kinds: sections.map((x) => x.kind),
    hardKinds: sections.filter((x) => x.tier === 'hard').map((x) => x.kind),
    hard: sections.filter((x) => x.tier === 'hard').length,
    relief: sections.filter((x) => x.tier === 'relief').length,
    turns: (s.turns || []).length,
    keys: R.keysOf(s).length,
    enclosed: enclosed(s),
  };
  rows.push(row);
  console.log(`seed ${String(seed).padStart(3)}  ${String(ms).padStart(6)}ms  valid ${String(row.valid).padEnd(5)}  tries ${String(row.tries).padStart(2)}  presses ${String(row.presses).padStart(3)}  keys ${row.keys}/${row.turns}  ${sections.map((x) => `${x.tier[0]}:${x.kind}`).join(' ')}`);
}

const pct = (n) => Math.round((100 * n) / rows.length);
const sorted = rows.map((r) => r.ms).sort((a, b) => a - b);
const median = sorted[Math.floor((sorted.length - 1) / 2)];
const max = sorted[sorted.length - 1];
const valid = rows.filter((r) => r.valid).length;
// 難配置に使える種類（折り返し専用の型を含む）ごとに、難配置として出たステージの割合
const hardKinds = Object.keys(R.SECTIONS).filter((k) => R.variantsFor(k, 'hard', m).length > 0 && !(R.SECTIONS[k].turn && m.maxTurns === 0));
const kinds = {};
for (const kind of hardKinds) kinds[kind] = pct(rows.filter((r) => r.hardKinds.includes(kind)).length);
const count = (k) => rows.reduce((o, r) => ({ ...o, [r[k]]: (o[r[k]] || 0) + 1 }), {});

console.log('');
console.log(`${MODE}: valid ${valid}/${rows.length} (${pct(valid)}%)  ms median ${median} max ${max}`);
console.log(`hard kinds (% of stages) ${JSON.stringify(kinds)}`);
console.log(`hard counts ${JSON.stringify(count('hard'))}  relief counts ${JSON.stringify(count('relief'))}`);
const turned = rows.filter((r) => r.turns > 0);
const keyed = rows.filter((r) => r.keys > 0);
if (m.keys > 0) {
  console.log(`keys ${JSON.stringify(count('keys'))}  turned stages with keys ${turned.filter((r) => r.keys > 0).length}/${turned.length}  keyed stages enclosed ${keyed.filter((r) => r.enclosed).length}/${keyed.length}`);
}

const fails = [];
if (pct(valid) < 90) fails.push('valid < 90%');
if (median > 10000) fails.push('median > 10000ms');
if (max > 25000) fails.push('max > 25000ms');
for (const [kind, p] of Object.entries(kinds)) if (p < 8) fails.push(`${kind} < 8%`);
if (m.keys > 0 && turned.some((r) => r.keys === 0)) fails.push('turned stage without keys');
if (keyed.some((r) => !r.enclosed)) fails.push('goal not enclosed');
console.log(fails.length ? `NOT MET: ${fails.join(', ')}` : 'all criteria met');
process.exitCode = fails.length ? 1 : 0;
