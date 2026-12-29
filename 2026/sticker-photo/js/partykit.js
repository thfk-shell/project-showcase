// 다 같이 노는 필터들이 함께 쓰는 그리기 도구
export const FAT = '"Bagel Fat One", sans-serif';
export const TAU = Math.PI * 2;
export const cvs = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (l) => l[Math.floor(Math.random() * l.length)];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const RED = "#ef4d6c",
  YEL = "#ffd15c",
  INK = "#45262e";

// 둥근 이름표. 화면 밖으로 나가지 않게 안으로 민다
export function tag(g, e, text, x, y, size, bg = YEL, fg = INK) {
  g.save();
  g.font = `${size}px ${FAT}`;
  const w = g.measureText(text).width + size * 1.1,
    h = size * 1.62;
  x = clamp(x, w / 2 + 8, e.W - w / 2 - 8);
  y = clamp(y, h / 2 + 8, e.H - h / 2 - 8);
  g.fillStyle = bg;
  g.shadowColor = "rgba(0,0,0,.3)";
  g.shadowBlur = size * 0.4;
  g.shadowOffsetY = size * 0.1;
  g.beginPath();
  g.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  g.fill();
  g.shadowColor = "transparent";
  g.fillStyle = fg;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, x, y + size * 0.06);
  g.restore();
}
export function big(g, text, x, y, size, fill = "#fff", line = INK) {
  g.save();
  g.font = `${size}px ${FAT}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.lineWidth = size * 0.2;
  g.strokeStyle = line;
  g.strokeText(text, x, y);
  g.fillStyle = fill;
  g.fillText(text, x, y);
  g.restore();
}
export function crown(g, f) {
  const u = f.w;
  g.save();
  g.translate(f.top.x, f.top.y);
  g.rotate(f.ang);
  g.translate(0, -u * 0.22);
  g.fillStyle = "#ffc93c";
  g.strokeStyle = "#b9791c";
  g.lineWidth = u * 0.025;
  g.lineJoin = "round";
  g.beginPath();
  g.moveTo(-u * 0.42, u * 0.12);
  g.lineTo(-u * 0.5, -u * 0.3);
  g.lineTo(-u * 0.24, -u * 0.08);
  g.lineTo(0, -u * 0.42);
  g.lineTo(u * 0.24, -u * 0.08);
  g.lineTo(u * 0.5, -u * 0.3);
  g.lineTo(u * 0.42, u * 0.12);
  g.closePath();
  g.fill();
  g.stroke();
  for (const [x, c] of [[-0.22, "#45b8f0"], [0, RED], [0.22, "#45c08a"]]) (g.fillStyle = c), g.beginPath(), g.arc(x * u, 0, u * 0.055, 0, TAU), g.fill();
  g.restore();
}
export function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.3);
  g.bezierCurveTo(x, y, x - s * 0.5, y - s * 0.05, x - s * 0.5, y + s * 0.3);
  g.bezierCurveTo(x - s * 0.5, y + s * 0.6, x - s * 0.1, y + s * 0.75, x, y + s);
  g.bezierCurveTo(x + s * 0.1, y + s * 0.75, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  g.bezierCurveTo(x + s * 0.5, y - s * 0.05, x, y, x, y + s * 0.3);
  g.fill();
}

/* ---------- 얼굴 옮겨 붙이기 ---------- */
// 얼굴마다 평균 밝기를 재서, 붙였을 때 피부 밝기가 튀지 않게 맞춘다
export function lights(e, s) {
  const N = 8;
  s.px ||= cvs(N * 8, N);
  const q = s.px.getContext("2d", { willReadFrequently: true });
  const L = e.faces.map(() => 128);
  e.faces.slice(0, 8).forEach((f, i) => q.drawImage(e.cur, f.cx - f.w * 0.28, f.cy - f.h * 0.12, f.w * 0.56, f.h * 0.42, i * N, 0, N, N));
  const d = q.getImageData(0, 0, N * 8, N).data;
  for (let i = 0; i < Math.min(8, L.length); i++) {
    const v = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = (y * N * 8 + i * N + x) * 4;
      v.push(d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11);
    }
    v.sort((a, b) => a - b);
    L[i] = Math.max(20, v[v.length >> 1]); // 가운데 값이라 머리카락·안경에 덜 흔들린다
  }
  return L;
}
export function stick(g, e, s, src, dst, light = 1) {
  const rx = dst.w * 0.5,
    ry = dst.h * 0.53;
  const c = (s.patch ||= cvs(8, 8));
  c.width = Math.ceil(rx * 2);
  c.height = Math.ceil(ry * 2);
  const q = c.getContext("2d");
  q.filter = `brightness(${clamp(light ** 0.8, 0.72, 1.35).toFixed(2)})`;
  q.translate(rx, ry);
  q.scale(dst.w / src.w, dst.h / src.h);
  q.rotate(-src.ang);
  q.drawImage(e.cur, -src.cx, -src.cy);
  q.setTransform(rx, 0, 0, ry, rx, ry);
  q.filter = "none";
  q.globalCompositeOperation = "destination-in";
  const gr = q.createRadialGradient(0, 0, 0.74, 0, 0, 1);
  gr.addColorStop(0, "#000");
  gr.addColorStop(1, "rgba(0,0,0,0)");
  q.fillStyle = gr;
  q.fillRect(-1, -1, 2, 2);
  g.save();
  g.translate(dst.cx, dst.cy);
  g.rotate(dst.ang);
  g.drawImage(c, -rx, -ry);
  g.restore();
}
