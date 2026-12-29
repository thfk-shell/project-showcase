// 필터 견본: 그림 친구에게 진짜 필터(스티커·왜곡·색 효과)를 씌워서 보여 준다
import { FilterGL, MODES } from "./gl.js";
import { drawOverlay, clearParts } from "./stickers.js";
import { drawPerson, drawBg, drawHand, makeHand } from "./person.js";
import { handInfo } from "./body.js";
import { tag } from "./partykit.js";

let gl = null,
  glc = null,
  broken = false;
const cache = new Map();

export function filterFace(f, size = 240, n = 0, plain = true) {
  if (f.magic) return magicFace(f, size, n);
  const key = `${f.id}|${size}|${n}|${plain}`;
  if (cache.has(key)) return cache.get(key);
  const a = document.createElement("canvas");
  a.width = a.height = size;
  const face = drawPerson(a.getContext("2d"), 0, 0, size, size, n, { plain, scale: 0.94 });
  if (f.id === "hearts" || f.id === "dog") {
    face.open = 0.12;
    face.mB.y += face.w * 0.05;
  }
  const out = document.createElement("canvas");
  out.width = out.height = size;
  const g = out.getContext("2d");
  g.drawImage(a, 0, 0);
  if (!broken)
    try {
      if (!gl) {
        glc = document.createElement("canvas");
        gl = new FilterGL(glc);
      }
      gl.size(size, size);
      gl.draw(a, { mode: MODES[f.mode], crop: [0, 0, 1, 1], mirror: false, time: 1.3, warps: f.warp ? f.warp(face, size, size) : [] });
      g.drawImage(glc, 0, 0);
    } catch (e) {
      broken = true;
    }
  const o = document.createElement("canvas");
  o.width = o.height = size;
  const og = o.getContext("2d");
  clearParts();
  for (let i = 0; i < (f.id === "santa" ? 12 : f.fx ? 30 : 1); i++) drawOverlay(og, f, [face], 1.3 + i * 0.05, 0.05, size, size);
  clearParts();
  g.drawImage(o, 0, 0);
  cache.set(key, out);
  return out;
}
// 같은 견본을 화면 여러 곳에 쓸 수 있게 복사
export function copy(c, w = c.width, h = c.height) {
  const d = document.createElement("canvas");
  d.width = w;
  d.height = h;
  d.getContext("2d").drawImage(c, 0, 0, w, h);
  return d;
}

// 움직이는 필터: 그림 친구가 실제로 손을 흔들고 몸을 움직이는 장면을 만들어 필터를 돌린다
const MOVE = {
  frame2: () => [{ x: 0.1, y: 0.9, point: true, rot: 0 }, { x: 0.9, y: 0.12, point: true, rot: Math.PI }],
  bolt: () => [{ x: 0.15, y: 0.9 }, { x: 0.85, y: 0.9, flip: -1 }],
  doodle: (k) => [{ x: 0.7 + 0.2 * Math.sin(k * 0.21), y: 0.62 - 0.17 * Math.cos(k * 0.42), point: true, flip: -1 }],
  fog: (k) => [{ x: 0.5 + 0.36 * Math.sin(k * 0.3), y: 0.98 - 0.012 * k, flip: -1 }],
  bloom: (k) => [{ x: 0.5 + 0.42 * Math.cos(k * 0.16), y: 0.62 + 0.3 * Math.sin(k * 0.16), flip: -1 }],
};
// 얼굴이 바뀐 게 작은 그림에서도 보이도록 안경 쓴 친구를 세우고, 바뀐 얼굴을 직접 그린다 [누구, 누구 얼굴]
const PAIR = { swap: [[3, 1], [1, 3]], same: [[3, 3], [0, 3]] };
function pairMarks(g, id, F, W) {
  const u = W * 0.022;
  if (id === "same") return tag(g, { W, H: W }, "원본", F[0].top.x, F[0].top.y - F[0].h * 0.42, W * 0.05);
  for (const d of [1, -1]) {
    // 서로 오가는 화살표
    g.save();
    g.translate(W / 2, W * 0.27 + d * u * 1.5);
    g.scale(d, 1);
    g.beginPath();
    for (const [x, y] of [[-6, -0.8], [3, -0.8], [3, -2.4], [7, 0], [3, 2.4], [3, 0.8], [-6, 0.8]]) g.lineTo(x * u, y * u);
    g.closePath();
    g.lineJoin = "round";
    g.lineWidth = u * 1.1;
    g.strokeStyle = "#fff";
    g.stroke();
    g.fillStyle = d > 0 ? "#dd4262" : "#2b86bd";
    g.fill();
    g.restore();
  }
}
const SWAY = { noodle: 0.17, clone: 0, rainbow: 0, letters: 0 };
function magicFace(f, size, n) {
  const key = `${f.id}|${size}|${n}`;
  if (cache.has(key)) return cache.get(key);
  const mk = (w = size) => Object.assign(document.createElement("canvas"), { width: w, height: w });
  const cur = mk(),
    body = mk(),
    out = mk(),
    M = 96,
    mc = mk(M);
  const mask = { cv: mc, w: M, h: M, data: new Float32Array(M * M) };
  const g = cur.getContext("2d"),
    b = body.getContext("2d"),
    m = mc.getContext("2d", { willReadFrequently: true }),
    o = out.getContext("2d");
  const s = {},
    steps = { noodle: 60, clone: 40, rain: 150, rainbow: 30, doodle: 32, fog: 40, bloom: 40, aquarium: 4, bighead: 24, stare: 74, header: 26, warm: 60, lots: 76, feast: 60, vote: 60, balance: 60, bomb: 400, tug: 50, mission: 46, rainbowm: 30, board: 1 }[f.id] || 3;
  const alt = mk();
  for (let k = 0; k < steps; k++) {
    if (f.id === "bomb" && s.boom && s.t > 1) break; // 견본은 터진 모습
    const dx = (SWAY[f.id] || 0) * Math.sin(k * 0.16);
    b.clearRect(0, 0, size, size);
    let faces;
    if (f.party) {
      // 둘이서 노는 모습. 우정 온도는 점점 붙는다
      const near = f.id === "warm" ? Math.min(0.07, k * 0.0016) : 0.02;
      faces = [0, 1].map((i) => drawPerson(b, 0, 0, size, size, PAIR[f.id]?.[i][0] ?? i, { plain: true, face: PAIR[f.id]?.[i][1] ?? null, bare: true, scale: 0.56, dx: (i ? 1 : -1) * (0.26 - near) }));
      if (f.id === "bighead") faces[1].open = 0.22;
      if (f.id === "rainbowm" || f.id === "feast") for (const x of faces) (x.open = 0.2), (x.mB.y += x.w * 0.1);
      if (f.id === "vote") faces[1].nose = { x: faces[1].nose.x - faces[1].w * 0.2, y: faces[1].nose.y };
      if (f.id === "balance") (faces[0].ang = -0.3), (faces[1].ang = 0.3);
      if (f.id === "tug") faces[0].open = k % 4 < 2 ? 0.2 : 0;
      if (f.id === "stare" && k > 68) faces[0].eye = 0.02;
    } else faces = [drawPerson(b, 0, 0, size, size, n, { plain: true, bare: true, scale: 0.8, dx })];
    const hands = (MOVE[f.id]?.(k) || []).map((h, i) => {
      const u = size * 0.13,
        p = makeHand(h.x * size, h.y * size, u, h);
      drawHand(b, p, u, n);
      p.id = i + 1;
      return handInfo(p);
    });
    drawBg(g, 0, 0, size, size, n);
    g.drawImage(body, 0, 0);
    m.clearRect(0, 0, M, M);
    m.drawImage(body, 0, 0, M, M);
    const d = m.getImageData(0, 0, M, M).data;
    for (let i = 0; i < M * M; i++) mask.data[i] = d[i * 4 + 3] / 255;
    if (PAIR[f.id]) {
      o.drawImage(cur, 0, 0);
      pairMarks(o, f.id, faces, size);
      break;
    }
    o.save();
    f.draw(o, {
      cur, W: size, H: size, t: 1 + k * 0.05, dt: 0.05, fresh: true, mask, hands, faces,
      alt: (mode) => {
        const a = alt.getContext("2d");
        a.drawImage(cur, 0, 0);
        try {
          gl ||= new FilterGL((glc = document.createElement("canvas")));
          gl.size(size, size);
          gl.draw(cur, { mode: MODES[mode], crop: [0, 0, 1, 1], mirror: false, time: 1, warps: [] });
          a.drawImage(glc, 0, 0);
        } catch {}
        return alt;
      },
    }, s);
    o.restore();
  }
  cache.set(key, out);
  return out;
}
