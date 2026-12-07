// #17 Randactions 2
// 自機（▲）を動かしてゴール（●）を目指すアクションゲーム。ステージは開始のたびにランダムで作る。
// 物理・ステージ生成・到達判定は core.js、難易度つきの生成は worker.js（別スレッド）にある。ここは画面と入力。
// 難易度は Easy / Hard / Extreme。Hard / Extreme は生成に時間がかかるので、難易度ごとに別の Worker で作る。
// Custom Mode は自分で作ったステージを遊ぶ。データ・編集の規則・コードは custom.js にある。
// 編集画面の Test play はテスト開始位置（無ければスタート）から始め、ミス・クリアで FLASH_MS 後に編集画面へ自動で戻る。
// プレイ中の Esc と左下のボタンは、難易度・メニューの Play ではポーズ（Resume / Back to title / Back to menu）を開き、
// Test play では編集画面へ戻る（クリアもミスもできないステージを作れるので、抜け道を必ず用意する）。
// 編集画面には右クリックの移動プラットフォーム設定、Stage（タイトル・大きさ）、Save image（PNG 保存）がある。
// コードは RA2.（deflate + base64url の JSON）で書き出し、#16 の RA1. も読める。
//
// 画面は .app[data-screen] = title | play | pause | miss | clear | menu | show-code | load-code | edit で切り替える。
// ゲームは 60 tick/秒の固定ステップで進め、描画は requestAnimationFrame で tick の間を補間する。
(() => {
  'use strict';

  const R = self.Randactions;
  const Custom = self.RandactionsCustom; // C は描画の色に使っているので別の名前にする
  const { TILE, BLOCK, DIAMOND, PLATFORM, MOVER, WATER, KEY, KEYHOLE, TICK_MS, JUMP_BUFFER, HIT_BOTTOM } = R;

  // ---------- 進行 ----------
  let stage = null;
  const player = { x: 0, y: 0, prevX: 0, prevY: 0, prevMv: new Int32Array(0), vy: 0, grounded: false, jumps: 0 };
  const input = { left: false, right: false, jump: false, queue: 0 };

  function resetPlayer() {
    R.resetPlayer(stage, player);
    player.prevX = player.x;
    player.prevY = player.y;
    player.prevMv = Int32Array.from(player.mv); // 動く足場も、前の位置を今の位置に揃える
    input.queue = 0;
  }

  // 1 tick 進める。ミス・クリアになったら 'miss' / 'clear' を返す
  function tick() {
    player.prevX = player.x;
    player.prevY = player.y;
    if (player.prevMv.length !== player.mv.length) player.prevMv = new Int32Array(player.mv.length);
    player.prevMv.set(player.mv);
    return R.step(stage, player, input);
  }

  // ---------- 画面 ----------
  const app = document.querySelector('.app');
  const canvas = document.getElementById('field');
  let ctx = canvas.getContext('2d'); // drawStage は opt.ctx で別の canvas に描ける
  const titleScreen = document.getElementById('title');
  const startButtons = [...document.querySelectorAll('button[data-mode]')];
  const hud = document.getElementById('hud');
  const overlay = document.getElementById('result');
  const dialog = document.getElementById('result-dialog');
  const resultText = document.getElementById('result-text');
  const backButton = overlay.querySelector('.btn-ghost'); // 結果ダイアログの Back to title / Back to menu
  const pauseOverlay = document.getElementById('pause');
  const pauseDialog = document.getElementById('pause-dialog');
  const pauseBackButton = pauseOverlay.querySelector('.btn-ghost'); // ポーズの Back to title / Back to menu
  const customButton = document.getElementById('custom-mode');
  const menuScreen = document.getElementById('menu');
  const menuStatus = document.getElementById('menu-status');
  const menuStageTitle = document.getElementById('menu-stage-title');
  const menuButtons = Object.fromEntries([...menuScreen.querySelectorAll('button[data-menu]')].map((b) => [b.dataset.menu, b]));
  const showScreen = document.getElementById('show-code');
  const codeOut = document.getElementById('code-out');
  const copyNote = document.getElementById('copy-note');
  const copyButton = showScreen.querySelector('[data-code="copy"]');
  const loadScreen = document.getElementById('load-code');
  const codeIn = document.getElementById('code-in');
  const loadError = document.getElementById('load-error');
  const editUi = document.getElementById('editor');
  const moverPanel = document.getElementById('mover-panel');
  const stageOverlay = document.getElementById('stage-overlay');
  const stageForm = document.getElementById('stage-dialog');
  const stageTitle = document.getElementById('stage-title');
  const stageCols = document.getElementById('stage-cols');
  const stageRows = document.getElementById('stage-rows');
  const stageError = document.getElementById('stage-error');
  const playBackButton = document.getElementById('play-back'); // プレイ中の左下。Test play は Back to editor、それ以外は Pause (Esc)
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let screen = 'title';
  let demo = R.demoStage(R.newSeed()); // タイトルの背景に流すステージ
  let playFrom = 'mode'; // 今のプレイをどこから始めたか: mode = 難易度、custom = メニューの Play、test = 編集画面の Test play
  const BACKDROP = ['menu', 'show-code', 'load-code']; // ロード中のステージ（無ければデモ）を背景に流す画面

  function show(next) {
    screen = next;
    app.dataset.screen = next;
    app.dataset.from = playFrom;
    titleScreen.hidden = next !== 'title';
    menuScreen.hidden = next !== 'menu';
    showScreen.hidden = next !== 'show-code';
    loadScreen.hidden = next !== 'load-code';
    editUi.hidden = next !== 'edit';
    if (next !== 'edit') {
      closePanel();
      closeStage();
    }
    hud.hidden = next !== 'play';
    playBackButton.hidden = next !== 'play';
    playBackButton.textContent = playFrom === 'test' ? 'Back to editor' : 'Pause (Esc)';
    pauseOverlay.hidden = next !== 'pause';
    if (next === 'pause') {
      const toMenu = playFrom === 'custom';
      pauseBackButton.dataset.action = toMenu ? 'menu' : 'title';
      pauseBackButton.textContent = toMenu ? 'Back to menu' : 'Back to title';
      pauseDialog.focus({ preventScroll: true }); // 結果ダイアログと同じく、ダイアログ自体にフォーカスする
    }
    const result = next === 'miss' || next === 'clear';
    overlay.hidden = !result;
    overlay.toggleAttribute('data-flash', result && playFrom === 'test'); // Test play はボタンなしで出してすぐ戻る
    if (result) {
      overlay.dataset.result = next;
      resultText.textContent = next === 'miss' ? 'Miss!' : 'Stage Clear!';
      // カスタムステージのプレイからはメニューへ戻る
      const toMenu = playFrom === 'custom';
      backButton.dataset.action = toMenu ? 'menu' : 'title';
      backButton.textContent = toMenu ? 'Back to menu' : 'Back to title';
      // ボタンではなくダイアログ自体にフォーカスする（押しっぱなしのスペースでボタンが押されないように）
      dialog.focus({ preventScroll: true });
    } else if (next === 'play' || next === 'edit') {
      canvas.focus({ preventScroll: true });
    }
  }

  function play(s, from = 'mode') {
    playFrom = from;
    stage = s;
    resetPlayer();
    acc = 0;
    show('play');
  }

  function backToTitle(focusTo) {
    demo = R.demoStage(R.newSeed());
    show('title');
    focusTo.focus({ preventScroll: true });
  }

  // ---------- ステージの用意 ----------
  // 難易度ごとに 1 つずつ worker.js で先回りして作っておき、ボタンを押したらすぐ始める。
  // Hard / Extreme は作るのに時間がかかるので、難易度ごとに別の Worker で作り、ほかの難易度の用意を待たせない。
  // 間に合っていなければボタンを「Generating…」にして待つ。Worker が使えなければ押してからこのスレッドで作る
  const MODE_LIST = ['easy', 'hard', 'extreme'];
  const GROUP = { easy: 0, hard: 1, extreme: 2 }; // 難易度ごとに使う Worker の番号
  const ready = {};
  const pending = {};
  MODE_LIST.forEach((mode) => {
    ready[mode] = null;
    pending[mode] = false;
  });
  let waitingFor = null; // ボタンを押して用意を待っている難易度
  const workers = [null, null, null];

  function prepare(mode) {
    const worker = workers[GROUP[mode]];
    if (!worker || ready[mode] || pending[mode]) return;
    pending[mode] = true;
    worker.postMessage({ mode });
  }

  function receive(mode, s) {
    pending[mode] = false;
    if (waitingFor === mode) {
      waitingFor = null;
      updateButtons();
      play(s);
    } else {
      ready[mode] = s;
    }
    prepare(mode);
  }

  function generateHere(mode) {
    // ボタンの表示を先に描かせてから作る（作っている間は画面が止まる）
    requestAnimationFrame(() => setTimeout(() => receive(mode, R.generateStage(mode, R.newSeed())), 0));
  }

  try {
    workers.forEach((_, g) => {
      const worker = new Worker('/examples/17/worker.js');
      worker.addEventListener('message', (e) => receive(e.data.mode, e.data.stage));
      worker.addEventListener('error', () => {
        // この Worker だけを止め、受け持つ難易度はこのスレッドで作る
        worker.terminate();
        workers[g] = null;
        MODE_LIST.forEach((mode) => { if (GROUP[mode] === g) pending[mode] = false; });
        if (waitingFor && GROUP[waitingFor] === g) generateHere(waitingFor);
      });
      workers[g] = worker;
    });
    MODE_LIST.forEach(prepare);
  } catch {
    workers.forEach((w, g) => {
      if (w) w.terminate();
      workers[g] = null;
    });
  }

  function updateButtons() {
    customButton.disabled = !!waitingFor; // 待っている間に Custom Mode へ行くと、届いたステージで勝手に始まってしまう
    startButtons.forEach((b) => {
      const busy = waitingFor === b.dataset.mode;
      b.disabled = !!waitingFor;
      b.setAttribute('aria-busy', busy ? 'true' : 'false');
      b.textContent = busy ? 'Generating…' : b.dataset.label;
    });
  }

  function startGame(mode) {
    if (waitingFor) return;
    const s = ready[mode];
    if (s) {
      wantMenu = false;
      ready[mode] = null;
      play(s);
      prepare(mode);
      return;
    }
    waitingFor = mode;
    wantMenu = false;
    updateButtons();
    if (workers[GROUP[mode]]) prepare(mode); else generateHere(mode);
  }

  startButtons.forEach((b) => {
    b.dataset.label = b.textContent;
    b.addEventListener('click', () => startGame(b.dataset.mode));
  });
  overlay.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'replay') play(stage, playFrom); // 同じステージを初期状態から
    else if (action === 'menu') openMenu();
    else backToTitle(startButtons.find((b) => b.dataset.mode === stage.mode) || startButtons[0]);
  });

  // ポーズ。tick は止まり、描画は最後の姿のまま。Resume では押していたキーを離すまで無視する
  function pauseGame() {
    if (screen === 'play' && playFrom !== 'test') show('pause');
  }

  function resumeGame() {
    if (screen !== 'pause') return;
    input.left = input.right = input.jump = false;
    input.queue = 0;
    stale = new Set(down);
    acc = 0;
    show('play');
  }

  pauseOverlay.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'resume') resumeGame();
    else if (action === 'menu') openMenu();
    else backToTitle(startButtons.find((b) => b.dataset.mode === stage.mode) || startButtons[0]);
  });

  // ---------- Custom Mode ----------
  // ロード中のステージは custom（custom.js の Editor。無ければ null）が持つ。変わるたびにコードにして localStorage に保存する
  const STORE_KEY = 'randactions2-custom';
  let custom = null;
  // 読み込みは非同期。終わるまで Custom Mode のメニューは開かず、押されていたら終わってから開く
  let loaded = false;
  let wantMenu = false;
  (async () => {
    try {
      const d = await Custom.decode(localStorage.getItem(STORE_KEY));
      if (d && !custom) custom = Custom.createEditor(d);
    } catch { /* localStorage が使えなければ、ページを閉じると消える */ }
    loaded = true;
    if (wantMenu && screen === 'title') openMenu();
    wantMenu = false;
  })();

  // 書いている途中で次の save が来たら、番号の古いほうは捨てる（最後のものが残る）
  let saveSeq = 0;
  async function save() {
    if (!custom) return;
    const n = ++saveSeq;
    try {
      const code = await Custom.encode(custom.data);
      if (n === saveSeq) localStorage.setItem(STORE_KEY, code);
    } catch { /* 同上。encode の失敗も黙って捨てる */ }
  }

  function openMenu() {
    const playable = !!custom && Custom.canPlay(custom.data);
    menuButtons.edit.textContent = custom ? 'Edit' : 'Create new';
    menuButtons.play.disabled = !playable;
    menuButtons.show.disabled = !custom;
    menuButtons.image.disabled = !custom; // Save image は Show code と同じ条件
    menuStageTitle.hidden = !custom;
    menuStageTitle.textContent = custom ? custom.data.title || '(Untitled)' : '';
    menuStatus.textContent = !custom ? 'No stage loaded.' : playable ? '' : 'Place a start and a goal to play.';
    show('menu');
    Object.values(menuButtons).find((b) => !b.disabled).focus({ preventScroll: true });
  }

  function openEditor() {
    if (!custom) {
      custom = Custom.createEditor();
      save();
    }
    cam.x = custom.data.cols * TILE / 2; // メニューから入ったときはステージの中央を映す
    cam.y = custom.data.rows * TILE / 2;
    testButton.disabled = !Custom.canTest(custom.data);
    show('edit');
  }

  async function openShowCode() {
    let code;
    try { code = await Custom.encode(custom.data); } catch { return; }
    codeOut.value = code;
    copyNote.textContent = '';
    copyButton.textContent = 'Copy';
    show('show-code');
    copyButton.focus({ preventScroll: true });
  }

  let copyTimer = 0;
  function copyFailed() {
    codeOut.focus({ preventScroll: true });
    codeOut.select();
    copyNote.textContent = 'Press Ctrl+C to copy.';
  }
  function copyCode() {
    if (!navigator.clipboard) {
      copyFailed();
      return;
    }
    navigator.clipboard.writeText(codeOut.value).then(() => {
      copyButton.textContent = 'Copied';
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => { copyButton.textContent = 'Copy'; }, 1500);
    }, copyFailed);
  }

  function openLoadCode() {
    codeIn.value = '';
    loadError.textContent = '';
    show('load-code');
    codeIn.focus({ preventScroll: true });
  }

  // 読めたらロード中のステージを置き換え（Undo の履歴も消える）、メニューへ戻る。確認は出さない
  async function loadCode() {
    let d = null;
    try { d = await Custom.decode(codeIn.value); } catch { /* 読めなかった扱い */ }
    if (!d) {
      loadError.textContent = "This code can't be read.";
      return;
    }
    if (custom) custom.replace(d); else custom = Custom.createEditor(d);
    edited(); // 前のステージの Check の結果を消す
    save();
    openMenu();
  }

  customButton.addEventListener('click', () => {
    if (loaded) openMenu(); else wantMenu = true;
  });
  menuScreen.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-menu]');
    if (!button) return;
    const action = button.dataset.menu;
    if (action === 'play') play(Custom.toStage(custom.data), 'custom');
    else if (action === 'edit') openEditor();
    else if (action === 'show') openShowCode();
    else if (action === 'image') saveImage();
    else if (action === 'load') openLoadCode();
    else if (action === 'title') backToTitle(customButton);
  });
  [showScreen, loadScreen].forEach((el) => el.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-code]');
    if (!button) return;
    const action = button.dataset.code;
    if (action === 'copy') copyCode();
    else if (action === 'load') loadCode();
    else openMenu();
  }));

  // ---------- 編集画面 ----------
  // 倍率はプレイ中と同じ。視点 cam（画面の中央に映すステージ上の点、px）を WASD で 1 マスずつ動かす。
  // 左ボタンは選んでいる道具、右ボタンは移動プラットフォームの設定パネル。押してから離すまでを Undo の 1 手にする（custom.begin〜end）
  const cam = { x: 0, y: 0 }; // openEditor がステージの中央に置く
  const toolButtons = [...editUi.querySelectorAll('button[data-tool]')];
  const checkButton = editUi.querySelector('[data-edit="check"]');
  const testButton = editUi.querySelector('[data-edit="test"]');
  const checkResult = document.getElementById('check-result');
  const MARK_TOOLS = ['start', 'goal', 'test']; // 押したマスに置くだけ（ドラッグで動かすと、通ったマスを消してしまう）
  let tool = 'block';
  let stroke = null;  // ドラッグ中: { id（pointerId）, tool, c, r（最後に塗ったマス） }
  let pointer = null; // キャンバスの上のカーソルの位置 { x, y }（枠を描くマスを求める）

  const TOOL_OF_KEY = { Digit0: 'test', Numpad0: 'test', KeyE: 'erase' };
  Custom.TOOL_KEYS.forEach((k, i) => { if (/^[1-9]$/.test(k)) TOOL_OF_KEY['Digit' + k] = TOOL_OF_KEY['Numpad' + k] = Custom.TOOLS[i]; });

  function moveView(dc, dr) {
    cam.x = Math.min(custom.data.cols * TILE, Math.max(0, cam.x + dc * TILE));
    cam.y = Math.min(custom.data.rows * TILE, Math.max(0, cam.y + dr * TILE));
  }

  function selectTool(t) {
    tool = t;
    toolButtons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === t ? 'true' : 'false'));
  }

  // 画面上の点にあるマス（ステージの外のこともある）
  function cellAt(x, y) {
    const [ox, oy] = viewOffset(cam.x, cam.y);
    return { c: Math.floor((x - ox) / TILE), r: Math.floor((y - oy) / TILE) };
  }

  // 盤面が変わったとき。Check の結果は古くなるので消し、Test play を押せるかを更新する
  function edited() {
    checkResult.textContent = '';
    cancelCheck(); // 古い判定は止める（Worker は次の Check で作り直す）
    testButton.disabled = !Custom.canTest(custom.data);
  }

  function paintAt(t, c, r) {
    if (custom.paint(t, c, r)) edited();
  }

  function finishStroke() {
    if (!stroke) return;
    stroke = null;
    if (custom.end()) save();
  }

  function undo() {
    finishStroke();
    if (custom.undo()) {
      moveView(0, 0); // 大きさの変更を戻したとき、視点をステージの中へ戻す
      edited();
      save();
    }
  }

  function clearStage() {
    finishStroke();
    if (custom.clear()) {
      edited();
      save();
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (screen !== 'edit' || stroke) return;
    if (e.button !== 0 && e.button !== 2) return;
    canvas.focus({ preventScroll: true });
    const { c, r } = cellAt(e.clientX, e.clientY);
    if (e.button === 2) {
      openPanel(c, r);
      return;
    }
    const t = tool;
    custom.begin();
    paintAt(t, c, r);
    if (MARK_TOOLS.includes(t)) {
      if (custom.end()) save();
      return;
    }
    // キャンバスの外へ出ても続けて受け、外で離したらそこで終える
    canvas.setPointerCapture(e.pointerId);
    stroke = { id: e.pointerId, tool: t, c, r };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (screen !== 'edit') return;
    pointer = { x: e.clientX, y: e.clientY };
    if (!stroke || e.pointerId !== stroke.id) return;
    const { c, r } = cellAt(e.clientX, e.clientY);
    if (c === stroke.c && r === stroke.r) return;
    // 速く動かしても途中のマスを飛ばさない
    Custom.cellsBetween(stroke.c, stroke.r, c, r).forEach(([cc, rr]) => paintAt(stroke.tool, cc, rr));
    stroke.c = c;
    stroke.r = r;
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => {
    canvas.addEventListener(type, (e) => { if (stroke && e.pointerId === stroke.id) finishStroke(); });
  });
  canvas.addEventListener('pointerleave', () => { pointer = null; });
  canvas.addEventListener('contextmenu', (e) => { if (screen === 'edit') e.preventDefault(); });

  // --- 移動プラットフォームの設定パネル ---
  // 右クリックしたマスの右横（はみ出すなら左横）に出す。外を押すか Esc で閉じる。出ている間は編集のキーを受けない
  let panelCell = null; // { c, r }

  function showPanelState() {
    const o = Custom.optionAt(custom.data, panelCell.c, panelCell.r);
    moverPanel.querySelectorAll('[data-dir]').forEach((b) => b.setAttribute('aria-pressed', o && +b.dataset.dir === o.dir ? 'true' : 'false'));
    moverPanel.querySelectorAll('[data-speed]').forEach((b) => b.setAttribute('aria-pressed', o && +b.dataset.speed === o.speed ? 'true' : 'false'));
  }

  function openPanel(c, r) {
    const { cols, rows } = custom.data;
    if (c < 0 || c >= cols || r < 0 || r >= rows || !Custom.optionAt(custom.data, c, r)) return;
    panelCell = { c, r };
    custom.begin(); // パネルを開いてから閉じるまでの変更を Undo の 1 手にする
    showPanelState();
    moverPanel.hidden = false;
    const [ox, oy] = viewOffset(cam.x, cam.y);
    const w = moverPanel.offsetWidth;
    const h = moverPanel.offsetHeight;
    let x = ox + (c + 1) * TILE + 8;
    if (x + w > window.innerWidth - 8) x = ox + c * TILE - 8 - w;
    const y = Math.max(8, Math.min(window.innerHeight - h - 8, oy + r * TILE + TILE / 2 - h / 2));
    moverPanel.style.left = Math.max(8, x) + 'px';
    moverPanel.style.top = y + 'px';
  }

  function closePanel() {
    if (!panelCell) return;
    panelCell = null;
    moverPanel.hidden = true;
    if (custom.end()) save();
  }

  moverPanel.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !panelCell) return;
    const o = Custom.optionAt(custom.data, panelCell.c, panelCell.r);
    if (!o) return;
    if (b.dataset.dir !== undefined) o.dir = +b.dataset.dir;
    else o.speed = +b.dataset.speed;
    if (custom.setOption(panelCell.c, panelCell.r, o)) {
      edited();
      save();
    }
    showPanelState();
  });
  // パネルの外を押したら閉じ、そのクリックでは塗らない（キャンバスへ渡さない）
  window.addEventListener('pointerdown', (e) => {
    if (!panelCell || moverPanel.contains(e.target)) return;
    e.stopPropagation();
    e.preventDefault();
    closePanel();
  }, true);
  window.addEventListener('resize', closePanel);

  // --- Stage ダイアログ ---
  // タイトルと大きさ。範囲外は閉じずに案内を出す。ダイアログ中は編集のキーを受けない
  const STAGE_HELP = 'Width 10–60, height 10–40, title up to 32 characters.';
  const TITLE_HELP = "Title can't contain control characters.";

  function openStage() {
    finishStroke();
    const L = Custom.LIMITS;
    stageCols.min = L.minCols;
    stageCols.max = L.maxCols;
    stageRows.min = L.minRows;
    stageRows.max = L.maxRows;
    stageTitle.value = custom.data.title;
    stageCols.value = custom.data.cols;
    stageRows.value = custom.data.rows;
    stageError.textContent = '';
    stageOverlay.hidden = false;
    stageTitle.focus({ preventScroll: true });
    stageTitle.select();
  }

  function closeStage() {
    if (stageOverlay.hidden) return;
    stageOverlay.hidden = true;
    if (screen === 'edit') canvas.focus({ preventScroll: true });
  }

  function applyStage() {
    const L = Custom.LIMITS;
    const title = stageTitle.value;
    const cols = stageCols.valueAsNumber;
    const rows = stageRows.valueAsNumber;
    if (!Custom.validTitle(title) || !Custom.validSize(cols, rows)) {
      // 長さと大きさは STAGE_HELP。制御文字だけが原因なら別の案内
      stageError.textContent = Custom.validSize(cols, rows) && [...title].length <= L.title ? TITLE_HELP : STAGE_HELP;
      return;
    }
    // 変わらなければ configure は false を返すが、入力は正しいので閉じる
    if (custom.configure({ title, cols, rows })) {
      moveView(0, 0); // 小さくしたときに視点がステージの外へ出ないように
      edited();
      save();
    }
    closeStage();
  }

  stageForm.addEventListener('submit', (e) => {
    e.preventDefault();
    applyStage();
  });
  stageForm.querySelector('[data-stage="cancel"]').addEventListener('click', closeStage);

  // --- Check（到達判定） ---
  // 専用の Worker で solve する（Easy / Hard / Extreme の用意を待たせない）。使えなければこのスレッドで（その間は画面が止まる）。
  // 判定中に盤面が変わったら、届いた結果は捨てる
  let checker = null;
  let checkerFailed = false;
  let checkId = 0;
  let checking = null; // 判定中: { id, version（判定を始めたときの custom.version） }

  function checked(id, presses) {
    if (!checking || checking.id !== id) return;
    const fresh = !!custom && custom.version === checking.version;
    checking = null;
    checkButton.disabled = false;
    checkButton.removeAttribute('aria-busy');
    checkButton.textContent = 'Check';
    if (fresh) checkResult.textContent = Custom.checkLabel(presses);
  }

  function checkHere(id, s) {
    // ボタンの表示を先に描かせてから判定する
    requestAnimationFrame(() => setTimeout(() => {
      let presses = null; // solve が例外を投げたら「判定できなかった」として扱う
      try { presses = R.solve(s); } catch (e) { /* 結果は Too complex to check */ }
      checked(id, presses);
    }, 0));
  }

  // 判定中なら Worker ごと止め、ボタンを戻す
  function cancelCheck() {
    if (!checking) return;
    if (checker) {
      checker.terminate();
      checker = null;
    }
    checking = null;
    checkButton.disabled = false;
    checkButton.removeAttribute('aria-busy');
    checkButton.textContent = 'Check';
  }

  function startChecker() {
    if (checker || checkerFailed) return;
    try {
      checker = new Worker('/examples/17/worker.js');
    } catch {
      checkerFailed = true;
      return;
    }
    checker.addEventListener('message', (e) => checked(e.data.check, e.data.presses));
    checker.addEventListener('error', () => {
      checker.terminate();
      checker = null;
      checkerFailed = true;
      if (checking && custom) checkHere(checking.id, Custom.toStage(custom.data)); // 盤面が変わっていれば checked が捨てる
    });
  }

  function runCheck() {
    if (checking) return;
    if (!Custom.canPlay(custom.data)) {
      checkResult.textContent = 'Place a start and a goal.';
      return;
    }
    checking = { id: ++checkId, version: custom.version };
    checkButton.disabled = true;
    checkButton.setAttribute('aria-busy', 'true');
    checkButton.textContent = 'Checking…';
    checkResult.textContent = '';
    const s = Custom.toStage(custom.data);
    startChecker();
    if (checker) checker.postMessage({ check: checking.id, stage: s }, [s.grid.buffer]);
    else checkHere(checking.id, s);
  }

  // --- Test play ---
  // 編集画面から直接遊ぶ。ミス・クリアは FLASH_MS だけ出して編集画面へ戻る。プレイ中は Back to editor か Esc でいつでも戻れる
  const FLASH_MS = 1000;
  let flashTimer = 0;

  function testPlay() {
    if (!custom || !Custom.canTest(custom.data)) return;
    finishStroke();
    play(Custom.toStage(custom.data, true), 'test');
  }

  // 視点（cam）は Test play の前のまま。押しっぱなしで戻ってきたキーは、離すまで編集画面では無視する
  function backToEditor() {
    clearTimeout(flashTimer);
    flashTimer = 0;
    stale = new Set(down);
    show('edit');
  }

  playBackButton.addEventListener('click', () => {
    if (playFrom === 'test') backToEditor(); else pauseGame();
  });

  editUi.addEventListener('click', (e) => {
    const toolButton = e.target.closest('button[data-tool]');
    const button = e.target.closest('button[data-edit]');
    if (toolButton) selectTool(toolButton.dataset.tool);
    const action = button && button.dataset.edit;
    if (action === 'stage') {
      openStage();
      return;
    }
    if (action === 'menu') {
      finishStroke();
      openMenu();
      return;
    }
    if (action === 'undo') undo();
    else if (action === 'clear') clearStage();
    else if (action === 'check') runCheck();
    else if (action === 'test') {
      testPlay();
      return;
    }
    // スペースや Enter でボタンが押し直されないよう、フォーカスをキャンバスに戻す
    if (toolButton || button) canvas.focus({ preventScroll: true });
  });

  // ---------- 入力 ----------
  const down = new Set(); // 押されているキー（e.code）
  let stale = new Set();  // 一度離すまで無視するキー（Test play から編集画面へ、ポーズからプレイへ押しっぱなしで戻ってきたもの）
  const MOVE_KEYS = { KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0] };

  window.addEventListener('keydown', (e) => {
    down.add(e.code);
    // 設定パネル・Stage ダイアログが出ている間は、Esc で閉じる以外のキーを受けない
    if (screen === 'edit' && (panelCell || !stageOverlay.hidden)) {
      if (e.code === 'Escape') {
        closePanel();
        closeStage();
      }
      return;
    }
    if (screen === 'edit' && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'KeyZ') {
      e.preventDefault();
      undo();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' && playFrom === 'test' && ['play', 'miss', 'clear'].includes(screen)) {
      backToEditor();
      return;
    }
    if (e.code === 'Escape' && screen === 'play') {
      if (!e.repeat) pauseGame();
      return;
    }
    if (e.code === 'Escape' && screen === 'pause') {
      if (!e.repeat) resumeGame();
      return;
    }
    if (stale.has(e.code) && screen === 'play') return; // Resume のとき押しっぱなしだったキー
    if (screen === 'edit') {
      if (stale.has(e.code)) return;
      if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat) {
        e.preventDefault(); // フォーカスのあるボタンが押されないように
        testPlay();
        return;
      }
      const move = MOVE_KEYS[e.code];
      if (move) moveView(move[0], move[1]);
      if (TOOL_OF_KEY[e.code]) selectTool(TOOL_OF_KEY[e.code]);
    }
    if (e.code === 'KeyA') input.left = true;
    else if (e.code === 'KeyD') input.right = true;
    else if (e.code === 'Space' && screen === 'play') {
      e.preventDefault();
      input.jump = true;
      if (!e.repeat) input.queue = JUMP_BUFFER;
    }
  });
  window.addEventListener('keyup', (e) => {
    down.delete(e.code);
    stale.delete(e.code);
    if (e.code === 'KeyA') input.left = false;
    else if (e.code === 'KeyD') input.right = false;
    else if (e.code === 'Space') {
      input.jump = false;
      if (screen === 'play') e.preventDefault();
    }
  });
  const releaseAll = () => {
    input.left = input.right = input.jump = false;
    input.queue = 0;
    down.clear();
    stale.clear();
  };
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

  // ---------- 描画 ----------
  const css = getComputedStyle(document.documentElement);
  const token = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
  const C = {
    bg: token('--bg', '#f4ecee'),
    ink: token('--ink', '#4a1417'),
    field: token('--field', '#fcf7f8'),
    grid: token('--grid', 'rgba(214, 37, 60, .07)'),
    edge: token('--edge', 'rgba(214, 37, 60, .3)'),
    block: token('--block', '#d82f47'),
    blockFill: token('--block-fill', '#fbdfe2'),
    diamond: token('--diamond', '#3d3d3d'),
    goal: token('--goal', '#2b9af3'),
    player: token('--player', '#1b4cd4'),
    platform: token('--platform', '#7a4fd0'),
    key: token('--key', '#e08a00'),
    keyhole: token('--keyhole', '#1f9d6b'),
    water: token('--water', 'rgba(43, 154, 243, .28)'),
  };

  const view = { w: 0, h: 0, dpr: 1 };
  function resize() {
    view.dpr = Math.min(window.devicePixelRatio || 1, 3);
    view.w = canvas.clientWidth;
    view.h = canvas.clientHeight;
    canvas.width = Math.round(view.w * view.dpr);
    canvas.height = Math.round(view.h * view.dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawBlock(x, y) {
    ctx.fillStyle = C.blockFill;
    ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = C.block;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
    ctx.strokeRect(x + 10, y + 10, 12, 12);
  }

  function drawDiamond(x, y) {
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 1.5);
    ctx.lineTo(x + 30.5, y + 16);
    ctx.lineTo(x + 16, y + 30.5);
    ctx.lineTo(x + 1.5, y + 16);
    ctx.closePath();
    ctx.fillStyle = C.field;
    ctx.fill();
    ctx.strokeStyle = C.diamond;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'miter';
    ctx.stroke();
  }

  function drawGoal(x, y, now, still) {
    const cx = x + TILE / 2;
    const cy = y + TILE / 2;
    if (!still && !reduceMotion.matches) { // 広がって消える輪
      const t = (now % 1800) / 1800;
      ctx.globalAlpha = (1 - t) * 0.55;
      ctx.beginPath();
      ctx.arc(cx, cy, 16 + t * 14, 0, Math.PI * 2);
      ctx.strokeStyle = C.goal;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    ctx.arc(cx, cy, TILE / 2, 0, Math.PI * 2);
    ctx.fillStyle = C.goal;
    ctx.fill();
  }

  function drawPlayer(x, y) {
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 1);
    ctx.lineTo(x + 31, y + 31);
    ctx.lineTo(x + 1, y + 31);
    ctx.closePath();
    ctx.fillStyle = C.player;
    ctx.fill();
  }

  // ---------- 新しいブロック ----------
  // プラットフォーム（静止・移動）: マスの上半分 32×16。左右は 1 本線、上下は二重線で、二重線の間以外を塗る
  function drawPlatform(x, y) {
    ctx.fillStyle = C.platform;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(x + 2, y + 6, TILE - 4, 4);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = C.platform;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    for (const dy of [1, 5, 11, 15]) { ctx.moveTo(x, y + dy); ctx.lineTo(x + TILE, y + dy); }
    ctx.moveTo(x + 1, y + 1); ctx.lineTo(x + 1, y + 15);
    ctx.moveTo(x + TILE - 1, y + 1); ctx.lineTo(x + TILE - 1, y + 15);
    ctx.stroke();
  }

  // 移動プラットフォームの矢印: 向きに合わせた山形を、速さ Low / Middle / High で 1 / 2 / 3 個、マスの下半分に描く
  function drawArrows(x, y, dir, speed) {
    const n = speed + 1;
    const gap = 8;
    const cy = y + 24;
    ctx.strokeStyle = C.platform;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const cx = x + TILE / 2 + (i - (n - 1) / 2) * gap;
      ctx.moveTo(cx - dir * 3, cy - 4);
      ctx.lineTo(cx + dir * 3, cy);
      ctx.lineTo(cx - dir * 3, cy + 4);
    }
    ctx.stroke();
  }

  function drawWater(x, y) {
    ctx.fillStyle = C.water;
    ctx.fillRect(x, y, TILE, TILE);
  }

  // 鍵: 輪・軸・歯。bob は上下の揺れ（px）
  function drawKey(x, y, bob) {
    const cx = x + 16;
    ctx.strokeStyle = C.key;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, y + 9 + bob, 5, 0, Math.PI * 2);
    ctx.moveTo(cx, y + 14 + bob);
    ctx.lineTo(cx, y + 27 + bob);
    ctx.moveTo(cx, y + 22 + bob);
    ctx.lineTo(cx + 5, y + 22 + bob);
    ctx.moveTo(cx, y + 27 + bob);
    ctx.lineTo(cx + 4, y + 27 + bob);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  // 鍵穴: 四角ブロックの見た目の、内側の線を前方後円墳の形（上が円、下が台形）にして中を塗る
  function drawKeyhole(x, y) {
    ctx.fillStyle = C.keyhole;
    ctx.globalAlpha = 0.18;
    ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = C.keyhole;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
    ctx.beginPath();
    ctx.arc(x + 16, y + 12.5, 4.5, 0, Math.PI * 2);
    ctx.moveTo(x + 14, y + 15.5);
    ctx.lineTo(x + 18, y + 15.5);
    ctx.lineTo(x + 21, y + 24);
    ctx.lineTo(x + 11, y + 24);
    ctx.closePath();
    ctx.fillStyle = C.keyhole;
    ctx.fill();
  }

  // ---------- 画像の保存 ----------

  // タイトルからファイル名を作る。使えない文字と制御文字を除き、空なら untitled
  function imageFileName(title) {
    const name = String(title)
      .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, '')
      .trim()
      .replace(/\.+$/, '')
      .trim();
    return (name || 'untitled') + '.png';
  }

  const IMAGE_BAND = 40;

  // ステージ全体を等倍の別 canvas に描き、PNG で保存する
  async function saveImage() {
    if (!custom) return;
    const d = custom.data;
    try { await document.fonts.ready; } catch (e) { /* フォントが無くても描く */ }
    const off = document.createElement('canvas');
    off.width = d.cols * TILE;
    off.height = IMAGE_BAND + d.rows * TILE;
    const c2 = off.getContext('2d');
    c2.fillStyle = C.bg;
    c2.fillRect(0, 0, off.width, IMAGE_BAND);
    c2.fillStyle = C.ink;
    c2.font = '600 18px "Chakra Petch", system-ui, sans-serif';
    c2.textBaseline = 'middle';
    c2.fillText(d.title || '(Untitled)', 12, IMAGE_BAND / 2, off.width - 24);
    c2.save();
    c2.translate(0, IMAGE_BAND);
    const prevCtx = ctx;
    try {
      drawStage(d, null, 0, 0, 0, { arrows: true, still: true, ctx: c2, view: { w: off.width, h: off.height } });
      ctx = c2;
      drawMarks(d);
    } finally {
      ctx = prevCtx;
    }
    c2.restore();
    const blob = await new Promise((resolve) => off.toBlob(resolve, 'image/png'));
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = imageFileName(d.title);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // s: { cols, rows, grid, goal, （プレイ中は movers）, （エディタは opts） }。
  // play: プレイ中の自機の状態（got・open・mv）か null（エディタ・背景・画像。足場は置いた位置、鍵と鍵穴はすべて描く）。
  // ox, oy: ステージの左上の画面上の位置。opt: { arrows: 足場の矢印, still: アニメーションを止める, ctx: 描き先, view: { w, h } 見える範囲 }
  function drawStage(s, play, ox, oy, now, opt = {}) {
    const prevCtx = ctx;
    if (opt.ctx) ctx = opt.ctx;
    try {
      const { cols, rows } = s;
      const W = cols * TILE;
      const H = rows * TILE;
      const vw = (opt.view || view).w;
      const vh = (opt.view || view).h;
      const still = !!opt.still || reduceMotion.matches;

      ctx.fillStyle = C.field;
      ctx.fillRect(0, 0, W, H);

      ctx.beginPath();
      for (let c = 1; c < cols; c++) { ctx.moveTo(c * TILE + 0.5, 0); ctx.lineTo(c * TILE + 0.5, H); }
      for (let r = 1; r < rows; r++) { ctx.moveTo(0, r * TILE + 0.5); ctx.lineTo(W, r * TILE + 0.5); }
      ctx.strokeStyle = C.grid;
      ctx.lineWidth = 1;
      ctx.stroke();

      // 枠。下の端は落ちるとミスなので破線
      ctx.strokeStyle = C.edge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-1, H);
      ctx.lineTo(-1, -1);
      ctx.lineTo(W + 1, -1);
      ctx.lineTo(W + 1, H);
      ctx.stroke();
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(-1, H + 1);
      ctx.lineTo(W + 1, H + 1);
      ctx.stroke();
      ctx.setLineDash([]);

      const c0 = Math.max(0, Math.floor(-ox / TILE));
      const c1 = Math.min(cols - 1, Math.floor((vw - ox) / TILE));
      const r0 = Math.max(0, Math.floor(-oy / TILE));
      const r1 = Math.min(rows - 1, Math.floor((vh - oy) / TILE));
      const keys = play ? R.keysOf(s) : null;
      const bob = still ? 0 : Math.sin(now / 280) * 2;
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const i = r * cols + c;
          const v = s.grid[i];
          if (!v) continue;
          const x = c * TILE;
          const y = r * TILE;
          if (v === BLOCK) drawBlock(x, y);
          else if (v === DIAMOND) drawDiamond(x, y);
          else if (v === PLATFORM) drawPlatform(x, y);
          else if (v === WATER) drawWater(x, y);
          else if (v === KEY) {
            if (!(play && (play.got >> keys.indexOf(i)) & 1)) drawKey(x, y, bob);
          } else if (v === KEYHOLE) {
            if (!(play && play.open)) drawKeyhole(x, y);
          } else if (v === MOVER && !play) { // 置いた位置の移動プラットフォーム
            drawPlatform(x, y);
            const o = s.opts && s.opts.get(i);
            if (opt.arrows && o) drawArrows(x, y, o.dir ? 1 : -1, o.speed);
          }
        }
      }
      // プレイ中の移動プラットフォームは mv の位置に描く
      if (play && s.movers) {
        s.movers.forEach((m, i) => {
          const a = play.mv[2 * i];
          const x = opt.alpha === undefined ? a : Math.round((play.prevMv[2 * i] + (a - play.prevMv[2 * i]) * opt.alpha) * opt.dpr) / opt.dpr;
          if (x + TILE < -ox || x > vw - ox) return;
          drawPlatform(x, m.r * TILE);
        });
      }
      if (s.goal) drawGoal(s.goal.c * TILE, s.goal.r * TILE, now, !!opt.still);
    } finally {
      ctx = prevCtx;
    }
  }

  // テスト開始位置（△）。自機と同じ形を輪郭だけで描く
  function drawTestStart(x, y) {
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 3.5);
    ctx.lineTo(x + 29.5, y + 30);
    ctx.lineTo(x + 2.5, y + 30);
    ctx.closePath();
    ctx.strokeStyle = C.player;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // カスタムステージの印。スタートは自機と同じ ▲ をマスの底にのせる。ゴールは drawStage が描く
  function drawMarks(d) {
    const top = (m) => (m.r + 1) * TILE - HIT_BOTTOM;
    if (d.test) drawTestStart(d.test.c * TILE, top(d.test));
    if (d.start) drawPlayer(d.start.c * TILE, top(d.start));
  }

  // 視点の中心 (cx, cy) を画面の中央に映すときの、ステージの左上の画面上の位置。端数は dpr に合わせて丸める
  function viewOffset(cx, cy) {
    const { w, h, dpr } = view;
    return [Math.round((w / 2 - cx) * dpr) / dpr, Math.round((h / 2 - cy) * dpr) / dpr];
  }

  // 編集画面で、カーソルの下のマスを枠で示す
  function drawHover() {
    if (!pointer) return;
    const { c, r } = cellAt(pointer.x, pointer.y);
    if (c < 0 || c >= custom.data.cols || r < 0 || r >= custom.data.rows) return;
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = C.player;
    ctx.lineWidth = 2;
    ctx.strokeRect(c * TILE + 1, r * TILE + 1, TILE - 2, TILE - 2);
    ctx.globalAlpha = 1;
  }

  // タイトルなどの背景の視点。ステージの上をゆっくり動く
  function driftView(now, cols, rows) {
    const t = reduceMotion.matches ? 0 : now;
    const w = cols * TILE;
    const h = rows * TILE;
    return [
      w / 2 + Math.sin(t * 0.00009) * w * 0.3,
      h / 2 + Math.sin(t * 0.00013 + 1) * h * 0.25,
    ];
  }

  function render(now, alpha) {
    const { w, h, dpr } = view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, w, h);

    let s = stage;
    let marks = null; // カスタムステージを描くときは、自機の代わりに印を描く
    let px = 0;
    let py = 0;
    let cx;
    let cy;
    if (screen === 'edit' || (custom && BACKDROP.includes(screen))) {
      marks = custom.data;
      s = marks; // custom.data（cols・rows・grid・opts・goal）をそのまま描く
      [cx, cy] = screen === 'edit' ? [cam.x, cam.y] : driftView(now, s.cols, s.rows);
    } else if (screen === 'title' || BACKDROP.includes(screen)) {
      s = demo;
      px = s.start.c * TILE;
      py = (s.start.r + 1) * TILE - HIT_BOTTOM;
      [cx, cy] = driftView(now, s.cols, s.rows);
    } else { // 自機が画面の中央に来るように
      px = Math.round((player.prevX + (player.x - player.prevX) * alpha) * dpr) / dpr;
      py = Math.round((player.prevY + (player.y - player.prevY) * alpha) * dpr) / dpr;
      cx = px + TILE / 2;
      cy = py + TILE / 2;
    }
    const [ox, oy] = viewOffset(cx, cy);
    ctx.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
    const inPlay = !marks && screen !== 'title' && !BACKDROP.includes(screen);
    drawStage(s, inPlay ? player : null, ox, oy, now, { arrows: screen === 'edit', alpha, dpr });
    if (marks) drawMarks(marks); else drawPlayer(px, py);
    if (screen === 'edit') drawHover();
  }

  let last = 0;
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = last ? Math.min(now - last, 100) : 0;
    last = now;
    if (screen === 'play') {
      acc += dt;
      while (acc >= TICK_MS) {
        acc -= TICK_MS;
        const result = tick();
        if (result) {
          acc = 0;
          show(result);
          if (playFrom === 'test') flashTimer = setTimeout(backToEditor, FLASH_MS);
          break;
        }
      }
    }
    render(now, screen === 'play' || screen === 'pause' ? acc / TICK_MS : 1);
  }
  requestAnimationFrame(frame);
})();
