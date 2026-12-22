// 마네킹 복서: Mixamo 모션캡처(실제 사람 동작)를 바탕으로 깔고,
// 게임에 필요한 부분(빈틈 자세·공격 조준·맞았을 때 흔들림)만 IK와 스프링으로 덧입힌다.
// 캐릭터 좌표계: 발 중앙이 원점, +Y 위, +Z 정면(카메라 쪽), +X 캐릭터의 왼쪽(화면 오른쪽)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, easeOut, easeIn, easeInOut } from './config.js';

const V = () => new THREE.Vector3();
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _t = V(), _p = V();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qr = new THREE.Quaternion();
const _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion();
const _eu = new THREE.Euler();
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

class Spring {
  constructor(k = 140, c = 11) { this.k = k; this.c = c; this.x = 0; this.v = 0; }
  kick(dv) { this.v += dv; }
  step(dt) { this.v += (-this.k * this.x - this.c * this.v) * dt; this.x += this.v * dt; return this.x; }
}

/* ---------- 권투 글러브 (코드로 만든 메시) ---------- */
export function makeGlove(color, side, scale = 1) {
  // 로컬 +Z = 주먹 방향, +Y = 손등
  const main = new THREE.SphereGeometry(1, 28, 18); main.scale(0.074, 0.066, 0.092);
  const knuck = new THREE.SphereGeometry(1, 20, 12); knuck.scale(0.07, 0.06, 0.05); knuck.translate(0, 0.008, 0.045);
  const thumb = new THREE.SphereGeometry(1, 16, 10); thumb.scale(0.026, 0.026, 0.056); thumb.rotateY(side * 0.25); thumb.translate(side * 0.06, -0.018, 0.008);
  const body = mergeGeometries([main, knuck, thumb].map(g => { g.deleteAttribute('uv'); return g; }));
  const cuffG = new THREE.CylinderGeometry(0.05, 0.058, 0.09, 22, 1, true); cuffG.rotateX(Math.PI / 2); cuffG.translate(0, -0.004, -0.098);
  const bandG = new THREE.CylinderGeometry(0.0605, 0.0605, 0.018, 22, 1, true); bandG.rotateX(Math.PI / 2); bandG.translate(0, -0.004, -0.083);
  const c = new THREE.Color(color);
  const mat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.32, metalness: 0.05, emissive: new THREE.Color(0x000000) });
  const cuffMat = new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(0.7), roughness: 0.5, side: THREE.DoubleSide });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.6, side: THREE.DoubleSide });
  const capG = new THREE.CircleGeometry(0.05, 22); capG.rotateY(Math.PI); capG.translate(0, -0.004, -0.143);
  const capMat = new THREE.MeshStandardMaterial({ color: 0x15161c, roughness: 0.9 });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(body, mat), new THREE.Mesh(cuffG, cuffMat), new THREE.Mesh(bandG, bandMat), new THREE.Mesh(capG, capMat));
  g.scale.setScalar(scale); g.userData.mat = mat;
  return g;
}

// 좌우 반전 동작은 상체만 쓴다 (발 위치가 갑자기 바뀌어 미끄러지는 것 방지)
const UPPER = /Spine|Neck|Head|Shoulder|Arm|Hand/;
function upperOnly(clip) { const c = clip.clone(); c.tracks = c.tracks.filter(t => UPPER.test(t.name.split('.')[0])); c.name = clip.name; return c; }

/* ---------- 복서 ---------- */
export class Boxer {
  constructor(gltf, o = {}) {
    this.root = new THREE.Group();
    this.model = gltf.scene; this.root.add(this.model);
    this.B = {}; this.meshes = [];
    this.model.traverse(n => {
      if (n.isBone) this.B[n.name.replace(/^mixamorig:?/, '')] = n;
      if (n.isSkinnedMesh) {
        n.frustumCulled = false; this.meshes.push(n);
        const joints = /Joint/i.test(n.name);
        n.material = new THREE.MeshStandardMaterial({ color: joints ? (o.joint || 0x1b1f29) : (o.body || 0xb9c3d4), roughness: joints ? 0.45 : 0.62, metalness: joints ? 0.2 : 0.0 });
      }
    });
    this.root.updateMatrixWorld(true);
    // 손가락은 글러브 안에 숨도록 오므린다
    for (const [k, b] of Object.entries(this.B)) if (/Hand(Thumb|Index|Middle|Ring|Pinky)1$/.test(k)) b.scale.setScalar(0.35);
    const rq = n => this.B[n].getWorldQuaternion(new THREE.Quaternion());
    this.gloveRel = {};
    for (const s of ['L', 'R']) {
      const hq = rq(s === 'L' ? 'LeftHand' : 'RightHand');
      const want = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s === 'L' ? Math.PI / 2 : -Math.PI / 2);
      this.gloveRel[s] = hq.clone().invert().multiply(want);
    }
    this.trunkRel = rq('Hips').invert();
    // 글러브·트렁크
    this.glove = { L: makeGlove(o.glove || 0x1d5cff, -1, 1.12), R: makeGlove(o.glove || 0x1d5cff, 1, 1.12) };
    this.root.add(this.glove.L, this.glove.R);
    const tr = new THREE.Group();
    const shorts = new THREE.CylinderGeometry(0.168, 0.19, 0.26, 26, 1, true);
    const trMat = new THREE.MeshStandardMaterial({ color: o.trunks || 0x1b3fa8, roughness: 0.4, metalness: 0.1, side: THREE.DoubleSide });
    tr.add(new THREE.Mesh(shorts, trMat));
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 26, 1, true), new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.5, side: THREE.DoubleSide })); belt.position.y = 0.12; tr.add(belt);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.192, 0.192, 0.03, 26, 1, true, -0.15, 0.3), new THREE.MeshStandardMaterial({ color: o.stripe || 0xffc83d, side: THREE.DoubleSide }));
    stripe.position.y = -0.11; tr.add(stripe);
    this.trunks = tr; this.root.add(tr);
    // 그림자
    const sc = document.createElement('canvas'); sc.width = sc.height = 128; const sg = sc.getContext('2d');
    const rg = sg.createRadialGradient(64, 64, 4, 64, 64, 62); rg.addColorStop(0, 'rgba(0,0,0,.65)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = rg; sg.fillRect(0, 0, 128, 128);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = 0.005;

    // 모션캡처 동작
    this.clips = {}; this.meta = {};
    for (const a of gltf.animations) { this.clips[a.name] = /_m$/.test(a.name) ? upperOnly(a) : a; this.meta[a.name] = a.userData || {}; }
    this.mixer = new THREE.AnimationMixer(this.model);
    this.acts = {};
    this.base = { n: 'idle', t: Math.random() * 2, sp: 1 };
    this.lay = [];               // 위에 겹치는 동작들 (새 것이 위)
    this.off = V();              // 몸 전체 위치 보정 (KO 후 일어날 때 등)
    this.home = V();             // 링 위 기준 위치 (root.rotation.y 방향이 정면)

    // 게임 상태
    this.t = 0;
    this.sp = { hy: new Spring(110, 8), hp: new Spring(110, 8), hr: new Spring(110, 8), sy: new Spring(90, 9), sp: new Spring(90, 9), hx: new Spring(60, 9), hz: new Spring(60, 9) };
    this.open = null; this.openW = 0;      // 빈틈 자세
    this.act = null;                       // 공격 동작
    this.block = 0;
    this.daze = 0;                         // 비틀거림 (체력 낮을 때)
    this.fall = null;                      // 다운
    this.lunge = 0; this.glow = { L: 0, R: 0 };
    this.stance = 'orthodox'; this.mode = null;
    this.update(0);
  }

  // 단계마다 다른 상대: 글러브·트렁크·줄무늬 색
  setColors(o) {
    if (!o) return;
    for (const sd of ['L', 'R']) { const g = this.glove[sd]; g.userData.mat.color.setHex(o.glove); g.children[1].material.color.setHex(o.glove).multiplyScalar(0.7); }
    this.trunks.children[0].material.color.setHex(o.trunks); this.trunks.children[2].material.color.setHex(o.stripe);
  }
  /* --- 동작 겹치기 --- */
  action(n) {
    if (!this.acts[n]) { const a = this.mixer.clipAction(this.clips[n]); a.setLoop(THREE.LoopRepeat, Infinity); a.play(); a.enabled = false; this.acts[n] = a; }
    return this.acts[n];
  }
  dur(n) { return this.clips[n] ? this.clips[n].duration : 1; }
  imp(n, hand) { const m = this.meta[n]; return m && m.imp && m.imp[hand] ? m.imp[hand].t : 0.4; }
  play(n, o = {}) {
    if (!this.clips[n]) return null;
    const d = this.dur(n);
    let L = this.lay.find(x => x.n === n);
    for (const x of this.lay) if (x !== L) x.out = true;
    if (!L) { L = { n, w: 0 }; this.lay.push(L); } else { this.lay.splice(this.lay.indexOf(L), 1); this.lay.push(L); }
    Object.assign(L, { t: o.t0 || 0, t0: o.t0 || 0, t1: Math.min(d - 1 / 60, o.t1 ?? d), sp: o.sp ?? 1, wMax: o.w ?? 1, fi: o.fi ?? 0.12, fo: o.fo ?? 0.25, hold: !!o.hold, loop: !!o.loop, out: false, done: false, onEnd: o.onEnd || null });
    return L;
  }
  stopLayers(fo = 0.3) { for (const L of this.lay) { L.out = true; L.fo = fo; } }
  layer(n) { return this.lay.find(x => x.n === n && !x.out); }
  updLayers(dt) {
    this.base.t = (this.base.t + dt * this.base.sp) % this.dur(this.base.n);
    for (const L of this.lay) {
      L.t += dt * L.sp;
      if (L.t >= L.t1) {
        if (L.loop) L.t = L.t0 + (L.t - L.t1);
        else { L.t = L.t1; if (!L.done) { L.done = true; if (!L.hold) L.out = true; const f = L.onEnd; L.onEnd = null; f && f(L); } }
      }
      L.w = L.out ? L.w - dt / L.fo * L.wMax : Math.min(L.wMax, L.w + (L.fi > 0 ? dt / L.fi * L.wMax : 1));
    }
    this.lay = this.lay.filter(L => !(L.out && L.w <= 0));
    for (const a of Object.values(this.acts)) a.enabled = false;
    let rem = 1;
    for (let i = this.lay.length - 1; i >= 0; i--) {
      const L = this.lay[i], w = Math.min(rem, Math.max(0, L.w)); rem -= w;
      const a = this.action(L.n); a.enabled = true; a.time = L.t; a.setEffectiveWeight(w);
    }
    const b = this.action(this.base.n); b.enabled = true; b.time = this.base.t; b.setEffectiveWeight(Math.max(0.0001, rem));
    this.mixer.update(0);
  }

  /* --- 외부에서 부르는 동작들 --- */
  // side: 화면 기준 -1(왼쪽)/+1(오른쪽), kind: jab|cross|hook|upper|finish
  setOpen(side, kind) { this.open = { side, kind, t: this.t }; }
  clearOpen() { if (this.open && this.open.end == null) this.open.end = this.t; }
  hit(kind, side, power = 1) {
    const k = clamp(power, 0.8, 2.6), s = this.sp, big = power >= 1.7;
    if (this.act && this.act.phase !== 'ret') this.act.cancel = true;
    if (kind === 'jab' || kind === 'cross') { s.hp.kick(-7 * k); s.sp.kick(-3 * k); s.hz.kick(-0.8 * k); s.hy.kick(side * 3 * k); s.hr.kick(-side * 2 * k); }
    else if (kind === 'hook') { s.hy.kick(-side * 14 * k); s.hr.kick(side * 6 * k); s.sy.kick(-side * 4 * k); s.hx.kick(-side * 0.7 * k); }
    else if (kind === 'upper') { s.hp.kick(-16 * k); s.sp.kick(-6 * k); s.hz.kick(-0.6 * k); }
    else { s.hp.kick(-20 * k); s.sp.kick(-10 * k); s.hz.kick(-2 * k); s.hy.kick(side * 8 * k); s.hr.kick(-side * 6 * k); }
    if (this.fall) return;
    if (kind === 'upper') this.play('hit_upper', { t0: 0.08, t1: big ? 1.0 : 0.85, sp: 1.3, w: big ? 1 : 0.8, fi: 0.05, fo: 0.35 });
    else if (kind === 'finish') this.play('hit_upper', { t0: 0.08, t1: 1.15, sp: 1.05, w: 1, fi: 0.04, fo: 0.45 });
    else this.play(side > 0 ? 'hit_head' : 'hit_head_m', { t0: 0.14, t1: big ? 0.95 : 0.72, sp: 1.35, w: big ? 1 : kind === 'hook' ? 0.8 : 0.62, fi: 0.05, fo: 0.3 });
  }
  doBlock(side) {
    this.block = 1; this.sp.hz.kick(-0.5); this.sp.hp.kick(-2);
    if (!this.fall && !this.act) this.play(side > 0 ? 'block' : 'block_m', { t0: 0.05, t1: 0.42, sp: 1.5, w: 0.9, fi: 0.06, fo: 0.3 });
  }
  // 공격: hand 'L'/'R'(캐릭터 손), type 'straight'|'hook', target=월드 좌표(카메라 앞), tele=예고 시간
  attack(hand, type, target, tele) {
    const clip = type === 'hook' ? (hand === 'L' ? 'hook' : 'hook_m') : (hand === 'L' ? 'jab' : 'jab_m');
    this.act = { hand, type, clip, imp: this.imp(clip, hand), target: target.clone(), tele, t0: this.t, phase: 'tele', strike: 0.22, cancel: false, L: null };
    this.clearOpen();
    return this.act;
  }
  knockdown(side = 0) {
    this.act = null; this.clearOpen();
    this.fall = { t0: this.t, side, phase: 'fall' };
    this.play('ko', { t0: 0.72, hold: true, fi: 0.07, sp: 1.08 });
  }
  getUp() {
    if (!this.fall) return;
    const end = this.meta.ko && this.meta.ko.endOff || [0, 0, 0];
    // 쓰러진 자리에서 그대로 일어나고, 일어나는 동안 천천히 원래 자리로
    this.off.set(end[0], 0, end[2]);
    this.fall.phase = 'up'; this.fall.tu = this.t; this.fall.off0 = this.off.clone();
    this.play('getup', { t0: 0, fi: 0.3, fo: 0.45, sp: 1.05, onEnd: () => { this.fall = null; } });
  }
  isDown() { return !!this.fall; }
  setMode(m) {
    this.mode = m; this.act = null; this.clearOpen();
    if (m === 'victory') this.play('victory', { t0: 0.3, t1: 3.9, loop: true, fi: 0.4 });
    else if (m === 'defeat') this.play('defeat', { hold: true, fi: 0.5, sp: 0.9 });
    else if (m === 'ko') { this.fall = { t0: this.t, phase: 'fall' }; this.play('ko', { t0: 4.6, hold: true, fi: 0.01 }); }
    else if (m === null) { this.fall = null; this.off.set(0, 0, 0); this.stopLayers(0.2); }
  }

  /* --- 뼈 조작 도구 --- */
  rotWorld(bone, q) {
    bone.parent.getWorldQuaternion(_qp); bone.getWorldQuaternion(_q2);
    _q2.premultiply(q); bone.quaternion.copy(_qp.invert().multiply(_q2)); bone.updateMatrixWorld(true);
  }
  charQ(x, y, z, w = 1) { // 캐릭터 좌표의 회전을 월드 회전으로
    _eu.set(x * w, y * w, z * w, 'YXZ'); _q.setFromEuler(_eu);
    this.root.getWorldQuaternion(_qr); return _q.premultiply(_qr).multiply(_qr.clone().invert());
  }
  aim(bone, child, target) {
    bone.getWorldPosition(_a); child.getWorldPosition(_b);
    _c.subVectors(_b, _a).normalize(); _d.subVectors(target, _a).normalize();
    if (_c.lengthSq() < 1e-8 || _d.lengthSq() < 1e-8) return;
    this.rotWorld(bone, _q.setFromUnitVectors(_c, _d));
  }
  ik(up, lo, end, target, pole) {
    up.getWorldPosition(_a); lo.getWorldPosition(_b); end.getWorldPosition(_c);
    const l1 = _a.distanceTo(_b), l2 = _b.distanceTo(_c);
    _t.subVectors(target, _a); let d = _t.length(); const dir = _t.normalize();
    d = clamp(d, Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.999);
    const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
    _p.subVectors(pole, _a); _p.addScaledVector(dir, -_p.dot(dir));
    if (_p.lengthSq() < 1e-8) _p.set(0, -1, 0); _p.normalize();
    _e.copy(_a).addScaledVector(dir, l1 * cosA).addScaledVector(_p, l1 * sinA);
    const tgt = _d.copy(_a).addScaledVector(dir, d).clone(), elbow = _e.clone();
    this.aim(up, lo, elbow); this.aim(lo, end, tgt);
  }
  // 모션캡처 팔 자세와 IK 팔 자세를 w 만큼 섞는다
  armTo(s, targetW, w) {
    if (w <= 0.002) return;
    const B = this.B, pre = s === 'L' ? 'Left' : 'Right', sx = s === 'L' ? 1 : -1;
    const up = B[pre + 'Arm'], lo = B[pre + 'ForeArm'], end = B[pre + 'Hand'];
    _q3.copy(up.quaternion); _q4.copy(lo.quaternion);
    const pole = this.toW(_b.set(sx * 0.6, 0.7, -0.35));
    this.ik(up, lo, end, targetW, pole);
    up.quaternion.copy(_q.copy(_q3).slerp(up.quaternion, clamp(w, 0, 1)));
    lo.quaternion.copy(_q.copy(_q4).slerp(lo.quaternion, clamp(w, 0, 1)));
    up.updateMatrixWorld(true);
  }
  toW(v) { return v.clone().applyMatrix4(this.root.matrixWorld); }
  headLocal(out = V()) { return this.root.worldToLocal(this.B.Head.getWorldPosition(out)); }

  /* --- 매 프레임 --- */
  update(dt) {
    this.t += dt; const t = this.t, B = this.B;
    this.base.sp = 1 - 0.25 * this.daze;
    // 1) 공격 진행 (모캡 동작 시작 시점 결정)
    let armW = { L: 0, R: 0 }, armT = { L: null, R: null };
    let twist = 0, lean = 0, lungeT = 0;
    this.glow.L = this.glow.R = 0;
    const A = this.act;
    if (A) {
      const k = t - A.t0, hx = A.hand === 'L' ? 1 : -1;
      if (A.cancel) { this.act = null; if (A.L) A.L.out = true; }
      else if (k < A.tele) {
        A.phase = 'tele'; const f = easeOut(clamp(k / (A.tele * 0.55), 0, 1));
        // 예고: 주먹을 뒤로 당기며 어깨를 비튼다 (번쩍이는 글러브)
        armW[A.hand] = 0.65 * f; armT[A.hand] = 'wind';
        twist = hx * 0.32 * f; lean = 0.06 * f;
        this.glow[A.hand] = 0.4 + 0.6 * Math.abs(Math.sin(k * 14));
      } else {
        const kk = k - A.tele;
        if (!A.L) A.L = this.play(A.clip, { t0: Math.max(0, A.imp - A.strike), t1: Math.min(this.dur(A.clip), A.imp + 0.55), sp: 1, fi: 0.06, fo: 0.3 });
        if (kk < A.strike + 0.07) {
          A.phase = 'strike'; const f = clamp(kk / A.strike, 0, 1);
          lungeT = 0.6 * easeOut(f); armW[A.hand] = 0.92 * smooth(f * 1.15); armT[A.hand] = 'target';
          twist = hx * 0.32 * (1 - f); this.glow[A.hand] = 1;
        } else if (kk < A.strike + 0.5) {
          A.phase = 'ret'; const f = easeInOut(clamp((kk - A.strike - 0.07) / 0.4, 0, 1));
          lungeT = 0.6 * (1 - f); armW[A.hand] = 0.92 * (1 - smooth(f * 1.6)); armT[A.hand] = 'target';
        } else { this.act = null; }
      }
    }
    // 2) 모캡 적용
    this.updLayers(dt);
    // 3) 몸 전체 위치 (KO 후 일어날 때 원래 자리로 · 맞고 밀림 · 공격 때 내딛기)
    const s = this.sp;
    if (this.fall && this.fall.phase === 'up') { const g = this.layer('getup'); const f = g ? clamp((g.t - g.t0) / (g.t1 - g.t0), 0, 1) : 1; this.off.copy(this.fall.off0).multiplyScalar(1 - easeInOut(f)); }
    else if (!this.fall && this.mode == null) this.off.multiplyScalar(Math.exp(-dt * 2));
    const hxo = s.hx.step(dt) * 0.12, hzo = s.hz.step(dt) * 0.12;
    this.lunge += (lungeT - this.lunge) * (1 - Math.exp(-dt * 30));
    this.model.position.set(this.off.x + hxo, 0, this.off.z + hzo);
    const ry = this.root.rotation.y; this.root.position.set(this.home.x + Math.sin(ry) * this.lunge, this.home.y, this.home.z + Math.cos(ry) * this.lunge);
    this.root.updateMatrixWorld(true);
    // 4) 덧입히는 회전 (스프링·비틀거림·빈틈 자세)
    const hy = s.hy.step(dt) * 0.1, hp = s.hp.step(dt) * 0.1, hr = s.hr.step(dt) * 0.1, sy = s.sy.step(dt) * 0.1, sp2 = s.sp.step(dt) * 0.1;
    const dz = this.daze;
    let ow = 0, hdx = 0, hdy = 0, hdz = 0, spx = 0, spy = 0;
    if (this.open) {
      const o = this.open, k = o.end != null ? 1 - clamp((t - o.end) / 0.16, 0, 1) : clamp((t - o.t) / 0.16, 0, 1);
      ow = easeOut(k); if (o.end != null && k <= 0) this.open = null;
      const sx = o.side;
      if (o.kind === 'jab' || o.kind === 'cross') { hdz = -sx * 0.16 * ow; hdy = -sx * 0.1 * ow; }
      else if (o.kind === 'hook') { hdz = -sx * 0.26 * ow; spy = sx * 0.22 * ow; }
      else if (o.kind === 'upper') { hdx = -0.3 * ow; spx = -0.12 * ow; }
      else { hdx = 0.16 * ow; spx = 0.1 * ow; hdz = Math.sin(t * 6) * 0.14 * ow; }
    }
    this.openW = ow;
    const wob = Math.sin(t * 2.1) * 0.12 * dz;
    if (!this.fall) {
      this.rotWorld(B.Spine1, this.charQ(spx + sp2 + lean, spy + sy + twist * 0.5, Math.sin(t * 1.9) * 0.06 * dz));
      this.rotWorld(B.Spine2, this.charQ(0, twist * 0.5, 0));
      this.rotWorld(B.Neck, this.charQ(hdx + hp, hdy + hy, hdz + hr + wob, 0.45));
      this.rotWorld(B.Head, this.charQ(hdx + hp, hdy + hy, hdz + hr + wob, 0.55));
    } else this.rotWorld(B.Head, this.charQ(hp, hy, hr, 0.5));
    // 5) 팔: 빈틈 자세 / 공격 조준
    if (!this.fall) {
      const H = this.headLocal(_t.set(0, 0, 0)).clone();
      for (const sd of ['L', 'R']) {
        const sx = sd === 'L' ? 1 : -1;
        let w = armW[sd], tgt = null;
        if (armT[sd] === 'wind') tgt = this.toW(_a.set(sx * 0.3, H.y - 0.22, H.z - 0.25));
        else if (armT[sd] === 'target' && A) tgt = A.target;
        if (ow > 0 && w < ow) {
          const o = this.open, side = o.side > 0 ? 'L' : 'R';
          let p = null;
          if (o.kind === 'jab' || o.kind === 'cross') { if (sd === side) p = _a.set(sx * 0.24, H.y - 0.42, H.z + 0.08); }
          else if (o.kind === 'hook') { if (sd === side) p = _a.set(sx * 0.36, H.y - 0.5, H.z - 0.08); }
          else if (o.kind === 'upper') p = _a.set(sx * 0.1, H.y + 0.02, H.z + 0.16);
          else p = _a.set(sx * 0.24, H.y - 0.6, H.z + 0.05);
          if (p) { tgt = this.toW(p); w = ow * 0.92; }
        }
        if (this.block > 0 && !tgt) { const b = easeOut(this.block); tgt = this.toW(_a.set(sx * 0.07, H.y - 0.02, H.z + 0.2)); w = b * 0.6; }
        if (tgt) this.armTo(sd, tgt, w);
      }
    }
    if (this.block > 0) this.block = Math.max(0, this.block - dt * 3.5);
    // 6) 글러브·트렁크·그림자 따라붙이기
    this.root.getWorldQuaternion(_qr); const inv = _qr.clone().invert();
    for (const sd of ['L', 'R']) {
      const hand = B[sd === 'L' ? 'LeftHand' : 'RightHand'], g = this.glove[sd];
      hand.getWorldPosition(_a); hand.getWorldQuaternion(_q);
      _q.multiply(this.gloveRel[sd]);
      _b.set(0, 0, 0.06).applyQuaternion(_q);
      g.position.copy(this.root.worldToLocal(_a.add(_b))); g.quaternion.copy(inv).multiply(_q);
      const m = g.userData.mat, gl = this.glow[sd];
      m.emissive.setRGB(gl * 1.0, gl * 0.45, gl * 0.05);
    }
    B.Hips.getWorldPosition(_a); B.Hips.getWorldQuaternion(_q); _q.multiply(this.trunkRel);
    _b.set(0, -0.05, 0).applyQuaternion(_q);
    this.trunks.position.copy(this.root.worldToLocal(_a.add(_b))); this.trunks.quaternion.copy(inv).multiply(_q);
    B.Hips.getWorldPosition(_a); this.shadow.position.set(_a.x, 0.005, _a.z - 0.02);
  }
  headWorld(out = V()) { return this.B.Head.getWorldPosition(out).add(_a.set(0, 0.09, 0.03)); }
}
