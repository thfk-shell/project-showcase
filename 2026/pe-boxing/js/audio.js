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
  osc(type, f0, f1, t, dur, peak, a = 0.004) {
    const c = this.c, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, a, peak, dur); o.connect(g); g.connect(this.m); o.start(t); o.stop(t + a + dur + 0.05); return o;
  },
  nz(t, dur, type, freq, q, peak, a = 0.003) {
    const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    this.env(g, t, a, peak, dur); s.connect(f); f.connect(g); g.connect(this.m);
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
  crowdOn() {
    if (!this.c || this.crowd) return; const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 650; g.gain.value = 0.0001;
    g.gain.exponentialRampToValueAtTime(0.05, c.currentTime + 1); s.connect(f); f.connect(g); g.connect(this.m); s.start(); this.crowd = { s, g };
  },
  crowdOff() { if (!this.crowd) return; const { s, g } = this.crowd, t = this.c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(0.0002, g.gain.value || 0.05), t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); s.stop(t + 0.7); this.crowd = null; }
};

export const VO = {
  ok: 'speechSynthesis' in window, v: null,
  init() {
    if (!this.ok) return;
    const pickV = () => { const vs = speechSynthesis.getVoices(); this.v = vs.find(x => /^ko/i.test(x.lang)) || null; };
    pickV(); try { speechSynthesis.onvoiceschanged = pickV; } catch (e) {}
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) {}
  },
  say(text, rate = 1.3, pitch = 1) {
    if (!this.ok || !S.voice) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; if (this.v) u.voice = this.v; u.rate = rate; u.pitch = pitch; u.volume = 1; speechSynthesis.speak(u); } catch (e) {}
  },
  stop() { try { speechSynthesis.cancel(); } catch (e) {} }
};
