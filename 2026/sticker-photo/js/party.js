// 다 같이 노는 필터 16종 중 앞의 8종 (뒤의 8종은 party2.js). 얼굴만 알아보면 되니 학교 PC에서도 가볍다.
// e.faces: 화면 왼쪽부터 순서대로 선 얼굴들 {id, cx, cy, w, h, ang, open 입, eye 눈}
import { FAT, TAU, cvs, rnd, pick, clamp, RED, YEL, INK, tag, big, crown, heart, lights, stick } from "./partykit.js";
import { feast, balance, vote, tug, bomb, mission, rainbow, board } from "./party2.js";

/* 1. 얼굴 바꾸기: 옆 사람 얼굴이 내 얼굴에 */
function swap(g, e, s) {
  g.drawImage(e.cur, 0, 0);
  const F = e.faces,
    n = F.length;
  if (n < 2) return;
  const L = lights(e, s),
    k = 1 + (Math.floor(e.t / 5) % (n - 1)); // 셋 이상이면 5초마다 다른 친구 얼굴로
  F.forEach((f, i) => stick(g, e, s, F[(i + k) % n], f, L[i] / L[(i + k) % n]));
}

/* 2. 전부 너야: 한 사람 얼굴이 모두에게 번진다 */
function same(g, e, s) {
  g.drawImage(e.cur, 0, 0);
  const F = e.faces,
    n = F.length;
  if (n < 2) return;
  const L = lights(e, s),
    b = Math.floor(e.t / 4) % n;
  F.forEach((f, i) => i !== b && stick(g, e, s, F[b], f, L[i] / L[b]));
  tag(g, e, "원본", F[b].top.x, F[b].top.y - F[b].h * 0.42, e.H * 0.036);
}

/* 3. 왕머리 대결: 입을 크게 벌릴수록 머리가 커진다 */
function bighead(g, e, s) {
  g.drawImage(e.cur, 0, 0);
  s.k ||= new Map();
  const L = e.faces.map((f) => {
    const k = s.k.get(f.id) ?? 1,
      to = 1 + clamp((f.open - 0.03) * 4.6, 0, 1.15);
    const v = k + (to - k) * Math.min(1, e.dt * 7);
    s.k.set(f.id, v);
    return { f, v };
  }).sort((a, b) => a.v - b.v);
  s.head ||= cvs(8, 8);
  for (const { f, v } of L) {
    if (v < 1.03) continue;
    const rx = f.w * 0.92,
      up = f.h * 1.05,
      dn = f.h * 0.6;
    s.head.width = rx * 2;
    s.head.height = up + dn;
    const q = s.head.getContext("2d");
    q.translate(rx, up);
    q.rotate(-f.ang);
    q.drawImage(e.cur, -f.cx, -f.cy);
    q.setTransform(rx, 0, 0, (up + dn) / 2, rx, (up + dn) / 2);
    q.globalCompositeOperation = "destination-in";
    const gr = q.createRadialGradient(0, 0, 0.8, 0, 0, 1);
    gr.addColorStop(0, "#000");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    q.fillStyle = gr;
    q.fillRect(-1, -1, 2, 2);
    g.save();
    g.translate(f.chin.x, f.chin.y);
    g.rotate(f.ang + Math.sin(e.t * 9) * 0.03 * (v - 1));
    g.scale(v, v);
    g.drawImage(s.head, -rx, -(up + f.h * 0.5));
    g.restore();
  }
  const top = L.at(-1);
  if (top && top.v > 1.18) tag(g, e, L.length > 1 ? "오늘의 왕머리" : "왕머리", top.f.cx, top.f.chin.y - top.f.h * 1.62 * top.v, e.H * 0.05);
}

/* 4. 눈싸움: 먼저 깜빡이면 탈락 */
function stare(g, e, s) {
  g.drawImage(e.cur, 0, 0);
  const F = e.faces;
  s.t ??= 0;
  s.mode ||= "ready";
  s.base ||= new Map();
  s.out ||= new Map();
  if (!F.length) return void (s.t = 0);
  s.t += e.dt;
  const u = e.H * 0.05;
  if (s.mode === "ready") {
    for (const f of F) s.base.set(f.id, Math.max(f.eye, (s.base.get(f.id) || 0) * 0.98)); // 사람마다 평소 눈 크기를 먼저 잰다
    big(g, `눈 크게 뜨고… ${Math.max(1, Math.ceil(3 - s.t))}`, e.W / 2, e.H * 0.12, u * 1.7, YEL);
    if (s.t >= 3) (s.mode = "play"), (s.t = 0), s.out.clear();
    return;
  }
  if (s.mode === "play") {
    for (const f of F) {
      if (!s.base.has(f.id)) s.base.set(f.id, f.eye);
      if (!s.out.has(f.id) && s.t > 0.4 && f.eye < s.base.get(f.id) * 0.5) s.out.set(f.id, s.t);
    }
    const left = F.filter((f) => !s.out.has(f.id));
    if ((F.length > 1 && left.length === 1 && s.out.size) || !left.length || s.t > 40) {
      s.win = left[0]?.id ?? [...s.out].sort((a, b) => b[1] - a[1])[0]?.[0];
      s.score = s.t;
      s.mode = "end";
      s.t = 0;
    } else big(g, s.t.toFixed(1), e.W / 2, e.H * 0.12, u * 2.2);
  }
  for (const f of F) {
    if (s.mode === "end" && f.id === s.win) {
      crown(g, f);
      tag(g, e, F.length > 1 ? "승리!" : `${s.score.toFixed(1)}초 버팀`, f.cx, f.chin.y + f.h * 0.28, u, RED, "#fff");
    } else if (s.out.has(f.id)) {
      g.save();
      g.lineCap = "round";
      for (const [w, c] of [[0.09, "#fff"], [0.05, INK]]) {
        g.lineWidth = f.w * w;
        g.strokeStyle = c;
        for (const p of [f.L, f.Rt]) for (const d of [-1, 1]) (g.beginPath(), g.moveTo(p.x - f.w * 0.1, p.y - f.w * 0.1 * d), g.lineTo(p.x + f.w * 0.1, p.y + f.w * 0.1 * d), g.stroke());
      }
      g.restore();
      tag(g, e, `탈락 ${s.out.get(f.id).toFixed(1)}초`, f.cx, f.chin.y + f.h * 0.28, u * 0.85, "#fff");
    }
  }
  if (s.mode === "end" && s.t > 5) (s.mode = "ready"), (s.t = 0), s.base.clear(), s.out.clear();
}

/* 5. 헤딩 릴레이: 머리로 공을 떨어뜨리지 않기 */
function header(g, e, s) {
  const { W, H } = e,
    r = H * 0.075;
  g.drawImage(e.cur, 0, 0);
  s.b ||= { x: W / 2, y: -r, vx: rnd(-0.1, 0.1) * W, vy: 0, a: 0 };
  s.n ||= 0;
  s.best ||= 0;
  s.was ||= new Map();
  const b = s.b,
    N = 3,
    dt = e.dt / N;
  for (let k = 0; k < N; k++) {
    b.vy += H * 0.85 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < r) (b.x = r), (b.vx = Math.abs(b.vx) * 0.9);
    if (b.x > W - r) (b.x = W - r), (b.vx = -Math.abs(b.vx) * 0.9);
    for (const f of e.faces) {
      const cx = f.cx,
        cy = f.cy - f.h * 0.14,
        R = f.h * 0.66,
        dx = b.x - cx,
        dy = b.y - cy,
        d = Math.hypot(dx, dy) || 1;
      if (d > R + r) continue;
      const nx = dx / d,
        ny = dy / d,
        p = s.was.get(f.id) || f,
        hvx = clamp((f.cx - p.cx) / Math.max(0.016, e.dt), -W, W),
        hvy = clamp((f.cy - p.cy) / Math.max(0.016, e.dt), -H, H);
      b.x = cx + nx * (R + r);
      b.y = cy + ny * (R + r);
      const v = (b.vx - hvx) * nx + (b.vy - hvy) * ny;
      if (v < 0) {
        b.vx -= 1.7 * v * nx;
        b.vy -= 1.7 * v * ny;
        if (ny < -0.2) b.vy = Math.min(b.vy, -H * 0.72); // 항상 시원하게 떠오른다
        if (e.t - (s.hit || 0) > 0.25) {
          s.n++;
          s.best = Math.max(s.best, s.n);
          s.hit = e.t;
        }
      }
    }
  }
  b.vx = clamp(b.vx, -W * 0.7, W * 0.7);
  s.was = new Map(e.faces.map((f) => [f.id, { cx: f.cx, cy: f.cy }]));
  if (b.y > H + r * 1.5) (s.n = 0), Object.assign(b, { x: rnd(0.25, 0.75) * W, y: -r, vx: rnd(-0.12, 0.12) * W, vy: 0 });
  b.a += (b.vx / r) * e.dt * 0.6;
  // 비치볼
  g.save();
  g.translate(b.x, b.y);
  g.rotate(b.a);
  g.shadowColor = "rgba(0,0,0,.35)";
  g.shadowBlur = r * 0.4;
  g.shadowOffsetY = r * 0.15;
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fill();
  g.shadowColor = "transparent";
  ["#ff5f7e", "#ffd15c", "#45b8f0"].forEach((c, i) => {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(0, -r * 0.12);
    g.arc(0, 0, r, (i * TAU) / 3, (i * TAU) / 3 + TAU / 6);
    g.fill();
  });
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(0, 0, r * 0.2, 0, TAU);
  g.fill();
  g.restore();
  const pop = 1 + Math.max(0, 0.3 - (e.t - (s.hit || -9))) * 1.4;
  big(g, `${s.n}번`, W / 2, H * 0.13, H * 0.12 * pop, s.n >= 5 ? YEL : "#fff");
  if (s.best > 1) tag(g, e, `최고 ${s.best}번`, W * 0.9, H * 0.07, H * 0.036);
}

/* 6. 우정 온도: 붙을수록 뜨거워진다 */
const WARM = [[0, "어색한 사이"], [45, "급식 같이 먹는 사이"], [65, "매점 메이트"], [80, "짝꿍"], [92, "영혼의 단짝"]];
function warm(g, e, s) {
  const { W, H } = e,
    F = e.faces;
  g.drawImage(e.cur, 0, 0);
  if (F.length < 2) return void (s.v = 36.5);
  let sum = 0;
  for (let i = 1; i < F.length; i++) {
    const a = F[i - 1],
      b = F[i],
      w = (a.w + b.w) / 2;
    sum += clamp(1 - (Math.hypot(a.cx - b.cx, a.cy - b.cy) / w - 1.05) / 2.3, 0, 1);
  }
  const to = 36.5 + 63.4 * (sum / (F.length - 1));
  s.v ??= 36.5;
  s.v += (to - s.v) * Math.min(1, e.dt * 3.5);
  const k = (s.v - 36.5) / 63.4;
  const glow = g.createRadialGradient(W / 2, H * 0.5, H * 0.35, W / 2, H * 0.5, W * 0.72);
  glow.addColorStop(0, "rgba(255,90,130,0)");
  glow.addColorStop(1, `rgba(255,70,120,${0.6 * k})`);
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  // 사이를 잇는 하트 줄
  g.fillStyle = RED;
  for (let i = 1; i < F.length; i++) {
    const a = F[i - 1].cR.x > F[i - 1].cL.x ? F[i - 1].cR : F[i - 1].cL,
      b = F[i].cL.x < F[i].cR.x ? F[i].cL : F[i].cR;
    for (let j = 0; j < 6; j++) {
      const t = (j / 6 + e.t * 0.25) % 1;
      heart(g, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * H * 0.09 - H * 0.02, H * (0.022 + 0.026 * k));
    }
  }
  s.p ||= [];
  if (k > 0.55 && s.p.length < 46 && Math.random() < k) s.p.push({ x: rnd(0, W), y: H * 1.04, v: rnd(0.25, 0.6) * H, s: rnd(0.03, 0.075) * H, w: rnd(0, 6), c: pick([RED, "#ff8fa8", "#ffc2d0"]) });
  s.p = s.p.filter((p) => ((p.y -= p.v * e.dt), p.y > -p.s * 2));
  for (const p of s.p) (g.fillStyle = p.c), heart(g, p.x + Math.sin(e.t * 2 + p.w) * p.s * 0.6, p.y, p.s);
  // 온도계 막대
  const bw = W * 0.5,
    bh = H * 0.045,
    x = (W - bw) / 2,
    y = H * 0.115;
  g.fillStyle = "rgba(255,250,240,.92)";
  g.beginPath();
  g.roundRect(x - 6, y - 6, bw + 12, bh + 12, bh);
  g.fill();
  const gr = g.createLinearGradient(x, 0, x + bw, 0);
  gr.addColorStop(0, "#6fc7ee");
  gr.addColorStop(0.5, YEL);
  gr.addColorStop(1, RED);
  g.fillStyle = gr;
  g.beginPath();
  g.roundRect(x, y, Math.max(bh, bw * k), bh, bh / 2);
  g.fill();
  big(g, `우정 온도 ${s.v.toFixed(1)}도`, W / 2, H * 0.065, H * 0.06);
  tag(g, e, WARM.filter((w) => s.v >= w[0]).at(-1)[1], W / 2, y + bh + H * 0.055, H * 0.042);
}

/* 7. 제비뽑기: 불빛이 돌다가 한 명을 고른다 */
const FATE = ["오늘 매점 쏘는 사람", "다음 발표 1번", "올해의 웃음 버튼", "청소 당번 당첨", "내년 대박 날 사람", "비밀 연예인", "노래 한 곡 부르기", "모두에게 칭찬받기", "급식 1등으로 먹기", "오늘의 주인공"];
function lots(g, e, s) {
  const { W, H } = e,
    F = e.faces;
  g.drawImage(e.cur, 0, 0);
  if (!F.length) return void (s.t = 0);
  s.t = (s.t ?? 0) + e.dt;
  const SPIN = 3;
  if (s.t > SPIN + 5) (s.t = 0), (s.goal = null);
  if (s.goal == null) {
    const o = F.filter((f) => f.id !== s.last);
    s.goal = pick(o.length ? o : F).id; // 연달아 같은 사람은 안 걸린다
    s.word = pick(FATE.filter((w) => w !== s.word));
  }
  let gi = F.findIndex((f) => f.id === s.goal);
  if (gi < 0) (gi = 0), (s.goal = F[0].id);
  const spin = s.t < SPIN,
    steps = 18 - (18 % F.length) + gi, // 점점 느려지다 목표에서 멈춤
    i = spin ? Math.floor(steps * (1 - (1 - s.t / SPIN) ** 2.4)) % F.length : gi,
    f = F[i],
    R = f.h * (spin ? 0.95 : 1.05 + 0.03 * Math.sin(e.t * 6));
  s.d ||= cvs(W, H);
  const q = s.d.getContext("2d");
  q.globalCompositeOperation = "source-over";
  q.clearRect(0, 0, W, H);
  q.fillStyle = "rgba(24,10,40,.72)";
  q.fillRect(0, 0, W, H);
  q.globalCompositeOperation = "destination-out";
  const gr = q.createRadialGradient(f.cx, f.cy - f.h * 0.08, R * 0.75, f.cx, f.cy - f.h * 0.08, R);
  gr.addColorStop(0, "#000");
  gr.addColorStop(1, "rgba(0,0,0,0)");
  q.fillStyle = gr;
  q.fillRect(0, 0, W, H);
  g.drawImage(s.d, 0, 0);
  if (spin) return big(g, "두구두구두구…", W / 2, H * 0.1, H * 0.085, YEL);
  s.last = s.goal;
  crown(g, f);
  // 색종이
  const C = ["#ff5f7e", "#ffd15c", "#45b8f0", "#4fd08a", "#fff"];
  const u = s.t - SPIN;
  for (let k = 0; k < 60; k++) {
    const a = k * 2.4,
      v = 0.3 + ((k * 37) % 100) / 120;
    g.fillStyle = C[k % 5];
    g.save();
    g.translate(f.cx + Math.cos(a) * v * W * 0.36 * Math.min(1, u * 1.6), f.cy + Math.sin(a) * v * H * 0.42 * Math.min(1, u * 1.6) + u * u * H * 0.025);
    g.rotate(a + e.t * 3);
    g.fillRect(-H * 0.012, -H * 0.007, H * 0.024, H * 0.014);
    g.restore();
  }
  tag(g, e, s.word, f.cx, f.chin.y + f.h * 0.36, H * 0.062, RED, "#fff");
}

/* 8. 속마음: 머리 위에 생각 풍선 */
const THINK = ["급식 뭐더라", "나만 잘 나오면 돼", "배고프다", "방금 눈 감았나?", "집에 가고 싶다", "이거 언제 찍어?", "지금 웃어야 돼?", "매점 갈 사람?", "나 좀 귀여운 듯", "옆에 얘 왜 이래", "방학 언제 와", "완전 연예인 된 기분", "앞머리 괜찮지?", "브이 하면 식상한가", "이 사진 평생 간다", "나 지금 진지해"];
function think(g, e, s) {
  const { W, H } = e;
  g.drawImage(e.cur, 0, 0);
  s.w ||= new Map();
  const used = [];
  e.faces.forEach((f, i) => {
    let m = s.w.get(f.id);
    if (!m || e.t - m.t > 6 || (f.open > 0.16 && e.t - m.t > 1.2)) {
      const now = new Set([...s.w.values()].map((v) => v.text));
      m = { t: e.t, text: pick(THINK.filter((w) => !now.has(w))) };
      s.w.set(f.id, m);
    }
    const size = clamp(f.h * 0.17, H * 0.036, H * 0.06),
      pop = Math.min(1, Math.max(0.01, (e.t - m.t + 0.25) * 4));
    g.font = `${size}px ${FAT}`;
    const w = g.measureText(m.text).width + size * 1.6,
      h = size * 2.1;
    let x = clamp(f.top.x + f.w * 0.5, w / 2 + 10, W - w / 2 - 10),
      y = Math.max(h / 2 + 12, f.top.y - f.h * 0.32 - h / 2);
    // 다른 풍선과 겹치면 위나 아래로 비킨다
    for (let k = 0; k < 8; k++) {
      const o = used.find((u) => Math.abs(u.x - x) < (u.w + w) / 2 + 6 && Math.abs(u.y - y) < (u.h + h) / 2 + 6);
      if (!o) break;
      y = o.y - (o.h + h) / 2 - 8 > h / 2 + 8 ? o.y - (o.h + h) / 2 - 8 : o.y + (o.h + h) / 2 + 8;
    }
    used.push({ x, y, w, h });
    g.save();
    g.translate(x, y);
    g.scale(pop, pop);
    g.fillStyle = "#fff";
    g.strokeStyle = INK;
    g.lineWidth = size * 0.11;
    g.beginPath();
    g.roundRect(-w / 2, -h / 2, w, h, h * 0.46);
    g.fill();
    g.stroke();
    g.fillStyle = INK;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(m.text, 0, size * 0.06);
    g.restore();
    const from = { x: clamp(f.top.x + f.w * 0.3, x - w * 0.4, x + w * 0.4), y: y + h / 2 },
      to = { x: f.top.x + f.w * 0.2, y: f.top.y - f.h * 0.06 };
    if (to.y > from.y + size * 0.4)
      for (const [t, r] of [[0.35, 0.2], [0.8, 0.12]]) {
        g.fillStyle = "#fff";
        g.strokeStyle = INK;
        g.lineWidth = size * 0.09;
        g.beginPath();
        g.arc(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, size * r, 0, TAU);
        g.fill();
        g.stroke();
      }
  });
}

const P = (id, name, many, hint, draw, live = true) => ({ id, name, need: { face: 1, many }, live, hint, draw, magic: true, party: true });
export const PARTY = [
  P("board", "단체 변신", 1, "우리 얼굴이 꽃밭, 계란판, 버스, 우주로!", board, false),
  P("mission", "다 같이 미션", 1, "한 명도 빠짐없이 따라 해야 성공!", mission),
  P("feast", "간식 먹방", 1, "입을 벌려 받아먹어요. 고추는 조심!", feast),
  P("vote", "지목 게임", 2, "그 친구 쪽으로 고개를 돌려요", vote),
  P("balance", "밸런스 게임", 1, "고르고 싶은 쪽으로 고개를 기울여요", balance),
  P("bomb", "폭탄 돌리기", 2, "생크림 폭탄이 오면 입을 벌려 넘겨요!", bomb),
  P("tug", "입 줄다리기", 2, "입을 뻐끔뻐끔! 많이 할수록 당겨져요", tug),
  P("rainbowm", "무지개 발사", 1, "입을 크게! 옆 친구와 같이 벌리면 이어져요", rainbow),
  P("swap", "얼굴 바꾸기", 2, "옆 친구와 얼굴이 바뀌었어요", swap, false),
  P("same", "전부 너야", 2, "4초마다 다른 사람 얼굴로 통일!", same, false),
  P("bighead", "왕머리 대결", 1, "입을 크게 벌릴수록 머리가 커져요", bighead, false),
  P("stare", "눈싸움", 1, "먼저 깜빡이면 탈락!", stare),
  P("header", "헤딩 릴레이", 1, "머리로 공을 떨어뜨리지 마요", header),
  P("warm", "우정 온도", 2, "딱 붙을수록 온도가 올라가요", warm),
  P("lots", "제비뽑기", 1, "누가 걸릴까요?", lots),
  P("think", "속마음", 1, "입을 크게 벌리면 속마음이 바뀌어요", think),
];
