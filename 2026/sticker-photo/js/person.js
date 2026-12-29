// 견본 사진에 나오는 그림 친구들. 프레임 견본, 필터 견본, 입장 화면 빨랫줄에 쓴다.
// draw()는 얼굴 위치도 돌려주므로 stickers.js의 스티커를 그대로 씌워 볼 수 있다.

const LOOKS = [
  { bg: "#bfe4f7", dot: "#d9f0fb", skin: "#ffdcc4", hair: "#5a3a33", top: "#f58a9b", style: "bob", mouth: "smile" },
  { bg: "#ffd98a", dot: "#ffe7b3", skin: "#f8cba9", hair: "#2f2a35", top: "#6fb7a0", style: "short", mouth: "open" },
  { bg: "#f9b7c4", dot: "#fccdd6", skin: "#ffe0cc", hair: "#8a4f34", top: "#fff3d6", style: "buns", mouth: "wink" },
  { bg: "#bfe7d4", dot: "#d6f1e4", skin: "#eab891", hair: "#3b2a2a", top: "#f2b04c", style: "curly", mouth: "smile", glasses: true },
];
export const LOOK_COUNT = LOOKS.length;

function ell(g, x, y, rx, ry, rot = 0) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fill();
}
function pill(g, x1, y1, x2, y2, w, c) {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function hairBack(g, L, U) {
  g.fillStyle = L.hair;
  if (L.style === "bob") {
    g.beginPath();
    g.moveTo(-0.62 * U, 0.5 * U);
    g.bezierCurveTo(-0.78 * U, -0.5 * U, -0.5 * U, -0.92 * U, 0, -0.92 * U);
    g.bezierCurveTo(0.5 * U, -0.92 * U, 0.78 * U, -0.5 * U, 0.62 * U, 0.5 * U);
    g.quadraticCurveTo(0, 0.72 * U, -0.62 * U, 0.5 * U);
    g.fill();
  } else if (L.style === "buns") {
    ell(g, -0.5 * U, -0.72 * U, 0.24 * U, 0.24 * U);
    ell(g, 0.5 * U, -0.72 * U, 0.24 * U, 0.24 * U);
    ell(g, 0, -0.2 * U, 0.6 * U, 0.66 * U);
  } else if (L.style === "curly") {
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (0.92 + (i / 10) * 1.16);
      ell(g, Math.cos(a) * 0.52 * U, -0.12 * U + Math.sin(a) * 0.6 * U, 0.2 * U, 0.2 * U);
    }
    ell(g, 0, -0.3 * U, 0.52 * U, 0.5 * U);
  } else ell(g, 0, -0.24 * U, 0.57 * U, 0.6 * U);
}
function hairFront(g, L, U) {
  g.fillStyle = L.hair;
  g.beginPath();
  if (L.style === "bob") {
    g.moveTo(-0.52 * U, 0.02 * U);
    g.bezierCurveTo(-0.56 * U, -0.6 * U, -0.3 * U, -0.8 * U, 0, -0.8 * U);
    g.bezierCurveTo(0.3 * U, -0.8 * U, 0.56 * U, -0.6 * U, 0.52 * U, 0.02 * U);
    g.quadraticCurveTo(0.42 * U, -0.2 * U, 0.36 * U, -0.27 * U);
    g.quadraticCurveTo(0, -0.18 * U, -0.36 * U, -0.27 * U);
    g.quadraticCurveTo(-0.44 * U, -0.18 * U, -0.52 * U, 0.02 * U);
  } else if (L.style === "short") {
    g.moveTo(-0.54 * U, -0.08 * U);
    g.bezierCurveTo(-0.62 * U, -0.66 * U, -0.2 * U, -0.94 * U, 0.12 * U, -0.86 * U);
    g.bezierCurveTo(0.5 * U, -0.86 * U, 0.6 * U, -0.46 * U, 0.54 * U, -0.08 * U);
    g.quadraticCurveTo(0.46 * U, -0.22 * U, 0.42 * U, -0.36 * U);
    g.quadraticCurveTo(0.16 * U, -0.26 * U, -0.08 * U, -0.44 * U);
    g.quadraticCurveTo(-0.2 * U, -0.26 * U, -0.42 * U, -0.28 * U);
    g.quadraticCurveTo(-0.5 * U, -0.2 * U, -0.54 * U, -0.08 * U);
  } else if (L.style === "buns") {
    g.moveTo(-0.52 * U, 0);
    g.bezierCurveTo(-0.6 * U, -0.62 * U, -0.28 * U, -0.8 * U, 0, -0.8 * U);
    g.bezierCurveTo(0.28 * U, -0.8 * U, 0.6 * U, -0.62 * U, 0.52 * U, 0);
    g.bezierCurveTo(0.46 * U, -0.3 * U, 0.2 * U, -0.36 * U, 0, -0.62 * U);
    g.bezierCurveTo(-0.2 * U, -0.36 * U, -0.46 * U, -0.3 * U, -0.52 * U, 0);
  } else {
    for (const [x, y, r] of [[-0.38, -0.42, 0.17], [-0.14, -0.5, 0.19], [0.13, -0.5, 0.19], [0.38, -0.42, 0.17]]) {
      g.moveTo((x + r) * U, y * U);
      g.arc(x * U, y * U, r * U, 0, Math.PI * 2);
    }
  }
  g.fill();
}

function personBg(g, x, y, w, h, L) {
  g.fillStyle = L.bg;
  g.fillRect(x, y, w, h);
  g.fillStyle = L.dot;
  const st = Math.min(w, h) * 0.2;
  for (let j = 0; j * st < h + st; j++) for (let i = 0; i * st < w + st; i++) ell(g, x + i * st + (j % 2 ? st / 2 : 0), y + j * st, st * 0.13, st * 0.13);
}
export const drawBg = (g, x, y, w, h, n = 0) => personBg(g, x, y, w, h, LOOKS[n % 4]);

// 손마디 21점(손목 0,0 / 가운데 손가락 뿌리까지 1)으로 손 만들기
const OPEN = [[0, 0], [0.35, -0.2], [0.6, -0.5], [0.8, -0.75], [0.95, -0.95], [0.3, -0.95], [0.38, -1.4], [0.42, -1.68], [0.45, -1.92], [0.05, -1], [0.07, -1.5], [0.08, -1.8], [0.09, -2.08], [-0.18, -0.93], [-0.23, -1.38], [-0.26, -1.65], [-0.28, -1.88], [-0.38, -0.8], [-0.5, -1.12], [-0.57, -1.34], [-0.63, -1.55]];
const curl = { 10: [0.07, -1.3], 11: [0.06, -1], 12: [0.05, -0.78], 14: [-0.2, -1.2], 15: [-0.18, -0.95], 16: [-0.16, -0.72], 18: [-0.42, -1.02], 19: [-0.38, -0.82], 20: [-0.34, -0.66] };
export function makeHand(x, y, size, { point = false, flip = 1, rot = 0 } = {}) {
  return OPEN.map((q, i) => {
    const [a, b] = (point && curl[i]) || q;
    const u = a * flip * size,
      v = b * size;
    return { x: x + u * Math.cos(rot) - v * Math.sin(rot), y: y + u * Math.sin(rot) + v * Math.cos(rot) };
  });
}
export function drawHand(g, p, size, n = 0) {
  const L = LOOKS[n % 4];
  g.save();
  g.lineCap = g.lineJoin = "round";
  g.strokeStyle = g.fillStyle = L.skin;
  g.lineWidth = size * 0.3;
  for (const f of [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]]) {
    g.beginPath();
    f.forEach((i, k) => (k ? g.lineTo(p[i].x, p[i].y) : g.moveTo(p[i].x, p[i].y)));
    g.stroke();
  }
  g.lineWidth = size * 0.4;
  g.beginPath();
  for (const i of [0, 1, 5, 9, 13, 17]) g.lineTo(p[i].x, p[i].y);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}

// g: 2D, (x,y,w,h): 칸, n: 누구(0~3), plain: 배경 무늬 없이
export function drawPerson(g, x, y, w, h, n = 0, { pose = n, plain = false, scale = 1, bare = false, dx = 0, face = null } = {}) {
  const L = { ...LOOKS[((n % 4) + 4) % 4] };
  if (face !== null) (L.glasses = LOOKS[face].glasses), (L.mouth = LOOKS[face].mouth); // 다른 친구의 얼굴을 얹은 모습
  const mouth = plain && face === null ? "smile" : L.mouth;
  const U = Math.min(w * 0.5, h * 0.44) * scale;
  const cx = x + w * (0.5 + (plain ? 0 : [0, -0.05, 0.04, 0][pose % 4]) + dx);
  const cy = y + h * 0.54;
  const ang = plain ? 0 : [0.05, -0.07, 0.09, -0.04][pose % 4];
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  if (!bare) personBg(g, x, y, w, h, L);

  g.translate(cx, cy);
  // 몸
  g.fillStyle = L.top;
  g.beginPath();
  g.moveTo(-0.95 * U, 1.6 * U);
  g.bezierCurveTo(-0.92 * U, 0.82 * U, -0.5 * U, 0.72 * U, 0, 0.72 * U);
  g.bezierCurveTo(0.5 * U, 0.72 * U, 0.92 * U, 0.82 * U, 0.95 * U, 1.6 * U);
  g.fill();
  g.save();
  g.rotate(ang);
  hairBack(g, L, U);
  g.fillStyle = L.skin;
  g.fillRect(-0.15 * U, 0.4 * U, 0.3 * U, 0.42 * U);
  g.beginPath();
  g.arc(0, 0.8 * U, 0.17 * U, 0, Math.PI);
  g.fill();
  g.fillStyle = "rgba(120,50,40,.13)";
  ell(g, 0, 0.55 * U, 0.17 * U, 0.09 * U);
  // 얼굴
  g.fillStyle = L.skin;
  ell(g, -0.5 * U, 0.06 * U, 0.09 * U, 0.12 * U);
  ell(g, 0.5 * U, 0.06 * U, 0.09 * U, 0.12 * U);
  g.beginPath();
  g.moveTo(-0.5 * U, -0.1 * U);
  g.bezierCurveTo(-0.5 * U, -0.74 * U, 0.5 * U, -0.74 * U, 0.5 * U, -0.1 * U);
  g.bezierCurveTo(0.5 * U, 0.38 * U, 0.24 * U, 0.6 * U, 0, 0.6 * U);
  g.bezierCurveTo(-0.24 * U, 0.6 * U, -0.5 * U, 0.38 * U, -0.5 * U, -0.1 * U);
  g.fill();
  g.fillStyle = "rgba(244,96,120,.32)";
  ell(g, -0.31 * U, 0.23 * U, 0.11 * U, 0.075 * U);
  ell(g, 0.31 * U, 0.23 * U, 0.11 * U, 0.075 * U);
  // 눈
  const ink = "#3a2229";
  for (const s of [-1, 1]) {
    if (mouth === "wink" && s === 1) {
      g.strokeStyle = ink;
      g.lineWidth = 0.045 * U;
      g.lineCap = "round";
      g.beginPath();
      g.arc(0.21 * U, 0.1 * U, 0.085 * U, Math.PI * 1.12, Math.PI * 1.88);
      g.stroke();
      continue;
    }
    g.fillStyle = ink;
    ell(g, s * 0.21 * U, 0.05 * U, 0.062 * U, 0.085 * U);
    g.fillStyle = "#fff";
    ell(g, s * 0.21 * U + 0.02 * U, 0.018 * U, 0.024 * U, 0.028 * U);
  }
  // 코·입
  g.strokeStyle = "rgba(150,70,60,.55)";
  g.lineWidth = 0.03 * U;
  g.lineCap = "round";
  g.beginPath();
  g.arc(0, 0.17 * U, 0.03 * U, 0.15 * Math.PI, 0.85 * Math.PI);
  g.stroke();
  if (mouth === "open") {
    g.fillStyle = "#8d2f3e";
    g.beginPath();
    g.moveTo(-0.15 * U, 0.29 * U);
    g.quadraticCurveTo(0, 0.33 * U, 0.15 * U, 0.29 * U);
    g.quadraticCurveTo(0.12 * U, 0.48 * U, 0, 0.48 * U);
    g.quadraticCurveTo(-0.12 * U, 0.48 * U, -0.15 * U, 0.29 * U);
    g.fill();
    g.fillStyle = "#f58a9b";
    ell(g, 0, 0.445 * U, 0.07 * U, 0.032 * U);
  } else {
    g.strokeStyle = "#8d2f3e";
    g.lineWidth = 0.042 * U;
    g.beginPath();
    g.arc(0, 0.24 * U, 0.13 * U, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
  }
  hairFront(g, L, U);
  if (L.glasses && (!plain || face !== null)) {
    g.strokeStyle = "#3a2229";
    g.lineWidth = 0.035 * U;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(s * 0.21 * U, 0.05 * U, 0.15 * U, 0, Math.PI * 2);
      g.stroke();
    }
    pill(g, -0.06 * U, 0.03 * U, 0.06 * U, 0.03 * U, 0.03 * U, "#3a2229");
  }
  g.restore();
  // 브이
  if (!plain && pose % 4 !== 3) {
    const s = pose % 4 === 1 ? -1 : 1;
    g.save();
    g.translate(s * 0.72 * U, 0.72 * U);
    g.scale(s, 1);
    g.rotate(0.14);
    pill(g, 0.02 * U, 0.1 * U, 0.1 * U, 0.9 * U, 0.3 * U, L.top);
    pill(g, -0.06 * U, -0.02 * U, -0.13 * U, -0.34 * U, 0.105 * U, L.skin);
    pill(g, 0.06 * U, -0.02 * U, 0.14 * U, -0.33 * U, 0.105 * U, L.skin);
    g.fillStyle = L.skin;
    ell(g, 0, 0.04 * U, 0.15 * U, 0.15 * U);
    pill(g, -0.08 * U, 0.06 * U, 0.06 * U, 0.04 * U, 0.08 * U, "rgba(150,70,60,.16)");
    g.restore();
  }
  g.restore();

  // 얼굴 점 (stickers.js가 쓰는 모양)
  const P = (px, py) => ({ x: cx + (px * Math.cos(ang) - py * Math.sin(ang)) * U, y: cy + (px * Math.sin(ang) + py * Math.cos(ang)) * U });
  const f = { top: P(0, -0.52), chin: P(0, 0.6), left: P(-0.5, 0), right: P(0.5, 0), nose: P(0, 0.17), mT: P(0, 0.33), mB: P(0, 0.35), mL: P(-0.13, 0.3), mR: P(0.13, 0.3), cL: P(-0.31, 0.23), cR: P(0.31, 0.23), L: P(-0.21, 0.05), Rt: P(0.21, 0.05) };
  return Object.assign(f, { ang, w: U, h: 1.12 * U, open: 0, eye: 0.3, id: n + 1, cx, cy });
}

// 프레임 견본에 넣을 네 컷
let sample = {};
export function sampleCuts(aspect) {
  const k = aspect.toFixed(3);
  if (!sample[k])
    sample[k] = [0, 1, 2, 3].map((n) => {
      const c = document.createElement("canvas");
      c.height = 520;
      c.width = Math.round(520 * aspect);
      drawPerson(c.getContext("2d"), 0, 0, c.width, c.height, n);
      return c;
    });
  return sample[k];
}
