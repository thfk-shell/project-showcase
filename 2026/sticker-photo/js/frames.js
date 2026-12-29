// 네컷 용지 규격 · 레이아웃 · 프레임 디자인 · 합성
// 기준: 4×6인치 포토 용지 (101.6 × 152.4 mm), 300dpi → 1200 × 1800 px
// 프린터 인쇄 영역은 100 × 148 mm라서 가장자리 1~2mm는 잘릴 수 있다 → 사진·글자는 안전선(4mm=47px) 안쪽.

export const PAPER = { name: "Liene 4×6 포토 용지", mm: [101.6, 152.4], printMM: [100, 148], dpi: 300, W: 1200, H: 1800, safe: 47 };
export const px2mm = (v) => Math.round((v / 300) * 25.4 * 10) / 10;
const R = (x, y, w, h) => ({ x, y, w, h });

// 카메라 화면과 모든 사진 칸이 같은 비율이라, 찍을 때 보인 그대로 인쇄된다(잘리지 않음)
export const ASPECT = 504 / 356;
export const MAX_PICK = 4;
const cw = (h) => Math.round(h * ASPECT);
const grid2 = (n, x, y, h, gap) => Array.from({ length: n }, (_, i) => R(x + (i % 2) * (cw(h) + gap), y + Math.floor(i / 2) * (h + gap), cw(h), h));
// panels: 가위로 자를 수 있는 한 장. 스트립은 똑같은 줄이 2개 나온다.
// W,H: 종이를 놓는 방향. 가로(1800×1200)는 인쇄 파일로 만들 때 90도 돌린다.
export const LAYOUTS = {
  strip: { id: "strip", n: 4, W: 1200, H: 1800, panels: [R(0, 0, 600, 1800), R(600, 0, 600, 1800)], cells: (p) => [0, 1, 2, 3].map((i) => R(p.x + 48, 72 + i * (356 + 26), 504, 356)), foot: (p) => R(p.x + 48, 1592, 504, 156), cut: true },
  big1: { id: "big1", n: 1, W: 1800, H: 1200, panels: [R(0, 0, 1800, 1200)], cells: () => [R(241, 66, cw(930), 930)], foot: () => R(241, 1012, cw(930), 138) },
  big2: { id: "big2", n: 2, W: 1200, H: 1800, panels: [R(0, 0, 1200, 1800)], cells: () => [R(80, 70, 1040, 735), R(80, 837, 1040, 735)], foot: () => R(80, 1590, 1040, 160) },
  big3: { id: "big3", n: 3, W: 1800, H: 1200, panels: [R(0, 0, 1800, 1200)], cells: () => [R(58, 84, cw(790), 790), R(58 + cw(790) + 28, 84, cw(381), 381), R(58 + cw(790) + 28, 84 + 381 + 28, cw(381), 381)], foot: () => R(258, 902, 1284, 230) },
  big4: { id: "big4", n: 4, W: 1800, H: 1200, panels: [R(0, 0, 1800, 1200)], cells: () => grid2(4, 248, 66, 450, 30), foot: () => R(248, 1012, 1304, 138) },
};
export const MODES2 = { strip: { name: "잘라서 나눠 갖기", sub: "똑같은 줄이 두 개" }, big: { name: "크게 한 장", sub: "사진이 크게 나와요" } };
// 고른 장수에 맞는 배치. 두 줄은 항상 네 칸이라 모자라면 고른 사진을 되풀이한다
export const layoutFor = (mode, n) => (mode === "strip" ? LAYOUTS.strip : LAYOUTS["big" + Math.max(1, Math.min(4, n || 4))]);
export const fillCells = (pics, L) => (pics.length ? Array.from({ length: L.n }, (_, i) => pics[i % pics.length]) : []);

/* ---------- 그리기 도우미 ---------- */
export function rr(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
const F = {
  fat: ["400", '"Bagel Fat One"'],
  jua: ["400", '"Jua"'],
  sans: ["800", '"Pretendard Variable"'],
  thin: ["500", '"Pretendard Variable"'],
  serif: ["400", '"Song Myung"'],
  pix: ["700", '"Galmuri11"'],
};
export const FRAME_FONTS = Object.values(F).map(([w, n]) => `${w} 40px ${n}`);
function txt(g, text, x, y, font, size, color, maxW = 9999, align = "center") {
  const [w, n] = F[font];
  let s = size;
  const set = () => (g.font = `${w} ${s}px ${n}, "Malgun Gothic", sans-serif`);
  set();
  while (g.measureText(text).width > maxW && s > 10) {
    s -= 1;
    set();
  }
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = "alphabetic";
  g.fillText(text, x, y);
  return s;
}
function fitSize(g, text, font, size, maxW) {
  const [w, n] = F[font];
  g.font = `${w} 100px ${n}, "Malgun Gothic", sans-serif`;
  return Math.min(size, (maxW / Math.max(1, g.measureText(text).width)) * 100);
}
function rand(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
export function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.3);
  g.bezierCurveTo(x, y, x - s * 0.5, y - s * 0.05, x - s * 0.5, y + s * 0.3);
  g.bezierCurveTo(x - s * 0.5, y + s * 0.6, x - s * 0.1, y + s * 0.75, x, y + s);
  g.bezierCurveTo(x + s * 0.1, y + s * 0.75, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  g.bezierCurveTo(x + s * 0.5, y - s * 0.05, x, y, x, y + s * 0.3);
  g.closePath();
}
export function star(g, x, y, r, pts = 5, inner = 0.45) {
  g.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const a = (i * Math.PI) / pts - Math.PI / 2,
      k = i % 2 ? r * inner : r;
    g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  g.closePath();
}
const dot = (g, x, y, rx, ry = rx, a = 0) => {
  g.beginPath();
  g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2);
  g.fill();
};
const fillAll = (g, p, c) => {
  g.fillStyle = c;
  g.fillRect(0, 0, p.w, p.h);
};
const vgrad = (g, p, a, b) => {
  const gr = g.createLinearGradient(0, 0, 0, p.h);
  gr.addColorStop(0, a);
  gr.addColorStop(1, b);
  return gr;
};
export function peg(g, x, y, s, c, a = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = c;
  rr(g, -0.17 * s, -0.42 * s, 0.34 * s, s, 0.09 * s);
  g.fill();
  g.fillStyle = "rgba(70,38,46,.18)";
  g.fillRect(-0.02 * s, -0.42 * s, 0.04 * s, s);
  g.fillStyle = "rgba(255,255,255,.8)";
  rr(g, -0.2 * s, -0.1 * s, 0.4 * s, 0.11 * s, 0.05 * s);
  g.fill();
  g.restore();
}
function cloud(g, x, y, s) {
  g.beginPath();
  g.arc(x - 0.6 * s, y, 0.34 * s, 0, 7);
  g.arc(x - 0.15 * s, y - 0.24 * s, 0.46 * s, 0, 7);
  g.arc(x + 0.45 * s, y - 0.06 * s, 0.38 * s, 0, 7);
  g.fill();
  rr(g, x - 0.94 * s, y - 0.04 * s, 1.77 * s, 0.38 * s, 0.19 * s);
  g.fill();
}
function daisy(g, x, y, r, a = 0) {
  g.fillStyle = "#fff";
  for (let i = 0; i < 8; i++) {
    const t = a + (i * Math.PI) / 4;
    dot(g, x + Math.cos(t) * r * 0.6, y + Math.sin(t) * r * 0.6, r * 0.42, r * 0.24, t);
  }
  g.fillStyle = "#ffc845";
  dot(g, x, y, r * 0.32);
}
function berry(g, x, y, s, a = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = "#ee5470";
  g.beginPath();
  g.moveTo(0, 0.62 * s);
  g.bezierCurveTo(-0.3 * s, 0.5 * s, -0.62 * s, -0.05 * s, -0.42 * s, -0.32 * s);
  g.bezierCurveTo(-0.25 * s, -0.5 * s, 0.25 * s, -0.5 * s, 0.42 * s, -0.32 * s);
  g.bezierCurveTo(0.62 * s, -0.05 * s, 0.3 * s, 0.5 * s, 0, 0.62 * s);
  g.fill();
  g.fillStyle = "#ffe9a9";
  for (const [i, j] of [[-0.2, -0.08], [0.2, -0.08], [0, 0.08], [-0.15, 0.24], [0.15, 0.24], [0, 0.4]]) dot(g, i * s, j * s, 0.03 * s, 0.05 * s);
  g.fillStyle = "#5fae83";
  for (let i = -2; i <= 2; i++) dot(g, i * 0.13 * s, -0.4 * s + Math.abs(i) * 0.03 * s, 0.07 * s, 0.18 * s, i * 0.55);
  g.restore();
}
function bow(g, x, y, s, c, d) {
  g.save();
  g.translate(x, y);
  g.fillStyle = d;
  for (const k of [-1, 1]) {
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(k * 0.42 * s, 0.72 * s);
    g.lineTo(k * 0.2 * s, 0.66 * s);
    g.lineTo(k * 0.08 * s, 0.76 * s);
    g.fill();
  }
  g.fillStyle = c;
  for (const k of [-1, 1]) {
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(k * 0.3 * s, -0.55 * s, k * 0.85 * s, -0.5 * s, k * 0.8 * s, 0);
    g.bezierCurveTo(k * 0.85 * s, 0.45 * s, k * 0.3 * s, 0.4 * s, 0, 0);
    g.fill();
  }
  g.fillStyle = d;
  rr(g, -0.13 * s, -0.16 * s, 0.26 * s, 0.32 * s, 0.1 * s);
  g.fill();
  g.restore();
}
function flake(g, x, y, r, lw) {
  g.save();
  g.translate(x, y);
  g.lineWidth = lw;
  g.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    g.rotate(Math.PI / 3);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -r);
    g.moveTo(-r * 0.24, -r * 0.82);
    g.lineTo(0, -r * 0.56);
    g.lineTo(r * 0.24, -r * 0.82);
    g.stroke();
  }
  g.restore();
}
function tree(g, x, y, s, c) {
  g.fillStyle = c;
  for (let i = 0; i < 3; i++) {
    const w = (0.26 + i * 0.12) * s,
      t = y - s + i * 0.26 * s;
    g.beginPath();
    g.moveTo(x, t);
    g.lineTo(x + w, t + 0.44 * s);
    g.lineTo(x - w, t + 0.44 * s);
    g.fill();
  }
}

// 아래 글자: 칸(f) 안에 줄들을 크기에 맞춰 가운데로 쌓는다. 칸 밖으로 나가거나 서로 겹치지 않는다
// lines: [[글자, 글꼴, 색, 최대 크기(칸 높이 비율)], ...]
function stack(g, f, lines, gap = 0.1) {
  const L = lines.filter((l) => l[0]).map(([t, font, c, k]) => ({ t, font, c, s: Math.floor(fitSize(g, t, font, f.h * k, f.w)) }));
  const G = f.h * gap,
    total = L.reduce((a, l) => a + l.s, 0) + G * (L.length - 1);
  let y = f.y + (f.h - total) / 2;
  for (const l of L) {
    txt(g, l.t, f.x + f.w / 2, y + l.s * 0.84, l.font, l.s, l.c, f.w);
    y += l.s + G;
  }
}
const inset = (f, x, y = 0) => ({ x: f.x + x, y: f.y + y, w: f.w - 2 * x, h: f.h - 2 * y });
const foot2 = (g, f, i, font, c1, font2, c2) => stack(g, f, [[i.title, font, c1, 0.42], [i.date, font2, c2, 0.21]]);
const card = (g, f, c, r) => {
  g.fillStyle = c;
  rr(g, f.x, f.y, f.w, f.h, r);
  g.fill();
};

/* ---------- 프레임 10종 ----------
   모든 좌표는 패널 기준(왼쪽 위 0,0, 크기 p.w × p.h). 스트립은 같은 그림을 두 번 찍는다.
   bg: 사진 뒤 / cell: 사진 칸 / top: 사진 앞(얼굴을 가리지 않게 모서리만) / foot: 아래 글자 */
export const FRAMES = [
  {
    id: "line",
    name: "빨랫줄",
    bg(g, p, L) {
      fillAll(g, p, vgrad(g, p, "#a8dcf5", "#e4f5fa"));
      const r = rand(4),
        n = Math.round(p.h / 190);
      g.fillStyle = "rgba(255,255,255,.85)";
      for (let i = 0; i < n; i++) cloud(g, (i % 2 ? 0.05 : 0.95) * p.w + (r() - 0.5) * 50, 70 + (i * (p.h * 0.8)) / n, (p.w > 1300 ? 80 : 44) + r() * 26);
      const f = L.foot(p); // 글자 뒤는 언덕 하나로 깔끔하게
      g.fillStyle = "#c9ebce";
      dot(g, p.w * 0.12, f.y + p.w * 0.36 - 46, p.w * 0.5, p.w * 0.36);
      g.fillStyle = "#aedfb8";
      dot(g, p.w / 2, f.y + p.w * 0.5 - 14, p.w * 1.3, p.w * 0.5);
      g.strokeStyle = "#8a5a48";
      g.lineWidth = 5;
      for (const y of new Set(L.cells(p).map((c) => c.y))) {
        g.beginPath();
        g.moveTo(0, y - 24);
        g.quadraticCurveTo(p.w / 2, y + 18, p.w, y - 24);
        g.stroke();
      }
    },
    cell: { r: 6, line: "#fffdf8", lw: 8, shadow: "rgba(60,90,110,.28)" },
    top(g, p, L) {
      const C = ["#f58a9b", "#ffd15c", "#7cc8a4", "#f2a65a"];
      L.cells(p).forEach((c, i) => {
        peg(g, c.x + c.w * 0.12, c.y - 6, 50, C[i % 4], -0.05);
        peg(g, c.x + c.w * 0.88, c.y - 6, 50, C[(i + 2) % 4], 0.05);
      });
    },
    foot: (g, f, i) => foot2(g, inset(f, 0, 6), i, "fat", "#2a5342", "jua", "#356250"),
  },
  { id: "white", name: "기본 하양", bg: (g, p) => fillAll(g, p, "#ffffff"), cell: { r: 0 }, foot: (g, f, i) => foot2(g, f, i, "sans", "#161616", "thin", "#5f5f5f") },
  { id: "black", name: "기본 까망", bg: (g, p) => fillAll(g, p, "#151315"), cell: { r: 0 }, foot: (g, f, i) => foot2(g, f, i, "sans", "#ffffff", "thin", "#c4bfc2") },
  {
    id: "berry",
    name: "딸기우유",
    bg(g, p) {
      fillAll(g, p, "#ffdbe2");
      g.fillStyle = "rgba(255,255,255,.75)";
      for (let j = 0, y = 12; y < p.h; y += 40, j++) for (let x = j % 2 ? 0 : 20; x <= p.w; x += 40) dot(g, x, y, 5);
    },
    cell: { r: 30, line: "#ffffff", lw: 10 },
    top(g, p, L) {
      const c = L.cells(p),
        z = c.at(-1);
      berry(g, c[0].x + 10, c[0].y + 8, 62, -0.35);
      if (L.cut || c.length === 1) berry(g, c[0].x + c[0].w - 4, c[0].y + c[0].h - 12, 46, 0.3);
      if (L.cut) berry(g, c[2].x + 4, c[2].y + c[2].h - 14, 46, -0.25);
      if (c.length > 1) berry(g, z.x + z.w - 10, z.y + 12, 58, 0.35);
    },
    foot(g, f, i) {
      card(g, inset(f, 0, 6), "#fff", 40);
      foot2(g, inset(f, 34, 14), i, "fat", "#dd4262", "jua", "#a04b5f");
    },
  },
  {
    id: "daisy",
    name: "데이지 체크",
    bg(g, p) {
      fillAll(g, p, "#fdfdf6");
      g.fillStyle = "rgba(126,200,170,.42)";
      for (let x = 0; x < p.w; x += 60) g.fillRect(x, 0, 30, p.h);
      for (let y = 0; y < p.h; y += 60) g.fillRect(0, y, p.w, 30);
    },
    cell: { r: 14, line: "#ffffff", lw: 10 },
    top(g, p, L) {
      const c = L.cells(p),
        z = c.at(-1);
      g.save();
      g.shadowColor = "rgba(50,90,75,.25)";
      g.shadowBlur = 8;
      daisy(g, c[0].x + 14, c[0].y + 12, 42);
      daisy(g, c[0].x + 70, c[0].y - 4, 25, 0.3);
      if (L.cut) daisy(g, c[1].x + c[1].w - 8, c[1].y + c[1].h - 22, 36, 0.2);
      if (L.cut) daisy(g, c[2].x + 8, c[2].y + c[2].h - 20, 32, 0.4);
      daisy(g, z.x + z.w - 14, z.y + 14, 34, 0.5);
      g.restore();
    },
    foot(g, f, i) {
      card(g, inset(f, 0, 6), "#fdfdf6", 20);
      foot2(g, inset(f, 28, 12), i, "fat", "#2f7a61", "jua", "#4a7d6b");
    },
  },
  {
    id: "ribbon",
    name: "버터 리본",
    bg(g, p) {
      fillAll(g, p, "#ffeeb3");
      g.fillStyle = "#fff6d6";
      for (let x = 0; x < p.w; x += 50) g.fillRect(x, 0, 25, p.h);
    },
    cell: { r: 18, line: "#fffdf4", lw: 7, line2: "#ee7a8d" },
    top(g, p, L) {
      // 얼굴을 덮지 않게 모서리에만
      const c = L.cells(p),
        z = c.at(-1);
      g.save();
      g.translate(c[0].x + 10, c[0].y + 8);
      g.rotate(-0.6);
      bow(g, 0, 0, 62, "#f58a9b", "#e0607a");
      g.restore();
      g.save();
      g.translate(z.x + z.w - 8, z.y + z.h - 10);
      g.rotate(-0.6);
      bow(g, 0, 0, 50, "#f58a9b", "#e0607a");
      g.restore();
    },
    foot(g, f, i) {
      card(g, inset(f, 0, 14), "#fffaf0", 26);
      foot2(g, inset(f, 34, 16), i, "fat", "#c84a62", "jua", "#8a5c3e");
    },
  },
  {
    id: "snow",
    name: "연말 눈밤",
    bg(g, p, L) {
      fillAll(g, p, vgrad(g, p, "#1e3a5f", "#4f86a8"));
      const r = rand(30),
        f = L.foot(p),
        y0 = f.y - 2; // 이 아래는 전부 눈밭이라 글자와 나무가 안 겹친다
      g.strokeStyle = "rgba(255,255,255,.7)";
      for (let i = 0; i < p.w / 14; i++) flake(g, r() * p.w, r() * y0, 9 + r() * 14, 2.4);
      g.fillStyle = "#fff";
      for (let i = 0; i < p.w / 5; i++) dot(g, r() * p.w, r() * y0, 1.5 + r() * 3);
      const n = Math.max(6, Math.round(p.w / 120)),
        k = p.w > 1300 ? 1.7 : 1;
      for (let i = 0; i < n; i++) tree(g, ((i + 0.5) / n) * p.w, y0 + 6, (90 + (i % 3) * 22) * k, i % 2 ? "#2d6a68" : "#3b7f78");
      g.fillStyle = "#fff";
      g.fillRect(0, y0, p.w, p.h - y0);
      g.beginPath();
      g.moveTo(0, y0 + 2);
      for (let i = 0; i < 4; i++) g.quadraticCurveTo(((i + 0.5) / 4) * p.w, y0 - 22, ((i + 1) / 4) * p.w, y0 + 2);
      g.fill();
    },
    cell: { r: 16, line: "#ffffff", lw: 7 },
    foot: (g, f, i) => foot2(g, inset(f, 10, 4), { ...i, date: [i.date, "안녕, 2027"].filter(Boolean).join("  ·  ") }, "fat", "#1e3a5f", "jua", "#33607f"),
  },
  {
    id: "pixel",
    name: "8비트",
    bg(g, p, L) {
      fillAll(g, p, "#6cc6ea");
      const px = p.w > 1300 ? 24 : 18,
        gy = Math.round(L.foot(p).y - 12);
      g.fillStyle = "#ffffff";
      const cl = ["..####....", ".########.", "##########"];
      [[0.86, 0.02], [-0.06, 0.24], [0.9, 0.46], [-0.05, 0.68]].forEach(([fx, fy]) => cl.forEach((row, j) => [...row].forEach((ch, i) => ch === "#" && g.fillRect(Math.round(fx * p.w) + i * px, Math.round(fy * p.h) + j * px, px + 0.5, px + 0.5))));
      g.fillStyle = "#7ed957";
      g.fillRect(0, gy, p.w, p.h);
      g.fillStyle = "#5bb53b";
      for (let x = 0; x < p.w; x += 48) g.fillRect(x, gy, 24, 14);
      g.fillStyle = "#8a5a3c";
      g.fillRect(0, p.h - 40, p.w, 40);
      g.fillStyle = "#a9714d";
      for (let x = 0; x < p.w; x += 48) g.fillRect(x + 12, p.h - 30, 18, 10);
    },
    cell: { r: 0, line: "#2b2440", lw: 8, pixel: true },
    top(g, p, L) {
      const H = [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."];
      const c = L.cells(p)[0];
      for (let k = 0; k < 3; k++)
        H.forEach((row, y) =>
          [...row].forEach((ch, x) => {
            if (ch !== "#") return;
            g.fillStyle = x === 1 && y === 1 ? "#ffd3da" : "#ee4060";
            g.fillRect(c.x + k * 48 + x * 6, c.y - 52 + y * 6, 6, 6);
          })
        );
    },
    foot: (g, f, i) => stack(g, inset(f, 6, 12), [[i.title, "pix", "#1b3611", 0.36], [`PLAYER 1  ${i.date}`, "pix", "#25500f", 0.22]], 0.12),
  },
  {
    id: "film",
    name: "필름",
    bg(g, p) {
      fillAll(g, p, "#211a17");
      g.fillStyle = "#fbf3e6";
      const tall = p.h > p.w;
      for (let k = 18; k < (tall ? p.h : p.w) - 20; k += 48)
        for (const e of tall ? [13, p.w - 33] : [16, p.h - 36]) {
          tall ? rr(g, e, k, 20, 28, 5) : rr(g, k, e, 28, 20, 5);
          g.fill();
        }
    },
    cell: { r: 3 },
    top(g, p, L) {
      if (!L.cut) return;
      L.cells(p).slice(0, 3).forEach((c, i) => {
        txt(g, `${i + 1}`, c.x + 4, c.y + c.h + 20, "sans", 18, "#ffab4a", 99, "left");
        txt(g, `▷ ${i + 1}A`, c.x + c.w - 4, c.y + c.h + 20, "sans", 18, "#ffab4a", 99, "right");
      });
    },
    foot: (g, f, i) => foot2(g, inset(f, 8, 8), i, "sans", "#fbf3e6", "thin", "#ffab4a"),
  },
  {
    id: "news",
    name: "호외요 호외",
    bg(g, p) {
      fillAll(g, p, "#f1ece0");
      const r = rand(11);
      g.fillStyle = "rgba(40,30,20,.05)";
      for (let i = 0; i < p.w * 2; i++) g.fillRect(r() * p.w, r() * p.h, 2, 2);
      g.fillStyle = "#221d1a";
      g.fillRect(48, 40, p.w - 96, 7);
      g.fillRect(48, 52, p.w - 96, 2);
    },
    cell: { r: 0, line: "#221d1a", lw: 3, mono: true },
    foot: (g, f, i) => stack(g, f, [["하이브리드 일보", "serif", "#221d1a", 0.44], [i.title, "serif", "#221d1a", 0.18], [i.date, "serif", "#4b433d", 0.14]], 0.06),
  },
];
// 직접 만든 PNG 틀은 두 줄 네컷 전용
export const CUSTOM = { id: "custom", name: "내 프레임", only: "strip", bg: (g, p) => fillAll(g, p, "#ffffff"), cell: { r: 0 } };

/* ---------- 합성 ---------- */
function drawCell(g, src, c, st) {
  if (st.line) {
    const w = st.lw;
    g.save();
    if (st.shadow) {
      g.shadowColor = st.shadow;
      g.shadowBlur = 18;
      g.shadowOffsetY = 8;
    }
    if (st.line2) {
      g.fillStyle = st.line2;
      rr(g, c.x - w - 4, c.y - w - 4, c.w + 2 * w + 8, c.h + 2 * w + 8, st.r + w + 4);
      g.fill();
    }
    g.fillStyle = st.line;
    if (st.pixel) {
      g.fillRect(c.x - w, c.y, c.w + 2 * w, c.h);
      g.fillRect(c.x, c.y - w, c.w, c.h + 2 * w);
    } else {
      rr(g, c.x - w, c.y - w, c.w + 2 * w, c.h + 2 * w, st.r ? st.r + w : 0);
      g.fill();
    }
    g.restore();
  }
  g.save();
  rr(g, c.x, c.y, c.w, c.h, st.r || 0);
  g.clip();
  if (src) {
    const s = Math.max(c.w / src.width, c.h / src.height),
      dw = src.width * s,
      dh = src.height * s;
    if (st.mono) g.filter = "grayscale(1) contrast(1.1)";
    g.imageSmoothingQuality = "high";
    g.drawImage(src, c.x + (c.w - dw) / 2, c.y + (c.h - dh) / 2, dw, dh);
    if (st.mono && !("filter" in g)) {
      // 예전 아이폰은 색 필터가 없다 → 채도만 뺀다
      g.globalCompositeOperation = "saturation";
      g.fillStyle = "#888";
      g.fillRect(c.x, c.y, c.w, c.h);
    }
  } else {
    g.fillStyle = "#efe7df";
    g.fillRect(c.x, c.y, c.w, c.h);
  }
  g.restore();
}

// cuts: 사진 캔버스들, opts: {layout: LAYOUTS의 하나, frame, info:{title,date}, overlay(Image), cutGuide, canvas}
export function compose(cuts, { layout: L = LAYOUTS.strip, frame = FRAMES[0], info = {}, overlay = null, cutGuide = false, canvas = null } = {}) {
  const cv = canvas || document.createElement("canvas");
  cv.width = L.W;
  cv.height = L.H;
  const g = cv.getContext("2d");
  const p = L.panels[0];
  g.save();
  g.beginPath();
  g.rect(0, 0, p.w, p.h);
  g.clip();
  frame.bg(g, p, L);
  L.cells(p).forEach((c, i) => drawCell(g, cuts?.[i], c, frame.cell));
  frame.top?.(g, p, L);
  frame.foot?.(g, L.foot(p), info);
  g.restore();
  for (const q of L.panels.slice(1)) g.drawImage(cv, 0, 0, p.w, p.h, q.x, 0, p.w, p.h);
  if (overlay && L.cut) g.drawImage(overlay, 0, 0, L.W, L.H);
  if (cutGuide && L.cut) {
    g.strokeStyle = "rgba(128,128,128,.7)";
    g.setLineDash([10, 10]);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(600, 0);
    g.lineTo(600, 1800);
    g.stroke();
    g.setLineDash([]);
  }
  return cv;
}
// 인쇄 파일은 항상 세로 1200×1800. 가로로 만든 종이는 돌려서 넣는다
export function forPrint(cv) {
  if (cv.height > cv.width) return cv;
  const o = document.createElement("canvas");
  o.width = PAPER.W;
  o.height = PAPER.H;
  const g = o.getContext("2d");
  g.translate(PAPER.W, 0);
  g.rotate(Math.PI / 2);
  g.drawImage(cv, 0, 0);
  return o;
}

// 규격서용 와이어프레임. hole=true 면 사진 칸이 뚫린 '내 프레임' 밑판
export function wireframe(layout, { hole = false } = {}) {
  const L = LAYOUTS[layout],
    W = L.W,
    H = L.H;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  g.fillStyle = "#fffdf8";
  g.fillRect(0, 0, W, H);
  const wide = W > H,
    mx = Math.round((W - (wide ? 1748 : 1181)) / 2),
    my = Math.round((H - (wide ? 1181 : 1748)) / 2);
  g.fillStyle = "#ffc2cd";
  g.fillRect(0, 0, W, my);
  g.fillRect(0, H - my, W, my);
  g.fillRect(0, 0, mx, H);
  g.fillRect(W - mx, 0, mx, H);
  g.strokeStyle = "#dd4262";
  g.lineWidth = 3;
  g.setLineDash([14, 10]);
  g.strokeRect(PAPER.safe, PAPER.safe, W - PAPER.safe * 2, H - PAPER.safe * 2);
  g.setLineDash([]);
  for (const p of L.panels) {
    L.cells(p).forEach((c, i) => {
      if (hole) g.clearRect(c.x, c.y, c.w, c.h);
      else {
        g.fillStyle = "#d5eefa";
        g.fillRect(c.x, c.y, c.w, c.h);
      }
      g.strokeStyle = "#2f6f93";
      g.lineWidth = 3;
      g.strokeRect(c.x, c.y, c.w, c.h);
      if (hole) return;
      const cx = c.x + c.w / 2,
        cy = c.y + c.h / 2;
      txt(g, `컷 ${i + 1}`, cx, cy - 14, "fat", 52, "#2f6f93");
      txt(g, `${c.w} × ${c.h} px`, cx, cy + 36, "jua", 32, "#2f6f93");
      txt(g, `${px2mm(c.w)} × ${px2mm(c.h)} mm`, cx, cy + 76, "jua", 28, "#4d87a6");
    });
    const f = L.foot(p);
    g.strokeStyle = "#b98f6a";
    g.lineWidth = 2;
    g.setLineDash([8, 8]);
    g.strokeRect(f.x, f.y, f.w, f.h);
    g.setLineDash([]);
    if (!hole) txt(g, `글자 자리 ${f.w} × ${f.h} px`, f.x + f.w / 2, f.y + f.h / 2 + 10, "jua", 30, "#96704f");
  }
  if (L.cut) {
    g.strokeStyle = "#45262e";
    g.lineWidth = 3;
    g.setLineDash([16, 10]);
    g.beginPath();
    g.moveTo(600, 0);
    g.lineTo(600, 1800);
    g.stroke();
  }
  return cv;
}
