// 区間の型の候補（candidates.js）を測り、1 候補 1 行で表示する。テストではなく手で走らせる: node tests/17/lab.js [名前 ...]
// 表示: 名前、solve の押下回数、幅（左右反転したときの幅）、抜け道（本体を菱型で埋めても解けるか）、
// 本体の周り 8 マスが型の中か、幅の中心の台本、Custom Mode で読み込める RA2. コード（25×22 の中央に型だけを置いたもの）。
'use strict';

const { R, C, stageFromRows, mirrorRows, measure } = require('./helpers.js');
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

// 登る型（hops つき）を 1 段ずつ測る。段ごとに S と G を置き直し、最初に押す向き dir で測る。型の幅は各段の幅の最小。
// 段の G に空中で触れてもその段はクリアになるので、次の段に着地できるかまでは確かめない（目安）
function measureHops(k) {
  const physical = (rows, dir) => (dir > 0 ? measure(rows, k.grid, 1) : measure(mirrorRows(rows), k.grid, -1));
  const results = k.hops.map(({ s, g, dir }) => {
    const rows = k.rows.map((line, r) => [...line].map((ch, c) => {
      if (r === s[0] && c === s[1]) return 'S';
      if (r === g[0] && c === g[1]) return 'G';
      return ch === 'S' || ch === 'G' ? '.' : ch;
    }).join(''));
    return { right: physical(rows, dir), left: physical(mirrorRows(rows), -dir) };
  });
  const min = (side) => results.map((x) => x[side]).reduce((a, b) => (b.width < a.width ? b : a));
  return { right: min('right'), left: min('left'), hopWidths: results.map((x) => x.right.width) };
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
    const { right, left, hopWidths } = k.hops ? measureHops(k) : { right: measure(k.rows, k.grid, 1), left: measure(k.rows, k.grid, -1) };
    const hasBody = stage.body.length > 0;
    const cut = hasBody ? R.solve(stageFromRows(k.rows, ox, 6, { cut: true })) : null;
    const bypass = !hasBody ? 'no-body' : cut === Infinity ? 'no-bypass' : `BYPASS(${cut})`;
    const code = await codeOf(k.name, stage);
    console.log([
      k.name, `presses ${presses}`, `width ${right.width}${left.width === right.width ? '' : ` (mirror ${left.width} DIFF)`}`
        + (hopWidths ? ` hops ${hopWidths.join('/')}` : ''),
      bypass, ringOk(k.rows) ? 'ring-ok' : 'RING', `cols ${w}`, `plan ${JSON.stringify(right.center)}`, code,
    ].join('  '));
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
