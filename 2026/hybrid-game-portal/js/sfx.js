/* 효과음: 파일 없이 브라우저에서 바로 합성한다 (WebAudio).
   - 포털: 버튼·게임 열기·별점·올리기 등에 밝고 짧은 소리. 발표회 당일(컴퓨터실 모드)과 관리자가 끈 경우에는 나지 않는다
   - 전광판: 새 1~3등·키캡 축하 팡파르 (전광판 화면의 '소리' 단추로 따로 켠다)
   게임 자체 소리는 게임 파일이 정한다 (발표회 날 컴퓨터실 PC는 소리가 꺼져 있다) */

let ac = null, master = null, verb = null, unlocked = false;
const PREF = "ks-sfx";
const st = { allowed: () => true };

function ctx() {
  if (ac) return ac;
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  ac = new C();
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
  master = ac.createGain(); master.gain.value = 0.7;
  master.connect(comp).connect(ac.destination);
  // 짧은 잔향 (공간감): 노이즈로 만든 울림
  verb = ac.createConvolver();
  const len = Math.floor(ac.sampleRate * 1.6), buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  verb.buffer = buf;
  const wet = ac.createGain(); wet.gain.value = 0.22;
  verb.connect(wet).connect(master);
  return ac;
}
function out(g, wet = true) { g.connect(master); if (wet) g.connect(verb); }
const N = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI 번호 → 주파수

/* ----- 악기 ----- */
function bell(f, t, { dur = 0.9, vol = 0.22, type = "sine", bright = 1 } = {}) {
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  out(g);
  [[1, 1], [2.01, 0.35 * bright], [3.98, 0.12 * bright]].forEach(([m, a]) => {
    const o = ac.createOscillator(), og = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f * m, t); og.gain.value = a;
    o.connect(og).connect(g); o.start(t); o.stop(t + dur + 0.05);
  });
}
function pluck(f, t, { dur = 0.18, vol = 0.18, type = "triangle", slide = 0 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); out(g, false); o.start(t); o.stop(t + dur + 0.02);
}
function brass(f, t, { dur = 0.4, vol = 0.16 } = {}) {
  const g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 2;
  lp.frequency.setValueAtTime(f * 1.5, t); lp.frequency.exponentialRampToValueAtTime(f * 7, t + 0.06); lp.frequency.exponentialRampToValueAtTime(f * 3, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.setValueAtTime(vol * 0.85, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
  lp.connect(g); out(g);
  [-7, 0, 6].forEach((det) => { const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.3); });
}
function noise(t, { dur = 0.3, vol = 0.12, type = "highpass", from = 800, to = 8000, q = 0.8 } = {}) {
  const len = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.04, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g); out(g); s.start(t); s.stop(t + dur);
}
function kick(t, vol = 0.5) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine";
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.16);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  o.connect(g); out(g, false); o.start(t); o.stop(t + 0.35);
}
const snare = (t, vol = 0.22) => noise(t, { dur: 0.16, vol, type: "bandpass", from: 1800, to: 2600, q: 0.6 });
const cymbal = (t, vol = 0.1, dur = 1.4) => noise(t, { dur, vol, type: "highpass", from: 6000, to: 9000, q: 0.3 });
function sparkle(t, base = 84, n = 6, step = 0.045, vol = 0.07) { for (let i = 0; i < n; i++) bell(N(base + [0, 4, 7, 12, 16, 19, 24][i % 7]), t + i * step, { dur: 0.5, vol, bright: 0.6 }); }

/* ----- 소리 모음 ----- */
const SOUNDS = {
  tap(t) { pluck(N(84), t, { dur: 0.07, vol: 0.07, type: "sine", slide: 1.25 }); },
  hover(t) { pluck(N(96), t, { dur: 0.04, vol: 0.025, type: "sine" }); },
  // 게임 열기: "띠-롱!" 위로 튀어 오르는 두 음 + 반짝
  openOld(t) { bell(N(88), t, { dur: 0.35, vol: 0.18 }); bell(N(95), t + 0.11, { dur: 0.9, vol: 0.22 }); noise(t, { dur: 0.35, vol: 0.05, from: 2000, to: 9000 }); sparkle(t + 0.16, 91, 4, 0.04, 0.05); },
  star(t, n = 3) { const sc = [72, 74, 76, 79, 84]; bell(N(sc[Math.max(0, Math.min(4, n - 1))] + 12), t, { dur: 0.5, vol: 0.14 }); if (n === 5) sparkle(t + 0.06, 88, 5, 0.035, 0.05); },
  tag(t, on = true) { pluck(N(on ? 86 : 79), t, { dur: 0.09, vol: 0.1, type: "triangle", slide: on ? 1.5 : 0.7 }); },
  submit(t) { [72, 76, 79, 84].forEach((n, i) => bell(N(n), t + i * 0.07, { dur: 0.8, vol: 0.15 })); sparkle(t + 0.3, 88, 6, 0.04, 0.05); },
  record(t) { kick(t, 0.4); brass(N(67), t, { dur: 0.12 }); brass(N(72), t + 0.13, { dur: 0.12 }); brass(N(76), t + 0.26, { dur: 0.5, vol: 0.18 }); cymbal(t + 0.26, 0.08); sparkle(t + 0.3, 88, 7, 0.04); },
  enterOld(t) { noise(t, { dur: 0.9, vol: 0.12, type: "bandpass", from: 300, to: 6000, q: 1.2 }); [60, 67, 72, 76, 79].forEach((n, i) => pluck(N(n + 12), t + 0.15 + i * 0.09, { dur: 0.25, vol: 0.08, type: "sine" })); bell(N(84), t + 0.75, { dur: 1.4, vol: 0.2 }); bell(N(91), t + 0.75, { dur: 1.4, vol: 0.12 }); sparkle(t + 0.8, 91, 7, 0.035, 0.05); },
  bye(t) { bell(N(79), t, { dur: 0.4, vol: 0.14 }); bell(N(84), t + 0.12, { dur: 1, vol: 0.17 }); },
  error(t) { pluck(N(62), t, { dur: 0.14, vol: 0.12, type: "square", slide: 0.9 }); pluck(N(57), t + 0.13, { dur: 0.22, vol: 0.12, type: "square", slide: 0.85 }); },
  shuffle(t) { for (let i = 0; i < 7; i++) pluck(N(72 + i * 2), t + i * 0.035, { dur: 0.05, vol: 0.06, type: "triangle" }); },
  dice(t) { for (let i = 0; i < 6; i++) pluck(N(70 + ((i * 5) % 12)), t + i * 0.055, { dur: 0.04, vol: 0.07, type: "square" }); bell(N(84), t + 0.36, { dur: 0.6, vol: 0.15 }); },
  // 전광판: 새 1등 (큰 팡파르), 2·3등 (짧은 팡파르)
  fanfare1(t) {
    for (let i = 0; i < 10; i++) snare(t + i * 0.05, 0.06 + i * 0.012); // 두구두구
    const s = t + 0.55; kick(s, 0.6); cymbal(s, 0.14, 2.2);
    [[67, 0, 0.11], [67, 0.13, 0.11], [67, 0.26, 0.11], [72, 0.39, 0.7]].forEach(([n, d, l]) => { brass(N(n), s + d, { dur: l, vol: 0.17 }); brass(N(n - 12), s + d, { dur: l, vol: 0.1 }); });
    const s2 = s + 1.15; kick(s2, 0.5); [76, 79, 84].forEach((n) => brass(N(n), s2, { dur: 0.9, vol: 0.11 })); cymbal(s2, 0.12, 2.4);
    sparkle(s2 + 0.05, 91, 7, 0.05, 0.06); bell(N(96), s2 + 0.4, { dur: 1.6, vol: 0.1 });
  },
  fanfare2(t) { kick(t, 0.5); [[67, 0, 0.12], [71, 0.14, 0.12], [74, 0.28, 0.6]].forEach(([n, d, l]) => brass(N(n), t + d, { dur: l, vol: 0.15 })); cymbal(t + 0.28, 0.1, 1.6); sparkle(t + 0.3, 86, 6, 0.045, 0.05); },
  fanfare3(t) { kick(t, 0.45); [[64, 0, 0.12], [67, 0.14, 0.55]].forEach(([n, d, l]) => brass(N(n), t + d, { dur: l, vol: 0.14 })); cymbal(t + 0.14, 0.08, 1.2); sparkle(t + 0.2, 84, 5, 0.045, 0.05); },
  keycap(t) { kick(t, 0.5); [72, 76, 79, 84, 88].forEach((n, i) => bell(N(n), t + i * 0.08, { dur: 1, vol: 0.14 })); brass(N(72), t + 0.42, { dur: 0.7, vol: 0.12 }); cymbal(t + 0.42, 0.1, 1.8); sparkle(t + 0.5, 91, 7, 0.04, 0.06); },
  soldout(t) { [79, 76, 72, 67].forEach((n, i) => bell(N(n), t + i * 0.12, { dur: 0.9, vol: 0.13 })); },
  test(t) { SOUNDS.fanfare3(t); }
};


/* ===== 연출용 음악·효과음 (모션·사운드 확인실에서 고른 소리 그대로) =====
   소리마다 '묶음(버스)'에 담아서, 장면이 끝나거나 바뀌면 한 번에 부드럽게 줄일 수 있다. */
const M = (() => {
let NB = null;
function noiseBuf() { if (NB) return NB; const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return NB = b; }
const N = (m) => 440 * Math.pow(2, (m - 69) / 12);
function env(g, t, a, vol, hold, r) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); if (hold) g.gain.setValueAtTime(vol, t + a + hold); g.gain.exponentialRampToValueAtTime(.0001, t + a + hold + r); }
function osc(b, type, f, t, { a = .005, hold = 0, r = .2, vol = .2, slide = 0, sT = 0, det = 0, lp = 0 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det;
  if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + (sT || a + hold + r));
  env(g, t, a, vol, hold, r);
  if (lp) { const f2 = ac.createBiquadFilter(); f2.type = "lowpass"; f2.frequency.value = lp; o.connect(f2).connect(g); } else o.connect(g);
  g.connect(b); o.start(t); o.stop(t + a + hold + r + .05);
}
function nz(b, t, dur, { vol = .2, type = "bandpass", f0 = 1000, f1 = 1000, q = 1, a = .01, curve = "exp", rel = 0 } = {}) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf(); s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(.0001, t);
  // rel = 꼭대기에서 '뚝' 끊지 않고, 소리가 어두워지며(높은 소리 먼저 사라짐) 천천히 잦아드는 꼬리
  if (curve === "swell" && rel) { g.gain.exponentialRampToValueAtTime(vol, t + dur); g.gain.exponentialRampToValueAtTime(.0001, t + dur + rel); f.frequency.exponentialRampToValueAtTime(Math.max(150, f1 * .3), t + dur + rel); s.connect(f).connect(g).connect(b); s.start(t, Math.random()); s.stop(t + dur + rel + .03); return; }
  if (curve === "swell") { g.gain.exponentialRampToValueAtTime(vol, t + dur * .82); g.gain.exponentialRampToValueAtTime(.0001, t + dur); }
  else { g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); }
  s.connect(f).connect(g).connect(b); s.start(t, Math.random()); s.stop(t + dur + .02);
}
/* 악기 */
const kick = (b, t, v = .7) => { osc(b, "sine", 160, t, { a: .002, r: .32, vol: v, slide: .26, sT: .14 }); nz(b, t, .03, { vol: v * .25, type: "highpass", f0: 3000, f1: 3000 }); };
const snare = (b, t, v = .3) => { nz(b, t, .17, { vol: v, f0: 1900, f1: 2600, q: .7 }); osc(b, "triangle", 210, t, { r: .09, vol: v * .5, slide: .7 }); };
const hat = (b, t, v = .09, open) => nz(b, t, open ? .22 : .05, { vol: v, type: "highpass", f0: 7500, f1: 9000, q: .4 });
const clap = (b, t, v = .25) => { [0, .011, .023].forEach((d) => nz(b, t + d, .09, { vol: v, f0: 1300, f1: 1600, q: 1.4 })); };
const crash = (b, t, v = .16, d = 1.8) => nz(b, t, d, { vol: v, type: "highpass", f0: 5200, f1: 8200, q: .3 });
const timp = (b, t, f, v = .5) => { osc(b, "sine", f, t, { a: .004, r: .7, vol: v, slide: .92 }); osc(b, "triangle", f * 1.5, t, { a: .004, r: .3, vol: v * .25 }); nz(b, t, .12, { vol: v * .2, f0: 300, f1: 200, q: .8 }); };
const sub = (b, t, v = .6) => osc(b, "sine", 110, t, { a: .005, r: 1, vol: v, slide: .3, sT: .9 });
function bass(b, f, t, d, v = .22) { osc(b, "sawtooth", f, t, { a: .006, hold: d * .5, r: d * .5, vol: v, lp: 700 }); osc(b, "sine", f / 2, t, { a: .006, hold: d * .5, r: d * .5, vol: v * .9 }); }
function pad(b, notes, t, d, v = .05) {
  notes.forEach((m) => [-9, 9].forEach((det) => {
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = "sawtooth"; o.frequency.value = N(m); o.detune.value = det;
    f.type = "lowpass"; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1800, t + d * .6);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.35, d * .3)); g.gain.setValueAtTime(v, t + d * .8); g.gain.linearRampToValueAtTime(.0001, t + d);
    o.connect(f).connect(g).connect(b); o.start(t); o.stop(t + d + .05);
  }));
}
function brass(b, m, t, d, v = .14) {
  const g = ac.createGain(), lp = ac.createBiquadFilter(), f = N(m); lp.type = "lowpass"; lp.Q.value = 2;
  lp.frequency.setValueAtTime(f * 1.4, t); lp.frequency.exponentialRampToValueAtTime(f * 7, t + .05); lp.frequency.exponentialRampToValueAtTime(f * 3, t + d);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .025); g.gain.setValueAtTime(v * .85, t + d * .75); g.gain.exponentialRampToValueAtTime(.0001, t + d + .22);
  lp.connect(g).connect(b);
  [-7, 0, 7].forEach((det) => { const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + d + .3); });
}
function bell(b, m, t, d = 1, v = .14) { [[1, 1], [2.01, .3], [3.98, .1]].forEach(([k, a]) => osc(b, "sine", N(m) * k, t, { a: .004, r: d, vol: v * a })); }
const mar = (b, m, t, v = .16) => { osc(b, "sine", N(m), t, { a: .002, r: .32, vol: v }); osc(b, "sine", N(m) * 4, t, { a: .001, r: .05, vol: v * .25 }); };
const pluck = (b, m, t, v = .12, d = .18) => osc(b, "triangle", N(m), t, { a: .003, r: d, vol: v });
function lead(b, m, t, d, v = .08) {
  const o = ac.createOscillator(), g = ac.createGain(), lf = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter();
  o.type = "square"; o.frequency.value = N(m); lf.frequency.value = 5.5; lg.gain.value = 6; lf.connect(lg).connect(o.detune);
  f.type = "lowpass"; f.frequency.value = 2600; env(g, t, .01, v, d * .7, d * .3 + .05);
  o.connect(f).connect(g).connect(b); o.start(t); lf.start(t); o.stop(t + d + .2); lf.stop(t + d + .2);
}
function whistle(b, m, t, d, v = .1) { osc(b, "sine", N(m), t, { a: .02, hold: d * .6, r: d * .4, vol: v, slide: 1.02 }); }
const shutter = (b, t, v = .3) => { nz(b, t, .025, { vol: v, type: "highpass", f0: 4000, f1: 4000 }); nz(b, t + .06, .04, { vol: v * .8, type: "highpass", f0: 2500, f1: 2500 }); osc(b, "sine", 3200, t + .065, { r: .12, vol: .05, slide: .5 }); };
const boing = (b, t, v = .2) => { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(520, t + .35); l.frequency.value = 18; lg.gain.value = 40; l.connect(lg).connect(o.frequency); env(g, t, .01, v, .1, .3); o.connect(g).connect(b); o.start(t); l.start(t); o.stop(t + .5); l.stop(t + .5); };
const wood = (b, t, v = .14) => nz(b, t, .04, { vol: v, f0: 1700, f1: 1500, q: 6 });
// d = 바람이 가장 셀 때까지, rel = 그 뒤 흩어지며 사라지는 꼬리
function whoosh(b, t, d, v = .5, f0 = 260, f1 = 3200, rel = .5) {
  nz(b, t, d, { vol: v, f0, f1, q: .9, curve: "swell", rel });
  nz(b, t + d * .25, d * .75, { vol: v * .35, type: "highpass", f0: 2500, f1: 7000, q: .5, curve: "swell", rel: rel * .6 });
  osc(b, "sine", 90, t, { a: d * .9, r: rel + .2, vol: v * .22, slide: 1.8 });
}
/* 16칸 격자: 한 마디를 16칸(16분음표)으로 쪼개서 칸마다 무엇을 칠지 정한다.
   sw = 16분 스윙(홀수 칸을 살짝 늦춤), sw8 = 셔플(8분 뒷박을 늦춤, .67이면 셋잇단 느낌) */
const swingAt = (i, s, sw, sw8) => (i % 2 ? sw * s : 0) + (i % 4 === 2 ? sw8 * s : 0);
function grid(t, bpm, bars, sw, sw8, fn) { const s = 60 / bpm / 4; for (let bar = 0; bar < bars; bar++) for (let i = 0; i < 16; i++) fn(i, bar, t + (bar * 16 + i) * s + swingAt(i, s, sw, sw8), s); }
const on = (list, i) => list.includes(i);
// 메아리(딜레이): 마지막 음이 '뚝' 끊기지 않고 점점 작고 어둡게 되풀이되며 사라진다
function echo(b, time = .2, fb = .38, mix = .55, lpf = 2600) {
  const inp = ac.createGain(), d = ac.createDelay(2), lp = ac.createBiquadFilter(), f = ac.createGain(), out = ac.createGain();
  d.delayTime.value = time; lp.type = "lowpass"; lp.frequency.value = lpf; f.gain.value = fb; out.gain.value = mix;
  inp.connect(b); inp.connect(d); d.connect(lp); lp.connect(f); f.connect(d); lp.connect(out); out.connect(b);
  return inp;
}
function riser(b, t, d, v = .3) { nz(b, t, d, { vol: v, type: "highpass", f0: 400, f1: 9000, q: .5, curve: "swell" }); osc(b, "sawtooth", 180, t, { a: d * .95, r: .04, vol: v * .25, slide: 6, sT: d, lp: 3000 }); }
function crackle(b, t, d = .7, v = .12) { // 탁탁 소리가 점점 드물고 작아지다가, 지글거림이 남아 사라짐
  for (let i = 0; i < 30; i++) { const u = Math.pow(Math.random(), 1.7), k = t + u * d; nz(b, k, .02 + Math.random() * .02, { vol: v * Math.pow(1 - u, 1.4) + .004, type: "highpass", f0: 3000 + Math.random() * 4000, f1: 5000 }); }
  nz(b, t, d + .45, { vol: v * .22, type: "highpass", f0: 6000, f1: 4000, q: .5, a: .03 });
}
function firework(b, t, v = .5) { osc(b, "sine", 95, t, { a: .002, r: .35, vol: v, slide: .4 }); nz(b, t, .25, { vol: v * .5, f0: 900, f1: 300, q: .6 }); crackle(b, t + .12, .75, .14); bell(b, 96, t + .05, .6, .05); }
function shimmer(b, t, base = 84, n = 8, step = .04, v = .07) { for (let i = 0; i < n; i++) bell(b, base + [0, 4, 7, 12, 16, 19, 24, 28][i % 8], t + i * step, .7, v); }
const click = (b, t) => { osc(b, "square", 2100, t, { a: .001, r: .03, vol: .12 }); nz(b, t, .02, { vol: .2, type: "highpass", f0: 5000, f1: 5000 }); osc(b, "sine", 1200, t + .02, { r: .08, vol: .08, slide: .8 }); };

/* 배경음·효과음 모음. t = 시작 시각.
   배경음 짜는 법: 2마디 = '부르기(call) 1마디 + 대답(response) 1마디'. 2마디 끝 칸에 필인(채우기)을 넣고,
   다음 박에 '버튼 엔딩'(마지막 한 방) + 메아리 꼬리로 끝낸다. 뚝 끊기지 않게. */
const S = {
  windEnter(b, t) { whoosh(b, t, 1.75, .55, 200, 2800, .9); nz(b, t + .2, 1.55, { vol: .1, f0: 600, f1: 1500, q: 8, curve: "swell", rel: .7 }); const e = echo(b, .19, .4, .5); shimmer(e, t + 1.7, 84, 8, .035, .05); bell(e, 84, t + 1.72, 2, .13); bell(b, 91, t + 1.72, 2, .08); },
  fireworks(b, t) { firework(b, t); firework(b, t + .2, .42); },
  windGame(b, t) { whoosh(b, t, .62, .45, 400, 4200, .45); click(b, t + .7); const e = echo(b, .15, .35, .45); bell(b, 88, t + .72, .6, .12); bell(e, 95, t + .82, 1.2, .14); shimmer(e, t + .78, 91, 4, .035, .045); },
  // 뽑기 직전: 스네어 롤(점점 빠르고 크게) + 팀파니 롤 + 라이저 + 심장박동 킥. 끝에서 한 박 멈춤(일부러 끊음)
  build(b, t, len = 1.55) {
    let k = 0, gap = .12; while (k < len - .02) { snare(b, t + k, .05 + .22 * (k / len)); k += gap; gap = Math.max(.028, gap * .9); }
    for (let x = 0; x < len - .05; x += .07) timp(b, t + x, N(43), .08 + .25 * (x / len));
    riser(b, t, len, .26);
    [0, .5, .88, 1.17, 1.38].forEach((x, i) => { const at = t + x * len / 1.55; kick(b, at, .48 + i * .06); kick(b, at + .13, .3 + i * .04); }); // 심장박동 쿵-쿵, 점점 빠르게
    pad(b, [55, 62], t, len, .035);
  },
  // 1등 (신성·웅장): 128 BPM, 다장조. C-G | Am-F → 마지막 C (F→C '아멘 종지' = 찬송가 같은 신성한 마무리)
  bgm1(b, t) {
    const bpm = 128, s = 60 / bpm / 4, ec = echo(b, s * 3, .45, .55);
    const ch = [[48, [60, 64, 67]], [43, [59, 62, 67]], [45, [60, 64, 69]], [41, [60, 65, 69]]];
    grid(t, bpm, 2, 0, 0, (i, br, x) => {
      const c = ch[br * 2 + (i >= 8 ? 1 : 0)], fill = br === 1 && i >= 12;
      if (on([0, 7, 8], i) || (br === 1 && i === 10)) kick(b, x, i === 0 ? .5 : .3); // 7칸: 한 칸 당겨 친 킥(싱코페이션)
      if (on([4, 12], i) && !fill) { snare(b, x, .15); clap(b, x, .08); }
      if (i === 14 && br === 0) snare(b, x, .035); // 고스트 노트(아주 작게)
      if (i % 2 === 0 && !fill) hat(b, x, on([2, 6, 10, 14], i) ? .055 : .022); // 8분 하이햇, 뒷박 강조
      if (on([0, 3, 6, 8, 11, 14], i)) bass(b, N(c[0] - 12), x, s * 2.2, .13);
      if (i % 8 === 0) pad(b, c[1].map((m) => m + 12), x, s * 8 + .06, .022);
      bell(b, c[1][i % 3] + 24, x, .35, i % 4 ? .011 : .026); // 16분 종소리 아르페지오
      if (fill) timp(b, x, N([43, 45, 47, 48][i - 12]), .16 + (i - 12) * .06); // 필인: 팀파니가 올라가며 다음 박을 부름
    });
    // 훅: 1마디 부르기 → 2마디 대답 (같은 리듬, 높이만 바꿈)
    [[67, 0, 2], [72, 2, 4], [76, 6, 2], [74, 8, 6], [72, 16, 2], [76, 18, 2], [79, 20, 6], [77, 26, 2], [76, 28, 2], [74, 30, 2]]
      .forEach(([m, st, l]) => { brass(b, m, t + st * s, l * s * .9, .095); brass(b, m - 12, t + st * s, l * s * .9, .04); });
    S.end1(b, t + 32 * s, ec);
  },
  end1(b, t, ec) { // 버튼 엔딩: 쾅 + 으뜸화음이 길게 울리고, 종소리가 내려오며 메아리로 사라짐
    kick(b, t, .55); sub(b, t, .32); crash(b, t, .12, 2.6); timp(b, t, N(36), .4);
    [60, 64, 67, 72].forEach((m) => brass(ec, m, t, .3, .055)); pad(b, [60, 64, 67, 72, 76], t, 2, .025); // 화음을 짧게 찍어 메아리로 던짐
    [84, 79, 76, 72].forEach((m, k) => bell(ec, m + 12, t + .06 + k * .1, 1.2, .045));
  },
  // 2등 (패션쇼): 124 BPM, 가단조. 네 박 킥 + 엇박 하이햇 + 16분 고스트 하이햇 + 펑키 베이스 + 화음 찌르기
  bgm2(b, t) {
    const bpm = 124, s = 60 / bpm / 4, ec = echo(b, s * 3, .45, .55), roots = [45, 41];
    const stab = [[57, 60, 64, 67], [57, 60, 64, 65]];
    const bl = [[0, 0], [3, 12], [6, 0], [8, 7], [10, 10], [11, 12], [14, 7]]; // [칸, 반음]: 엇박에 많이 둔 베이스
    grid(t, bpm, 2, .12, 0, (i, br, x) => {
      const fill = br === 1 && i >= 12;
      if (i % 4 === 0) kick(b, x, .46);
      if (on([4, 12], i) && !fill) clap(b, x, .2);
      if (on([2, 6, 10], i) || (i === 14 && br === 0)) hat(b, x, i === 14 ? .08 : .065, i === 14); // 마디 끝은 열린 하이햇 → 다음 킥이 막음
      if (i % 2) hat(b, x, .016); // 고스트 하이햇
      bl.forEach(([st, semi]) => { if (st === i) bass(b, N(roots[br] - 12 + semi), x, s * 1.6, .15); });
      if (on([3, 6, 11], i) && !fill) stab[br].forEach((m) => brass(b, m, x, s * .9, .028)); // 뒷박 화음 찌르기
      if (fill) snare(b, x, .05 + (i - 12) * .045); // 필인: 스네어 16분이 커지며
    });
    [[76, 0, 3], [74, 3, 1], [72, 4, 2], [69, 6, 4], [72, 16, 2], [74, 18, 2], [76, 20, 3], [79, 23, 1], [76, 24, 4], [74, 28, 2], [72, 30, 2]]
      .forEach(([m, st, l]) => lead(b, m, t + st * s + swingAt(st, s, .12, 0), l * s * .92, .05));
    [14, 22].forEach((st) => shutter(b, t + st * s, .13)); // 소리 장식(셔터)도 훅이 된다
    S.end2(b, t + 32 * s, ec);
  },
  end2(b, t, ec) { // 마지막 화음을 '찍고' 메아리로 던져서 사라지게 (에코 스로)
    kick(b, t, .5); clap(b, t, .16); crash(b, t, .1, 2); bass(b, N(33), t, .5, .15);
    [57, 60, 64, 67, 71].forEach((m) => brass(ec, m, t, .22, .05)); lead(ec, 81, t, .3, .045); shutter(b, t + .02, .16);
  },
  // 3등 (장난): 140 BPM, 바장조, 셔플(통통 튀는 박자). 쿵(베이스)-짝(화음) + 우드블록 + 마림바 훅
  bgm3(b, t) {
    const bpm = 140, s = 60 / bpm / 4, SW = .55, ec = echo(b, s * 3, .45, .55);
    const ch = [[41, [65, 69, 72]], [36, [64, 67, 70]], [38, [65, 69, 74]], [36, [64, 67, 70]]]; // F C7 | Dm C7
    grid(t, bpm, 2, 0, SW, (i, br, x) => {
      const c = ch[br * 2 + (i >= 8 ? 1 : 0)];
      if (on([0, 8], i)) { pluck(b, c[0] + 12, x, .2, .2); kick(b, x, .24); } // 쿵
      if (on([4, 12], i)) { c[1].forEach((m) => pluck(b, m, x, .045, .12)); clap(b, x, .06); } // 짝
      if (on([2, 6, 10, 14], i) && !(br === 1 && i === 14)) wood(b, x, .09);
      if (i === 15 && br === 0) wood(b, x, .035); // 고스트
      if (br === 1 && i === 12) boing(b, x, .09);
    });
    [[77, 0], [81, 2], [84, 4], [81, 6], [79, 8], [76, 10], [72, 12], [76, 14], [74, 16], [77, 18], [81, 20], [77, 22], [79, 24], [84, 26], [82, 28], [79, 30]]
      .forEach(([m, st]) => mar(b, m, t + st * s + swingAt(st, s, 0, SW), .13));
    S.end3(b, t + 32 * s, ec);
  },
  end3(b, t, ec) { // '짠!' 마무리: 화음 + 휘파람이 살짝 올라가며 메아리
    kick(b, t, .4); crash(b, t, .07, 1.3); pluck(b, 53, t, .22, .5);
    [65, 69, 72, 77].forEach((m) => pluck(ec, m, t, .06, .35)); mar(ec, 89, t, .13);
    whistle(ec, 84, t + .05, .32, .085); osc(ec, "sine", N(84), t + .32, { a: .01, r: .32, vol: .045, slide: 1.12 });
  },
  // 등장 '쾅': 킥 + 서브 드롭 + 크래시 + 등수별 색. 반짝이·휘파람은 메아리로 꼬리를 남김
  hit1(b, t) { kick(b, t, .9); sub(b, t, .7); crash(b, t, .2, 2.6); [60, 64, 67, 72, 76, 79, 84].forEach((m) => bell(b, m + 12, t, 2.2, .045)); pad(b, [60, 67, 72, 76], t, 1.6, .05); nz(b, t, 1.4, { vol: .1, f0: 700, f1: 1150, q: 5 }); shimmer(echo(b, .16, .35, .45), t + .1, 88, 10, .045, .055); },
  hit2(b, t) { kick(b, t, .85); sub(b, t, .55); crash(b, t, .16, 2); shutter(b, t + .05, .35); shutter(b, t + .25, .25); osc(b, "sine", 3000, t + .04, { r: .4, vol: .07, slide: .3 }); [69, 72, 76, 81].forEach((m) => brass(b, m, t, .4, .07)); },
  hit3(b, t) { kick(b, t, .75); sub(b, t, .45); crash(b, t, .12, 1.4); boing(b, t + .02, .22); osc(b, "sine", 600, t, { r: .15, vol: .2, slide: 1.6 }); const e = echo(b, .13, .3, .45); whistle(e, 79, t + .15, .1, .08); whistle(e, 84, t + .27, .28, .1); },
  flood(b, t) { nz(b, t, .45, { vol: .2, type: "highpass", f0: 1500, f1: 9000, q: .4, curve: "swell", rel: .6 }); bell(echo(b, .2, .35, .4), 96, t + .45, 1.2, .065); },
  open(b, t) { whoosh(b, t, .42, .2, 800, 3000, .3); click(b, t + .45); }
};
  S.shutterOnly = (b, t) => shutter(b, t, .22);
  S.boingOnly = (b, t) => boing(b, t, .1);
  return S;
})();
let buses = [];
function bus(vol = 1, wet = 0.6) {
  const g = ac.createGain(); g.gain.value = vol; g.connect(master);
  const s = ac.createGain(); s.gain.value = wet; g.connect(s); s.connect(verb);
  buses.push(g); return g;
}

/* 처음 누를 때 소리를 깨운다 (브라우저 자동 재생 규칙) */
function unlock() {
  if (unlocked) return; unlocked = true;
  try { const c = ctx(); if (c && c.state === "suspended") c.resume(); } catch (e) {}
}
["pointerdown", "keydown"].forEach((ev) => document.addEventListener(ev, unlock, { capture: true, passive: true }));

export const SFX = {
  /* 포털 효과음을 켤지: 이 브라우저 설정 + 바깥에서 정한 조건(관리자 설정·발표회 당일) */
  setRule(fn) { st.allowed = fn; },
  pref() { try { return localStorage.getItem(PREF) !== "0"; } catch (e) { return true; } },
  setPref(on) { try { localStorage.setItem(PREF, on ? "1" : "0"); } catch (e) {} if (on) SFX.play("tap"); },
  on() { return SFX.pref() && st.allowed(); },
  /* force: 전광판처럼 자기 단추로 따로 켜는 화면 */
  play(name, arg, force) {
    if (!force && !SFX.on()) return;
    if (name === "enter") return SFX.cue("windEnter", 0, force);
    if (name === "open") return SFX.cue("windGame", 0, force);
    const f = SOUNDS[name]; if (!f) return;
    try { const c = ctx(); if (!c) return; if (c.state === "suspended") c.resume(); f(c.currentTime + 0.015, arg); } catch (e) {}
  },
  /* 연출용 소리: 자기 묶음에 담아 재생 (at = 몇 초 뒤) */
  cue(name, at = 0, force, vol = 1) {
    if (!force && !SFX.on()) return;
    const f = M[name]; if (!f) return;
    try { const c = ctx(); if (!c) return; if (c.state === "suspended") c.resume(); f(bus(vol), c.currentTime + 0.03 + at); } catch (e) {}
  },
  /* 지금 나는 연출 소리를 fade초 동안 줄여서 끈다 (뽑기 직전 '한 박 정적', 장면이 끊길 때) */
  hush(fade = 0.08) {
    if (!ac) return;
    const t = ac.currentTime;
    buses.forEach((g) => { try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade); setTimeout(() => g.disconnect(), fade * 1000 + 300); } catch (e) {} });
    buses = [];
  }
};
window.SFX = SFX;
