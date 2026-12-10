// #17 Randactions 2 の物理・ステージ生成・到達判定。main.js（画面）と worker.js（先回り生成）の両方で読み込む。
// DOM に触れないこと。公開するものは self.Randactions に載せる。
//
// ブロックは空・四角・菱型・ゴール・プラットフォーム（静止・移動）・水・鍵・鍵穴。値は下の定数で固定。
// COLS×ROWS（25×22）は標準の大きさで、カスタムステージは stage.cols / rows で 10〜60 × 10〜40 の大きさを持てる。
//
// 座標はステージ左上を原点とする px。自機の x, y は 32×32 の枠の左上で、見た目の ▲ は枠に 1px の余白を
// 空けた 30×30、当たり判定はそこから上・左・右を 4px 削った三角形（底辺は見た目と同じ）。
(() => {
  'use strict';

  // ---------- ステージ ----------
  const TILE = 32;
  const COLS = 25;
  const ROWS = 22;

  const EMPTY = 0;
  const BLOCK = 1;   // 四角（回）: 乗れる
  const DIAMOND = 2; // 菱型（◇）: 触れたらミス
  const GOAL = 3;    // ゴール（●）: 触れたらクリア
  const PLATFORM = 4; // プラットフォーム/静止: マスの上半分（32×16）。上から乗れて、左・右・下からは通り抜ける
  const MOVER = 5;    // プラットフォーム/移動: 盤面上は置いた位置。プレイ中は動く物体になる
  const WATER = 6;    // 水: 通り抜ける。落下が遅くなり、ジャンプが低くなる
  const KEY = 7;      // 鍵: 触れると消える
  const KEYHOLE = 8;  // 鍵穴: 残っている間は壁。すべての鍵を取ると消える
  const MAX_KEYS = 30; // 取った鍵をビットで持つので、1 ステージに置ける鍵の上限
  const PLATFORM_H = 16;
  const KEY_INSET = 4; // 鍵の当たり判定はマス中央の 24×24

  // ---------- 自機 ----------
  const TICK_MS = 1000 / 60;
  const MOVE = 4;                 // 横移動 px/tick
  const GRAVITY = 0.5;            // px/tick²
  const MAX_FALL = 10;            // 落下速度の上限 px/tick
  const JUMP_HEIGHT = 2.5 * TILE; // 押し続けたときに足元が上がる高さ（80px）
  const JUMP_RELEASE = 0.5;       // 上昇中にスペースを離したら、速度をこの割合ずつ落とす
  const JUMP_RELEASE_MIN = 1.5;
  const JUMP_BUFFER = 6;          // 跳べないときの押下を何 tick 覚えておくか（着地の直前に押した分）
  const MAX_JUMPS = 2;            // 2 段ジャンプまで。足場から落ちたときは空中で 1 回だけ

  // 当たり判定の三角形（枠の左上からの相対座標）
  const HIT_APEX_X = 16;
  const HIT_TOP = 1 + 4;
  const HIT_LEFT = 1 + 4;
  const HIT_RIGHT = 31 - 4;
  const HIT_BOTTOM = 31;

  // 押し続けたときの頂点がちょうど JUMP_HEIGHT になる初速。tick の進め方（下の step()）と同じ式で求める
  function jumpApex(speed) {
    let vy = -speed;
    let y = 0;
    for (;;) {
      vy += GRAVITY;
      if (vy >= 0) return -y;
      y += vy;
    }
  }
  const JUMP_SPEED = (() => {
    let lo = 0;
    let hi = 64;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (jumpApex(mid) <= JUMP_HEIGHT) lo = mid; else hi = mid;
    }
    return lo;
  })();

  // 水の中のジャンプは頂点がちょうど 32px になる初速。落下は 2px/tick で一定
  const WATER_JUMP_HEIGHT = TILE;
  const WATER_FALL = 2;
  const WATER_JUMP_SPEED = (() => {
    let lo = 0;
    let hi = 64;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (jumpApex(mid) <= WATER_JUMP_HEIGHT) lo = mid; else hi = mid;
    }
    return lo;
  })();

  // ---------- 乱数 ----------
  function makeRng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function newSeed() {
    const u = new Uint32Array(1);
    crypto.getRandomValues(u);
    return u[0];
  }
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  // ---------- 難易度 ----------
  // Easy は「クリアに必要なジャンプ（スペースの押下。2 段目も 1 回）の最少回数」で測る。
  // 足場のつなぎ方で狙った難しさに寄せ、到達判定（solve）で範囲に入ったものを採る（buildStage）。
  // Hard / Extreme は区間の型とその並びで難しさを作る（sectioned。MODES.hard・MODES.extreme・SECTIONS）。
  // demo はタイトルの背景に流すだけのステージ（demoStage）。
  const MODES = {
    demo: {
      plats: [5, 7],          // 経路の足場数（目標）。最小値に届かなければ作り直す
      turn: false,            // 壁に当たっても折り返さない（端から端へ）
      firstRow: [8, ROWS - 2],
      stepDy: [-2, -1, -1, 0, 0, 1, 1, 2], // 次の足場の段差（負が上）。どれも 1 段ジャンプで届く
      gap: (dy, int) => int(1, 3),
      len: [2, 4],
      firstLen: [2, 5],
      goalRise: null,         // ゴールの高さの条件なし
      goalFloat: 0,           // ゴールを 1 マス浮かせる割合
      floor: 0.5,             // 最下段の床を置く割合
      side: [4, 9],           // 寄り道の足場
      pillars: [0, 3],
      diamonds: [6, 10],
      nearPath: 0,            // 菱型を経路の空間のすぐ外に置く割合
      presses: [2, 4],        // 採る範囲
    },
    easy: {
      plats: [9, 12],
      minPlats: 8,
      turn: true,
      firstRow: [12, ROWS - 2],
      stepDy: [-3, -3, -2, -2, -1, -1, 0, 1, 2, 3, 4], // -3 は 2 段ジャンプが要る
      gap: (dy, int) => (dy <= -3 ? int(1, 2) : dy < 0 ? int(2, 3) : int(2, 4)),
      len: [1, 2],
      firstLen: [2, 3],
      goalRise: 4,            // ゴールはスタートより 4 段以上上（折り返して下に落ちるだけで届くのを防ぐ）
      goalFloat: 0.5,
      floor: 0,
      side: [4, 9],
      pillars: [0, 3],
      diamonds: [14, 22],
      nearPath: 0.6,
      presses: [6, Infinity],
    },
  };
  // Hard / Extreme は押下回数ではなく、区間の型（SECTIONS）とその並びで難しさを作る。骨組み（普通の足場のつなぎ方）は Easy と同じ。
  // 型の段階（難配置 / 癒し区間）は、型の変形ごとに難易度ごとに手で決めてある（SECTIONS の tiers。tierAt はその何文字目か）。
  // 到達判定（solveCuts）で、クリアできて難配置を飛ばせないものを採る
  const SECTIONED = {
    sectioned: true,
    firstRow: [18, ROWS - 2],         // 下の方から始めて、折り返しながら上へ積む
    firstLen: [2, 3],
    stepDy: MODES.easy.stepDy,
    gap: MODES.easy.gap,
    len: MODES.easy.len,
    links: [0, 4],                    // 区間の前にはさむ普通の足場の数（区間が置けるまで足す。入口へのジャンプとは別）
    attempts: 30,                     // 区間 1 つにつき、普通の足場のつなぎ方を何通り試すか
    floor: 0,
    side: [0, 2],                     // 寄り道の足場・柱は、区間の抜け道になりやすいので少なめにする
    pillars: [0, 1],
    diamonds: [10, 16],
    nearPath: 0.6,
    maxTries: 12,                     // 検証まで進める候補の数
    budgetMs: 20000,
  };
  MODES.hard = {
    ...SECTIONED,
    tierAt: 0,                        // SECTIONS の tiers の何文字目を見るか
    hard: [3, 5],                     // 難配置の数
    relief: [1, 2],                   // 癒し区間の数
    run: 2,                           // 難配置を続けられる数
    turnRate: 0,                      // 折り返し専用の型を狙う割合
    maxTurns: 0,                      // 折り返し専用の型の上限
    keys: 0,                          // 折り返しに置く鍵の上限
  };
  MODES.extreme = {
    ...SECTIONED,
    tierAt: 1,
    hard: [3, 5],                     // 25×22 に 4 個以上はほぼ入らない（今の型で 400 回中 1 回）。難しさは幅と続け方で出す
    relief: [1, 2],
    run: 3,
    turnRate: 0.5,                    // 0.25 では難配置のネズミ返しが 5% のステージにしか出なかった（2026-12-10）。上げると組み上がりも増える
    maxTurns: 1,
    keys: 1,                          // 鍵 1 個ごとに到達判定の状態が 2 倍ほどに増える（2 個で 1 候補 9〜10 秒）。生成時間の基準に合わせた値
  };

  // ---------- 区間の型 ----------
  // Hard / Extreme の経路に組み込む、動ける範囲を絞った地形。右向き（左から入って右へ抜ける）で書き、左向きは左右を反転して使う。
  // 記号: E 入口の足場、X 出口の足場、= ほかの四角、# 菱型、o 本体（意図した軌道が必ず通る空き。抜け道の判定に使う）、
  //       . 空けておくマス、S 着地場所（空き。テストの開始位置）、G テストのゴール位置（空き）、- 型の外（何を置いてもよい）、
  //       ~ 水、w 水で本体（今の型では使っていない）、p 静止プラットフォーム。
  // 本体の周り 8 マスは型の中に収める（型の中は keep になり、飾りの菱型が本体のすぐ横に来ない）。
  // tiers は変形ごとの段階で、Hard・Extreme の順に 1 文字ずつ（h 難配置、r 癒し区間、- 使わない）。ユーザーが遊んで決めた。
  // 目安は 3 段（Hard の癒し < Hard の難配置 = Extreme の癒し < Extreme の難配置）。水・静止プラットフォームを含む変形は Hard では使わない。
  // 実測の幅（押す時期・離す時期などを独立に ±r tick ずらしても必ずクリアできる幅 2r+1）は tests/17/section-plans.js に持つ。
  // turn の型は入った向きと逆に抜ける（折り返し専用）。
  const repeat = (ch, n) => ch.repeat(n);
  const SECTIONS = {
    // 落下→空中ジャンプ。天井の手前の縦 2 マスの菱型は、着地場所から天井を越える抜け道を塞ぐ
    drop: {
      turn: false,
      tiers: ['hh'],
      variants: [[
        '---#------',
        '--.#####.-',
        'S..ooooo..',
        'EEEEoooo.G',
        '---=oooXXX',
        '---=...#--',
      ]],
    },
    // 低い天井の小ジャンプ（隙間 g = 2, 3, 4）。足場から歩いて少し落ちてから跳ぶと隙間の行に入るので、隙間も本体にし、
    // その下の行も空けておく（隙間の下に菱型があると幅が縮む）
    hop: {
      turn: false,
      tiers: ['hh', 'hh', 'hr'],
      // g=4 は Extreme では癒し区間。隙間に深く落ちてから跳んでも抜けられるので、隙間の下をもう 1 行空けておく
      variants: [2, 3, 4].map((g) => [
        '---.' + repeat('#', g + 2) + '.-',
        '....' + repeat('o', g + 2) + '..',
        'S...' + repeat('o', g + 2) + '.G',
        'EEEE' + repeat('o', g) + 'XXXX',
        '---.' + repeat('.', g) + '.---',
        ...(g === 4 ? ['---.' + repeat('.', g) + '.---'] : []),
      ]),
    },
    // 天井付きの 2 段ジャンプ（穴 g = 1, 2, 3）。3 段上の足場の上を、頭上に 1 段空けて塞ぐ。
    // 上段の足場は天井の外へ 2 マス延ばし、次のジャンプの踏み切りにする
    capped: {
      turn: false,
      tiers: ['hh', 'hh', 'hh'],
      variants: [1, 2, 3].map((g) => [
        repeat('#', g + 7) + '--',
        '....' + repeat('o', g) + '.....',
        '....' + repeat('o', g) + '.G...',
        '....' + repeat('o', g) + 'XXXXX',
        '....' + repeat('o', g) + '.....',
        'S...' + repeat('o', g) + '.....',
        'EEEE' + repeat('.', g + 5),
      ]),
    },
    // ネズミ返し。折り返し専用で、返しの上の G から X（出口）へ跳び、逆向きへ進む。X は正規の経路の反対側の壁の上に置き、
    // 出口の足場を L の字にする。X は入口より 5 段以上高くする（4 段だと、型の外を 2 段ジャンプで登って X に届く）。
    // 入口の足場は X より 2 マス手前まで延ばす（X が型の端だと型の外から届き、入口の真上が壁だと跳び乗る空間がない）
    overhang: {
      turn: true,
      // 頭上 2 マス（Extreme の癒し区間。平均の難しさが上がったので難配置から下げた）、頭上 1 マス、頭上 2 マスで先端が菱型
      tiers: ['-r', '-h', '-h'],
      variants: [
        [
          '........',
          '..X.....',
          '..=G....',
          '..===...',
          '........',
          '..S.....',
          'EEEE....',
          '........',
        ],
        // 壁は四角だけで作る（四角の上に菱型を重ねると、菱型の脇の四角の角に立てて X へ届く）
        [
          '........',
          '..X.....',
          '..=.....',
          '..=Goo..',
          '..===o..',
          'S...oo..',
          'EEEE....',
          '........',
        ],
        // 返しの先端を菱型にして、寄りかかれなくしたもの
        [
          '.........',
          '..X......',
          '..=G.oo..',
          '..===#o..',
          '.....oo..',
          '...S.oo..',
          'EEEEE....',
          '.........',
        ],
      ],
    },
    // 広めの菱型ゲート（開口 3 段・穴 3、開口 3 段・穴 4、開口 4 段・穴 4）。ゲートは穴の中央の 2 列
    gate: {
      turn: false,
      tiers: ['r-', 'r-', 'r-'],
      variants: [[3, 3], [3, 4], [4, 4]].map(([open, pit]) => {
        const w = 6 + pit;
        const gc = 3 + Math.floor((pit - 2) / 2);
        const row = (f) => Array.from({ length: w }, (_, c) => f(c)).join('');
        const gate = (c) => c === gc || c === gc + 1;
        return [
          row((c) => (gate(c) ? '#' : '-')),
          ...Array.from({ length: open }, () => repeat('.', w)),
          row((c) => (c === 0 ? 'S' : gate(c) ? '#' : c === w - 2 ? 'G' : '.')),
          'EEE' + repeat('.', pit) + 'XXX',
        ];
      }),
    },
    // 天井まで 2 段空けた小ジャンプ（隙間 g = 3, 4）。hop と同じく隙間の下の行も空けておく
    roomy: {
      turn: false,
      tiers: ['r-', 'r-'],
      // g=4 は、hop の g=4 と同じく、隙間の下をもう 1 行空けておく
      variants: [3, 4].map((g) => [
        '----' + repeat('#', g + 2) + '--',
        '....' + repeat('.', g + 2) + '..',
        '....' + repeat('.', g + 2) + '..',
        'S...' + repeat('.', g + 2) + '.G',
        'EEEE' + repeat('.', g) + 'XXXX',
        '---.' + repeat('.', g) + '.---',
        ...(g === 4 ? ['---.' + repeat('.', g) + '.---'] : []),
      ]),
    },
    // 低い天井の下で、1 マスの足場を挟んだ穴（1 マスと 1 マス、1 マスと 2 マス）を小ジャンプ 2 回で越える
    skip: {
      turn: false,
      tiers: ['hh', 'hh'],
      variants: [1, 2].map((b) => [
        '---.' + repeat('#', b + 5) + '.-',
        '....' + repeat('o', b + 5) + '..',
        'S...' + repeat('o', b + 5) + '.G',
        'EEEEo==' + repeat('o', b) + 'XXXX',
        '---.' + repeat('.', b + 4) + '---',
      ]),
    },
    // 菱型の天井にあいた 3 マスの穴を、2 段ジャンプで斜めに抜けて上の足場へ（Hard には難しすぎる）
    hole: {
      turn: false,
      tiers: ['-h'],
      // 穴を抜ける軌道は天井の 4 段上まで届くので、上を 4 行空けておく。入口の足場は天井の手前へ延ばし、跳び乗る空間を空ける
      variants: [[
        '...-..........-',
        '...-..........-',
        '...-..........-',
        '...-.........G-',
        '...###ooo##XXXX',
        'S.....ooo......',
        'EEEEEE.........',
      ]],
    },
    // 低い天井の下で、1 段下がった足場に降りてから小ジャンプで出口へ上がる
    notch: {
      turn: false,
      tiers: ['hr'],
      variants: [[
        '--.##########-',
        '...oooooooo...',
        'S..oooooooo..G',
        'EEEEoooooooXXX',
        '---=ooo==oo=--',
        '---=.......=--',
      ]],
    },
    // 天井の下で、1 マスの柱を踏み台にして 2 回跳ぶ（柱の上では止まらない）
    pillar: {
      turn: false,
      tiers: ['hr'],
      variants: [[
        '---.##########.-',
        '....oooooooooo..',
        '....oooooooooo..',
        'S...oooooooooo.G',
        'EEEEoo=ooo=oXXXX',
        '---...........--',
      ]],
    },
    // 菱型の天井にあいた 2 マスの穴を、1 回のジャンプで抜けて上の足場へ
    window: {
      turn: false,
      tiers: ['-r'],
      // 入口の足場は天井の手前へ延ばし、跳び乗る空間を空ける
      variants: [[
        '...-........-',
        '...-.......G-',
        '...###..#XXXX',
        'S...........-',
        'EEEEEE.......',
      ]],
    },
    // 段違いの天井の下で、1 段ずつ 2 回上がる
    stairs: {
      turn: false,
      tiers: ['r-'],
      variants: [[
        '------########',
        '--####........',
        '..............',
        '.............G',
        'S.........XXXX',
        'EEEE..==......',
        '---....---....',
      ]],
    },
    // 低い天井の下の穴の途中に水の柱（入口から 3・2・4 マス）。水で落ちるのを遅らせ、2 回目のジャンプで 1 段上の出口へ
    column: {
      turn: false,
      tiers: ['-h', '-h', '-h'],
      variants: [[3, 3], [2, 3], [4, 3]].map(([a, b]) => {
        const n = a + 1 + b;
        const mid = (fill) => repeat(fill, a) + '~' + repeat(fill, b);
        return [
          '---.' + repeat('#', n) + '.---',
          '....' + repeat('o', n) + '....',
          '....' + repeat('o', n) + '...G',
          'S...' + mid('o') + 'XXXX',
          'EEEE' + mid('o') + '.---',
          '---.' + mid('o') + '.---',
          '---.' + mid('.') + '.---',
          '---.' + repeat('.', n) + '.---',
        ];
      }),
    },
    // 低い天井の下の穴の途中に静止プラットフォーム。小ジャンプで乗り、もう一度跳んで 1 段上の出口へ
    perch: {
      turn: false,
      tiers: ['-r'],
      variants: [[
        '---.######.---',
        '..............',
        '.............G',
        'S.....p...XXXX',
        'EEEE.......---',
        '---........---',
        '---........---',
        '---........---',
      ]],
    },
    // 低い天井の下の穴の途中に水の柱（入口から 3 マス、出口まで 3・4 マス）。水で落ちるのを遅らせ、1 段下の出口へ
    float: {
      turn: false,
      tiers: ['-r', '-r'],
      variants: [3, 4].map((b) => {
        const n = 4 + b;
        const mid = repeat('.', 3) + '~' + repeat('.', b);
        return [
          '---.' + repeat('#', n) + '.---',
          '....' + repeat('.', n) + '....',
          '....' + repeat('.', n) + '....',
          'S...' + mid + '....',
          'EEEE' + mid + '...G',
          '---.' + mid + 'XXXX',
          '---.' + mid + '.---',
          '---.' + repeat('.', n) + '.---',
          '---.' + repeat('.', n) + '.---',
        ];
      }),
    },
    // 低い天井の下で、静止プラットフォームから水の柱を越えて 1 段上の出口へ
    hops: {
      turn: false,
      tiers: ['-r'],
      variants: [[
        '---.########.---',
        '................',
        '...............G',
        'S.....p..~..XXXX',
        'EEEE.....~...---',
        '---......~...---',
        '---......~...---',
        '---..........---',
      ]],
    },
    // 菱型の壁（高さ 3・4、幅 2）を跳び越える。真上に跳んでから前へ動くと越えやすい
    wall: {
      turn: false,
      tiers: ['r-', 'hr'],
      variants: [3, 4].map((h) => [
        '......',
        h === 3 ? '......' : '..oo..',
        h === 3 ? '......' : '..oo..',
        ...Array.from({ length: h - 1 }, () => '..##..'),
        'S.##.G',
        'EE..XX',
        '--..--',
      ]),
    },
    // 上下の菱型の間の隙間（高さ 3・2）を抜ける。高さ 2 は小ジャンプが要る
    slit: {
      turn: false,
      tiers: ['hr', '-h'],
      variants: [3, 2].map((g) => [
        '------',
        ...Array.from({ length: 4 - g }, () => '..##..'),
        ...Array.from({ length: g }, () => '..oo..'),
        'S.##.G',
        'EE..XX',
        '--..--',
      ]),
    },
    // 菱型の天井の下の静止プラットフォーム（3・4・5 枚）を渡る
    skywalk: {
      turn: false,
      tiers: ['-h', '-h', '-h'],
      variants: [3, 4, 5].map((n) => [
        '..' + repeat('#', n + 2) + '..',
        '..o' + repeat('p', n) + 'o..',
        '..' + repeat('o', n + 2) + '..',
        '..' + repeat('o', n + 2) + '..',
        'S.' + repeat('#', n + 2) + '.G',
        'EE' + repeat('.', n + 2) + 'XX',
        '--' + repeat('.', n + 2) + '--',
      ]),
    },
    // 菱型の柱の下の V 字の窪みへ降り、底の四角から斜めに抜ける
    vjump: {
      turn: false,
      tiers: ['-h'],
      variants: [[
        '.........',
        '...###...',
        '...###...',
        '....#....',
        'S.oo#oo.G',
        'EE.ooo.XX',
        '--#ooo#--',
        '--#.=.#--',
      ]],
    },
    // 左右の壁の間を、交互にあいた穴から 3 段登る（四角だけ・静止プラットフォームをすり抜けて乗るもの）。
    // 入口は左下で、入った向きのまま右上へ抜ける。入口の足場は壁の手前へ延ばし、跳び乗る空間を空ける。
    // 最後の段は型の上端より高く跳ぶので、上を 1 行空けておく
    rise: {
      turn: false,
      tiers: ['r-', '-r'],
      variants: [
        [
          '--.....',
          '--#....',
          '--=...G',
          '--=.#XX',
          '--=...=',
          '--=...=',
          '--==#.=',
          '--=...=',
          '..=...=',
          '..=.#==',
          '.......',
          '..S....',
          'EEEEEE.',
        ],
        [
          '--......',
          '--#.....',
          '--=#...G',
          '--=..pXX',
          '--=..#=-',
          '--=p..=-',
          '..=#..=-',
          '..=..p=-',
          '.....#.-',
          '..S....-',
          'EEEEEE.-',
        ],
      ],
    },
  };

  // 型の行を dir の向きにそろえ、入口・出口の足場、着地場所、テストのゴールの位置（型の中の座標）を求める
  function sectionShape(rows, dir) {
    const oriented = dir < 0 ? rows.map((line) => [...line].reverse().join('')) : rows.slice();
    const shape = { w: oriented[0].length, h: oriented.length, rows: oriented, entry: null, exit: null, start: null, goal: null };
    oriented.forEach((line, r) => [...line].forEach((ch, c) => {
      if (ch === 'E' || ch === 'X') {
        const k = ch === 'E' ? 'entry' : 'exit';
        if (shape[k]) shape[k].len++; else shape[k] = { c, r, len: 1 };
      } else if (ch === 'S') shape.start = { c, r };
      else if (ch === 'G') shape.goal = { c, r };
    }));
    return shape;
  }

  // 型 kind の変形のうち、難易度 m で段階 tier になるものの添字
  function variantsFor(kind, tier, m) {
    const mark = tier === 'hard' ? 'h' : 'r';
    const out = [];
    SECTIONS[kind].tiers.forEach((t, i) => { if (t[m.tierAt] === mark) out.push(i); });
    return out;
  }

  // 区間の並びを決める。難配置は m.run 個までしか続けず、癒し区間は続けず、最後は難配置にし、同じ種類は続けない。
  // 折り返し専用の型は含めない（buildSections が折り返すときに差し込む）
  function planSections(rng, m) {
    const int = (a, b) => a + Math.floor(rng() * (b - a + 1));
    const kindsOf = (tier) => Object.keys(SECTIONS).filter((k) => !SECTIONS[k].turn && variantsFor(k, tier, m).length > 0);
    const relief = int(m.relief[0], m.relief[1]);
    // 難配置は m.run 個までしか続けられないので、並べられる数は癒し区間の数で決まる
    const hard = int(m.hard[0], Math.min(m.hard[1], m.run * (relief + 1)));
    const ok = (t) => t[t.length - 1] === 'hard' && t.every((x, i) =>
      !(x === 'relief' && t[i - 1] === 'relief') && !(i >= m.run && t.slice(i - m.run, i + 1).every((y) => y === 'hard')));
    // 段階の並びを引き、種類を割り当てる。直前と同じ種類を除くと候補が残らなければ引き直す
    // （100 回で作れなければ、同じ種類を続けてよいことにする）
    for (let attempt = 0; ; attempt++) {
      let tiers;
      do {
        tiers = [...Array(hard).fill('hard'), ...Array(relief).fill('relief')];
        for (let i = tiers.length - 1; i > 0; i--) {
          const j = int(0, i);
          [tiers[i], tiers[j]] = [tiers[j], tiers[i]];
        }
      } while (!ok(tiers));
      let prev = null;
      const plan = [];
      for (const tier of tiers) {
        let kinds = kindsOf(tier).filter((k) => k !== prev);
        if (!kinds.length) {
          if (attempt < 100) break;
          kinds = kindsOf(tier);
        }
        prev = kinds[int(0, kinds.length - 1)];
        plan.push({ tier, kind: prev });
      }
      if (plan.length === tiers.length) return plan;
    }
  }

  // ---------- ステージ生成 ----------
  // 1. 足場を左右へ順につなぐ「経路」を作り、最初の足場に自機、最後の足場にゴールを置く。
  //    足場の間隔は 2 段ジャンプで届く範囲にとり、跳ぶのに使う空間は keep に印を付けて空けておく。
  // 2. keep 以外の場所に、寄り道の足場・最下段の床・柱と菱型をばらまく（decorate）。
  // 形の条件（足場数・ゴールの高さ）を満たさなければ null を返す。クリアできるかは solve で確かめる。
  const HEADROOM = 3; // 経路の足場の上に空けておく段数
  const ARC = 4;      // 足場から足場へ移るとき、高い方の足場よりさらに上に空けておく段数

  // 盤面・keep・経路の足場の一覧と、それを扱う道具をまとめたもの。buildStage と buildSections が使う
  function makeBuilder(rng) {
    const int = (a, b) => a + Math.floor(rng() * (b - a + 1));
    const pick = (list) => list[int(0, list.length - 1)];
    const grid = new Uint8Array(COLS * ROWS);
    const keep = new Uint8Array(COLS * ROWS);
    const plats = [];    // 経路の足場
    const sections = []; // 置いた区間（Hard / Extreme だけが使う）
    const turns = [];    // 経路が向きを変えた場所 { c, r（鍵を置くマス）, section（折り返し専用の型の出口なら、その区間） }
    const inside = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
    const free = (c, r) => inside(c, r) && grid[r * COLS + c] === EMPTY && !keep[r * COLS + c];
    const rowFree = (c, r, len) => {
      for (let i = 0; i < len; i++) if (!free(c + i, r)) return false;
      return true;
    };
    const eachCell = (c0, r0, c1, r1, fn) => {
      for (let r = Math.max(0, r0); r <= Math.min(ROWS - 1, r1); r++) {
        for (let c = Math.max(0, c0); c <= Math.min(COLS - 1, c1); c++) {
          if (fn(r * COLS + c) === false) return false;
        }
      }
      return true;
    };
    const mark = (z) => eachCell(z[0], z[1], z[2], z[3], (i) => { keep[i] = 1; });
    // z の中に空きでないマスがあるか。経路を作る時点の Easy / Hard の盤面には四角しかないので、
    // 四角があるかを見るのと同じ結果になる。Hard / Extreme では区間の型の菱型も避ける
    const occupied = (z) => !eachCell(z[0], z[1], z[2], z[3], (i) => grid[i] === EMPTY);
    const fillRow = (c, r, len) => {
      for (let i = 0; i < len; i++) grid[r * COLS + c + i] = BLOCK;
    };
    const addPlat = (p) => {
      fillRow(p.c, p.r, p.len);
      mark([p.c, p.r - HEADROOM, p.c + p.len - 1, p.r - 1]);
      plats.push(p);
    };

    // 足場 p から足場 n へ跳ぶときに空けておく場所
    const linkZones = (p, n) => {
      const left = p.c < n.c ? p : n;
      const right = p.c < n.c ? n : p;
      const lower = n.r > p.r ? n : p;
      const top = Math.min(p.r, n.r);
      return [
        [left.c + left.len - 1, top - ARC, right.c, top - 1],         // 跳んで通る上空
        [left.c + left.len, top, right.c - 1, lower.r - 1],           // 足場の間
        [lower.c, top, lower.c + lower.len - 1, lower.r - 1],         // 低い方の足場の上
      ];
    };

    // 足場 p の dir の向きに、次の足場の置き場所を探す
    const nextPlat = (p, dir, m, stepDy = m.stepDy) => {
      for (let t = 0; t < 40; t++) {
        const dy = pick(stepDy);
        const gap = m.gap(dy, int);
        const len = int(m.len[0], m.len[1]);
        const n = { c: dir > 0 ? p.c + p.len + gap : p.c - gap - len, r: p.r + dy, len };
        if (n.c < 0 || n.c + n.len > COLS || n.r < HEADROOM + 1 || n.r > ROWS - 1) continue;
        if (!rowFree(n.c, n.r, n.len) || occupied([n.c, n.r - HEADROOM, n.c + n.len - 1, n.r - 1])) continue;
        const zones = linkZones(p, n);
        if (zones.some(occupied)) continue;
        return { plat: n, zones };
      }
      return null;
    };

    // 区間の型 kind の変形 variant を段階 tier として、足場 prev から dir の向きへ普通のジャンプ 1 回で入口の足場に乗れる場所に置く。
    // 型の四角・菱型・水・静止プラットフォームは空いた（keep でない）マスに、型の空きは空いたマスに置く。跳ぶ空間（linkZones）に何もないことも確かめる。
    // 置けたら型の中（'-' 以外）を keep にし、{ section, exit（出口の足場）, dir（抜ける向き） } を返す
    const placeSection = (prev, dir, kind, variant, m, tier) => {
      const def = SECTIONS[kind];
      const shape = sectionShape(def.variants[variant], dir);
      const { entry, exit } = shape;
      const solidOf = { E: BLOCK, X: BLOCK, '=': BLOCK, '#': DIAMOND, '~': WATER, w: WATER, p: PLATFORM };
      const local = []; // 型の中のマス [列, 行, 記号]
      shape.rows.forEach((line, r) => [...line].forEach((ch, c) => { if (ch !== '-') local.push([c, r, ch]); }));
      for (let t = 0; t < 40; t++) {
        const dy = pick(m.stepDy);
        const gap = m.gap(dy, int);
        const er = prev.r + dy;
        // 入口の足場の手前側の端を、prev から gap マス先にそろえる
        const oc = (dir > 0 ? prev.c + prev.len + gap : prev.c - gap - 1) - (dir > 0 ? entry.c : entry.c + entry.len - 1);
        const or = er - entry.r;
        if (or + exit.r < HEADROOM + 1) continue;
        const solids = new Set();
        const fits = local.every(([c, r, ch]) => {
          if (!inside(oc + c, or + r)) return false;
          const i = (or + r) * COLS + oc + c;
          if (!(ch in solidOf)) return grid[i] === EMPTY;
          solids.add(i);
          return free(oc + c, or + r);
        });
        if (!fits) continue;
        const zones = linkZones(prev, { c: oc + entry.c, r: er, len: entry.len });
        if (zones.some((z) => occupied(z) || !eachCell(z[0], z[1], z[2], z[3], (i) => !solids.has(i)))) continue;
        const body = [];
        const cells = [];
        for (const [c, r, ch] of local) {
          const i = (or + r) * COLS + oc + c;
          if (ch in solidOf) grid[i] = solidOf[ch];
          if (ch === 'o' || ch === 'w') body.push(i);
          keep[i] = 1;
          cells.push(i);
        }
        zones.forEach(mark);
        const exitDir = def.turn ? -dir : dir;
        const section = {
          kind, tier, variant, dir, exitDir, c: oc, r: or, w: shape.w, h: shape.h,
          exit: { c: oc + exit.c, r: or + exit.r, len: exit.len }, body, cells,
        };
        sections.push(section);
        return { section, exit: section.exit, dir: exitDir };
      }
      return null;
    };

    // 途中まで作った状態を覚えておき、うまくいかなかったら戻す
    const snapshot = () => ({ grid: grid.slice(), keep: keep.slice(), plats: plats.length, sections: sections.length, turns: turns.length });
    const restore = (s) => {
      grid.set(s.grid);
      keep.set(s.keep);
      plats.length = s.plats;
      turns.length = s.turns;
      sections.length = s.sections;
    };

    return {
      rng, grid, keep, plats, sections, turns,
      int, pick, inside, free, rowFree, eachCell, mark, occupied, fillRow, addPlat,
      linkZones, nextPlat, placeSection, snapshot, restore,
    };
  }

  // keep 以外の場所に、最下段の床・寄り道の足場・柱・菱型を置く
  function decorate(b, m) {
    const { rng, grid, keep, int, pick, inside, free, rowFree, fillRow } = b;

    // --- 最下段の床（穴あき） ---
    if (rng() < m.floor) {
      for (let c = int(0, 3); c < COLS;) {
        const run = int(2, 6);
        for (let i = 0; i < run; i++) if (free(c + i, ROWS - 1)) grid[(ROWS - 1) * COLS + c + i] = BLOCK;
        c += run + int(2, 5);
      }
    }

    // --- 寄り道の足場 ---
    for (let n = int(m.side[0], m.side[1]); n > 0; n--) {
      for (let t = 0; t < 30; t++) {
        const len = int(1, 5);
        const r = int(2, ROWS - 2);
        const c = int(0, COLS - len);
        if (rowFree(c, r, len)) { fillRow(c, r, len); break; }
      }
    }

    // --- 柱 ---
    for (let n = int(m.pillars[0], m.pillars[1]); n > 0; n--) {
      for (let t = 0; t < 30; t++) {
        const h = int(2, 4);
        const c = int(0, COLS - 1);
        const r = int(2, ROWS - h);
        let ok = true;
        for (let i = 0; i < h && ok; i++) ok = free(c, r + i);
        if (!ok) continue;
        for (let i = 0; i < h; i++) grid[(r + i) * COLS + c] = BLOCK;
        break;
      }
    }

    // --- 菱型 ---
    // nearPath の割合だけ経路の空間（keep）のすぐ外（上下左右が keep のマス）に置く。
    // 残りはブロックの上下に多めに、あとは宙に。keep の中には置かないので、経路どおりに進める状態は保つ
    const blocks = [];
    const near = [];
    grid.forEach((v, i) => {
      if (v === BLOCK) blocks.push(i);
      const c = i % COLS;
      const r = (i - c) / COLS;
      if (free(c, r) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => inside(c + dc, r + dr) && keep[(r + dr) * COLS + c + dc])) {
        near.push(i);
      }
    });
    for (let n = int(m.diamonds[0], m.diamonds[1]); n > 0; n--) {
      for (let t = 0; t < 40; t++) {
        let c;
        let r;
        if (near.length && rng() < m.nearPath) {
          const k = pick(near);
          c = k % COLS;
          r = (k - c) / COLS;
        } else {
          const v = rng();
          if (v < 0.75) {
            const bi = pick(blocks);
            c = bi % COLS;
            r = Math.floor(bi / COLS) + (v < 0.55 ? -1 : 1);
          } else {
            c = int(0, COLS - 1);
            r = int(1, ROWS - 1);
          }
        }
        if (!free(c, r)) continue;
        grid[r * COLS + c] = DIAMOND;
        break;
      }
    }
  }

  function buildStage(rng, m) {
    const b = makeBuilder(rng);
    const { grid, int, plats } = b;

    // --- 経路 ---
    const len0 = int(m.firstLen[0], m.firstLen[1]);
    const fromLeft = rng() < 0.5;
    const first = {
      c: fromLeft ? int(0, 3) : int(COLS - len0 - 3, COLS - len0),
      r: int(m.firstRow[0], m.firstRow[1]),
      len: len0,
    };
    b.addPlat(first);
    let dir = fromLeft ? 1 : -1;
    const want = int(m.plats[0], m.plats[1]);
    // 壁に当たるなどして進めなくなったら、折り返せる難易度なら向きを変える。どちらにも進めなければ打ち切り
    for (let fails = 0; plats.length < want && fails < (m.turn ? 2 : 1);) {
      const step = b.nextPlat(plats[plats.length - 1], dir, m);
      if (!step) { dir = -dir; fails++; continue; }
      fails = 0;
      step.zones.forEach(b.mark);
      b.addPlat(step.plat);
    }
    if (plats.length < (m.minPlats || m.plats[0])) return null;

    const last = plats[plats.length - 1];
    const start = { c: first.c + int(0, first.len - 1), r: first.r - 1 };
    const goal = { c: last.c + int(0, last.len - 1), r: last.r - (rng() < m.goalFloat ? 2 : 1) };
    if (m.goalRise != null && start.r - goal.r < m.goalRise) return null;
    grid[goal.r * COLS + goal.c] = GOAL;
    b.mark([start.c - 2, start.r - 2, start.c + 2, start.r]); // 開始直後に菱型が触れないように

    decorate(b, m);
    return { cols: COLS, rows: ROWS, grid, start, goal };
  }

  // Hard / Extreme の経路。planSections の並びどおりに区間を置き、区間と区間の間は普通の足場でつなぐ。
  // 並びの途中で置けなくなったら、最後に置いた難配置まで戻す。難配置・癒し区間が最低数に届かなければ null を返す。
  // 抜け道がないかは solveCuts で確かめる
  function buildSections(rng, m) {
    const b = makeBuilder(rng);
    const { grid, keep, int } = b;
    const plan = planSections(rng, m);
    const wantTurn = rng() < m.turnRate;
    const turnKinds = (tier) => Object.keys(SECTIONS).filter((k) => SECTIONS[k].turn && variantsFor(k, tier, m).length > 0);

    const len0 = int(m.firstLen[0], m.firstLen[1]);
    const fromLeft = rng() < 0.5;
    const first = {
      c: fromLeft ? int(0, 3) : int(COLS - len0 - 3, COLS - len0),
      r: int(m.firstRow[0], m.firstRow[1]),
      len: len0,
    };
    b.addPlat(first);

    const shuffled = (list) => {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(0, i);
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    };
    // 種類 kind のうち段階 tier になる変形を、シャッフルした順に試す
    const tryKind = (p, dir, kind, tier) => {
      for (const v of shuffled(variantsFor(kind, tier, m))) {
        const placed = b.placeSection(p, dir, kind, v, m, tier);
        if (placed) return placed;
      }
      return null;
    };

    // 区間の型を置く場所は、直前の区間の出口から普通の足場を 0〜links[1] 個つないだ先で探す。
    // 足場は Easy と同じように進め、壁に当たったら折り返す。区間はその足場から前にも後ろにも試す（後ろは折り返し）。
    // 1 通りのつなぎ方で置けなければ、つなぎ方を変えて attempts 回まで試す
    const tryItem = (item, start, dir0) => {
      let p = start;
      let d = dir0;
      for (let links = 0; ; links++) {
        if (links >= m.links[0]) {
          for (const dd of [d, -d]) {
            const placed = tryKind(p, dd, item.kind, item.tier);
            if (placed) {
              if (dd !== d) b.turns.push(turnAt(p, d)); // 後ろ向きに置いた = p で折り返した
              return placed;
            }
            // 次の区間が置けないときは、代わりに同じ段階の折り返し専用の型を試す（maxTurns 回まで）
            if (dd === d && wantTurn && turnsUsed < m.maxTurns) {
              for (const kind of shuffled(turnKinds(item.tier))) {
                const turn = tryKind(p, d, kind, item.tier);
                if (turn) {
                  turnsUsed++;
                  const { section, exit } = turn;
                  b.turns.push({ ...turnAt(exit, section.dir), section });
                  return turn;
                }
              }
            }
          }
        }
        if (links >= m.links[1]) return null;
        let st = b.nextPlat(p, d, m);
        if (!st) {
          b.turns.push(turnAt(p, d)); // 壁に当たって p で折り返した
          d = -d;
          st = b.nextPlat(p, d, m);
        }
        if (!st) return null;
        st.zones.forEach(b.mark);
        b.addPlat(st.plat);
        p = st.plat;
      }
    };
    // dir の向きに進んできて、足場 p で向きを変えるときに鍵を置くマス（来た向きの側の端の 1 つ上）
    const turnAt = (p, dir) => ({ c: dir > 0 ? p.c + p.len - 1 : p.c, r: p.r - 1 });

    let dir = fromLeft ? 1 : -1;
    let prev = first;
    let turnsUsed = 0;
    let lastHard = null; // 最後に難配置を置いた直後の状態
    const kindsOf = (tier) => Object.keys(SECTIONS).filter((k) => !SECTIONS[k].turn && variantsFor(k, tier, m).length > 0);
    for (let idx = 0; idx < plan.length; idx++) {
      const item = plan[idx];
      const snap = b.snapshot();
      let placed = null;
      const tryKindOf = (it) => {
        for (let t = 0; t < m.attempts && !placed; t++) {
          b.restore(snap);
          placed = tryItem(it, prev, dir);
        }
      };
      tryKindOf(item);
      // 置けなければ、同じ段階の別の種類で試す（直前に置いた種類・次に置く種類とは違うもの）。大きい型が場所に入らないことが多い
      const before = b.sections.length ? b.sections[b.sections.length - 1].kind : null;
      const after = plan[idx + 1] ? plan[idx + 1].kind : null;
      for (const kind of shuffled(kindsOf(item.tier))) {
        if (placed) break;
        if (kind !== item.kind && kind !== before && kind !== after) tryKindOf({ ...item, kind });
      }
      if (!placed) { // それでも置けなければ打ち切る
        b.restore(snap);
        break;
      }
      prev = placed.exit;
      dir = placed.dir;
      if (placed.section.tier === 'hard') lastHard = b.snapshot();
    }
    if (!lastHard) return null;
    b.restore(lastHard); // 最後が癒し区間にならないように
    const sections = b.sections;
    const hard = sections.filter((s) => s.tier === 'hard').length;
    if (hard < m.hard[0] || sections.length - hard < m.relief[0]) return null;

    // ゴールは最後の区間の出口の足場の、抜ける向きの端の上
    const last = sections[sections.length - 1];
    const goal = { c: last.exitDir > 0 ? last.exit.c + last.exit.len - 1 : last.exit.c, r: last.exit.r - 1 };
    if (grid[goal.r * COLS + goal.c] !== EMPTY) return null; // ネズミ返しの出口の上は型の外なので、ふさがっていることがある
    grid[goal.r * COLS + goal.c] = GOAL;
    const start = { c: first.c + int(0, first.len - 1), r: first.r - 1 };
    b.mark([start.c - 2, start.r - 2, start.c + 2, start.r]); // 開始直後に菱型が触れないように

    // 鍵（チェックポイント）。折り返した場所に m.keys 個まで置き、すべて取るまでゴールに触れられないよう鍵穴で囲む。
    // 最後の区間が折り返し専用の型なら、その出口はゴールの足場なので数えない
    const seen = new Set();
    const turns = b.turns.filter((t) => {
      const i = t.r * COLS + t.c;
      if (t.section === last || seen.has(i)) return false;
      seen.add(i);
      return true;
    }).map(({ c, r }) => ({ c, r }));
    let keys = 0;
    for (const t of shuffled(turns)) {
      if (keys >= m.keys) break;
      const i = t.r * COLS + t.c;
      if (!b.inside(t.c, t.r) || grid[i] !== EMPTY) continue;
      grid[i] = KEY;
      b.mark([t.c, t.r, t.c, t.r]);
      keys++;
    }
    if (keys > 0) {
      // 鍵穴で埋められない水・静止プラットフォームがゴールの隣にあると、鍵を残したまま触れられる。
      // 最後の区間より前の区間の空きに鍵穴が入ると、その型の形が変わる。どちらも候補ごと捨てる
      const earlier = new Set(sections.slice(0, -1).flatMap((s) => s.cells));
      const ok = b.eachCell(goal.c - 1, goal.r - 1, goal.c + 1, goal.r + 1, (i) =>
        grid[i] !== WATER && grid[i] !== PLATFORM && !(grid[i] === EMPTY && earlier.has(i)));
      if (!ok) return null;
      b.eachCell(goal.c - 1, goal.r - 1, goal.c + 1, goal.r + 1, (i) => {
        if (grid[i] === EMPTY) {
          grid[i] = KEYHOLE;
          keep[i] = 1;
        }
      });
    }

    decorate(b, m);
    return { cols: COLS, rows: ROWS, grid, start, goal, sections, turns };
  }

  // 生成が続けて失敗したとき用（実際にはまず使われない）
  function fallbackStage() {
    const grid = new Uint8Array(COLS * ROWS);
    const r = ROWS - 4;
    for (let c = 0; c < COLS; c++) if (c % 8 < 6) grid[r * COLS + c] = BLOCK;
    const start = { c: 1, r: r - 1 };
    const goal = { c: COLS - 2, r: r - 1 };
    grid[goal.r * COLS + goal.c] = GOAL;
    return { cols: COLS, rows: ROWS, grid, start, goal };
  }

  // ---------- 当たり判定 ----------
  // 凸多角形どうしの分離軸判定。辺が触れているだけなら重なりとみなさない
  const EPS = 1e-6;
  function separates(a, b) {
    for (let i = 0; i < a.length; i += 2) {
      const j = (i + 2) % a.length;
      const nx = a[i + 1] - a[j + 1];
      const ny = a[j] - a[i];
      let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity;
      for (let k = 0; k < a.length; k += 2) {
        const d = a[k] * nx + a[k + 1] * ny;
        if (d < aMin) aMin = d;
        if (d > aMax) aMax = d;
      }
      for (let k = 0; k < b.length; k += 2) {
        const d = b[k] * nx + b[k + 1] * ny;
        if (d < bMin) bMin = d;
        if (d > bMax) bMax = d;
      }
      if (aMax <= bMin + EPS || bMax <= aMin + EPS) return true;
    }
    return false;
  }
  const overlaps = (a, b) => !separates(a, b) && !separates(b, a);

  const hitbox = (x, y) => [x + HIT_APEX_X, y + HIT_TOP, x + HIT_RIGHT, y + HIT_BOTTOM, x + HIT_LEFT, y + HIT_BOTTOM];
  const squareAt = (c, r) => {
    const x = c * TILE, y = r * TILE;
    return [x, y, x + TILE, y, x + TILE, y + TILE, x, y + TILE];
  };
  const diamondAt = (c, r) => {
    const x = c * TILE, y = r * TILE, h = TILE / 2;
    return [x + h, y, x + TILE, y + h, x + h, y + TILE, x, y + h];
  };

  // 自機の当たり判定の外接矩形にかかるマスを順に fn(マスの値, 列, 行) に渡す。fn が値を返したらそれを返す
  function scanTiles(stage, x, y, fn) {
    const { cols, rows, grid } = stage;
    const c0 = Math.max(0, Math.floor((x + HIT_LEFT) / TILE));
    const c1 = Math.min(cols - 1, Math.floor((x + HIT_RIGHT) / TILE));
    const r0 = Math.max(0, Math.floor((y + HIT_TOP) / TILE));
    const r1 = Math.min(rows - 1, Math.floor((y + HIT_BOTTOM) / TILE));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const v = grid[r * cols + c];
        if (v !== EMPTY) {
          const out = fn(v, c, r);
          if (out) return out;
        }
      }
    }
    return null;
  }

  // その位置で壁（四角ブロック・残っている鍵穴）か、ステージの左右・上の端にめり込むか（下の端は抜けられる）
  function collides(stage, p, x, y) {
    if (x + HIT_LEFT < 0 || x + HIT_RIGHT > stage.cols * TILE || y + HIT_TOP < 0) return true;
    const tri = hitbox(x, y);
    return !!scanTiles(stage, x, y, (v, c, r) => (v === BLOCK || (v === KEYHOLE && !p.open)) && overlaps(tri, squareAt(c, r)));
  }

  // KEY のマスの番号（行優先の昇順）。取った鍵のビットはこの添字。stage.keys に覚えておく
  function keysOf(stage) {
    if (stage.keys) return stage.keys;
    const keys = [];
    const { grid } = stage;
    for (let i = 0; i < grid.length; i++) if (grid[i] === KEY) keys.push(i);
    stage.keys = keys;
    return keys;
  }

  // 足場・水・鍵・鍵穴・動く足場のどれかがあるか。stage.special に覚えておく（なければ step はそれらの判定を飛ばす）
  function hasSpecial(stage) {
    if (stage.special !== undefined) return stage.special;
    let sp = !!(stage.movers && stage.movers.length);
    const { grid } = stage;
    for (let i = 0; !sp && i < grid.length; i++) {
      const v = grid[i];
      sp = v === PLATFORM || v === WATER || v === KEY || v === KEYHOLE;
    }
    stage.special = sp;
    return sp;
  }

  // 鍵に触れたらビットを立て、すべて取ったら鍵穴を消す
  function takeKey(stage, p, cell) {
    const keys = keysOf(stage);
    p.got |= 1 << keys.indexOf(cell);
    if (p.got === (1 << keys.length) - 1) p.open = true;
  }

  // ---------- プラットフォーム・水 ----------
  // 足場の上面にのる判定は landTop にまとめる（置いた足場と、mv の位置にある動く足場の両方を見る）。
  // 足元が from から to へ（下向きに）動くとき、またぐ上面の y を返す。なければ -1
  function landTop(stage, mv, x, from, to) {
    if (!hasSpecial(stage)) return -1;
    const left = x + HIT_LEFT;
    const right = x + HIT_RIGHT;
    if (mv && mv.length) {
      const ms = stage.movers;
      for (let i = 0; i < ms.length; i++) {
        const mTop = ms[i].r * TILE;
        if (mTop >= from - EPS && mTop < to && right > mv[i * 2] + EPS && left < mv[i * 2] + TILE - EPS) return mTop;
      }
    }
    const r = Math.floor(to / TILE);
    const top = r * TILE;
    if (r >= stage.rows || top < from - EPS || top >= to) return -1;
    const c0 = Math.max(0, Math.floor(left / TILE));
    const c1 = Math.min(stage.cols - 1, Math.floor((right - EPS) / TILE));
    for (let c = c0; c <= c1; c++) {
      if (stage.grid[r * stage.cols + c] === PLATFORM && right > c * TILE + EPS && left < (c + 1) * TILE - EPS) return top;
    }
    return -1;
  }

  // 足元が足場の上面ちょうどにあり、底辺が足場と重なっているか
  function standsOnPlatform(stage, mv, x, y) {
    if (!hasSpecial(stage)) return false;
    const feet = y + HIT_BOTTOM;
    const r = Math.round(feet / TILE);
    if (Math.abs(feet - r * TILE) > EPS || r >= stage.rows) return false;
    return landTop(stage, mv, x, feet - EPS, feet + EPS * 2) >= 0 || landTop(stage, mv, x, feet, feet + 1e-3) >= 0;
  }

  // 接地: 壁の上、または足場の上面ちょうど
  const supported = (stage, p, x, y) => collides(stage, p, x, y + 0.5) || standsOnPlatform(stage, p.mv, x, y);

  // 水に触れているか（1）、足場の 32×16 と重なっているか（2）を、ビットで返す
  function contact(stage, mv, x, y) {
    if (!hasSpecial(stage)) return 0;
    const { cols, rows, grid } = stage;
    const c0 = Math.max(0, Math.floor((x + HIT_LEFT) / TILE));
    const c1 = Math.min(cols - 1, Math.floor((x + HIT_RIGHT) / TILE));
    const r0 = Math.max(0, Math.floor((y + HIT_TOP) / TILE));
    const r1 = Math.min(rows - 1, Math.floor((y + HIT_BOTTOM) / TILE));
    let bits = 0;
    let tri = null;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const v = grid[r * cols + c];
        if (v !== WATER && v !== PLATFORM) continue;
        if (!tri) tri = hitbox(x, y);
        const tx = c * TILE;
        const ty = r * TILE;
        if (v === WATER) {
          if (overlaps(tri, [tx, ty, tx + TILE, ty, tx + TILE, ty + TILE, tx, ty + TILE])) bits |= 1;
        } else if (overlaps(tri, [tx, ty, tx + TILE, ty, tx + TILE, ty + PLATFORM_H, tx, ty + PLATFORM_H])) bits |= 2;
      }
    }
    if (mv && mv.length) {
      const ms = stage.movers;
      for (let i = 0; i < ms.length; i++) {
        const tx = mv[i * 2];
        const ty = ms[i].r * TILE;
        if (overlaps(hitbox(x, y), [tx, ty, tx + TILE, ty, tx + TILE, ty + PLATFORM_H, tx, ty + PLATFORM_H])) bits |= 2;
      }
    }
    return bits;
  }
  const inWater = (stage, x, y) => (contact(stage, null, x, y) & 1) !== 0;

  // その位置でミス・クリアになるか
  function touched(stage, p, x, y) {
    if (y + HIT_BOTTOM > stage.rows * TILE) return 'miss'; // ステージの下にはみ出た
    const tri = hitbox(x, y);
    let clear = false;
    const miss = scanTiles(stage, x, y, (v, c, r) => {
      if (v === DIAMOND && overlaps(tri, diamondAt(c, r))) return 'miss';
      if (v === GOAL && overlaps(tri, squareAt(c, r))) clear = true;
      else if (v === KEY && !(p.got & (1 << keysOf(stage).indexOf(r * stage.cols + c))) &&
        overlaps(tri, [c * TILE + KEY_INSET, r * TILE + KEY_INSET, (c + 1) * TILE - KEY_INSET, r * TILE + KEY_INSET,
          (c + 1) * TILE - KEY_INSET, (r + 1) * TILE - KEY_INSET, c * TILE + KEY_INSET, (r + 1) * TILE - KEY_INSET])) {
        takeKey(stage, p, r * stage.cols + c);
      }
      return null;
    });
    return miss || (clear ? 'clear' : null);
  }

  // ---------- 進行 ----------
  // 自機の状態 p = { x, y, vy, grounded, jumps, got（取った鍵のビット）, open（鍵穴が消えたか）, mv（動く足場ごとの x と向き） }、入力 input = { left, right, jump, queue }

  // 開始位置に置く
  function resetPlayer(stage, p) {
    p.x = stage.start.c * TILE;
    p.y = (stage.start.r + 1) * TILE - HIT_BOTTOM; // 下のマスの上面に底辺をのせる
    p.vy = 0;
    p.got = 0;
    p.open = false;
    const ms = stage.movers || [];
    if (!p.mv || p.mv.length !== ms.length * 2) p.mv = new Int32Array(ms.length * 2);
    for (let i = 0; i < ms.length; i++) {
      p.mv[i * 2] = ms[i].c * TILE;
      p.mv[i * 2 + 1] = ms[i].dir;
    }
    p.grounded = supported(stage, p, p.x, p.y);
    p.jumps = p.grounded ? 0 : 1;
    return p;
  }

  // 縦に動いてぶつかったとき、ぶつからない側の位置まで寄せる
  function settle(stage, p, x, free, hit) {
    if (hit > free) { // 下向きにぶつかるのは底辺だけなので、ブロックの上面にぴったりのせる
      const y = Math.floor((hit + HIT_BOTTOM) / TILE) * TILE - HIT_BOTTOM;
      if (y >= free && !collides(stage, p, x, y)) return y;
    }
    for (let i = 0; i < 12; i++) {
      const mid = (free + hit) / 2;
      if (collides(stage, p, x, mid)) hit = mid; else free = mid;
    }
    return free;
  }

  // 動く足場 i が x = nx に来たとき、その行の壁（四角ブロック・残っている鍵穴）か左右の端に重なるか
  function moverBlocked(stage, p, i, nx) {
    if (nx < 0 || nx + TILE > stage.cols * TILE) return true;
    const r = stage.movers[i].r;
    const c0 = Math.floor(nx / TILE);
    const c1 = Math.floor((nx + TILE - EPS) / TILE);
    for (let c = c0; c <= c1; c++) {
      const v = stage.grid[r * stage.cols + c];
      if (v === BLOCK || (v === KEYHOLE && !p.open)) return true;
    }
    return false;
  }

  // 1 tick 進める。ミス・クリアになったら 'miss' / 'clear' を返す
  function step(stage, p, input) {
    // 動く足場: 乗っているものを調べ、全部動かし、乗っていた分だけ自機を運ぶ
    const mv = p.mv;
    if (mv.length) {
      const ms = stage.movers;
      let ride = -1;
      const feet = p.y + HIT_BOTTOM;
      for (let i = 0; i < ms.length; i++) {
        if (Math.abs(feet - ms[i].r * TILE) <= EPS && p.x + HIT_RIGHT > mv[i * 2] + EPS && p.x + HIT_LEFT < mv[i * 2] + TILE - EPS) {
          ride = i;
          break;
        }
      }
      let moved = 0;
      for (let i = 0; i < ms.length; i++) {
        const x0 = mv[i * 2];
        const nx = x0 + mv[i * 2 + 1] * ms[i].speed;
        if (moverBlocked(stage, p, i, nx)) mv[i * 2 + 1] = -mv[i * 2 + 1];
        else mv[i * 2] = nx;
        if (i === ride) moved = mv[i * 2] - x0;
      }
      const cd = moved < 0 ? -1 : 1;
      for (let k = Math.abs(moved); k > 0; k--) {
        if (collides(stage, p, p.x + cd, p.y)) break;
        p.x += cd;
        const hit = touched(stage, p, p.x, p.y);
        if (hit) return hit;
      }
    }
    // 横移動（1px ずつ当てる）
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    for (let i = 0; i < MOVE && dir; i++) {
      if (collides(stage, p, p.x + dir, p.y)) break;
      p.x += dir;
      const hit = touched(stage, p, p.x, p.y);
      if (hit) return hit;
    }
    // 歩いて足場から外れたら自由落下。空中で跳べるのは 1 回だけ
    if (p.grounded && !supported(stage, p, p.x, p.y)) {
      p.grounded = false;
      p.jumps = Math.max(p.jumps, 1);
    }

    // ジャンプ（地上で 1 回目、空中で 2 回目）
    if (input.queue > 0) {
      if (p.jumps < MAX_JUMPS) {
        p.vy = -(inWater(stage, p.x, p.y) ? WATER_JUMP_SPEED : JUMP_SPEED);
        p.jumps++;
        p.grounded = false;
        input.queue = 0;
      } else {
        input.queue--;
      }
    }
    // 上昇中に離したら勢いを落とす（押下時間で高さが変わる）
    if (!input.jump && p.vy < -JUMP_RELEASE_MIN) p.vy *= JUMP_RELEASE;
    p.vy = Math.min(p.vy + GRAVITY, MAX_FALL);
    if (p.vy > 0 && inWater(stage, p.x, p.y)) p.vy = WATER_FALL;

    // 縦移動（1px 以下に刻んで当てる）
    const n = Math.ceil(Math.abs(p.vy));
    const dy = n ? p.vy / n : 0;
    for (let i = 0; i < n; i++) {
      const ny = p.y + dy;
      if (dy > 0) { // 足場の上面をまたいだら、上面にのせて止める
        const top = landTop(stage, p.mv, p.x, p.y + HIT_BOTTOM, ny + HIT_BOTTOM);
        if (top >= 0) {
          p.y = top - HIT_BOTTOM;
          p.vy = 0;
          break;
        }
      }
      if (collides(stage, p, p.x, ny)) {
        p.y = settle(stage, p, p.x, p.y, ny);
        p.vy = 0;
        break;
      }
      p.y = ny;
      const hit = touched(stage, p, p.x, p.y);
      if (hit) return hit;
    }
    const hit = touched(stage, p, p.x, p.y);
    if (hit) return hit;

    p.grounded = p.vy === 0 && supported(stage, p, p.x, p.y);
    if (p.grounded || contact(stage, p.mv, p.x, p.y) || standsOnPlatform(stage, p.mv, p.x, p.y)) p.jumps = 0;
    else if (p.jumps === 0) p.jumps = 1;
    return null;
  }

  // ---------- 到達判定 ----------
  // 1 tick ごとの入力（左 / なし / 右 × 離す / 押し続ける / 押す）を step() でそのまま試し、
  // クリアに必要な押下の最少回数を求める。押下回数ごとの層で幅優先に探し、層の中は押さない手だけで広げる。
  // 状態は位置 4px・落下速度 1px/tick 刻みでまとめて重複を除く（まとめた分だけ道を見落とすことがあり、
  // そのときは回数を多めに見積もる。少なく見積もることはない）。
  // 戻り値: 回数。maxPresses 回までで届かなければ Infinity、状態数が maxStates を超えたら null。
  //
  // 鍵か動く足場があれば、状態に取った鍵のビット（got）と足場全体の状態の番号（mid）を足す。
  // 鍵穴が消えたかどうかは got から決まる。足場は自機によらず動くので、mid の遷移は表に覚えて使い回す。
  // 鍵が MAX_KEYS を超えるステージは調べず null を返す。
  //
  // solveCuts は同じ探索で、難配置（区間の型のうち tier が 'hard' のもの）を飛ばせるかも確かめる。
  // 状態ごとに「これまでに本体に触れた難配置」のビットを持たせて全状態を探し、
  // あるビットが立たないままゴールに届いたら、その難配置には抜け道がある。
  const SOLVE_QX = 4;
  const SOLVE_QY = 4;
  const SOLVE_QV = 1;
  const SOLVE_MAX_TICKS = 60 * 120;

  // 当たり判定の三角形が本体のマス（正方形として扱う）に重なる難配置のビット
  function touchedBodies(stage, bodyOf, x, y) {
    const { cols, rows } = stage;
    const tri = hitbox(x, y);
    const c0 = Math.max(0, Math.floor((x + HIT_LEFT) / TILE));
    const c1 = Math.min(cols - 1, Math.floor((x + HIT_RIGHT) / TILE));
    const r0 = Math.max(0, Math.floor((y + HIT_TOP) / TILE));
    const r1 = Math.min(rows - 1, Math.floor((y + HIT_BOTTOM) / TILE));
    let m = 0;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const b = bodyOf[r * cols + c];
        if (b && overlaps(tri, squareAt(c, r))) m |= 1 << (b - 1);
      }
    }
    return m;
  }

  // solve と solveCuts の共通の探索。cuts が無ければ solve の戻り値をそのまま返す。
  // cuts = { bodyOf（マス → 難配置の番号 + 1。0 は本体でない）, full（全難配置のビット） } があれば
  // { presses, avoid（本体に触れないままクリアできた難配置のビット）, overflow } を返す
  function search(stage, maxPresses, maxStates, cuts) {
    const key = (x, y, vy, j, h, g) =>
      ((((((Math.round(x / SOLVE_QX) + 8) * 1024 + (Math.round(y / SOLVE_QY) + 8)) * 128
        + (Math.round(vy / SOLVE_QV) + 48)) * 4 + j) * 2 + h) * 2 + (g ? 1 : 0));
    const keys = keysOf(stage);
    if (keys.length > MAX_KEYS) return cuts ? { presses: Infinity, avoid: 0, overflow: true } : null;
    const full = (1 << keys.length) - 1;
    const p = resetPlayer(stage, {});
    const extra = keys.length > 0 || p.mv.length > 0;
    // 動く足場が無く鍵が 15 個までなら、取った鍵のビットを数値のキーに足す（base は 2^37 未満なので 2^52 未満に収まる）
    const numeric = p.mv.length === 0 && keys.length <= 15;
    // 足場全体の状態（p.mv の中身）に番号を振る。nextMid[mid * 2 + (open ? 1 : 0)] に 1 tick 後の番号を覚える
    const ids = new Map();   // p.mv を文字列にしたもの → 番号
    const configs = [];      // 番号 → Int32Array
    const nextMid = [];
    const intern = (mv) => {
      const k = mv.join(',');
      let id = ids.get(k);
      if (id === undefined) { id = configs.length; ids.set(k, id); configs.push(Int32Array.from(mv)); }
      return id;
    };
    let mid = intern(p.mv);
    const seen = cuts ? new Map() : new Set();
    const X = [], Y = [], V = [], J = [], H = [], G = [], T = [], M = [], GOT = [], MID = [];
    const input = { left: false, right: false, jump: false, queue: 0 };
    const add = (h, t, m) => {
      if (!(p.vy < -JUMP_RELEASE_MIN)) h = 0; // 押し続けて意味があるのは上昇中だけ
      const base = key(p.x, p.y, p.vy, p.jumps, h, p.grounded);
      const k = !extra ? base : numeric ? base * 32768 + p.got : `${base}:${p.got}:${mid}`;
      if (cuts) {
        // 同じ状態を、触れた難配置がその一部だけのビットですでに見ていれば、その先も見たことになる
        const list = seen.get(k);
        if (list && list.some((s) => (s & ~m) === 0)) return -1;
        if (list) list.push(m); else seen.set(k, [m]);
      } else {
        if (seen.has(k)) return -1;
        seen.add(k);
      }
      X.push(p.x); Y.push(p.y); V.push(p.vy); J.push(p.jumps); H.push(h); G.push(p.grounded); T.push(t); M.push(m);
      GOT.push(p.got); MID.push(mid);
      return X.length - 1;
    };
    let best = Infinity;
    let avoid = 0;
    const done = (overflow) => (cuts ? { presses: best, avoid, overflow } : overflow ? null : Infinity);
    add(0, 0, cuts ? touchedBodies(stage, cuts.bodyOf, p.x, p.y) : 0);
    let layer = [0];
    for (let presses = 0; presses <= maxPresses && layer.length; presses++) {
      const next = [];
      for (let qi = 0; qi < layer.length; qi++) {
        const i = layer[qi];
        if (T[i] >= SOLVE_MAX_TICKS) continue;
        if (X.length > maxStates) return done(true);
        for (let dir = -1; dir <= 1; dir++) {
          for (let mode = 0; mode <= 2; mode++) {
            if (mode === 1 && !H[i]) continue;          // 押し続けられるのは押し続けている最中だけ
            if (mode === 2 && J[i] >= MAX_JUMPS) continue; // 跳べないときの押下（先読み）は省く
            p.x = X[i]; p.y = Y[i]; p.vy = V[i]; p.jumps = J[i]; p.grounded = G[i];
            let t = -1;
            if (extra) {
              p.got = GOT[i];
              p.open = keys.length > 0 && p.got === full;
              p.mv.set(configs[MID[i]]);
              t = MID[i] * 2 + (p.open ? 1 : 0); // 足場は鍵を取る前に動くので、step の前の open で引く
            }
            input.left = dir < 0;
            input.right = dir > 0;
            input.jump = mode !== 0;
            input.queue = mode === 2 ? 1 : 0;
            const r = step(stage, p, input);
            if (r === 'miss') continue;
            if (extra) {
              mid = nextMid[t];
              if (mid === undefined) mid = nextMid[t] = intern(p.mv);
            }
            const m = cuts ? M[i] | touchedBodies(stage, cuts.bodyOf, p.x, p.y) : 0;
            if (r === 'clear') {
              const count = presses + (mode === 2 ? 1 : 0);
              if (!cuts) return count;
              // ゴールに着いた状態は広げない。全難配置に抜け道が見つかったら、それ以上は探さなくてよい
              best = Math.min(best, count);
              avoid |= cuts.full & ~m;
              if (avoid === cuts.full) return done(false);
              continue;
            }
            const n = add(mode === 0 ? 0 : 1, T[i] + 1, m);
            if (n < 0) continue;
            (mode === 2 ? next : layer).push(n);
          }
        }
      }
      layer = next;
    }
    return done(false);
  }

  function solve(stage, maxPresses = Infinity, maxStates = 1500000) {
    return search(stage, maxPresses, maxStates, null);
  }

  // 戻り値: { presses（押下の最少回数。届かなければ Infinity）, bypassed（抜け道のある難配置の stage.sections での添字）,
  //          overflow（状態数が maxStates を超えて打ち切った） }
  function solveCuts(stage, maxStates = 1500000) {
    const hard = [];
    (stage.sections || []).forEach((s, i) => { if (s.tier === 'hard') hard.push(i); });
    const bodyOf = new Uint8Array(stage.cols * stage.rows);
    hard.forEach((si, k) => stage.sections[si].body.forEach((cell) => { bodyOf[cell] = k + 1; }));
    const r = search(stage, Infinity, maxStates, { bodyOf, full: (1 << hard.length) - 1 });
    return { presses: r.presses, bypassed: hard.filter((_, k) => r.avoid & (1 << k)), overflow: r.overflow };
  }

  // ---------- 難易度つきの生成 ----------
  // 候補を作っては solve で押下回数を確かめ、範囲に入ったものを返す。
  // maxTries 個（solve まで進んだ候補の数）を試すか budgetMs を過ぎたら、範囲に最も近かったものを返す。
  // Hard / Extreme（sectioned）は buildSections の候補を solveCuts で確かめ、クリアできて難配置を飛ばせないもの（valid）を返す。
  function generateStage(mode, seed, opt = {}) {
    const m = MODES[mode];
    const sectioned = !!m.sectioned;
    const maxTries = opt.maxTries ?? m.maxTries ?? 30;
    const budgetMs = opt.budgetMs ?? m.budgetMs ?? 2000;
    const rng = makeRng(seed);
    const t0 = now();
    let best = null;
    let bestD = Infinity;
    let tries = 0;
    // Hard / Extreme で候補 1 つ（組み上げと solveCuts）にかかった最長の時間。次の候補で budgetMs を越えそうなら始めない
    // （鍵のある Extreme の solveCuts は 1 回で数秒かかる）
    let slowest = 0;
    for (let built = 0; built < 2000 && tries < maxTries; built++) {
      if (tries > 0 && now() - t0 + slowest > budgetMs) break;
      if (sectioned) {
        // クリアできて、抜け道のある難配置が最も少ないもの（0 個になったらそこで決める）を採る
        const t1 = now();
        const s = buildSections(rng, m);
        if (!s) continue;
        tries++;
        const r = solveCuts(s);
        slowest = Math.max(slowest, now() - t1);
        if (r.overflow || r.presses === Infinity) continue;
        const d = r.bypassed.length;
        if (d < bestD) {
          best = s;
          bestD = d;
          best.presses = r.presses;
        }
        if (d === 0) break;
        continue;
      }
      const [lo, hi] = m.presses;
      const s = buildStage(rng, m);
      if (!s) continue;
      tries++;
      // 押下回数の上限が有限なら、上限を超えた時点で打ち切る（今の Easy は上限なしで、クリアできることも確かめる）
      const p = solve(s, hi === Infinity ? Infinity : hi);
      if (p === null || p === Infinity) continue;
      const d = p < lo ? lo - p : p > hi ? p - hi : 0;
      if (d < bestD) {
        best = s;
        bestD = d;
        best.presses = p;
      }
      if (d === 0) break;
    }
    const stage = best || Object.assign(fallbackStage(), { presses: null });
    if (sectioned) stage.valid = !!best && bestD === 0; // 条件を満たす候補が無ければ、抜け道の最も少ないもの
    stage.mode = mode;
    stage.tries = tries;
    stage.ms = Math.round(now() - t0);
    return stage;
  }

  // タイトルの背景に流すだけのステージ（到達判定なし）
  function demoStage(seed) {
    const rng = makeRng(seed);
    for (let i = 0; i < 200; i++) {
      const s = buildStage(rng, MODES.demo);
      if (s) return s;
    }
    return fallbackStage();
  }

  self.Randactions = {
    TILE, COLS, ROWS, EMPTY, BLOCK, DIAMOND, GOAL, PLATFORM, MOVER, WATER, KEY, KEYHOLE, WATER_FALL, MAX_KEYS,
    JUMP_SPEED, WATER_JUMP_SPEED, HIT_LEFT, HIT_RIGHT, keysOf, hasSpecial,
    TICK_MS, JUMP_BUFFER, HIT_BOTTOM, MODES, SECTIONS, variantsFor, sectionShape, planSections,
    makeRng, newSeed, makeBuilder, decorate, buildStage, buildSections, fallbackStage, generateStage, demoStage,
    collides, touched, resetPlayer, step, solve, solveCuts,
  };
})();
