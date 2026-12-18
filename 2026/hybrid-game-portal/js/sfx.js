/* 효과음: 파일 없이 브라우저에서 바로 합성한다 (WebAudio).
   - 포털: 버튼·게임 열기·별점·올리기 등에 밝고 짧은 소리. 발표회 당일(컴퓨터실 모드)과 관리자가 끈 경우에는 나지 않는다
   - 전광판: 새 1~3등·키캡 축하 팡파르 (전광판 화면의 '소리' 단추로 따로 켠다)
   게임 자체에는 소리를 넣지 않는다 (게임 파일 규칙) */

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
  open(t) { bell(N(88), t, { dur: 0.35, vol: 0.18 }); bell(N(95), t + 0.11, { dur: 0.9, vol: 0.22 }); noise(t, { dur: 0.35, vol: 0.05, from: 2000, to: 9000 }); sparkle(t + 0.16, 91, 4, 0.04, 0.05); },
  star(t, n = 3) { const sc = [72, 74, 76, 79, 84]; bell(N(sc[Math.max(0, Math.min(4, n - 1))] + 12), t, { dur: 0.5, vol: 0.14 }); if (n === 5) sparkle(t + 0.06, 88, 5, 0.035, 0.05); },
  tag(t, on = true) { pluck(N(on ? 86 : 79), t, { dur: 0.09, vol: 0.1, type: "triangle", slide: on ? 1.5 : 0.7 }); },
  submit(t) { [72, 76, 79, 84].forEach((n, i) => bell(N(n), t + i * 0.07, { dur: 0.8, vol: 0.15 })); sparkle(t + 0.3, 88, 6, 0.04, 0.05); },
  record(t) { kick(t, 0.4); brass(N(67), t, { dur: 0.12 }); brass(N(72), t + 0.13, { dur: 0.12 }); brass(N(76), t + 0.26, { dur: 0.5, vol: 0.18 }); cymbal(t + 0.26, 0.08); sparkle(t + 0.3, 88, 7, 0.04); },
  enter(t) { noise(t, { dur: 0.9, vol: 0.12, type: "bandpass", from: 300, to: 6000, q: 1.2 }); [60, 67, 72, 76, 79].forEach((n, i) => pluck(N(n + 12), t + 0.15 + i * 0.09, { dur: 0.25, vol: 0.08, type: "sine" })); bell(N(84), t + 0.75, { dur: 1.4, vol: 0.2 }); bell(N(91), t + 0.75, { dur: 1.4, vol: 0.12 }); sparkle(t + 0.8, 91, 7, 0.035, 0.05); },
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
    const f = SOUNDS[name]; if (!f) return;
    try { const c = ctx(); if (!c) return; if (c.state === "suspended") c.resume(); f(c.currentTime + 0.015, arg); } catch (e) {}
  }
};
window.SFX = SFX;
