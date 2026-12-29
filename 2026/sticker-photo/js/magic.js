// 몸으로 노는 필터 12종. 손·몸·얼굴·시간을 읽어서 실시간으로 반응한다.
// draw(g, e, s): g=화면 전체를 그릴 캔버스, s=필터가 기억하는 것(필터를 고를 때마다 새것)
// e: {cur 지금 화면, W, H, t, dt, fresh 새 장면인지, mask 몸, hands, faces, alt(모드) 색 효과}
const FAT = '"Bagel Fat One", sans-serif';
const cvs = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// 사람만 오려내기
function person(e, s, key = "pc", scale = 1) {
  const c = (s[key] ||= cvs(e.W * scale, e.H * scale)),
    g = c.getContext("2d");
  g.globalCompositeOperation = "copy";
  g.drawImage(e.cur, 0, 0, c.width, c.height);
  g.globalCompositeOperation = "destination-in";
  g.imageSmoothingQuality = "high";
  g.drawImage(e.mask.cv, 0, 0, c.width, c.height);
  return c;
}
const inBody = (e, x, y) => {
  const m = e.mask,
    i = Math.floor((x / e.W) * m.w),
    j = Math.floor((y / e.H) * m.h);
  return i >= 0 && j >= 0 && i < m.w && j < m.h && m.data[j * m.w + i] > 0.5;
};
// 최근 장면을 돌려 쓰는 보관함
function keep(s, n, w, h, gap, t, paint) {
  s.ring ||= { list: [], last: -1 };
  const r = s.ring;
  if (t - r.last < gap) return r.list;
  r.last = t;
  const c = r.list.length >= n ? r.list.pop() : cvs(w, h);
  const g = c.getContext("2d");
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, c.width, c.height);
  paint(g, c.width, c.height);
  r.list.unshift(c);
  return r.list; // [0]=방금, 뒤로 갈수록 옛날
}
function neon(g, pts, color, w, close = false) {
  if (pts.length < 2) return;
  g.save();
  g.lineCap = g.lineJoin = "round";
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  if (close) g.closePath();
  g.strokeStyle = color;
  for (const [k, a] of [[4.2, 0.16], [2.6, 0.28], [1.5, 0.9]]) (g.globalAlpha = a), (g.lineWidth = w * k), g.stroke();
  g.globalAlpha = 1;
  g.strokeStyle = "#fff";
  g.lineWidth = w * 0.7;
  g.stroke();
  g.restore();
}

/* ---------- 손가락 액자 ---------- */
const WORLDS = ["pop", "thermal", "sketch", "toon", "pixel", "kaleido"];
function fingerFrame(g, e, s) {
  g.drawImage(e.cur, 0, 0);
  let tips = e.hands.slice(0, 2).flatMap((h) => [h.p[4], h.p[8]]);
  if (tips.length < 4) {
    s.on = false;
    for (const p of tips) (g.fillStyle = "#fff"), g.beginPath(), g.arc(p.x, p.y, e.H * 0.014, 0, TAU), g.fill();
    return;
  }
  const c = tips.reduce((a, p) => ({ x: a.x + p.x / 4, y: a.y + p.y / 4 }), { x: 0, y: 0 });
  tips.sort((a, b) => Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x));
  // 손끝 네 점이 얇은 띠가 되면(ㄴ자 두 개로 만든 네모) 엄지와 검지 사이를 네모의 두 모서리로 본다
  let area = 0;
  tips.forEach((p, i) => (area += p.x * tips[(i + 1) % 4].y - tips[(i + 1) % 4].x * p.y));
  const long = Math.max(dist(tips[0], tips[2]), dist(tips[1], tips[3]));
  if (Math.abs(area) / 2 < long * long * 0.27) {
    const [a, b] = e.hands.map((h) => ({ x: (h.p[2].x + h.p[5].x) / 2, y: (h.p[2].y + h.p[5].y) / 2 }));
    if (Math.abs(a.x - b.x) > e.H * 0.12 && Math.abs(a.y - b.y) > e.H * 0.12) tips = [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
  }
  const far = Math.max(...tips.map((p) => dist(p, c)));
  if (far < e.H * 0.07) s.on = false; // 손가락을 모았다 벌리면 다른 세상
  else if (!s.on) (s.on = true), (s.i = ((s.i ?? -1) + 1) % WORLDS.length);
  if (!s.on) return;
  g.save();
  g.beginPath();
  tips.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  g.clip();
  g.drawImage(e.alt(WORLDS[s.i]), 0, 0, e.W, e.H);
  g.restore();
  neon(g, tips, `hsl(${(e.t * 80) % 360} 95% 62%)`, e.H * 0.008, true);
}

/* ---------- 번개 손 ---------- */
function jag(a, b, rough) {
  let pts = [a, b];
  for (let k = 0; k < 5; k++) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1],
        q = pts[i],
        d = dist(p, q) * rough;
      out.push({ x: (p.x + q.x) / 2 + rnd(-d, d), y: (p.y + q.y) / 2 + rnd(-d, d) }, q);
    }
    pts = out;
  }
  return pts;
}
function bolt(g, e, s) {
  g.drawImage(e.cur, 0, 0);
  g.fillStyle = "rgba(14,10,52,.5)";
  g.fillRect(0, 0, e.W, e.H);
  const u = e.H * 0.0042,
    H = e.hands;
  g.save();
  g.globalCompositeOperation = "lighter";
  const glow = (x, y, r, c) => {
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, "#fff");
    q.addColorStop(0.25, c);
    q.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = q;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  };
  const T = [4, 8, 12, 16, 20];
  if (H.length >= 2) {
    // 손이 여럿이면 왼쪽부터 차례로 이어진다 (친구 손까지)
    const S = [...H].sort((p, q) => p.palm.x - q.palm.x);
    for (let j = 1; j < S.length; j++) {
    const a = S[j - 1], b = S[j],
      m = { x: (a.palm.x + b.palm.x) / 2, y: (a.palm.y + b.palm.y) / 2 };
    const d = dist(a.palm, b.palm);
    for (const i of T) neon(g, jag(a.p[i], b.p[i], 0.13), i % 8 ? "#6f8bff" : "#c06bff", u);
    glow(m.x, m.y, Math.min(e.H * 0.24, d * 0.3) * rnd(0.88, 1.08), "rgba(120,140,255,.75)");
    }
  } else if (H.length === 1) {
    const h = H[0];
    const up = { x: h.palm.x + (h.p[12].x - h.palm.x) * 1.9, y: h.palm.y + (h.p[12].y - h.palm.y) * 1.9 };
    for (const i of T) neon(g, jag(h.p[i], up, 0.16), i % 8 ? "#6f8bff" : "#c06bff", u);
    glow(up.x, up.y, h.size * rnd(0.75, 0.95), "rgba(120,140,255,.75)");
  }
  for (const h of H) for (const i of T) glow(h.p[i].x, h.p[i].y, h.size * 0.2, "rgba(150,160,255,.8)");
  g.restore();
}

/* ---------- 허공 낙서 ---------- */
function doodle(g, e, s) {
  g.drawImage(e.cur, 0, 0);
  g.fillStyle = "rgba(20,10,40,.28)";
  g.fillRect(0, 0, e.W, e.H);
  s.lines ||= [];
  s.live ||= new Map();
  for (const h of e.hands) {
    let L = s.live.get(h.id);
    if (h.point) {
      const p = { x: h.p[8].x, y: h.p[8].y };
      if (!L) {
        L = { c: `hsl(${(s.hue = ((s.hue ?? 320) + 67) % 360)} 95% 62%)`, pts: [] };
        s.lines.push(L);
        s.live.set(h.id, L);
      }
      const q = L.pts.at(-1);
      if (!q || dist(p, q) > e.H * 0.008) L.pts.push(p);
    } else {
      s.live.delete(h.id);
      if (h.open) {
        // 손바닥 = 지우개
        const r = h.size * 0.95;
        s.lines = s.lines.flatMap((l) => {
          const parts = [[]];
          for (const p of l.pts) dist(p, h.palm) < r ? parts.at(-1).length && parts.push([]) : parts.at(-1).push(p);
          return parts.length === 1 && parts[0].length === l.pts.length ? [l] : parts.filter((x) => x.length > 1).map((pts) => ({ c: l.c, pts }));
        });
        g.strokeStyle = "rgba(255,255,255,.8)";
        g.lineWidth = 3;
        g.setLineDash([10, 10]);
        g.beginPath();
        g.arc(h.palm.x, h.palm.y, r, 0, TAU);
        g.stroke();
        g.setLineDash([]);
      }
    }
  }
  while (s.lines.length > 90) s.lines.shift();
  for (const l of s.lines) neon(g, l.pts, l.c, e.H * 0.0095);
  for (const h of e.hands) if (h.point) (g.fillStyle = "#fff"), g.beginPath(), g.arc(h.p[8].x, h.p[8].y, e.H * 0.013, 0, TAU), g.fill();
}

/* ---------- 입김 창문 ---------- */
function fogWindow(g, e, s) {
  const { W, H } = e;
  if (!s.fog) {
    s.fog = cvs(W / 2, H / 2);
    s.mid = cvs(W / 5, H / 5);
    s.layer = cvs(W, H);
    s.fog.getContext("2d").fillRect(0, 0, W, H);
    s.last = new Map();
    s.drops = [];
  }
  const f = s.fog.getContext("2d");
  f.globalCompositeOperation = "source-over";
  s.acc = (s.acc || 0) + e.dt;
  if (s.acc > 0.5) (s.acc = 0), (f.fillStyle = "rgba(0,0,0,.022)"), f.fillRect(0, 0, W, H); // 천천히 다시 뿌예진다
  f.globalCompositeOperation = "destination-out";
  f.lineCap = "round";
  const wipe = (a, b, w) => {
    f.lineWidth = w / 2;
    f.beginPath();
    f.moveTo(a.x / 2, a.y / 2);
    f.lineTo(b.x / 2 + 0.01, b.y / 2);
    f.stroke();
  };
  const now = new Map();
  for (const h of e.hands) {
    const p = h.point ? h.p[8] : h.palm,
      kind = h.point ? "p" : "h",
      w = h.point ? h.size * 0.34 : h.size * 1.5,
      q = s.last.get(h.id);
    wipe(q && q.kind === kind ? q : p, p, w);
    if (Math.random() < 0.05) s.drops.push({ x: p.x + rnd(-w, w) / 2, y: p.y + w / 2, v: rnd(0.05, 0.16) * H, r: rnd(0.005, 0.009) * H, end: p.y + rnd(0.1, 0.4) * H });
    now.set(h.id, { x: p.x, y: p.y, kind });
  }
  s.last = now;
  s.drops = s.drops.filter((d) => {
    const y = d.y;
    d.y += d.v * e.dt;
    wipe({ x: d.x, y }, d, d.r * 2);
    return d.y < d.end;
  });
  const l = s.layer.getContext("2d");
  l.globalCompositeOperation = "copy";
  l.imageSmoothingQuality = "high";
  const md = s.mid.getContext("2d");
  md.imageSmoothingQuality = "high";
  md.filter = `blur(${H / 130}px)`;
  md.drawImage(e.cur, 0, 0, s.mid.width, s.mid.height);
  l.drawImage(s.mid, 0, 0, W, H);
  l.globalCompositeOperation = "source-over";
  l.fillStyle = "rgba(226,238,246,.62)";
  l.fillRect(0, 0, W, H);
  l.globalCompositeOperation = "destination-in";
  l.drawImage(s.fog, 0, 0, W, H);
  g.drawImage(e.cur, 0, 0);
  g.drawImage(s.layer, 0, 0);
  g.fillStyle = "rgba(255,255,255,.75)";
  for (const d of s.drops) g.beginPath(), g.arc(d.x, d.y, d.r, 0, TAU), g.fill();
}

/* ---------- 글자 비 ---------- */
const LET = [..."스티커사진관하이브리드동아리찰칵2026"];
const COL = ["#ff5f7e", "#ffb400", "#1fae8b", "#2f8fe0", "#8b5cf0"];
function letterRain(g, e, s) {
  const { W, H, dt } = e,
    size = H * 0.052;
  s.l ||= Array.from({ length: Math.round(W / 6.2) }, (_, i) => ({ c: LET[i % LET.length], k: COL[i % 5], x: rnd(0, W), y: rnd(-H, H * 0.3), v: rnd(0.22, 0.42) * H, lift: rnd(0, size * 1.1), rest: 0, r: rnd(-0.3, 0.3) }));
  g.drawImage(e.cur, 0, 0);
  g.fillStyle = "rgba(255,250,240,.2)";
  g.fillRect(0, 0, W, H);
  g.font = `${size}px ${FAT}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = size * 0.2;
  g.strokeStyle = "#fff";
  for (const p of s.l) {
    const foot = p.y + size * 0.5 + p.lift;
    if (inBody(e, p.x, foot)) {
      // 몸에 닿으면 올라앉고, 몸이 올라오면 같이 떠오른다
      let up = 0;
      while (up < H * 0.5 && inBody(e, p.x, foot - up - 4)) up += 4;
      p.y -= up;
      p.rest += dt;
      const a = size * 0.45,
        l = inBody(e, p.x - a, foot - up + a),
        r = inBody(e, p.x + a, foot - up + a);
      if (l !== r) p.x += (l ? 1 : -1) * H * 0.16 * dt; // 기울어진 쪽으로 미끄러짐
      if (p.rest > 9) (p.y = -size), (p.x = rnd(0, W)), (p.rest = 0);
    } else p.y += p.v * dt;
    if (p.y < -size * 2 && p.rest) p.rest = 0;
    if (p.y > H + size) (p.y = -size - rnd(0, H * 0.3)), (p.x = rnd(0, W)), (p.rest = 0);
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.r);
    g.strokeText(p.c, 0, 0);
    g.fillStyle = p.k;
    g.fillText(p.c, 0, 0);
    g.restore();
  }
}

/* ---------- 무지개 잔상 ---------- */
const BOW = ["#ff5f7e", "#ff9a3d", "#ffd84a", "#4fd08a", "#45b8f0", "#6f7bf5", "#b86bf0"];
function rainbow(g, e, s) {
  const { W, H } = e;
  g.fillStyle = "#fff4d6";
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.2;
  g.drawImage(e.cur, 0, 0);
  g.globalAlpha = 1;
  const L = keep(s, 24, e.mask.w, e.mask.h, 0.045, e.t, (q) => q.drawImage(e.mask.cv, 0, 0));
  s.tint ||= cvs(e.mask.w, e.mask.h);
  const q = s.tint.getContext("2d");
  g.imageSmoothingQuality = "high";
  for (let i = 6; i >= 0; i--) {
    const m = L[Math.min(L.length - 1, (i + 1) * 3)];
    q.globalCompositeOperation = "copy";
    q.drawImage(m, 0, 0);
    q.globalCompositeOperation = "source-in";
    q.fillStyle = BOW[6 - i];
    q.fillRect(0, 0, W, H);
    const k = 1 + (i + 1) * 0.075;
    // 두 번 겹쳐 가장자리를 또렷하게
    for (let j = 0; j < 2; j++) g.drawImage(s.tint, (W - W * k) / 2, H - H * k, W * k, H * k);
  }
  g.drawImage(person(e, s), 0, 0);
}

/* ---------- 분신술 ---------- */
function clones(g, e, s) {
  const { W, H } = e;
  const L = e.fresh ? keep(s, 34, W * 0.6, H * 0.6, 0.09, e.t, (q, w, h) => {
    q.drawImage(e.cur, 0, 0, w, h);
    q.globalCompositeOperation = "destination-in";
    q.drawImage(e.mask.cv, 0, 0, w, h);
  }) : s.ring?.list || [];
  g.drawImage(e.cur, 0, 0);
  if (!L.length) return;
  for (const [ago, dx, k] of [[32, 0.46, 0.62], [25, -0.46, 0.62], [17, 0.27, 0.8], [9, -0.27, 0.8]]) {
    const c = L[Math.min(L.length - 1, ago)];
    g.drawImage(c, W * (0.5 + dx - k / 2), H * (1 - k), W * k, H * k);
  }
  g.drawImage(person(e, s), 0, 0);
}

/* ---------- 시간 국수 ---------- */
function noodle(g, e, s) {
  const { W, H } = e,
    N = 54;
  const L = keep(s, N, W * 0.62, H * 0.62, 0.03, e.t, (q, w, h) => q.drawImage(e.cur, 0, 0, w, h));
  const h = H / N;
  for (let i = 0; i < N; i++) {
    const c = L[Math.min(L.length - 1, i)],
      ch = c.height / N;
    g.drawImage(c, 0, i * ch, c.width, ch, 0, Math.floor(i * h), W, Math.ceil(h) + 1);
  }
}

/* ---------- 글자 인간 ---------- */
const INK = [..."·ㅡㄴㅅ스이드하브빛별뽐뿅쀍"];
function letters(g, e, s) {
  const { W, H } = e,
    n = Math.round(H / 54),
    cw = Math.max(5, n),
    cols = Math.ceil(W / cw),
    rows = Math.ceil(H / cw);
  if (!s.atlas) {
    s.atlas = cvs(cw * 2 * INK.length, cw * 2);
    const a = s.atlas.getContext("2d");
    a.font = `800 ${cw * 2.1}px "Pretendard Variable", "Malgun Gothic", sans-serif`;
    a.textAlign = "center";
    a.textBaseline = "middle";
    a.fillStyle = "#fff";
    INK.forEach((c, i) => a.fillText(c, cw * (2 * i + 1), cw * 1.08));
    s.sm = cvs(cols, rows);
    s.sm.getContext("2d", { willReadFrequently: true });
    s.old = null;
    s.mv = new Float32Array(cols * rows);
  }
  const q = s.sm.getContext("2d");
  q.drawImage(e.cur, 0, 0, cols, rows);
  const d = q.getImageData(0, 0, cols, rows).data;
  const first = !s.old;
  s.old ||= new Float32Array(cols * rows);
  g.globalCompositeOperation = "source-over";
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  for (let j = 0, i = 0; j < rows; j++)
    for (let x = 0; x < cols; x++, i++) {
      const v = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
      s.mv[i] = first ? 0 : Math.max(s.mv[i] * 0.9, Math.min(1, Math.max(0, Math.abs(v - s.old[i]) - 0.045) * 9)); // 움직인 곳의 글자가 흩어진다
      s.old[i] = v;
      const k = Math.min(INK.length - 1, Math.floor(Math.pow(v, 0.8) * INK.length)),
        m = s.mv[i] * cw * 2.2;
      g.drawImage(s.atlas, k * cw * 2, 0, cw * 2, cw * 2, x * cw + (m ? rnd(-m, m) : 0), j * cw + (m ? rnd(-m, m) : 0), cw + 1, cw + 1);
    }
  g.globalCompositeOperation = "multiply";
  g.imageSmoothingEnabled = true;
  g.filter = "saturate(1.6) brightness(1.4)";
  g.drawImage(s.sm, 0, 0, cols * cw, rows * cw);
  g.filter = "none";
  g.globalCompositeOperation = "source-over";
}

/* ---------- 어항 속 ---------- */
const FISH = [["#ff8a3d", "#fff"], ["#ffd84a", "#3a7bd5"], ["#ff6f91", "#ffe0e8"], ["#5ad1c8", "#fff7c2"], ["#b98bff", "#fff"]];
function fish(g, x, y, s, dir, c, t) {
  g.save();
  g.translate(x, y);
  g.scale(dir, 1);
  const w = Math.sin(t * 9) * 0.22;
  g.fillStyle = c[0];
  g.beginPath();
  g.moveTo(-0.75 * s, 0);
  g.lineTo(-1.35 * s, (-0.45 + w) * s);
  g.quadraticCurveTo(-1.1 * s, w * s, -1.35 * s, (0.45 + w) * s);
  g.fill();
  g.beginPath();
  g.moveTo(-0.2 * s, -0.4 * s);
  g.quadraticCurveTo(0, -0.95 * s, -0.55 * s, -0.75 * s);
  g.fill();
  g.beginPath();
  g.ellipse(0, 0, s * 0.9, s * 0.55, 0, 0, TAU);
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = c[1];
  for (const k of [-0.35, 0.12]) g.fillRect(k * s, -s, s * 0.17, s * 2);
  g.restore();
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(0.52 * s, -0.12 * s, s * 0.17, 0, TAU);
  g.fill();
  g.fillStyle = "#26202e";
  g.beginPath();
  g.arc(0.57 * s, -0.12 * s, s * 0.09, 0, TAU);
  g.fill();
  g.restore();
}
function aquarium(g, e, s) {
  const { W, H, t, dt } = e;
  s.f ||= Array.from({ length: 16 }, (_, i) => ({ x: rnd(0, W), y: rnd(0.08, 0.92) * H, s: rnd(0.032, 0.062) * H, d: i % 2 ? 1 : -1, v: rnd(0.08, 0.2) * W, c: FISH[i % 5], w: rnd(0, 6), front: i < 7 }));
  s.b ||= Array.from({ length: 26 }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(0.005, 0.02) * H, v: rnd(0.12, 0.3) * H, w: rnd(0, 6) }));
  // 물결: 가로줄마다 조금씩 어긋나게
  const n = 36,
    h = H / n;
  for (let i = 0; i < n; i++) g.drawImage(e.cur, 0, i * h, W, h, Math.sin(i * 0.5 + t * 2.2) * W * 0.008 - W * 0.01, i * h, W * 1.02, h + 1);
  const water = g.createLinearGradient(0, 0, 0, H);
  water.addColorStop(0, "rgba(70,200,235,.42)");
  water.addColorStop(1, "rgba(10,70,150,.66)");
  g.fillStyle = water;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "rgba(255,255,255,.09)";
  for (let i = 0; i < 5; i++) {
    const x = W * (0.1 + i * 0.2) + Math.sin(t * 0.6 + i) * W * 0.04;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + W * 0.05, 0);
    g.lineTo(x - W * 0.06, H);
    g.lineTo(x - W * 0.2, H);
    g.fill();
  }
  const swim = (f) => {
    const nx = f.x + f.d * f.v * dt;
    if (f.front && inBody(e, nx + f.d * f.s * 1.2, f.y)) {
      // 몸에 닿을 것 같으면 화들짝 돌아선다
      if (t - (f.turn || 0) > 0.6) (f.d *= -1), (f.turn = t);
      f.y += (f.y < H / 2 ? -1 : 1) * H * 0.25 * dt;
    }
    const rush = t - (f.turn || -9) < 0.7 ? 2.6 : 1;
    f.x += f.d * f.v * dt * rush;
    f.y = Math.min(H * 0.95, Math.max(H * 0.05, f.y + Math.sin(t * 1.4 + f.w) * H * 0.0009));
    if (f.x > W + f.s * 2) f.x = -f.s * 2;
    if (f.x < -f.s * 2) f.x = W + f.s * 2;
    fish(g, f.x, f.y, f.s, f.d, f.c, t * rush + f.w);
  };
  for (const f of s.f) f.front || swim(f); // 뒤쪽 물고기는 사람 뒤로 지나간다
  g.drawImage(person(e, s), 0, 0);
  g.save();
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(70,170,220,.1)";
  g.fillRect(0, 0, W, H);
  g.restore();
  for (const f of s.f) f.front && swim(f);
  g.strokeStyle = "rgba(255,255,255,.85)";
  g.fillStyle = "rgba(255,255,255,.22)";
  g.lineWidth = Math.max(1.5, H * 0.003);
  for (const b of s.b) {
    b.y -= b.v * dt;
    if (b.y < -b.r) (b.y = H + b.r), (b.x = rnd(0, W));
    g.beginPath();
    g.arc(b.x + Math.sin(t * 2 + b.w) * b.r, b.y, b.r, 0, TAU);
    g.fill();
    g.stroke();
  }
}

/* ---------- 스티커 인간 ---------- */
const PAPERS = [["#ffc2d0", "#ffe3ea"], ["#ffe08a", "#fff1c4"], ["#a9e3cf", "#d6f4e9"], ["#b9d6ff", "#deebff"]];
function sticker(g, e, s) {
  const { W, H, t } = e;
  const step = Math.floor(t * 7); // 일부러 뚝뚝 끊어 종이 인형처럼
  if (!s.cut || (step !== s.step && e.fresh)) {
    s.step = step;
    s.a = rnd(-0.018, 0.018);
    s.cut ||= cvs(W, H);
    const c = s.cut.getContext("2d"),
      pc = person(e, s),
      r = H * 0.02;
    s.wh ||= cvs(e.mask.w, e.mask.h);
    if (s.wh.width !== e.mask.w) s.wh = cvs(e.mask.w, e.mask.h);
    const w = s.wh.getContext("2d");
    w.globalCompositeOperation = "copy";
    w.drawImage(e.mask.cv, 0, 0);
    w.globalCompositeOperation = "source-in";
    w.fillStyle = "#fff";
    w.fillRect(0, 0, W, H);
    c.clearRect(0, 0, W, H);
    c.imageSmoothingQuality = "high";
    for (let i = 0; i < 14; i++) c.drawImage(s.wh, Math.cos((i * TAU) / 14) * r, Math.sin((i * TAU) / 14) * r, W, H);
    c.drawImage(pc, 0, 0);
  }
  const P = PAPERS[Math.floor(t / 4) % 4],
    u = H * 0.13;
  g.fillStyle = P[0];
  g.fillRect(0, 0, W, H);
  g.fillStyle = P[1];
  const o = Math.floor(t * 3) * u * 0.12;
  for (let y = -1, j = 0; y * u < H + u; y++, j++) for (let x = -2; x * u < W + u; x++) g.beginPath(), g.arc(x * u + (j % 2 ? u / 2 : 0) + (o % u), y * u + (o % (2 * u)), u * 0.2, 0, TAU), g.fill();
  g.save();
  g.translate(W / 2, H);
  g.rotate(s.a);
  g.shadowColor = "rgba(70,38,46,.4)";
  g.shadowBlur = H * 0.02;
  g.shadowOffsetX = H * 0.008;
  g.shadowOffsetY = H * 0.012;
  g.drawImage(s.cut, -W / 2, -H);
  g.restore();
}

/* ---------- 꽃 피우기 ---------- */
const PETAL = [["#ff8fab", "#ffd15c"], ["#fff", "#ffc845"], ["#ffb84d", "#fff3c9"], ["#c29bff", "#ffe38a"], ["#ff6b6b", "#ffe38a"], ["#8fd0ff", "#fff6c9"]];
function bloom(g, e, s) {
  const { W, H, t } = e;
  g.drawImage(e.cur, 0, 0);
  s.fl ||= [];
  s.at ||= new Map();
  const put = (x, y, r) => s.fl.push({ x: x + rnd(-1, 1) * H * 0.035, y: y + rnd(-1, 1) * H * 0.035, r: r * rnd(0.7, 1.25), c: PETAL[Math.floor(rnd(0, 6))], n: rnd(0, 1) < 0.5 ? 5 : 6, a: rnd(0, TAU), t, life: rnd(7, 10) });
  for (const h of e.hands)
    for (const i of h.point ? [8] : [4, 8, 12, 16, 20, 9]) {
      const k = h.id + "|" + i,
        p = h.p[i],
        q = s.at.get(k);
      if (!q || dist(p, q) > H * 0.055) {
        put(p.x, p.y, H * (i === 9 ? 0.055 : 0.038));
        s.at.set(k, { x: p.x, y: p.y });
      }
    }
  if (s.at.size > 60) s.at.clear();
  s.fl = s.fl.filter((f) => t - f.t < f.life).slice(-190);
  for (const f of s.fl) {
    const u = t - f.t,
      grow = u < 0.5 ? 1 - (1 - u * 2) ** 3 + Math.sin(u * TAU) * 0.18 : Math.min(1, (f.life - u) / 0.8),
      r = f.r * Math.max(0.01, grow);
    g.save();
    g.translate(f.x, f.y);
    g.rotate(f.a + Math.sin(t * 1.5 + f.a) * 0.12);
    g.fillStyle = "#5fb37a";
    for (const d of [-1, 1]) g.beginPath(), g.ellipse(d * r * 0.9, r * 0.55, r * 0.5, r * 0.22, d * 0.5, 0, TAU), g.fill();
    g.fillStyle = f.c[0];
    g.strokeStyle = "rgba(90,40,60,.16)";
    g.lineWidth = r * 0.05;
    for (let i = 0; i < f.n; i++) {
      const a = (i * TAU) / f.n;
      g.beginPath();
      g.ellipse(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, r * 0.5, r * 0.36, a, 0, TAU);
      g.fill();
      g.stroke();
    }
    g.fillStyle = f.c[1];
    g.beginPath();
    g.arc(0, 0, r * 0.3, 0, TAU);
    g.fill();
    g.restore();
  }
}

const M = (id, name, need, hint, draw) => ({ id, name, need, hint, draw, magic: true });
export const MAGIC = [
  M("frame2", "손가락 액자", { hand: 2 }, "두 손 엄지와 검지로 네모를 만들어요", fingerFrame),
  M("bolt", "번개 손", { hand: 1 }, "손과 손 사이에 전기가 통해요. 친구 손까지!", bolt),
  M("doodle", "허공 낙서", { hand: 1 }, "검지만 펴서 그리고, 손바닥으로 지워요", doodle),
  M("fog", "입김 창문", { hand: 1 }, "뿌연 창문을 손으로 닦거나 검지로 써요", fogWindow),
  M("aquarium", "어항 속", { seg: 1 }, "손을 휘저으면 물고기가 도망가요", aquarium),
  M("sticker", "스티커 인간", { seg: 1 }, "뚝뚝 끊기는 종이 인형이 됐어요", sticker),
  M("clone", "분신술", { seg: 1 }, "포즈를 계속 바꾸면 분신이 따라 해요", clones),
  M("rainbow", "무지개 잔상", { seg: 1 }, "팔을 크게 휘저어요", rainbow),
  M("rain", "글자 비", { seg: 1 }, "떨어지는 글자를 팔로 받아 올려요", letterRain),
  M("noodle", "시간 국수", {}, "몸을 좌우로 흔들면 국수처럼 늘어나요", noodle),
  M("letters", "글자 인간", {}, "움직이면 글자가 흩어져요", letters),
  M("bloom", "꽃 피우기", { hand: 1 }, "손이 지나간 자리에 꽃이 피어요", bloom),
];
