// 区間の型の幅を探索で測り、section-plans.js の幅と合うかと、型の段階（SECTIONS[kind].tiers）を表示する。
// テストではなく手で走らせる（数分かかる）: node tests/17/windows-slow.js
// 幅: 型を空のステージの中央に右向きで置き、着地場所から右を押し続ける。押す時期・離す時期・2 回目・切り返しを
// それぞれ独立に ±r tick ずらしても必ずクリアできる最大の r を求め、2r+1 とする。
'use strict';

const { R, stageFromRows, GRIDS, measure, hypercubeFails } = require('./helpers.js');
const PLANS = require('./section-plans.js');

let bad = 0;
for (const [kind, k] of Object.entries(R.SECTIONS)) {
  k.variants.forEach((rows, i) => {
    const { plan, width: stored } = PLANS[kind][i];
    const presses = R.solve(stageFromRows(rows, 0, 6));
    const grid = k.turn ? GRIDS.turn : presses >= 2 ? GRIDS.two : GRIDS.one;
    // { jumps, moves } の台本や、格子より長い台本（押下 3 回）は探索の格子に乗らないので、その台本のまわりで幅を満たすかだけを確かめる
    if (!Array.isArray(plan) || plan.length > grid.length) {
      const stage = stageFromRows(rows, Math.floor((R.COLS - rows[0].length) / 2), 6);
      const ok = hypercubeFails(stage, plan, (stored - 1) / 2, 1) === 0;
      if (!ok) bad++;
      console.log(`${`${kind}[${i}]`.padEnd(12)} width around plan ${stored} ${ok ? 'ok' : 'FAIL'}  tiers ${k.tiers[i]}  plan ${JSON.stringify(plan)}`);
      return;
    }
    const { width, center } = measure(rows, grid);
    const same = width === stored;
    if (!same) bad++;
    console.log(`${`${kind}[${i}]`.padEnd(12)} width ${String(width).padStart(2)} (stored ${stored}) ${same ? 'ok' : 'DIFF'}  tiers ${k.tiers[i]}  plan ${JSON.stringify(center)}`);
  });
}
process.exitCode = bad ? 1 : 0;
