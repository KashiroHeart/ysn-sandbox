// 区間の型の候補（candidates.js）を測り、1 候補 1 行で表示する。テストではなく手で走らせる: node tests/17/lab.js [名前 ...]
// 表示: 名前、solve の押下回数、幅（左右反転したときの幅）、Hard / Extreme での段階、抜け道（本体を菱型で埋めても解けるか）、
// 本体の周り 8 マスが型の中か、幅の中心の台本、Custom Mode で読み込める RA2. コード（25×22 の中央に型だけを置いたもの）。
'use strict';

const { R, C, stageFromRows, measure } = require('./helpers.js');
const candidates = require('./candidates.js');

// 本体の周り 8 マスが型の中（'-' 以外）に収まっているか
function ringOk(rows) {
  return rows.every((line, r) => [...line].every((ch, c) => {
    if (ch !== 'o' && ch !== 'w') return true;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const n = rows[r + dr]?.[c + dc];
        if (n === undefined || n === '-') return false;
      }
    }
    return true;
  }));
}

async function codeOf(name, stage) {
  const d = C.create();
  d.title = `cand ${name}`.slice(0, 32);
  stage.grid.forEach((v, i) => { d.grid[i] = v === R.GOAL ? R.EMPTY : v; });
  d.start = { ...stage.start };
  d.goal = { ...stage.goal };
  return C.encode(d);
}

async function main() {
  const names = process.argv.slice(2);
  const list = names.length ? candidates.filter((k) => names.includes(k.name)) : candidates;
  if (names.length && list.length !== names.length) throw new Error(`unknown candidate: ${names.join(' ')}`);
  for (const k of list) {
    const w = k.rows[0].length;
    if (!k.rows.every((line) => line.length === w)) throw new Error(`${k.name}: rows have different widths`);
    const ox = Math.floor((R.COLS - w) / 2);
    const stage = stageFromRows(k.rows, ox, 6);
    const presses = R.solve(stage);
    const right = measure(k.rows, k.grid, 1);
    const left = measure(k.rows, k.grid, -1);
    const special = k.rows.some((line) => /[~wp]/.test(line));
    const tiers = ['hard', 'extreme'].map((mode) => {
      const t = special && !R.MODES[mode].special ? null : R.tierOf(right.width, R.MODES[mode]);
      return `${mode}:${t || '-'}`;
    }).join(' ');
    const hasBody = stage.body.length > 0;
    const cut = hasBody ? R.solve(stageFromRows(k.rows, ox, 6, { cut: true })) : null;
    const bypass = !hasBody ? 'no-body' : cut === Infinity ? 'no-bypass' : `BYPASS(${cut})`;
    const code = await codeOf(k.name, stage);
    console.log([
      k.name, `presses ${presses}`, `width ${right.width}${left.width === right.width ? '' : ` (mirror ${left.width} DIFF)`}`, tiers,
      bypass, ringOk(k.rows) ? 'ring-ok' : 'RING', `cols ${w}`, `plan ${JSON.stringify(right.center)}`, code,
    ].join('  '));
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
