/* 네 컷 스티커 한 장 그리기 (촬영 PC 미리보기와 인쇄 PC가 같은 코드를 쓴다)
   용지는 mm로 받고 300dpi로 그린다. 세로 용지는 2×2, 아주 가로로 긴 용지는 4칸 한 줄 */
/* 프린터 모델을 아직 모르니 흔한 스티커 용지를 모두 준비. mono = 흑백 감열(열로 찍는) 프린터용 흰 바탕 디자인 */
export const PAPERS = [
  { k: "zink", t: "2×3인치 50×76mm · ZINK 스티커 (휴대용 포토 프린터)", w: 50.8, h: 76.2 },
  { k: "card", t: "카드 54×86mm · 카드 크기 스티커", w: 54, h: 86 },
  { k: "post", t: "엽서 100×148mm · 엽서 크기 스티커", w: 100, h: 148 },
  { k: "roll", t: "감열 롤 57mm · 흑백 스티커 (세로 한 줄)", w: 50, h: 170, mono: true },
  { k: "sq", t: "정사각 72×72mm", w: 72, h: 72 }
];
export const EVENT_DATE = "2026.12.30";

const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };

/* 같은 찍기 번호(no)면 같은 반짝이 무늬가 나오게 */
function rng(seed) { let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export async function fontsReady() {
  try { await Promise.all([document.fonts.load('800 40px "Pretendard Variable"'), document.fonts.load('600 20px "Pretendard Variable"')]); } catch (e) {}
}

export function compose(frames, { no = "", paper = PAPERS[0], dpi = 300, ai = true, mono = !!paper.mono } = {}) {
  const W = Math.round(paper.w / 25.4 * dpi), H = Math.round(paper.h / 25.4 * dpi);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  const u = Math.min(W, H) / 100; // 짧은 변의 1%
  const F = (wt, px) => `${wt} ${Math.round(px)}px "Pretendard Variable", "Pretendard", system-ui, sans-serif`;

  const INK = mono ? "#000" : "#fff", ACC = mono ? "#000" : "#5b3cf5";
  // 바탕: 보라 → 분홍 그라데이션 + 반짝이 (흑백 프린터는 흰 바탕 + 검은 테두리)
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#5b3cf5"); bg.addColorStop(.55, "#8a4dff"); bg.addColorStop(1, "#e2507a");
  g.fillStyle = mono ? "#fff" : bg; g.fillRect(0, 0, W, H);
  if (mono) { g.strokeStyle = "#000"; g.lineWidth = 1.2 * u; g.setLineDash([2.4 * u, 1.6 * u]); g.strokeRect(2.2 * u, 2.2 * u, W - 4.4 * u, H - 4.4 * u); g.setLineDash([]); }
  const R = rng(no || "hgp");
  for (let i = 0; i < (mono ? 0 : 46); i++) {
    const x = R() * W, y = R() * H, s = (0.5 + R() * 1.6) * u;
    g.globalAlpha = 0.08 + R() * 0.16; g.fillStyle = "#fff";
    if (i % 3 === 0) { g.save(); g.translate(x, y); g.rotate(R() * 3); g.fillRect(-s, -s * .35, s * 2, s * .7); g.fillRect(-s * .35, -s, s * .7, s * 2); g.restore(); }
    else { g.beginPath(); g.arc(x, y, s * .55, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;

  const wide = W / H > 1.3, strip = H / W > 2.2;
  const m = 6 * u, gap = 3.2 * u;
  const headH = (wide ? 13 : strip ? 22 : 15) * u, footH = (wide ? 11 : strip ? 30 : 13) * u;
  const cols = wide ? 4 : strip ? 1 : 2, rows = wide ? 1 : strip ? 4 : 2;
  const cell = Math.min((W - 2 * m - gap * (cols - 1)) / cols, (H - 2 * m - headH - footH - gap * (rows - 1)) / rows);
  const gw = cell * cols + gap * (cols - 1), gh = cell * rows + gap * (rows - 1);
  const gx = (W - gw) / 2, gy = m + headH + ((H - 2 * m - headH - footH) - gh) / 2;

  // 머리: 4CUT 배지 + 제목 + 날짜
  g.textBaseline = "middle";
  const hy = m + headH * 0.48;
  g.font = F(900, 5.4 * u);
  const badge = "4CUT", bw = g.measureText(badge).width + 4.4 * u, bh = 8.2 * u;
  g.fillStyle = mono ? "#000" : "#fff"; rr(g, gx, hy - bh / 2, bw, bh, bh / 2); g.fill();
  g.fillStyle = mono ? "#fff" : ACC; g.fillText(badge, gx + 2.2 * u, hy + .2 * u);
  g.fillStyle = INK; g.font = F(900, (strip ? 7.4 : 6.4) * u);
  if (strip) { g.fillText("HYBRID PHOTO", gx, hy + bh + 1.6 * u); }
  else g.fillText("HYBRID PHOTO", gx + bw + 2.6 * u, hy + .2 * u);
  if (wide) { g.textAlign = "right"; g.font = F(700, 3.6 * u); g.globalAlpha = .85; g.fillText(EVENT_DATE, gx + gw, hy + .4 * u); g.globalAlpha = 1; g.textAlign = "left"; }

  // 사진 네 칸: 흰 테두리 + 둥근 모서리 + 번호
  frames.forEach((im, i) => {
    const cx = gx + (i % cols) * (cell + gap), cy = gy + Math.floor(i / cols) * (cell + gap);
    g.save();
    if (!mono) { g.shadowColor = "rgba(30,10,80,.35)"; g.shadowBlur = 2.4 * u; g.shadowOffsetY = .8 * u; }
    g.fillStyle = mono ? "#000" : "#fff"; rr(g, cx, cy, cell, cell, 2.6 * u); g.fill();
    g.restore();
    const p = 1.3 * u;
    g.save(); rr(g, cx + p, cy + p, cell - 2 * p, cell - 2 * p, 1.8 * u); g.clip();
    if (im) {
      if (mono) g.filter = "grayscale(1) contrast(1.25) brightness(1.08)";
      g.drawImage(im, cx + p, cy + p, cell - 2 * p, cell - 2 * p);
      g.filter = "none";
    } else { g.fillStyle = mono ? "#eee" : "#ece8ff"; g.fillRect(cx + p, cy + p, cell - 2 * p, cell - 2 * p); }
    g.restore();
    g.font = F(900, 3.2 * u); const t = String(i + 1), tw = 5.4 * u;
    g.fillStyle = mono ? "#000" : "rgba(91,60,245,.92)"; rr(g, cx + 2.4 * u, cy + 2.4 * u, tw, tw, tw / 2); g.fill();
    g.fillStyle = "#fff"; g.textAlign = "center"; g.fillText(t, cx + 2.4 * u + tw / 2, cy + 2.4 * u + tw / 2 + .2 * u); g.textAlign = "left";
  });

  // 바닥: 동아리 이름 + 찾기 번호
  const fy = H - m - footH * (strip ? 0.7 : 0.45);
  g.fillStyle = INK; g.font = F(700, 3.3 * u); g.globalAlpha = .92;
  g.fillText(strip ? "숭신여고 하이브리드" : "숭신여고 하이브리드 동아리 발표회", gx, fy - 2 * u);
  g.font = F(600, 2.7 * u); g.globalAlpha = .75;
  g.fillText((ai ? "AI 그림체 네 컷" : "네 컷 스티커") + (wide ? "" : " · " + EVENT_DATE), gx, fy + 2.4 * u);
  g.globalAlpha = 1;
  if (no) {
    g.font = F(900, 6 * u); const nw = g.measureText(no).width + 5 * u, nh = 9 * u;
    const nx = strip ? gx : gx + gw - nw, ny = strip ? fy + 10 * u : fy;
    g.fillStyle = mono ? "#000" : "#fff"; rr(g, nx, ny - nh / 2, nw, nh, nh / 2); g.fill();
    g.fillStyle = mono ? "#fff" : "#1c1932"; g.textAlign = "center"; g.fillText(no, nx + nw / 2, ny + .3 * u); g.textAlign = "left";
  }
  return c;
}
