// 区間の型の幅を探索で測り、型が持つ幅（SECTIONS[kind].widths）と合うか、Hard / Extreme のどの段階に入るかを表示する。
// テストではなく手で走らせる（数分かかる）: node tests/17/windows-slow.js
// 幅: 型を空のステージの中央に右向きで置き、着地場所から右を押し続ける。押す時期・離す時期・2 回目・切り返しを
// それぞれ独立に ±r tick ずらしても必ずクリアできる最大の r を求め、2r+1 とする。
'use strict';

const { R, stageFromRows, GRIDS, measure } = require('./helpers.js');

let bad = 0;
for (const [kind, k] of Object.entries(R.SECTIONS)) {
  k.variants.forEach((rows, i) => {
    const presses = R.solve(stageFromRows(rows, 0, 6));
    const grid = k.turn ? GRIDS.turn : presses >= 2 ? GRIDS.two : GRIDS.one;
    const { width, center } = measure(rows, grid);
    const tiers = ['hard', 'extreme'].map((mode) => `${mode} ${R.tierOf(width, R.MODES[mode]) || '-'}`).join(', ');
    const same = width === k.widths[i];
    if (!same) bad++;
    console.log(`${`${kind}[${i}]`.padEnd(12)} width ${String(width).padStart(2)} (stored ${k.widths[i]}) ${same ? 'ok' : 'DIFF'}  ${tiers}  plan ${JSON.stringify(center)}`);
  });
}
process.exitCode = bad ? 1 : 0;
