// 얼굴에 붙는 스티커 · 움직이는 효과 (2D 캔버스, 사진에도 그대로 찍힘)
import { heart, star } from "./frames.js";

// 얼굴 기준 좌표계: 원점=이마(top), x=오른쪽, y=턱 방향, 단위 U=얼굴 폭
function frame(g, f, at = f.top) {
  g.save();
  g.translate(at.x, at.y);
  g.rotate(f.ang);
  return f.w;
}

function dogEars(g, U) {
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    g.fillStyle = "#7a4a2b";
    g.beginPath();
    g.moveTo(0.22 * U, -0.32 * U);
    g.bezierCurveTo(0.5 * U, -0.5 * U, 0.78 * U, -0.25 * U, 0.74 * U, 0.15 * U);
    g.bezierCurveTo(0.72 * U, 0.42 * U, 0.55 * U, 0.5 * U, 0.48 * U, 0.3 * U);
    g.bezierCurveTo(0.42 * U, 0.08 * U, 0.36 * U, -0.1 * U, 0.22 * U, -0.32 * U);
    g.fill();
    g.fillStyle = "#b9805a";
    g.beginPath();
    g.moveTo(0.32 * U, -0.25 * U);
    g.bezierCurveTo(0.52 * U, -0.32 * U, 0.66 * U, -0.12 * U, 0.64 * U, 0.12 * U);
    g.bezierCurveTo(0.62 * U, 0.3 * U, 0.55 * U, 0.32 * U, 0.52 * U, 0.2 * U);
    g.bezierCurveTo(0.47 * U, 0.02 * U, 0.42 * U, -0.12 * U, 0.32 * U, -0.25 * U);
    g.fill();
    g.restore();
  }
}
function pointyEars(g, U, outer, inner, tall = 1) {
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    g.fillStyle = outer;
    g.beginPath();
    g.moveTo(0.12 * U, -0.18 * U);
    g.quadraticCurveTo(0.3 * U, -0.62 * U * tall, 0.42 * U, -0.66 * U * tall);
    g.quadraticCurveTo(0.5 * U, -0.35 * U, 0.5 * U, -0.05 * U);
    g.closePath();
    g.fill();
    g.fillStyle = inner;
    g.beginPath();
    g.moveTo(0.2 * U, -0.2 * U);
    g.quadraticCurveTo(0.33 * U, -0.5 * U * tall, 0.4 * U, -0.53 * U * tall);
    g.quadraticCurveTo(0.44 * U, -0.32 * U, 0.43 * U, -0.12 * U);
    g.closePath();
    g.fill();
    g.restore();
  }
}
function bunnyEars(g, U) {
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    g.translate(0.18 * U, -0.2 * U);
    g.rotate(0.18);
    g.fillStyle = "#ffffff";
    g.strokeStyle = "rgba(0,0,0,.12)";
    g.lineWidth = U * 0.012;
    g.beginPath();
    g.ellipse(0, -0.42 * U, 0.13 * U, 0.46 * U, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = "#ffb3c7";
    g.beginPath();
    g.ellipse(0, -0.42 * U, 0.07 * U, 0.36 * U, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}
function nose(g, f, w, h, col, shine = true) {
  g.save();
  g.translate(f.nose.x, f.nose.y);
  g.rotate(f.ang);
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
  g.fill();
  if (shine) {
    g.fillStyle = "rgba(255,255,255,.75)";
    g.beginPath();
    g.ellipse(-w * 0.35, -h * 0.4, w * 0.25, h * 0.2, -0.4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
function whiskers(g, f) {
  const U = f.w;
  g.save();
  g.translate(f.nose.x, f.nose.y);
  g.rotate(f.ang);
  g.strokeStyle = "#2b2b2b";
  g.lineWidth = U * 0.012;
  g.lineCap = "round";
  for (const s of [-1, 1])
    for (const a of [-0.18, 0, 0.18]) {
      g.beginPath();
      g.moveTo(s * 0.13 * U, 0.05 * U);
      g.quadraticCurveTo(s * 0.3 * U, (0.05 + a * 0.4) * U, s * 0.46 * U, (0.05 + a) * U);
      g.stroke();
    }
  g.restore();
}
function catNose(g, f) {
  const U = f.w;
  g.save();
  g.translate(f.nose.x, f.nose.y);
  g.rotate(f.ang);
  g.fillStyle = "#ff8fab";
  g.beginPath();
  g.moveTo(-0.06 * U, -0.03 * U);
  g.quadraticCurveTo(0, -0.06 * U, 0.06 * U, -0.03 * U);
  g.quadraticCurveTo(0.01 * U, 0.05 * U, 0, 0.05 * U);
  g.quadraticCurveTo(-0.01 * U, 0.05 * U, -0.06 * U, -0.03 * U);
  g.fill();
  g.restore();
}
function tongue(g, f) {
  if (f.open < 0.07) return;
  const U = f.w,
    len = Math.min(0.35, 0.12 + f.open * 1.6) * U;
  g.save();
  g.translate(f.mB.x, f.mB.y - 0.03 * U);
  g.rotate(f.ang);
  g.fillStyle = "#ff6f91";
  g.beginPath();
  g.moveTo(-0.1 * U, 0);
  g.lineTo(-0.1 * U, len - 0.1 * U);
  g.quadraticCurveTo(-0.1 * U, len, 0, len);
  g.quadraticCurveTo(0.1 * U, len, 0.1 * U, len - 0.1 * U);
  g.lineTo(0.1 * U, 0);
  g.fill();
  g.strokeStyle = "#e04870";
  g.lineWidth = U * 0.012;
  g.beginPath();
  g.moveTo(0, 0.02 * U);
  g.lineTo(0, len * 0.6);
  g.stroke();
  g.restore();
}
function santaHat(g, f) {
  const U = frame(g, f);
  g.translate(0, -0.12 * U);
  g.fillStyle = "#e02b3a";
  g.beginPath();
  g.moveTo(-0.52 * U, 0);
  g.bezierCurveTo(-0.45 * U, -0.6 * U, 0.1 * U, -0.85 * U, 0.62 * U, -0.62 * U);
  g.bezierCurveTo(0.42 * U, -0.5 * U, 0.4 * U, -0.25 * U, 0.52 * U, 0);
  g.closePath();
  g.fill();
  g.fillStyle = "rgba(0,0,0,.12)";
  g.beginPath();
  g.moveTo(0.1 * U, -0.02 * U);
  g.bezierCurveTo(0.2 * U, -0.4 * U, 0.4 * U, -0.55 * U, 0.62 * U, -0.62 * U);
  g.bezierCurveTo(0.42 * U, -0.5 * U, 0.4 * U, -0.25 * U, 0.52 * U, 0);
  g.closePath();
  g.fill();
  g.fillStyle = "#ffffff";
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    g.arc(-0.5 * U + i * 0.125 * U, 0, 0.1 * U, 0, Math.PI * 2);
    g.fill();
  }
  g.beginPath();
  g.arc(0.64 * U, -0.62 * U, 0.12 * U, 0, Math.PI * 2);
  g.fill();
  g.restore();
}
function crown(g, f, t) {
  const U = frame(g, f);
  g.translate(0, -0.18 * U);
  const gr = g.createLinearGradient(0, -0.45 * U, 0, 0);
  gr.addColorStop(0, "#fff2a8");
  gr.addColorStop(0.5, "#f5c518");
  gr.addColorStop(1, "#c98a00");
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(-0.36 * U, 0);
  g.lineTo(-0.4 * U, -0.34 * U);
  g.lineTo(-0.2 * U, -0.16 * U);
  g.lineTo(0, -0.44 * U);
  g.lineTo(0.2 * U, -0.16 * U);
  g.lineTo(0.4 * U, -0.34 * U);
  g.lineTo(0.36 * U, 0);
  g.closePath();
  g.fill();
  g.fillRect(-0.36 * U, -0.06 * U, 0.72 * U, 0.08 * U);
  const gems = [
    [-0.2, -0.03, "#e83a5f"],
    [0, -0.03, "#3a7bff"],
    [0.2, -0.03, "#2fc77a"],
  ];
  for (const [x, y, c] of gems) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x * U, y * U, 0.035 * U, 0, Math.PI * 2);
    g.fill();
  }
  for (const [x, y] of [
    [-0.4, -0.34],
    [0, -0.44],
    [0.4, -0.34],
  ]) {
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(x * U, y * U, 0.03 * U, 0, Math.PI * 2);
    g.fill();
  }
  // 반짝이
  for (let i = 0; i < 5; i++) {
    const a = t * 2 + i * 1.3,
      s = (0.5 + 0.5 * Math.sin(a * 2.1)) * 0.07 * U;
    g.fillStyle = "#fffbe0";
    g.save();
    g.translate(Math.cos(i * 1.9) * 0.6 * U, -0.3 * U + Math.sin(i * 2.7) * 0.25 * U);
    g.beginPath();
    g.moveTo(0, -s);
    g.quadraticCurveTo(0, 0, s, 0);
    g.quadraticCurveTo(0, 0, 0, s);
    g.quadraticCurveTo(0, 0, -s, 0);
    g.quadraticCurveTo(0, 0, 0, -s);
    g.fill();
    g.restore();
  }
  g.restore();
}
const GLASS = ["#####################", "..#ww#####" + "#" + "#ww#####..", "...#ww####" + "." + ".#ww####..", "....####.." + "." + "..####...."];
function pixelGlasses(g, f) {
  const U = f.w;
  const mid = { x: (f.L.x + f.Rt.x) / 2, y: (f.L.y + f.Rt.y) / 2 };
  const px = (1.0 * U) / 21;
  g.save();
  g.translate(mid.x, mid.y);
  g.rotate(f.ang);
  g.translate(-10.5 * px, -1.6 * px);
  GLASS.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === "#" || ch === "w") {
        g.fillStyle = ch === "w" ? "#ffffff" : "#000000";
        g.fillRect(x * px, y * px, px + 0.5, px + 0.5);
      }
    })
  );
  g.restore();
}
function pigNose(g, f) {
  const U = f.w;
  g.save();
  g.translate(f.nose.x, f.nose.y);
  g.rotate(f.ang);
  g.fillStyle = "#ff9fb4";
  g.strokeStyle = "#e5728d";
  g.lineWidth = U * 0.015;
  g.beginPath();
  g.ellipse(0, 0, 0.17 * U, 0.12 * U, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = "#b8435f";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(s * 0.06 * U, 0, 0.03 * U, 0.05 * U, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
function blush(g, f) {
  const U = f.w;
  for (const c of [f.cL, f.cR]) {
    if (!c) continue;
    const gr = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, 0.16 * U);
    gr.addColorStop(0, "rgba(255,105,150,.55)");
    gr.addColorStop(1, "rgba(255,105,150,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(c.x, c.y, 0.16 * U, 0, Math.PI * 2);
    g.fill();
  }
}

/* ---------- 움직이는 효과(입자) ---------- */
const parts = [];
function spawn(p) {
  if (parts.length < 260) parts.push(p);
}
function runParts(g, dt, W, H) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life -= dt;
    if (p.life <= 0 || p.y > H + 50 || p.y < -80) {
      parts.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.gy || 0) * dt;
    p.rot += (p.vr || 0) * dt;
    const a = Math.min(1, p.life * 2);
    g.save();
    g.globalAlpha = a;
    g.translate(p.x, p.y);
    g.rotate(p.rot);
    g.fillStyle = p.c;
    if (p.k === "heart") {
      heart(g, 0, -p.s / 2, p.s);
      g.fill();
    } else if (p.k === "snow") {
      g.beginPath();
      g.arc(0, 0, p.s, 0, Math.PI * 2);
      g.fill();
    } else if (p.k === "star") {
      star(g, 0, 0, p.s, 5, 0.5);
      g.fill();
    }
    g.restore();
  }
}
export function clearParts() {
  parts.length = 0;
}

/* ---------- 필터 목록 ---------- */
// mode: gl.js의 색 효과, warp(f): 얼굴 왜곡점, draw(g,f,t): 얼굴 스티커, fx(g,faces,dt,W,H,t): 화면 효과
const R = (f, W, H) => f.w / H; // 얼굴 폭을 세로 uv 단위로
export const FILTERS = [
  { id: "soft", name: "기본", icon: "✨", mode: "soft" },
  {
    id: "bigeye",
    name: "왕눈이",
    icon: "👀",
    mode: "soft",
    face: true,
    warp: (f, W, H) => [f.L, f.Rt].map((e) => ({ x: e.x / W, y: e.y / H, r: R(f, W, H) * 0.24, s: 0.5 })),
  },
  {
    id: "puff",
    name: "빵빵",
    icon: "🎈",
    mode: "soft",
    face: true,
    warp: (f, W, H) => [{ x: f.nose.x / W, y: f.nose.y / H, r: R(f, W, H) * 0.75, s: 0.38 }],
  },
  {
    id: "tiny",
    name: "콩알 얼굴",
    icon: "🫘",
    mode: "soft",
    face: true,
    warp: (f, W, H) => [{ x: f.nose.x / W, y: f.nose.y / H, r: R(f, W, H) * 0.85, s: -0.45 }],
  },
  {
    id: "dog",
    name: "강아지",
    icon: "🐶",
    mode: "soft",
    face: true,
    draw: (g, f) => {
      const U = frame(g, f);
      dogEars(g, U);
      g.restore();
      tongue(g, f);
      nose(g, f, 0.11 * f.w, 0.075 * f.w, "#1b1b1b");
    },
  },
  {
    id: "cat",
    name: "치즈 고양이",
    icon: "🐱",
    mode: "soft",
    face: true,
    draw: (g, f) => {
      const U = frame(g, f);
      pointyEars(g, U, "#f2a65a", "#ffc2cf");
      g.restore();
      whiskers(g, f);
      catNose(g, f);
    },
  },
  {
    id: "bunny",
    name: "토끼",
    icon: "🐰",
    mode: "dream",
    face: true,
    draw: (g, f) => {
      const U = frame(g, f);
      bunnyEars(g, U);
      g.restore();
      nose(g, f, 0.045 * f.w, 0.035 * f.w, "#ff8fab", false);
      blush(g, f);
    },
  },
  {
    id: "pig",
    name: "돼지코",
    icon: "🐷",
    mode: "soft",
    face: true,
    draw: (g, f) => {
      const U = frame(g, f);
      pointyEars(g, U, "#ff9fb4", "#ffd0db", 0.6);
      g.restore();
      pigNose(g, f);
    },
  },
  {
    id: "santa",
    name: "산타",
    icon: "🎅",
    mode: "soft",
    face: true,
    draw: (g, f) => santaHat(g, f),
    fx: (g, faces, dt, W, H) => {
      for (let i = 0; i < 2; i++) if (Math.random() < 0.9) spawn({ k: "snow", x: Math.random() * W, y: -10, vx: (Math.random() - 0.5) * 30, vy: 60 + Math.random() * 90, s: 2 + Math.random() * 5, c: "rgba(255,255,255,.9)", life: 9, rot: 0 });
    },
  },
  {
    id: "crown",
    name: "왕관",
    icon: "👑",
    mode: "soft",
    face: true,
    draw: (g, f, t) => crown(g, f, t),
  },
  {
    id: "hearts",
    name: "하트 뿜뿜",
    icon: "💗",
    mode: "dream",
    face: true,
    hint: "입을 크게 벌려 보세요!",
    draw: (g, f) => blush(g, f),
    fx: (g, faces, dt, W, H) => {
      for (const f of faces) {
        const cols = ["#ff4f8b", "#ff86b0", "#ff2d55", "#ffc2d6"];
        if (Math.random() < 0.25) spawn({ k: "heart", x: f.cx + (Math.random() - 0.5) * f.w * 1.4, y: f.top.y, vx: (Math.random() - 0.5) * 20, vy: -40 - Math.random() * 50, s: f.w * (0.06 + Math.random() * 0.06), c: cols[(Math.random() * 4) | 0], life: 2.2, rot: (Math.random() - 0.5) * 0.6, vr: 0 });
        if (f.open > 0.09)
          for (let i = 0; i < 3; i++) {
            const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
            const sp = 160 + Math.random() * 220;
            spawn({ k: "heart", x: (f.mT.x + f.mB.x) / 2, y: (f.mT.y + f.mB.y) / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, gy: 60, s: f.w * (0.07 + Math.random() * 0.08), c: cols[(Math.random() * 4) | 0], life: 1.6, rot: (Math.random() - 0.5), vr: (Math.random() - 0.5) * 3 });
          }
      }
    },
  },
  { id: "8bit", name: "8비트", icon: "😎", mode: "pixel", face: true, draw: (g, f) => pixelGlasses(g, f) },
  {
    id: "stars",
    name: "별 가루",
    icon: "🌟",
    mode: "dream",
    face: true,
    draw: (g, f) => blush(g, f),
    fx: (g, faces, dt, W, H) => {
      for (const f of faces)
        if (Math.random() < 0.5) {
          const a = Math.random() * Math.PI * 2;
          spawn({ k: "star", x: f.cx + Math.cos(a) * f.w * 0.75, y: f.cy + Math.sin(a) * f.h * 0.75, vx: 0, vy: 15, s: f.w * (0.02 + Math.random() * 0.03), c: ["#fff6a8", "#ffffff", "#ffd1f0"][(Math.random() * 3) | 0], life: 1.2, rot: Math.random(), vr: 2 });
        }
    },
  },
  { id: "film", name: "흑백 필름", icon: "🎞️", mode: "film" },
  { id: "toon", name: "만화", icon: "💥", mode: "toon" },
  { id: "pop", name: "팝아트", icon: "🟡", mode: "pop" },
  { id: "sketch", name: "연필 스케치", icon: "✏️", mode: "sketch" },
  { id: "thermal", name: "열화상", icon: "🌡️", mode: "thermal" },
  { id: "vhs", name: "VHS 비디오", icon: "📼", mode: "vhs" },
  { id: "mirror", name: "데칼코마니", icon: "🪞", mode: "mirror" },
  { id: "kaleido", name: "만화경", icon: "🔮", mode: "kaleido" },
  { id: "dream", name: "몽글 파스텔", icon: "🌸", mode: "dream" },
];

// 한 프레임 그리기: 스티커 + 입자
export function drawOverlay(g, flt, faces, t, dt, W, H) {
  g.clearRect(0, 0, W, H);
  if (flt.draw) for (const f of faces) flt.draw(g, f, t);
  if (flt.fx) flt.fx(g, faces, dt, W, H, t);
  runParts(g, dt, W, H);
}
