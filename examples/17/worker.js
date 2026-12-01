// #17 Randactions 2: 画面と別のスレッドで、重い計算をする。受け取るメッセージは 2 種類。
//   { mode }: 難易度つきのステージを作り、{ mode, stage } を返す（stage.grid の中身は移譲する）
//   { check, stage }: Custom Mode の Check。stage の到達判定（solve）をし、{ check, presses } を返す（check は main.js が付けた番号）
//   stage は grid・start・goal のほか、cols・rows（大きさ）と movers（動く足場の設定）を持つ。structured clone でそのまま届く
importScripts('/examples/17/core.js');

self.addEventListener('message', (e) => {
  const R = self.Randactions;
  if (e.data.check != null) {
    const { check, stage } = e.data;
    let presses = null; // solve が例外を投げたら null（Too complex to check）
    try { presses = R.solve(stage); } catch (err) { /* 判定できなかった */ }
    self.postMessage({ check, presses });
    return;
  }
  const { mode } = e.data;
  const stage = R.generateStage(mode, R.newSeed());
  self.postMessage({ mode, stage }, [stage.grid.buffer]);
});
