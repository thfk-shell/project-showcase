// 다 같이 노는 필터 뒤의 8종: 지목하기 · 얼굴로 하는 미니게임 · 같이 해야 완성되는 효과 · 단체 변신
import { FAT, TAU, cvs, rnd, pick, clamp, RED, YEL, INK, tag, big, crown } from "./partykit.js";
const BLUE = "#3f8fe0",
  GREEN = "#2fa36b";
const mouth = (f) => ({ x: (f.mT.x + f.mB.x) / 2, y: (f.mT.y + f.mB.y) / 2 });
// 고개를 돌린 정도. 화면 왼쪽 -, 오른쪽 +
const yaw = (f) => {
  const a = Math.min(f.left.x, f.right.x);
  return ((f.nose.x - a) / Math.max(1, Math.abs(f.right.x - f.left.x)) - 0.5) * 2;
};
function bubble(g, e, text, y, size, bg = "#fff", fg = INK) {
  g.font = `${size}px ${FAT}`;
  const w = g.measureText(text).width;
  if (w > e.W * 0.84) size *= (e.W * 0.84) / w;
  tag(g, e, text, e.W / 2, y, size, bg, fg);
}
function timer(g, e, k, y, color = YEL) {
  const w = e.W * 0.34,
    h = e.H * 0.018,
    x = (e.W - w) / 2;
  g.fillStyle = "rgba(40,15,25,.55)";
  g.beginPath();
  g.roundRect(x - 4, y - 4, w + 8, h + 8, h);
  g.fill();
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x, y, Math.max(h, w * clamp(k, 0, 1)), h, h / 2);
  g.fill();
}
const under = (f) => f.chin.y + f.h * 0.26;

/* ---------- 간식 먹방: 떨어지는 간식을 입으로 받아먹기 ---------- */
const SNACK = {
  berry(g, r) {
    g.fillStyle = "#f0445f";
    g.beginPath();
    g.moveTo(0, r);
    g.bezierCurveTo(-r * 1.3, r * 0.1, -r, -r * 0.8, 0, -r * 0.55);
    g.bezierCurveTo(r, -r * 0.8, r * 1.3, r * 0.1, 0, r);
    g.fill();
    g.fillStyle = "#ffe08a";
    for (const [x, y] of [[-0.4, -0.15], [0.05, -0.25], [0.45, -0.1], [-0.2, 0.2], [0.25, 0.2], [0, 0.55]]) g.beginPath(), g.ellipse(x * r, y * r, r * 0.05, r * 0.09, 0, 0, TAU), g.fill();
    g.fillStyle = "#3fae62";
    for (let i = -2; i <= 2; i++) g.beginPath(), g.ellipse(i * r * 0.2, -r * 0.68, r * 0.13, r * 0.3, i * 0.45, 0, TAU), g.fill();
  },
  donut(g, r) {
    for (const [c, k] of [["#d99a55", 1], ["#ff8fb1", 0.86]]) g.fillStyle = c, g.beginPath(), g.arc(0, 0, r * k, 0, TAU), g.arc(0, 0, r * (k === 1 ? 0.3 : 0.4), 0, TAU, true), g.fill();
    ["#fff", "#ffe066", "#7fd4f5", "#fff", "#b9f0c0", "#ffe066", "#fff"].forEach((c, i) => {
      g.save();
      g.rotate((i / 7) * TAU);
      g.fillStyle = c;
      g.fillRect(r * 0.55, -r * 0.05, r * 0.2, r * 0.09);
      g.restore();
    });
  },
  rice(g, r) {
    g.fillStyle = "#fff";
    g.strokeStyle = "#ded6cc";
    g.lineWidth = r * 0.06;
    g.beginPath();
    g.moveTo(-r * 0.12, -r * 0.85);
    g.quadraticCurveTo(0, -r, r * 0.12, -r * 0.85);
    g.lineTo(r * 0.95, r * 0.6);
    g.quadraticCurveTo(r, r * 0.85, r * 0.75, r * 0.85);
    g.lineTo(-r * 0.75, r * 0.85);
    g.quadraticCurveTo(-r, r * 0.85, -r * 0.95, r * 0.6);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = "#2d3a34";
    g.fillRect(-r * 0.38, r * 0.15, r * 0.76, r * 0.7);
  },
  fish(g, r) {
    g.fillStyle = "#cf8a3c";
    g.strokeStyle = "#8f5620";
    g.lineWidth = r * 0.09;
    g.lineJoin = "round";
    g.beginPath();
    g.ellipse(-r * 0.18, 0, r * 0.85, r * 0.56, 0, 0.35, TAU - 0.35);
    g.lineTo(r * 1.05, -r * 0.5);
    g.lineTo(r * 0.9, 0);
    g.lineTo(r * 1.05, r * 0.5);
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
    for (const x of [-0.15, 0.12, 0.38]) g.moveTo(x * r, -r * 0.28), g.quadraticCurveTo((x + 0.18) * r, 0, x * r, r * 0.28);
    g.stroke();
    g.fillStyle = "#4a2a10";
    g.beginPath();
    g.arc(-r * 0.62, -r * 0.12, r * 0.09, 0, TAU);
    g.fill();
  },
  chili(g, r) {
    g.fillStyle = "#e3212f";
    g.beginPath();
    g.moveTo(-r * 0.35, -r * 0.6);
    g.bezierCurveTo(r * 0.75, -r * 0.7, r * 0.6, r * 0.6, -r * 0.55, r);
    g.bezierCurveTo(r * 0.05, r * 0.4, -r * 0.2, 0, -r * 0.35, -r * 0.6);
    g.fill();
    g.strokeStyle = "#3fae62";
    g.lineWidth = r * 0.2;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, -r * 0.62);
    g.quadraticCurveTo(r * 0.05, -r * 0.95, r * 0.35, -r);
    g.stroke();
  },
};
const GOOD = ["berry", "donut", "rice", "fish"];
export function feast(g, e, s) {
  const { W, H } = e,
    F = e.faces;
  g.drawImage(e.cur, 0, 0);
  if (!s.n) (s.n = new Map()), (s.it = []), (s.fx = []), (s.t = 0), (s.next = 0);
  if (!F.length && !s.t) return;
  s.t += e.dt;
  const PLAY = 20,
    over = s.t > PLAY;
  if (s.t > PLAY + 6) return void (s.n = null);
  if (!over && F.length && s.t > s.next) {
    // 아무도 없는 데로 떨어지면 심심하니 누군가의 머리 위 근처로 떨어진다
    const f = pick(F);
    s.it.push({ k: Math.random() < 0.2 ? "chili" : pick(GOOD), x: clamp(f.cx + rnd(-1, 1) * f.w * 0.9, H * 0.06, W - H * 0.06), y: -H * 0.08, v: H * rnd(0.3, 0.48), a: rnd(-1, 1), r: H * 0.05 });
    s.next = s.t + 1.15 / Math.sqrt(F.length + 0.5);
  }
  for (const p of s.it) {
    p.y += p.v * e.dt;
    p.a += e.dt * 1.4;
    for (const f of F) {
      const m = mouth(f);
      if (p.eat || f.open < 0.06 || Math.hypot(p.x - m.x, p.y - m.y) > f.w * 0.27 + p.r * 0.4) continue;
      p.eat = true;
      const d = p.k === "chili" ? -2 : 1;
      s.n.set(f.id, Math.max(0, (s.n.get(f.id) || 0) + d));
      s.fx.push({ id: f.id, t: 0, hot: d < 0 });
    }
  }
  s.it = s.it.filter((p) => !p.eat && p.y < H * 1.1 && !(over && p.y < H * 0.1));
  for (const x of s.fx) x.t += e.dt;
  s.fx = s.fx.filter((x) => x.t < (x.hot ? 1.6 : 0.8));
  for (const x of s.fx) {
    const f = F.find((q) => q.id === x.id);
    if (!f) continue;
    const m = mouth(f);
    if (x.hot) {
      // 매워서 불을 뿜는다
      for (let i = 0; i < 9; i++) {
        const k = (i / 9 + x.t * 2.4) % 1;
        g.fillStyle = ["#ff4b2b", "#ff9a2e", "#ffe15c"][i % 3];
        g.globalAlpha = 1 - k * 0.8;
        g.beginPath();
        g.arc(m.x + Math.sin(i * 2.1 + x.t * 9) * f.w * 0.16 * k, m.y + k * f.h * 0.85, f.w * (0.07 + 0.14 * k), 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
    } else big(g, "냠!", m.x + f.w * 0.5, m.y - x.t * f.h * 0.6, H * 0.055, YEL);
  }
  for (const p of s.it) {
    g.save();
    g.translate(p.x, p.y);
    g.rotate(Math.sin(p.a) * 0.5);
    g.shadowColor = "rgba(0,0,0,.35)";
    g.shadowBlur = p.r * 0.3;
    SNACK[p.k](g, p.r);
    g.restore();
  }
  const top = Math.max(0, ...F.map((f) => s.n.get(f.id) || 0));
  for (const f of F) {
    const n = s.n.get(f.id) || 0,
      win = over && n === top && top > 0;
    if (win) crown(g, f);
    tag(g, e, win ? `먹방왕 ${n}개` : `${n}개`, f.cx, under(f), H * 0.045, win ? RED : "#fff", win ? "#fff" : INK);
  }
  if (over) big(g, "잘 먹었습니다!", W / 2, H * 0.1, H * 0.085, YEL);
  else timer(g, e, 1 - s.t / PLAY, H * 0.05);
}

/* ---------- 밸런스 게임: 고개를 기울여 고르기 ---------- */
const BAL = [["평생 라면 못 먹기", "평생 치킨 못 먹기"], ["여름만 있는 세상", "겨울만 있는 세상"], ["시간 멈추기", "하늘 날기"], ["전교 1등", "로또 1등"], ["짜장면", "짬뽕"], ["10년 전으로", "10년 뒤로"], ["폰 없이 한 달", "친구 없이 한 달"], ["부먹", "찍먹"], ["개학 연기", "급식 무한 리필"], ["발표 100번", "시험 100번"], ["아침형 인간", "올빼미형 인간"], ["집에서 뒹굴기", "나가서 놀기"]];
export function balance(g, e, s) {
  const { W, H } = e,
    F = e.faces;
  g.drawImage(e.cur, 0, 0);
  s.t = (s.t ?? 99) + e.dt;
  const ASK = 6;
  if (s.t > ASK + 4) (s.t = 0), (s.q = pick(BAL.filter((q) => q !== s.q))), (s.p = new Map());
  const done = s.t > ASK;
  if (!done) for (const f of F) Math.abs(f.ang) > 0.13 ? s.p.set(f.id, f.ang < 0 ? 0 : 1) : s.p.delete(f.id);
  const n = [0, 1].map((k) => F.filter((f) => s.p.get(f.id) === k).length);
  const w = W * 0.4,
    h = H * 0.12,
    y = H * 0.045;
  s.q.forEach((text, k) => {
    const x = k ? W * 0.53 : W * 0.07,
      lose = done && n[k] < n[1 - k];
    g.save();
    g.globalAlpha = lose ? 0.45 : 1;
    g.fillStyle = k ? RED : BLUE;
    g.shadowColor = "rgba(0,0,0,.35)";
    g.shadowBlur = H * 0.02;
    g.beginPath();
    g.roundRect(x, y, w, h, h * 0.35);
    g.fill();
    g.restore();
    let size = H * 0.056;
    g.font = `${size}px ${FAT}`;
    const tw = g.measureText(text).width;
    if (tw > w * 0.9) size *= (w * 0.9) / tw;
    g.font = `${size}px ${FAT}`;
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, x + w / 2, y + h / 2);
  });
  if (done) {
    const all = F.length > 1 && (n[0] === F.length || n[1] === F.length);
    if (all || !(n[0] + n[1])) big(g, all ? "만장일치!" : "아무도 못 골랐다!", W / 2, H * 0.215, H * 0.07, YEL);
    else big(g, `${n[0]}:${n[1]}`, W / 2, y + h / 2, H * 0.068, YEL);
  }
  else {
    big(g, "VS", W / 2, y + h / 2, H * 0.055);
    timer(g, e, 1 - s.t / ASK, H * 0.19);
  }
  for (const f of F) {
    const k = s.p.get(f.id);
    tag(g, e, k == null ? (done ? "기권" : "고민 중…") : k ? "이쪽 ▶" : "◀ 이쪽", f.cx, under(f), H * 0.042, k == null ? "#fff" : k ? RED : BLUE, k == null ? INK : "#fff");
  }
}

/* ---------- 지목 게임: 고개를 돌려 가리키기 ---------- */
const WHO = ["10년 뒤에 제일 유명할 사람", "오늘 제일 신난 사람", "아침에 제일 못 일어날 사람", "무인도에서 끝까지 살아남을 사람", "제일 먼저 웃음 터질 사람", "몰래 간식 숨겨 둔 사람", "노래방에서 마이크 안 놓을 사람", "비밀 제일 잘 지킬 사람", "좀비가 나타나면 제일 먼저 뛸 사람", "로또 되면 한턱 쏠 사람", "답장 제일 늦는 사람", "우리 중 진짜 대장"];
const aim = (F, i) => {
  const v = yaw(F[i]);
  if (Math.abs(v) < 0.17) return i; // 앞을 보면 나를 지목한 것
  const side = v < 0 ? F.map((_, k) => k).slice(0, i).reverse() : F.map((_, k) => k).slice(i + 1);
  return side.length ? side[Math.min(side.length - 1, Math.floor((Math.abs(v) - 0.17) / 0.24))] : -1;
};
export function vote(g, e, s) {
  const { W, H } = e,
    F = e.faces;
  g.drawImage(e.cur, 0, 0);
  s.t = (s.t ?? 99) + e.dt;
  const ASK = 5.5;
  if (s.t > ASK + 5) (s.t = 0), (s.q = pick(WHO.filter((q) => q !== s.q))), (s.n = null);
  if (F.length < 2) return void (s.t = 98);
  if (s.t <= ASK) {
    s.to = F.map((_, i) => aim(F, i));
    F.forEach((f, i) => {
      const k = s.to[i],
        c = ["#ff5f7e", "#ffd15c", "#45b8f0", "#4fd08a", "#b18cff", "#ff9d4d", "#7ee0d0", "#fff"][i % 8];
      if (k < 0) return tag(g, e, "딴청", f.cx, under(f), H * 0.038, "#fff");
      if (k === i) return tag(g, e, "바로 나", f.cx, under(f), H * 0.038, c);
      // 머리 위로 넘어가는 화살표
      const b = F[k],
        a = { x: f.cx, y: f.top.y - f.h * 0.12 },
        z = { x: b.cx + (f.cx < b.cx ? -1 : 1) * b.w * 0.2, y: b.top.y - b.h * 0.14 },
        m = { x: (a.x + z.x) / 2, y: Math.max(H * 0.2, Math.min(a.y, z.y) - H * 0.14) },
        t = Math.atan2(z.y - m.y, z.x - m.x);
      g.save();
      g.lineCap = g.lineJoin = "round";
      for (const [lw, col] of [[0.026, "#fff"], [0.015, c]]) {
        g.strokeStyle = col;
        g.lineWidth = H * lw;
        g.setLineDash(col === c ? [H * 0.03, H * 0.024] : []);
        g.lineDashOffset = -e.t * H * 0.1;
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.quadraticCurveTo(m.x, m.y, z.x, z.y);
        g.stroke();
        g.setLineDash([]);
        g.beginPath();
        for (const d of [-0.6, 0.6]) g.moveTo(z.x, z.y), g.lineTo(z.x - Math.cos(t + d) * H * 0.045, z.y - Math.sin(t + d) * H * 0.045);
        g.stroke();
      }
      g.restore();
    });
    bubble(g, e, s.q, H * 0.075, H * 0.062);
    return timer(g, e, 1 - s.t / ASK, H * 0.145);
  }
  if (!s.n) {
    s.n = new Map(F.map((f) => [f.id, 0]));
    s.to.forEach((k) => F[k] && s.n.set(F[k].id, s.n.get(F[k].id) + 1));
  }
  const top = Math.max(...s.n.values());
  bubble(g, e, s.q, H * 0.075, H * 0.062, RED, "#fff");
  for (const f of F) {
    const n = s.n.get(f.id) || 0;
    if (top && n === top) crown(g, f);
    tag(g, e, top && n === top ? `${n}표 당첨!` : `${n}표`, f.cx, under(f), H * (top && n === top ? 0.06 : 0.04), top && n === top ? YEL : "#fff");
  }
}

/* ---------- 입 줄다리기: 왼쪽 팀 대 오른쪽 팀 ---------- */
export function tug(g, e, s) {
  const { W, H } = e,
    F = e.faces;
  g.drawImage(e.cur, 0, 0);
  if (F.length < 2) return void (s.t = null);
  if (s.t == null) (s.t = -2), (s.x = 0), (s.v = 0), (s.up = new Map()), (s.win = 0);
  s.t += e.dt;
  const half = Math.floor(F.length / 2),
    team = (i) => (i < half ? -1 : 1);
  if (s.t > 0 && !s.win)
    F.forEach((f, i) => {
      // 벌렸다가 다물었다가 해야 한 번
      if (s.up.get(f.id) && f.open < 0.045) s.up.set(f.id, false);
      else if (!s.up.get(f.id) && f.open > 0.085) {
        s.up.set(f.id, true);
        s.v += (team(i) * 0.42) / (i < half ? half : F.length - half); // 사람 수가 달라도 공평하게
      }
    });
  s.v *= Math.exp(-e.dt * 2.2);
  if (!s.win) s.x += s.v * e.dt;
  if (!s.win && Math.abs(s.x) >= 0.5) (s.win = Math.sign(s.x)), (s.t = 0);
  if (s.win && s.t > 5) return void (s.t = null);
  const y = H * 0.8,
    x = W / 2 + clamp(s.x, -0.5, 0.5) * W * 0.62,
    shake = Math.sin(e.t * 34) * H * 0.004;
  g.fillStyle = "rgba(255,255,255,.75)";
  for (const k of [-0.31, 0.31]) g.fillRect(W / 2 + k * W - 3, y - H * 0.07, 6, H * 0.14);
  g.lineCap = "round";
  for (const [lw, c, d] of [[0.05, "#7b4a22", []], [0.036, "#d8a566", []], [0.036, "#b9803f", [H * 0.012, H * 0.03]]]) {
    g.strokeStyle = c;
    g.lineWidth = H * lw;
    g.lineCap = d.length ? "butt" : "round";
    g.setLineDash(d);
    g.lineDashOffset = -(x - W / 2);
    g.beginPath();
    g.moveTo(-20, y + shake);
    g.lineTo(W + 20, y - shake);
    g.stroke();
  }
  g.setLineDash([]);
  g.fillStyle = RED;
  g.beginPath();
  g.moveTo(x - H * 0.022, y - H * 0.035);
  g.lineTo(x + H * 0.022, y - H * 0.035);
  g.lineTo(x + H * 0.03, y + H * 0.1);
  g.lineTo(x, y + H * 0.07);
  g.lineTo(x - H * 0.03, y + H * 0.1);
  g.closePath();
  g.fill();
  F.forEach((f, i) => {
    const mine = team(i) === s.win;
    if (s.win && mine) crown(g, f);
    tag(g, e, s.win ? (mine ? "승리!" : "으악") : team(i) < 0 ? "파랑 팀" : "빨강 팀", f.cx, under(f), H * 0.042, team(i) < 0 ? BLUE : RED, "#fff");
  });
  if (s.win) big(g, s.win < 0 ? "파랑 팀 승리!" : "빨강 팀 승리!", W / 2, H * 0.12, H * 0.1, YEL);
  else big(g, s.t < 0 ? `준비 ${Math.ceil(-s.t)}` : "영차! 영차!", W / 2, H * 0.1, H * 0.085, s.t < 0 ? "#fff" : YEL);
}

/* ---------- 생크림 폭탄 돌리기 ---------- */
export function bomb(g, e, s) {
  const { W, H } = e,
    F = e.faces;
  g.drawImage(e.cur, 0, 0);
  if (F.length < 2) return void (s.t = null);
  const at = (f) => ({ x: f.top.x, y: f.top.y - f.h * 0.3 });
  if (s.t == null) {
    const f = pick(F);
    Object.assign(s, { t: 0, id: f.id, hold: 0, end: rnd(8, 14), boom: 0, from: { x: W / 2, y: -H * 0.1 } });
  }
  let me = F.find((f) => f.id === s.id);
  if (!me && s.boom) return void (s.t = null);
  if (!me) (me = pick(F)), (s.id = me.id), (s.hold = 0);
  s.t += e.dt;
  s.hold += e.dt;
  const r = H * 0.065;
  if (!s.boom) {
    if (s.hold > 0.8 && me.open > 0.1) {
      s.from = at(me);
      me = pick(F.filter((f) => f.id !== me.id));
      s.id = me.id;
      s.hold = 0;
    }
    if (s.t > s.end && s.hold > 0.5) (s.boom = 1), (s.t = 0);
  }
  if (!s.boom) {
    const k = Math.min(1, s.hold / 0.4),
      p = at(me),
      hot = clamp(s.t / s.end, 0, 1),
      x = s.from.x + (p.x - s.from.x) * k,
      y = Math.max(r * 1.7, s.from.y + (p.y - s.from.y) * k - Math.sin(k * Math.PI) * H * 0.16);
    g.save();
    g.translate(x, y);
    g.rotate(Math.sin(e.t * (6 + hot * 22)) * 0.12);
    const z = 1 + Math.abs(Math.sin(e.t * (3 + hot * 9))) * 0.14;
    g.scale(z, z);
    g.shadowColor = `rgba(255,60,40,${0.3 + hot * 0.6})`;
    g.shadowBlur = r * (0.4 + hot);
    g.fillStyle = "#2b2733";
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
    g.shadowColor = "transparent";
    g.fillRect(-r * 0.24, -r * 1.2, r * 0.48, r * 0.35);
    g.fillStyle = "rgba(255,255,255,.35)";
    g.beginPath();
    g.ellipse(-r * 0.4, -r * 0.4, r * 0.2, r * 0.3, 0.7, 0, TAU);
    g.fill();
    g.strokeStyle = "#d8b98a";
    g.lineWidth = r * 0.13;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, -r * 1.15);
    g.quadraticCurveTo(r * 0.15, -r * 1.7, r * 0.65, -r * 1.55);
    g.stroke();
    g.translate(r * 0.7, -r * 1.55);
    for (let i = 0; i < 8; i++) {
      g.rotate(TAU / 8);
      g.fillStyle = i % 2 ? "#ffe15c" : "#ff7a2e";
      g.beginPath();
      g.ellipse(r * 0.22 + Math.random() * r * 0.1, 0, r * 0.2, r * 0.05, 0, 0, TAU);
      g.fill();
    }
    g.restore();
    return bubble(g, e, hot > 0.6 ? "곧 터진다!!" : "째깍째깍…", H * 0.075, H * 0.06, hot > 0.6 ? RED : "#fff", hot > 0.6 ? "#fff" : INK);
  }
  if (s.t > 5) return void (s.t = null);
  // 펑: 생크림 범벅. 눈·코는 보이게 이마, 볼, 턱에 튄다
  const grow = Math.min(1, s.t * 5),
    u = me.w;
  g.save();
  g.translate(me.cx, me.cy);
  g.rotate(me.ang);
  const blob = (x, y, r, drip) => {
    const R = r * u * grow;
    g.beginPath();
    for (let q = 0; q < 7; q++) {
      // 작은 동그라미를 둘러 붙여 몽글몽글하게
      const a = (q / 7) * TAU + x * 9,
        X = x * u + Math.cos(a) * R * 0.62,
        Y = y * u + Math.sin(a) * R * 0.5,
        z = R * (0.42 + 0.1 * Math.sin(q * 2.4 + x * 20));
      g.moveTo(X + z, Y);
      g.arc(X, Y, z, 0, TAU);
    }
    g.moveTo(x * u + R * 0.7, y * u);
    g.ellipse(x * u, y * u, R * 0.7, R * 0.58, 0, 0, TAU);
    if (drip) g.roundRect(x * u - R * 0.28, y * u, R * 0.56, R * 0.9 + Math.min(1, s.t / 3) * drip * u, R * 0.28);
  };
  const SPOT = [[-0.22, -0.6, 0.2, 0], [0.06, -0.68, 0.25, 0], [0.32, -0.56, 0.18, 0.05], [-0.42, 0.2, 0.17, 0.16], [0.44, 0.16, 0.18, 0.22], [-0.1, 0.62, 0.19, 0.08], [0.17, 0.58, 0.15, 0], [-0.52, -0.22, 0.1, 0.1], [0.55, -0.2, 0.09, 0]];
  g.lineJoin = "round";
  g.shadowColor = "rgba(90,50,40,.45)";
  g.shadowBlur = u * 0.05;
  g.shadowOffsetY = u * 0.02;
  g.fillStyle = "#fffaf2";
  for (const [x, y, r, d] of SPOT) blob(x, y, r, d), g.fill();
  g.shadowColor = "transparent";
  g.strokeStyle = "rgba(235,205,190,.9)";
  g.lineWidth = u * 0.018;
  for (const [x, y, r] of SPOT) g.beginPath(), g.arc(x * u, y * u, r * u * 0.5 * grow, 0.4, 2.6), g.stroke();
  // 머리 위 체리
  g.fillStyle = "#e3213f";
  g.beginPath();
  g.arc(0.06 * u, -0.92 * u, 0.1 * u * grow, 0, TAU);
  g.fill();
  g.fillStyle = "rgba(255,255,255,.7)";
  g.beginPath();
  g.arc(0.03 * u, -0.955 * u, 0.025 * u * grow, 0, TAU);
  g.fill();
  g.strokeStyle = "#5a8f3c";
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(0.07 * u, -1 * u);
  g.quadraticCurveTo(0.1 * u, -1.15 * u, 0.2 * u, -1.18 * u);
  g.stroke();
  g.restore();
  if (s.t < 0.7) {
    const k = s.t / 0.7,
      R = me.h * (0.5 + k * 1.6);
    g.save();
    g.globalAlpha = 1 - k;
    g.translate(me.cx, me.cy);
    for (const [q, c] of [[1, "#ff9db5"], [0.76, "#ffe08a"], [0.5, "#fffaf2"]]) {
      g.fillStyle = c;
      g.beginPath();
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * TAU,
          d = R * q * (i % 2 ? 0.66 : 1);
        g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
      }
      g.fill();
    }
    g.restore();
  }
  big(g, "펑!!", clamp(me.cx, H * 0.2, W - H * 0.2), Math.max(H * 0.12, me.top.y - me.h * 0.62), H * 0.12 * (1 + Math.max(0, 0.4 - s.t)), YEL, RED);
  for (const f of F) if (f !== me) tag(g, e, "살았다!", f.cx, under(f), H * 0.045, GREEN, "#fff");
}

/* ---------- 다 같이 미션: 한 명이라도 못 하면 실패 ---------- */
const close = (f, F) => F.length < 2 || F.some((o) => o !== f && Math.hypot(o.cx - f.cx, o.cy - f.cy) < ((o.w + f.w) / 2) * 1.5);
const TODO = [
  ["입 크게 벌리기", (f) => f.open > 0.12],
  ["두 눈 꼭 감기", (f, F, b) => f.eye < b.eye * 0.55],
  ["◀ 왼쪽으로 갸우뚱", (f) => f.ang < -0.17],
  ["오른쪽으로 갸우뚱 ▶", (f) => f.ang > 0.17],
  ["◀ 왼쪽 보기", (f) => yaw(f) < -0.24],
  ["오른쪽 보기 ▶", (f) => yaw(f) > 0.24],
  ["카메라에 얼굴 들이밀기", (f, F, b) => f.w > b.w * 1.22],
  ["옆 친구와 딱 붙기", close, 2],
];
export function mission(g, e, s) {
  const { W, H } = e,
    F = e.faces;
  g.drawImage(e.cur, 0, 0);
  s.b ||= new Map();
  s.n ??= 0;
  const LIM = 5;
  if (!F.length) return void (s.m = null);
  // 평소 눈 크기와 얼굴 크기를 천천히 따라가며 기억한다
  for (const f of F) {
    const b = s.b.get(f.id);
    if (!b) s.b.set(f.id, { eye: f.eye, w: f.w });
    else if (s.st !== "go") (b.eye = Math.max(f.eye, b.eye * 0.996)), (b.w += (f.w - b.w) * Math.min(1, e.dt * 2));
  }
  if (!s.m || (s.st !== "go" && s.t > 2.6)) {
    if (s.st === "no") s.n = 0;
    s.m = pick(TODO.filter((m) => m !== s.m && F.length >= (m[2] || 1)));
    s.st = "go";
    s.t = s.ok = 0;
  }
  s.t += e.dt;
  const good = F.map((f) => s.m[1](f, F, s.b.get(f.id)));
  if (s.st === "go") {
    s.ok = good.every(Boolean) && s.t > 0.6 ? s.ok + e.dt : 0;
    if (s.ok > 0.45) (s.st = "ok"), (s.t = 0), s.n++;
    else if (s.t > LIM) (s.st = "no"), (s.t = 0), (s.bad = new Set(F.filter((_, i) => !good[i]).map((f) => f.id)));
  }
  F.forEach((f, i) => {
    if (s.st === "no") return s.bad.has(f.id) && tag(g, e, "범인!", f.cx, under(f), H * 0.055, RED, "#fff");
    const y = s.st === "ok" || good[i];
    tag(g, e, y ? "좋아!" : "아직…", f.cx, under(f), H * 0.042, y ? GREEN : "#fff", y ? "#fff" : INK);
  });
  if (s.st === "ok") {
    const C = ["#ff5f7e", YEL, "#45b8f0", "#4fd08a", "#fff"];
    for (let i = 0; i < 70; i++) {
      g.save();
      g.translate(((i * 137) % 997) / 997 * W, ((((i * 71) % 311) / 311) * 0.9 + s.t * 0.45) * H - H * 0.35);
      g.rotate(i + e.t * 4);
      g.fillStyle = C[i % 5];
      g.fillRect(-H * 0.013, -H * 0.007, H * 0.026, H * 0.014);
      g.restore();
    }
    big(g, `성공! ${s.n}번 연속`, W / 2, H * 0.11, H * 0.1, YEL);
  } else if (s.st === "no") big(g, "아깝다!", W / 2, H * 0.11, H * 0.1);
  else {
    bubble(g, e, s.m[0], H * 0.08, H * 0.072, YEL);
    timer(g, e, 1 - s.t / LIM, H * 0.155, s.t > LIM * 0.65 ? RED : YEL);
  }
}

/* ---------- 무지개 발사: 둘이 같이 벌리면 입과 입이 이어진다 ---------- */
const BOW = ["#ff5a6e", "#ff9f45", "#ffe15c", "#5fd283", "#4fb4f5", "#a283f5"];
export function rainbow(g, e, s) {
  const { H } = e,
    F = e.faces;
  g.drawImage(e.cur, 0, 0);
  s.k ||= new Map();
  const L = F.map((f) => {
    const k = clamp((s.k.get(f.id) || 0) + (f.open > 0.06 ? 3 : -4) * e.dt, 0, 1);
    s.k.set(f.id, k);
    const w = Math.max(f.w * 0.2, Math.hypot(f.mR.x - f.mL.x, f.mR.y - f.mL.y) * 0.8);
    return { f, k, m: mouth(f), w, tied: false };
  });
  const band = (pts, w) => {
    // pts: 가운데 선 위의 점과 수직 방향
    g.lineCap = "butt";
    g.lineJoin = "round";
    BOW.forEach((c, i) => {
      g.strokeStyle = c;
      g.lineWidth = w / 6 + 1.5;
      g.beginPath();
      for (const p of pts) g.lineTo(p.x + p.nx * w * ((i + 0.5) / 6 - 0.5), p.y + p.ny * w * ((i + 0.5) / 6 - 0.5));
      g.stroke();
    });
  };
  const star = (x, y, r) => {
    g.fillStyle = "#fff";
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + e.t * 2,
        d = i % 2 ? r * 0.35 : r;
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    g.fill();
  };
  for (let i = 1; i < L.length; i++) {
    const a = L[i - 1],
      b = L[i],
      k = Math.min(a.k, b.k);
    if (k <= 0) continue;
    a.tied = b.tied = true;
    const N = 26,
      lift = H * 0.13 + Math.abs(b.m.x - a.m.x) * 0.22,
      draw = (from, to, rev) => {
        const pts = [];
        for (let j = 0; j <= N; j++) {
          const t = from + ((to - from) * j) / N,
            x = a.m.x + (b.m.x - a.m.x) * t,
            y = a.m.y + (b.m.y - a.m.y) * t - Math.sin(t * Math.PI) * lift + Math.sin(t * 9 - e.t * 7) * H * 0.008,
            dx = b.m.x - a.m.x,
            dy = b.m.y - a.m.y - Math.cos(t * Math.PI) * Math.PI * lift,
            d = Math.hypot(dx, dy) || 1;
          pts.push({ x, y, nx: -dy / d, ny: dx / d });
        }
        band(pts, ((a.w + b.w) / 2) * 0.9);
      };
    // 양쪽에서 뻗어 나와 가운데서 만난다
    if (k < 1) draw(0, k / 2), draw(1 - k / 2, 1);
    else {
      draw(0, 1);
      for (let j = 0; j < 7; j++) {
        const t = (j / 7 + e.t * 0.12) % 1;
        star(a.m.x + (b.m.x - a.m.x) * t, a.m.y + (b.m.y - a.m.y) * t - Math.sin(t * Math.PI) * lift + Math.sin(j * 4) * a.w * 0.6, H * (0.012 + 0.012 * Math.abs(Math.sin(e.t * 4 + j))));
      }
      tag(g, e, "연결!", (a.m.x + b.m.x) / 2, (a.m.y + b.m.y) / 2 - lift - H * 0.09, H * 0.045);
    }
  }
  for (const { f, k, m, w, tied } of L) {
    if (tied || k <= 0) continue;
    const len = (H - m.y + H * 0.05) * k,
      pts = [];
    for (let j = 0; j <= 20; j++) {
      const t = j / 20;
      pts.push({ x: m.x + Math.sin(t * 6 - e.t * 8) * w * 0.12 * t, y: m.y + len * t, nx: 1, ny: 0 });
    }
    // 아래로 갈수록 넓어지는 폭포
    BOW.forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath();
      const at = (p, t, u) => [p.x + w * (1 + t * 0.9) * (u / 6 - 0.5), p.y];
      pts.forEach((p, j) => g.lineTo(...at(p, j / 20, i)));
      [...pts].reverse().forEach((p, j) => g.lineTo(...at(p, 1 - j / 20, i + 1.06)));
      g.fill();
    });
    for (let j = 0; j < 6; j++) {
      const t = (j / 6 + e.t * 0.5) % 1;
      if (t < k) star(m.x + Math.sin(j * 5) * w * (0.7 + t), m.y + (H - m.y) * t, H * (0.01 + 0.014 * Math.abs(Math.sin(e.t * 5 + j))));
    }
  }
}

/* ---------- 단체 변신: 우리 얼굴로 꽃밭 · 계란판 · 버스 · 우주 ---------- */
// 얼굴을 타원으로 오려 (x,y)에 높이 h로 붙인다. 고개 기울기와 표정은 그대로 산다
function face(g, e, s, f, x, y, h, turn = 0) {
  const c = (s.cut ||= cvs(8, 8)),
    k = h / f.h,
    rx = Math.min(f.w * 0.6, f.h * 0.52) * k,
    ry = f.h * 0.6 * k;
  c.width = Math.ceil(rx * 2);
  c.height = Math.ceil(ry * 2);
  const q = c.getContext("2d");
  q.imageSmoothingQuality = "high";
  q.beginPath();
  q.ellipse(rx, ry, rx - 1, ry - 1, 0, 0, TAU);
  q.clip();
  q.translate(rx, ry);
  q.rotate(-f.ang);
  q.scale(k, k);
  q.drawImage(e.cur, -f.cx, -f.cy + f.h * 0.03);
  g.save();
  g.translate(x, y);
  g.rotate(turn + f.ang * 0.8);
  g.drawImage(c, -rx, -ry);
  g.restore();
  return { rx, ry };
}
const sky = (g, W, H, a, b) => {
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, a);
  gr.addColorStop(1, b);
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
};
const SCENE = {
  flower(g, e, s, F) {
    const { W, H } = e;
    sky(g, W, H, "#9fdcf7", "#e6f8ef");
    g.fillStyle = "#fff";
    for (const [x, y, r] of [[0.14, 0.12, 0.05], [0.19, 0.1, 0.07], [0.25, 0.125, 0.05], [0.74, 0.08, 0.045], [0.79, 0.065, 0.06], [0.845, 0.085, 0.04]]) g.beginPath(), g.arc(((x + e.t * 0.006) % 1.1) * W, y * H, r * H, 0, TAU), g.fill();
    for (const [c, y, a] of [["#a8dc9a", 0.72, 0.05], ["#7cc67c", 0.82, 0.04]]) {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, H);
      for (let i = 0; i <= 20; i++) g.lineTo((i / 20) * W, H * (y + Math.sin(i * 0.7 + y * 9) * a));
      g.lineTo(W, H);
      g.fill();
    }
    const S = [[0.11, 0.42, 0.17], [0.3, 0.3, 0.2], [0.5, 0.45, 0.24], [0.7, 0.29, 0.2], [0.89, 0.43, 0.17], [0.205, 0.68, 0.16], [0.795, 0.68, 0.16]],
      C = ["#ff8fae", "#ffd15c", "#ff6b81", "#b79cf5", "#ff9d5c", "#7cc8f2", "#ffc0d4"];
    S.forEach(([x, y, h], i) => {
      const a = Math.sin(e.t * 1.6 + i * 1.3) * 0.07,
        X = x * W + a * H * 0.35,
        Y = y * H,
        R = h * H;
      g.strokeStyle = "#4da35c";
      g.lineWidth = H * 0.016;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(x * W, H * 1.02);
      g.quadraticCurveTo(x * W, (Y + H) / 2, X, Y);
      g.stroke();
      g.fillStyle = "#4da35c";
      for (const d of [-1, 1]) g.beginPath(), g.ellipse(x * W + d * H * 0.045, Y + (H - Y) * 0.66, H * 0.05, H * 0.02, -d * 0.5, 0, TAU), g.fill();
      g.save();
      g.translate(X, Y);
      g.rotate(a * 2);
      g.fillStyle = C[i];
      for (let k = 0; k < 10; k++) g.rotate(TAU / 10), g.beginPath(), g.ellipse(R * 0.74, 0, R * 0.34, R * 0.21, 0, 0, TAU), g.fill();
      g.fillStyle = "#fff3cf";
      g.beginPath();
      g.arc(0, 0, R * 0.68, 0, TAU);
      g.fill();
      g.restore();
      face(g, e, s, F[i % F.length], X, Y, R, a * 2);
    });
  },
  egg(g, e, s, F) {
    const { W, H } = e;
    sky(g, W, H, "#ffe9a8", "#ffd57a");
    big(g, "신선한 우리 반 특란", W / 2, H * 0.09, H * 0.075, "#fff", "#a2622b");
    for (let r = 0; r < 2; r++) {
      const y = H * (0.42 + r * 0.36);
      for (let i = 0; i < 5; i++) {
        const n = r * 5 + i,
          x = W * (0.14 + i * 0.18),
          b = Math.max(0, Math.sin(e.t * 3 + n * 2.1)) * H * 0.018,
          h = H * 0.205;
        g.fillStyle = ["#fbe3cb", "#f6d2b0", "#fff1e2"][n % 3];
        g.strokeStyle = "rgba(150,90,40,.35)";
        g.lineWidth = H * 0.004;
        g.beginPath();
        g.ellipse(x, y - b, h * 0.62, h * 0.8, 0, 0, TAU);
        g.fill();
        g.stroke();
        face(g, e, s, F[n % F.length], x, y - b, h * 0.92);
      }
      // 계란판
      g.fillStyle = "#9c8f86";
      g.beginPath();
      g.moveTo(W * 0.02, y + H * 0.2);
      g.lineTo(W * 0.02, y + H * 0.1);
      for (let i = 0; i < 5; i++) {
        const x = W * (0.14 + i * 0.18);
        g.lineTo(x - W * 0.085, y + H * 0.07);
        g.quadraticCurveTo(x, y + H * 0.17, x + W * 0.085, y + H * 0.07);
      }
      g.lineTo(W * 0.98, y + H * 0.1);
      g.lineTo(W * 0.98, y + H * 0.2);
      g.fill();
      g.fillStyle = "rgba(0,0,0,.12)";
      g.fillRect(W * 0.02, y + H * 0.17, W * 0.96, H * 0.03);
    }
  },
  bus(g, e, s, F) {
    const { W, H } = e;
    sky(g, W, H, "#8fd3f7", "#e9f7ff");
    const off = (e.t * 0.16) % 1;
    for (let i = -1; i < 6; i++) {
      const x = (i / 5 + (1 - off) / 5) * W * 1.1;
      g.fillStyle = "#8ccf8f";
      g.beginPath();
      g.arc(x, H * 0.68, H * 0.13, 0, TAU);
      g.arc(x + H * 0.13, H * 0.7, H * 0.1, 0, TAU);
      g.fill();
    }
    g.fillStyle = "#6b6673";
    g.fillRect(0, H * 0.8, W, H * 0.2);
    g.fillStyle = "#fff";
    for (let i = -1; i < 8; i++) g.fillRect((i / 7 + ((1 - (e.t * 0.9) % 1)) / 7) * W, H * 0.915, W * 0.07, H * 0.014);
    const j = Math.sin(e.t * 13) * H * 0.004,
      top = H * 0.17 + j;
    g.fillStyle = "#ffc83d";
    g.beginPath();
    g.roundRect(W * 0.035, top, W * 0.93, H * 0.62, [H * 0.08, H * 0.13, H * 0.04, H * 0.04]);
    g.fill();
    g.fillStyle = "#e9a51e";
    g.fillRect(W * 0.035, top + H * 0.42, W * 0.93, H * 0.022);
    big(g, "하이브리드 스쿨버스", W / 2, top + H * 0.505, H * 0.07, "#fff", "#8a4a12");
    for (let i = 0; i < 5; i++) {
      const x = W * (0.133 + i * 0.1835),
        y = top + H * 0.225,
        w = W * 0.166,
        h = H * 0.33;
      g.fillStyle = "#5d8fae";
      g.beginPath();
      g.roundRect(x - w / 2, y - h / 2, w, h, H * 0.035);
      g.fill();
      g.save();
      g.clip();
      face(g, e, s, F[i % F.length], x + Math.sin(e.t * 2 + i) * w * 0.05, y + H * 0.02 + Math.abs(Math.sin(e.t * 5 + i * 1.7)) * -H * 0.012, H * 0.235);
      g.restore();
      g.strokeStyle = "#fff6dc";
      g.lineWidth = H * 0.012;
      g.beginPath();
      g.roundRect(x - w / 2, y - h / 2, w, h, H * 0.035);
      g.stroke();
    }
    for (const x of [0.2, 0.78]) {
      g.fillStyle = "#2f2b36";
      g.beginPath();
      g.arc(W * x, H * 0.8, H * 0.088, 0, TAU);
      g.fill();
      g.fillStyle = "#d9d5de";
      g.beginPath();
      g.arc(W * x, H * 0.8, H * 0.045, 0, TAU);
      g.fill();
      g.strokeStyle = "#2f2b36";
      g.lineWidth = H * 0.01;
      g.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = e.t * 7 + (k * TAU) / 6;
        g.moveTo(W * x - Math.cos(a) * H * 0.04, H * 0.8 - Math.sin(a) * H * 0.04);
        g.lineTo(W * x + Math.cos(a) * H * 0.04, H * 0.8 + Math.sin(a) * H * 0.04);
      }
      g.stroke();
    }
  },
  space(g, e, s, F) {
    const { W, H } = e;
    sky(g, W, H, "#1b1642", "#4a2b73");
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(255,255,255,${0.35 + 0.6 * Math.abs(Math.sin(e.t * 1.5 + i))})`;
      g.beginPath();
      g.arc((((i * 137.5) % 1000) / 1000) * W, (((i * 73.3) % 1000) / 1000) * H, H * (i % 9 ? 0.0025 : 0.0055), 0, TAU);
      g.fill();
    }
    const O = [[0.27, 0.32, 0.13, "#ffb0c8", 0], [0.27, 0.32, 0.13, "#8fd8ff", 0.5], [0.4, 0.37, 0.165, "#a9e5b4", 0.12], [0.4, 0.37, 0.165, "#ffd98a", 0.45], [0.4, 0.37, 0.165, "#c9b0ff", 0.78]];
    g.strokeStyle = "rgba(255,255,255,.25)";
    g.lineWidth = H * 0.004;
    g.setLineDash([H * 0.012, H * 0.014]);
    for (const i of [0, 2]) g.beginPath(), g.ellipse(W / 2, H / 2, O[i][0] * W, O[i][1] * H, 0, 0, TAU), g.stroke();
    g.setLineDash([]);
    const big0 = Math.floor(e.t / 6) % F.length, // 가운데 태양은 돌아가며
      P = O.map(([rx, ry, h, c, a], i) => {
        const t = (a + e.t * 0.035) * TAU;
        return { x: W / 2 + Math.cos(t) * rx * W, y: H / 2 + Math.sin(t) * ry * H, z: Math.sin(t), h, c, i };
      });
    const sun = () => {
      const R = H * 0.2;
      g.save();
      g.translate(W / 2, H / 2);
      g.rotate(e.t * 0.3);
      for (let k = 0; k < 14; k++) {
        g.rotate(TAU / 14);
        g.fillStyle = k % 2 ? "#ffd15c" : "#ff9d3c";
        g.beginPath();
        g.moveTo(R * 0.95, -R * 0.17);
        g.lineTo(R * (1.32 + 0.06 * Math.sin(e.t * 5 + k)), 0);
        g.lineTo(R * 0.95, R * 0.17);
        g.fill();
      }
      g.fillStyle = "#ffc23c";
      g.beginPath();
      g.arc(0, 0, R, 0, TAU);
      g.fill();
      g.restore();
      face(g, e, s, F[big0], W / 2, H / 2, R * 1.5);
    };
    const planet = (p) => {
      const R = p.h * H * 0.72 * (1 + p.z * 0.12);
      g.fillStyle = p.c;
      g.beginPath();
      g.arc(p.x, p.y, R, 0, TAU);
      g.fill();
      face(g, e, s, F[(big0 + 1 + p.i) % F.length], p.x, p.y, R * 1.42);
      if (p.i % 2 === 0) {
        g.strokeStyle = "rgba(255,255,255,.85)";
        g.lineWidth = R * 0.12;
        g.beginPath();
        g.ellipse(p.x, p.y + R * 0.25, R * 1.45, R * 0.4, -0.25, 0.12, Math.PI - 0.12); // 고리는 턱 아래로만 지난다
        g.stroke();
      }
    };
    P.sort((a, b) => a.z - b.z);
    for (const p of P) if (p.z < 0) planet(p);
    sun();
    for (const p of P) if (p.z >= 0) planet(p);
  },
};
const TOUR = ["flower", "egg", "bus", "space"];
export function board(g, e, s) {
  if (!e.faces.length && !s.had) return void g.drawImage(e.cur, 0, 0);
  if (!e.faces.length) return; // 잠깐 놓치면 앞 장면을 그대로 둔다
  s.had = true;
  s.t0 ??= e.t;
  SCENE[TOUR[Math.floor((e.t - s.t0) / 8) % TOUR.length]](g, e, s, e.faces);
}
