// 연출: 후처리 셰이더(임팩트 프레임·색수차·줌블러·집중선·레터박스) + 3D 파편·충격파
import * as THREE from 'three';
import { rand, clamp } from './config.js';

/* ---------- 후처리 (한 번의 전체화면 패스로 모두 처리 → 모바일에서도 가볍게) ---------- */
export class Post {
  constructor(renderer, msaa) {
    this.r = renderer;
    const half = renderer.capabilities.isWebGL2;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: msaa && half ? 4 : 0, depthBuffer: true });
    this.u = {
      tScene: { value: this.rt.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 },
      uChroma: { value: 0 }, uZoom: { value: 0 }, uSpeed: { value: 0 }, uInvert: { value: 0 }, uDesat: { value: 0 },
      uVig: { value: 0.55 }, uLetter: { value: 0 }, uRed: { value: 0 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color(1, 1, 1) },
      uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uSpeedCol: { value: new THREE.Color(1, 1, 1) }, uWarm: { value: 0 }
    };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tScene; uniform vec2 uRes; uniform float uTime;
        uniform float uChroma, uZoom, uSpeed, uInvert, uDesat, uVig, uLetter, uRed, uFlash, uWarm;
        uniform vec3 uFlashCol, uSpeedCol; uniform vec2 uCenter;
        varying vec2 vUv;
        float hash(float n){ return fract(sin(n) * 43758.5453); }
        void main(){
          vec2 uv = vUv; vec2 d = uv - uCenter;
          vec3 col = vec3(0.0);
          if (uZoom > 0.002) {
            for (int i = 0; i < 8; i++) { float s = 1.0 - uZoom * 0.2 * float(i) / 7.0; col += texture2D(tScene, uCenter + d * s).rgb; }
            col /= 8.0;
          } else col = texture2D(tScene, uv).rgb;
          if (uChroma > 0.002) { vec2 o = d * uChroma * 0.025; col.r = mix(col.r, texture2D(tScene, uv + o).r, 0.9); col.b = mix(col.b, texture2D(tScene, uv - o).b, 0.9); }
          #ifdef TONE_MAPPING
            col = toneMapping(col);
          #endif
          col = clamp(col, 0.0, 1.0);
          float l = dot(col, vec3(0.299, 0.587, 0.114));
          col = mix(col, vec3(l), uDesat);
          col = mix(col, col * vec3(1.35, 0.45, 0.45) + vec3(0.12, 0.0, 0.0), uRed);
          col = mix(col, col * vec3(1.12, 0.98, 0.82), uWarm);
          vec2 asp = vec2(uRes.x / uRes.y, 1.0);
          float r = length(d * asp);
          float ang = atan(d.y, d.x * asp.x);
          float line = step(0.9, hash(floor(ang * 70.0) + floor(uTime * 22.0))) * smoothstep(0.22, 0.8, r);
          col = mix(col, uSpeedCol, line * uSpeed);
          col *= 1.0 - uVig * smoothstep(0.45, 1.05, r);
          col = mix(col, uFlashCol, uFlash);
          float li = dot(col, vec3(0.299, 0.587, 0.114));
          vec3 inv = vec3(step(li, 0.32));
          col = mix(col, inv, uInvert);
          if (abs(uv.y - 0.5) > 0.5 - uLetter * 0.13) col = vec3(0.0);
          gl_FragColor = vec4(col, 1.0);
          gl_FragColor = linearToOutputTexel(gl_FragColor);
        }`
    });
    // 색공간 변환은 셰이더 안에서 직접 → 결과 색이 정확
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  setSize(w, h, dpr) { this.rt.setSize(Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(h * dpr))); this.u.uRes.value.set(w, h); }
  render(scene, camera, time) {
    this.u.uTime.value = time;
    this.r.setRenderTarget(this.rt); this.r.render(scene, camera);
    this.r.setRenderTarget(null); this.r.render(this.scene, this.cam);
  }
}

/* ---------- 3D 파편 ---------- */
function starTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.translate(128, 128);
  const rg = g.createRadialGradient(0, 0, 0, 0, 0, 120); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.25, 'rgba(255,230,160,.9)'); rg.addColorStop(1, 'rgba(255,170,60,0)');
  g.fillStyle = rg; g.beginPath();
  const n = 14; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, r = i % 2 ? 26 + Math.random() * 14 : 100 + Math.random() * 26; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath(); g.fill();
  return new THREE.CanvasTexture(c);
}
function dotTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 31); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,.6)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

export class FX {
  constructor(scene, camera, quality = 1) {
    this.scene = scene; this.cam = camera;
    this.NS = Math.round(260 * quality); this.NP = Math.round(360 * quality);
    // 불꽃 선
    this.sp = []; const sg = new THREE.BufferGeometry();
    this.sPos = new Float32Array(this.NS * 6); this.sCol = new Float32Array(this.NS * 6);
    sg.setAttribute('position', new THREE.BufferAttribute(this.sPos, 3)); sg.setAttribute('color', new THREE.BufferAttribute(this.sCol, 3));
    this.sparks = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.sparks.frustumCulled = false; scene.add(this.sparks);
    // 빛 알갱이·땀
    this.pp = []; const pg = new THREE.BufferGeometry();
    this.pPos = new Float32Array(this.NP * 3); this.pCol = new Float32Array(this.NP * 3); this.pSize = new Float32Array(this.NP);
    pg.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3)); pg.setAttribute('size', new THREE.BufferAttribute(this.pSize, 1));
    this.points = new THREE.Points(pg, new THREE.ShaderMaterial({
      uniforms: { map: { value: dotTex() }, scale: { value: 400 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
      vertexShader: 'attribute float size; varying vec3 vC; uniform float scale; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec3 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC * t.a, t.a); }'
    }));
    this.points.frustumCulled = false; scene.add(this.points);
    // 충격파 링·별 섬광
    this.rings = []; const rgeo = new THREE.RingGeometry(0.82, 1, 48);
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(rgeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; scene.add(m); this.rings.push({ m, t: 9, dur: 0.4, s0: 0.1, s1: 1 }); }
    this.stars = []; const st = starTex();
    for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })); s.visible = false; scene.add(s); this.stars.push({ s, t: 9, dur: 0.22, size: 0.5 }); }
    this.ri = 0; this.si = 0;
  }
  setScale(h) { this.points.material.uniforms.scale.value = h * 0.6; }
  burst(pos, dir, n = 24, power = 1, cols = [[1, 0.85, 0.4], [1, 1, 1], [1, 0.5, 0.2]]) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(rand(-1, 1), rand(-0.6, 1), rand(-1, 1)).normalize();
      v.addScaledVector(dir, 1.3).normalize().multiplyScalar(rand(2, 7) * power);
      const c = cols[(Math.random() * cols.length) | 0];
      if (this.sp.length < this.NS) this.sp.push({ p: pos.clone(), v, life: 0, max: rand(0.18, 0.45), c });
    }
    for (let i = 0; i < n * 0.8; i++) {
      const v = new THREE.Vector3(rand(-1, 1), rand(-0.2, 1.2), rand(-1, 1)).normalize().addScaledVector(dir, 0.8).multiplyScalar(rand(0.6, 3.2) * power);
      const sweat = Math.random() < 0.45;
      if (this.pp.length < this.NP) this.pp.push({ p: pos.clone(), v, life: 0, max: rand(0.3, 0.9), c: sweat ? [0.6, 0.8, 1] : [1, 0.8, 0.45], s: sweat ? rand(0.015, 0.035) : rand(0.03, 0.09), g: sweat ? 6 : 1.5 });
    }
  }
  // 승리 축하 꽃가루 (천천히 떨어지는 색 알갱이)
  confetti(pos, n = 7) {
    const cols = [[1, 0.25, 0.3], [1, 0.8, 0.25], [0.3, 0.55, 1], [1, 1, 1], [0.5, 1, 0.7]];
    for (let i = 0; i < n && this.pp.length < this.NP; i++) this.pp.push({ p: pos.clone().add(new THREE.Vector3(rand(-0.5, 0.5), rand(-0.2, 0.2), rand(-0.5, 0.5))), v: new THREE.Vector3(rand(-1.2, 1.2), rand(-0.4, 0.8), rand(-1.2, 1.2)), life: 0, max: rand(1.8, 2.8), c: cols[(Math.random() * cols.length) | 0], s: rand(0.035, 0.07), g: 0.7 });
  }
  ring(pos, size = 0.6, dur = 0.38, color = 0xffffff) {
    const r = this.rings[this.ri++ % this.rings.length]; r.m.position.copy(pos); r.t = 0; r.dur = dur; r.s1 = size; r.m.material.color.set(color); r.m.visible = true;
  }
  star(pos, size = 0.6, dur = 0.2) { const s = this.stars[this.si++ % this.stars.length]; s.s.position.copy(pos); s.t = 0; s.dur = dur; s.size = size; s.s.visible = true; s.s.material.rotation = Math.random() * 6; }
  update(dt) {
    let i = 0;
    for (const p of this.sp) { p.life += dt; p.v.y -= 9 * dt; p.v.multiplyScalar(Math.exp(-dt * 2.5)); p.p.addScaledVector(p.v, dt); }
    this.sp = this.sp.filter(p => p.life < p.max);
    for (const p of this.sp) {
      const k = 1 - p.life / p.max, o = i * 6;
      this.sPos[o] = p.p.x; this.sPos[o + 1] = p.p.y; this.sPos[o + 2] = p.p.z;
      this.sPos[o + 3] = p.p.x - p.v.x * 0.035; this.sPos[o + 4] = p.p.y - p.v.y * 0.035; this.sPos[o + 5] = p.p.z - p.v.z * 0.035;
      for (let j = 0; j < 2; j++) { this.sCol[o + j * 3] = p.c[0] * k; this.sCol[o + j * 3 + 1] = p.c[1] * k; this.sCol[o + j * 3 + 2] = p.c[2] * k; }
      i++;
    }
    for (let j = i * 6; j < this.NS * 6; j++) this.sPos[j] = 0;
    this.sparks.geometry.attributes.position.needsUpdate = true; this.sparks.geometry.attributes.color.needsUpdate = true;
    this.sparks.geometry.setDrawRange(0, i * 2);
    i = 0;
    for (const p of this.pp) { p.life += dt; p.v.y -= p.g * dt; p.v.multiplyScalar(Math.exp(-dt * 1.8)); p.p.addScaledVector(p.v, dt); }
    this.pp = this.pp.filter(p => p.life < p.max);
    for (const p of this.pp) {
      const k = 1 - p.life / p.max;
      this.pPos[i * 3] = p.p.x; this.pPos[i * 3 + 1] = p.p.y; this.pPos[i * 3 + 2] = p.p.z;
      this.pCol[i * 3] = p.c[0] * k; this.pCol[i * 3 + 1] = p.c[1] * k; this.pCol[i * 3 + 2] = p.c[2] * k; this.pSize[i] = p.s;
      i++;
    }
    const pa = this.points.geometry.attributes; pa.position.needsUpdate = pa.color.needsUpdate = pa.size.needsUpdate = true;
    this.points.geometry.setDrawRange(0, i);
    for (const r of this.rings) {
      if (!r.m.visible) continue; r.t += dt; const k = clamp(r.t / r.dur, 0, 1);
      r.m.scale.setScalar(r.s0 + (r.s1 - r.s0) * (1 - (1 - k) ** 3)); r.m.material.opacity = (1 - k) * 0.9; r.m.quaternion.copy(this.cam.quaternion);
      if (k >= 1) r.m.visible = false;
    }
    for (const s of this.stars) {
      if (!s.s.visible) continue; s.t += dt; const k = clamp(s.t / s.dur, 0, 1);
      s.s.scale.setScalar(s.size * (0.6 + 0.8 * Math.sin(k * Math.PI * 0.5))); s.s.material.opacity = 1 - k;
      if (k >= 1) s.s.visible = false;
    }
  }
}
