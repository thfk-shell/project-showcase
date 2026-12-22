// 효과음은 전부 Web Audio로 합성 (외부 음원 파일 없음) + 코치 음성(브라우저 TTS)
import { S, clamp } from './config.js';

export const AU = {
  c: null, m: null, noise: null, crowd: null,
  init() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const c = this.c = new AC();
      this.m = c.createGain(); this.m.gain.value = S.volume;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.12;
      this.m.connect(comp); comp.connect(c.destination);
      const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
      const o = c.createOscillator(), g = c.createGain(); g.gain.value = 0.0001; o.connect(g); g.connect(this.m); o.start(); o.stop(c.currentTime + 0.05);
    } catch (e) { this.c = null; }
  },
  vol(v) { if (this.m) this.m.gain.value = v; },
  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); },
  osc(type, f0, f1, t, dur, peak, a = 0.004, dest) {
    const c = this.c, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, a, peak, dur); o.connect(g); g.connect(dest || this.m); o.start(t); o.stop(t + a + dur + 0.05); return o;
  },
  nz(t, dur, type, freq, q, peak, a = 0.003, dest) {
    const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    this.env(g, t, a, peak, dur); s.connect(f); f.connect(g); g.connect(dest || this.m);
    s.start(t, Math.random() * 1.5, dur + a + 0.1); return f;
  },
  // 타격음: 날카로운 시작 + 묵직한 몸통 + 짧은 꼬리
  punch(p = 1) {
    if (!this.c) return; const t = this.c.currentTime, k = clamp(p, 0.8, 2.4);
    this.osc('sine', 130 + 55 * k, 38, t, 0.22, 0.6 + 0.25 * k);
    this.osc('triangle', 320, 80, t, 0.07, 0.28);
    this.nz(t, 0.07 + 0.025 * k, 'bandpass', 1400 + 800 * k, 0.9, 0.6 + 0.2 * k);
    this.nz(t, 0.03, 'highpass', 4200, 0.7, 0.3);
    if (k > 1.6) this.nz(t + 0.02, 0.35, 'lowpass', 500, 0.6, 0.35, 0.01);
  },
  block() { if (!this.c) return; const t = this.c.currentTime; this.osc('sine', 260, 120, t, 0.08, 0.3); this.nz(t, 0.04, 'bandpass', 900, 1.2, 0.35); },
  miss() { if (!this.c) return; const t = this.c.currentTime; this.osc('sine', 220, 110, t, 0.25, 0.12); },
  wrong() { if (!this.c) return; const t = this.c.currentTime; this.osc('square', 180, 0, t, 0.08, 0.07); this.osc('square', 140, 0, t + 0.09, 0.1, 0.07); },
  whoosh(up = true, dur = 0.35, peak = 0.45) {
    if (!this.c) return; const t = this.c.currentTime; const f = this.nz(t, dur, 'bandpass', 600, 1.4, peak, 0.06);
    f.frequency.setValueAtTime(up ? 380 : 1800, t); f.frequency.exponentialRampToValueAtTime(up ? 2600 : 260, t + dur);
  },
  hurt() { if (!this.c) return; const t = this.c.currentTime; this.osc('sine', 90, 32, t, 0.4, 1.0); this.nz(t, 0.2, 'lowpass', 900, 0.7, 0.7); this.osc('sawtooth', 70, 40, t, 0.2, 0.15); },
  crack() { if (!this.c) return; const t = this.c.currentTime; for (let i = 0; i < 5; i++) this.nz(t + i * 0.018, 0.03, 'highpass', 2500 + i * 900, 1, 0.35); },
  beep(f = 880, d = 0.12, v = 0.25) { if (!this.c) return; this.osc('square', f, 0, this.c.currentTime, d, v); },
  warn() { if (!this.c) return; const t = this.c.currentTime; this.osc('sawtooth', 700, 0, t, 0.08, 0.15); this.osc('sawtooth', 700, 0, t + 0.12, 0.08, 0.15); },
  charge() { if (!this.c) return; const t = this.c.currentTime; this.osc('sawtooth', 220, 880, t, 0.6, 0.12, 0.05); this.nz(t, 0.6, 'bandpass', 1200, 3, 0.15, 0.3); },
  bell(n = 1) {
    if (!this.c) return; const t0 = this.c.currentTime;
    for (let i = 0; i < n; i++) {
      const t = t0 + i * 0.34;
      [[1, 0.42], [2.76, 0.2], [5.4, 0.12], [8.93, 0.06]].forEach(([r, a]) => this.osc('sine', 830 * r, 0, t, 1.6 / Math.sqrt(r), a));
      this.nz(t, 0.02, 'highpass', 5000, 0.5, 0.3);
    }
  },
  // 필살기 컷인: 상승 쉭 → 정적 → 쿵
  cutin() {
    if (!this.c) return; const t = this.c.currentTime;
    const f = this.nz(t, 0.5, 'bandpass', 400, 2, 0.5, 0.35); f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5000, t + 0.75);
    this.osc('sawtooth', 110, 440, t, 0.7, 0.12, 0.3);
    this.osc('sine', 55, 30, t + 0.05, 1.2, 0.5, 0.2);
  },
  boom(k = 1) {
    if (!this.c) return; const t = this.c.currentTime;
    this.osc('sine', 90, 25, t, 1.1, 1.0 * k); this.nz(t, 0.9, 'lowpass', 700, 0.5, 0.8 * k); this.nz(t, 0.12, 'highpass', 3000, 0.7, 0.5 * k);
    this.osc('square', 60, 30, t, 0.3, 0.15 * k);
  },
  heartbeat() { if (!this.c) return; const t = this.c.currentTime; this.osc('sine', 60, 40, t, 0.12, 0.6); this.osc('sine', 55, 35, t + 0.18, 0.14, 0.45); },
  cheer(k = 1, dur = 1.6) {
    if (!this.c) return; const t = this.c.currentTime, c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.45;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18 * k, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.m); s.start(t); s.stop(t + dur + 0.1);
  },
  // 꽹과리: 맑고 쨍한 쇳소리 (서로 안 맞는 배음 + 짧은 맥놀이)
  kkwaeng(pattern = [0, 0.17, 0.34, 0.43, 0.52, 0.78]) {
    if (!this.c) return; const t0 = this.c.currentTime + 0.02;
    pattern.forEach((dt, i) => {
      const t = t0 + dt, f = 1180 + Math.random() * 60, acc = i === pattern.length - 1 ? 1.25 : i % 2 ? 0.75 : 1;
      [[1, 0.16], [1.007, 0.1], [1.47, 0.11], [1.95, 0.08], [2.61, 0.06], [3.38, 0.045], [4.12, 0.03]].forEach(([r, a]) => this.osc(r === 1 || r === 1.007 ? 'triangle' : 'sine', f * r, f * r * 0.985, t, (i === pattern.length - 1 ? 0.9 : 0.32) / Math.sqrt(r), a * acc, 0.002));
      this.nz(t, 0.045, 'highpass', 4200, 0.8, 0.5 * acc);
      this.nz(t, 0.12, 'bandpass', 2600, 3, 0.18 * acc);
    });
  },
  // 맞은 부위·세기별 타격음 (머리 = 짝! / 몸 = 퍽)
  hit(kind = 'jab', p = 1) {
    if (!this.c) return; const t = this.c.currentTime, k = clamp(p, 0.8, 2.6);
    this.punch(k);
    if (kind === 'hook') this.nz(t + 0.005, 0.09, 'bandpass', 2400, 1.2, 0.35 * k);
    if (kind === 'upper') { this.osc('sine', 220, 60, t, 0.18, 0.4); this.nz(t, 0.05, 'highpass', 5200, 0.6, 0.4); }
    if (kind === 'body') { this.osc('sine', 85, 40, t, 0.3, 0.8 * k); this.nz(t, 0.12, 'lowpass', 600, 0.7, 0.6 * k); }
    if (k >= 1.7) this.ooh(0.8);
  },
  // 관중 탄성 "오오~"
  ooh(k = 1) {
    if (!this.c) return; const t = this.c.currentTime + 0.05;
    for (const [f0, f1] of [[480, 820], [700, 1150]]) { const f = this.nz(t, 0.9, 'bandpass', f0, 4, 0.14 * k, 0.18); f.frequency.setValueAtTime(f0, t); f.frequency.linearRampToValueAtTime(f1, t + 0.35); f.frequency.linearRampToValueAtTime(f0 * 0.9, t + 1); }
  },
  // 궁극기 강조: 전자음 오케스트라 히트 + 북 + 반짝임
  ult() {
    if (!this.c) return; const t = this.c.currentTime;
    for (const f of [110, 220, 261.6, 329.6, 440, 523.3]) { this.osc('sawtooth', f, f * 0.98, t, 0.9, 0.07, 0.003); this.osc('square', f * 1.005, f, t, 0.5, 0.035, 0.003); }
    this.osc('sine', 70, 28, t, 1.6, 1.0, 0.002); this.nz(t, 1.4, 'lowpass', 900, 0.5, 0.7);
    this.nz(t, 1.8, 'highpass', 6000, 0.5, 0.18, 0.01);
    for (let i = 0; i < 6; i++) this.osc('sine', 1800 + i * 420, 0, t + 0.05 + i * 0.05, 0.25, 0.05);
  },
  // 필살기 준비: 상승음 + 심장 쿵
  ready() { if (!this.c) return; const t = this.c.currentTime; this.osc('sawtooth', 180, 1400, t, 0.7, 0.1, 0.4); this.osc('triangle', 360, 2800, t, 0.7, 0.06, 0.4); this.nz(t, 0.8, 'bandpass', 1500, 5, 0.2, 0.5); this.osc('sine', 60, 35, t + 0.75, 0.4, 0.8); },
  // 다운 카운트 · 종 소리 짧게
  tick() { if (!this.c) return; const t = this.c.currentTime; this.osc('square', 1500, 0, t, 0.04, 0.08); this.nz(t, 0.03, 'highpass', 3000, 1, 0.2); },
  thud() { if (!this.c) return; const t = this.c.currentTime; this.osc('sine', 70, 30, t, 0.5, 1.0); this.nz(t, 0.35, 'lowpass', 400, 0.6, 0.8); this.nz(t + 0.02, 0.15, 'bandpass', 1200, 1, 0.3); },
  fanfare(win = true) {
    if (!this.c) return; const t0 = this.c.currentTime + 0.05;
    const seq = win ? [[523.3, 0, 0.18], [659.3, 0.18, 0.18], [784, 0.36, 0.18], [1046.5, 0.54, 0.7]] : [[392, 0, 0.35], [349.2, 0.35, 0.35], [311.1, 0.7, 0.35], [261.6, 1.05, 1.0]];
    for (const [f, dt, d] of seq) { this.osc('sawtooth', f, 0, t0 + dt, d, 0.08, 0.01); this.osc('square', f / 2, 0, t0 + dt, d, 0.05, 0.01); this.osc('triangle', f * 2, 0, t0 + dt, d * 0.8, 0.04, 0.01); }
    if (win) for (const f of [523.3, 659.3, 784]) this.osc('sawtooth', f, 0, t0 + 0.54, 1.1, 0.045, 0.02);
  },
  crowdOn() {
    if (!this.c || this.crowd) return; const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 650; g.gain.value = 0.0001;
    g.gain.exponentialRampToValueAtTime(0.05, c.currentTime + 1); s.connect(f); f.connect(g); g.connect(this.m); s.start(); this.crowd = { s, g };
  },
  crowdOff() { if (!this.crowd) return; const { s, g } = this.crowd, t = this.c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(0.0002, g.gain.value || 0.05), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); s.stop(t + 0.7); this.crowd = null; }
};

/* ---------- 긴박한 배경음악 (실시간 합성 · 순서기) ---------- */
// lvl 0 = 휴식(잔잔), 1 = 라운드, 2 = 위기·마지막 10초 (더 빽빽하게)
const NOTE = n => 55 * Math.pow(2, n / 12);
export const BGM = {
  g: null, timer: null, step: 0, next: 0, lvl: 1, bpm: 132, on: false,
  start(lvl = 1) {
    const c = AU.c; if (!c) return; this.lvl = lvl;
    if (!this.g) { this.g = c.createGain(); this.g.gain.value = 0.0001; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 9000; this.g.connect(f); f.connect(AU.m); this.lp = f; }
    const t = c.currentTime; this.g.gain.cancelScheduledValues(t); this.g.gain.setValueAtTime(Math.max(0.0001, this.g.gain.value), t); this.g.gain.exponentialRampToValueAtTime(0.42, t + 0.6);
    this.on = true;
    if (!this.timer) { this.next = c.currentTime + 0.08; this.step = 0; this.timer = setInterval(() => this.tick(), 25); }
  },
  level(l) { this.lvl = l; },
  muffle(on) { if (!this.lp || !AU.c) return; const t = AU.c.currentTime; this.lp.frequency.cancelScheduledValues(t); this.lp.frequency.setTargetAtTime(on ? 420 : 9000, t, 0.15); },
  stop(fade = 0.8) {
    const c = AU.c; if (!c || !this.g) return; this.on = false; const t = c.currentTime;
    this.g.gain.cancelScheduledValues(t); this.g.gain.setValueAtTime(Math.max(0.0001, this.g.gain.value), t); this.g.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    const tm = this.timer; this.timer = null; setTimeout(() => { if (!this.timer) clearInterval(tm); else clearInterval(tm); }, fade * 1000 + 50);
  },
  tick() {
    const c = AU.c; if (!c) return; const s16 = 60 / this.bpm / 4;
    while (this.next < c.currentTime + 0.12) { this.hit(this.step, this.next); this.next += s16; this.step = (this.step + 1) % 64; }
  },
  hit(st, t) {
    const d = this.g, L = this.lvl, b = st % 16, bar = (st / 16) | 0;
    const roots = [0, 0, -4, -2], root = roots[bar];
    if (L === 0) { // 휴식: 심장 박동 같은 킥 + 낮은 드론
      if (b === 0 || b === 3) AU.osc('sine', 70, 40, t, 0.25, b ? 0.35 : 0.5, 0.004, d);
      if (b === 0 && bar % 2 === 0) { AU.osc('sawtooth', NOTE(root), NOTE(root), t, 3.4, 0.05, 1.2, d); AU.osc('sawtooth', NOTE(root + 7), NOTE(root + 7), t, 3.4, 0.03, 1.2, d); }
      return;
    }
    // 킥 (싱코페이션), 클랩, 하이햇
    if ([0, 6, 8, 14].includes(b) || (L === 2 && b === 11)) AU.osc('sine', 160, 42, t, 0.22, 0.85, 0.002, d);
    if (b === 4 || b === 12) { AU.nz(t, 0.14, 'bandpass', 1700, 0.8, 0.42, 0.002, d); AU.osc('triangle', 200, 150, t, 0.08, 0.18, 0.002, d); }
    if (L === 2 ? true : b % 2 === 0) AU.nz(t, b % 4 === 2 ? 0.07 : 0.03, 'highpass', 8000, 0.7, b % 4 === 2 ? 0.16 : 0.09, 0.001, d);
    // 베이스: 8분 뒷박 + 16분 꾸밈
    if (b % 2 === 1 || b === 0 || (L === 2 && b % 4 === 3)) { const n = root + (b === 15 ? 3 : b === 13 ? 2 : 0); AU.osc('sawtooth', NOTE(n), NOTE(n) * 0.995, t, 0.11, 0.2, 0.003, d); AU.osc('square', NOTE(n - 12), 0, t, 0.1, 0.12, 0.003, d); }
    // 긴장감 스탭 (반음 부딪히는 화음)
    if (b === 0) for (const n of [12, 15, 19, 20]) AU.osc('sawtooth', NOTE(root + n), NOTE(root + n) * 0.99, t, 0.35, 0.025, 0.005, d);
    if (L === 2 && bar === 3 && b === 0) { const f = AU.nz(t, 60 / this.bpm * 4, 'bandpass', 400, 3, 0.25, 60 / this.bpm * 3.5, d); f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6000, t + 60 / this.bpm * 4); }
  }
};

export const VO = {
  ok: 'speechSynthesis' in window, v: null,
  init() {
    if (!this.ok) return;
    const pickV = () => { const vs = speechSynthesis.getVoices(); this.v = vs.find(x => /^ko/i.test(x.lang)) || null; };
    pickV(); try { speechSynthesis.onvoiceschanged = pickV; } catch (e) {}
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) {}
  },
  // 주심 카운트: 하나, 둘, 셋...
  count(n) { this.say(['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][n] || String(n), 1.05, 0.75); },
  say(text, rate = 1.3, pitch = 1) {
    if (!this.ok || !S.voice) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; if (this.v) u.voice = this.v; u.rate = rate; u.pitch = pitch; u.volume = 1; speechSynthesis.speak(u); } catch (e) {}
  },
  stop() { try { speechSynthesis.cancel(); } catch (e) {} }
};
