// #17 Randactions 2 のテストの共通道具。core.js・custom.js をブラウザと同じ形（self.Randactions・self.RandactionsCustom）で読み込む。
'use strict';

globalThis.self = globalThis;
require('../../examples/17/core.js');
require('../../examples/17/custom.js');

const R = self.Randactions;
const C = self.RandactionsCustom;

// 盤面のハッシュ（FNV-1a 32bit、16 進 8 桁）
function hashGrid(grid) {
  let h = 0x811c9dc5;
  for (let i = 0; i < grid.length; i++) {
    h ^= grid[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const pick = (s) => ({ hash: hashGrid(s.grid), start: s.start, goal: s.goal });

// Easy とデモ（buildStage を使うもの）の生成結果の基準値。時間で結果が変わらないよう generateStage は時間の上限を外す
function snapshot() {
  const out = { build: {}, generate: {} };
  for (const mode of ['demo', 'easy']) {
    out.build[mode] = {};
    for (let seed = 1; seed <= 10; seed++) {
      const rng = R.makeRng(seed);
      const list = [];
      for (let i = 0; i < 200 && list.length < 3; i++) {
        const s = R.buildStage(rng, R.MODES[mode]);
        if (s) list.push(pick(s));
      }
      out.build[mode][seed] = list;
    }
  }
  for (const mode of ['easy']) {
    out.generate[mode] = {};
    for (let seed = 1; seed <= 4; seed++) {
      const s = R.generateStage(mode, seed, { maxTries: 30, budgetMs: Infinity });
      out.generate[mode][seed] = { ...pick(s), presses: s.presses, tries: s.tries };
    }
  }
  return out;
}

// 区間の型の行（記号は core.js の SECTIONS の説明）から、空のステージに置いたものを作る。左上を (ox, oy) にする。
// cut のときは本体（o・w）を菱型で埋める
function stageFromRows(rows, ox, oy, opt = { cut: false }) {
  const grid = new Uint8Array(R.COLS * R.ROWS);
  const body = [];
  let start = null;
  let goal = null;
  const cell = { E: R.BLOCK, X: R.BLOCK, '=': R.BLOCK, '#': R.DIAMOND, '~': R.WATER, w: R.WATER, p: R.PLATFORM };
  rows.forEach((line, r) => [...line].forEach((ch, c) => {
    const i = (r + oy) * R.COLS + c + ox;
    if (ch in cell) grid[i] = cell[ch];
    if (ch === 'o' || ch === 'w') {
      body.push(i);
      if (opt.cut) grid[i] = R.DIAMOND;
    } else if (ch === 'S') start = { c: c + ox, r: r + oy };
    else if (ch === 'G') {
      goal = { c: c + ox, r: r + oy };
      grid[i] = R.GOAL;
    }
  }));
  return { cols: R.COLS, rows: R.ROWS, grid, start, goal, body };
}

// 記号の行（1 文字 1 マス）から Stage を作る。M は movers の同じ順番の { dir, speed } で動かす
function parse(lines, movers = []) {
  const rows = lines.length;
  const cols = lines[0].length;
  const grid = new Uint8Array(cols * rows);
  const cell = { B: R.BLOCK, D: R.DIAMOND, P: R.PLATFORM, W: R.WATER, K: R.KEY, H: R.KEYHOLE };
  const list = [];
  let start = null;
  let goal = null;
  lines.forEach((line, r) => [...line].forEach((ch, c) => {
    if (ch in cell) grid[r * cols + c] = cell[ch];
    else if (ch === 'M') {
      const m = movers[list.length] || {};
      list.push({ c, r, dir: m.dir ?? -1, speed: m.speed ?? 1 });
    } else if (ch === 'S') start = { c, r };
    else if (ch === 'G') {
      goal = { c, r };
      grid[r * cols + c] = R.GOAL;
    }
  }));
  return { cols, rows, grid, start, goal, movers: list };
}

const mirrorRows = (rows) => rows.map((line) => [...line].reverse().join(''));

// 入力の台本を流す。plan は [t1, h1, t2, h2, …, tn, hn]（押下 n 回）か、その末尾に切り返しの tick u を足したもの（奇数長）。
// tick 0 から dir の向きを押し続け、tick ti でスペースを押して hi tick 後に離す。u があれば tick u で向きを逆にする。
// 止まる・何度も向きを変える台本は { first, jumps: [t1, h1, …], moves: [u1, d1, u2, d2, …] } と書く。tick 0 から
// first × dir の向きを押し（first は 1・0・-1。0 は何も押さない。省くと 1）、tick ui から di × dir にする
function runPlan(stage, plan, dir) {
  const { first = 1, jumps, moves } = Array.isArray(plan) ? arrayPlan(plan) : plan;
  const p = R.resetPlayer(stage, {});
  const input = { left: false, right: false, jump: false, queue: 0 };
  const n = Math.floor(jumps.length / 2);
  let d = first * dir;
  for (let k = 0; k < 400; k++) {
    for (let j = 0; j < moves.length; j += 2) if (k === moves[j]) d = moves[j + 1] * dir;
    input.left = d < 0;
    input.right = d > 0;
    for (let j = 0; j < n; j++) {
      if (k === jumps[2 * j]) {
        input.jump = true;
        input.queue = R.JUMP_BUFFER;
      }
    }
    for (let j = 0; j < n; j++) if (k === jumps[2 * j] + jumps[2 * j + 1]) input.jump = false;
    const r = R.step(stage, p, input);
    if (r) return r;
  }
  return null;
}

// 配列の台本を { jumps, moves } に直す
function arrayPlan(plan) {
  const odd = plan.length % 2 === 1;
  return { jumps: odd ? plan.slice(0, -1) : plan, moves: odd ? [plan[plan.length - 1], -1] : [] };
}

// 台本のうち、幅を測るときにずらす値の並び（押下の時期と長さ、向きを変える時期）と、その並びから台本を作り直す関数
function planValues(plan) {
  if (Array.isArray(plan)) return { values: plan, make: (v) => v };
  const n = plan.jumps.length;
  return {
    values: [...plan.jumps, ...plan.moves.filter((_, i) => i % 2 === 0)],
    make: (v) => ({ ...plan, jumps: v.slice(0, n), moves: plan.moves.map((x, i) => (i % 2 === 0 ? v[n + i / 2] : x)) }),
  };
}

// plan の各値（planValues）を独立に -r〜+r ずらした全格子点のうち、クリアできない点の数
function hypercubeFails(stage, plan, r, dir) {
  const { values, make } = planValues(plan);
  let fails = 0;
  const cur = [];
  const visit = (i) => {
    if (i === values.length) {
      if (runPlan(stage, make(cur), dir) !== 'clear') fails++;
      return;
    }
    for (let o = -r; o <= r; o++) {
      cur[i] = values[i] + o;
      visit(i + 1);
    }
  };
  visit(0);
  return fails;
}

// 区間の並びが難易度 m の規則を破っていれば、その名前を返す（空なら規則どおり）。
// 数は m.hard・m.relief の範囲、難配置は m.run 個まで続けてよく、折り返し専用の型（turn）は m.maxTurns 個まで
function checkComposition(list, m) {
  const bad = new Set();
  const hard = list.filter((x) => x.tier === 'hard').length;
  const relief = list.filter((x) => x.tier === 'relief').length;
  if (hard < m.hard[0] || hard > m.hard[1]) bad.add('hard-count');
  if (relief < m.relief[0] || relief > m.relief[1]) bad.add('relief-count');
  if (!list.length || list[list.length - 1].tier !== 'hard') bad.add('last-not-hard');
  if (list.filter((x) => R.SECTIONS[x.kind] && R.SECTIONS[x.kind].turn).length > m.maxTurns) bad.add('turn-count');
  for (let i = 1; i < list.length; i++) {
    if (list[i].tier === 'relief' && list[i - 1].tier === 'relief') bad.add('relief-run');
    if (i >= m.run && Array.from({ length: m.run + 1 }, (_, d) => list[i - d].tier).every((t) => t === 'hard')) bad.add('hard-run');
    if (list[i].kind === list[i - 1].kind) bad.add('same-kind');
  }
  return [...bad];
}

// ---------- 幅の実測 ----------
// 幅: 型を空のステージの中央に置き、着地場所から dir の向きを押し続ける。台本の各値をそれぞれ独立に ±r tick ずらしても
// 必ずクリアできる最大の r を求め、2r+1 とする。grid は台本の各値の候補（粗い格子）。成功した台本のうち、近くに成功の多い
// 40 個を中心の候補にして r を広げる。戻り値 { width（0 は格子の中でクリアできない）, center（その中心の台本） }
const range = (a, b, step = 1) => {
  const out = [];
  for (let x = a; x <= b; x += step) out.push(x);
  return out;
};
// 今の型を測った格子（[t1, h1]・[t1, h1, t2, h2]・[t1, h1, t2, h2, u]）
const GRIDS = {
  one: [range(0, 60), range(1, 26)],
  two: [range(0, 40, 2), [2, 4, 6, 8, 10, 12, 14, 16, 20], range(2, 70, 2), [4, 8, 12, 16, 20]],
  turn: [range(0, 30, 2), [2, 4, 8, 12], range(8, 50, 2), [12, 16, 20], range(16, 64, 2)],
};

function measure(rows, grid, dir = 1) {
  const rr = dir > 0 ? rows : mirrorRows(rows);
  const w = rr[0].length;
  const stage = stageFromRows(rr, Math.floor((R.COLS - w) / 2), 6);
  const memo = new Map();
  const ok = (v) => {
    const k = v.join(',');
    if (!memo.has(k)) memo.set(k, runPlan(stage, v, dir) === 'clear');
    return memo.get(k);
  };
  // ±r の全格子点でクリアできるか（1 点でも失敗したら打ち切る）
  const holds = (center, r) => {
    const cur = [];
    const visit = (i) => {
      if (i === center.length) return ok(cur);
      for (let o = -r; o <= r; o++) {
        cur[i] = center[i] + o;
        if (!visit(i + 1)) return false;
      }
      return true;
    };
    return visit(0);
  };
  const wins = [];
  const walk = (i, v) => {
    if (i === grid.length) {
      if (ok(v)) wins.push(v.slice());
      return;
    }
    for (const x of grid[i]) {
      v[i] = x;
      walk(i + 1, v);
    }
  };
  walk(0, []);
  const near = (a) => wins.reduce((n, b) => n + (a.every((x, i) => Math.abs(x - b[i]) <= 4) ? 1 : 0), 0);
  const centers = wins.map((v) => [near(v), v]).sort((a, b) => b[0] - a[0]).slice(0, 40).map((x) => x[1]);
  let best = { r: -1, center: null };
  for (const center of centers) {
    let r = best.r + 1;
    if (!holds(center, r)) continue;
    while (holds(center, r + 1)) r++;
    best = { r, center };
  }
  return { width: best.r < 0 ? 0 : 2 * best.r + 1, center: best.center };
}

module.exports = { R, C, parse, hashGrid, snapshot, stageFromRows, mirrorRows, runPlan, planValues, hypercubeFails, checkComposition, range, GRIDS, measure };
