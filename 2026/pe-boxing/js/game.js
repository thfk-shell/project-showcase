// 원투 3D — 장면 구성, 게임 규칙, 연출 감독(컷인·KO), HUD, 화면 전환
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { S, saveS, DF, R as RULES, STAGE_RULE, STAGES, CUSTOM, stageOf, applyStage, syncStage, FIRST_STAGE_SETUP, SENS_TH, KIND, KNAME, KCALL, ANCHOR, REACH, COL, clamp, lerp, rand, pick, easeOut, easeIn, easeInOut, damp } from './config.js';
import { AU, VO, BGM } from './audio.js';
import { PE, T, VIEW, setView, toS, fromS, lmS, vis, segDist } from './tracker.js';
import { Boxer, makeGlove } from './boxer.js';
import { Post, FX } from './fx.js';

const $ = id => document.getElementById(id);
const TAU = Math.PI * 2;
const FONT_N = "'Bebas Neue','Black Han Sans',sans-serif";
const FONT_D = "'Black Han Sans','Noto Sans KR',sans-serif";
const glc = $('gl'), hud = $('hud'), hx = hud.getContext('2d'), video = $('cam');
let W = 0, H = 0, DPR = 1, HDPR = 1;

/* =========================================================
   1. 렌더러 · 품질 단계
   ========================================================= */
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: false, powerPreference: 'high-performance', alpha: false }); }
catch (e) { document.body.classList.add('nogl'); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const TIERS = { high: { dpr: 1.75, msaa: true, fx: 1 }, mid: { dpr: 1.25, msaa: false, fx: 0.7 }, low: { dpr: 0.9, msaa: false, fx: 0.45 } };
let tier = S.quality === 'auto' ? 'high' : S.quality;
let post = new Post(renderer, TIERS[tier].msaa);
const fpsMon = { acc: 0, n: 0, t: 0, locked: S.quality !== 'auto', lowFor: 0 };
function setTier(t) {
  if (t === tier) return; tier = t; post = new Post(renderer, TIERS[t].msaa); resize();
}

/* =========================================================
   2. 장면: 링 · 관중 · 조명
   ========================================================= */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07060d);
scene.fog = new THREE.FogExp2(0x07060d, 0.055);
const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.05, 80);
scene.add(camera);
const CAM0 = new THREE.Vector3(0, 1.56, 1.9), LOOK0 = new THREE.Vector3(0, 1.42, 0);
const AIM = new THREE.Vector3(0, 1.64, 0.12), ZS = 0.27; // 몸 기준 좌표 → 상대 얼굴 앞 평면 (1 어깨너비 = 0.27m)

scene.add(new THREE.HemisphereLight(0x6f80c0, 0x140a16, 0.75));
const key = new THREE.DirectionalLight(0xfff1dc, 2.6); key.position.set(0.6, 4, 3.2); scene.add(key);
const rimB = new THREE.DirectionalLight(0x4f7dff, 2.4); rimB.position.set(-3, 2.2, -2.5); scene.add(rimB);
const rimR = new THREE.DirectionalLight(0xff3b4e, 2.0); rimR.position.set(3, 2.0, -2.2); scene.add(rimR);
const fill = new THREE.PointLight(0xffd59a, 6, 6, 2); fill.position.set(0, 2.4, 1.2); scene.add(fill);

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
// 링 바닥
const matTex = canvasTex(1024, 1024, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 50, w / 2, h / 2, w * 0.7); gr.addColorStop(0, '#2b4fb5'); gr.addColorStop(1, '#122a6b'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 10; g.beginPath(); g.arc(w / 2, h / 2, 210, 0, TAU); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.16)'; g.font = "180px 'Bebas Neue', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ONE-TWO', w / 2, h / 2);
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 16; g.strokeRect(14, 14, w - 28, h - 28);
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.85 }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);
const apron = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.9, 6.2), new THREE.MeshStandardMaterial({ color: 0x0f1220, roughness: 0.9 }));
apron.position.y = -0.452; scene.add(apron);
const R = 2.75;
const postMat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.2 });
const corners = [[-R, -R, 0xe63946], [R, -R, 0x2f6bff], [R, R, 0xf2f2f2], [-R, R, 0xf2f2f2]];
for (const [x, z, c] of corners) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 12), postMat(0x22242c)); p.position.set(x, 0.8, z); scene.add(p);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.1, 0.22), postMat(c)); pad.position.set(x, 0.95, z); scene.add(pad);
}
const ropeCols = [0xe63946, 0xf2f2f2, 0x2f6bff];
for (let i = 0; i < 3; i++) {
  const y = 0.55 + i * 0.4, m = new THREE.MeshStandardMaterial({ color: ropeCols[i], roughness: 0.35, emissive: ropeCols[i], emissiveIntensity: 0.15 });
  for (let s = 0; s < 4; s++) {
    const a = corners[s], b = corners[(s + 1) % 4], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, len, 8), m);
    r.position.set((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2); r.rotation.z = Math.PI / 2; r.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); scene.add(r);
  }
}
// 관중 (실루엣 판을 원형으로 배치)
const crowdTex = canvasTex(1024, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  for (let row = 0; row < 3; row++) for (let x = -20; x < w + 20; x += 34 + Math.random() * 10) {
    const y = h - 30 - row * 70 + Math.random() * 12, s = 22 - row * 3;
    g.fillStyle = `hsl(${240 + Math.random() * 40},25%,${10 + row * 4 + Math.random() * 6}%)`;
    g.beginPath(); g.ellipse(x, y + s * 1.6, s * 1.3, s * 1.1, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(x, y, s * 0.75, 0, TAU); g.fill();
  }
});
const crowd = new THREE.Group();
for (let ring = 0; ring < 2; ring++) {
  const rad = 7.5 + ring * 3, n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05 + ring * 0.2), new THREE.MeshBasicMaterial({ map: crowdTex, transparent: true, fog: true, depthWrite: false, color: 0x8a8fb0 }));
    m.position.set(Math.sin(a) * rad, 0.7 + ring * 1.3, Math.cos(a) * rad); m.lookAt(0, m.position.y, 0); crowd.add(m);
  }
}
scene.add(crowd);
const flashes = []; const flashTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
for (let i = 0; i < 18; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false })); s.scale.setScalar(0.5); scene.add(s); flashes.push({ s, t: 9 }); }
// 조명 원뿔
const coneTex = canvasTex(8, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,240,210,.0)'); gr.addColorStop(0.1, 'rgba(255,240,210,.55)'); gr.addColorStop(1, 'rgba(255,240,210,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
for (const [x, z, s] of [[0, 0, 1.6], [-2.2, -1.2, 1], [2.2, -1.2, 1]]) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 1.5 * s, 7, 24, 1, true), new THREE.MeshBasicMaterial({ map: coneTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0.18, fog: false }));
  c.position.set(x, 3.4, z); scene.add(c);
}
// 뒤쪽 전광판
const boardTex = canvasTex(1024, 256, (g, w, h) => {
  g.fillStyle = '#0b0a14'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff3b4e'; g.fillRect(0, 0, w / 2, 8); g.fillStyle = '#2f7bff'; g.fillRect(w / 2, 0, w / 2, 8);
  g.font = "150px 'Bebas Neue', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffc83d'; g.fillText('ONE-TWO  BOXING', w / 2, h / 2 + 8);
});
const board = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: boardTex, fog: false, color: 0xbbbbbb })); board.position.set(0, 4.4, -7.5); scene.add(board);
// 떠다니는 먼지
const dustG = new THREE.BufferGeometry(), dustN = 160, dustP = new Float32Array(dustN * 3);
for (let i = 0; i < dustN; i++) { dustP[i * 3] = rand(-3, 3); dustP[i * 3 + 1] = rand(0.2, 4); dustP[i * 3 + 2] = rand(-3, 2); }
dustG.setAttribute('position', new THREE.BufferAttribute(dustP, 3));
const dust = new THREE.Points(dustG, new THREE.PointsMaterial({ size: 0.02, color: 0xffe7b8, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(dust);

/* =========================================================
   3. 캐릭터 · 내 글러브
   ========================================================= */
let opp = null, avatar = null;
const myGlove = { L: makeGlove(0xff2e44, -1, 0.8), R: makeGlove(0x2f6bff, 1, 0.8) };
const armMat = new THREE.MeshStandardMaterial({ color: 0xc3ccdb, roughness: 0.6 }), wristMat = new THREE.MeshStandardMaterial({ color: 0x1a1e27, roughness: 0.45, metalness: 0.2 });
for (const s of ['L', 'R']) {
  const fa = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.056, 0.62, 16), armMat); fa.rotation.x = Math.PI / 2; fa.position.set(0, -0.004, -0.46); myGlove[s].add(fa);
  const wr = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), wristMat); wr.position.set(0, -0.004, -0.15); myGlove[s].add(wr);
  myGlove[s].visible = false; scene.add(myGlove[s]); myGlove[s].traverse(o => { if (o.isMesh) o.renderOrder = 10; });
}
const phantom = makeGlove(0xffc83d, 1, 2.2); phantom.visible = false; scene.add(phantom);
phantom.userData.mat.emissive.setRGB(0.9, 0.5, 0.05);
let fx = null;
const GL = { L: { e: 0, pe: 0, uv: { x: -0.3, y: 0.45 }, punchT: -9, tuv: null, pos: new THREE.Vector3(), trail: [] }, R: { e: 0, pe: 0, uv: { x: 0.3, y: 0.45 }, punchT: -9, tuv: null, pos: new THREE.Vector3(), trail: [] } };
const guardUV = { L: { x: -0.3, y: 0.45 }, R: { x: 0.3, y: 0.45 } };

async function loadWorld(prog) {
  const g = await new GLTFLoader().loadAsync(new URL('../assets/boxer.glb', import.meta.url).href, e => e.total && prog && prog(e.loaded / e.total));
  const g2 = { scene: cloneSkinned(g.scene), animations: g.animations };
  opp = new Boxer(g, { body: 0xc3ccdb, joint: 0x1a1e27, glove: 0x1d5cff, trunks: 0x1b3fa8, stripe: 0xffc83d });
  scene.add(opp.root, opp.shadow);
  // 엔딩 때만 등장하는 '나' (레드 코너)
  avatar = new Boxer(g2, { body: 0xd9c9c0, joint: 0x2a1416, glove: 0xff2e44, trunks: 0xb3122a, stripe: 0xffffff });
  avatar.root.visible = avatar.shadow.visible = false; scene.add(avatar.root, avatar.shadow);
  // 상대 얼굴 높이에 맞춰 조준면·카메라 높이를 정한다 (모션캡처 자세 기준)
  let hy = 0, hz = 0; for (let i = 0; i < 40; i++) { opp.update(1 / 20); const h = opp.headWorld(new THREE.Vector3()); hy += h.y / 40; hz += h.z / 40; }
  AIM.set(0, hy - 0.05, hz + 0.1); CAM0.set(0, hy - 0.05, 2.05); LOOK0.set(0, hy - 0.13, 0);
  fx = new FX(scene, camera, TIERS[tier].fx);
  resize();
}

/* =========================================================
   4. 좌표 변환: 몸 기준(uv) ↔ 월드 ↔ 화면
   ========================================================= */
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const zoneW = (uv, out = new THREE.Vector3()) => out.set(AIM.x + uv.x * ZS, AIM.y - uv.y * ZS, AIM.z);
function proj(p) { _v.copy(p).project(camera); return { x: (_v.x * 0.5 + 0.5) * W, y: (-_v.y * 0.5 + 0.5) * H, z: _v.z }; }
const M = uv => proj(zoneW(uv, _w));
function pxPerUV() { const a = proj(zoneW({ x: 0, y: 0 }, _w)), b = proj(zoneW({ x: 1, y: 0 }, _w)); return Math.abs(b.x - a.x); }

/* =========================================================
   5. 게임 상태
   ========================================================= */
const G = {
  phase: 'title', mode: 'camera', src: 'camera', paused: false, lost: false, lostT: 0, foundT: 0,
  t: 0, rt: 0, ts: 1, stopUntil: 0, round: 1, left: 0, restLeft: 0, cntT: 0, calHold: 0, calMsg: '', calChecks: null,
  tg: [], combo: null, atk: null, nextAt: 0, streak: 0, score: 0, shown: 0, pops: [], shake: 0, kick: new THREE.Vector3(), fovKick: 0,
  flash: 0, flashCol: [1, 1, 1], invert: 0, chroma: 0, zoom: 0, speed: 0, red: 0, desat: 0, letter: 0, warm: 0,
  crack: null, banner: null, stats: [], cur: null, distWarn: '', oppHP: 160, oppLag: 160, plHP: 100, plLag: 100, gauge: 0, finReady: false,
  cine: null, down: null, plDown: null, ncal: null, cut: null, ko: null, lastHitT: -9,
  rule: RULES(), stam: 100, stamT: -9, fightDowns: 0, match: null, end: null, dodgeSt: '', dc: { x: 0, y: 0, r: 0 }, touchDodge: null, ann: null, hbT: 0,
  halt() { return this.paused || this.lost; }, frozen() { return this.paused || this.lost || !!this.cine || !!this.down || !!this.plDown || !!this.end; }
};
const newStats = () => ({ thrown: 0, hits: 0, miss: 0, wrong: 0, weak: 0, clean: 0, react: [], power: [], perfect: 0, dOk: 0, dFail: 0, maxStreak: 0, score: 0, combos: 0, downs: 0, selfDown: 0, fin: 0, blocked: 0, dmgDealt: 0, dmgTaken: 0, cards: null });
let TID = 0;
let OPP_MAX = 160;
const lead = () => S.stance === 'orthodox' ? 'L' : 'R';
const mult = () => 1 + Math.min(3, Math.floor(G.streak / 10));
const pop = (text, sub, x, y, c, s = 1) => G.pops.push({ text, sub, x, y, c, s, t: G.rt });

/* ---------- 빈틈(타깃) 콤보 ---------- */
function mkTarget(n, i, hand, extra = {}) {
  const kind = KIND[n], a = ANCHOR[kind], sg = hand === 'L' ? -1 : hand === 'R' ? 1 : 0;
  return { id: ++TID, num: n, hand, kind, uv: { x: sg * (a.x + rand(-0.06, 0.06)), y: a.y + rand(-0.06, 0.06) }, r: kind === 'finish' ? 0.58 : 0.42, state: i === 0 ? 'active' : 'queued', order: i, tA: i === 0 ? G.t : 0, ttl: 0, armed: { L: false, R: false }, endT: 0, wrongT: -9, ...extra };
}
function spawnCombo(forceNums) {
  const D = DF(), ld = lead(), rr = ld === 'L' ? 'R' : 'L';
  const nums = forceNums || (G.finReady ? [1, 2, 9] : pick(D.combos));
  const seen = {};
  const ts = nums.map((n, i) => {
    const hand = n === 9 ? 'any' : n % 2 === 1 ? ld : rr;
    const t = mkTarget(n, i, hand);
    const key = hand + t.kind; seen[key] = (seen[key] || 0) + 1; t.uv.y += (seen[key] - 1) * 0.38;
    t.ttl = (n === 9 ? 2.6 : D.ttl) + (i === 0 ? 0.25 : 0);
    return t;
  });
  G.combo = { nums, ts, idx: 0 }; G.tg.push(...ts);
  G.banner = { nums, hands: ts.map(t => t.hand), t: G.rt };
  openFor(ts[0]);
  if (G.finReady) VO.say('원 투, 피니시!', 1.35); else VO.say(nums.map(n => KCALL[n]).join(' '), nums.length > 2 ? 1.45 : 1.3);
}
function openFor(t) { const side = t.hand === 'L' ? -1 : t.hand === 'R' ? 1 : 0; opp.setOpen(side || 1, t.kind); }
const activeT = () => G.combo ? G.combo.ts[G.combo.idx] : null;
function gradeOf(power, react, ttl, touch) {
  if (touch) { const q = react / ttl; return q < 0.33 ? 'PERFECT' : q < 0.6 ? 'GREAT' : 'GOOD'; }
  return power >= 1.7 ? 'PERFECT' : power >= 1.3 ? 'GREAT' : 'GOOD';
}
function hitPoint(t) {
  const h = opp.headWorld(new THREE.Vector3()), side = t.hand === 'L' ? -1 : t.hand === 'R' ? 1 : 0;
  if (t.kind === 'upper') return h.add(_v.set(side * 0.03, -0.11, 0.1));
  if (t.kind === 'hook') return h.add(_v.set(side * 0.1, -0.02, 0.04));
  return h.add(_v.set(side * 0.05, -0.03, 0.11));
}
const DOWN = { PERFECT: 'GREAT', GREAT: 'GOOD', GOOD: 'GOOD' };
const TYPE_HINT = { hook: '훅은 옆으로 휘둘러요', upper: '어퍼는 아래에서 위로', jab: '잽은 곧게 뻗어요', cross: '스트레이트는 곧게 뻗어요' };
function hitTarget(t, power, hand, touch, match = true) {
  const react = G.t - t.tA, st = G.cur, D = DF();
  let g = gradeOf(power, react, t.ttl, touch);
  if (!match && !touch) g = DOWN[g];
  const clean = match && !touch && (t.kind === 'hook' || t.kind === 'upper');
  if (clean) st.clean++;
  const side = t.hand === 'L' ? -1 : t.hand === 'R' ? 1 : (hand === 'L' ? -1 : 1);
  if (t.kind === 'finish') { t.state = 'hit'; t.endT = G.rt; G.combo = null; G.banner = null; startFinisher(t, hand); return; }
  const base = g === 'PERFECT' ? 300 : g === 'GREAT' ? 200 : 120;
  const pts = Math.round((base + Math.max(0, 1 - react / t.ttl) * 100 + (clean ? 80 : 0)) * mult());
  G.streak++; G.score += pts; st.hits++; st.react.push(react); st.power.push(power); if (g === 'PERFECT') st.perfect++;
  st.maxStreak = Math.max(st.maxStreak, G.streak); st.score += pts;
  t.state = 'hit'; t.endT = G.rt; G.lastHitT = G.rt;
  const big = g === 'PERFECT', k = big ? 1.8 : g === 'GREAT' ? 1.35 : 1;
  // 연출: 히트스톱 → 임팩트 → 흔들림 → 파편
  G.stopUntil = G.rt + (big ? 0.09 : 0.055);
  if (big) G.invN = 2;
  G.shake = Math.max(G.shake, big ? 0.55 : 0.35); G.fovKick = big ? -5 : -3; G.chroma = Math.max(G.chroma, big ? 1 : 0.5); G.zoom = Math.max(G.zoom, big ? 0.6 : 0.25);
  const hp = hitPoint(t), dir = _w.set(side * -0.4, 0.1, -1).normalize().clone();
  fx.burst(hp, dir, big ? 40 : 24, k); fx.ring(hp, big ? 0.2 : 0.13, 0.3, big ? 0xffc83d : 0xffffff); fx.star(hp, big ? 0.3 : 0.2);
  if (big) fx.ring(hp, 0.32, 0.42, 0xff6a3d);
  if (t.counter) { G.ts = 0.3; G.slowUntil = G.rt + 0.45; G.speed = 0.9; G.zoom = 1; G.invN = 2; pop('COUNTER!', '', W / 2, H * 0.36, COL.mint, 1.4); AU.boom(0.6); }
  opp.hit(t.kind, side, k);
  const sp = proj(hp);
  pop(clean ? 'CLEAN ' + (t.kind === 'hook' ? 'HOOK' : 'UPPER') + '!' : g, '+' + pts + (mult() > 1 ? '  x' + mult() : '') + (!match && !touch ? '  · ' + TYPE_HINT[t.kind] : ''), sp.x, sp.y - pxPerUV() * 0.25, big || clean ? COL.gold : g === 'GREAT' ? '#fff' : '#cfd6ff', big ? 1.25 : 1);
  AU.hit(t.kind, k);
  const dmg = (big ? 12 : g === 'GREAT' ? 9 : 6) * D.dmg;
  damageOpp(dmg, t.kind, side);
  addGauge(big ? 10 : 6);
  if (G.streak > 0 && G.streak % 10 === 0) { AU.cheer(1); pop(G.streak + ' 연속!', '', W / 2, H * 0.3, COL.gold, 1.4); }
  // 내 글러브가 맞은 지점까지 뻗었다가 돌아오게
  const gl = GL[hand === 'any' ? 'R' : hand] || GL.R; gl.punchT = G.rt; gl.tuv = { ...t.uv };
  const c = G.combo; if (!c) return;
  c.idx++;
  if (c.idx >= c.ts.length) {
    if (c.ts.length > 1) { const b = 120 * c.ts.length * mult(); G.score += b; st.score += b; st.combos++; pop('콤보 완성!', c.nums.join('-') + '  +' + b, W / 2, H * 0.22, COL.gold, 1.15); AU.cheer(0.7); addGauge(5); if (c.ts.length >= 3) { G.zoom = 0.8; G.speed = 0.5; } damageOpp(4, 'jab', 0, true); }
    G.combo = null; G.banner = null; opp.clearOpen(); G.nextAt = G.t + D.gap;
  } else { const n = c.ts[c.idx]; n.state = 'active'; n.tA = G.t; openFor(n); }
}
// 펀치는 했지만 너무 약하거나 느림 → 막힘 (표적은 그대로 남음)
function weakHit(t, side) {
  G.cur.weak++; AU.block(); if (opp && !opp.act) opp.doBlock(side === 'L' ? -1 : 1);
  const p = M(t.uv); pop('약해요!', G.stam < 30 ? '숨이 차요 · 잠깐 쉬었다 치기' : '더 빠르게 쭉 뻗어요', p.x, p.y - 40, '#aab4ff', 0.95);
}
function missTarget(t) {
  t.state = 'miss'; t.endT = G.rt; G.cur.miss++; G.streak = 0; AU.miss();
  const p = M(t.uv); pop('MISS', '', p.x, p.y, '#9aa0b5', 0.9);
  if (G.combo) for (const q of G.combo.ts) if (q.state === 'queued') { q.state = 'gone'; q.endT = G.rt; }
  if (t.kind === 'finish') { G.finReady = true; }
  G.combo = null; G.banner = null; opp.clearOpen(); G.nextAt = G.t + DF().gap + 0.2;
}
function wrongHand(t) {
  if (G.rt - t.wrongT < 0.6) return; t.wrongT = G.rt; G.cur.wrong++; G.streak = 0; AU.wrong();
  const p = M(t.uv); pop(t.hand === 'L' ? '왼손으로!' : '오른손으로!', '', p.x, p.y + 60, t.hand === 'L' ? '#ff8a93' : '#8fb0ff', 0.95);
}
function addGauge(v) {
  if (G.finReady || (G.combo && G.combo.nums.includes(9))) return;
  G.gauge = Math.min(100, G.gauge + v);
  if (G.gauge >= 100) { G.finReady = true; AU.ready(); VO.say('필살기 준비!', 1.3); pop('필살기 READY!', '원투 → 피니시를 노려라', W / 2, H * 0.62, COL.gold, 1.2); }
}
function damageOpp(d, kind, side, quiet) {
  G.oppHP = Math.max(0, G.oppHP - d); if (G.cur) G.cur.dmgDealt += d;
  if (!quiet) { const hp = opp.headWorld(new THREE.Vector3()), p = proj(hp); G.pops.push({ text: '-' + Math.round(d), sub: '', x: p.x + rand(-40, 40), y: p.y - 30, c: '#ff8a5c', s: 0.7, t: G.rt, dmg: true }); }
  opp.daze = G.oppHP < OPP_MAX * 0.25 ? 1 : 0;
  if (G.oppHP <= 0 && !G.down && !G.cine) {
    if (G.practice) { G.oppHP = OPP_MAX; pop('REFILL', '연습 모드: 체력이 다시 차요', W / 2, H * 0.3, COL.gold, 1); AU.charge(); }
    else startDown(side, false);
  }
}

/* ---------- 상대의 공격 (피하기) ---------- */
function spawnAttack(follow) {
  const D = DF(), type = follow ? 'straight' : Math.random() < D.hookP ? 'hook' : 'straight';
  const hand = follow || (Math.random() < 0.5 ? 'L' : 'R');
  const dodge = type === 'hook' ? 'duck' : hand === 'L' ? 'left' : 'right'; // 캐릭터 왼손(화면 오른쪽)에서 오면 왼쪽으로 피하기
  const tgtBase = CAM0.clone().add(_v.set(0, -0.06, -0.4));
  const tele = follow ? Math.max(0.5, D.tele * 0.6) : D.tele;
  const at = opp.attack(hand, type, tgtBase, tele);
  // 4단계 이상: 가끔 잽-스트레이트 2연타 (첫 공격이 끝나면 반대 손으로 한 번 더)
  G.atk = { dodge, hand, type, t0: G.t, imp: G.t + tele + at.strike, base: { ...T.Nf }, best: 0, done: false, ok: false, endT: 0, dbl: !follow && type === 'straight' && Math.random() < D.dblP };
  G.touchDodge = null;
  VO.say(follow ? '한 번 더!' : dodge === 'duck' ? '숙여!' : '피해!', 1.4); AU.warn();
}
function updAttack() {
  const a = G.atk; if (!a) return;
  const s = T.S;
  if (!a.done) {
    if (G.t >= a.imp - 0.6) {
      let v = 0;
      if (G.mode === 'touch') v = G.touchDodge && G.touchDodge.dir === a.dodge ? 1 : 0;
      else { const dx = (T.Nf.x - a.base.x) / s, dy = (T.Nf.y - a.base.y) / s; v = a.dodge === 'left' ? -dx : a.dodge === 'right' ? dx : dy; }
      a.best = Math.max(a.best, v);
    }
    if (G.t >= a.imp) {
      a.done = true; a.endT = G.t; a.ok = a.best >= (a.dodge === 'duck' ? 0.34 : 0.4);
      if (a.ok) {
        const pts = 250 * mult(); G.score += pts; G.cur.score += pts; G.cur.dOk++; G.streak++; G.cur.maxStreak = Math.max(G.cur.maxStreak, G.streak);
        pop(a.dodge === 'duck' ? 'DUCK!' : 'SLIP!', '+' + pts + '  카운터 찬스!', W / 2, H * 0.3, COL.mint, 1.25); AU.whoosh(true, 0.45, 0.6);
        G.ts = 0.25; G.slowUntil = G.rt + 0.45; G.speed = 0.8; G.desat = 0.3; addGauge(18);
        G.counterNext = true;
      } else {
        const dmg = (a.type === 'hook' ? 19 : 15) * DF().dmg;
        G.cur.dFail++; G.cur.dmgTaken += dmg; G.streak = 0; G.shake = 1; G.red = 0.75; G.flash = 0.5; G.flashCol = [1, 0.25, 0.25]; G.chroma = 1.2;
        G.kick.set(a.dodge === 'left' ? 0.08 : a.dodge === 'right' ? -0.08 : 0, 0, 0.18); G.plHP = Math.max(0, G.plHP - dmg); G.plHitT = G.rt;
        mkCrack(W * (a.dodge === 'left' ? 0.6 : a.dodge === 'right' ? 0.4 : 0.5), H * 0.42);
        pop('맞았다!', '-' + Math.round(dmg) + '  피하는 연습!', W / 2, H * 0.32, '#ff6b75', 1.25); AU.hurt(); AU.crack();
        if (G.plHP <= 0) { G.atk = null; startPlayerDown(); return; }
      }
    }
  } else if (a.dbl && G.t - a.endT > 0.12) {
    G.atk = null; G.touchDodge = null; spawnAttack(a.hand === 'L' ? 'R' : 'L');
  } else if (G.t - a.endT > 0.5) {
    G.atk = null; G.nextAt = G.t + 0.25; G.touchDodge = null;
    if (G.counterNext) { G.counterNext = false; spawnCombo([2]); G.combo.ts[0].r = 0.5; G.combo.ts[0].ttl = 1.6; G.combo.ts[0].counter = true; }
  }
}
function mkCrack(x, y) {
  const lines = [];
  for (let i = 0; i < 9; i++) {
    let a = rand(0, TAU), px = x, py = y; const pts = [[px, py]], L = rand(80, 260);
    for (let s = 0; s < 6; s++) { a += rand(-0.5, 0.5); px += Math.cos(a) * L / 6; py += Math.sin(a) * L / 6; pts.push([px, py]); }
    lines.push(pts);
  }
  G.crack = { lines, t: G.rt, x, y };
}

/* ---------- 다운 · 필살기 컷인 (연출 감독) ---------- */
const COUNT_DT = 1.0, COUNT_MAX = 5;   // 주심 카운트: 하나~다섯 (1초 간격)
function startDown(side, fromFinisher) {
  G.cur.downs++; G.fightDowns++;
  // 50% 확률로 한 번 일어난다 (라운드마다 1번까지, 설정에서 끌 수 있음). 못 일어나면 5카운트 KO
  const rise = G.rule.riseOn && !G.cur.rose && Math.random() < 0.5;
  if (rise) G.cur.rose = true;
  G.down = { t0: G.rt, side, fin: fromFinisher, phase: 'fall', rise: rise ? (Math.random() < 0.5 ? 3 : 4) : 99, n: 0 };
  opp.knockdown(side || (Math.random() < 0.5 ? -1 : 1));
  G.tg.forEach(t => { if (t.state === 'active' || t.state === 'queued') { t.state = 'gone'; t.endT = G.rt; } });
  G.combo = null; G.banner = null; G.atk = null;
  setTimeout(() => AU.thud(), fromFinisher ? 700 : 900);
  if (!fromFinisher) { G.ts = 0.3; G.slowUntil = G.rt + 1.2; G.desat = 0.5; G.speed = 0.6; G.ko = { t: G.rt, text: 'DOWN!' }; AU.boom(0.8); AU.cheer(1.4, 2.5); VO.say('다운!', 1.2); }
  BGM.muffle(true);
}
function updDown() {
  const d = G.down; if (!d || G.cine) return; const k = G.rt - d.t0;
  if (d.phase === 'fall' && k > (d.fin ? 0.35 : 1.3)) { d.phase = 'count'; d.tc = G.rt - COUNT_DT + 0.2; d.n = 0; }
  if (d.phase === 'count') {
    const n = Math.floor((G.rt - d.tc) / COUNT_DT);
    if (n !== d.n && n >= 1) {
      d.n = n; AU.tick(); VO.count(n);
      if (n >= d.rise) { d.phase = 'up'; d.tu = G.rt; opp.getUp(); AU.ooh(0.8); }
      else if (n >= COUNT_MAX) { d.phase = 'over'; G.ko = { t: G.rt + 0.1, text: 'K.O.!' }; AU.bell(4); AU.cheer(2, 4); AU.boom(1); VO.say('케이오!', 1.1); setTimeout(() => endFight('KO', true), 2400); }
    }
  }
  if (d.phase === 'up') {
    if (G.rt - d.tu > 0.9 && !d.said) { d.said = true; VO.say('일어났다! 박스!', 1.3); G.ko = { t: G.rt, text: 'BOX!' }; }
    if (!opp.isDown() || G.rt - d.tu > 3.4) {
      G.down = null; G.oppHP = OPP_MAX * 0.45; G.oppLag = G.oppHP; opp.daze = 0.6; G.nextAt = G.t + 0.6; G.ko = null; BGM.muffle(false);
    }
  }
}
/* ---------- 내가 다운 ---------- */
function startPlayerDown() {
  G.cur.selfDown++;
  // 나도 상대와 같은 규칙: 라운드마다 한 번만 일어날 수 있고, 설정을 끄면 다운 = KO
  G.plDown = { t0: G.rt, phase: 'fall', n: 0, hold: 0, can: G.rule.riseOn && !G.cur.plRose };
  G.tg.forEach(t => { if (t.state === 'active' || t.state === 'queued') { t.state = 'gone'; t.endT = G.rt; } });
  G.combo = null; G.banner = null; opp.clearOpen(); opp.act = null;
  G.desat = 0.6; G.red = 1; G.flash = 0.7; G.flashCol = [1, 0.2, 0.2];
  AU.thud(); AU.ooh(1.2); BGM.muffle(true); VO.say('다운!', 1.2);
}
function guardUp() {
  if (G.mode !== 'camera') return false;
  const n = T.N, s = T.S; if (!T.has) return false;
  const g = side => { const h = T.h[side]; return h.vis && h.p && Math.abs(h.p.x - n.x) < 1.0 * s && h.p.y > n.y - 0.8 * s && h.p.y < n.y + 1.05 * s; };
  return g('L') && g('R');
}
function updPlayerDown(rdt) {
  const d = G.plDown; if (!d) return; const k = G.rt - d.t0;
  if (d.phase === 'fall' && k > 1.0) { d.phase = 'count'; d.tc = G.rt - COUNT_DT + 0.2; }
  if (d.phase === 'count') {
    const n = Math.floor((G.rt - d.tc) / COUNT_DT);
    if (n !== d.n && n >= 1) { d.n = n; AU.tick(); VO.count(n); if (n >= COUNT_MAX) { d.phase = 'over'; G.ko = { t: G.rt, text: 'K.O.' }; AU.bell(4); setTimeout(() => endFight('KO', false), 2400); return; } }
    // 가드를 올리고 1초 버티면(터치는 연타) 일어난다 — 이번 라운드에 아직 안 일어났을 때만
    if (d.can && d.n >= 1) { if (guardUp()) d.hold += rdt; else if (G.mode === 'camera') d.hold = Math.max(0, d.hold - rdt * 0.5); }
    if (d.can && d.hold >= 1.0) {
      d.phase = 'up'; d.tu = G.rt; G.cur.plRose = true; G.plHP = 50; G.plLag = G.plHP;
      AU.charge(); VO.say('좋아, 다시!', 1.3); G.ko = { t: G.rt, text: 'BOX!' }; BGM.muffle(false);
    }
  }
  if (d.phase === 'up' && G.rt - d.tu > 1.1) { G.plDown = null; G.ko = null; G.nextAt = G.t + 0.8; G.desat = 0; }
}
function startFinisher(t, hand) {
  G.cur.fin++; G.gauge = 0; G.finReady = false; G.lastHitT = G.rt;
  const side = hand === 'L' ? -1 : 1;
  G.cine = { t0: G.rt, side, hit: false, ko: false, hand };
  G.stopUntil = G.rt + 0.14; G.invN = 2; G.flash = 0.6; G.flashCol = [1, 1, 1];
  AU.cutin(); VO.say('원투 피니시!', 1.25, 0.9);
  G.tg.forEach(x => { if (x.state === 'active' || x.state === 'queued') { x.state = 'gone'; x.endT = G.rt; } });
}
const CINE = { cutEnd: 0.75, strike: 1.25, end: 3.4 };
function updCine() {
  const c = G.cine; if (!c) return; const k = G.rt - c.t0;
  G.letter = k < 0.18 ? easeOut(k / 0.18) : k > CINE.end - 0.3 ? Math.max(0, 1 - (k - (CINE.end - 0.3)) / 0.3) : 1;
  if (k < CINE.cutEnd) { G.ts = 0.04; G.speed = 1; G.desat = 0.35; G.warm = 0.6; G.cut = { k: k / CINE.cutEnd }; }
  else if (k < CINE.strike) {
    G.cut = null; G.ts = 0.18; G.speed = 0.8; G.desat = 0.2;
    const f = easeIn(clamp((k - CINE.cutEnd) / (CINE.strike - CINE.cutEnd), 0, 1));
    const hp = opp.headWorld(new THREE.Vector3()).add(_v.set(0, -0.02, 0.1));
    const from = new THREE.Vector3(c.side * 0.9, 1.2, 1.6);
    phantom.visible = true; phantom.position.lerpVectors(from, hp, f); phantom.lookAt(hp.clone().add(hp.clone().sub(from)));
  } else {
    if (!c.hit) {
      c.hit = true; phantom.visible = false;
      const hp = opp.headWorld(new THREE.Vector3()).add(_v.set(0, -0.02, 0.12));
      G.invN = 4; G.flash = 1; G.flashCol = [1, 1, 1]; G.shake = 1.4; G.chroma = 1.6; G.zoom = 1.2; G.stopUntil = G.rt + 0.16;
      fx.burst(hp, _w.set(0, 0.1, -1).clone(), 90, 2.2); fx.ring(hp, 0.4, 0.55, 0xffc83d); fx.ring(hp, 0.7, 0.8, 0xff6a3d); fx.ring(hp, 0.22, 0.3, 0xffffff); fx.star(hp, 0.6, 0.35);
      opp.hit('finish', c.side, 2.6); AU.ult(); AU.punch(2.4); AU.ooh(1.4);
      const pts = 1500 * mult(); G.score += pts; G.cur.score += pts; G.streak++; G.cur.hits++;
      G.oppHP = Math.max(0, G.oppHP - 70); G.cur.dmgDealt += 70;
      if (G.oppHP <= 0 && G.practice) { G.oppHP = OPP_MAX; pop('REFILL', '연습 모드: 체력이 다시 차요', W / 2, H * 0.3, COL.gold, 1); }
      else if (G.oppHP <= 0) { c.ko = true; G.oppHP = 0; startDown(c.side, true); G.ko = { t: G.rt + 0.25, text: 'DOWN!' }; AU.cheer(1.8, 3); }
      else { G.ko = { t: G.rt + 0.2, text: 'CRITICAL!' }; AU.cheer(1.2, 2); }
      pop('+' + pts, '원투 피니시', W / 2, H * 0.74, COL.gold, 1.2);
    }
    G.ts = k < CINE.strike + 1.2 ? 0.32 : 0.7; G.speed = Math.max(0, 0.6 - (k - CINE.strike)); G.desat = 0.15; G.warm = 0.3;
    if (k > CINE.end) { G.cine = null; G.letter = 0; G.warm = 0; G.ts = 1; G.speed = 0; G.desat = 0; if (!G.down) { G.ko = null; G.nextAt = G.t + 0.6; } }
  }
}

/* =========================================================
   6. 라운드 진행
   ========================================================= */
function startSession() {
  G.round = 1; G.score = 0; G.shown = 0; G.stats = []; G.streak = 0; G.gauge = 0; G.finReady = false; G.oppHP = G.oppLag = OPP_MAX; G.plHP = G.plLag = 100;
  G.stam = 100; G.fightDowns = 0; G.match = null; G.end = null; G.plDown = null;
  // 단계(또는 직접 조절)에 맞춰 상대 체력·생김새를 정한다
  G.rule = RULES(); G.practice = !!G.rule.practice; G.elapsed = 0; G.stage = stageOf(); G.cur = newStats();
  OPP_MAX = DF().hp; G.oppHP = G.oppLag = OPP_MAX;
  if (opp) { opp.setMode(null); opp.daze = 0; opp.setColors(G.stage); }
  if (avatar) avatar.root.visible = avatar.shadow.visible = false;
  if (G.mode === 'camera') toCalib(); else startCount();
}
function toCalib() { G.phase = 'calib'; G.calHold = 0; clearField(); show(null); hudBtns(true); }
function startCount() { G.phase = 'count'; G.cntT = G.rt; G._lastStep = -1; clearField(); show(null); hudBtns(true); BGM.start(0); }
function clearField() { G.tg = []; G.combo = null; G.atk = null; G.banner = null; G.cine = null; G.down = null; G.plDown = null; G.ko = null; G.letter = 0; G.cut = null; G.dodgeSt = ''; if (opp) { opp.clearOpen(); opp.act = null; if (opp.isDown() && !G.end) opp.setMode(null); } phantom.visible = false; }
function startRound() {
  G.phase = 'round'; G.left = G.rule.roundSec; G.cur = newStats(); G.nextAt = G.t + 1.1;
  AU.kkwaeng(); setTimeout(() => AU.bell(1), 850); AU.crowdOn(); BGM.start(1); BGM.muffle(false);
  const sg = G.stage || stageOf();
  if (G.practice) { VO.say('연습 시작! 숫자를 쳐요.', 1.2); G.ann = { t: G.rt, text: 'PRACTICE', sub: '공격 없음 · 일시정지 → 끝내기' }; }
  else { VO.say(`${G.round === 1 && sg.n > 0 ? sg.n + '단계, ' + sg.name + '. ' : ''}라운드 ${['', '원', '투', '쓰리', '포', '파이브'][G.round] || G.round}, 파이트!`, 1.2); G.ann = { t: G.rt, text: `ROUND ${G.round}`, sub: G.round === 1 && sg.n > 0 ? `STAGE ${sg.n} · ${sg.name}` : 'FIGHT!' }; }
}
function endRound() {
  AU.bell(3); AU.crowdOff(); BGM.level(0);
  G.tg.forEach(t => { if (t.state === 'active' || t.state === 'queued') { t.state = 'gone'; t.endT = G.rt; } });
  G.combo = null; G.atk = null; G.banner = null; opp.clearOpen(); opp.act = null;
  G.cur.elapsed = G.rule.roundSec; G.cur.cards = judgeRound(G.cur); G.stats.push(G.cur);
  if (G.round < G.rule.rounds) { G.phase = 'rest'; G.restLeft = G.rule.restSec; showRest(); }
  else { const d = decision(); endFight('DEC', d.win, d); }
}
// 10점 만점 채점 (심판 3명): 라운드를 이긴 쪽 10, 진 쪽 9, 다운 1번마다 1점 더 깎임
function judgeRound(r) {
  const me = r.dmgDealt + r.hits * 1.5 + r.combos * 3 + r.dOk * 4 + r.clean * 1.5;
  const op = r.dmgTaken * 1.5 + r.dFail * 5 + r.blocked * 0.8 + r.miss * 1.2;
  return [0, 1, 2].map(() => {
    const a = me * (1 + (Math.random() - 0.5) * 0.24), b = op * (1 + (Math.random() - 0.5) * 0.24);
    let p = Math.abs(a - b) < 0.04 * (a + b + 1) && !r.downs && !r.selfDown ? [10, 10] : a >= b ? [10, 9] : [9, 10];
    p = [p[0] - r.selfDown, p[1] - r.downs];
    const top = Math.max(p[0], p[1]); p = p.map(v => Math.max(6, v + (10 - top)));
    return p;
  });
}
function decision() {
  const tot = [0, 1, 2].map(j => G.stats.reduce((a, s) => [a[0] + s.cards[j][0], a[1] + s.cards[j][1]], [0, 0]));
  const won = tot.filter(t => t[0] > t[1]).length, lost = tot.filter(t => t[0] < t[1]).length;
  const kind = won === 3 ? '만장일치 판정승' : lost === 3 ? '만장일치 판정패' : won === 2 && lost === 1 ? '2-1 판정승' : lost === 2 && won === 1 ? '1-2 판정패' : won === 2 ? '다수 판정승' : lost === 2 ? '다수 판정패' : '무승부';
  return { win: won > lost ? true : lost > won ? false : null, tot, kind };
}
function endFight(method, win, dec) {
  if (G.end) return;
  const rd = G.round, el = Math.max(0, G.rule.roundSec - G.left);
  if (G.phase === 'round' && !G.stats.includes(G.cur)) { G.cur.cards = null; G.cur.elapsed = el; G.stats.push(G.cur); }
  G.match = { method, win, round: rd, time: `${Math.floor(el / 60)}:${String(Math.floor(el % 60)).padStart(2, '0')}`, dec };
  G.phase = 'ending'; G.end = { t0: G.rt }; G.down = null; G.plDown = null; G.atk = null; G.combo = null; G.tg = []; G.ko = null; G.cine = null;
  hudBtns(false); AU.crowdOn(); BGM.stop(1.2); BGM.muffle(false);
  // 무대: 나(레드)와 상대(블루)가 마주 선다
  avatar.root.visible = avatar.shadow.visible = true; avatar.home.set(0, 0, 1.25); avatar.root.rotation.y = Math.PI; avatar.setMode(null); avatar.daze = 0;
  if (win === true) { avatar.setMode('victory'); if (!opp.isDown()) opp.setMode(method === 'DEC' ? 'defeat' : 'ko'); }
  else if (win === false) { opp.fall = null; opp.setMode('victory'); avatar.setMode(method === 'DEC' ? 'defeat' : 'ko'); }
  else { avatar.setMode('defeat'); opp.setMode('defeat'); }
  const txt = method === 'DEC' ? '판정' : method;
  VO.say(method === 'DEC' ? '경기 종료! 심판 판정 결과를 발표합니다.' : win ? `${txt}! 승자, 레드 코너!` : `${txt}. 승자, 블루 코너.`, 1.15);
  if (method === 'DEC') setTimeout(() => { if (G.end) VO.say(win === null ? '무승부입니다!' : (dec.kind + '! 승자, ' + (win ? '레드 코너!' : '블루 코너.')), 1.15); }, 3200);
  setTimeout(() => { if (G.end) { AU.fanfare(win !== false); if (win !== false) AU.cheer(1.6, 3.5); } }, method === 'DEC' ? 3600 : 900);
}
function finish() { G.phase = 'result'; G.end = null; G.letter = 0; hudBtns(false); AU.crowdOff(); BGM.stop(0.6); showResult(); releaseWake(); }

/* ---------- 추적 결과 → 판정 ---------- */
// 펀치 '사건'(뻗었다 접기)이 생길 때만 판정한다 → 손을 갖다 대기만 해서는 절대 맞지 않는다
T.onReject = r => tutReject(r);
T.onPunch = ev => {
  if (G.phase === 'tut' && !G.paused) { tutPunch(ev); return; }
  if (G.phase !== 'round' || G.frozen()) return;
  const st = G.cur, side = ev.side, gl = GL[side];
  st.thrown++; gl.punchT = G.rt; gl.tuv = null;
  const pw = ev.power * (0.55 + 0.45 * G.stam / 100);     // 지치면 같은 속도라도 약해진다
  G.stam = Math.max(0, G.stam - (ev.weak ? 3.5 : 7)); G.stamT = G.rt;
  if (G.stam < 22 && G.rt - (G.stamWarn || 0) > 4) { G.stamWarn = G.rt; pop('숨이 차요!', '마구 휘두르지 말고 빈틈만 노려요', W / 2, H * 0.78, '#7fd8ff', 0.9); }
  const t = activeT();
  if (t && t.state === 'active') {
    const d = Math.min(Math.hypot(ev.uv.x - t.uv.x, ev.uv.y - t.uv.y), ev.uv0 ? segDist(ev.uv0, ev.uv, t.uv.x, t.uv.y) + 0.12 : 9);
    const near = d <= t.r * 1.3 || (ev.occluded && t.kind !== 'hook' && t.kind !== 'upper');
    if (near) {
      const ok = !G.rule.handCheck || t.hand === 'any' || side === t.hand;
      if (!ok) { wrongHand(t); return; }
      if (ev.weak || pw < 0.8) { weakHit(t, side); return; }
      const want = t.kind === 'hook' ? 'hook' : t.kind === 'upper' ? 'upper' : t.kind === 'finish' ? null : 'straight';
      gl.tuv = { ...t.uv };
      hitTarget(t, pw, side, false, !want || ev.type === want);
      return;
    }
  }
  // 빈 곳에 던진 펀치 → 상대가 막는다
  const t0 = G.rt;
  setTimeout(() => { if (G.phase === 'round' && !G.frozen() && G.lastHitT < t0 && Math.random() < 0.6 && opp && !opp.act) { opp.doBlock(gl.uv.x < 0 ? -1 : 1); AU.block(); G.cur.blocked++; const p = M(gl.uv); pop('BLOCK', '', p.x, p.y, '#aab4ff', 0.7); } }, 140);
};
function onTrack() {
  if (G.phase !== 'round' || G.frozen()) return;
  if (T.Scal) { const k = T.S / T.Scal; G.distWarn = k > 1.38 ? '너무 가까워요 · 한 걸음 뒤로' : k < 0.68 ? '너무 멀어요 · 한 걸음 앞으로' : ''; }
}

/* ---------- 위치 맞추기 ---------- */
function calibCheck(dt) {
  const s = T.S, n = T.N, minS = Math.min(W, H) * 0.085;
  const c = { body: T.has, dist: false, center: false, guard: false }; let msg = '';
  if (!T.has) msg = '머리부터 허리까지 화면에 보이게 서 주세요';
  else {
    const L = n.x - REACH.half * s, Rr = n.x + REACH.half * s, Tp = n.y - REACH.up * s, B = n.y + REACH.down * s;
    if (REACH.half * 2 * s > W * 0.98 || (REACH.up + REACH.down) * s > H * 0.97) msg = '너무 가까워요 · 뒤로 한 걸음';
    else if (s < minS) msg = '너무 멀어요 · 앞으로 한 걸음';
    else {
      c.dist = true;
      if (L < 0) msg = '오른쪽으로 조금 이동'; else if (Rr > W) msg = '왼쪽으로 조금 이동';
      else if (Tp < 20) msg = '조금 뒤로 가거나 태블릿을 위로 기울여 주세요'; else if (B > H) msg = '조금 뒤로 가 주세요';
      else {
        c.center = true;
        const g = side => { const h = T.h[side]; return h.vis && h.p && Math.abs(h.p.x - n.x) < 0.95 * s && h.p.y > n.y - 0.75 * s && h.p.y < n.y + 1.0 * s; };
        c.guard = g('L') && g('R'); msg = c.guard ? '좋아요! 그대로 버티세요' : '양 주먹을 얼굴 앞으로 올려 가드!';
      }
    }
  }
  G.calChecks = c; G.calMsg = msg;
  if (c.body && c.dist && c.center && c.guard) {
    G.calHold += dt;
    if (G.calHold >= 1.2) {
      T.Scal = T.S; G.ncal = { ...T.Nf };
      for (const s of ['L', 'R']) { const u = T.h[s].uv; guardUV[s] = { x: clamp(u.x, -0.9, 0.9), y: clamp(u.y, -0.2, 1.0) }; }
      VO.say('좋아, 준비!'); AU.beep(990, 0.1, 0.2); if (G.tutReq) startTut(); else startCount();
    }
  } else G.calHold = Math.max(0, G.calHold - dt * 2);
}

/* =========================================================
   7. 매 프레임 업데이트
   ========================================================= */
let simFn = null, simLast = 0, lastVT = -1;
function update(rdt) {
  G.rt += rdt;
  const stopped = G.rt < G.stopUntil;
  if (G.slowUntil && G.rt > G.slowUntil && !G.cine) { G.ts = damp(G.ts, 1, 8, rdt); if (G.ts > 0.98) { G.ts = 1; G.slowUntil = 0; } }
  const dt = (G.halt() ? 0 : stopped ? 0 : rdt * G.ts);
  const gdt = G.frozen() ? 0 : dt; // 라운드 시간·타깃은 컷인·다운 중엔 멈춤
  if (G.phase !== 'title' && G.phase !== 'result') G.t += gdt;
  // 추적 소실 → 자동 멈춤
  if (G.mode === 'camera' && (G.phase === 'round' || G.phase === 'count')) {
    if (!T.has) { G.lostT += rdt; G.foundT = 0; if (G.lostT > 0.8 && !G.lost) { G.lost = true; AU.beep(330, 0.2, 0.15); } }
    else { G.lostT = 0; if (G.lost) { G.foundT += rdt; if (G.foundT > 1.0) { G.lost = false; G.foundT = 0; } } }
  } else G.lost = false;
  if (G.phase === 'calib' && !G.paused) calibCheck(rdt);
  if (G.phase === 'tut' && !G.paused) updTut(rdt);
  if (G.phase === 'count' && !G.halt()) {
    const k = G.rt - G.cntT, step = Math.floor(k);
    if (step !== G._lastStep) { G._lastStep = step; if (step < 3) AU.beep(step === 2 ? 880 : 660, 0.1, 0.2); }
    if (k >= 3.4) startRound();
  }
  if (G.phase === 'round' && !G.halt()) {
    updCine(); updDown(); updPlayerDown(rdt);
    // 스태미나: 펀치를 멈추면 회복
    if (G.rt - G.stamT > 0.55) G.stam = Math.min(100, G.stam + rdt * (G.stam < 30 ? 22 : 15));
    // 배경음악 긴장도: 마지막 10초·위기·필살기 준비
    BGM.level(G.left <= 10 || G.plHP < 35 || G.finReady || G.oppHP < OPP_MAX * 0.25 ? 2 : 1);
    if (G.plHP < 35 && !G.plDown && G.rt - G.hbT > 0.8) { G.hbT = G.rt; AU.heartbeat(); }
    if (!G.frozen()) {
      if (G.practice) G.elapsed += gdt; else G.left -= gdt;
      const t = activeT();
      if (t && t.state === 'active' && G.t - t.tA > t.ttl) missTarget(t);
      updAttack();
      if (!G.combo && !G.atk && G.t >= G.nextAt && G.left > 1) {
        if (G.t > 3 && Math.random() < DF().atkP * (G.mode === 'touch' ? 0.8 : 1)) spawnAttack(); else spawnCombo();
      }
      if (G.left <= 0 && !G.practice) endRound();
    }
  }
  if (G.phase === 'rest') {
    G.restLeft -= rdt; $('restN').textContent = Math.max(0, Math.ceil(G.restLeft));
    if (G.restLeft <= 3.05 && !G._rb) { G._rb = true; VO.say('곧 시작!'); }
    if (G.restLeft <= 0) { G._rb = false; G.round++; show(null); startCount(); }
  }
  if (G.phase === 'ending' && G.end) {
    const k = G.rt - G.end.t0, dur = G.match && G.match.method === 'DEC' ? 9.5 : 7.5;
    if (k > 1.2 && Math.random() < 0.3) { const a = rand(0, TAU); fx.confetti && fx.confetti(new THREE.Vector3(Math.sin(a) * 1.4, 3.2, Math.cos(a) * 1.4 + 0.6)); }
    if (k > dur) finish();
  }
  // 캐릭터·효과는 시간 배율(슬로모션)·히트스톱 적용
  const adt = G.halt() ? 0 : dt;
  if (opp) opp.update(adt);
  if (avatar && avatar.root.visible) avatar.update(adt);
  if (fx) fx.update(adt);
  updGloves(rdt);
  // 화면 효과 감쇠
  const dk = x => Math.exp(-rdt * x);
  G.shake *= dk(7); G.fovKick *= dk(9); G.kick.multiplyScalar(dk(8));
  G.flash *= dk(6); G.chroma *= dk(5); G.zoom *= dk(6); G.red *= dk(2.5);
  G.invert = G.invN > 0 ? 1 : 0; if (G.invN > 0) G.invN--;
  if (!G.cine) { G.speed *= dk(3); G.desat = G.down ? Math.max(G.desat * dk(1.5), 0) : G.desat * dk(3); }
  G.pops = G.pops.filter(p => G.rt - p.t < 1.15);
  G.tg = G.tg.filter(t => !(t.state === 'hit' || t.state === 'miss' || t.state === 'gone') || G.rt - t.endT < 0.45);
  G.shown += (G.score - G.shown) * (1 - Math.exp(-rdt * 10));
  G.oppLag = G.oppLag > G.oppHP ? Math.max(G.oppHP, G.oppLag - rdt * 30) : G.oppHP;
  G.plLag = G.plLag > G.plHP ? Math.max(G.plHP, G.plLag - rdt * 25) : G.plHP;
  // 관중 플래시
  for (const f of flashes) { f.t += rdt; if (f.t > 1.5 && Math.random() < (G.ko ? 0.12 : 0.006)) { f.t = 0; const a = rand(0, TAU), r = rand(7, 10); f.s.position.set(Math.sin(a) * r, rand(1, 3.5), Math.cos(a) * r - 1); } f.s.material.opacity = Math.max(0, 1 - f.t * 7); }
  dust.rotation.y += rdt * 0.02;
}

/* ---------- 내 글러브 (1인칭) ---------- */
const _gq = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), _gx = new THREE.Vector3(), _gy = new THREE.Vector3();
function updGloves(rdt) {
  const show1p = (G.phase === 'round' || G.phase === 'count' || G.phase === 'tut') && !G.cine && !(G.down && G.down.phase === 'fall' && G.down.fin) && !(G.plDown && G.plDown.phase !== 'up') && !G.down;
  for (const s of ['L', 'R']) {
    const gl = GL[s], g = myGlove[s];
    g.visible = show1p && !!opp;
    if (!g.visible) { gl.trail.length = 0; continue; }
    let uv = guardUV[s], ext = 0;
    if (G.mode === 'camera') {
      const h = T.h[s];
      if (h.vis) { uv = h.uv; const gu = guardUV[s]; ext = clamp((Math.hypot(uv.x - gu.x, uv.y - gu.y) - 0.18) / 0.55, 0, 1); }
    }
    const pk = G.rt - gl.punchT;
    if (pk < 0.32) { const f = pk < 0.09 ? easeOut(pk / 0.09) : 1 - easeInOut((pk - 0.09) / 0.23); ext = Math.max(ext, f); if (gl.tuv) uv = { x: lerp(uv.x, gl.tuv.x, f), y: lerp(uv.y, gl.tuv.y, f) }; }
    gl.uv.x = damp(gl.uv.x, uv.x, 30, rdt); gl.uv.y = damp(gl.uv.y, uv.y, 30, rdt);
    gl.e = damp(gl.e, ext, 22, rdt);
    const z = zoneW(gl.uv, new THREE.Vector3());
    const cp = camera.position;
    gl.pos.copy(cp).lerp(z, lerp(0.36, 0.86, gl.e));
    const off = 1 - easeOut(gl.e);
    _gx.setFromMatrixColumn(camera.matrixWorld, 0); _gy.setFromMatrixColumn(camera.matrixWorld, 1);
    gl.pos.addScaledVector(_gx, (s === 'L' ? -0.19 : 0.19) * off).addScaledVector(_gy, -0.23 * off);
    g.position.copy(gl.pos);
    _m4.lookAt(z.clone().add(_v.subVectors(z, cp).multiplyScalar(0.3)), gl.pos, UP); // +Z가 목표 쪽
    _gq.setFromRotationMatrix(_m4); g.quaternion.copy(_gq);
    g.rotateZ(s === 'L' ? 0.35 : -0.35); g.rotateX(-0.25 * (1 - gl.e));
    const sp = proj(gl.pos); gl.trail.push({ x: sp.x, y: sp.y, t: G.rt, e: gl.e });
    while (gl.trail.length && G.rt - gl.trail[0].t > 0.14) gl.trail.shift();
    g.userData.mat.emissive.setRGB(gl.e * 0.35, gl.e * 0.12, gl.e * 0.05);
  }
}

/* ---------- 카메라 감독 ---------- */
const _look = new THREE.Vector3();
function updCamera(rdt) {
  let fov = baseFov;
  if (G.phase === 'title' || G.phase === 'result' || !opp) {
    const a = G.rt * 0.12, r = 3.1;
    camera.position.set(Math.sin(a) * r, 1.55 + Math.sin(G.rt * 0.3) * 0.15, Math.cos(a) * r);
    _look.set(0, 1.2, 0); camera.lookAt(_look); camera.fov = 42;
    camera.updateProjectionMatrix(); return;
  }
  const c = G.cine, k = c ? G.rt - c.t0 : 0;
  if (c && k < CINE.cutEnd) { // 컷인: 얼굴 클로즈업
    camera.position.set(c.side * 0.75, 1.62, 0.95); _look.copy(opp.headWorld(new THREE.Vector3())); fov = 30 - k * 6;
  } else if (c && k < CINE.strike) {
    const f = (k - CINE.cutEnd) / (CINE.strike - CINE.cutEnd);
    camera.position.set(c.side * lerp(1.1, 0.9, f), lerp(1.45, 1.5, f), lerp(1.2, 1.0, f)); _look.copy(opp.headWorld(new THREE.Vector3())); fov = 36;
  } else if (c || (G.down && G.down.fin)) {
    const kk = c ? k - CINE.strike : G.rt - G.down.t0 + 2;
    const a = c ? c.side * (0.9 + kk * 0.25) : 0.9 + kk * 0.1, r = 2.3;
    camera.position.set(Math.sin(a) * r, 1.3 + kk * 0.08, Math.cos(a) * r); _look.set(0, 0.9, -0.3); fov = 40;
  } else if (G.phase === 'ending' && G.end) {
    // 엔딩: 승자를 중심으로 낮은 앵글에서 천천히 돈다
    const kk = G.rt - G.end.t0, win = G.match && G.match.win !== false;
    const wp = win ? avatar.home : opp.home, mid = _w.set(0, 0, 0.62);
    const a = (win ? 1.0 : -1.0) + kk * 0.11 * (win ? 1 : -1), r = lerp(2.0, 2.6, easeOut(Math.min(1, kk / 3)));
    camera.position.set(mid.x + Math.sin(a) * r, lerp(0.85, 1.4, easeOut(Math.min(1, kk / 4))), mid.z + Math.cos(a) * r);
    _look.set(lerp(mid.x, wp.x, 0.6), 1.2, lerp(mid.z, wp.z, 0.6)); fov = 50; G.letter = Math.min(1, kk / 0.4) * 0.8;
  } else if (G.plDown && G.plDown.phase !== 'up') {
    // 내가 다운: 바닥으로 쓰러져 천장 조명을 올려다본다
    const kk = G.rt - G.plDown.t0, f = easeOut(Math.min(1, kk / 0.7));
    camera.position.set(lerp(CAM0.x, 0.35, f), lerp(CAM0.y, 0.32, f), lerp(CAM0.z, 2.1, f));
    _look.set(lerp(LOOK0.x, -0.2, f), lerp(LOOK0.y, 2.6, f), lerp(LOOK0.z, -0.4, f));
    const wob = Math.sin(G.rt * 1.7) * 0.05 * f; _look.x += wob; fov = 50;
  } else {
    camera.position.copy(CAM0);
    // 피하기: 머리가 한쪽으로 확실히 빠졌을 때만 화면도 같이 비켜난다 (항상 따라가면 어지러움)
    let st = G.dodgeSt;
    if (G.phase === 'round' && !G.frozen()) {
      if (G.mode === 'camera' && G.ncal && T.has) {
        const dx = (T.Nf.x - G.ncal.x) / T.S, dy = (T.Nf.y - G.ncal.y) / T.S;
        if (st === 'L' && dx > -0.2) st = ''; if (st === 'R' && dx < 0.2) st = ''; if (st === 'D' && dy < 0.17) st = '';
        if (!st) st = dx < -0.36 ? 'L' : dx > 0.36 ? 'R' : dy > 0.32 ? 'D' : '';
      } else if (G.touchDodge) st = G.rt - G.touchDodge.t < 0.75 ? G.touchDodge.st : '';
      else st = '';
    } else st = '';
    if (st !== G.dodgeSt) { if (st) AU.whoosh(st !== 'D', 0.22, 0.25); G.dodgeSt = st; }
    const tx = st === 'L' ? -0.42 : st === 'R' ? 0.42 : 0, ty = st === 'D' ? -0.36 : 0, tr = st === 'L' ? 0.07 : st === 'R' ? -0.07 : 0;
    const sp = st ? 13 : 6;
    G.dc.x = damp(G.dc.x, tx, sp, rdt); G.dc.y = damp(G.dc.y, ty, sp, rdt); G.dc.r = damp(G.dc.r, tr, sp, rdt);
    camera.position.x += G.dc.x; camera.position.y += G.dc.y;
    if (G.down) { camera.position.y += 0.2; camera.position.z += 0.35; opp.B.Hips.getWorldPosition(_look); _look.y = Math.max(0.5, _look.y); } else _look.copy(LOOK0).add(_v.set(G.dc.x * 0.55, G.dc.y * 0.5, 0));
    camera.position.add(G.kick);
  }
  const sh = G.shake * G.shake * 0.08, tt = G.rt * 40;
  camera.position.x += Math.sin(tt * 1.3) * sh; camera.position.y += Math.sin(tt * 1.7 + 1) * sh;
  camera.lookAt(_look);
  camera.rotateZ(Math.sin(tt * 0.9) * sh * 0.6 + (G.dc ? G.dc.r : 0) + (G.plDown && G.plDown.phase !== 'up' ? 0.35 * easeOut(Math.min(1, (G.rt - G.plDown.t0) / 0.7)) : 0));
  camera.fov = fov + G.fovKick; camera.updateProjectionMatrix();
}

/* =========================================================
   8. HUD (2D 오버레이)
   ========================================================= */
function txt(s, x, y, size, color, font = FONT_N, stroke = 'rgba(0,0,0,.65)', align = 'center') {
  hx.font = `${Math.round(size)}px ${font}`; hx.textAlign = align; hx.textBaseline = 'middle';
  if (stroke) { hx.lineJoin = 'round'; hx.lineWidth = Math.max(3, size * 0.12); hx.strokeStyle = stroke; hx.strokeText(s, x, y); }
  hx.fillStyle = color; hx.fillText(s, x, y);
}
function rr(x, y, w, h, r) { hx.beginPath(); hx.moveTo(x + r, y); hx.arcTo(x + w, y, x + w, y + h, r); hx.arcTo(x + w, y + h, x, y + h, r); hx.arcTo(x, y + h, x, y, r); hx.arcTo(x, y, x + w, y, r); hx.closePath(); }
function bar(x, y, w, h, v, lag, col, back = 'rgba(0,0,0,.55)') {
  hx.fillStyle = back; rr(x - 3, y - 3, w + 6, h + 6, h / 2 + 3); hx.fill();
  hx.fillStyle = 'rgba(255,255,255,.85)'; rr(x, y, w * clamp(lag / 100, 0, 1), h, h / 2); hx.fill();
  hx.fillStyle = col; rr(x, y, Math.max(h, w * clamp(v / 100, 0, 1)), h, h / 2); if (v > 0) hx.fill();
}
function drawTargets() {
  const k = pxPerUV();
  const list = G.tg.slice().sort((a, b) => (a.state === 'active') - (b.state === 'active'));
  for (const t of list) {
    const p = M(t.uv), r = t.r * k * 0.95, col = t.hand === 'L' ? COL.L : t.hand === 'R' ? COL.R : COL.gold;
    hx.save(); hx.translate(p.x, p.y);
    if (t.state === 'queued') {
      hx.globalAlpha = 0.4; ring(r * 0.8, col, false); hx.globalAlpha = 0.9;
      hx.fillStyle = 'rgba(0,0,0,.7)'; hx.beginPath(); hx.arc(r * 0.6, -r * 0.6, r * 0.25, 0, TAU); hx.fill();
      txt(String(t.order + 1), r * 0.6, -r * 0.58, r * 0.3, COL.gold, FONT_N, null);
    } else if (t.state === 'active') {
      const q = clamp((G.t - t.tA) / t.ttl, 0, 1), born = clamp((G.t - t.tA) / 0.16, 0, 1), sc = 0.6 + 0.4 * easeOut(born);
      hx.globalAlpha = 0.25 + 0.5 * q; hx.strokeStyle = col; hx.lineWidth = 3; hx.beginPath(); hx.arc(0, 0, r * (1.08 + 1.1 * (1 - q)), 0, TAU); hx.stroke();
      hx.globalAlpha = 1; hx.scale(sc, sc); ring(r, col, true, t);
      hx.lineCap = 'round'; hx.lineWidth = Math.max(4, r * 0.1); hx.strokeStyle = q > 0.7 ? '#ff4d5a' : COL.gold;
      hx.beginPath(); hx.arc(0, 0, r * 1.12, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - q)); hx.stroke();
    } else {
      const f = clamp((G.rt - t.endT) / 0.4, 0, 1); hx.globalAlpha = 1 - f;
      if (t.state === 'hit') { hx.scale(1 + f * 0.8, 1 + f * 0.8); ring(r, '#ffffff', false); } else ring(r * (1 - f * 0.2), '#777777', false);
    }
    hx.restore();
  }
}
function ring(r, col, active, t) {
  const g = hx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.25);
  g.addColorStop(0, active ? col + 'cc' : col + '55'); g.addColorStop(0.6, col + '33'); g.addColorStop(1, col + '00');
  hx.fillStyle = g; hx.beginPath(); hx.arc(0, 0, r * 1.25, 0, TAU); hx.fill();
  hx.lineWidth = Math.max(3, r * 0.09); hx.strokeStyle = col; hx.beginPath(); hx.arc(0, 0, r, 0, TAU); hx.stroke();
  hx.setLineDash([r * 0.12, r * 0.1]); hx.lineWidth = 2; hx.strokeStyle = 'rgba(255,255,255,.7)'; hx.beginPath(); hx.arc(0, 0, r * 0.78, 0, TAU); hx.stroke(); hx.setLineDash([]);
  if (!t) return;
  if (t.kind === 'finish') {
    const pulse = 1 + Math.sin(G.rt * 12) * 0.06;
    txt('FINISH', 0, 0, r * 0.42 * pulse, '#fff', FONT_N, '#7a3a00'); txt('아무 손으로 강하게!', 0, r * 0.75, Math.max(13, r * 0.17), COL.gold, FONT_D, 'rgba(0,0,0,.7)');
    return;
  }
  hx.fillStyle = col; hx.beginPath(); hx.arc(0, 0, r * 0.42, 0, TAU); hx.fill();
  txt(String(t.num), 0, r * 0.03, r * 0.55, '#fff', FONT_N, null);
  txt((t.hand === 'L' ? '왼손 ' : '오른손 ') + KNAME[t.num] + (t.counter ? ' · 카운터!' : ''), 0, r * 0.98 + 14, Math.max(13, r * 0.2), '#fff', FONT_D, 'rgba(0,0,0,.75)');
  if (t.kind === 'upper') { hx.fillStyle = '#fff'; hx.beginPath(); hx.moveTo(0, -r * 1.42); hx.lineTo(-r * 0.18, -r * 1.18); hx.lineTo(r * 0.18, -r * 1.18); hx.closePath(); hx.fill(); }
  if (t.kind === 'hook') { const sx = t.hand === 'L' ? 1 : -1; hx.strokeStyle = '#fff'; hx.lineWidth = 4; hx.beginPath(); hx.arc(sx * -r * 0.2, 0, r * 1.32, sx > 0 ? Math.PI * 0.82 : -Math.PI * 0.18, sx > 0 ? Math.PI * 1.18 : Math.PI * 0.18); hx.stroke(); }
}
function drawTrails() {
  hx.save(); hx.globalCompositeOperation = 'lighter'; hx.lineCap = 'round';
  for (const s of ['L', 'R']) {
    const tr = GL[s].trail; if (tr.length < 3 || GL[s].e < 0.25) continue;
    for (let i = 1; i < tr.length; i++) {
      const a = tr[i - 1], b = tr[i], k = i / tr.length;
      hx.strokeStyle = s === 'L' ? `rgba(255,80,95,${0.45 * k * b.e})` : `rgba(80,140,255,${0.45 * k * b.e})`;
      hx.lineWidth = 40 * k * (0.5 + b.e); hx.beginPath(); hx.moveTo(a.x, a.y); hx.lineTo(b.x, b.y); hx.stroke();
    }
  }
  hx.restore();
}
// 격투 게임식 체력바: 바깥쪽에 붙어 있고, 맞으면 가운데 쪽부터 줄어든다
function hpBar(x, y, w, h, v, lag, col, right, flash) {
  const sk = h * 0.6, path = (x0, w0) => { hx.beginPath(); if (!right) { hx.moveTo(x0 + sk, y); hx.lineTo(x0 + w0, y); hx.lineTo(x0 + w0 - sk, y + h); hx.lineTo(x0, y + h); } else { hx.moveTo(x0, y); hx.lineTo(x0 + w0 - sk, y); hx.lineTo(x0 + w0, y + h); hx.lineTo(x0 + sk, y + h); } hx.closePath(); };
  hx.fillStyle = 'rgba(0,0,0,.6)'; path(x - 4, w + 8); hx.fill();
  hx.save(); path(x, w); hx.clip();
  hx.fillStyle = 'rgba(255,255,255,.08)'; hx.fillRect(x, y, w, h);
  const lw = w * clamp(lag, 0, 1), vw = w * clamp(v, 0, 1);
  hx.fillStyle = '#fff'; hx.fillRect(right ? x + w - lw : x, y, lw, h);
  const g = hx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, flash ? '#ff9aa2' : col[0]); g.addColorStop(1, col[1]);
  hx.fillStyle = g; hx.fillRect(right ? x + w - vw : x, y, vw, h);
  hx.fillStyle = 'rgba(255,255,255,.28)'; hx.fillRect(x, y, w, h * 0.3);
  for (let i = 1; i < 10; i++) { hx.fillStyle = 'rgba(0,0,0,.25)'; hx.fillRect(x + w * i / 10, y, 2, h); }
  hx.restore();
  hx.strokeStyle = 'rgba(255,255,255,.7)'; hx.lineWidth = 2; path(x, w); hx.stroke();
}
function drawHUD() {
  const u = Math.min(W, H), pad = Math.max(14, u * 0.022);
  const g = hx.createLinearGradient(0, 0, 0, u * 0.24); g.addColorStop(0, 'rgba(0,0,0,.7)'); g.addColorStop(1, 'rgba(0,0,0,0)'); hx.fillStyle = g; hx.fillRect(0, 0, W, u * 0.24);
  // 가운데: 라운드 · 시간
  const cw = u * 0.2, cx = W / 2, by = pad, bh = u * 0.04;
  const left = G.phase === 'round' ? Math.max(0, G.left) : G.rule.roundSec, sec = Math.ceil(left), warn = G.phase === 'round' && left <= 10;
  hx.fillStyle = 'rgba(8,6,14,.85)'; rr(cx - cw / 2, by - 4, cw, u * 0.13, 14); hx.fill(); hx.strokeStyle = warn ? '#ff4d5a' : 'rgba(255,200,61,.7)'; hx.lineWidth = 2; hx.stroke();
  const shownSec = G.practice ? Math.floor(G.elapsed || 0) : sec;
  txt(G.practice ? 'PRACTICE' : `ROUND ${G.round}/${G.rule.rounds}`, cx, by + u * 0.018, u * 0.026, COL.gold, FONT_N, null);
  txt(`${Math.floor(shownSec / 60)}:${String(shownSec % 60).padStart(2, '0')}`, cx, by + u * 0.075, u * 0.075 * (warn ? 1 + 0.06 * Math.abs(Math.sin(G.rt * Math.PI * 2)) : 1), warn ? '#ff4d5a' : '#fff', FONT_N, 'rgba(0,0,0,.6)');
  // 양쪽 체력
  const bw = Math.min((W - cw) / 2 - pad - 14, 560), lx = cx - cw / 2 - 12 - bw, rx = cx + cw / 2 + 12, yb = by + u * 0.035;
  const hitFl = G.rt - (G.plHitT || -9) < 0.25;
  hpBar(lx, yb, bw, bh, G.plHP / 100, G.plLag / 100, G.plHP < 30 ? ['#ff6b5a', '#c81e2e'] : ['#ff5a6a', '#d61f37'], false, hitFl);
  hpBar(rx, yb, bw, bh, G.oppHP / OPP_MAX, G.oppLag / OPP_MAX, G.oppHP < OPP_MAX * 0.25 ? ['#ffb03d', '#ff4d2e'] : ['#5b92ff', '#1f4fd6'], true, false);
  txt('YOU', lx + 4, by + 2, u * 0.03, '#ff8a93', FONT_N, null, 'left'); txt('RED CORNER', lx + u * 0.075, by + 3, u * 0.018, 'rgba(255,255,255,.55)', FONT_N, null, 'left');
  const sg = G.stage || stageOf();
  txt(sg.name, rx + bw - 4, by + 2, u * 0.03, sg.hud, FONT_D, null, 'right'); txt(sg.n > 0 ? `STAGE ${sg.n} · ${sg.tag}` : sg.tag, rx + bw - u * 0.2, by + 4, u * 0.018, 'rgba(255,255,255,.6)', FONT_D, null, 'right');
  // 스태미나(내 숨)
  const sy = yb + bh + 8, sw = bw * 0.62, low = G.stam < 25;
  hx.fillStyle = 'rgba(0,0,0,.5)'; rr(lx + bw - sw - 2, sy - 2, sw + 4, u * 0.012 + 4, 6); hx.fill();
  hx.fillStyle = low ? `rgba(127,216,255,${0.5 + 0.5 * Math.abs(Math.sin(G.rt * 8))})` : '#7fd8ff'; rr(lx + bw - sw * G.stam / 100, sy, sw * G.stam / 100, u * 0.012, 4); hx.fill();
  txt('STAMINA', lx + bw - sw - 8, sy + u * 0.006, u * 0.016, 'rgba(127,216,255,.85)', FONT_N, null, 'right');
  // 다운 표시 (이번 라운드)
  const dstar = (x, y, n, c) => { for (let i = 0; i < n; i++) { hx.fillStyle = c; hx.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 4 : 9, a = -Math.PI / 2 + k * Math.PI / 5; hx.lineTo(x + i * 22 + Math.cos(a) * r, y + Math.sin(a) * r); } hx.closePath(); hx.fill(); } };
  if (G.cur) { dstar(rx + 12, sy + 8, G.cur.downs, COL.gold); dstar(lx + 12, sy + 8, G.cur.selfDown, '#ff4d5a'); }
  // 지난 라운드 채점 결과 점
  G.stats.forEach((st, i) => { if (!st.cards) return; const me = st.cards.reduce((a, c) => a + c[0], 0), op = st.cards.reduce((a, c) => a + c[1], 0); hx.fillStyle = me > op ? '#ff4d5a' : me < op ? '#4a82ff' : '#bbb'; hx.beginPath(); hx.arc(cx - 16 + i * 16 - (G.stats.length - 1) * 8 + 16, by + u * 0.135, 5, 0, TAU); hx.fill(); });
  // 점수·연속
  txt(String(Math.round(G.shown)).replace(/\B(?=(\d{3})+(?!\d))/g, ','), W - pad, yb + bh + u * 0.05, u * 0.048, '#fff', FONT_N, 'rgba(0,0,0,.6)', 'right');
  if (G.streak > 1) txt(`${G.streak} HIT${mult() > 1 ? '  x' + mult() : ''}`, W - pad, yb + bh + u * 0.095, u * 0.032, COL.gold, FONT_N, 'rgba(0,0,0,.6)', 'right');
  // 콤보 배너
  if (G.banner && G.combo) {
    const b = G.banner, n = b.nums.length, sz = u * 0.058, gap = sz * 1.3, w0 = (n - 1) * gap;
    for (let i = 0; i < n; i++) {
      const x = W / 2 - w0 / 2 + i * gap, y = by + u * 0.2, cur = i === G.combo.idx, done = i < G.combo.idx, fin = b.nums[i] === 9;
      hx.save(); hx.globalAlpha = done ? 0.35 : 1;
      hx.fillStyle = fin ? COL.gold : COL[b.hands[i]]; hx.beginPath(); hx.arc(x, y, sz * (cur ? 0.6 : 0.48), 0, TAU); hx.fill();
      if (cur) { hx.strokeStyle = '#fff'; hx.lineWidth = 3; hx.stroke(); }
      txt(fin ? 'F' : String(b.nums[i]), x, y + sz * 0.03, sz * (cur ? 0.75 : 0.6), fin ? '#3a1d00' : '#fff', FONT_N, null);
      hx.restore();
    }
  }
  // 필살 게이지
  const gw = Math.min(W * 0.36, 460), gx = W / 2 - gw / 2, gy = H - pad - u * 0.035;
  const full = G.finReady, pulse = full ? 0.6 + 0.4 * Math.abs(Math.sin(G.rt * 6)) : 1;
  hx.fillStyle = 'rgba(0,0,0,.55)'; rr(gx - 4, gy - 4, gw + 8, u * 0.028 + 8, 10); hx.fill();
  for (let i = 0; i < 10; i++) {
    const f = clamp((G.gauge - i * 10) / 10, 0, 1), sx = gx + i * gw / 10 + 2, sw = gw / 10 - 4;
    hx.fillStyle = 'rgba(255,255,255,.1)'; hx.fillRect(sx, gy, sw, u * 0.028);
    if (f > 0) { hx.fillStyle = full ? `rgba(255,200,61,${pulse})` : i < 7 ? '#ff8a3d' : '#ffc83d'; hx.fillRect(sx, gy, sw * f, u * 0.028); }
  }
  txt(full ? '필살기 READY · 원투 → 피니시!' : '필살 게이지', W / 2, gy - u * 0.025, u * (full ? 0.032 : 0.024), full ? COL.gold : 'rgba(255,255,255,.7)', FONT_D, 'rgba(0,0,0,.7)');
  if (G.distWarn && G.mode === 'camera') { const y = H - pad - u * 0.12; hx.fillStyle = 'rgba(255,200,61,.92)'; hx.font = `${Math.round(u * 0.034)}px ${FONT_D}`; const w = hx.measureText(G.distWarn).width + 40; rr(W / 2 - w / 2, y - u * 0.033, w, u * 0.066, 14); hx.fill(); txt(G.distWarn, W / 2, y, u * 0.034, '#1b1205', FONT_D, null); }
  if (G.mode === 'touch') txt('터치 모드 · 빛나는 빈틈을 톡!', W / 2, H - pad - u * 0.1, u * 0.026, 'rgba(246,243,238,.65)', FONT_D, null);
}
function drawAttackWarn() {
  const a = G.atk; if (!a || a.done || G.plDown || G.down) return;
  const u = Math.min(W, H), k = clamp((G.t - a.t0) / (a.imp - a.t0), 0, 1);
  hx.save(); hx.globalAlpha = 0.3 + 0.25 * Math.sin(G.rt * 22);
  hx.fillStyle = '#ff2d3d';
  if (a.dodge === 'left') hx.fillRect(W - 22, 0, 22, H); else if (a.dodge === 'right') hx.fillRect(0, 0, 22, H); else hx.fillRect(0, 0, W, 16);
  hx.restore();
  txt(a.dodge === 'duck' ? '숙여!' : '피해!', W / 2, H * 0.27, u * 0.12 * (1 + k * 0.15), '#ff4d5a', FONT_D, '#000');
  const ax = a.dodge === 'left' ? W * 0.2 : a.dodge === 'right' ? W * 0.8 : W / 2, ay = a.dodge === 'duck' ? H * 0.72 : H * 0.5;
  const bob = Math.sin(G.rt * 14) * u * 0.015;
  hx.save(); hx.translate(ax + (a.dodge === 'left' ? -bob : a.dodge === 'right' ? bob : 0), ay + (a.dodge === 'duck' ? bob : 0));
  hx.rotate(a.dodge === 'left' ? Math.PI : a.dodge === 'right' ? 0 : Math.PI / 2);
  const s = u * 0.09; hx.fillStyle = COL.mint; hx.strokeStyle = '#0a2a19'; hx.lineWidth = 5;
  hx.beginPath(); hx.moveTo(s, 0); hx.lineTo(0, -s * 0.75); hx.lineTo(0, -s * 0.32); hx.lineTo(-s * 0.9, -s * 0.32); hx.lineTo(-s * 0.9, s * 0.32); hx.lineTo(0, s * 0.32); hx.lineTo(0, s * 0.75); hx.closePath(); hx.fill(); hx.stroke();
  hx.restore();
  // 남은 시간 링
  hx.save(); hx.strokeStyle = '#ff4d5a'; hx.lineWidth = 6; hx.beginPath(); hx.arc(W / 2, H * 0.27, u * 0.1, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k)); hx.stroke(); hx.restore();
}
function drawPops() {
  const u = Math.min(W, H);
  for (const p of G.pops) {
    const k = (G.rt - p.t) / 1.15, e = easeOut(Math.min(1, k * 4));
    hx.save(); hx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
    const y = p.y - k * u * (p.dmg ? 0.1 : 0.06), sz = u * 0.065 * p.s * (0.6 + 0.4 * e);
    txt(p.text, p.x, y, sz, p.c, /[가-힣]/.test(p.text) ? FONT_D : FONT_N);
    if (p.sub) txt(p.sub, p.x, y + sz * 0.78, sz * 0.42, '#fff', /[가-힣]/.test(p.sub) ? FONT_D : FONT_N);
    hx.restore();
  }
}
function drawCrack() {
  const c = G.crack; if (!c) return; const k = (G.rt - c.t) / 1.3; if (k > 1) { G.crack = null; return; }
  hx.save(); hx.globalAlpha = 1 - k * k; hx.lineCap = 'round';
  for (const [w, col] of [[6, 'rgba(0,0,0,.5)'], [2.2, 'rgba(230,240,255,.95)']]) {
    hx.strokeStyle = col; hx.lineWidth = w;
    for (const l of c.lines) { hx.beginPath(); hx.moveTo(l[0][0], l[0][1]); for (const p of l) hx.lineTo(p[0], p[1]); hx.stroke(); }
  }
  const g = hx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 120); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); hx.fillStyle = g; hx.fillRect(c.x - 120, c.y - 120, 240, 240);
  hx.restore();
}
function drawGloveIcon(x, y, s, ang, c, d) {
  hx.save(); hx.translate(x, y); hx.rotate(ang);
  hx.fillStyle = '#eee'; rr(-s * 0.95, -s * 0.3, s * 0.42, s * 0.6, s * 0.12); hx.fill();
  const g = hx.createRadialGradient(s * 0.1, -s * 0.2, s * 0.05, 0, 0, s * 0.7); g.addColorStop(0, '#fff'); g.addColorStop(0.08, c); g.addColorStop(1, d);
  hx.fillStyle = g; hx.beginPath(); hx.ellipse(0, 0, s * 0.62, s * 0.5, 0, 0, TAU); hx.fill();
  hx.beginPath(); hx.ellipse(-s * 0.1, s * 0.42, s * 0.3, s * 0.17, -0.3, 0, TAU); hx.fill();
  hx.restore();
}
function drawCutIn() {
  if (!G.cut) return; const k = G.cut.k, u = Math.min(W, H);
  const slide = k < 0.2 ? easeOut(k / 0.2) : k > 0.85 ? 1 + easeIn((k - 0.85) / 0.15) : 1;
  const off = (1 - slide) * W * 1.2;
  hx.save(); hx.translate(off, 0);
  const cy = H * 0.5, bh = u * 0.3, sk = u * 0.12;
  hx.beginPath(); hx.moveTo(-W, cy - bh / 2 + sk); hx.lineTo(W * 2, cy - bh / 2 - sk); hx.lineTo(W * 2, cy + bh / 2 - sk); hx.lineTo(-W, cy + bh / 2 + sk); hx.closePath();
  const g = hx.createLinearGradient(0, cy - bh, 0, cy + bh); g.addColorStop(0, '#ffd34d'); g.addColorStop(0.5, '#ff7a1a'); g.addColorStop(1, '#c4161f'); hx.fillStyle = g; hx.fill();
  hx.save(); hx.clip(); hx.globalAlpha = 0.25; hx.fillStyle = '#fff';
  for (let i = -10; i < 30; i++) { const x = ((i * 80 - G.rt * 900) % (W * 2 + 800)) - 400; hx.beginPath(); hx.moveTo(x, cy - bh); hx.lineTo(x + 30, cy - bh); hx.lineTo(x - 70, cy + bh); hx.lineTo(x - 100, cy + bh); hx.closePath(); hx.fill(); }
  hx.restore();
  hx.strokeStyle = '#fff'; hx.lineWidth = 6; hx.beginPath(); hx.moveTo(-W, cy - bh / 2 + sk); hx.lineTo(W * 2, cy - bh / 2 - sk); hx.moveTo(-W, cy + bh / 2 + sk); hx.lineTo(W * 2, cy + bh / 2 - sk); hx.stroke();
  drawGloveIcon(W * 0.2, cy, bh * 0.55, -0.25 + Math.sin(G.rt * 30) * 0.03, '#ff2e44', '#7a0f1a');
  txt('원투 피니시!!', W * 0.58, cy - bh * 0.08, bh * 0.38, '#fff', FONT_D, '#5a0a10');
  txt('ONE-TWO FINISH', W * 0.58, cy + bh * 0.26, bh * 0.17, '#3a1000', FONT_N, null);
  hx.restore();
}
function drawKO() {
  const k = G.ko; if (!k) return; const e = G.rt - k.t; if (e < 0) return; const u = Math.min(W, H);
  // 처음엔 크게 → 1.4초 뒤 위로 작게 물러나 카운트가 잘 보이게
  const sh = clamp((e - 1.4) / 0.35, 0, 1), sc = (e < 0.18 ? 3 - 2 * easeOut(e / 0.18) : 1 + Math.sin(e * 3) * 0.02) * (1 - 0.55 * easeInOut(sh));
  hx.save(); hx.translate(W / 2 + (e < 0.3 ? rand(-8, 8) : 0), lerp(H * 0.42, H * 0.24, easeInOut(sh))); hx.scale(sc, sc); hx.rotate(-0.06);
  txt(k.text, 6, 6, u * 0.24, '#c4161f', FONT_N, null); txt(k.text, 0, 0, u * 0.24, COL.gold, FONT_N, '#2a0a00');
  hx.restore();
  if (G.down && (G.down.phase === 'count' || G.down.phase === 'over') && G.down.n) { const p = 1 + 0.2 * Math.max(0, 1 - ((G.rt - G.down.tc) % COUNT_DT) * 5); txt(String(G.down.n), W / 2, H * 0.55, u * 0.2 * p, '#fff', FONT_N); if (G.down.phase === 'count') txt(G.down.rise < 99 && G.down.n >= G.down.rise - 2 ? '일어나려고 한다…!' : '주심 카운트', W / 2, H * 0.68, u * 0.034, COL.gold, FONT_D, 'rgba(0,0,0,.75)'); }
}
function drawPip() {
  if (!S.pip || G.mode !== 'camera' || G.src !== 'camera' || video.readyState < 2) return;
  const u = Math.min(W, H), pw = Math.min(W * 0.2, 260), ph = pw * (VIEW.vh / VIEW.vw), x = W - pw - 14, y = H - ph - 14;
  hx.save(); hx.globalAlpha = 0.92; rr(x - 3, y - 3, pw + 6, ph + 6, 12); hx.fillStyle = 'rgba(0,0,0,.6)'; hx.fill();
  hx.save(); rr(x, y, pw, ph, 10); hx.clip(); hx.translate(x + pw, y); hx.scale(-1, 1); hx.drawImage(video, 0, 0, pw, ph); hx.restore();
  if (T.lm) {
    hx.strokeStyle = COL.mint; hx.lineWidth = 2;
    for (const [a, b] of BONES) { const A = T.lm[a], B = T.lm[b]; if (!A || !B || vis(A) < 0.4 || vis(B) < 0.4) continue; hx.beginPath(); hx.moveTo(x + (1 - A.x) * pw, y + A.y * ph); hx.lineTo(x + (1 - B.x) * pw, y + B.y * ph); hx.stroke(); }
    for (const [i, c] of [[15, COL.L], [16, COL.R]]) { const A = T.lm[i]; if (A && vis(A) > 0.3) { hx.fillStyle = c; hx.beginPath(); hx.arc(x + (1 - A.x) * pw, y + A.y * ph, 6, 0, TAU); hx.fill(); } }
  }
  txt('AI 인식', x + 10, y + 14, 13, '#fff', FONT_D, 'rgba(0,0,0,.6)', 'left');
  hx.restore();
}
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [0, 11], [0, 12]];
function drawCalib() {
  const u = Math.min(W, H), c = G.calChecks || {};
  if (G.src === 'camera' && video.readyState >= 2) { hx.save(); hx.translate(W, 0); hx.scale(-1, 1); hx.drawImage(video, W - VIEW.ox - VIEW.vw * VIEW.sc, VIEW.oy, VIEW.vw * VIEW.sc, VIEW.vh * VIEW.sc); hx.restore(); }
  else { hx.fillStyle = '#0b0812'; hx.fillRect(0, 0, W, H); }
  hx.fillStyle = 'rgba(5,4,10,.4)'; hx.fillRect(0, 0, W, H);
  if (T.has) {
    const s = T.S, n = T.N, ok = c.dist && c.center;
    hx.save(); hx.setLineDash([14, 10]); hx.lineWidth = 4; hx.strokeStyle = ok ? COL.mint : COL.gold;
    rr(n.x - REACH.half * s, n.y - REACH.up * s, REACH.half * 2 * s, (REACH.up + REACH.down) * s, 24); hx.stroke(); hx.restore();
    if (T.lm) { hx.strokeStyle = ok ? 'rgba(125,255,178,.85)' : 'rgba(255,200,61,.85)'; hx.lineWidth = Math.max(4, s * 0.06); hx.lineCap = 'round'; for (const [a, b] of BONES) { const A = T.lm[a], B = T.lm[b]; if (!A || !B || vis(A) < 0.4 || vis(B) < 0.4) continue; const p = lmS(A), q = lmS(B); hx.beginPath(); hx.moveTo(p.x, p.y); hx.lineTo(q.x, q.y); hx.stroke(); } }
    for (const side of ['L', 'R']) { const h = T.h[side]; if (h.vis && h.p) drawGloveIcon(h.p.x, h.p.y, clamp(s * 0.5, 28, 140), h.ang, COL[side], COL[side + 'd']); }
    if (c.guard) { const k = clamp(G.calHold / 1.2, 0, 1); hx.save(); hx.lineWidth = 10; hx.lineCap = 'round'; hx.strokeStyle = 'rgba(255,255,255,.2)'; hx.beginPath(); hx.arc(n.x, n.y, s * 0.55, 0, TAU); hx.stroke(); hx.strokeStyle = COL.mint; hx.beginPath(); hx.arc(n.x, n.y, s * 0.55, -Math.PI / 2, -Math.PI / 2 + TAU * k); hx.stroke(); hx.restore(); }
  }
  const items = [['몸 인식', c.body], ['거리', c.dist], ['가운데', c.center], ['가드', c.guard]];
  const cw = u * 0.17, total = cw * items.length + 30;
  items.forEach(([l, okk], i) => { const x = W / 2 - total / 2 + i * (cw + 10), y = u * 0.05; hx.fillStyle = okk ? 'rgba(125,255,178,.95)' : 'rgba(0,0,0,.6)'; rr(x, y, cw, u * 0.06, 14); hx.fill(); txt((okk ? '✓ ' : '') + l, x + cw / 2, y + u * 0.03, u * 0.03, okk ? '#06210f' : 'rgba(255,255,255,.85)', FONT_D, null); });
  const y = H - u * 0.1; hx.fillStyle = 'rgba(0,0,0,.72)'; hx.font = `${Math.round(u * 0.05)}px ${FONT_D}`;
  const w = Math.min(W - 24, hx.measureText(G.calMsg).width + 60); rr(W / 2 - w / 2, y - u * 0.05, w, u * 0.1, 20); hx.fill();
  txt(G.calMsg, W / 2, y, u * 0.05, c.guard ? COL.mint : '#fff', FONT_D, null);
}
function drawCount() {
  const k = G.rt - G.cntT, step = Math.floor(k), f = k - step, u = Math.min(W, H);
  const label = step < 3 ? String(3 - step) : 'FIGHT!', sc = 1.6 - 0.6 * easeOut(Math.min(1, f * 3));
  hx.save(); hx.globalAlpha = step < 3 ? 1 - Math.max(0, f - 0.7) / 0.3 : 1;
  txt(label, W / 2, H / 2, u * (step < 3 ? 0.3 : 0.2) * sc, step < 3 ? '#fff' : COL.gold, FONT_N, 'rgba(0,0,0,.7)');
  if (step < 3) txt(`ROUND ${G.round}`, W / 2, H / 2 - u * 0.22, u * 0.06, COL.gold, FONT_N);
  hx.restore();
}
function drawAnn() {
  const a = G.ann; if (!a) return; const e = G.rt - a.t, u = Math.min(W, H); if (e > 1.8) { G.ann = null; return; }
  const sl = e < 0.2 ? easeOut(e / 0.2) : e > 1.5 ? 1 - easeIn((e - 1.5) / 0.3) : 1;
  hx.save(); hx.globalAlpha = sl;
  const bh = u * 0.2, cy = H * 0.68; hx.fillStyle = 'rgba(0,0,0,.55)'; hx.fillRect(0, cy - bh / 2, W, bh);
  hx.fillStyle = COL.gold; hx.fillRect(0, cy - bh / 2, W * sl, 4); hx.fillRect(W * (1 - sl), cy + bh / 2 - 4, W, 4);
  txt(a.text, W / 2 + (1 - sl) * -W * 0.3, cy - bh * 0.12, u * 0.11, '#fff', FONT_N, 'rgba(0,0,0,.6)');
  if (a.sub) txt(a.sub, W / 2 + (1 - sl) * W * 0.3, cy + bh * 0.28, u * 0.06, COL.gold, FONT_N, 'rgba(0,0,0,.6)');
  hx.restore();
}
function drawPlayerDown() {
  const d = G.plDown; if (!d) return; const u = Math.min(W, H), k = G.rt - d.t0;
  hx.save(); const vg = hx.createRadialGradient(W / 2, H / 2, u * 0.2, W / 2, H / 2, Math.max(W, H) * 0.7); vg.addColorStop(0, 'rgba(40,0,0,0)'); vg.addColorStop(1, `rgba(60,0,0,${Math.min(0.85, k)})`); hx.fillStyle = vg; hx.fillRect(0, 0, W, H); hx.restore();
  if (d.phase === 'count' || d.phase === 'over') {
    if (d.n) txt(String(d.n), W / 2, H * 0.36, u * 0.2 * (1 + 0.15 * Math.max(0, 1 - ((G.rt - d.tc) % COUNT_DT) * 4)), '#fff', FONT_N);
    if (d.phase === 'count') {
      if (!d.can) { txt(G.rule.riseOn ? '이번 라운드엔 이미 한 번 일어났어요…' : '다운 = KO 규칙', W / 2, H * 0.6, u * 0.044, '#ffb3b8', FONT_D, 'rgba(0,0,0,.8)'); return; }
      txt(d.n < 1 ? '정신 차려요…' : G.mode === 'touch' ? '화면을 연타해서 일어나요!' : '양 주먹을 얼굴 앞으로! 가드를 올리고 버텨요', W / 2, H * 0.6, u * 0.048, COL.gold, FONT_D, 'rgba(0,0,0,.8)');
      const pw = Math.min(W * 0.5, 520), px = W / 2 - pw / 2, py = H * 0.67, f = clamp(d.hold / 1.0, 0, 1);
      hx.fillStyle = 'rgba(0,0,0,.6)'; rr(px - 4, py - 4, pw + 8, u * 0.03 + 8, 10); hx.fill();
      hx.fillStyle = COL.mint; rr(px, py, Math.max(6, pw * f), u * 0.03, 8); hx.fill();
      txt('일어나기', px + pw / 2, py + u * 0.015, u * 0.024, '#06210f', FONT_D, null);
    }
  }
}
function drawEnding() {
  const m = G.match, e = G.end; if (!m || !e) return; const u = Math.min(W, H), k = G.rt - e.t0;
  const dec = m.method === 'DEC', revealT = dec ? 3.4 : 0.6;
  const head = dec ? 'DECISION' : m.method === 'KO' ? 'K.O.' : 'T.K.O.';
  const a1 = clamp(k / 0.3, 0, 1);
  hx.save(); hx.globalAlpha = a1;
  txt(head, W / 2, H * 0.17, u * (dec ? 0.09 : 0.14), COL.gold, FONT_N, '#2a0a00');
  if (dec && k > 1.0) {
    const tot = m.dec.tot, names = ['심판 A', '심판 B', '심판 C'];
    tot.forEach((t, i) => {
      const kk = clamp((k - 1.0 - i * 0.55) / 0.3, 0, 1); if (kk <= 0) return;
      const y = H * 0.3 + i * u * 0.075, x = W / 2 + (1 - easeOut(kk)) * W * 0.4;
      hx.globalAlpha = kk; hx.fillStyle = 'rgba(0,0,0,.6)'; rr(x - u * 0.28, y - u * 0.03, u * 0.56, u * 0.06, 12); hx.fill();
      txt(names[i], x - u * 0.2, y, u * 0.03, 'rgba(255,255,255,.8)', FONT_D, null);
      txt(`${t[0]} - ${t[1]}`, x + u * 0.08, y, u * 0.045, t[0] > t[1] ? '#ff8a93' : t[0] < t[1] ? '#8fb0ff' : '#fff', FONT_N, null);
    });
    hx.globalAlpha = 1;
  }
  if (k > revealT) {
    const kk = clamp((k - revealT) / 0.25, 0, 1), sc = 2 - easeOut(kk);
    const winTxt = m.win === null ? '무승부' : m.win ? 'YOU WIN!' : 'YOU LOSE';
    const sub = m.win === null ? '두 선수 모두 잘 싸웠어요' : dec ? m.dec.kind + (m.win ? ' · 승자 레드 코너' : ' · 승자 블루 코너') : (m.method === 'KO' ? 'KO' : 'TKO') + (m.win ? ' 승' : ' 패') + ` · ${m.round}R ${m.time}`;
    hx.save(); hx.globalAlpha = kk; hx.translate(W / 2, H * 0.74); hx.scale(sc, sc);
    txt(winTxt, 5, 5, u * 0.13, m.win === false ? '#1b2a5a' : '#7a0f1a', FONT_N, null); txt(winTxt, 0, 0, u * 0.13, m.win === false ? '#8fb0ff' : COL.gold, FONT_N, '#000');
    hx.restore();
    hx.globalAlpha = kk; txt(sub, W / 2, H * 0.86, u * 0.04, '#fff', FONT_D, 'rgba(0,0,0,.8)');
  }
  if (k > 2.5) { hx.globalAlpha = 0.5 + 0.3 * Math.sin(G.rt * 4); txt('화면을 누르면 결과로', W / 2, H - u * 0.05, u * 0.026, '#fff', FONT_D, null); }
  hx.restore();
}
function drawDodgeTouch() {
  const a = G.atk; if (!a || a.done || G.mode !== 'touch') return; const u = Math.min(W, H);
  hx.save(); hx.globalAlpha = 0.85;
  const bx = a.dodge === 'left' ? W * 0.13 : a.dodge === 'right' ? W * 0.87 : W / 2, byy = a.dodge === 'duck' ? H * 0.8 : H * 0.55;
  hx.strokeStyle = COL.mint; hx.lineWidth = 5; hx.setLineDash([10, 8]); hx.beginPath(); hx.arc(bx, byy, u * 0.12, 0, TAU); hx.stroke(); hx.setLineDash([]);
  txt('톡!', bx, byy + u * 0.16, u * 0.04, COL.mint, FONT_D, 'rgba(0,0,0,.7)');
  hx.restore();
}
function drawHud() {
  hx.setTransform(HDPR, 0, 0, HDPR, 0, 0); hx.clearRect(0, 0, W, H);
  if (G.phase === 'title' || G.phase === 'result' || G.phase === 'rest' || G.phase === 'loading' || G.phase === 'tutdone') return;
  if (G.phase === 'ending') { drawPops(); drawEnding(); return; }
  if (G.phase === 'tut') { drawPip(); drawTut(); return; }
  const sx = (Math.random() - 0.5) * G.shake * 14, sy = (Math.random() - 0.5) * G.shake * 14;
  if (G.phase === 'calib') { drawCalib(); return; }
  hx.save(); hx.translate(sx, sy);
  if (!G.cine) { drawTrails(); drawTargets(); }
  drawPops(); hx.restore();
  drawAttackWarn(); drawDodgeTouch(); drawCrack();
  if (!G.cine && !G.down) drawHUD(); else if (G.down && !G.cine) drawHUD();
  drawCutIn(); drawKO(); drawPlayerDown(); drawAnn();
  if (G.phase === 'count') drawCount();
  if (!G.cine) drawPip();
  if (G.lost && (G.phase === 'round' || G.phase === 'count')) { const u = Math.min(W, H); hx.fillStyle = 'rgba(5,4,10,.72)'; hx.fillRect(0, 0, W, H); txt('잠깐 멈춤', W / 2, H * 0.42, u * 0.1, COL.gold, FONT_D); txt(T.has ? '다시 찾았어요 · 곧 이어서 시작' : '몸이 화면에 안 보여요 · 원래 위치로 돌아오세요', W / 2, H * 0.55, u * 0.04, '#fff', FONT_D); }
  if (S.skeleton) txt(`${tier} · ${fpsMon.fps ? fpsMon.fps.toFixed(0) : '-'}fps · AI ${PE.ms.toFixed(0)}ms ${PE.delegate} · L ${T.h.L.speed.toFixed(1)} R ${T.h.R.speed.toFixed(1)}`, 12, H - 12, 13, COL.mint, 'monospace', null, 'left');
}

/* =========================================================
   9. 루프
   ========================================================= */
let lastTs = 0, baseFov = 38;
function frame(ts) {
  requestAnimationFrame(frame);
  const now = ts / 1000, rdt = lastTs ? Math.min(0.05, now - lastTs) : 0.016; lastTs = now;
  // 성능 감시 → 자동 품질 조절
  fpsMon.acc += rdt; fpsMon.n++;
  if (fpsMon.acc > 1.5) {
    fpsMon.fps = fpsMon.n / fpsMon.acc; fpsMon.acc = 0; fpsMon.n = 0;
    if (!fpsMon.locked && G.phase !== 'title') { if (fpsMon.fps < 40) { fpsMon.lowFor++; if (fpsMon.lowFor >= 2) { fpsMon.lowFor = 0; if (tier === 'high') setTier('mid'); else if (tier === 'mid' && fpsMon.fps < 30) setTier('low'); } } else fpsMon.lowFor = 0; }
  }
  if (G.mode === 'camera' && G.phase !== 'title' && G.phase !== 'result') {
    if (G.src === 'camera' && PE.lm && video.readyState >= 2 && video.currentTime !== lastVT) { lastVT = video.currentTime; T.update(PE.detect(video, ts), G.rt); onTrack(); G.trkN = (G.trkN || 0) + 1; }
    else if (G.src === 'sim' && simFn && now - simLast >= 1 / 30) { simLast = now; T.update(simFn(now), G.rt); onTrack(); G.trkN = (G.trkN || 0) + 1; }
    if (G.rt - (G.trkT || 0) >= 1) { G.trkFps = (G.trkN || 0) / Math.max(0.5, G.rt - (G.trkT || 0)); G.trkN = 0; G.trkT = G.rt; }
  }
  update(rdt);
  updCamera(rdt);
  const u = post.u;
  u.uInvert.value = G.invert; u.uChroma.value = G.chroma; u.uZoom.value = tier === 'low' ? 0 : G.zoom; u.uSpeed.value = G.speed; u.uDesat.value = G.desat;
  u.uRed.value = G.red; u.uFlash.value = clamp(G.flash, 0, 1); u.uFlashCol.value.setRGB(...G.flashCol); u.uLetter.value = G.letter; u.uWarm.value = G.warm;
  u.uSpeedCol.value.setRGB(G.cine ? 1 : 1, G.cine ? 0.92 : 1, G.cine ? 0.7 : 1);
  if (opp) { const hp = proj(opp.headWorld(_w)); u.uCenter.value.set(clamp(hp.x / W, 0.1, 0.9), clamp(1 - hp.y / H, 0.1, 0.9)); }
  post.render(scene, camera, G.rt);
  drawHud();
}

/* =========================================================
   10. 화면 크기
   ========================================================= */
function resize() {
  W = window.innerWidth; H = window.innerHeight;
  DPR = Math.min(TIERS[tier].dpr, window.devicePixelRatio || 1); HDPR = Math.min(2, window.devicePixelRatio || 1);
  renderer.setPixelRatio(DPR); renderer.setSize(W, H, false);
  glc.style.width = W + 'px'; glc.style.height = H + 'px';
  post.setSize(W, H, DPR);
  hud.width = Math.round(W * HDPR); hud.height = Math.round(H * HDPR); hud.style.width = W + 'px'; hud.style.height = H + 'px';
  camera.aspect = W / H;
  const dist = CAM0.distanceTo(LOOK0), needH = Math.max(0.62, 0.95 / camera.aspect);
  baseFov = THREE.MathUtils.radToDeg(2 * Math.atan(needH / dist));
  camera.fov = baseFov; camera.updateProjectionMatrix();
  if (fx) fx.setScale(H * DPR / (2 * Math.tan(THREE.MathUtils.degToRad(baseFov) / 2)));
  setView(W, H, VIEW.vw, VIEW.vh);
}
window.addEventListener('resize', resize);

/* =========================================================
   11. 터치 입력 (카메라 없이 해보기 · 백업)
   ========================================================= */
hud.addEventListener('pointerdown', e => {
  if (G.phase === 'ending' && G.end && G.rt - G.end.t0 > 2.5) { finish(); return; }
  if (G.phase === 'round' && G.plDown && G.plDown.phase === 'count' && G.mode === 'touch') { if (G.plDown.n >= 1 && G.plDown.can) { G.plDown.hold += 0.2; AU.beep(600 + G.plDown.hold * 300, 0.05, 0.12); } return; }
  if (G.phase !== 'round' || G.frozen() || G.mode !== 'touch') return;
  if (G.atk && !G.atk.done) {
    const x = e.clientX, y = e.clientY, dir = y > H * 0.62 && x > W * 0.3 && x < W * 0.7 ? 'duck' : x < W * 0.4 ? 'left' : x > W * 0.6 ? 'right' : null;
    if (dir) { G.touchDodge = { dir, st: dir === 'left' ? 'L' : dir === 'right' ? 'R' : 'D', t: G.rt }; return; }
  }
  const x = e.clientX, y = e.clientY, t = activeT(), k = pxPerUV();
  if (t && t.state === 'active') {
    const p = M(t.uv);
    if (Math.hypot(x - p.x, y - p.y) <= t.r * k * 1.25) {
      const hand = t.hand === 'any' ? (x < W / 2 ? 'L' : 'R') : t.hand;
      GL[hand].punchT = G.rt; GL[hand].tuv = { ...t.uv };
      hitTarget(t, 1 + Math.max(0, 1 - (G.t - t.tA) / t.ttl), hand, true); return;
    }
  }
  const hand = x < W / 2 ? 'L' : 'R'; GL[hand].punchT = G.rt; GL[hand].tuv = { x: (x - W / 2) / k, y: (y - M({ x: 0, y: 0 }).y) / k };
  G.cur.thrown++; if (opp && Math.random() < 0.6) { opp.doBlock(hand === 'L' ? -1 : 1); AU.block(); }
});

/* =========================================================
   12. 화면(UI) 전환
   ========================================================= */
const SCR = ['title', 'how', 'settings', 'records', 'loading', 'pause', 'rest', 'result', 'tutdone'];
let backTo = 'title';
function show(id) { for (const s of SCR) $(s).classList.toggle('on', s === id); }
function hudBtns(on) { $('hudBtns').classList.toggle('on', on); }
function goHome() { endTut(); G.tutReq = false; G.phase = 'title'; G.paused = false; G.lost = false; clearField(); hudBtns(false); AU.crowdOff(); show('title'); releaseWake(); VO.stop(); G.ts = 1; }
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { if (b.closest('#settings')) saveS(); show(backTo); });
document.querySelectorAll('[data-home]').forEach(b => b.onclick = goHome);
const ask = (t, m, yes) => { $('cfT').textContent = t; $('cfM').textContent = m; $('confirm').classList.add('on'); $('cfYes').onclick = () => { $('confirm').classList.remove('on'); yes(); }; $('cfNo').onclick = () => $('confirm').classList.remove('on'); };
async function copyText(s) { try { await navigator.clipboard.writeText(s); toastCopy('복사했어요! 메모나 보고서에 붙여넣으세요.', s); } catch (e) { toastCopy('아래 내용을 길게 눌러 복사하세요.', s); } }
function toastCopy(msg, s) { $('cpMsg').textContent = msg; $('cpText').value = s; $('copybox').classList.add('on'); }
$('cpClose').onclick = () => $('copybox').classList.remove('on');
function firstGesture() { AU.init(); VO.init(); }
$('bHow').onclick = () => { firstGesture(); backTo = 'title'; show('how'); };
$('bSet').onclick = () => { firstGesture(); backTo = 'title'; buildSettings(); show('settings'); };
$('bRec').onclick = () => { backTo = 'title'; buildRecords(); show('records'); };
$('bFull').onclick = () => { const d = document.documentElement; try { (d.requestFullscreen || d.webkitRequestFullscreen).call(d); } catch (e) {} try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} };
$('bTut').onclick = () => { firstGesture(); G.tutReq = true; startCamera(); };
$('bTutStage').onclick = () => { S.mode = 'stage'; saveS(); renderStagePick(); endTut(); G.tutReq = false; show(null); startSession(); wake(); };
$('bTutAgain').onclick = () => { show(null); G.tutReq = true; startSession(); };
$('bTouch').onclick = () => { firstGesture(); G.mode = 'touch'; G.src = 'touch'; T.has = true; T.S = 100; wake(); startSession(); };
$('bCam').onclick = () => { firstGesture(); startCamera(); };
$('bToTouch').onclick = () => $('bTouch').onclick();
$('bRetry').onclick = () => startCamera();
$('bPause').onclick = () => { if (['round', 'count', 'calib'].includes(G.phase)) { G.paused = true; show('pause'); AU.crowdOff(); } };
$('bResume').onclick = () => { G.paused = false; show(null); if (G.phase === 'round') AU.crowdOn(); };
$('bRecal').onclick = () => { G.paused = false; if (G.phase === 'round') G.cur = newStats(); if (G.mode === 'camera') toCalib(); else { show(null); startCount(); } };
$('bQuit').onclick = () => { G.paused = false; show(null); if (G.cur && G.phase === 'round') { G.cur.elapsed = G.practice ? G.elapsed : G.rule.roundSec - Math.max(0, G.left); G.stats.push(G.cur); } if (!G.stats.length) { goHome(); return; } finish(); };
$('bSkipRest').onclick = () => { G.restLeft = 0.01; };
$('bAgain').onclick = () => { show(null); startSession(); wake(); };
$('bNext').onclick = () => { const n = (G.stage || stageOf()).n; if (n > 0 && n < 5) { applyStage(n + 1); saveS(); renderStagePick(); show(null); startSession(); wake(); } };
$('bResRec').onclick = () => { backTo = 'result'; buildRecords(); show('records'); };
$('bRecCopy').onclick = () => copyText(recordsCSV());
$('bRecClear').onclick = () => ask('기록 지우기', '저장된 기록을 모두 지울까요? 되돌릴 수 없어요.', () => { saveRecs([]); buildRecords(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && ['round', 'count'].includes(G.phase)) $('bPause').onclick(); if (!document.hidden && G.wl === null && G.phase !== 'title') wake(); });

async function startCamera() {
  G.mode = 'camera'; G.src = 'camera'; T.reset();
  show('loading'); $('loadErr').classList.remove('on'); setProg('카메라 권한을 확인하는 중', 0.02);
  try {
    if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
      throw new Error(location.protocol === 'file:' ? '파일로 열면 카메라를 못 써요. https:// 주소에서 열어 주세요.' : '이 주소에서는 카메라를 쓸 수 없어요. https:// 주소에서 크롬이나 사파리로 열어 주세요.');
    if (!video.srcObject) {
      let st; const port = window.innerHeight > window.innerWidth;
      // 60fps를 요청하면 셔터가 빨라져 주먹 잔상(흐림)이 줄어든다. 기기가 못 주면 조건을 낮춰 다시 시도
      const tries = [
        { facingMode: 'user', width: { ideal: port ? 720 : 1280 }, height: { ideal: port ? 1280 : 720 }, frameRate: { ideal: 60 } },
        { facingMode: 'user', width: { ideal: port ? 720 : 1280 }, height: { ideal: port ? 1280 : 720 } },
        { facingMode: 'user' }, true
      ];
      let err = null;
      for (const v of tries) { try { st = await navigator.mediaDevices.getUserMedia({ audio: false, video: v }); break; } catch (e) { err = e; if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError' || e.name === 'NotFoundError')) break; } }
      if (!st) { const e = err; let framed = false; try { framed = window.self !== window.top; } catch (x) { framed = true; } if (framed) throw new Error('미리보기 화면 안에서는 카메라가 막혀 있어요. 게임 주소를 브라우저에서 직접 열어 주세요.'); if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) throw new Error('카메라 권한이 거절됐어요. 주소창 왼쪽 아이콘 → 권한 → 카메라 허용 후 다시 시도하세요.'); if (e && e.name === 'NotReadableError') throw new Error('다른 앱이나 탭이 카메라를 쓰고 있어요. 카메라 앱·영상통화·다른 탭을 닫고 다시 시도하세요.'); throw new Error('카메라를 켜지 못했어요: ' + (e && (e.message || e.name) || e)); }
      await applyShutter(st);
      video.srcObject = st; video.muted = true; video.setAttribute('playsinline', '');
      await video.play().catch(() => {});
      const t0 = performance.now(); while (!video.videoWidth && performance.now() - t0 < 5000) await new Promise(r => setTimeout(r, 50));
    }
    setView(W, H, video.videoWidth || 1280, video.videoHeight || 720);
    await PE.load(setProg);
    wake(); startSession();
  } catch (e) { $('loadErrMsg').textContent = e && e.message || String(e); $('loadErr').classList.add('on'); setProg('문제가 생겼어요', 0); }
}
// '빠른 셔터' 설정: 지원하는 기기에서만 노출 시간을 짧게. 실패해도 게임은 그대로 진행
async function applyShutter(st) {
  if (!S.shutter || !st) return;
  try {
    const tr = st.getVideoTracks()[0]; if (!tr || !tr.getCapabilities) return;
    const c = tr.getCapabilities() || {};
    if (!c.exposureMode || !c.exposureMode.includes('manual') || !c.exposureTime) return;
    const et = clamp(50, c.exposureTime.min || 1, c.exposureTime.max || 50);
    await tr.applyConstraints({ advanced: [{ exposureMode: 'manual', exposureTime: et }] });
  } catch (e) { /* 지원 안 함: 무시 */ }
}
function setProg(msg, p) { $('loadMsg').textContent = msg; $('loadBar').style.width = Math.round(p * 100) + '%'; }
async function wake() { try { if ('wakeLock' in navigator) { G.wl = await navigator.wakeLock.request('screen'); G.wl.addEventListener('release', () => { G.wl = null; }); } } catch (e) { G.wl = null; } }
function releaseWake() { try { G.wl && G.wl.release(); } catch (e) {} G.wl = undefined; }

/* =========================================================
   짚인형 수련 (튜토리얼): 인식 점검 → 가드 → 잽 → 스트레이트 → 훅 → 어퍼 → 피하기 → 원투
   끝나면 내 펀치 속도에 맞춰 '펀치 인식 민감도'를 자동으로 맞춘다
   ========================================================= */
let dummy = null;
function makeDummy() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a4a24, roughness: 0.8 });
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#c9a24a'; x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 650; i++) { x.strokeStyle = `rgba(${rand(130, 220) | 0},${rand(95, 160) | 0},${rand(25, 60) | 0},${rand(0.35, 0.9)})`; x.lineWidth = rand(1, 2.4); const px = rand(0, 128), py = rand(-20, 256); x.beginPath(); x.moveTo(px, py); x.lineTo(px + rand(-4, 4), py + rand(12, 34)); x.stroke(); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 1); tex.colorSpace = THREE.SRGBColorSpace;
  const straw = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  const rope = new THREE.MeshStandardMaterial({ color: 0x5a3a1e, roughness: 0.9 });
  const add = (geo, mat, px, py, pz, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); parent.add(m); return m; };
  add(new THREE.BoxGeometry(1.0, 0.07, 0.12), wood, 0, 0.035, 0); add(new THREE.BoxGeometry(0.12, 0.07, 1.0), wood, 0, 0.035, 0);
  add(new THREE.CylinderGeometry(0.05, 0.065, 0.6, 12), wood, 0, 0.3, 0);
  const pv = new THREE.Group(); pv.position.y = 0.55; g.add(pv); // 흔들림 기준점 (말뚝 중간)
  add(new THREE.CylinderGeometry(0.045, 0.05, 1.25, 12), wood, 0, 0.62, 0, pv);
  const body = add(new THREE.CylinderGeometry(0.2, 0.17, 0.72, 20), straw, 0, 0.62, 0, pv); body.scale.set(1, 1, 0.9);
  for (const y of [0.36, 0.62, 0.88]) { const r = add(new THREE.TorusGeometry(y === 0.62 ? 0.205 : 0.19, 0.016, 8, 26), rope, 0, y, 0, pv); r.rotation.x = Math.PI / 2; r.scale.set(1, 0.9, 1); }
  add(new THREE.CylinderGeometry(0.06, 0.08, 0.12, 12), straw, 0, 1.02, 0, pv);
  const head = add(new THREE.SphereGeometry(0.15, 20, 14), straw, 0, 1.2, 0, pv); head.scale.set(1, 1.15, 0.95);
  const hb = add(new THREE.TorusGeometry(0.135, 0.013, 8, 24), rope, 0, 1.1, 0, pv); hb.rotation.x = Math.PI / 2;
  const arm = add(new THREE.CylinderGeometry(0.03, 0.03, 0.78, 10), wood, 0, 0.84, 0.05, pv); arm.rotation.z = Math.PI / 2;
  // 가슴·얼굴에 붉은 표식 (치는 자리)
  const mark = new THREE.MeshBasicMaterial({ color: 0xd2232a, transparent: true, opacity: 0.85 });
  add(new THREE.CircleGeometry(0.06, 20), mark, 0, 0.68, 0.181, pv); add(new THREE.CircleGeometry(0.035, 16), mark, 0, 1.2, 0.145, pv);
  g.userData = { pv, head, sx: 0, vx: 0, sz: 0, vz: 0 };
  g.visible = false; return g;
}
const TUT_STEPS = [
  { id: 'check', title: '환경 점검', say: '먼저 카메라가 몸을 잘 보는지 확인할게요.' },
  { id: 'guard', title: '가드 자세', say: '양 주먹을 턱 앞으로 올리고 버텨요.', need: 1 },
  { id: 'jab', title: '잽', kind: 'jab', lead: true, need: 3, say: '앞손 잽! 쭉 뻗었다가 바로 접어요.', tip: '앞손을 곧게 쭉 → 바로 접기' },
  { id: 'cross', title: '스트레이트', kind: 'cross', lead: false, need: 3, say: '뒷손 스트레이트! 허리를 돌리며 곧게.', tip: '뒷발로 밀며 허리 돌려 곧게' },
  { id: 'hook', title: '훅', kind: 'hook', lead: true, need: 2, say: '앞손 훅! 팔을 직각으로 굽혀 옆에서 휘둘러요.', tip: '팔꿈치 직각 · 옆에서 둥글게' },
  { id: 'upper', title: '어퍼컷', kind: 'upper', lead: false, need: 2, say: '뒷손 어퍼! 아래에서 위로 올려 쳐요.', tip: '무릎을 살짝 굽혔다 아래→위로' },
  { id: 'dodge', title: '피하기', need: 3, say: '이제 피하기! 화살표 방향으로 머리를 빼요.', tip: '상체만 빠르게 · 다시 가운데로' },
  { id: 'combo', title: '원투 콤보', need: 2, say: '마지막! 잽 다음 바로 스트레이트, 원투!', tip: '잽 → 1초 안에 스트레이트' },
  { id: 'done', title: '수련 완료' }
];
const TUT_WHY = { slow: ['조금 더 빠르게!', '끝에서 탁 끊어 치기'], short: ['팔을 끝까지 뻗어요', '쭉 뻗었다가 접어야 펀치예요'], weak: ['약해요!', '더 빠르게 쭉 뻗어요'] };
function startTut() {
  G.phase = 'tut'; G.tutReq = false; clearField(); hudBtns(true);
  if (!dummy) { dummy = makeDummy(); scene.add(dummy); }
  dummy.visible = true; dummy.scale.setScalar((AIM.y + 0.04) / 1.75); dummy.position.set(0, 0, -0.45); opp.root.visible = opp.shadow.visible = false;
  G.tut = { step: -1, n: 0, t0: G.rt, fb: null, speeds: [], rej: { slow: 0, short: 0, weak: 0, wrong: 0 }, lostT: 0, seenT: 0, lumT: 0, lum: null, back: 0, trk: [], dir: 0, dodgeWait: false, combo: null, ev: { d2: T.diag.ev2, d3: T.diag.ev3, dl: T.diag.evLost } };
  BGM.start(0); nextTutStep();
}
function nextTutStep() {
  const tu = G.tut; if (G.phase !== 'tut' || !tu || tu.step >= TUT_STEPS.length - 1) return; tu.step++; tu.adv = false; tu.n = 0; tu.t0 = G.rt; tu.dir = 0; tu.dodgeWait = false; tu.combo = null;
  const st = TUT_STEPS[tu.step];
  if (st.id === 'done') { finishTut(); return; }
  VO.say(st.say, 1.15); AU.beep(880, 0.08, 0.15);
}
function tutHand(st) { return st.lead ? lead() : lead() === 'L' ? 'R' : 'L'; }
function tutFeedback(txtv, sub, col) { G.tut.fb = { txt: txtv, sub, col, t: G.rt }; }
function dummyHit(kind, power, hand) {
  const d = dummy.userData, k = clamp(power, 0.8, 2.4);
  if (kind === 'hook') d.vz += (hand === 'L' ? -1 : 1) * 2.6 * k; else if (kind === 'upper') d.vx -= 1.6 * k; else d.vx -= 2.4 * k;
  const p = d.head.getWorldPosition(new THREE.Vector3()); if (kind === 'jab' || kind === 'cross') p.y -= 0.3;
  fx.burst(p.add(_v.set(0, 0, 0.15)), _w.set(0, 0.4, 1), 34, k, [[0.85, 0.68, 0.3], [0.95, 0.85, 0.5], [0.6, 0.42, 0.18]]);
  AU.hit(kind === 'hook' ? 'hook' : kind === 'upper' ? 'upper' : 'body', k); G.shake = 0.25 * k; G.flash = 0.15;
}
function tutPunch(ev) {
  const tu = G.tut; if (!tu || tu.adv) return; const st = TUT_STEPS[tu.step]; if (!st) return;
  const spd = ev.power * SENS_TH[S.sens];
  if (!ev.weak) tu.speeds.push(spd);
  if (st.id === 'combo') {
    if (ev.weak) { tu.rej.weak++; tutFeedback(...TUT_WHY.weak, '#aab4ff'); return; }
    const L = lead();
    if (ev.side === L) { tu.combo = { t: G.rt }; dummyHit('jab', ev.power, ev.side); tutFeedback('원!', '바로 투!', '#fff'); }
    else if (tu.combo && G.rt - tu.combo.t < 1.2) { dummyHit('cross', ev.power * 1.2, ev.side); tu.combo = null; tu.n++; tutFeedback('원투!', `${tu.n} / ${st.need}`, COL.gold); AU.ooh(0.6); if (tu.n >= st.need) { tu.adv = true; setTimeout(nextTutStep, 900); } }
    else tutFeedback('잽(앞손)부터!', '원 → 투 순서', '#ffb3b8');
    return;
  }
  if (!st.kind) return;
  const want = tutHand(st);
  if (ev.side !== want) { tu.rej.wrong++; tutFeedback(want === 'L' ? '왼손(빨강)으로!' : '오른손(파랑)으로!', st.title + '은 ' + (st.lead ? '앞손' : '뒷손'), want === 'L' ? '#ff8a93' : '#8fb0ff'); return; }
  if (ev.weak) { tu.rej.weak++; tutFeedback(...TUT_WHY.weak, '#aab4ff'); return; }
  const wantT = st.kind === 'hook' ? 'hook' : st.kind === 'upper' ? 'upper' : 'straight';
  const tName = { straight: '스트레이트', hook: '훅', upper: '어퍼' }[ev.type];
  dummyHit(st.kind, ev.power, ev.side); tu.n++;
  const ext = ev.ext != null ? ` · 팔 펴짐 ${Math.round(ev.ext * 100)}%` : '';
  tutFeedback(ev.type === wantT ? '좋아요!' : '맞았어요!', `${tu.n} / ${st.need} · 속도 ${spd.toFixed(1)}${ext}${ev.type !== wantT ? ` · ${tName}처럼 보였어요 (${st.tip})` : ''}`, ev.type === wantT ? COL.mint : COL.gold);
  if (tu.n >= st.need) { tu.adv = true; AU.ooh(0.7); setTimeout(nextTutStep, 900); }
}
function tutReject(r) {
  const tu = G.tut; if (G.phase !== 'tut' || !tu) return; const st = TUT_STEPS[tu.step]; if (!st || !st.kind && st.id !== 'combo') return;
  tu.rej[r.why] = (tu.rej[r.why] || 0) + 1; tutFeedback(...TUT_WHY[r.why], '#aab4ff');
}
// 밝기 측정 (작게 줄인 화면의 평균 밝기, 가운데·가장자리 비교로 역광 확인)
const lumCv = document.createElement('canvas'); lumCv.width = 32; lumCv.height = 18; const lumCx = lumCv.getContext('2d', { willReadFrequently: true });
function measureLum() {
  if (G.src !== 'camera' || video.readyState < 2) return null;
  try {
    lumCx.drawImage(video, 0, 0, 32, 18); const d = lumCx.getImageData(0, 0, 32, 18).data; let all = 0, ctr = 0, nc = 0, edge = 0, ne = 0;
    for (let y = 0; y < 18; y++) for (let x = 0; x < 32; x++) { const i = (y * 32 + x) * 4, l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; all += l; if (x > 10 && x < 22 && y > 3 && y < 14) { ctr += l; nc++; } else { edge += l; ne++; } }
    return { avg: all / 576, back: edge / ne - ctr / nc };
  } catch (e) { return null; }
}
function updTut(rdt) {
  const tu = G.tut; if (!tu) return; const st = TUT_STEPS[tu.step]; const k = G.rt - tu.t0;
  // 짚인형 흔들림 (스프링)
  const d = dummy.userData; d.vx += (-40 * d.sx - 4 * d.vx) * rdt; d.sx += d.vx * rdt; d.vz += (-40 * d.sz - 4 * d.vz) * rdt; d.sz += d.vz * rdt;
  d.pv.rotation.x = d.sx * 0.12; d.pv.rotation.z = d.sz * 0.12;
  // 인식 상태 기록 (손목 보이는 비율, 처리 속도)
  if (T.has) { tu.seenT += rdt; if (!T.h.L.vis || !T.h.R.vis) tu.lostT += rdt; }
  if (G.rt - tu.lumT > 0.5) { tu.lumT = G.rt; const m = measureLum(); if (m) tu.lum = m; }
  if (st.id === 'check') { if (k > 4) nextTutStep(); return; }
  if (st.id === 'guard') { if (guardUp() || G.src === 'sim') { tu.hold = (tu.hold || 0) + rdt; if (tu.hold > 1.2) { tutFeedback('좋아요! 이게 기본 자세', '펀치를 친 뒤엔 꼭 여기로 돌아와요', COL.mint); tu.hold = -99; tu.adv = true; setTimeout(nextTutStep, 1100); } } else if (tu.hold > 0) tu.hold = Math.max(0, tu.hold - rdt); return; }
  if (st.id === 'dodge') {
    const dirs = ['left', 'right', 'duck'], want = dirs[tu.n]; if (!want) return;
    let dx = 0, dy = 0; if (G.ncal && T.has) { dx = (T.Nf.x - G.ncal.x) / T.S; dy = (T.Nf.y - G.ncal.y) / T.S; }
    if (tu.dodgeWait) { if (Math.abs(dx) < 0.18 && dy < 0.15) tu.dodgeWait = false; return; }
    const v = want === 'left' ? -dx : want === 'right' ? dx : dy;
    tu.dv = v;
    if (v > (want === 'duck' ? 0.32 : 0.36)) { tu.n++; tu.dodgeWait = true; AU.whoosh(true, 0.4, 0.5); tutFeedback(want === 'duck' ? 'DUCK!' : 'SLIP!', `${tu.n} / 3 · 다시 가운데로`, COL.mint); if (tu.n >= 3) { tu.adv = true; setTimeout(nextTutStep, 900); } }
    return;
  }
}
function finishTut() {
  const tu = G.tut, sp = tu.speeds.slice().sort((a, b) => a - b);
  const med = sp.length ? sp[(sp.length / 2) | 0] : SENS_TH[S.sens];
  // 내 보통 펀치 속도의 70%가 넘는 가장 엄격한 단계 (5는 너무 엄격해서 제외)
  let rec = 1; for (let k = 1; k <= 4; k++) if (SENS_TH[k] <= med * 0.7) rec = k;
  const old = S.sens; S.sens = rec; S.tutDone = true; saveS();
  const lostR = tu.seenT ? tu.lostT / tu.seenT : 0, ev = { d2: T.diag.ev2 - tu.ev.d2, d3: T.diag.ev3 - tu.ev.d3, dl: T.diag.evLost - tu.ev.dl };
  const tips = [];
  if (tu.lum && tu.lum.avg < 60) tips.push('방이 어두워요. 불을 켜거나 창문을 바라보고 서면 인식이 좋아져요.');
  if (tu.lum && tu.lum.back > 35) tips.push('뒤쪽이 밝아요(역광). 창문을 등지지 말고, 빛이 얼굴 쪽으로 오게 서요.');
  if (lostR > 0.25) tips.push('손목이 자주 안 보였어요. 소매를 걷고, 옷·배경과 다른 색 장갑이나 밴드를 차면 좋아요.');
  if (PE.ms > 45 || PE.delegate === 'CPU') tips.push('기기 처리 속도가 느려요. 설정에서 인식 정확도를 "빠름", 그래픽을 "낮음"으로 해 보세요.');
  if (tu.rej.short > 3) tips.push('팔을 덜 펴는 편이에요. 주먹을 끝까지 뻗었다가 접어야 펀치로 인정돼요.');
  if (tu.rej.wrong > 3) tips.push('손을 자주 헷갈렸어요. 빨강 = 왼손, 파랑 = 오른손!');
  if (!tips.length) tips.push('인식 환경이 좋아요! 이대로 단계 모드에 도전해 보세요.');
  G.tutRes = { old, rec, med, n: sp.length, lostR, ev, tips };
  G.phase = 'tutdone'; hudBtns(false); BGM.stop(0.6);
  VO.say(`수련 완료! 펀치 민감도를 ${rec}으로 맞췄어요.`, 1.15); AU.fanfare(true);
  $('tutRes').innerHTML = `<div class="kv"><b>${sp.length}</b><span>인식된 펀치</span></div><div class="kv"><b>${med.toFixed(1)}</b><span>보통 펀치 속도</span></div><div class="kv"><b>${old} → ${rec}</b><span>펀치 인식 민감도</span></div><div class="kv"><b>${Math.round((1 - lostR) * 100)}%</b><span>손목이 보인 시간</span></div>`;
  $('tutTips').innerHTML = tips.map(t => `<li>${esc(t)}</li>`).join('');
  show('tutdone'); renderStagePick();
}
function endTut() { if (dummy) dummy.visible = false; if (opp) opp.root.visible = opp.shadow.visible = true; G.tut = null; }
function drawTut() {
  const tu = G.tut; if (!tu) return; const st = TUT_STEPS[tu.step]; if (!st) return; const u = Math.min(W, H);
  // 위: 단계 제목
  hx.fillStyle = 'rgba(0,0,0,.6)'; rr(W / 2 - u * 0.45, u * 0.02, u * 0.9, u * 0.13, 18); hx.fill();
  txt(`수련 ${tu.step + 1} / ${TUT_STEPS.length - 1}`, W / 2, u * 0.045, u * 0.025, COL.gold, FONT_D, null);
  const hand = st.kind ? tutHand(st) : null;
  txt(st.title + (hand ? (hand === 'L' ? ' · 왼손' : ' · 오른손') : ''), W / 2, u * 0.095, u * 0.05, hand ? (hand === 'L' ? '#ff8a93' : '#8fb0ff') : '#fff', FONT_D, null);
  // 반복 횟수 점
  if (st.need) for (let i = 0; i < st.need; i++) { hx.fillStyle = i < tu.n ? COL.mint : 'rgba(255,255,255,.25)'; hx.beginPath(); hx.arc(W / 2 + (i - (st.need - 1) / 2) * 30, u * 0.175, 10, 0, TAU); hx.fill(); }
  if (st.tip) txt(st.tip, W / 2, u * 0.215, u * 0.03, 'rgba(255,255,255,.85)', FONT_D, 'rgba(0,0,0,.7)');
  // 치는 자리 표시 (짚인형 위)
  if (st.kind && dummy) {
    const p = dummy.userData.head.getWorldPosition(new THREE.Vector3()); if (st.kind === 'jab' || st.kind === 'cross') p.y -= 0.3; if (st.kind === 'hook') p.x += hand === 'L' ? -0.18 : 0.18; if (st.kind === 'upper') p.y -= 0.12;
    p.project(camera); const x = (p.x * 0.5 + 0.5) * W, y = (-p.y * 0.5 + 0.5) * H, r = u * 0.07 * (1 + 0.08 * Math.sin(G.rt * 6));
    hx.save(); hx.lineWidth = 6; hx.strokeStyle = hand === 'L' ? COL.L : COL.R; hx.setLineDash([12, 8]); hx.beginPath(); hx.arc(x, y, r, 0, TAU); hx.stroke(); hx.restore();
    txt({ jab: '1', cross: '2', hook: '3', upper: '6' }[st.kind], x, y, u * 0.05, '#fff', FONT_N, 'rgba(0,0,0,.6)');
  }
  // 피하기 화살표
  if (st.id === 'dodge') {
    const want = ['left', 'right', 'duck'][tu.n]; if (want && !tu.dodgeWait) {
      const ax = want === 'left' ? W * 0.2 : want === 'right' ? W * 0.8 : W / 2, ay = want === 'duck' ? H * 0.72 : H * 0.5;
      txt(want === 'left' ? '◀' : want === 'right' ? '▶' : '▼', ax, ay, u * 0.16 * (1 + 0.1 * Math.sin(G.rt * 8)), COL.mint, FONT_N, 'rgba(0,0,0,.6)');
      txt(want === 'duck' ? '무릎 굽혀 숙이기' : want === 'left' ? '왼쪽으로 머리 빼기' : '오른쪽으로 머리 빼기', ax, ay + u * 0.12, u * 0.035, COL.mint, FONT_D, 'rgba(0,0,0,.7)');
      const f = clamp((tu.dv || 0) / (want === 'duck' ? 0.32 : 0.36), 0, 1); hx.fillStyle = 'rgba(0,0,0,.6)'; rr(ax - 90, ay + u * 0.16, 180, 14, 7); hx.fill(); hx.fillStyle = COL.mint; rr(ax - 90, ay + u * 0.16, 180 * f, 14, 7); hx.fill();
    } else if (tu.dodgeWait) txt('가운데로 돌아와요', W / 2, H * 0.5, u * 0.05, '#fff', FONT_D, 'rgba(0,0,0,.7)');
  }
  // 가드
  if (st.id === 'guard') { const f = clamp((tu.hold || 0) / 1.2, 0, 1); txt(guardUp() ? '좋아요, 그대로!' : '양 주먹을 턱 앞으로', W / 2, H * 0.5, u * 0.05, guardUp() ? COL.mint : '#fff', FONT_D, 'rgba(0,0,0,.7)'); hx.fillStyle = 'rgba(0,0,0,.6)'; rr(W / 2 - 150, H * 0.56, 300, 16, 8); hx.fill(); hx.fillStyle = COL.mint; rr(W / 2 - 150, H * 0.56, 300 * f, 16, 8); hx.fill(); }
  // 환경 점검 목록
  if (st.id === 'check') {
    const lum = tu.lum, items = [
      ['몸 인식', T.has, T.has ? '머리~허리가 잘 보여요' : '머리부터 허리까지 보이게'],
      ['밝기', lum ? lum.avg >= 60 : null, !lum ? '측정 중…' : lum.avg < 60 ? '어두워요 · 불을 켜요' : '충분히 밝아요'],
      ['역광', lum ? lum.back <= 35 : null, !lum ? '측정 중…' : lum.back > 35 ? '뒤가 밝아요 · 창문 등지지 않기' : '괜찮아요'],
      ['손목', T.h.L.vis && T.h.R.vis, T.h.L.vis && T.h.R.vis ? '양 손목이 보여요' : '소매를 걷고 손을 보여 주세요'],
      ['처리 속도', G.trkFps >= 20, `초당 ${Math.round(G.trkFps || 0)}번 인식${PE.delegate ? ' · ' + PE.delegate : ''}${G.camCap && G.camCap.fps ? ' · 카메라 ' + Math.round(G.camCap.fps) + 'fps' : ''}`]
    ];
    const bw = Math.min(W * 0.6, 560), bx = W / 2 - bw / 2, by0 = H * 0.3;
    items.forEach(([l, ok, m], i) => { const y = by0 + i * u * 0.075; hx.fillStyle = 'rgba(0,0,0,.65)'; rr(bx, y, bw, u * 0.062, 12); hx.fill(); txt(ok == null ? '…' : ok ? '✓' : '!', bx + 26, y + u * 0.031, u * 0.035, ok ? COL.mint : ok == null ? '#fff' : COL.gold, FONT_D, null); txt(l, bx + 58, y + u * 0.031, u * 0.028, '#fff', FONT_D, null, 'left'); txt(m, bx + bw - 16, y + u * 0.031, u * 0.024, 'rgba(255,255,255,.75)', FONT_D, null, 'right'); });
  }
  // 오른쪽: 실시간 계기판 (팔 펴짐 · 속도)
  if (st.kind || st.id === 'combo') {
    const px = W - u * 0.3 - 14, py = H * 0.3, pw = u * 0.3, th = SENS_TH[S.sens];
    hx.fillStyle = 'rgba(0,0,0,.6)'; rr(px, py, pw, u * 0.3, 14); hx.fill();
    txt('실시간 인식', px + pw / 2, py + u * 0.03, u * 0.024, COL.gold, FONT_D, null);
    ['L', 'R'].forEach((sd, i) => {
      const h = T.h[sd], y = py + u * 0.075 + i * u * 0.11, bw2 = pw - 30, col = COL[sd];
      txt((sd === 'L' ? '왼손 ' : '오른손 ') + (h.vis ? '●' : '○ 안 보임'), px + 14, y, u * 0.022, h.vis ? col : '#ff6b75', FONT_D, null, 'left');
      const e = h.e3 ? h.e3.e : clamp(h.reach / 1.6, 0, 1);
      hx.fillStyle = 'rgba(255,255,255,.12)'; rr(px + 14, y + 12, bw2, 10, 5); hx.fill(); hx.fillStyle = e > 0.8 ? COL.mint : '#fff'; rr(px + 14, y + 12, bw2 * clamp(e, 0, 1), 10, 5); hx.fill();
      txt('팔 펴짐', px + pw - 14, y, u * 0.018, 'rgba(255,255,255,.6)', FONT_D, null, 'right');
      const sp = clamp(h.peak / (th * 1.8), 0, 1);
      hx.fillStyle = 'rgba(255,255,255,.12)'; rr(px + 14, y + 28, bw2, 10, 5); hx.fill(); hx.fillStyle = h.peak >= th ? COL.gold : '#aab4ff'; rr(px + 14, y + 28, bw2 * sp, 10, 5); hx.fill();
      hx.fillStyle = '#fff'; hx.fillRect(px + 14 + bw2 / 1.8, y + 25, 2, 16);
    });
    txt('흰 선을 넘게 빠르게!', px + pw / 2, py + u * 0.285, u * 0.018, 'rgba(255,255,255,.6)', FONT_D, null);
  }
  // 가운데 피드백
  const fb = tu.fb; if (fb) { const e = G.rt - fb.t; if (e < 1.6) { const a = e > 1.2 ? 1 - (e - 1.2) / 0.4 : 1; hx.save(); hx.globalAlpha = a; txt(fb.txt, W / 2, H * 0.74, u * 0.07 * (e < 0.12 ? 1.3 - e * 2.5 : 1), fb.col, FONT_D, 'rgba(0,0,0,.8)'); if (fb.sub) txt(fb.sub, W / 2, H * 0.81, u * 0.03, '#fff', FONT_D, 'rgba(0,0,0,.8)'); hx.restore(); } }
}

/* ---------- 단계 선택 (홈 화면) ---------- */
const SKEY = 'onetwo3d.stars.v1';
const loadStars = () => { try { return JSON.parse(localStorage.getItem(SKEY) || '{}'); } catch (e) { return {}; } };
const starStr = n => '★'.repeat(n) + '☆'.repeat(3 - n);
const PIPS = n => '●'.repeat(n) + '○'.repeat(5 - n);
const FREE_ROWS = [
  ['lvHit', '많이 때려야 하나', '상대 체력·콤보 길이'],
  ['lvAtk', '상대 공격이 얼마나 많나', '공격 빈도·예고 시간·피해'],
  ['lvTime', '얼마나 빨리 때려야 하나', '숫자가 뜨고 칠 때까지의 제한 시간']
];
const ADV_ROWS = [
  ['rounds', '라운드 수', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']]],
  ['roundSec', '라운드 시간', [[30, '30초'], [45, '45초'], [60, '1분'], [90, '1분 30초']]],
  ['restSec', '휴식 시간', [[10, '10초'], [15, '15초'], [30, '30초'], [45, '45초']]],
  ['handCheck', '손 구분', [[true, '켜기'], [false, '끄기 (아무 손이나)']]],
  ['practice', '연습 (공격·승패 없음)', [[false, '끄기'], [true, '켜기']]]
];
const segHTML = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, t]) => `<button data-v='${JSON.stringify(v)}' class="${S[k] === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
function renderStagePick() {
  const box = $('stagePick'); if (!box) return; const st = loadStars();
  document.querySelectorAll('.mtabs button').forEach(b => b.classList.toggle('on', b.dataset.m === S.mode));
  $('panStage').hidden = S.mode !== 'stage'; $('panFree').hidden = S.mode !== 'free';
  box.innerHTML = STAGES.slice(1).map(g => `<button data-s="${g.n}" class="${S.stage === g.n ? 'on' : ''}" style="--c:${g.hud}"><b class="n">${g.n}</b><small>${g.tag}</small><i>${starStr(st[g.n] || 0)}</i></button>`).join('');
  // 단계 값은 보기만 (바꿀 수 없음)
  const g = STAGES[S.stage] || STAGES[1], n = g.n, D = STAGE_RULE;
  $('stageInfo').innerHTML = `<b style="color:${g.hud};font-size:15px">${n}단계 ${g.tag} · 상대 「${g.name}」</b>
    <div class="lv"><span>많이 때려야</span><span class="pips">${PIPS(n)}</span><span>상대 공격</span><span class="pips">${PIPS(n)}</span><span>빨리 때려야</span><span class="pips">${PIPS(n)}</span></div>
    <span>${D.rounds}라운드 × ${D.roundSec}초 · 다운 후 50% 기상 · 손 구분 ${n >= 4 ? '· 2연타 공격' : n >= 2 ? '· 훅 공격' : '· 스트레이트만'}</span>
    <span class="lock">단계 값은 고정이에요. 바꾸려면 자유 모드로!</span>`;
  // 자유 모드: 기본 4가지 + 고급
  $('freeBox').innerHTML = FREE_ROWS.map(([k, l, sm]) => `<div class="fr"><span>${l}<small>${sm}</small></span>${segHTML(k, [1, 2, 3, 4, 5].map(v => [v, String(v)]))}</div>`).join('')
    + `<label class="ck"><input type="checkbox" id="ckRise" ${S.riseOn ? 'checked' : ''}> 다운 후 50% 확률로 한 번 일어나기 <small style="color:var(--dim);font-weight:400">(라운드마다 1번)</small></label>`;
  $('advInner').innerHTML = ADV_ROWS.map(([k, l, o]) => `<div class="fr"><span>${l}</span>${segHTML(k, o)}</div>`).join('');
  $('advBox').open = !!S.advOpen;
  $('tutSub').textContent = S.tutDone ? `수련 완료 · 펀치 민감도 ${S.sens} · 다시 점검하기` : '처음이라면 여기부터 · 인식 점검 + 펀치 연습';
}
document.querySelector('.mtabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.mode = b.dataset.m; saveS(); AU.beep(880, 0.04, 0.1); renderStagePick(); };
$('stagePick').onclick = e => { const b = e.target.closest('button'); if (!b) return; AU.beep(880, 0.04, 0.1); applyStage(+b.dataset.s); saveS(); renderStagePick(); };
$('panFree').addEventListener('click', e => {
  const b = e.target.closest('.seg button'); if (!b) return; const seg = b.closest('.seg'); S[seg.dataset.k] = JSON.parse(b.dataset.v);
  seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); AU.beep(990, 0.04, 0.1); saveS();
});
$('panFree').addEventListener('change', e => { if (e.target.id === 'ckRise') { S.riseOn = e.target.checked; saveS(); } });
$('advBox').addEventListener('toggle', () => { S.advOpen = $('advBox').open; saveS(); });
if (FIRST_STAGE_SETUP) { applyStage(2); saveS(); }
renderStagePick();

/* ---------- 설정 ---------- */
// 설정: 기기·나에 관한 것만 (경기 난이도·규칙은 홈 화면의 단계/자유 모드에서)
const SET_ITEMS = [
  ['sens', '펀치 인식 민감도', '낮을수록 살살 쳐도 인정돼요. 세게 쳐도 "약해요!"가 자주 뜨면 낮추세요. 짚인형 수련을 하면 자동으로 맞춰져요.', [[1, '1 (예민)'], [2, '2'], [3, '3'], [4, '4'], [5, '5 (엄격)']]],
  ['model', '인식 정확도', '정확 모드를 추천해요. 기기가 느려 화면이 끊기면 빠름으로.', [['full', '정확'], ['lite', '빠름']]],
  ['shutter', '빠른 셔터 (주먹 잔상 줄이기)', '밝은 곳에서만 추천. 화면이 조금 어두워져요. 지원하지 않는 기기에선 효과 없음 (다음 카메라 시작부터 적용)', [[false, '끄기'], [true, '켜기']]],
  ['stance', '자세', '오른손잡이는 보통 오소독스(왼손 잽), 왼손잡이는 사우스포(오른손 잽)', [['orthodox', '오소독스'], ['southpaw', '사우스포']]],
  ['weight', '체중 (칼로리 추정용)', '운동량 기록의 추정 칼로리 계산에만 써요', [[45, '45kg'], [55, '55kg'], [65, '65kg'], [75, '75kg']]],
  ['voice', '코치 음성', '', [[true, '켜기'], [false, '끄기']]],
  ['quality', '그래픽 품질', '자동은 기기 속도에 맞춰 스스로 낮춰요', [['auto', '자동'], ['high', '높음'], ['mid', '중간'], ['low', '낮음']]],
  ['pip', '내 카메라 작은 화면', '', [[true, '보이기'], [false, '숨기기']]],
  ['skeleton', '점검 정보 (속도·FPS)', '', [[false, '끄기'], [true, '켜기']]]
];
function buildSettings() {
  const box = $('setBox');
  box.innerHTML = SET_ITEMS.map(([k, l, sm, opts]) => `<div><label>${l}</label>${sm ? `<small>${sm}</small>` : ''}<div class="seg" data-k="${k}">${opts.map(([v, t]) => `<button data-v='${JSON.stringify(v)}' class="${S[k] === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>`).join('')
    + `<div><label>소리 크기</label><input type="range" id="vol" min="0" max="1" step="0.05" value="${S.volume}"></div>`;
  box.querySelectorAll('.seg').forEach(seg => seg.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const k = seg.dataset.k; S[k] = JSON.parse(b.dataset.v);
    seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); AU.beep(990, 0.04, 0.1);
    if (k === 'model' && PE.lm) PE.kind = null; // 다음 카메라 시작 때 새 모델로
    saveS();
    if (k === 'quality') { fpsMon.locked = S.quality !== 'auto'; setTier(S.quality === 'auto' ? 'high' : S.quality); }
    if (k === 'stance' && opp) opp.stance = S.stance;
  });
  $('vol').oninput = e => { S.volume = +e.target.value; AU.vol(S.volume); saveS(); };
}

/* ---------- 기록 ---------- */
const RKEY = 'onetwo3d.records.v1';
const loadRecs = () => { try { return JSON.parse(localStorage.getItem(RKEY) || '[]'); } catch (e) { return []; } };
const saveRecs = r => { try { localStorage.setItem(RKEY, JSON.stringify(r)); } catch (e) {} };
const DLBL = { easy: '쉬움', normal: '보통', hard: '어려움' };
const recLbl = x => x.stage === -1 ? '연습' : x.stage > 0 ? x.stage + '단계' : x.stage === 0 ? '자유' : (DLBL[x.diff] || '');
const fmtDate = ts => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function buildRecords() {
  const r = loadRecs(), box = $('recBox');
  if (!r.length) { box.innerHTML = '<div class="empty">아직 기록이 없어요. 한 판 하고 오세요!</div>'; return; }
  const best = Math.max(...r.map(x => x.score)), last = r.slice(-12), mx = Math.max(...last.map(x => x.score), 1);
  const avgAcc = Math.round(r.reduce((a, x) => a + x.acc, 0) / r.length);
  box.innerHTML = `<div class="recsum"><div class="kv"><b>${best.toLocaleString()}</b><span>최고 점수</span></div><div class="kv"><b>${r.length}</b><span>플레이 횟수</span></div><div class="kv"><b>${avgAcc}%</b><span>평균 정확도</span></div></div>
  <div class="n" style="font-size:18px;color:var(--dim)">최근 점수 변화</div>
  <div class="bars">${last.map(x => `<div style="height:${Math.max(4, x.score / mx * 100)}%"></div>`).join('')}</div>
  <div class="rlist">${r.slice().reverse().map(x => `<div><span>${esc(fmtDate(x.ts))} · ${esc(recLbl(x))}${x.mode === 'touch' ? ' · 터치' : ''}</span><b>${(+x.score).toLocaleString()}</b><span>정확 ${+x.acc}%</span><span>${esc(x.result || 'KO ' + (+x.downs || 0))}</span></div>`).join('')}</div>`;
}
function recordsCSV() {
  return ['날짜,모드,단계,라운드,경기결과,점수,등급,명중,놓침,정확도(%),평균반응(초),던진펀치,피하기성공률(%),다운시킨횟수,필살기,지구력(%)']
    .concat(loadRecs().map(x => [new Date(x.ts).toLocaleString('ko-KR'), x.mode === 'touch' ? '터치' : '카메라', recLbl(x), x.rounds, x.result || '', x.score, x.grade, x.hits, x.miss, x.acc, x.react ? (x.react / 1000).toFixed(2) : '', x.thrown, x.dodge == null ? '' : x.dodge, x.downs || 0, x.fin || 0, x.endu == null ? '' : x.endu].join(','))).join('\n');
}

/* ---------- 휴식 · 결과 ---------- */
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const kv = (v, l) => `<div class="kv"><b>${v}</b><span>${l}</span></div>`;
function showRest() {
  const s = G.cur, tot = s.hits + s.miss;
  $('restTitle').textContent = `ROUND ${G.round} 끝 · 다음은 ROUND ${G.round + 1}`;
  $('restTip').textContent = pick(['코로 들이마시고, 입으로 길게 내쉬세요', '어깨를 털고 팔을 가볍게 흔들어 풀어 주세요', '물 한 모금! 다음 라운드도 가드 높게', '제자리 가볍게 스텝, 심장 박동을 느껴보세요']);
  $('restStats').innerHTML = kv(s.hits, '명중') + kv(tot ? Math.round(s.hits / tot * 100) + '%' : '-', '정확도') + kv(s.downs, '다운');
  $('restCards').innerHTML = cardsHTML();
  // 쉬는 동안 회복 (잃은 체력의 일부)
  G.oppHP = G.oppLag = Math.min(OPP_MAX, G.oppHP + (OPP_MAX - G.oppHP) * 0.25); G.plHP = G.plLag = Math.min(100, G.plHP + (100 - G.plHP) * 0.4); G.stam = 100; opp.daze = 0;
  $('restN').textContent = G.rule.restSec; show('rest'); hudBtns(false);
  VO.say(`라운드 ${G.round} 끝. 숨 고르세요.`, 1.15);
}
// 심판 채점표 (라운드 × 심판)
function cardsHTML() {
  const st = G.stats.filter(s => s.cards); if (!st.length) return '';
  const head = `<div class="h"><span></span>${st.map((_, i) => `<span>${i + 1}R</span>`).join('')}<span>합계</span></div>`;
  return head + ['A', 'B', 'C'].map((n, j) => {
    const tot = st.reduce((a, s) => [a[0] + s.cards[j][0], a[1] + s.cards[j][1]], [0, 0]);
    return `<div><span>심판 ${n}</span>${st.map(s => `<b class="${s.cards[j][0] > s.cards[j][1] ? 'w' : ''}">${s.cards[j][0]}-${s.cards[j][1]}</b>`).join('')}<b class="${tot[0] > tot[1] ? 'w' : ''}">${tot[0]}-${tot[1]}</b></div>`;
  }).join('');
}
let lastResult = '';
function showResult() {
  const st = G.stats, sum = k => st.reduce((a, s) => a + (s[k] || 0), 0);
  const hits = sum('hits'), miss = sum('miss'), thrown = sum('thrown'), react = st.flatMap(s => s.react), power = st.flatMap(s => s.power);
  const dOk = sum('dOk'), dF = sum('dFail'), perfect = sum('perfect'), combos = sum('combos'), downs = sum('downs'), fin = sum('fin');
  const maxStreak = Math.max(0, ...st.map(s => s.maxStreak));
  const acc = hits + miss ? hits / (hits + miss) : 0, dRate = dOk + dF ? dOk / (dOk + dF) : null;
  const pw = G.mode === 'camera' ? clamp(avg(power) / 1.8, 0, 1) : clamp(perfect / Math.max(1, hits), 0, 1);
  const rating = acc * 0.6 + (dRate == null ? acc : dRate) * 0.2 + pw * 0.2;
  const gr = rating >= 0.93 ? 'S' : rating >= 0.83 ? 'A' : rating >= 0.65 ? 'B' : rating >= 0.5 ? 'C' : 'D';
  const endu = st.length > 1 && st[0].hits ? Math.round(st[st.length - 1].hits / st[0].hits * 100) : null;
  const ppm = Math.round(thrown / Math.max(1, st.length * G.rule.roundSec / 60));
  $('resGrade').textContent = gr; $('resScore').textContent = G.score.toLocaleString();
  const m = G.match, mt = G.practice ? '연습 모드' : !m ? '경기 중단' : m.win === null ? '무승부' : m.method === 'DEC' ? (m.win ? '판정승' : '판정패') : m.method + (m.win ? ' 승' : ' 패');
  const md = G.practice ? `${Math.floor((G.elapsed || 0) / 60)}분 ${Math.floor((G.elapsed || 0) % 60)}초 연습` : !m ? '끝까지 하지 않았어요' : m.method === 'DEC' ? m.dec.kind + ` · 심판 ${m.dec.tot.map(t => t[0] + '-' + t[1]).join(', ')}` : `${m.round}라운드 ${m.time} · 5카운트 안에 못 일어남`;
  // 단계 별: 이기면 1개, 등급 A 이상 +1, 내가 한 번도 안 쓰러지면 +1
  const sg = G.stage || stageOf(); let stars = 0, best = 0;
  if (m && m.win && sg.n > 0) {
    stars = 1 + (gr === 'S' || gr === 'A' ? 1 : 0) + (sum('selfDown') === 0 ? 1 : 0);
    const all = loadStars(); best = Math.max(all[sg.n] || 0, stars);
    if (G.src !== 'sim' || window.__ot3SaveSim) { all[sg.n] = best; try { localStorage.setItem(SKEY, JSON.stringify(all)); } catch (e) {} }
  }
  $('resStars').textContent = stars ? starStr(stars) : '';
  // 결과 버튼: 이기면 다음 단계, 5단계를 이기면 챔피언 달성
  const nb = $('bNext');
  nb.style.display = sg.n > 0 ? '' : 'none';
  nb.disabled = !(m && m.win) || sg.n >= 5;
  nb.style.opacity = nb.disabled && !(sg.n >= 5 && m && m.win) ? 0.45 : 1;
  nb.textContent = sg.n >= 5 && m && m.win ? '챔피언 달성!' : m && m.win ? `다음 단계로 (${sg.n + 1}단계)` : '이겨야 다음 단계로';
  $('bAgain').textContent = G.practice ? '연습 다시' : sg.n > 0 ? `${sg.n}단계 다시` : '다시 하기';
  // 운동량 (추정): 복싱 연습 약 7 MET × 체중 × 시간
  const mins = G.practice ? (G.elapsed || 0) / 60 : st.reduce((a, s, i) => a + (s.elapsed != null ? s.elapsed : G.rule.roundSec), 0) / 60;
  const kcal = G.mode === 'camera' ? Math.round(7 * 3.5 * S.weight / 200 * mins) : null;
  $('resMT').textContent = mt; $('resMD').textContent = md; $('resMatch').classList.toggle('win', !!(m && m.win));
  $('resCards').innerHTML = cardsHTML();
  const sLbl = G.practice ? '연습 모드' : sg.n > 0 ? `${sg.n}단계 ${sg.tag} · ${sg.name}` : `자유 모드 (때리기 ${G.rule.lvHit}·공격 ${G.rule.lvAtk}·속도 ${G.rule.lvTime})`;
  $('resLine').textContent = `${sLbl} · ${G.practice ? '' : st.length + '라운드 × ' + G.rule.roundSec + '초'}${G.mode === 'touch' ? ' · 터치 모드' : ''}`;
  $('resGrid').innerHTML = kv(Math.round(acc * 100) + '%', '정확도') + kv(react.length ? avg(react).toFixed(2) + '초' : '-', '평균 반응속도')
    + kv(G.mode === 'camera' ? thrown : hits, G.mode === 'camera' ? '던진 펀치' : '명중') + kv(maxStreak, '최대 연속 명중')
    + kv(downs, '다운시킨 횟수') + kv(fin, '필살기') + kv(dRate == null ? '-' : Math.round(dRate * 100) + '%', '피하기 성공률') + kv(G.mode === 'camera' ? ppm : perfect, G.mode === 'camera' ? '분당 펀치' : 'PERFECT')
    + kv(`${Math.floor(mins)}분 ${Math.round(mins % 1 * 60)}초`, '운동 시간') + kv(kcal == null ? '-' : '약 ' + kcal + 'kcal', `추정 소모 칼로리 (${S.weight}kg 기준)`);
  const mx = Math.max(1, ...st.map(s => s.hits));
  $('resBars').innerHTML = st.map((s, i) => `<div class="rbar"><span class="n" style="font-size:18px">ROUND ${i + 1}</span><span class="tr"><i style="width:${s.hits / mx * 100}%;background:${i === st.length - 1 ? 'var(--gold)' : 'var(--red)'}"></i></span><b class="n" style="font-size:20px;font-weight:400">${s.hits}</b></div>`).join('');
  $('resNote').textContent = endu == null ? '라운드를 2개 이상 하면 지구력(첫 라운드 대비 마지막 라운드 명중 비율)이 계산돼요.'
    : `지구력 ${endu}% · 마지막 라운드 명중이 첫 라운드의 ${endu}%예요. ${endu >= 95 ? '끝까지 페이스를 지켰어요!' : endu >= 80 ? '조금 지쳤지만 잘 버텼어요.' : '후반에 많이 지쳤어요. 휴식 때 호흡에 집중해 보세요.'}`;
  const rec = { ts: Date.now(), mode: G.mode, stage: G.practice ? -1 : sg.n, lv: [G.rule.lvHit, G.rule.lvAtk, G.rule.lvTime], sens: S.sens, stars, mins: +mins.toFixed(1), kcal, rounds: st.length, score: G.score, grade: gr, result: mt, hits, miss, acc: Math.round(acc * 100), react: react.length ? Math.round(avg(react) * 1000) : 0, thrown, dodge: dRate == null ? null : Math.round(dRate * 100), endu, downs, fin, perRound: st.map(s => s.hits) };
  if (G.src !== 'sim' || window.__ot3SaveSim) { const r = loadRecs(); r.push(rec); saveRecs(r.slice(-200)); }
  lastResult = `[원투 3D 복싱 결과] ${new Date().toLocaleString('ko-KR')}\n경기 결과 ${mt} (${md})\n등급 ${gr} · 점수 ${G.score}\n단계 ${sLbl} · ${st.length}라운드 × ${G.rule.roundSec}초${stars ? ' · 별 ' + starStr(stars) : ''}\n운동 시간 ${mins.toFixed(1)}분${kcal == null ? '' : ` · 추정 ${kcal}kcal`}\n정확도 ${Math.round(acc * 100)}% (명중 ${hits} / 놓침 ${miss})\n평균 반응속도 ${react.length ? avg(react).toFixed(2) + '초' : '-'}\n던진 펀치 ${thrown}${G.mode === 'camera' ? ` (분당 ${ppm})` : ''}\n피하기 성공률 ${dRate == null ? '-' : Math.round(dRate * 100) + '%'}\n다운 ${downs}회 · 필살기 ${fin}회\n라운드별 명중: ${st.map(s => s.hits).join(' → ')}${endu == null ? '' : `\n지구력 ${endu}%`}`;
  show('result');
  VO.say(m && m.win ? (sg.n >= 5 ? '챔피언 달성! 축하해!' : '훌륭해!') : '수고했어!', 1.1);
  renderStagePick();
  window.__ot3Last = rec;
}
$('bResCopy').onclick = () => copyText(lastResult);

/* =========================================================
   13. 시작
   ========================================================= */
resize();
requestAnimationFrame(frame);
(async () => {
  try {
    await loadWorld(p => { const el = $('bootBar'); if (el) el.style.width = Math.round(p * 100) + '%'; });
    opp.stance = S.stance;
    document.body.classList.add('ready');
  } catch (e) { $('bootMsg').textContent = '3D 모델을 불러오지 못했어요: ' + (e && e.message || e); }
})();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { /* 글꼴 적용 후 다시 그림 */ });

// 테스트용 (가상 관절 입력)
window.__ot3 = {
  G, T, S, camera, get opp() { return opp; }, M, zoneW, proj, activeT, fromS, toS, VIEW, get W() { return W; }, get H() { return H; },
  startTutSim(fn) { G.tutReq = true; this.startSim(fn); }, get tut() { return G.tut; },
  startSim(fn) { firstGesture(); G.mode = 'camera'; G.src = 'sim'; setView(W, H, 1280, 720); T.reset(); simFn = fn; startSession(); },
  setSettings(o) { Object.assign(S, o); }, setTier, forceGauge() { G.gauge = 99; addGauge(5); }, spawnAttack: () => spawnAttack(), spawnCombo: n => spawnCombo(n),
  get avatar() { return avatar; }, endFight: (m, w, d) => endFight(m, w, d || (m === 'DEC' ? decision() : undefined)), playerDown: () => startPlayerDown(), oppDown: f => startDown(1, !!f)
};
