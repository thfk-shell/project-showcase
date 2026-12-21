// 마네킹 복서: IK(역운동학) + 스프링으로 코드만으로 복싱 동작을 만든다.
// 캐릭터 좌표계: 발 중앙이 원점, +Y 위, +Z 정면(카메라 쪽), +X 캐릭터의 왼쪽(화면 오른쪽)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, easeOut, easeIn, easeInOut } from './config.js';

const V = () => new THREE.Vector3();
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _t = V(), _p = V();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qr = new THREE.Quaternion();
const _eu = new THREE.Euler();

class Spring {
  constructor(k = 140, c = 11) { this.k = k; this.c = c; this.x = 0; this.v = 0; }
  kick(dv) { this.v += dv; }
  step(dt) { this.v += (-this.k * this.x - this.c * this.v) * dt; this.x += this.v * dt; return this.x; }
}
class Spring3 {
  constructor(k, c) { this.s = [new Spring(k, c), new Spring(k, c), new Spring(k, c)]; this.o = V(); }
  kick(x, y, z) { this.s[0].kick(x); this.s[1].kick(y); this.s[2].kick(z); }
  step(dt) { return this.o.set(this.s[0].step(dt), this.s[1].step(dt), this.s[2].step(dt)); }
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
    this.bones = Object.values(this.B);
    this.rest = this.bones.map(b => [b, b.quaternion.clone(), b.position.clone()]);
    // 손가락은 글러브 안에 숨도록 오므린다
    for (const [k, b] of Object.entries(this.B)) if (/Hand(Thumb|Index|Middle|Ring|Pinky)1$/.test(k)) b.scale.setScalar(0.35);
    // 기준 길이·자세
    const wp = n => this.B[n].getWorldPosition(V());
    this.restHead = wp('Head'); this.footY = wp('LeftFoot').y;
    const rq = n => this.B[n].getWorldQuaternion(new THREE.Quaternion());
    this.restFootQ = { L: rq('LeftFoot'), R: rq('RightFoot') };
    this.gloveRel = {};
    for (const s of ['L', 'R']) {
      const hq = rq(s === 'L' ? 'LeftHand' : 'RightHand');
      const want = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s === 'L' ? Math.PI / 2 : -Math.PI / 2);
      this.gloveRel[s] = hq.clone().invert().multiply(want);
    }
    const hipsQ = rq('Hips'); this.trunkRel = hipsQ.clone().invert();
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

    // 동작 상태
    this.t = 0; this.side = 1;            // side: 공격·피격 방향 계산용
    this.sp = { hy: new Spring(110, 8), hp: new Spring(110, 8), hr: new Spring(110, 8), sy: new Spring(90, 9), sp: new Spring(90, 9), sr: new Spring(90, 9), hx: new Spring(60, 9), hz: new Spring(60, 9) };
    this.hs = { L: new Spring3(80, 9), R: new Spring3(80, 9) };
    this.open = null; this.openW = 0;      // 빈틈 자세
    this.act = null;                       // 공격 동작
    this.block = 0; this.blockSide = 0;
    this.daze = 0;                         // 비틀거림 (체력 낮을 때)
    this.fall = null;                      // KO
    this.lunge = 0; this.glow = { L: 0, R: 0 };
    this.stance = 'orthodox';
    this.pose = { hips: V(), hr: new THREE.Euler(), sp: new THREE.Euler(), hd: new THREE.Euler(), L: V(), R: V(), pL: V(), pR: V(), fL: V(), fR: V() };
  }

  /* --- 외부에서 부르는 동작들 --- */
  // side: 화면 기준 -1(왼쪽)/+1(오른쪽), kind: jab|cross|hook|upper|finish
  setOpen(side, kind) { this.open = { side, kind, t: this.t }; }
  clearOpen() { if (this.open) this.open.end = this.t; }
  hit(kind, side, power = 1) {
    const k = clamp(power, 0.8, 2.6), s = this.sp;
    if (this.act && this.act.phase !== 'ret') this.act.cancel = true;
    if (kind === 'jab' || kind === 'cross') { s.hp.kick(-11 * k); s.sp.kick(-4 * k); s.hz.kick(-1.1 * k); s.hy.kick(side * 3 * k); s.hr.kick(-side * 2 * k); }
    else if (kind === 'hook') { s.hy.kick(-side * 17 * k); s.hr.kick(side * 7 * k); s.sy.kick(-side * 5 * k); s.hx.kick(-side * 0.9 * k); s.hp.kick(-3 * k); }
    else if (kind === 'upper') { s.hp.kick(-22 * k); s.sp.kick(-8 * k); s.hz.kick(-0.8 * k); }
    else { s.hp.kick(-30 * k); s.sp.kick(-15 * k); s.hz.kick(-3.2 * k); s.hy.kick(side * 10 * k); s.hr.kick(-side * 8 * k); }
    for (const h of ['L', 'R']) this.hs[h].kick((Math.random() - 0.5) * 2 * k, (Math.random() - 0.2) * 1.5 * k, -1.2 * k);
  }
  doBlock(side) { this.block = 1; this.blockSide = side; this.sp.hz.kick(-0.7); this.sp.hp.kick(-3); }
  // 공격: hand 'L'/'R'(캐릭터 손), type 'straight'|'hook', target=월드 좌표(카메라 앞), tele=예고 시간
  attack(hand, type, target, tele) {
    this.act = { hand, type, target: target.clone(), tele, t0: this.t, phase: 'tele', strike: 0.13, hold: 0.07, ret: 0.32, cancel: false };
    this.clearOpen();
    return this.act;
  }
  knockdown(side = 0) { this.fall = { t0: this.t, side, phase: 'fall', up: 0 }; this.act = null; this.clearOpen(); }
  getUp() { if (this.fall) { this.fall.phase = 'up'; this.fall.tu = this.t; } }

  /* --- 뼈 조작 도구 --- */
  rotWorld(bone, q) {
    bone.parent.getWorldQuaternion(_qp); bone.getWorldQuaternion(_q2);
    _q2.premultiply(q); bone.quaternion.copy(_qp.invert().multiply(_q2)); bone.updateMatrixWorld(true);
  }
  setWorldQ(bone, q) { bone.parent.getWorldQuaternion(_qp); bone.quaternion.copy(_qp.invert().multiply(q)); bone.updateMatrixWorld(true); }
  charQ(euler, w = 1) { // 캐릭터 좌표의 회전을 월드 회전으로
    _eu.set(euler.x * w, euler.y * w, euler.z * w, 'YXZ'); _q.setFromEuler(_eu);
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
  toW(v) { return v.clone().applyMatrix4(this.root.matrixWorld); }

  /* --- 매 프레임: 자세 계산 → 뼈에 적용 --- */
  update(dt) {
    this.t += dt; const t = this.t, P = this.pose, B = this.B;
    const ortho = this.stance === 'orthodox', lead = ortho ? 1 : -1; // 앞손 쪽 x 부호(캐릭터 +X=왼손)
    // 기본 가드 자세
    const bounce = Math.abs(Math.sin(t * Math.PI * 1.7)) * 0.022, sway = Math.sin(t * 0.95) * 0.025;
    const dz = this.daze;
    P.hips.set(sway + Math.sin(t * 2.3) * 0.03 * dz, -0.075 + bounce - 0.03 * dz, 0);
    P.hr.set(0, -0.22 * lead + Math.sin(t * 0.7) * 0.05, 0.03 * Math.sin(t * 0.95));
    P.sp.set(0.13 + 0.12 * dz, 0.05 * Math.sin(t * 0.6), Math.sin(t * 1.9) * 0.08 * dz);
    P.hd.set(0.1, 0, Math.sin(t * 2.1) * 0.12 * dz);
    const gb = bounce * 0.8 + Math.sin(t * 3.4) * 0.006;
    const lx = 0.10, rx = -0.12; // 왼손(+X) / 오른손(-X)
    P.L.set(lx, 1.43 + gb - 0.12 * dz, ortho ? 0.31 : 0.2);
    P.R.set(rx, 1.40 + gb - 0.12 * dz, ortho ? 0.2 : 0.31);
    P.fL.set(0.16, this.footY, ortho ? 0.15 : -0.15); P.fR.set(-0.17, this.footY, ortho ? -0.15 : 0.15);
    // 빈틈 자세 섞기
    let ow = 0;
    if (this.open) {
      const o = this.open, k = o.end != null ? 1 - clamp((t - o.end) / 0.16, 0, 1) : clamp((t - o.t) / 0.16, 0, 1);
      ow = easeOut(k); if (o.end != null && k <= 0) this.open = null;
      const hand = o.side > 0 ? P.L : P.R, sx = o.side; // 화면 오른쪽 = 캐릭터 왼손 쪽
      if (o.kind === 'jab' || o.kind === 'cross') { hand.lerp(_a.set(sx * 0.24, 1.1, 0.2), ow); P.hd.z += -sx * 0.18 * ow; P.hd.y += -sx * 0.12 * ow; }
      else if (o.kind === 'hook') { hand.lerp(_a.set(sx * 0.34, 1.02, 0.02), ow); P.hd.z += -sx * 0.3 * ow; P.sp.y += sx * 0.25 * ow; P.hips.x += -sx * 0.03 * ow; }
      else if (o.kind === 'upper') { P.L.lerp(_a.set(0.26, 1.52, 0.16), ow); P.R.lerp(_b.set(-0.26, 1.52, 0.16), ow); P.hd.x += -0.32 * ow; P.sp.x += -0.1 * ow; }
      else { P.L.lerp(_a.set(0.24, 1.0, 0.12), ow); P.R.lerp(_b.set(-0.24, 1.0, 0.12), ow); P.hd.x += 0.18 * ow; P.sp.x += 0.12 * ow; P.hd.z += Math.sin(t * 6) * 0.15 * ow; }
    }
    this.openW = ow;
    // 막기
    if (this.block > 0) { this.block = Math.max(0, this.block - dt * 3.5); const b = easeOut(this.block); P.L.lerp(_a.set(0.06, 1.55, 0.27), b); P.R.lerp(_b.set(-0.06, 1.55, 0.27), b); P.hd.x += 0.2 * b; }
    // 공격 동작
    this.lunge = 0; this.glow.L = this.glow.R = 0;
    if (this.act) {
      const A = this.act, k = t - A.t0, hand = A.hand === 'L' ? P.L : P.R, hx = A.hand === 'L' ? 1 : -1;
      const tl = A.target.clone();
      const wind = _a.set(hx * 0.22 + (A.type === 'hook' ? hx * 0.2 : 0), 1.38, -0.06);
      if (A.cancel) { this.act = null; }
      else if (k < A.tele) {
        A.phase = 'tele'; const f = easeOut(clamp(k / (A.tele * 0.6), 0, 1));
        hand.lerp(wind, f); P.sp.y += hx * 0.35 * f; P.hr.y += hx * 0.15 * f; P.hips.z -= 0.05 * f;
        this.glow[A.hand] = 0.4 + 0.6 * Math.abs(Math.sin(k * 14));
      } else if (k < A.tele + A.strike + A.hold) {
        A.phase = 'strike'; const f = easeIn(clamp((k - A.tele) / A.strike, 0, 1));
        this.lunge = 0.75 * easeOut(clamp((k - A.tele) / A.strike, 0, 1));
        tl.z -= this.lunge; // 앞으로 내딛는 만큼 보정
        if (A.type === 'hook') { const mid = _b.set(hx * 0.62, tl.y + 0.05, (tl.z + 0.2) * 0.5); hand.copy(wind).lerp(mid, Math.min(1, f * 1.6)).lerp(tl, Math.max(0, f * 1.6 - 0.6)); }
        else hand.copy(wind).lerp(tl, f);
        P.sp.y += hx * (0.35 - 0.8 * f); P.hr.y += hx * (0.15 - 0.4 * f); P.sp.x += 0.12 * f;
        this.glow[A.hand] = 1;
      } else if (k < A.tele + A.strike + A.hold + A.ret) {
        A.phase = 'ret'; const f = easeInOut(clamp((k - A.tele - A.strike - A.hold) / A.ret, 0, 1));
        this.lunge = 0.75 * (1 - f); tl.z -= this.lunge;
        const base = hand.clone(); hand.copy(tl).lerp(base, f); P.sp.y += hx * -0.45 * (1 - f);
      } else this.act = null;
    }
    // 스프링(맞았을 때 반응)
    const s = this.sp;
    P.hd.y += s.hy.step(dt) * 0.1; P.hd.x += s.hp.step(dt) * 0.1; P.hd.z += s.hr.step(dt) * 0.1;
    P.sp.y += s.sy.step(dt) * 0.1; P.sp.x += s.sp.step(dt) * 0.1; P.sp.z += s.sr.step(dt) * 0.1;
    const hxo = s.hx.step(dt) * 0.12, hzo = s.hz.step(dt) * 0.12; P.hips.x += hxo; P.hips.z += hzo;
    P.L.add(this.hs.L.step(dt).multiplyScalar(0.08)).add(_a.set(hxo, 0, hzo)); P.R.add(this.hs.R.step(dt).multiplyScalar(0.08)).add(_a.set(hxo, 0, hzo));
    // 몸 전체 위치·KO
    this.root.position.z = this.lunge; this.root.rotation.set(0, 0, 0);
    if (this.fall) {
      const F = this.fall; let a;
      if (F.phase === 'fall') { const k = t - F.t0; a = k < 0.75 ? easeIn(k / 0.75) * 1.5 : 1.5 - Math.abs(Math.sin((k - 0.75) * 9)) * 0.08 * Math.exp(-(k - 0.75) * 5); F.a = a; }
      else { const k = clamp((t - F.tu) / 1.1, 0, 1); a = (F.a || 1.5) * (1 - easeInOut(k)); if (k >= 1) this.fall = null; }
      this.root.rotation.x = -a; this.root.rotation.z = (this.fall ? F.side : 0) * a * 0.12; this.root.position.z -= Math.sin(a) * 0.15;
      const f = clamp(a / 1.5, 0, 1);
      P.L.lerp(_a.set(0.55, 1.75, -0.15), f); P.R.lerp(_b.set(-0.55, 1.75, -0.15), f); P.hd.x += -0.5 * f; P.sp.x += -0.2 * f;
    }
    this.root.updateMatrixWorld(true);
    this.apply();
  }

  apply() {
    const P = this.pose, B = this.B;
    for (const [b, q, p] of this.rest) { b.quaternion.copy(q); b.position.copy(p); }
    B.Hips.position.x += P.hips.x * 100; B.Hips.position.y += P.hips.y * 100; B.Hips.position.z += P.hips.z * 100;
    this.model.updateMatrixWorld(true);
    this.rotWorld(B.Hips, this.charQ(P.hr));
    for (const [n, w] of [['Spine', 0.35], ['Spine1', 0.35], ['Spine2', 0.3]]) this.rotWorld(B[n], this.charQ(P.sp, w));
    this.rotWorld(B.Neck, this.charQ(P.hd, 0.4)); this.rotWorld(B.Head, this.charQ(P.hd, 0.6));
    // 다리
    this.root.getWorldQuaternion(_qr);
    for (const s of ['L', 'R']) {
      const pre = s === 'L' ? 'Left' : 'Right', f = s === 'L' ? P.fL : P.fR;
      const pole = this.toW(_e.set(f.x * 1.6, 0.55, f.z + 1.0));
      this.ik(B[pre + 'UpLeg'], B[pre + 'Leg'], B[pre + 'Foot'], this.toW(f), pole);
      this.setWorldQ(B[pre + 'Foot'], _q.copy(_qr).multiply(this.restFootQ[s]));
    }
    // 팔
    for (const s of ['L', 'R']) {
      const pre = s === 'L' ? 'Left' : 'Right', h = s === 'L' ? P.L : P.R, sx = s === 'L' ? 1 : -1;
      const pole = this.toW(_e.set(sx * 0.55, 0.85, h.z * 0.4 - 0.15));
      this.ik(B[pre + 'Arm'], B[pre + 'ForeArm'], B[pre + 'Hand'], this.toW(h), pole);
    }
    // 글러브·트렁크 따라붙이기
    for (const s of ['L', 'R']) {
      const hand = B[s === 'L' ? 'LeftHand' : 'RightHand'], g = this.glove[s];
      hand.getWorldPosition(_a); hand.getWorldQuaternion(_q);
      _q.multiply(this.gloveRel[s]);
      _b.set(0, 0, 0.06).applyQuaternion(_q);
      const inv = this.root.getWorldQuaternion(_qr).invert();
      g.position.copy(this.root.worldToLocal(_a.add(_b))); g.quaternion.copy(inv.multiply(_q));
      const m = g.userData.mat, gl = this.glow[s];
      m.emissive.setRGB(gl * 1.0, gl * 0.45, gl * 0.05);
    }
    B.Hips.getWorldPosition(_a); B.Hips.getWorldQuaternion(_q); _q.multiply(this.trunkRel);
    _b.set(0, -0.05, 0).applyQuaternion(_q);
    this.trunks.position.copy(this.root.worldToLocal(_a.add(_b))); this.trunks.quaternion.copy(this.root.getWorldQuaternion(_qr).invert().multiply(_q));
    this.shadow.position.x = this.root.position.x; this.shadow.position.z = this.root.position.z - 0.02;
  }
  headWorld(out = V()) { return this.B.Head.getWorldPosition(out).add(_a.set(0, 0.09, 0.03)); }
}
