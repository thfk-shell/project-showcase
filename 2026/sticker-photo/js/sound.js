// 소리: 배경음악(직접 만든 곡, 끊김 없이 반복) · 커튼 · 숫자 세기 · 찰칵
let ac, bus, music, buf, src;
let on = true,
  ducked = false;
const VOL = 0.34;
function ctx() {
  if (!ac) {
    ac = new AudioContext();
    bus = ac.createGain();
    bus.connect(ac.destination);
    music = ac.createGain();
    music.gain.value = 0;
    music.connect(ac.destination);
  }
  if (ac.state === "suspended") ac.resume().catch(() => {});
  return ac;
}
const safe = (f) => (...a) => {
  try {
    return f(...a);
  } catch {}
};
function level() {
  if (!music) return;
  music.gain.cancelScheduledValues(ac.currentTime);
  music.gain.setTargetAtTime(on ? (ducked ? VOL * 0.35 : VOL) : 0, ac.currentTime, 0.18);
}
// 곡 앞뒤로 0.35초씩 여유를 붙여 두고 가운데만 돌린다 → 이음매가 안 들린다
const LEAD = 0.35,
  LOOP = (24 * 4 * 60) / 104;
export const startMusic = safe(async () => {
  ctx();
  if (!buf) {
    buf = "loading";
    const r = await fetch(new URL("../sound/bgm.mp3", import.meta.url).href);
    buf = await ac.decodeAudioData(await r.arrayBuffer());
    src = ac.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    if (Math.abs(buf.duration - LOOP - LEAD * 2) < 0.3) (src.loopStart = LEAD * 0.6), (src.loopEnd = LEAD * 0.6 + LOOP);
    src.connect(music);
    src.start(0, src.loopStart);
  }
  level();
});
export function setMusic(v) {
  on = v;
  if (v) startMusic();
  else if (ac) level();
}
export const duck = safe((v) => ((ducked = v), ac && level()));
export const playing = () => !!src && on && ac.state === "running";

export const beep = safe((freq, len = 0.13, vol = 0.12) => {
  ctx();
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.type = "sine";
  o.frequency.value = freq;
  g.gain.value = vol;
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + len);
  o.connect(g).connect(bus);
  o.start();
  o.stop(ac.currentTime + len);
});
const noise = (len, shape) => {
  const n = Math.round(ac.sampleRate * len),
    b = ac.createBuffer(1, n, ac.sampleRate),
    d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * shape(i / n);
  const s = ac.createBufferSource();
  s.buffer = b;
  return s;
};
export const shutter = safe(() => {
  ctx();
  const s = noise(0.15, (t) => (1 - t) ** 3),
    g = ac.createGain();
  g.gain.value = 0.35;
  s.connect(g).connect(bus);
  s.start();
});
// 커튼: 천 스치는 소리(높이가 움직이는 바람 소리) + 봉에 걸린 고리가 차르르
export const curtain = safe((open, len = 0.9) => {
  ctx();
  const t = ac.currentTime,
    s = noise(len + 0.1, (u) => Math.sin(Math.PI * Math.min(1, u * 1.05)) ** 0.7),
    f = ac.createBiquadFilter(),
    g = ac.createGain();
  f.type = "bandpass";
  f.Q.value = 0.8;
  f.frequency.setValueAtTime(open ? 700 : 1900, t);
  f.frequency.exponentialRampToValueAtTime(open ? 2300 : 600, t + len);
  g.gain.value = 0.42;
  s.connect(f).connect(g).connect(bus);
  s.start();
  const N = 9;
  for (let i = 0; i < N; i++) {
    const at = t + (open ? 0.04 + (i / N) ** 1.4 * len * 0.85 : 0.05 + (i / N) ** 0.75 * len * 0.85);
    for (const [k, v] of [[1, 0.035], [2.76, 0.018]]) {
      const o = ac.createOscillator(),
        q = ac.createGain();
      o.frequency.value = (2500 + Math.random() * 900) * k * 0.8;
      q.gain.setValueAtTime(0, ac.currentTime);
      q.gain.setValueAtTime(v, at);
      q.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
      o.connect(q).connect(bus);
      o.start(at);
      o.stop(at + 0.1);
    }
  }
});
export const chime = safe(() => [784, 988, 1319].forEach((f, i) => setTimeout(() => beep(f, 0.35, 0.09), i * 110)));
