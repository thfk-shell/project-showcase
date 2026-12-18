/* 화면 효과: 뒤에 떠다니는 파스텔 도형 · 누를 때 물결 · 마우스를 따라다니는 고리 · 게임 열기 '띠롱' · 입장 연출.
   모두 '움직임 줄이기' 설정이면 꺼진다. 화면 내용(글·버튼)은 건드리지 않는 장식 층이다 */
import { reduced } from "./lib.js";
import { SFX } from "./sfx.js";

const fine = () => matchMedia("(hover: hover) and (pointer: fine)").matches;

/* ---------- 1. 떠다니는 파스텔 도형 + 게임 모양 ---------- */
const SHAPES = {
  circle: '<circle cx="50" cy="50" r="40"/>',
  ring: '<circle cx="50" cy="50" r="34" fill="none" stroke-width="14"/>',
  square: '<rect x="14" y="14" width="72" height="72" rx="20"/>',
  tri: '<path d="M50 12 90 84H10Z" stroke-linejoin="round" stroke-width="10"/>',
  plus: '<path d="M38 10h24v28h28v24H62v28H38V62H10V38h28Z" rx="6"/>',
  star: '<path d="M50 6c4 26 18 40 44 44-26 4-40 18-44 44-4-26-18-40-44-44 26-4 40-18 44-44Z"/>',
  pad: '<path d="M28 30h44a20 20 0 0 1 19.6 24l-3 14a12 12 0 0 1-21 5L61 66H39l-6.6 7a12 12 0 0 1-21-5l-3-14A20 20 0 0 1 28 30Z"/><circle cx="66" cy="46" r="4.5" fill="#fff"/><circle cx="75" cy="55" r="4.5" fill="#fff"/><path d="M27 50h14M34 43v14" stroke="#fff" stroke-width="5.5" stroke-linecap="round"/>',
  heart: '<path d="M50 86S12 62 12 36a20 20 0 0 1 38-9 20 20 0 0 1 38 9c0 26-38 50-38 50Z"/>',
  coin: '<circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="24" fill="none" stroke="#fff" stroke-width="6" opacity=".7"/>',
  block: '<rect x="12" y="12" width="36" height="36" rx="8"/><rect x="52" y="12" width="36" height="36" rx="8" opacity=".7"/><rect x="52" y="52" width="36" height="36" rx="8"/>',
  bolt: '<path d="M58 6 18 58h26l-6 36 44-54H54Z" stroke-linejoin="round"/>',
  dpad: '<path d="M38 8h24v30h30v24H62v30H38V62H8V38h30Z"/><circle cx="50" cy="50" r="7" fill="#fff" opacity=".7"/>'
};
const COLORS = ["#ffc7da", "#ffe39a", "#b9eedb", "#c4dcff", "#dcd0ff", "#ffd4bd", "#c9f0f6"];
// 화면 가장자리 위주로 (가운데 글을 가리지 않게). [x%, y%, 크기px, 모양, 색, 시간s, 지연s, 깊이]
const LAYOUT = [
  [4, 12, 64, "pad", 4, 14, 0, 1], [92, 8, 46, "star", 1, 11, 2, 2], [86, 32, 70, "ring", 3, 16, 1, 1], [8, 44, 40, "tri", 0, 12, 3, 2],
  [95, 58, 52, "coin", 1, 13, 4, 1], [3, 74, 58, "block", 2, 15, 1, 1], [80, 86, 44, "heart", 0, 12, 2, 2], [22, 92, 36, "plus", 5, 10, 0, 2],
  [60, 4, 34, "circle", 6, 11, 3, 2], [44, 96, 50, "dpad", 3, 14, 5, 1], [70, 18, 28, "bolt", 1, 9, 1, 2], [30, 6, 30, "square", 4, 13, 2, 2],
  [97, 82, 30, "star", 5, 10, 6, 2], [15, 26, 26, "circle", 2, 9, 4, 2]
];
export function mountBackground() {
  if (document.querySelector(".bgfx")) return;
  const el = document.createElement("div");
  el.className = "bgfx"; el.setAttribute("aria-hidden", "true");
  el.innerHTML = LAYOUT.map(([x, y, s, k, c, d, dl, z], i) => `<span class="bf z${z}${i >= 9 ? " far" : ""}" style="--x:${x}%;--y:${y}%;--s:${s}px;--d:${d}s;--dl:-${dl}s;--c:${COLORS[c]};--r:${(i * 47) % 40 - 20}deg"><svg viewBox="0 0 100 100" fill="var(--c)" stroke="var(--c)">${SHAPES[k]}</svg></span>`).join("");
  document.body.prepend(el);
  // 스크롤하면 깊이에 따라 아주 살짝 다르게 움직인다 (입체감)
  if (reduced()) return;
  let raf = 0;
  addEventListener("scroll", () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; el.style.setProperty("--sy", Math.min(scrollY, 4000)); }); }, { passive: true });
}

/* ---------- 2. 누르면 동그란 물결, 마우스를 따라다니는 고리 ---------- */
export function mountPointer() {
  if (reduced()) return;
  document.addEventListener("pointerdown", (e) => {
    if (document.body.classList.contains("tv-on") || e.target.closest(".stage, input, textarea, select, .marq-range")) return;
    for (let k = 0; k < 2; k++) {
      const r = document.createElement("span");
      r.className = "rip" + (k ? " r2" : ""); r.style.left = e.clientX + "px"; r.style.top = e.clientY + "px";
      document.body.appendChild(r); setTimeout(() => r.remove(), 900);
    }
  }, { passive: true });
  if (!fine()) return;
  const ring = document.createElement("span"); ring.className = "cur-ring"; ring.setAttribute("aria-hidden", "true");
  document.body.appendChild(ring);
  let tx = -100, ty = -100, x = -100, y = -100, raf = 0, live = false;
  const step = () => {
    x += (tx - x) * 0.22; y += (ty - y) * 0.22;
    ring.style.transform = `translate3d(${x}px,${y}px,0)`;
    raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(step) : 0;
  };
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    tx = e.clientX; ty = e.clientY;
    if (!live) { live = true; x = tx; y = ty; }
    const over = e.target.closest && e.target.closest("a, button, [role=button], label, summary, .gcard");
    ring.classList.toggle("on", !document.body.classList.contains("tv-on") && !document.querySelector(".stage"));
    ring.classList.toggle("hot", !!over);
    if (!raf) raf = requestAnimationFrame(step);
  }, { passive: true });
  document.addEventListener("pointerleave", () => ring.classList.remove("on"));
  document.addEventListener("pointerdown", () => { ring.classList.remove("press"); void ring.offsetWidth; ring.classList.add("press"); }, { passive: true });
}

/* ---------- 3. 게임 열기: 아이콘이 화면 가득 커지며 살짝 기울고(띠롱) 조명 → 게임 화면으로 ---------- */
let opening = false;
export function openGameFx(src, from, go) {
  if (reduced() || opening || !src) { go(); return; }
  opening = true;
  const r = from ? from.getBoundingClientRect() : { left: innerWidth / 2 - 40, top: innerHeight / 2 - 40, width: 80, height: 80 };
  const size = Math.min(innerWidth, innerHeight) * (innerWidth < 720 ? 0.62 : 0.5);
  const ox = r.left + r.width / 2 - innerWidth / 2, oy = r.top + r.height / 2 - innerHeight / 2, s0 = Math.max(0.12, r.width / size);
  const el = document.createElement("div");
  el.className = "gopen"; el.setAttribute("aria-hidden", "true");
  el.style.setProperty("--sz", size + "px");
  el.innerHTML = `<span class="go-vig"></span><span class="go-beam"></span><span class="go-card" style="--ox:${ox}px;--oy:${oy}px;--s0:${s0}"><img src="${src}" alt=""><i class="go-shine"></i></span><span class="go-spark s1"></span><span class="go-spark s2"></span><span class="go-spark s3"></span><span class="go-spark s4"></span>`;
  document.body.appendChild(el);
  SFX.play("open");
  requestAnimationFrame(() => el.classList.add("in"));
  // 아이콘이 자리 잡고 기울어진 뒤 → 화면을 바꾸고 → 아이콘이 확 다가오며 사라진다
  setTimeout(() => { window.__noVT = true; go(); }, 520);
  setTimeout(() => el.classList.add("out"), 600);
  setTimeout(() => { el.remove(); opening = false; }, 1050);
}

/* ---------- 4. 입장 연출: 가운데로 모이는 속도선 + 한 바퀴 돌고 멈춰 커지는 네모 별 ---------- */
export function portalIntro() {
  return new Promise((resolve) => {
    if (reduced()) return resolve();
    const p = document.createElement("div");
    p.className = "portal2"; p.setAttribute("role", "status");
    p.innerHTML = `<canvas class="pt-lines" aria-hidden="true"></canvas><span class="pt-halo" aria-hidden="true"></span>
      <svg class="pt-star" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="ptg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#e3dbff"/></radialGradient></defs><path d="M50 2C53 33 67 47 98 50 67 53 53 67 50 98 47 67 33 53 2 50 33 47 47 33 50 2Z" fill="url(#ptg)"/></svg>
      <p class="pt-text">게임 포털로 이동 중…</p>`;
    document.body.appendChild(p);
    SFX.play("enter");
    const cv = p.querySelector("canvas"), x = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
    const W = innerWidth, H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; x.scale(dpr, dpr);
    const R = Math.hypot(W, H) / 2, cols = ["#ffffff", "#cbbcff", "#ffc2d8", "#bfe0ff", "#fff1b8", "#b9f2e0"];
    const lines = Array.from({ length: 150 }, () => ({ a: Math.random() * Math.PI * 2, r: R * (0.25 + Math.random() * 1.1), v: 0.4 + Math.random() * 0.9, w: 0.6 + Math.random() * 2.2, c: cols[(Math.random() * cols.length) | 0] }));
    const t0 = performance.now(); let raf = 0, done = false;
    const draw = (now) => {
      const t = (now - t0) / 1000, speed = 0.35 + Math.pow(Math.min(t, 1.2), 2) * 2.6; // 점점 빨라진다
      x.clearRect(0, 0, W, H);
      x.globalCompositeOperation = "lighter";
      for (const L of lines) {
        L.r -= R * 0.012 * L.v * speed;
        if (L.r < 18) { L.r = R * (0.95 + Math.random() * 0.4); L.a = Math.random() * Math.PI * 2; }
        const len = Math.min(L.r - 12, 20 + L.v * speed * 70), ca = Math.cos(L.a), sa = Math.sin(L.a);
        const g = x.createLinearGradient(W / 2 + ca * L.r, H / 2 + sa * L.r, W / 2 + ca * (L.r - len), H / 2 + sa * (L.r - len));
        g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(1, L.c);
        x.strokeStyle = g; x.lineWidth = L.w; x.lineCap = "round"; x.globalAlpha = Math.min(1, 0.25 + t);
        x.beginPath(); x.moveTo(W / 2 + ca * L.r, H / 2 + sa * L.r); x.lineTo(W / 2 + ca * (L.r - len), H / 2 + sa * (L.r - len)); x.stroke();
      }
      if (!done) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    requestAnimationFrame(() => p.classList.add("in"));
    const finish = () => { if (done) return; done = true; cancelAnimationFrame(raf); p.classList.add("done"); resolve(); setTimeout(() => p.remove(), 600); };
    p.addEventListener("click", finish);
    setTimeout(finish, 1750);
  });
}
