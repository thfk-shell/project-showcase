// 카메라 → MediaPipe 포즈 → 떨림 보정 → 주먹 위치·속도 (몸 기준 좌표)
import { S, SENS_TH, MP_VER, MODEL_URL, clamp } from './config.js';

/* ---------- 포즈 엔진 ---------- */
export const PE = {
  lm: null, kind: null, lastTs: -1, ms: 0, delegate: '',
  async load(prog) {
    if (this.lm && this.kind === S.model) return;
    if (this.lm) { try { this.lm.close(); } catch (e) {} this.lm = null; }
    // 1순위: 저장소에 함께 올린 파일, 2순위: CDN
    const bases = [new URL('../vendor/mediapipe', import.meta.url).href, `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VER}`];
    let mod = null, base = null, err = null;
    prog('인식 엔진 불러오는 중', 0.05);
    for (const b of bases) { try { mod = await import(b + '/vision_bundle.mjs'); base = b; break; } catch (e) { err = e; } }
    if (!mod) throw new Error('인식 엔진을 불러오지 못했어요. 인터넷 연결을 확인하세요. (' + (err && err.message || '') + ')');
    prog('인식 엔진 준비 중', 0.12);
    const files = await mod.FilesetResolver.forVisionTasks(base + '/wasm');
    const buf = await fetchModel(MODEL_URL[S.model], p => prog('AI 모델 받는 중 ' + Math.round(p * 100) + '%', 0.15 + 0.75 * p));
    prog('AI 모델 켜는 중', 0.93);
    const opt = d => ({ baseOptions: { modelAssetBuffer: buf.slice(), delegate: d }, runningMode: 'VIDEO', numPoses: 2, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
    try { this.lm = await mod.PoseLandmarker.createFromOptions(files, opt('GPU')); this.delegate = 'GPU'; }
    catch (e) { this.lm = await mod.PoseLandmarker.createFromOptions(files, opt('CPU')); this.delegate = 'CPU'; }
    this.kind = S.model; prog('준비 완료', 1);
  },
  detect(v, tsMs) {
    if (!this.lm) return null;
    const ts = Math.max(tsMs, this.lastTs + 1); this.lastTs = ts;
    const a = performance.now();
    try {
      const r = this.lm.detectForVideo(v, ts); this.ms = this.ms * 0.8 + (performance.now() - a) * 0.2;
      if (r && r.landmarks) r.landmarks.world = r.worldLandmarks || null; // 3D(미터) 좌표를 함께 넘긴다
      return r && r.landmarks;
    } catch (e) { return null; }
  }
};
// 모델은 한 번 받으면 브라우저 캐시에 저장 → 다음부터 오프라인에서도 빠르게
async function fetchModel(url, onp) {
  let cache = null;
  try { cache = await caches.open('onetwo3d-model-v1'); const hit = await cache.match(url); if (hit) { onp(1); return new Uint8Array(await hit.arrayBuffer()); } } catch (e) { cache = null; }
  const r = await fetch(url, { mode: 'cors' }); if (!r.ok) throw new Error('AI 모델을 받지 못했어요 (' + r.status + ')');
  const total = +r.headers.get('content-length') || 0;
  let out;
  if (!r.body || !r.body.getReader) { out = new Uint8Array(await r.arrayBuffer()); }
  else {
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onp(total ? got / total : Math.min(0.95, got / 6e6)); }
    out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  }
  onp(1);
  if (cache) { try { await cache.put(url, new Response(out.slice(), { headers: { 'content-type': 'application/octet-stream' } })); } catch (e) {} }
  return out;
}

/* ---------- 영상 → 화면 좌표 (거울처럼 좌우 반전, cover 맞춤) ---------- */
export const VIEW = { W: 1280, H: 720, vw: 1280, vh: 720, sc: 1, ox: 0, oy: 0 };
export function setView(W, H, vw, vh) {
  Object.assign(VIEW, { W, H, vw, vh });
  const sc = Math.max(W / vw, H / vh); VIEW.sc = sc; VIEW.ox = (W - vw * sc) / 2; VIEW.oy = (H - vh * sc) / 2;
}
export const toS = (u, v) => ({ x: VIEW.ox + (1 - u) * VIEW.vw * VIEW.sc, y: VIEW.oy + v * VIEW.vw * VIEW.sc });
export const fromS = (x, y) => ({ u: 1 - (x - VIEW.ox) / (VIEW.vw * VIEW.sc), v: (y - VIEW.oy) / (VIEW.vw * VIEW.sc) });
export const lmS = l => toS(l.x, l.y * VIEW.vh / VIEW.vw);
export const vis = l => l.visibility == null ? 1 : l.visibility;

/* ---------- One Euro 필터 ---------- */
class OneEuro {
  constructor(minCut = 1.6, beta = 8, dCut = 1.2) { this.mc = minCut; this.b = beta; this.dc = dCut; this.reset(); }
  reset() { this.x = null; this.dx = 0; this.t = null; }
  static a(dt, c) { return 1 / (1 + 1 / (2 * Math.PI * c * dt)); }
  f(x, t) {
    if (this.x == null) { this.x = x; this.t = t; return x; }
    const dt = Math.max(1e-3, t - this.t); this.t = t;
    const dx = (x - this.x) / dt, ad = OneEuro.a(dt, this.dc); this.dx = ad * dx + (1 - ad) * this.dx;
    const a = OneEuro.a(dt, this.mc + this.b * Math.abs(this.dx)); this.x = a * x + (1 - a) * this.x; return this.x;
  }
}

/* ---------- 몸 추적 ---------- */
const IDX = { L: { sh: 11, el: 13, wr: 15, pk: 17, ix: 19 }, R: { sh: 12, el: 14, wr: 16, pk: 18, ix: 20 } };
const mkHand = () => ({ x3: { st: 'idle', hist: [] }, e3: null, lastEmit: -9, lost: 0, fu: new OneEuro(), fv: new OneEuro(), fz: new OneEuro(1.2, 4), vis: false, p: null, pp: null, e: null, z: null, speed: 0, peak: 0, ang: -Math.PI / 2, trail: [], cool: 0, uv: { x: 0, y: 0.45 }, puv: { x: 0, y: 0.45 }, reach: 0, dz: 0, ps: { st: 'idle' } });
export const T = {
  has: false, lastSeen: -9, lt: 0, S: 100, C: { x: 0, y: 0 }, N: { x: 0, y: 0 }, Nf: { x: 0, y: 0 }, lm: null, Scal: 0,
  h: { L: mkHand(), R: mkHand() }, onPunch: null, onReject: null, typeOf: null, wl: null, diag: { ev2: 0, ev3: 0, evLost: 0 },
  reset() { this.has = false; this.lt = 0; this.h = { L: mkHand(), R: mkHand() }; },
  lost(t) { if (this.has && t - this.lastSeen > 0.45) { this.has = false; this.h.L.vis = this.h.R.vis = false; } },
  update(poses, t) {
    if (!poses || !poses.length) { this.lost(t); return false; }
    let best = null, bs = -1e9;
    for (const lm of poses) {
      const a = lm[11], b = lm[12], n = lm[0]; if (!a || !b || !n) continue;
      if (vis(a) < 0.5 || vis(b) < 0.5) continue;
      const A = lmS(a), B = lmS(b);
      const s = Math.hypot(A.x - B.x, A.y - B.y), C = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
      let sc = s; if (this.has) sc -= 0.6 * Math.hypot(C.x - this.C.x, C.y - this.C.y);
      if (sc > bs) { bs = sc; best = { lm, s, C, N: lmS(n), wl: poses.world ? poses.world[poses.indexOf(lm)] : null }; }
    }
    if (!best || best.s < 10) { this.lost(t); return false; }
    const dt = this.lt ? clamp(t - this.lt, 0.001, 0.25) : 0.033; this.lt = t;
    if (!this.has) { this.S = best.s; this.C = { ...best.C }; this.N = { ...best.N }; this.Nf = { ...best.N }; }
    else {
      const k = 1 - Math.exp(-dt / 0.14), k2 = 1 - Math.exp(-dt / 0.045);
      this.S += (best.s - this.S) * k; this.C.x += (best.C.x - this.C.x) * k; this.C.y += (best.C.y - this.C.y) * k;
      this.N.x += (best.N.x - this.N.x) * k; this.N.y += (best.N.y - this.N.y) * k;
      this.Nf.x += (best.N.x - this.Nf.x) * k2; this.Nf.y += (best.N.y - this.Nf.y) * k2;
    }
    this.lm = best.lm; this.wl = best.wl || null; this.has = true; this.lastSeen = t;
    for (const side of ['L', 'R']) this.hand(side, best.lm, dt, t);
    return true;
  },
  hand(side, lm, dt, t) {
    const h = this.h[side], ix = IDX[side], w = lm[ix.wr], e = lm[ix.el], p = lm[ix.pk], i = lm[ix.ix];
    // 3D(미터) 팔 펴짐 판정은 손목이 흐릿해도 돌아간다 (AI가 몸 모양으로 손목 위치를 추정하기 때문)
    this.arm3(side, h, dt, t, lm);
    if (!w || vis(w) < 0.3) {
      // 정면으로 뻗는 펀치는 손목이 주먹에 가려 잠깐 사라진다 → 사라지기 직전 빠르게 뻗고 있었다면 스트레이트로 인정
      if (h.ps.st === 'out' && h.ps.peak >= SENS_TH[S.sens] * 0.8 && t - h.ps.t0 < 0.5) { this.diag.evLost++; this.emit(side, h, t, 'straight', true); }
      // 손목이 안 보이면 팔꿈치 방향으로 주먹 위치를 짐작해 둔다 (표적 맞힘 판정용)
      const sh = lm[ix.sh];
      if (e && sh && vis(e) > 0.3 && vis(sh) > 0.4) { const E = lmS(e), SP = lmS(sh), Sx = Math.max(this.S, 1); h.uv = { x: (E.x + (E.x - SP.x) * 0.85 - this.N.x) / Sx, y: (E.y + (E.y - SP.y) * 0.85 - this.N.y) / Sx }; }
      h.vis = false; h.speed = 0; h.peak *= Math.exp(-dt / 0.16); h.lost += dt; return;
    }
    h.lost = 0;
    const r = VIEW.vh / VIEW.vw;
    let cu = w.x, cvv = w.y * r;
    if (p && i && vis(p) > 0.3 && vis(i) > 0.3) { cu = (w.x + p.x + i.x) / 3; cvv = (w.y + p.y + i.y) * r / 3; }
    if (e && vis(e) > 0.3) { cu += (cu - e.x) * 0.16; cvv += (cvv - e.y * r) * 0.16; }
    const reset = !h.vis; h.vis = true;
    if (reset) { h.fu.reset(); h.fv.reset(); h.fz.reset(); h.trail.length = 0; }
    const fu = h.fu.f(cu, t), fv = h.fv.f(cvv, t), fz = h.fz.f(w.z || 0, t);
    const P = toS(fu, fv);
    h.pp = reset || !h.p ? P : h.p; h.p = P;
    if (e) h.e = lmS(e);
    const zpx = fz * VIEW.vw * VIEW.sc; if (reset || h.z == null) h.z = zpx;
    const vx = (P.x - h.pp.x) / dt, vy = (P.y - h.pp.y) / dt, vz = (zpx - h.z) / dt; h.z = zpx;
    const Sx = Math.max(this.S, 1);
    h.speed = Math.hypot(vx, vy, 0.5 * vz) / Sx;
    h.peak = Math.max(h.speed, h.peak * Math.exp(-dt / 0.16));
    h.puv = reset ? { x: (P.x - this.N.x) / Sx, y: (P.y - this.N.y) / Sx } : h.uv;
    h.uv = { x: (P.x - this.N.x) / Sx, y: (P.y - this.N.y) / Sx };
    if (h.e) h.ang = Math.atan2(P.y - h.e.y, P.x - h.e.x);
    h.trail.push({ x: P.x, y: P.y, t }); while (h.trail.length && t - h.trail[0].t > 0.16) h.trail.shift();
    // 팔 펴짐(도달 거리): 어깨→주먹 화면 거리 + 깊이(카메라 쪽으로 나온 정도)
    const sh = lm[ix.sh];
    if (sh) {
      const SP = lmS(sh);
      const dzr = ((fz - (sh.z || 0)) * VIEW.vw * VIEW.sc) / Sx; // 음수 = 카메라 쪽
      h.dz = dzr; h.reach = Math.hypot((P.x - SP.x) / Sx, (P.y - SP.y) / Sx, Math.min(0, dzr) * 0.9);
    }
    this.punchFSM(side, h, t, reset);
  },
  // 펀치 = 사건: 빨라지며 팔이 펴짐 → 최대로 뻗음 → 다시 접힘. 위치에 '대기만' 해서는 절대 생기지 않음
  punchFSM(side, h, t, reset) {
    const th = SENS_TH[S.sens], ps = h.ps;
    if (reset) { h.ps = { st: 'idle' }; h.prevR = h.reach; h.prevUV = { ...h.uv }; h.prevDz = h.dz; return; }
    const dr = h.reach - (h.prevR ?? h.reach);
    if (ps.st === 'idle') {
      if (h.speed > th * 0.55 && dr > 0.005) {
        h.ps = { st: 'out', t0: t, uv0: { ...(h.prevUV || h.uv) }, r0: h.prevR ?? h.reach, z0: h.prevDz ?? h.dz, peak: h.speed, best: { uv: { ...h.uv }, r: h.reach, dz: h.dz } };
      }
    } else if (ps.st === 'out') {
      ps.peak = Math.max(ps.peak, h.speed);
      if (h.reach >= ps.best.r) ps.best = { uv: { ...h.uv }, r: h.reach, dz: h.dz };
      // 경로 중 가장 멀리 간 지점도 기록 (훅·어퍼 방향 판단용)
      const du = h.uv.x - ps.uv0.x, dv = h.uv.y - ps.uv0.y;
      if (!ps.far || Math.hypot(du, dv) > Math.hypot(ps.far.x, ps.far.y)) ps.far = { x: du, y: dv };
      const el = t - ps.t0;
      if (el > 0.55 || (el > 0.06 && h.speed < ps.peak * 0.35) || h.reach < ps.best.r - 0.14) {
        const gain = ps.best.r - ps.r0, far = ps.far || { x: 0, y: 0 }, fd = Math.hypot(far.x, far.y);
        if (ps.peak >= th * 0.7 && (gain >= 0.16 || fd >= 0.42 || (ps.best.dz - ps.z0) <= -0.3)) {
          // 화면(거울) 기준: 훅 = 옆으로 크게 휘두름(깊이 변화 적음), 어퍼 = 아래→위로 크게, 나머지 = 곧게 뻗는 스트레이트
          const lateral = Math.abs(far.x), up = -far.y, depth = -(ps.best.dz - ps.z0);
          let type = 'straight';
          if (up > 0.78 && up > lateral * 1.3) type = 'upper';
          else if (lateral > 0.55 && lateral > Math.max(0, up) * 0.9 && depth < 0.45) type = 'hook';
          this.diag.ev2++; this.emit(side, h, t, type, false);
        } else { if (ps.peak >= th * 0.4) this.reject(side, h, t, ps.peak < th * 0.7 ? 'slow' : 'short'); h.ps = { st: 'recover', tr: t }; }
      }
    } else if (ps.st === 'recover') {
      if ((h.speed < th * 0.5 && t - ps.tr > 0.1) || t - ps.tr > 0.38) h.ps = { st: 'idle' };
    }
    h.prevR = h.reach; h.prevUV = { ...h.uv }; h.prevDz = h.dz;
  },
  emit(side, h, t, type, occluded, ov) {
    const ps = h.ps, th = SENS_TH[S.sens];
    // 2D·3D 두 판정이 같은 펀치를 두 번 세지 않도록
    if (t - h.lastEmit < 0.3) { if (!ov) h.ps = { st: 'recover', tr: t }; return; }
    h.lastEmit = t;
    const pk = ov ? ov.peak : ps.peak;
    const ev = { side, type, power: pk / th, weak: pk < th, uv: ov ? ov.uv : ps.best ? { ...ps.best.uv } : { ...h.uv }, uv0: ov ? ov.uv0 : ps.uv0 ? { ...ps.uv0 } : null, t, occluded, src: ov ? '3d' : '2d', ext: h.e3 ? h.e3.e : null };
    if (!ov) h.ps = { st: 'recover', tr: t }; else h.x3 = { st: 'recover', tr: t, hist: h.x3.hist };
    this.onPunch && this.onPunch(ev);
  },
  // 펀치처럼 움직였지만 기준에 못 미친 동작 (수련 화면에서 이유를 알려 주는 데 씀)
  reject(side, h, t, why) {
    if (t - h.lastEmit < 0.35 || t - (h.lastRej || -9) < 0.5) return;
    h.lastRej = t; this.onReject && this.onReject({ side, why, t });
  },
  // 3D 팔 펴짐: 어깨-손목 직선거리 ÷ (위팔+아래팔 길이). 가드 ≈ 0.5, 쭉 뻗으면 ≈ 0.9 이상
  arm3(side, h, dt, t, lm) {
    const W3 = this.wl; if (!W3) { h.e3 = null; return; }
    const ix = IDX[side], s3 = W3[ix.sh], e3 = W3[ix.el], w3 = W3[ix.wr];
    if (!s3 || !e3 || !w3 || vis(lm[ix.sh]) < 0.4 || vis(lm[ix.el]) < 0.2) { h.e3 = null; return; }
    const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    const up = d(s3, e3), fo = d(e3, w3), len = up + fo; if (len < 0.15) { h.e3 = null; return; }
    const ext = d(s3, w3) / len, rel = { x: w3.x - s3.x, y: w3.y - s3.y, z: w3.z - s3.z };
    const prev = h.e3; const ee = prev ? prev.e + (ext - prev.e) * (1 - Math.exp(-dt / 0.035)) : ext;
    let v = 0; if (prev) v = Math.hypot(rel.x - prev.rel.x, rel.y - prev.rel.y, rel.z - prev.rel.z) / Math.max(dt, 1e-3) / len;
    const de = prev ? (ee - prev.e) / Math.max(dt, 1e-3) : 0;
    h.e3 = { e: ee, v: prev ? prev.v * 0.4 + v * 0.6 : 0, de, rel, len, wvis: vis(lm[ix.wr]) };
    const X = h.x3, hist = X.hist; hist.push({ t, e: ee }); while (hist.length && t - hist[0].t > 0.4) hist.shift();
    const th3 = SENS_TH[S.sens] * 0.5; // 팔길이/초 (어깨너비 기준 문턱을 대략 환산)
    if (X.st === 'idle') {
      const emin = Math.min(...hist.map(o => o.e));
      if (ee - emin > 0.14 && de > 0.9) h.x3 = { st: 'out', t0: t, e0: emin, ep: ee, vp: h.e3.v, r0: { ...rel }, rp: { ...rel }, uv0: { ...h.uv }, uvp: { ...h.uv }, hist };
    } else if (X.st === 'out') {
      X.vp = Math.max(X.vp, h.e3.v);
      if (ee >= X.ep) { X.ep = ee; X.rp = { ...rel }; X.uvp = { ...h.uv }; }
      const el = t - X.t0;
      if (ee < X.ep - 0.06 || el > 0.5) {
        const dx = X.rp.x - X.r0.x, dy = X.rp.y - X.r0.y, dz = X.rp.z - X.r0.z;
        const gain = X.ep - X.e0, lat = Math.abs(dx);
        const valid = (gain >= 0.2 && X.ep >= 0.78) || (lat >= 0.22 && gain >= 0.1) || (-dy >= 0.25 && gain >= 0.1);
        if (valid) {
          let type = 'straight';
          if (-dy > 0.22 && -dy > lat * 1.1 && -dy > -dz * 0.9) type = 'upper';
          else if (lat > 0.2 && lat > -dz * 0.9 && lat > -dy) type = 'hook';
          this.diag.ev3++;
          this.emit(side, h, t, type, h.e3.wvis < 0.3, { peak: X.vp / th3 * SENS_TH[S.sens], uv: { ...X.uvp }, uv0: { ...X.uv0 } });
        } else { if (gain > 0.1) this.reject(side, h, t, X.ep < 0.7 ? 'short' : 'slow'); h.x3 = { st: 'recover', tr: t, hist }; }
      }
    } else if (X.st === 'recover') { if (t - X.tr > 0.25 && h.e3.de < 0.5) h.x3 = { st: 'idle', hist }; }
  }
};

// 선분과 점 거리 (몸 기준 좌표에서 사용)
export function segDist(a, b, x, y) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const k = l2 ? clamp(((x - a.x) * dx + (y - a.y) * dy) / l2, 0, 1) : 0;
  return Math.hypot(a.x + dx * k - x, a.y + dy * k - y);
}
