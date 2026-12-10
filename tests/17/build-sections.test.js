// Hard / Extreme の経路（buildSections）。
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { R, checkComposition } = require('./helpers.js');

for (const mode of ['hard', 'extreme']) {
  const m = R.MODES[mode];
  const stages = [];
  for (let seed = 1; seed <= 400; seed++) {
    const s = R.buildSections(R.makeRng(seed), m);
    if (s) stages.push(s);
  }

  // 型は高さ 5〜12 行あり、25×22 に 1 段 1 区間ずつしか積めないので組み上がりにくい（2026-12-08 で Hard 62・Extreme 37 / 400）。
  // generateStage は組み上がるまで作り直す（1 回 20ms ほど）。下限は実測のおよそ半分
  const least = mode === 'extreme' ? 18 : 30;
  test(`${mode}: ある程度の割合でステージができる`, () => {
    assert.ok(stages.length >= least, `${stages.length}/400`);
  });

  test(`${mode}: 区間の並びは規則どおり`, () => {
    stages.forEach((s) => assert.deepEqual(checkComposition(s.sections, m), []));
  });

  test(`${mode}: 置いた区間の段階は、その変形の tiers に書いた段階`, () => {
    stages.forEach((s) => s.sections.forEach((sec) => {
      assert.equal(R.SECTIONS[sec.kind].tiers[sec.variant][m.tierAt], sec.tier === 'hard' ? 'h' : 'r', `${sec.kind}[${sec.variant}]`);
    }));
  });

  test(`${mode}: 置いた型はそのまま残り、飾りが入り込んでいない`, () => {
    const solid = { E: R.BLOCK, X: R.BLOCK, '=': R.BLOCK, '#': R.DIAMOND, '~': R.WATER, w: R.WATER, p: R.PLATFORM };
    stages.forEach((s) => s.sections.forEach((sec) => {
      const { rows } = R.sectionShape(R.SECTIONS[sec.kind].variants[sec.variant], sec.dir);
      rows.forEach((line, lr) => [...line].forEach((ch, lc) => {
        if (ch === '-') return;
        const v = s.grid[(sec.r + lr) * R.COLS + sec.c + lc];
        const where = `${sec.kind}[${sec.variant}] (${lc},${lr}) '${ch}'`;
        if (ch in solid) assert.equal(v, solid[ch], where);
        // 空けておくマスには、ゴールと、折り返しの鍵（出口の足場の上）・ゴールを囲む鍵穴だけが来てよい
        else assert.ok([R.EMPTY, R.GOAL, R.KEY, R.KEYHOLE].includes(v), where);
      }));
    }));
  });

  test(`${mode}: 折り返し専用の型だけが向きを変える`, () => {
    stages.forEach((s) => s.sections.forEach((sec) => {
      assert.equal(sec.exitDir, R.SECTIONS[sec.kind].turn ? -sec.dir : sec.dir);
      if (m.maxTurns === 0) assert.ok(!R.SECTIONS[sec.kind].turn, sec.kind);
    }));
  });

  test(`${mode}: ゴールは最後の区間の出口の端の上`, () => {
    stages.forEach((s) => {
      const last = s.sections[s.sections.length - 1];
      const c = last.exitDir > 0 ? last.exit.c + last.exit.len - 1 : last.exit.c;
      assert.deepEqual(s.goal, { c, r: last.exit.r - 1 });
      assert.equal(s.grid[s.goal.r * R.COLS + s.goal.c], R.GOAL);
    });
  });
}

// 置けなかった癒し区間の代わりに、癒し区間の段階を持つ折り返し専用の型（overhang の頭上 2 マス）が置かれることがある
test('extreme: 折り返し専用の型が癒し区間としても置かれる', () => {
  const m = R.MODES.extreme;
  let found = 0;
  for (let seed = 1; seed <= 400 && !found; seed++) {
    const s = R.buildSections(R.makeRng(seed), m);
    if (s && s.sections.some((x) => R.SECTIONS[x.kind].turn && x.tier === 'relief')) found++;
  }
  assert.ok(found > 0);
});
