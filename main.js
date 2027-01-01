{
// ===== ここを かえると あそびかたが かわる =====
// レベル: r=穴の 太さ、bend=まがりぐあい、waxes=耳垢の 数、gap=耳垢と 耳垢の 間、go=奥へ 進む はやさ、vmax=引っぱって よい はやさ、pinch=せまい 所の 数
const LEVELS = [
  { r: 1.12, bend: .20, waxes: 5, gap: 1.9, go: 1.8, vmax: 1.0, pinch: 0 },
  { r: 1.04, bend: .32, waxes: 6, gap: 2.0, go: 1.9, vmax: .92, pinch: 1 },
  { r: .97, bend: .42, waxes: 8, gap: 2.0, go: 2.0, vmax: .85, pinch: 2 },
  { r: .90, bend: .50, waxes: 9, gap: 2.1, go: 2.1, vmax: .78, pinch: 3 },
  { r: .83, bend: .58, waxes: 11, gap: 2.1, go: 2.2, vmax: .72, pinch: 4 }
];
const HOLD = .16;            // 何秒 押すと 進みはじめるか
const RIM = [4, 4, 5, 5, 6]; // 穴を ふさぐ 超大物の、まわりを いくつに 分けて はがすか
const HEAVY = 1.9;           // 超大物を 丸ごと 引っこ抜くのに 引っぱる 長さ（ふつうの 何倍か）
const TIP = .05;             // ピンセットの 先の 太さ（あたり判定）
const PULL = .36;            // 耳垢を 取るのに 引っぱる 長さ（画面の 高さの 何倍か）
const SNAP = 2.4;            // 速すぎたときの ちぎれやすさ（大きいほど すぐ ちぎれる）
const FEEL = 1;              // 指と ピンセットの 動きの 比
const CAM = 2.25;            // カメラと ピンセットの 先の きょり
// 耳垢の 種類: name=名前、pile=皮の かさなりかた（mimi.js の PILE）、c1,c2=色、wet=つや、size=大きさ
const D = { wet: 0, long: .16, weak: 1 };
const KINDS = {
  usukawa: { ...D, name: '大きな薄皮', pile: 'sheet', c1: [.58, .50, .34], c2: [.90, .86, .74], size: 1.15 },
  kasabuta: { ...D, name: 'かさぶたみたいなの', pile: 'scab', c1: [.44, .32, .15], c2: [.82, .70, .46], size: 1.05 },
  uroko: { ...D, name: 'うろこみたいなの', pile: 'scale', c1: [.52, .42, .22], c2: [.88, .80, .58], size: 1.05 },
  kurukuru: { ...D, name: 'くるくるの皮', pile: 'roll', c1: [.60, .53, .38], c2: [.92, .88, .76], size: 1.1 },
  fuwa: { ...D, name: 'ふわふわボソボソ', pile: 'fluff', c1: [.60, .54, .40], c2: [.93, .90, .80], size: 1.1 },
  kona: { ...D, name: '粉ふきの山', pile: 'dust', c1: [.62, .58, .50], c2: [.94, .92, .87], size: 1.1 },
  kachi: { ...D, name: 'カチカチの塊', pile: 'rock', c1: [.34, .20, .075], c2: [.74, .56, .30], size: 1.05, weak: .9 },
  kabe: { ...D, name: '壁いっぱいの皮', pile: 'wide', c1: [.56, .47, .28], c2: [.90, .84, .66], size: 1.1 },
  haiiro: { ...D, name: '灰色の古い皮', pile: 'scab', c1: [.34, .31, .27], c2: [.72, .68, .61], size: 1.15 },
  oomono: { ...D, name: '超大物', pile: 'rock', plug: 1, c1: [.36, .23, .09], c2: [.84, .70, .43], size: 1, weak: .85 },
  nettori: { name: 'ねっとり', c1: [.27, .08, .012], c2: [.60, .24, .035], wet: .85, long: 1.25, thin: .56, rough: .34, dry: 0, weak: .9, size: 1 }
};
// レベルごとの 出る じゅんばん（さいごは 超大物）
const ORDER = [
  ['usukawa', 'fuwa', 'kasabuta', 'kurukuru', 'oomono'],
  ['fuwa', 'kabe', 'uroko', 'kachi', 'nettori', 'oomono'],
  ['kona', 'fuwa', 'haiiro', 'kabe', 'uroko', 'kachi', 'usukawa', 'oomono'],
  ['kabe', 'fuwa', 'kona', 'usukawa', 'kachi', 'nettori', 'kurukuru', 'haiiro', 'oomono'],
  ['uroko', 'haiiro', 'kurukuru', 'kabe', 'kachi', 'kona', 'nettori', 'usukawa', 'fuwa', 'kabe', 'oomono']
];

const $ = i => document.getElementById(i), stage = $('stage'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ================= 記録（この ブラウザの 中だけ） =================
const KEY = 'iori-mimi-souji'; let save = { open: 1, done: {} };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.done) save = { ...save, ...s }; } catch (e) {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

// ================= 音 =================
let ac, out, noise, bed, mute = false;
function audioOn() {
  try {
    if (ac) { if (ac.state !== 'running') ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)(); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}   // マナーモードでも 鳴るように
    out = ac.createGain(); out.gain.value = mute ? 0 : .8; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 耳の 中の「ゴーッ」という 低い 音
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(); bed = ac.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 130; bed.gain.value = .10; s.connect(f); f.connect(bed); bed.connect(out); s.start();
  } catch (e) { ac = null; }
}
// 短い「カサッ」の 1つぶ。f=高さ、pan=左右
function grain(f, dur, vol, wait = 0, pan = 0, q = 1.2) {
  if (!ac || mute) return; const t = ac.currentTime + wait, s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + .0015); v.gain.exponentialRampToValueAtTime(.0004, t + dur); s.connect(b); b.connect(v);
  if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = lim(pan, -1, 1); v.connect(p); p.connect(out); } else v.connect(out); s.start(t, Math.random() * 1.8, dur + .02);
}
const rnd = (a, b) => a + Math.random() * (b - a);
// かわいた 耳垢の「カサッ」。小さい つぶを たくさん ばらばらに ならべる。crisp=「パリッ」の 強さ
function kasa(vol = 1, n = 16, len = .1, pan = 0, crisp = .4) {
  for (let i = 0; i < n; i++) { const w = Math.random(); grain(rnd(2800, 9500), rnd(.003, .016), rnd(.16, .62) * vol * (1 - w * .6), w * len, pan + rnd(-.3, .3), rnd(.7, 2.6)); }
  if (Math.random() < crisp) grain(rnd(1700, 3600), rnd(.008, .02), .5 * vol, Math.random() * len, pan, 2.2);
}
function tone(type, f0, f1, len, vol, wait = 0) { if (!ac || mute) return; const t = ac.currentTime + wait, o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(vol, t + .004); v.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(v); v.connect(out); o.start(t); o.stop(t + len); }
const SND = {
  grab: () => { tone('sine', 2900, 2700, .07, .05); kasa(1, 18, .1, 0, 1); },
  off: () => { kasa(1.25, 60, .42, 0, 1); for (let i = 0; i < 5; i++) grain(rnd(1300, 3200), .02, .6, i * .035 + rnd(0, .02), rnd(-.4, .4), 1.8); tone('sine', 190, 95, .13, .22, .03); },   // ペリペリッ…カサッ
  peel: () => { kasa(.95, 12, .06, rnd(-.4, .4), .8); },   // 皮が 1まい はがれる 音
  snap: () => { grain(3400, .03, .9, 0, 0, .7); grain(1500, .05, .7, .008, 0, .8); kasa(1.4, 10, .1); },             // ブチッ
  out: () => { tone('sine', 150, 60, .35, .8); grain(420, .2, .9, 0, 0, .7); tone('square', 220, 110, .4, .1, .05); },
  beat: k => { tone('sine', 62, 44, .12, .5 * k); tone('sine', 56, 40, .12, .35 * k, .15); },
  gori: (k = 0) => { tone('sawtooth', rnd(58, 80), rnd(42, 55), .13, .10 + .10 * k); grain(rnd(220, 480), .09, .55, 0, rnd(-.3, .3), 1.1); kasa(.9, 12, .1, 0, 1); },     // ゴリッ…
  zubo: () => { tone('sine', 95, 330, .16, .6); tone('sine', 210, 70, .3, .5, .15); grain(600, .18, .9, .12, 0, .7); kasa(1.5, 90, .8, 0, 1); for (let i = 0; i < 9; i++) grain(rnd(900, 2600), .03, .8, .1 + i * .05, rnd(-.5, .5), 1.6); },   // ズボッ！！
  slip: () => { tone('sine', 900, 320, .12, .22); kasa(1, 16, .1, 0, 1); },     // ツルッ
  drop: () => { grain(1300, .05, .3, 0, 0, .7); kasa(.9, 22, .2); },
  clear: () => [784, 988, 1175, 1568].forEach((f, i) => tone('sine', f, f, .5, .16, i * .1)),
  tap: () => tone('sine', 620, 880, .08, .2)
};
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

// ================= ゲームの 中身 =================
let stay = 0, backFrom = null, lv = 0, canal, mesh = {}, waxes = [], pieces = [], bits = [];
let mode = 'title', T = [0, 0, 0], z = 0, held = null, holdT = 0, now = 0, modeT = 0, gone = false;   // T: ピンセットの 先
let L = 0, want = 0, from = 0, speed = 0, tension = 0, grabAt = [0, 0, 0], hw = null, tail = null, tailV = [0, 0, 0], snaps = 0, danger = 0, beatT = 0, kasaT = 0, shake = 0, taught = {};
let cam = [0, 0, -CAM], look = [0, 0, 1], cut = true, titleDir = 1;
const scene = s => stage.dataset.scene = s, hint = (t, sec = 0) => { if (now < stay && !sec) return; stay = now + sec; if ($('hint').textContent !== t) $('hint').textContent = t; };
const setMode = m => { mode = m; modeT = 0; };

function build(n) {
  for (const k in mesh) mesh[k].free(); waxes.forEach(freeWax); pieces.forEach(p => p.m && p.m.free()); if (hw) hw.m.free(); hw = null;
  lv = n; const q = LEVELS[n], R = dice(n * 97 + 5); canal = { r: q.r, bend: q.bend, p: [R() * 6, R() * 6, R() * 6, R() * 6], pinch: [], len: 3.5 + (q.waxes - 1) * q.gap + .8 };
  for (let i = 0; i < q.pinch; i++) canal.pinch.push(3 + (Math.round((i + .5) * q.waxes / q.pinch) - .5) * q.gap);
  waxes = []; pieces = []; bits = []; peeled = 0; let a = R() * TAU;
  for (let i = 0; i < q.waxes; i++) { a += 1.7 + R() * 2.6; if (KINDS[ORDER[n][i]].plug) plug(3.5 + i * q.gap, RIM[n], R); else waxes.push(newWax(3 + i * q.gap, a, ORDER[n][i], .62 + .38 * q.r, R())); }
  mesh = { speck: speckMesh(canal, R), skin: tunnelMesh(canal), drum: drumMesh(canal), hair: hairMesh(canal, R) }; stain(mesh.skin, waxes);
}
function newWax(z, a, kind, size, seed) {
  size *= KINDS[kind].size; if (KINDS[kind].pile) return dryWax(z, a, KINDS[kind], size, dice(seed * 1e9 | 0));
  const o = center(canal, z), p = wallAt(canal, z, a), N = unit([o[0] - p[0], o[1] - p[1], 0]), K = KINDS[kind];
  const w = { ...K, z, seed, size, N, A: add(p, N, -.035), h: .42 * size, a: .27 * size, b: .23 * size, m: waxMesh(), kids: [], gone: false }; shapeRest(w);
  // まわりの 小さい かけら
  for (let i = 0; i < 7; i++) { const r = dice(seed * 1e6 + i * 31 | 0), az = a + (r() - .5) * .75 * size, kz = z + (r() - .5) * .85 * size, kp = wallAt(canal, kz, az), s = .16 + r() * .2, k = { ...K, seed: seed + i * .37, N, A: add(kp, N, -.012), h: .22 * s, a: .3 * s, b: .24 * s, m: waxMesh() }; shapeRest(k); w.kids.push(k); }
  return w;
}
// かわいた 耳垢を 1つ つくる
function dryWax(z, a, K, size, R) {
  const o = center(canal, z), p = wallAt(canal, z, a), N = unit([o[0] - p[0], o[1] - p[1], 0]), w = { ...K, z, z0: z, ang: a, rad: canal.r, size, N, A: p, h: .3 * size, b: .3 * size, a: .3 * size, seed: R(), gone: false };
  const list = PILE[K.pile](R).map(f => ({ ...f, x: f.x * size, y: f.y * size, rx: f.rx * size, ry: f.ry * size, h: f.h * size, dome: f.dome * size, wr: f.wr * size, cx: f.cx * size, cy: f.cy * size })); setFlakes(w, list); return w;
}
// 穴を まるごと ふさぐ 超大物: まわりの ふち n こ と、さいごの 真ん中
function plug(z, n, R) {
  let r = 9; for (let a = 0; a < TAU; a += .3) r = Math.min(r, wall(canal, z, a)); r *= 1.04; const o = center(canal, z), a0 = R() * TAU, tones = ['oomono', 'kachi', 'kasabuta'];
  for (let i = 0; i <= n; i++) { const core = i === n, a = a0 + i / n * TAU, K = KINDS[core ? 'oomono' : tones[i % 3]], w = { ...KINDS.oomono, c1: K.c1, c2: K.c2, z, z0: z, plug: 1, core, face: 1, heavy: core ? HEAVY : 1, r, size: .8, N: [0, 0, -1], A: core ? [o[0], o[1], z] : wallAt(canal, z, a), h: .3, a: .3, b: .3, seed: R(), gone: false }; setFlakes(w, core ? corePile(R, r) : rimPile(R, a, n, r)); waxes.push(w); }
}
function setFlakes(w, list) { if (w.f) w.f.m.free(); w.f = new Flakes(canal, w, list); w.m = w.f.m; w.kids = []; const near = list.reduce((a, b) => Math.hypot(a.x, a.y) - a.rx < Math.hypot(b.x, b.y) - b.rx ? a : b); w.z = w.face ? w.z0 - w.r * .44 : w.z0 + near.y; w.aim = near.c; }
function shapeRest(w) { waxShape(w.m.d, w, add(w.A, w.N, w.h), 0, 0, 0); w.m.up(); }
const freeWax = w => { w.m.free(); w.kids.forEach(k => k.m.free()); };
const parts = w => w.core ? waxes.filter(x => x.plug) : [w];   // 超大物は、ふちも 真ん中も 合わせて 丸ごと 1こ
const left = () => waxes.filter(w => !w.gone).length, current = () => waxes.find(w => !w.gone);

function start(n) {
  build(n); held = null; stay = 0; z = 0; T = [0, 0, 0]; snaps = 0; danger = 0; cut = true; setMode('play'); scene('play'); $('end').hidden = $('gauge').hidden = true;
  $('lv').textContent = `レベル ${n + 1}`; count(); hint('長押しで奥へ進む');
}
const rims = () => waxes.filter(w => w.plug && !w.core && !w.gone).length;
const count = () => { const n = waxes.filter(w => !w.gone && !w.plug).length; $('left').textContent = n ? `耳垢 あと${n + 1}` : rims() ? `超大物 あと${rims()}か所` : '超大物を引っこ抜け！'; };
function title() { build(Math.min(save.open, LEVELS.length) - 1); z = 1.1; titleDir = 1; cut = true; setMode('title'); scene('title'); $('end').hidden = $('gauge').hidden = true; levels(); }
function levels() { $('levels').replaceChildren(...LEVELS.map((_, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = i + 1; b.setAttribute('aria-label', `レベル ${i + 1}`); b.disabled = i >= save.open; b.className = (save.done[i] ? 'done ' : '') + (i === lv ? 'now' : ''); b.addEventListener('click', () => { audioOn(); SND.tap(); start(i); }); return b; })); }

function grab(w) {
  hw = null; setMode('grab'); L = want = from = speed = tension = 0; grabAt = [...T]; if (w.f) { const f = w.hit || w.f.list[0]; w.top = add(f.c, w.N, .02); w.f.hold(w.top); w.qt = [...f.q]; peeled = 0; if (w.core) for (const x of parts(w)) x.f.hold(w.top, w.r * 1.25); } else w.top = add(w.A, w.N, w.h * .86); SND.grab(); buzz(12); $('gauge').hidden = false; danger = 0; if (held) held.o = null; hint(w.core ? 'ゆ〜っくり引っこ抜いて！' : 'ゆっくり引っぱって！'); if (w.core) SND.gori(); goriT = 0;
}
// 耳垢の かたまりが 取れて、ピンセットに くっついて くる
function carry(w, cutOff) {
  if (w.core) { hw = w; w.parts = parts(w); w.parts.forEach(x => x.loose = false); tail = add(T, up, -.4); tailV = [0, 0, 0]; pieces.push(w); $('gauge').hidden = true; return; }
  if (w.f) {   // かわいた 耳垢: はがれた 皮だけ もっていく
    let take = w.f.list; if (!w.f.top) { w.top = add(take[0].c, w.N, .02); w.f.hold(w.top); w.qt = take[0].q; }
    if (cutOff) { const cut = .22 + .5 * L, by = f => f.far / w.f.reach; take = w.f.list.filter(f => by(f) <= cut); let rest = w.f.list.filter(f => by(f) > cut); for (const f of take) if (f.big || f.dome) rest.push({ ...f, rx: f.rx * .72, ry: f.ry * .72, dome: f.dome * .75, x: f.x + f.rx * .15, seed: f.seed + .31 }); if (!rest.length) rest = [take[take.length - 1]]; w.rest = rest; }
    hw = { ...w, snapped: cutOff }; hw.f = new Flakes(canal, w, take.map(f => ({ ...f }))); hw.f.hold(w.top); hw.m = hw.f.m; tail = add(T, up, -.4); tailV = [0, 0, 0]; pieces.push(hw); $('gauge').hidden = true; hint(''); return;
  }
  hw = { ...w, m: waxMesh(), kids: [], h: w.h, seed: w.seed + (cutOff ? .13 : 0), long: w.long * (cutOff ? .32 : .62), snapped: cutOff }; tail = cutOff ? mix3(w.A, T, .5) : [...w.A]; tailV = [0, 0, 0];
  pieces.push(hw); $('gauge').hidden = true; hint('');
}
let peeled = 0, goriT = 0;
function crumbs(p, n, w, v = 1) { for (let i = 0; i < n; i++) bits.push({ p: [...p], v: [rnd(-1, 1) * v, rnd(-.6, 1.2) * v, rnd(-1.4, .4) * v], r: rnd(.004, .013), q: rnd(-1.2, 1.2), c: w.f ? mix3(w.c2, [.92, .90, .85], Math.random()) : mix3(w.c1, w.c2, Math.random()), t: rnd(.4, 1) }); }
// ふちが 浮いた（切りはなさない）/ 速すぎて すべった
function letGo(w, t, sec) { $('gauge').hidden = true; z = w.z - .2; const o = center(canal, z); back = [o[0], o[1], z]; backFrom = [...T]; setMode('back'); hint(t, sec); }
function lifted(w) { w.gone = w.loose = true; SND.off(); buzz([15, 30, 25]); crumbs(T, 40, w, .9); shake = .2; count(); letGo(w, rims() ? `ベリッ！ あと${rims()}か所` : '全部浮いた！ 引っこ抜こう！', .8); }
function slipped(w) { SND.slip(); buzz(25); shake = .2; crumbs(T, 14, w, 1); if (!w.core) w.f.lift(0, w.r); letGo(w, 'ツルッ！ もっとゆっくり！', 1); }
function pulled() { const w = current(); if (w.plug && !w.core) return lifted(w); w.gone = true; carry(w, false); crumbs(w.f ? w.top : w.A, w.f ? 46 : 16, w, .9); stain(mesh.skin, waxes); if (w.core) { SND.zubo(); buzz([60, 30, 120]); shake = .7; crumbs(w.A, 90, w, 1.6); } else { SND.off(); buzz([15, 30, 25]); } taught.pull = 1; count(); setMode('show'); hint(w.core ? '超大物が丸ごと抜けたー！！' : `${w.name}が取れた！`); }
function snapped() {
  const w = current(); if (w.plug) return slipped(w); snaps++; carry(w, true); crumbs(mix3(w.A, T, .4), 26, w, 1.5); SND.snap(); buzz(40); shake = .35; setMode('show'); hint('ブチッ！ ちぎれた…');
  if (w.f) { setFlakes(w, w.rest); w.hit = null; return; }
  w.size = Math.max(w.size * .86, .5); w.h = Math.max(w.h * .74, .2 * w.size); w.a *= .93; w.b *= .93; w.seed += .21; shapeRest(w);
}
function ouch() { setMode('dead'); SND.out(); buzz([80, 40, 80]); shake = 1; hint(''); $('flash').animate([{ opacity: .85 }, { opacity: 0 }], 450); setTimeout(() => { if (mode === 'dead') finish('out', 'アウト！', '「いたっ！」耳の壁に触っちゃった'); }, 550); }
function clear() {
  save.done[lv] = 1; save.open = Math.max(save.open, Math.min(LEVELS.length, lv + 2)); keep(); SND.clear(); setMode('clear'); cut = true; layPieces(); finish('ok', snaps ? 'きれいになった！' : '全部きれいに！', snaps ? `ちぎれた回数 ${snaps}回` : '一回もちぎれなかった');
}
function finish(k, t, p) { scene('end'); const e = $('end'); e.dataset.k = k; $('endT').textContent = t; $('endP').textContent = p; $('next').hidden = k === 'out' || lv + 1 >= LEVELS.length; $('again').hidden = k !== 'out' && !$('next').hidden; e.hidden = false; }

// ---------- クリアの 画面: 取れた 耳垢を ティッシュに ならべる ----------
function layPieces() {
  const big = pieces.find(p => p.core), all = pieces, wide = innerWidth > innerHeight; layGrid(all.filter(p => p !== big), wide);
  if (big) { const m = Math.min(2.5 * tanX, 2.2), s = wide ? Math.min(2.5 * tanY * .92, m) : Math.min(2.5 * tanY * .62, m * 1.5); layOne(big, wide ? -m * .55 : 0, 2.5 * tanY * (wide ? .44 : .02), s, s, 3); }
  sheet ||= new Mesh(new Float32Array([[-5, -5], [5, -5], [-5, 5], [5, 5]].flatMap(([x, y]) => [x, y, 0, 0, 0, -1, x, y, 0])), [0, 1, 2, 2, 1, 3]);
}
function layGrid(pieces, wide) {
  const n = pieces.length, W = innerWidth / innerHeight, cols = Math.min(n, wide ? 4 : n > 12 ? 5 : n > 6 ? 4 : 3), rows = Math.ceil(n / cols), half = Math.min(2.5 * tanX * .92, 2.1) * (wide ? .52 : 1), gx = half * 2 / cols, gy = Math.min(2.5 * tanY * (wide ? .95 : .62) / rows, gx * .8); shades = [];
  pieces.forEach((p, i) => { const c = i % cols, r = i / cols | 0, inRow = r === rows - 1 ? n - r * cols : cols, x = (c - (inRow - 1) / 2) * gx + (wide ? half * .92 : 0), y = 2.5 * tanY * (wide ? .42 : .62) - (r - (rows - 1) / 2) * gy, l = Math.min(gx * .74, p.long * 1.05), a = -.5 + noiseAt(i * .37, .2) * .8, d = [Math.cos(a) * l / 2, Math.sin(a) * l / 2, 0], k = Math.min(1.25, gx / .62);
    if (p.f) return layOne(p, x, y, gx * .86, gy, 1.1);
    const q = { ...p, a: p.a * k, b: p.b * k, N: [0, 0, -1], A: [x - d[0], y - d[1], -.07] }; waxShape(p.m.d, q, [x + d[0], y + d[1], -.07], .8, 1, 1); p.m.up(); shades.push([x, y, l, a, q.b]); });
}
function layOne(p, x, y, w, h, max) {
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const all = p.parts || [p]; for (const { f: { Q } } of all) for (let o = 0; o < Q.length; o += 3) { x0 = Math.min(x0, Q[o]); x1 = Math.max(x1, Q[o]); y0 = Math.min(y0, Q[o + 1]); y1 = Math.max(y1, Q[o + 1]); }
  const k = Math.min(max, w / (x1 - x0), h / (y1 - y0)); for (const q of all) q.f.carry([x, y, -.02], [(x0 + x1) / 2, (y0 + y1) / 2, 0], [1, 0, 0], [0, 1, 0], [0, 0, -1], k); shades.push([x, y, (x1 - x0) * k * .8, 0, (y1 - y0) * k * .5]);
}
let sheet, shades = [];

// ================= ゆび =================
const pos = e => [e.clientX, e.clientY];
cv.addEventListener('pointerdown', e => { audioOn(); if (held) return; held = { id: e.pointerId, p: pos(e), last: pos(e), o: null }; holdT = 0; try { cv.setPointerCapture(e.pointerId); } catch (_) {} if (mode === 'pull') { from = want; held.o = pos(e); } });
cv.addEventListener('pointermove', e => { if (held && e.pointerId === held.id) held.p = pos(e); });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(t, e => { if (held && e.pointerId === held.id) held = null; });
cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => held = null);

// ================= 1コマごとの 動き =================
let W = 1, H = 1, tanX = .4, tanY = .5, fr = [0, 0, 1], rt = [1, 0, 0], up = [0, 1, 0];
function near() { const o = center(canal, T[2]), x = T[0] - o[0], y = T[1] - o[1]; return wall(canal, T[2], Math.atan2(y, x)) - Math.hypot(x, y) - TIP; }   // 壁までの きょり
// 超大物: まわりは どこからでも つかめる。真ん中は、まわりを ぜんぶ はがしてから
function touchPlug(w) {
  if (z < w.z - .12) return false; let m = 9, b = null, g = null; for (const x of waxes) if (x.plug && !x.core === !w.core && !x.gone) for (const f of x.f.list) { const d = Math.hypot(T[0] - f.c[0], T[1] - f.c[1]) - Math.min(f.rx, f.ry) * .5; if (d < m) { m = d; b = f; g = x; } }
  if (m > (w.core ? 0 : TIP)) return false; const i = waxes.indexOf(w), j = waxes.indexOf(g); waxes[i] = g; waxes[j] = w; g.hit = b; return true;
}
function touch(w) { if (w.plug) return touchPlug(w); if (w.f) { let b = 0, m = 9; for (const f of w.f.list) { const d = len(sub(T, f.c)) - Math.min(f.rx, f.ry) * .7; if (d < m) { m = d; b = f; } } w.hit = b; return m < TIP + .035; } const e = add(w.A, w.N, w.h * .85), ab = sub(e, w.A), t = lim(dot(sub(T, w.A), ab) / dot(ab, ab)); return len(sub(T, add(w.A, ab, t))) < w.b * .85 + TIP + .03; }
const pullTo = () => add(add(cam, fr, .95), up, -.08);    // 引っぱって くる 場所（カメラの 前）

const aimHint = w => w.core ? '真ん中をつかんで、丸ごと抜こう！' : w.plug ? '周りから少しずつはがそう' : 'ピンセットを耳垢に当てて';
function step(dt) {
  now += dt; modeT += dt; const q = LEVELS[lv];
  if (mode === 'title') { z += dt * .32 * titleDir; if (z > canal.len - 1.2) titleDir = -1; if (z < 1) titleDir = 1; const o = center(canal, z); T = [o[0] + .16 * Math.sin(now * .7), o[1] - .1 + .1 * Math.sin(now * .9), z]; }
  if (mode === 'play') {
    const w = current();
    if (held) {
      holdT += dt; const k = 2 * CAM * tanY / H * FEEL, dx = held.p[0] - held.last[0], dy = held.p[1] - held.last[1]; held.last = [...held.p];
      T = add(add(T, rt, dx * k), up, -dy * k); T[2] = z;
      if (holdT > HOLD) { const stop = w ? w.z : canal.len, o = z; z = Math.min(stop, z + q.go * dt * smooth(HOLD, HOLD + .3, holdT)); T[2] = z; if (z > o) { if (z > 1.2) hint(taught.go ? '' : '指を動かして、壁をよけて'); if (Math.random() < dt * 5) grain(rnd(500, 1300), .05, .05, 0, rnd(-.5, .5)); } else if (w && z >= stop - .001) hint(aimHint(w)); }
    } else if (w && z > 1) hint(z < w.z - .02 ? '長押しで奥へ進む' : aimHint(w));
    if (w && Math.abs(z - w.z) < 1.6 && touch(w)) { taught.go = 1; grab(current()); }
    else { const d = near(); danger = lim(1 - d / .24); if (d <= 0) return ouch(); if (danger > .15 && now > beatT) { SND.beat(danger); beatT = now + mix(.85, .38, danger); } }
  } else danger = Math.max(0, danger - dt * 3);
  if (mode === 'grab') { const w = current(); T = mix3(grabAt, w.top, smooth(0, .16, modeT)); if (modeT > .3) { setMode('pull'); from = want = 0; if (held) held.o = [...held.p]; } }
  if (mode === 'pull') {
    const w = current(), was = want; if (held) { held.o ||= [...held.p]; want = Math.max(0, from + Math.hypot(held.p[0] - held.o[0], held.p[1] - held.o[1]) / (PULL * H * (w.heavy || 1))); held.last = [...held.p]; }
    const v = Math.max(0, want - was) / Math.max(dt, .001); speed += (v - speed) * (1 - Math.exp(-dt / .07)); const lim1 = q.vmax / w.weak / (w.heavy || 1), over = speed / lim1; tension = lim(tension + (over > 1 ? (over - 1) * SNAP * dt : -.9 * dt), 0, 1);
    L += lim(want - L, -3 * dt, 2.2 * lim1 * dt); $('gauge').querySelector('i').style.left = lim(over * .62) * 100 + '%';
    // かすかな カサカサ。引く はやさに あわせて ふえる
    if (speed > .03 && now > kasaT) { kasa(mix(.5, 1, lim(speed / .8)) * (w.f ? 1 : .5), 9 + 14 * lim(speed) | 0, .1, w.N[0] * -.5); kasaT = now + rnd(.07, .19) / (.7 + lim(speed, 0, 1.2)); if (w.f) crumbs(mix3(w.top, T, .5), 2, w, .35); }
    if (w.plug && !w.core) { const q = curl(w.qt[0], w.qt[1], L * 1.55, w.r); T = [w.top[0] + q[0], w.top[1] + q[1], w.top[2] - q[2]]; w.k = L * 1.55; } const e = pullTo(), a = add(w.top, w.N, .12); const s = smooth(0, 1, L) * .5 + L * .5; if (!w.plug || w.core) T = mix3(mix3(w.top, a, smooth(0, .25, L)), e, s * Math.min(1, w.long * .75 + .2)); if (tension > .1 && !calm) T = add(T, [rnd(-1, 1), rnd(-1, 1), 0], .012 * tension);
    if (tension > .35) hint('速い！ ちぎれちゃう！'); else hint(w.core ? 'ゆ〜っくり引っこ抜いて！' : 'ゆっくり引っぱって！');
    if (w.core && speed > .03) { shake = Math.max(shake, .05 + .10 * L); if (now > goriT) { SND.gori(L); buzz(18); goriT = now + rnd(.16, .3); crumbs(add(w.A, [rnd(-.5, .5) * w.r, rnd(-.5, .5) * w.r, -.3]), 4, w, .5); } }
    if (tension >= 1) return snapped(); if (L >= 1) return pulled();
  }
  if (mode === 'show') {   // 取れた 耳垢を カメラの 前で 見せてから、外へ
    const e = hw.core ? add(add(cam, fr, 1.55), up, .08) : pullTo(), wait = hw.snapped ? .45 : hw.core ? 1.9 : hw.plug ? .6 : .85; T = mix3(T, modeT < wait ? e : add(add(cam, fr, .5), up, -1.1), 1 - Math.exp(-dt * (modeT < wait ? 7 : 11)));
    const l = hw.f ? .4 : hw.long * .8, dir = unit(add([rt[0] * -.55, rt[1] * -.55, rt[2] * -.55], up, -.55 - .15 * Math.sin(now * 5))), goal = add(T, dir, l), acc = add(sub(goal, tail), tailV, -.11); tailV = add(tailV, acc, 130 * dt); tail = add(tail, tailV, dt); const far = sub(tail, T), fl = len(far); if (fl > l * 1.7 && modeT > .15) tail = add(T, far, l * 1.7 / fl);
    if (modeT > wait + .28) { const hwPlug = hw.plug; hw = null; SND.drop(); hint(''); if (!left()) return clear(); const w = current(); z = Math.min(w.z - (w.plug && hwPlug ? .22 : .55), Math.max(z - .5, 0) + (w.plug && hwPlug ? .5 : 0)); const o = center(canal, z); back = [o[0], o[1], z]; setMode('back'); }
  }
  if (mode === 'back') { T = mix3(backFrom || add(add(cam, fr, .5), up, -1.1), back, smooth(0, .3, modeT)); if (modeT >= .3) { T = [...back]; backFrom = null; setMode('play'); if (held) { held.last = [...held.p]; held = null; } } }
  if (mode === 'dead') { const o = center(canal, z); T = mix3(T, [o[0], o[1] - .5, z - 2.4], 1 - Math.exp(-dt * 5)); }
  bits = bits.filter(b => (b.t -= dt) > 0); for (const b of bits) { b.v[1] -= 2.4 * dt; b.p = add(b.p, b.v, dt); }
  for (const x of waxes) if (x.loose && Math.abs(x.k - 1) > .002) { x.k = mix(x.k, 1, 1 - Math.exp(-dt * 9)); if (Math.abs(x.k - 1) <= .002) x.k = 1; x.f.lift(x.k, x.r); }
  shake = Math.max(0, shake - dt * 2.2);
}
let back = [0, 0, 0];

function aim(dt) {
  if (mode === 'clear') { cam = [0, 0, -2.5]; look = [0, 0, 0]; }
  else {
    const zz = mode === 'title' ? z : Math.min(z, canal.len), c = center(canal, zz - CAM), o = center(canal, zz), w = current(), f = (mode === 'grab' || mode === 'pull') && w ? .25 : 0, tx = f ? [mix(o[0], w.A[0], .75), mix(o[1], w.A[1], .75)] : mode === 'play' || mode === 'title' ? T : o;
    const go = [mix(c[0], c[0] + tx[0] - o[0], .22), mix(c[1], c[1] + tx[1] - o[1], .22), zz - CAM + f], n = center(canal, zz + 1.4), lk = [n[0] + (tx[0] - o[0]) * .4, n[1] + (tx[1] - o[1]) * .4, zz + 1.4], k = cut ? 1 : 1 - Math.exp(-dt * 7); cam = mix3(cam, go, k); look = mix3(look, lk, k);
  }
  cut = false; let t = [...look]; if (!calm && mode !== 'clear') { t = add(t, [Math.sin(now * 1.3) * .022 + Math.sin(now * 3.1) * .008, Math.sin(now * 1.7 + 1) * .022 + Math.sin(now * 2.7) * .008, 0]); if (shake) t = add(t, [rnd(-1, 1), rnd(-1, 1), 0], shake * .14); }   // 手で 持った カメラの ゆれ
  fr = unit(sub(t, cam)); rt = unit(cross([0, 1, 0], fr)); up = cross(fr, rt);
}

// ================= かく =================
let scale = 1, slow = 0;
function size() { const r = Math.min(devicePixelRatio || 1, 2) * scale; W = cv.clientWidth; H = cv.clientHeight; const w = Math.max(1, W * r | 0), h = Math.max(1, H * r | 0); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } const a = W / H; tanX = a < 1 ? Math.max(.52, .95 * a) : .56 * a; tanY = tanX / a; gl.viewport(0, 0, w, h); }
let hand = [99, 0, 0], light = [0, 0, 0], gg = 0;
function use(k, w) {
  const { p, u } = prog[k]; gl.useProgram(p); const v3 = (n, a) => u[n] && gl.uniform3f(u[n], a[0], a[1], a[2]), f = (n, a) => u[n] && gl.uniform1f(u[n], a);
  v3('uCam', cam); v3('uR', rt); v3('uUp', up); v3('uF', fr); v3('uL', light); v3('uTip', T); v3('uHand', hand); u.uT && gl.uniform2f(u.uT, tanX, tanY); f('uTime', now % 10); f('uDanger', danger); f('uGuide', gg); f('uEnd', canal.len); f('uWet', w ? w.wet : 0); if (w) { v3('uC1', w.c1); v3('uC2', w.c2); }
}
function draw() {
  size(); gl.clearColor(.02, .005, .004, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  if (mode === 'clear') {
    light = [-1.3, 1.9, -2]; hand = [99, 0, 0]; use('paper'); sheet.draw(); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    const L = shades.map(([x, y, l, a, b]) => { const p = [x + .03, y - .035, -.001], c = [Math.cos(a) * l * .62, Math.sin(a) * l * .62, 0], s = [-Math.sin(a) * (b * .8 + .04), Math.cos(a) * (b * .8 + .04), 0]; return { p, c, s, col: [.05, .035, .02], a: .32 }; }); const m = blobs(L); use('line', { wet: 1, c1: [0, 0, 0], c2: [0, 0, 0] }); m.draw(); m.free(); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    for (const q of pieces) for (const p of q.parts || [q]) { use(p.f ? 'flake' : 'wax', p); p.m.draw(); } return;
  }
  light = add(add(cam, up, .42), rt, -.16); hand = add(add(add(cam, fr, .12), rt, Math.min(.36, tanX * .6)), up, -.62); gg += ((mode === 'play' ? 1 : 0) - gg) * .12;
  use('skin'); mesh.skin.draw(); use('drum'); mesh.drum.draw(); use('flake', KINDS.fuwa); mesh.speck.draw();
  const w = current(), active = (mode === 'grab' || mode === 'pull') && w;
  for (const x of waxes) if ((!x.gone || x.loose) && x.z > cam[2] - .5 && x.z < cam[2] + 11) { use(x.f ? 'flake' : 'wax', x); if (x !== active && !(active && active.core && x.plug)) x.m.draw(); x.kids.forEach(k => k.m.draw()); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); use('line'); mesh.hair.draw(); gl.depthMask(true); gl.disable(gl.BLEND);
  gl.clear(gl.DEPTH_BUFFER_BIT);   // ピンセットは いつも 見えるように
  let gap = .062;
  if (active && w.f) { gap = mode === 'grab' ? mix(.09, .03, smooth(.1, .25, modeT)) : .03; const all = parts(w); let n = 0; if (w.plug && !w.core) { w.f.lift(mode === 'grab' ? 0 : L * 1.55, w.r); n = L * 9 | 0; } else for (const x of all) n += x.f.pull(mode === 'grab' ? w.top : T, L); if (n > peeled && mode === 'pull') { SND.peel(); crumbs(mix3(w.top, T, .3), 3, w, .6); } peeled = Math.max(peeled, n); for (const x of all) { use('flake', x); x.m.draw(); } }
  else if (active) { const s = mode === 'grab' ? 0 : lim(L * 1.15), g = active; waxShape(g.m.d, g, mode === 'grab' ? add(g.A, g.N, g.h) : add(T, unit(sub(T, g.A)), .02), s, lim(L * 1.05), 0); g.m.up(); use('wax', g); g.m.draw(); gap = mode === 'grab' ? mix(.09, .042, smooth(.1, .25, modeT)) : .042; if (s > .1) threads(g, s); }
  if (hw && hw.f) { const g = unit(sub(tail, T)), ang = Math.atan2(dot(g, rt), -dot(g, up)) * .8, c = Math.cos(ang), s = Math.sin(ang), X = add([rt[0] * c, rt[1] * c, rt[2] * c], up, s), Y0 = add([up[0] * c, up[1] * c, up[2] * c], rt, -s), tl = .35 + .2 * Math.sin(now * 3.1), Y = unit(add(Y0, fr, tl)), Z = cross(Y, X); if (dot(Z, fr) > 0) { Z[0] *= -1; Z[1] *= -1; Z[2] *= -1; }
    for (const x of hw.parts || [hw]) { x.f.carry(T, hw.qt, X, Y, Z, hw.core ? .80 : .66, smooth(0, .3, modeT)); use('flake', x); x.m.draw(); } gap = .03; }
  else if (hw) { waxShape(hw.m.d, hw, add(T, unit(sub(T, tail)), .03), hw.snapped ? .55 : .8, 1, 1, tail); hw.m.up(); use('wax', hw); hw.m.draw(); gap = .042; }
  toolShape(hand, T, gap, up); use('metal'); tool.draw();
  if (bits.length) { gl.enable(gl.BLEND); const m = blobs(bits.map(b => ({ p: b.p, c: add([rt[0] * b.r, rt[1] * b.r, rt[2] * b.r], up, b.r * b.q), s: [up[0] * b.r * .6, up[1] * b.r * .6, up[2] * b.r * .6], col: b.c, a: lim(b.t * 4) }))); use('line'); m.draw(); m.free(); gl.disable(gl.BLEND); }
}
// 粉と 影: 四角の 中に 丸を かく
function blobs(L) { const d = new Float32Array(Math.max(1, L.length * 4) * SZ), ix = []; L.forEach((l, i) => { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, y], j) => put(d, i * 4 + j, add(add(l.p, l.c, x), l.s, y), l.col, x, y, l.a)); const b = i * 4; ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }); return new Mesh(d, ix); }
// 耳垢と 壁の 間に のびる 細い 糸
function threads(w, s) {
  const S = unit(cross(w.N, [0, 0, 1])), L = []; for (let i = 0; i < 7; i++) { if (s > .45 + i * .08) continue; const a = i * 2.4 + w.seed * 9, A = add(add(w.A, S, Math.cos(a) * w.b * 1.25), [0, 0, 1], Math.sin(a) * w.a * 1.25), B = mix3(w.A, T, .22 + .05 * i), p = []; for (let k = 0; k <= 6; k++) { const t = k / 6, m = mix3(add(A, w.N, .03), B, t); p.push(add(m, w.N, -.07 * Math.sin(Math.PI * t) * (1 - s))); } L.push({ p, s: unit(cross(sub(B, A), fr)), w: .0065 * (1 - s * .5), taper: .2, c: w.c2, a: .8 }); }
  if (!L.length) return; const m = ribbons(L); gl.enable(gl.BLEND); use('line'); m.draw(); m.free(); gl.disable(gl.BLEND);
}

let last = 0;
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (document.hidden || gone) return; const dt = Math.min(raw, .05);
  step(dt); aim(dt); draw();
  if (raw < .3) { slow = slow * .96 + raw * .04; if (slow > .024 && scale > .5) { scale *= .85; slow = .016; } }    // 重い スマホでは 絵を 少し あらくする
}

// ================= ボタン =================
const tap = (id, f) => $(id).addEventListener('click', () => { audioOn(); SND.tap(); f(); });
tap('go', () => start(lv)); tap('again', () => start(lv)); tap('next', () => start(lv + 1)); tap('home', title);
$('mute').addEventListener('click', () => { mute = !mute; $('mute').setAttribute('aria-pressed', mute); audioOn(); if (out) out.gain.value = mute ? 0 : .8; });
document.addEventListener('visibilitychange', () => { held = null; if (ac) document.hidden ? ac.suspend() : ac.resume(); });
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gone = true; }); cv.addEventListener('webglcontextrestored', () => location.reload());

if (!gl) { $('title').querySelector('div').textContent = 'このブラウザでは3Dの絵が出せません'; }
else { make(); size(); title(); requestAnimationFrame(loop); }
}
