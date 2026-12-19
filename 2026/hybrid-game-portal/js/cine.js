/* 큰 연출 세 가지: 포털 입장 · 게임 열기 · 새 랭커 등장(전광판).
   '모션·사운드 확인실'에서 고르고 다듬은 움직임과 소리를 그대로 옮겼다.
   - 모든 움직임은 Web Animations API(el.animate)로: 끝나면 저절로 정리되고, 중간에 끊어도 깔끔하다
   - '움직임 줄이기' 설정이면 부르는 쪽에서 아예 건너뛴다
   - 실제 화면(카드·글)에는 '잠깐 움직였다 원래대로'만 쓴다 (fill: none/backwards) → 연출이 끝난 뒤 화면을 붙잡지 않는다 */
import { reduced } from "./lib.js";
import { SFX } from "./sfx.js";

/* ---------- 도우미 ---------- */
function A(el, kf, ms, o = {}) {
  if (!el || !el.animate) return null;
  try { return el.animate(kf, { duration: ms, delay: o.d || 0, easing: o.e || "cubic-bezier(.22,1,.36,1)", fill: o.fill || "both", iterations: o.it || 1, direction: o.dir || "normal" }); } catch (e) { return null; }
}
function mk(cls, html, parent) { const d = document.createElement("div"); d.className = cls; if (html) d.innerHTML = html; if (parent) parent.appendChild(d); return d; }
/* 장면 하나의 시계: 끊으면(stop) 예약된 일과 그리기를 모두 멈춘다 */
function clock() {
  const timers = [], loops = []; let dead = false;
  return {
    at(ms, f) { timers.push(setTimeout(() => { if (!dead) { try { f(); } catch (e) { /* 연출 오류가 화면을 멈추지 않게 */ } } }, ms)); },
    loop(stop) { loops.push(stop); },
    stop() { if (dead) return; dead = true; timers.forEach(clearTimeout); loops.forEach((f) => { try { f(); } catch (e) {} }); },
    get dead() { return dead; }
  };
}
const STAR4 = (fill = "#fff") => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0C54 34 66 46 100 50 66 54 54 66 50 100 46 66 34 54 0 50 34 46 46 34 50 0Z" fill="${fill}"/></svg>`;
const SPRK = (fill) => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4l12 32 34 2-27 21 10 33-29-19-29 19 10-33L4 38l34-2Z" fill="${fill}"/></svg>`;
const BIGSTAR = `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="cn-sg" cx="40%" cy="38%" r="62%"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#f5f0ff"/><stop offset="1" stop-color="#c8b8ff"/></radialGradient></defs><path d="M50 2C53 33 67 47 98 50 67 53 53 67 50 98 47 67 33 53 2 50 33 47 47 33 50 2Z" fill="url(#cn-sg)"/><path d="M50 2C53 33 67 47 98 50 67 53 53 67 50 98Z" fill="#000" opacity=".08"/></svg>`;
function zig(k = 1) { let p = ""; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283, r = (i % 2 ? 34 : 46) * k + (i % 4 === 0 ? 3 : 0); p += (i ? "L" : "M") + (50 + Math.cos(a) * r).toFixed(1) + " " + (50 + Math.sin(a) * r).toFixed(1); } return p + "Z"; }
function fit(c) {
  const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  c.width = Math.max(1, Math.round(r.width * d)); c.height = Math.max(1, Math.round(r.height * d));
  const x = c.getContext("2d"); x.setTransform(d, 0, 0, d, 0, 0); return { x, W: r.width, H: r.height, d };
}

/* 폭죽 입자 (캔버스) */
function fireworks(canvas, clk) {
  let parts = [], raf = 0, ctx = null;
  const step = () => {
    if (!ctx) ctx = fit(canvas);
    const { x, W, H } = ctx; x.clearRect(0, 0, W, H);
    parts = parts.filter((p) => p.life < p.max);
    for (const p of parts) {
      p.life++;
      const k = p.life / p.max;
      if (p.ring) { x.globalAlpha = 1 - k; x.strokeStyle = "#fff"; x.lineWidth = 3 * (1 - k); x.beginPath(); x.arc(p.x, p.y, p.R * Math.sqrt(k), 0, 7); x.stroke(); continue; }
      p.vx *= .965; p.vy = p.vy * .965 + .05 * W / 900; p.x += p.vx; p.y += p.vy;
      x.globalAlpha = Math.max(0, 1 - k * k); x.fillStyle = p.c;
      x.beginPath(); x.arc(p.x, p.y, p.r * (1 - k * .5), 0, 7); x.fill();
    }
    x.globalAlpha = 1;
    raf = parts.length ? requestAnimationFrame(step) : 0;
    if (!raf) x.clearRect(0, 0, W, H);
  };
  clk.loop(() => { cancelAnimationFrame(raf); parts = []; });
  return (xp, yp, n = 70, cols = ["#ffd54a", "#ff5c8d", "#7c5cff", "#5ad1ff", "#7ee0b0", "#ffffff"]) => {
    const r = canvas.getBoundingClientRect(), W = r.width, cx = xp * W, cy = yp * r.height;
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (1.6 + Math.random() * 3.6) * W / 900; parts.push({ x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 46 + Math.random() * 26, c: cols[i % cols.length], r: (1.4 + Math.random() * 2.2) * W / 900 }); }
    parts.push({ ring: true, x: cx, y: cy, life: 0, max: 18, r: 0, R: 70 * W / 900 });
    if (!raf) raf = requestAnimationFrame(step);
  };
}

/* ================= 1. 포털 입장 =================
   가운데로 빨려 드는 속도선 + 물 흐르듯 돌며 커지는 별 + 저 끝의 빛이 확 다가옴 → 하얗게 → 포털 화면이 '통' 하고 나타나고 폭죽 두 번.
   돌려주는 약속(Promise)은 화면이 하얗게 덮였을 때 풀린다 → 그 사이에 진짜 홈 화면을 그린다. 누르면 건너뜀 */
export function portalIntro() {
  return new Promise((resolve) => {
    if (reduced()) return resolve();
    const clk = clock();
    const p = mk("cine cine-enter"); p.setAttribute("role", "status");
    p.innerHTML = `<div class="en-bg" aria-hidden="true"></div><canvas class="en-lines" aria-hidden="true"></canvas><div class="en-light" aria-hidden="true"></div>
      <div class="en-star" aria-hidden="true">${BIGSTAR}</div><p class="en-text">게임 포털로 이동 중…</p><div class="en-white" aria-hidden="true"></div><canvas class="en-fw" aria-hidden="true"></canvas>`;
    document.body.appendChild(p);
    const q = (s) => p.querySelector(s), bg = q(".en-bg"), light = q(".en-light"), star = q(".en-star"), txt = q(".en-text"), white = q(".en-white"), lines = q(".en-lines");
    const burst = fireworks(q(".en-fw"), clk);
    SFX.play("enter");
    // 속도선: 가운데로 빨려 들어가며 점점 빨라진다
    const { x, W, H } = fit(lines), R = Math.hypot(W, H) / 2, cols = ["#ffffff", "#cbbcff", "#ffc2d8", "#bfe0ff", "#fff1b8"];
    const L = Array.from({ length: 140 }, () => ({ a: Math.random() * 6.283, r: R * (.3 + Math.random()), v: .4 + Math.random() * .9, w: .6 + Math.random() * 2, c: cols[(Math.random() * 5) | 0] }));
    const t0 = performance.now(); let raf = 0, live = true, last = t0;
    const seg = (ax, ay, bx, by) => { x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.stroke(); };
    const draw = (now) => {
      // 첫 프레임 시각이 시작보다 살짝 이를 수 있다 → 음수를 0으로 (음수면 계산이 NaN이 되어 선이 전부 사라졌음)
      const t = Math.max(0, (now - t0) / 1000), sp = .3 + Math.pow(Math.min(t, 1.8) / 1.8, 2.4) * 3.4;
      const k = Math.max(0, Math.min(3, (now - last) / 16.7)); last = Math.max(last, now); // 느린 기기(30fps)에서도 같은 속도
      x.clearRect(0, 0, W, H); x.globalCompositeOperation = "lighter"; x.lineCap = "round";
      const inner = R * .07;
      for (const l of L) {
        l.r -= R * .011 * l.v * sp * k;
        if (l.r < inner) { l.r = R * (1.02 + Math.random() * .35); l.a = Math.random() * 6.283; }
        const len = Math.max(4, Math.min(l.r - inner, 14 + l.v * sp * 60)), c = Math.cos(l.a), s = Math.sin(l.a);
        const fade = Math.min(1, (l.r - inner) / (R * .28)) * Math.min(1, .2 + t); // 가운데에 가까울수록 서서히 사라짐
        const ox = W / 2 + c * l.r, oy = H / 2 + s * l.r, mx = W / 2 + c * (l.r - len * .5), my = H / 2 + s * (l.r - len * .5), hx = W / 2 + c * (l.r - len), hy = H / 2 + s * (l.r - len);
        x.strokeStyle = l.c;
        x.globalAlpha = fade * .3; x.lineWidth = l.w * .7; seg(ox, oy, mx, my); // 꼬리(흐림)
        x.globalAlpha = fade; x.lineWidth = l.w; seg(mx, my, hx, hy); // 머리(밝음)
      }
      x.globalCompositeOperation = "source-over"; x.globalAlpha = 1;
      if (live) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    clk.loop(() => { live = false; cancelAnimationFrame(raf); });
    // 별: 멈추지 않고 돌면서 점점 커진다 / 저 끝의 빛: 멀리선 천천히, 화면을 채울 때쯤 확 빨라진다(지수형 가속)
    A(star, [{ transform: "rotate(0deg) scale(.22)" }, { transform: "rotate(260deg) scale(.42)", offset: .45 }, { transform: "rotate(560deg) scale(.95)", offset: .85 }, { transform: "rotate(700deg) scale(1.6)" }], 1800, { e: "cubic-bezier(.45,.05,.75,.45)" });
    A(star, [{ opacity: 1 }, { opacity: 1, offset: .82 }, { opacity: 0 }], 1800, { e: "linear" });
    A(light, [{ transform: "scale(.012)" }, { transform: "scale(1)" }], 1850, { e: "cubic-bezier(.95,.02,.82,.08)" });
    A(txt, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none", offset: .2 }, { opacity: 1, offset: .7 }, { opacity: 0 }], 1700);
    const whiteIn = A(white, [{ opacity: 0 }, { opacity: 1 }], 380, { d: 1520, e: "cubic-bezier(.7,0,1,1)" });
    let shown = false;
    const reveal = () => {
      if (shown) return; shown = true;
      live = false; cancelAnimationFrame(raf);
      const op = whiteIn ? Math.max(.85, Number(getComputedStyle(white).opacity) || 0) : 1;
      if (whiteIn) whiteIn.cancel();
      white.style.opacity = op; [bg, light, star, txt, lines].forEach((e) => e.remove());
      p.classList.add("done"); // 이제 눌러도 아래 화면이 눌린다
      resolve(); // 하얀 화면 뒤에서 홈을 그린다
      clk.at(60, () => {
        A(white, [{ opacity: op }, { opacity: 0 }], 600, { e: "cubic-bezier(.2,.7,.3,1)" });
        const main = document.querySelector("#app > main");
        A(main, [{ transform: "scale(1.06)" }, { transform: "scale(.985)", offset: .6 }, { transform: "none" }], 700, { e: "cubic-bezier(.2,.9,.3,1)", fill: "none" });
        // 카드가 아래에서 통통 올라온다 (보이는 것만)
        [...document.querySelectorAll("#app .gcard")].filter((c) => c.getBoundingClientRect().top < innerHeight).slice(0, 12)
          .forEach((c, i) => A(c, [{ transform: "translateY(28px) scale(.9,1.08)", opacity: 0 }, { transform: "translateY(-6px) scale(1.04,.96)", opacity: 1, offset: .65 }, { transform: "none", opacity: 1 }], 620, { d: 60 + i * 55, fill: "backwards" }));
      });
      clk.at(410, () => { burst(.15, .24); SFX.cue("fireworks"); });
      clk.at(610, () => burst(.86, .2, 70, ["#ffd54a", "#ffffff", "#ff9bc0", "#b39bff", "#7fd8ff"]));
      clk.at(2200, () => { clk.stop(); p.remove(); });
    };
    p.addEventListener("click", reveal);
    clk.at(1900, reveal);
  });
}

/* ================= 2. 게임 열기 =================
   카드를 누르면 납작 → 아이콘이 옆으로 돌아 사라졌다가 정면으로 돌아오며 가운데로 날아와 커짐 → '딸깍' 기울며 반짝 → 화면 속으로 들어감.
   - 연출 중 다시 눌러도 무시 / 카드가 화면 밖이면 가운데에서 시작 / 오류가 나도 반드시 다음 화면으로 넘어간다 */
let opening = false;
export function openGameFx(src, from, go) {
  let went = false;
  const next = () => { if (went) return; went = true; window.__noVT = true; try { go(); } catch (e) {} };
  if (reduced() || !src) { go(); return; }
  if (opening) return; // 연출 중 두 번 누름은 무시
  opening = true;
  const clk = clock(), touched = [];
  let ov = null;
  const end = () => { clk.stop(); touched.forEach((a) => a && a.cancel()); if (ov) ov.remove(); opening = false; };
  try {
    const vw = innerWidth, vh = innerHeight;
    let r = from && from.getBoundingClientRect ? from.getBoundingClientRect() : null;
    if (!r || r.width < 8 || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) r = { left: vw / 2 - 30, top: vh / 2 - 30, width: 60, height: 60 };
    const size = Math.round(Math.min(vh * .5, vw * .62)), cx = vw / 2 - size / 2, cy = vh / 2 - size / 2 - vh * .02;
    const x0 = r.left + (r.width - size) / 2, y0 = r.top + (r.height - size) / 2, s0 = Math.max(.08, r.width / size);
    ov = mk("cine cine-open"); ov.setAttribute("aria-hidden", "true"); ov.style.setProperty("--sz", size + "px");
    ov.innerHTML = `<div class="go-vig"></div><div class="go-hl"></div><div class="go-sh"></div>
      <div class="go-ic"><div class="go-turn"><div class="go-face"><img src="${src}" alt=""><i class="cn-gloss"></i></div></div></div>
      <div class="cn-star4">${STAR4("#fff6c8")}</div><div class="go-flash"></div>`;
    document.body.appendChild(ov);
    const q = (s) => ov.querySelector(s), vig = q(".go-vig"), hl = q(".go-hl"), sh = q(".go-sh"), ic = q(".go-ic"), turn = q(".go-turn"), gloss = q(".cn-gloss"), star = q(".cn-star4"), flash = q(".go-flash");
    sh.style.left = vw / 2 - size * .45 + "px"; sh.style.top = cy + size * 1.04 + "px";
    star.style.left = cx + size * .82 + "px"; star.style.top = cy - size * .1 + "px";
    SFX.play("open");
    // 1) 누른 카드가 납작해졌다가, 카드 속 아이콘이 옆으로 돌아 사라진다 (0° → 90°)
    const card = from && from.closest ? from.closest(".gcard, a") : null;
    touched.push(A(card, [{ transform: "none" }, { transform: "scale(1.04,.92)", offset: .4 }, { transform: "scale(.98,1.02)", offset: .75 }, { transform: "none" }], 260, { fill: "none" }));
    touched.push(A(from, [{ transform: "perspective(600px) rotateY(0)" }, { transform: "perspective(600px) rotateY(-90deg)" }], 140, { e: "cubic-bezier(.5,0,1,1)", fill: "forwards" }));
    // 2) 주변이 어두워지며 좁아진다
    A(vig, [{ opacity: 0, transform: "scale(2.6)" }, { opacity: 1, transform: "scale(1.1)" }], 640, { d: 60, e: "cubic-bezier(.3,.7,.2,1)" });
    // 3) 옆면(270°)에서 정면(360°)으로 돌아오며 가운데로 날아와 커진다. 도착하면 살짝 늘었다가 납작
    A(ic, [
      { transform: `translate(${x0}px,${y0}px) scale(${s0})` },
      { transform: `translate(${(x0 + cx) / 2}px,${Math.min(y0, cy) - vh * .08}px) scale(${(s0 + 1) / 2},${(s0 + 1) / 2 * 1.08})`, offset: .55 },
      { transform: `translate(${cx}px,${cy}px) scale(1.06,.93)`, offset: .82 },
      { transform: `translate(${cx}px,${cy}px) scale(1)` }], 660, { d: 140, e: "cubic-bezier(.3,.6,.25,1)" });
    A(turn, [{ transform: "rotateY(270deg)" }, { transform: "rotateY(330deg)", offset: .55 }, { transform: "rotateY(360deg)" }], 560, { d: 140, e: "cubic-bezier(.35,.4,.25,1)" });
    A(sh, [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "scale(1)" }], 500, { d: 380 });
    // 4) 딸깍: 왼쪽으로 살짝 기울며 반짝, 가운데가 밝아지고 어둠이 조금 걷힌다
    clk.at(820, () => {
      A(turn, [{ transform: "rotateZ(0) scale(1)" }, { transform: "rotateZ(-10deg) scale(1.07,.93)", offset: .35 }, { transform: "rotateZ(-5deg) scale(.98,1.02)", offset: .7 }, { transform: "rotateZ(-6deg) scale(1)" }], 380, { e: "cubic-bezier(.2,.9,.3,1)", fill: "forwards" });
      A(gloss, [{ transform: "translateX(-160%) rotate(12deg)" }, { transform: "translateX(260%) rotate(12deg)" }], 520, { e: "cubic-bezier(.4,0,.2,1)" });
      A(star, [{ opacity: 0, transform: "scale(0) rotate(-40deg)" }, { opacity: 1, transform: "scale(1.25) rotate(10deg)", offset: .4 }, { opacity: 0, transform: "scale(.6) rotate(40deg)" }], 520);
      A(hl, [{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "scale(1)", offset: .35 }, { opacity: .55, transform: "scale(1.15)" }], 600);
      A(vig, [{ opacity: 1, transform: "scale(1.1)" }, { opacity: .78, transform: "scale(1.35)" }], 500, { e: "cubic-bezier(.2,.8,.3,1)" });
    });
    // 5) 화면 속으로 들어간다. 아이콘이 다가오는 순간 뒤에서 다음 화면으로 바꾸고, 하얀 빛이 걷히며 보인다
    clk.at(1280, () => {
      A(ic, [{ transform: `translate(${cx}px,${cy}px) scale(1)`, opacity: 1 }, { transform: `translate(${cx}px,${cy}px) scale(5)`, opacity: 0 }], 460, { e: "cubic-bezier(.6,0,.9,.4)" });
      A(flash, [{ opacity: 0 }, { opacity: .9, offset: .55 }, { opacity: 0 }], 600, { e: "linear" });
      A(sh, [{ opacity: 1 }, { opacity: 0 }], 200);
      A(hl, [{ opacity: .55 }, { opacity: 0 }], 300);
    });
    clk.at(1300, next);
    clk.at(1480, () => A(vig, [{ opacity: .78 }, { opacity: 0 }], 400));
    clk.at(1940, end);
    setTimeout(() => { if (opening && ov && ov.isConnected) { next(); end(); } }, 4000); // 혹시 시계가 멈춰도 3초 뒤엔 반드시 정리
  } catch (e) { next(); end(); }
}

/* ================= 3. 새 랭커 등장 (전광판) =================
   0~1.65초: 어두워짐 · '새로운랭커가등장했습니다' 글자가 모였다 벌어짐 · 아이콘이 아래에서 올라옴 · 두구두구(심장 박동 북)
   1.65초: 쾅! 등수별 모션 (1등: 위에서 빛이 열림, 2등: 카메라 플래시와 두 바퀴, 3등: 통통 + 자글자글 후광)
   그다음 등수 색 빛이 화면을 덮고 → 아이콘은 왼쪽, 오른쪽에 정보가 열리듯 나타남
   d = { icon, title, rank, nick, score, seat }, sound = 전광판 소리 켬 여부. 돌려주는 함수를 부르면 바로 멈춘다 */
const RANKHUE = { 1: "#ffd54a", 2: "#dfe7f5", 3: "#ff9b4a" };
export const RANK_LEN = { 1: 7000, 2: 7000, 3: 6000 };
export function rankerCut(host, d, sound) {
  const n = Math.min(3, Math.max(1, d.rank | 0)), hue = RANKHUE[n], clk = clock();
  const cue = (name, at, vol) => { if (sound) SFX.cue(name, at || 0, true, vol); };
  const fx = mk("cine cine-rank"); fx.setAttribute("aria-hidden", "true"); fx.style.setProperty("--hue", hue);
  host.appendChild(fx);
  const el = (cls, html) => mk(cls, html, fx);
  const behind = (node) => { const ref = fx.querySelector(".c-ic"); if (ref) fx.insertBefore(node, ref); return node; };
  const dim = el("c-dim"), vig = el("c-vig"), tint = el("c-tint"), glow = el("c-glow");
  tint.style.background = `radial-gradient(circle at 50% 56%, color-mix(in srgb, ${hue} 55%, transparent), transparent 70%)`;
  const head = el("c-head", [..."새로운랭커가등장했습니다"].map((c) => `<span>${c}</span>`).join(""));
  const sh = el("c-sh"), ring = el("c-ring");
  const icw = el("c-ic", `<div class="c-tilt"><div class="c-sq"><div class="c-face"><img src="${d.icon}" alt=""><i class="cn-gloss"></i></div></div></div>`);
  const tilt = icw.querySelector(".c-tilt"), sq = icw.querySelector(".c-sq"), gloss = icw.querySelector(".cn-gloss");
  const flood = el("c-flood"); flood.style.background = `radial-gradient(circle, #fff 0 18%, ${hue} 42%, color-mix(in srgb, ${hue} 60%, transparent) 62%, transparent 72%)`;
  const now = new Date(), when = `${now.getMonth() + 1}월 ${now.getDate()}일 ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const newb = el("c-newb", "NEW!");
  const info = el("c-info", `<span class="ip-rank"><em>${d.rank}등</em> 갱신</span><i class="ip-line"></i>
    <div class="ip-row big"><b>닉네임</b><span>${d.nick}</span></div><div class="ip-row"><b>게임</b><span>${d.title}</span></div><div class="ip-row"><b>기록</b><span>${d.score}</span></div>
    ${d.seat ? `<div class="ip-row"><b>자리</b><span>${d.seat}번 자리</span></div>` : `<div class="ip-row"><b>일시</b><span>${when}</span></div>`}<i class="ip-line"></i>`);

  /* 0~1.65초 */
  cue("build");
  A(dim, [{ opacity: 0 }, { opacity: 1 }], 500, { e: "ease-out" });
  A(vig, [{ opacity: 0, transform: "scale(2.2)" }, { opacity: 1, transform: "scale(1.05)" }], 900, { e: "cubic-bezier(.3,.7,.2,1)" });
  const spans = [...head.children], mid = (spans.length - 1) / 2;
  spans.forEach((s, i) => {
    const off = (mid - i) * 3.2;
    A(s, [{ opacity: 0, transform: `translateX(${off}cqw) scale(.6)` }, { opacity: 1, transform: `translateX(${off * .92}cqw) scale(.9)`, offset: .45 },
      { opacity: 1, transform: `translateX(${-(mid - i) * .55}cqw) scale(1.12,.9)`, offset: .78 }, { opacity: 1, transform: "translateX(0) scale(1)" }], 900, { d: 120, e: "cubic-bezier(.2,.8,.25,1)" });
  });
  A(icw, [{ transform: "translateY(48cqw) scale(.9)" }, { transform: "translateY(-3cqw) scale(.94,1.12)", offset: .62 }, { transform: "translateY(1cqw) scale(1.1,.88)", offset: .82 }, { transform: "translateY(0) scale(1)" }], 820, { d: 520, e: "cubic-bezier(.25,.8,.3,1)" });
  A(sh, [{ opacity: 0, transform: "scale(.3)" }, { opacity: .9, transform: "scale(1)" }], 500, { d: 900 });
  A(sq, [{ transform: "translateX(0)" }, { transform: "translateX(-.25cqw)" }, { transform: "translateX(.25cqw)" }, { transform: "translateX(0)" }], 80, { d: 1350, it: 3, e: "linear", fill: "none" });

  /* 1.65초: 쾅! */
  const HIT = 1650;
  clk.at(HIT, () => {
    if (sound) SFX.hush(.05); // 두구두구를 딱 끊어 한 박 정적
    cue("hit" + n); cue("bgm" + n, .05, .85);
    head.classList.add("lit");
    A(dim, [{ opacity: 1 }, { opacity: n === 1 ? .9 : .62 }], 400);
    A(vig, [{ opacity: 1, transform: "scale(1.05)" }, { opacity: .7, transform: "scale(1.5)" }], 600);
    A(tint, [{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: .55 }], 900, { fill: "forwards" });
    A(glow, [{ opacity: 0, transform: "scale(.4)" }, { opacity: 1, transform: "scale(1.1)", offset: .3 }, { opacity: .7, transform: "scale(1)" }], 900, { fill: "forwards" });
    A(head, [{ transform: "scale(1)" }, { transform: "scale(1.08)", offset: .3 }, { transform: "scale(1)" }], 420);
    if (n === 1) A(icw, [{ transform: "translateY(0)" }, { transform: "translateY(-2.4cqw)", offset: .38 }, { transform: "translateY(.5cqw)", offset: .72 }, { transform: "translateY(0)" }], 560, { e: "ease-in-out", fill: "none" });
  });
  const M = { fx, el, behind, clk, cue, tilt, sq, gloss, icw };
  if (n === 1) rank1(HIT, M); else if (n === 2) rank2(HIT, M); else rank3(HIT, M);

  /* 등수 색 빛이 덮고 → 정보 */
  const FL = n === 3 ? 3350 : 3550;
  clk.at(FL - 120, () => cue("flood"));
  A(flood, [{ opacity: 0, transform: "scale(.2)" }, { opacity: 1, transform: "scale(3)", offset: .55 }, { opacity: 1, transform: "scale(6)" }], 420, { d: FL, e: "cubic-bezier(.6,0,.4,1)" });
  clk.at(FL + 420, () => {
    fx.querySelectorAll(".lightc,.c-halo,.c-zap,.c-flash,.c-pt").forEach((e) => e.remove());
    head.remove();
    [tilt, sq, icw, sh, glow].forEach((e) => e.getAnimations().forEach((a) => a.cancel()));
    icw.style.transform = "translateX(-23cqw) translateY(-2cqw) scale(.82)";
    sh.style.opacity = .8; sh.style.transform = "translateX(-23cqw) translateY(-2cqw) scale(.75)";
    glow.style.opacity = .7; glow.style.transform = "translateX(-23cqw) scale(.7)"; ring.style.transform = "translateX(-23cqw)";
    A(flood, [{ opacity: 1, transform: "scale(6)" }, { opacity: 0, transform: "scale(6.5)" }], 520, { e: "ease-out" });
    A(dim, [{ opacity: n === 1 ? .9 : .62 }, { opacity: 1 }], 500); A(vig, [{ opacity: .7 }, { opacity: 1 }], 500);
    A(ring, [{ opacity: 0 }, { opacity: .9 }, { opacity: .55 }], 2200, { it: Infinity, dir: "alternate", e: "ease-in-out", fill: "none" });
    A(sq, [{ transform: "translateY(0)" }, { transform: "translateY(-1.2cqw)" }], 1100, { it: Infinity, dir: "alternate", e: "ease-in-out", fill: "none" });
    A(gloss, [{ transform: "translateX(-160%) rotate(12deg)" }, { transform: "translateX(260%) rotate(12deg)" }], 900, { d: 300 });
    A(newb, [{ opacity: 0, transform: "rotate(-14deg) scale(1.6)" }, { opacity: 1, transform: "rotate(-14deg) scale(.92)", offset: .6 }, { opacity: 1, transform: "rotate(-14deg) scale(1)" }], 420, { d: 380 });
    A(info, [{ clipPath: "inset(0 50% 0 50%)" }, { clipPath: "inset(0 0 0 0)" }], 620, { d: 200, e: "cubic-bezier(.2,.8,.2,1)" });
    info.querySelectorAll(".ip-line").forEach((l) => A(l, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], 700, { d: 200, e: "cubic-bezier(.2,.8,.2,1)" }));
    info.querySelectorAll(".ip-row").forEach((r, k) => A(r, [{ opacity: 0, transform: "translateY(1cqw)" }, { opacity: 1, transform: "none" }], 380, { d: 420 + k * 90 }));
    cue("open", .15, .7);
  });
  /* 배경음의 마지막 '쾅'(버튼 엔딩)에 맞춰 아이콘이 한 번 통 튀고 빛이 번짐 */
  const BTN = HIT + 50 + Math.round(32 * 60 / [0, 128, 124, 140][n] / 4 * 1000);
  clk.at(BTN, () => {
    A(sq, [{ transform: "scale(1)" }, { transform: "scale(1.1,.9)", offset: .25 }, { transform: "scale(.96,1.05)", offset: .6 }, { transform: "scale(1)" }], 420, { fill: "none", e: "cubic-bezier(.2,.8,.3,1)" });
    A(glow, [{ opacity: .7 }, { opacity: 1, offset: .2 }, { opacity: .7 }], 900, { fill: "none" });
  });
  const len = RANK_LEN[n];
  clk.at(len - 450, () => A(fx, [{ opacity: 1 }, { opacity: 0 }], 430, { e: "ease-in" })); // 소리는 자르지 않고 꼬리까지
  clk.at(len - 30, () => { clk.stop(); fx.remove(); }); // 전광판이 장면을 닫기 직전에 스스로 정리 → 그때는 소리 꼬리를 자르지 않는다
  /* 중간에 끊기(다음 축하가 밀려 있을 때·화면을 떠날 때): 소리를 짧게 줄이고 바로 정리 */
  return () => { if (clk.dead && !fx.isConnected) return; clk.stop(); if (sound) SFX.hush(.25); fx.getAnimations({ subtree: true }).forEach((a) => a.cancel()); fx.remove(); };
}
// 1등: 신성한 느낌. 3D로 기울여 한 바퀴, 금속 광택, 위에서 빛이 '열리듯' 비추고, 빛 속에 먼지가 반짝
function rank1(H, M) {
  const { el, clk, tilt, sq, gloss, fx } = M;
  clk.at(H, () => {
    A(tilt, [{ transform: "rotateX(0) rotateY(0)" }, { transform: "rotateX(24deg) rotateY(-30deg)", offset: .18 }, { transform: "rotateX(24deg) rotateY(330deg)", offset: .82 }, { transform: "rotateX(0) rotateY(360deg)" }], 1700, { e: "cubic-bezier(.45,.05,.3,1)" });
    A(sq, [{ transform: "scale(1)" }, { transform: "scale(.9,1.1)", offset: .12 }, { transform: "scale(1.06,.95)", offset: .3 }, { transform: "scale(1)", offset: .5 }, { transform: "translateY(-1.4cqw)", offset: .75 }, { transform: "translateY(0)" }], 1900, { e: "ease-in-out" });
    [0, 750].forEach((d) => A(gloss, [{ transform: "translateX(-160%) rotate(12deg)" }, { transform: "translateX(260%) rotate(12deg)" }], 700, { d: 200 + d, e: "cubic-bezier(.4,0,.2,1)", fill: "none" }));
    lightCone(M);
    clk.at(250, () => { const f = fx.querySelector(".c-face"); if (f) f.classList.add("rim"); });
    for (let i = 0; i < 18; i++) {
      const p = el("c-pt", SPRK(["#fff6c8", "#ffe7a6", "#ffffff", "#ffd88a"][i % 4])), a = (i / 18) * 6.283 + Math.random() * .3, d = 18 + Math.random() * 30, z = 1.1 + Math.random() * 1.4;
      A(p, [{ opacity: 0, transform: "translate(0,0) scale(.2) rotate(0)" }, { opacity: 1, transform: `translate(${Math.cos(a) * d * .3}cqw,${Math.sin(a) * d * .3 - 2}cqw) scale(.6) rotate(90deg)`, offset: .2 }, { opacity: 0, transform: `translate(${Math.cos(a) * d}cqw,${Math.sin(a) * d * .7 - 6}cqw) scale(${z}) rotate(260deg)` }], 1200 + Math.random() * 600, { d: 200 + Math.random() * 400, e: "cubic-bezier(.2,.7,.3,1)" });
    }
  });
}
/* 빛의 삼각형: 화면 위 바깥의 한 점에서 나온 빛이 가는 선 → 넓은 삼각형으로 '열린다'.
   가운데는 따뜻한 흰색, 바깥은 금색, 가장자리 한쪽은 옅은 하늘·라벤더, 반대쪽은 옅은 복숭아색. 멀수록 주황빛, 양 끝은 보이지 않게.
   빛 속에서만 보이는 먼지가 천천히 떠다닌다 */
function lightCone(M) {
  const { fx, behind, clk } = M;
  const c = document.createElement("canvas"); c.className = "lightc"; behind(c);
  const r = fx.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = r.width, Hh = r.height;
  c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(Hh * dpr));
  const x = c.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const off = document.createElement("canvas"); off.width = c.width; off.height = c.height;
  const o = off.getContext("2d"); o.setTransform(dpr, 0, 0, dpr, 0, 0);
  const icx = W * .5, icy = Hh * .56, ax = W * .32, ay = -Hh * .55;
  const D = Math.hypot(icx - ax, icy - ay), L = D * 1.75, base = Math.atan2(icy - ay, icx - ax), u = W / 900;
  const cones = [[0, .26, 0, .4], [0, .12, .05, 1.6], [-.15, .035, .2, 1], [.16, .045, .28, 1.1], [-.27, .022, .42, .8], [.29, .025, .5, .8]];
  const motes = Array.from({ length: 80 }, () => ({ q: .55 + Math.random() * .75, v: Math.random() * 2 - 1, z: .5 + Math.random() * 1.5, ph: Math.random() * 6.28, sp: .015 + Math.random() * .04 }));
  const ease = (p) => p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.pow(1 - p, 3);
  const stops = (g, k) => {
    g.addColorStop(0, "rgba(176,206,255,0)");
    g.addColorStop(.14, `rgba(176,206,255,${.07 * k})`);
    g.addColorStop(.3, `rgba(255,214,150,${.24 * k})`);
    g.addColorStop(.44, `rgba(255,243,218,${.55 * k})`);
    g.addColorStop(.5, `rgba(255,252,242,${.78 * k})`);
    g.addColorStop(.56, `rgba(255,243,218,${.55 * k})`);
    g.addColorStop(.7, `rgba(255,206,140,${.24 * k})`);
    g.addColorStop(.86, `rgba(255,170,132,${.08 * k})`);
    g.addColorStop(1, "rgba(255,170,132,0)");
  };
  const t0 = performance.now(); let raf = 0, live = true;
  const draw = (now) => {
    if (!live || !c.isConnected) return;
    const t = Math.max(0, (now - t0) / 1000);
    o.setTransform(dpr, 0, 0, dpr, 0, 0); o.globalCompositeOperation = "source-over"; o.clearRect(0, 0, W, Hh);
    o.globalCompositeOperation = "lighter";
    let mainHalf = .002, mainDir = base;
    cones.forEach(([dd, h, delay, I], i) => {
      const e = ease((t - delay) / 1.4); if (e <= 0) return;
      const half = .0025 + (h - .0025) * e;
      const dir = base + dd + .012 * Math.sin(t * .6 + i * 1.7);
      const k = I * (1.3 - .35 * e) * (1 + .05 * Math.sin(t * 2.3 + i)) * Math.min(1, e * 4);
      if (i === 1) { mainHalf = half; mainDir = dir; }
      const a0 = dir - half * 1.45, a1 = dir + half * 1.45;
      let g;
      if (o.createConicGradient) { g = o.createConicGradient(a0, ax, ay); const span = (a1 - a0) / (Math.PI * 2), tmp = []; stops({ addColorStop: (f, col) => tmp.push([f * span, col]) }, k); tmp.forEach(([f, col]) => g.addColorStop(Math.min(1, f), col)); }
      else { const px = Math.cos(dir + Math.PI / 2) * D * Math.sin(half * 1.45), py = Math.sin(dir + Math.PI / 2) * D * Math.sin(half * 1.45), mx = ax + Math.cos(dir) * D, my = ay + Math.sin(dir) * D; g = o.createLinearGradient(mx - px, my - py, mx + px, my + py); stops(g, k); }
      o.fillStyle = g; o.beginPath(); o.moveTo(ax, ay);
      o.lineTo(ax + Math.cos(a0) * L, ay + Math.sin(a0) * L); o.lineTo(ax + Math.cos(a1) * L, ay + Math.sin(a1) * L); o.closePath(); o.fill();
    });
    o.globalCompositeOperation = "source-atop";
    const tint = o.createRadialGradient(ax, ay, D * .6, ax, ay, L); tint.addColorStop(0, "rgba(255,190,110,0)"); tint.addColorStop(1, "rgba(255,170,90,.3)");
    o.fillStyle = tint; o.fillRect(0, 0, W, Hh);
    o.globalCompositeOperation = "destination-in";
    const m = o.createRadialGradient(ax, ay, 0, ax, ay, L);
    [[0, 0], [.45 / 1.75, 0], [.85 / 1.75, 1], [1.12 / 1.75, 1], [1.45 / 1.75, 0], [1, 0]].forEach(([f, al]) => m.addColorStop(f, `rgba(0,0,0,${al})`));
    o.fillStyle = m; o.fillRect(0, 0, W, Hh);
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.drawImage(off, 0, 0);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.globalCompositeOperation = "lighter";
    const reveal = ease((t - .25) / 1.6);
    for (const p of motes) {
      p.q += p.sp * .02; if (p.q > 1.3) p.q = .55; p.ph += .02;
      const vv = p.v + .25 * Math.sin(p.ph);
      const ang = mainDir + vv * mainHalf * 1.1, dist = D * p.q;
      const px = ax + Math.cos(ang) * dist, py = ay + Math.sin(ang) * dist;
      const inBeam = Math.max(0, 1 - Math.abs(vv) * .9), lenFade = Math.min(1, (p.q - .55) / .2) * Math.min(1, (1.3 - p.q) / .2);
      const al = reveal * inBeam * lenFade * (.45 + .55 * Math.abs(Math.sin(p.ph * 2.3)));
      if (al < .02) continue;
      x.fillStyle = `rgba(255,236,190,${al * .18})`; x.beginPath(); x.arc(px, py, p.z * 2.6 * u, 0, 7); x.fill();
      x.fillStyle = `rgba(255,252,240,${al * .9})`; x.beginPath(); x.arc(px, py, p.z * .8 * u, 0, 7); x.fill();
    }
    x.globalCompositeOperation = "source-over";
    raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
  clk.loop(() => { live = false; cancelAnimationFrame(raf); });
}
// 2등: 패션쇼 느낌. 카메라 플래시가 여기저기 터지고, 팽그르르 두 바퀴 돌다 '탁' 선다. 은빛
function rank2(H, M) {
  const { el, clk, cue, tilt, sq, gloss } = M;
  const spots = [[22, 30], [78, 26], [30, 78], [72, 80], [12, 58], [88, 55], [50, 20]];
  clk.at(H, () => {
    const blink = el("c-blink");
    A(tilt, [{ transform: "rotateZ(0) translateY(0)" }, { transform: "rotateZ(380deg) translateY(-2cqw)", offset: .45 }, { transform: "rotateZ(705deg) translateY(-1cqw)", offset: .85 }, { transform: "rotateZ(720deg) translateY(0)" }], 1350, { e: "cubic-bezier(.25,.55,.25,1)" });
    A(sq, [{ transform: "scale(1)" }, { transform: "scale(1)", offset: .66 }, { transform: "translateY(1.2cqw) scale(1.16,.82)", offset: .74 }, { transform: "translateY(-.6cqw) scale(.95,1.06)", offset: .86 }, { transform: "none" }], 1700, { e: "ease-out" });
    [0, 900].forEach((d) => A(gloss, [{ transform: "translateX(-160%) rotate(12deg)" }, { transform: "translateX(260%) rotate(12deg)" }], 600, { d: 300 + d, fill: "none" }));
    spots.forEach(([x, y], i) => {
      const f = el("c-flash", STAR4("#fff")); f.style.left = x + "%"; f.style.top = y + "%";
      const d = 80 + i * 230 + (i % 2) * 60;
      A(f, [{ opacity: 0, transform: "scale(.4) rotate(0)" }, { opacity: 1, transform: "scale(1) rotate(20deg)", offset: .12 }, { opacity: 0, transform: "scale(1.3) rotate(45deg)" }], 480, { d, e: "cubic-bezier(.1,.8,.3,1)" });
      A(blink, [{ opacity: 0 }, { opacity: .28, offset: .1 }, { opacity: 0 }], 260, { d, e: "linear", fill: "none" });
      clk.at(d, () => cue("shutterOnly"));
    });
  });
}
// 3등: 장난스러운 느낌. 통통 튀며 작아졌다 커지고, 자글자글한 후광, 주황 빛
function rank3(H, M) {
  const { el, behind, clk, cue, tilt, sq, icw } = M;
  const halo = behind(el("c-halo", `<svg viewBox="0 0 100 100"><path d="${zig()}" fill="#ffc35a" opacity=".85"/><path d="${zig(.78)}" fill="#fff3c4" opacity=".7"/></svg>`));
  const zaps = Array.from({ length: 10 }, (_, i) => { const z = behind(el("c-zap")); z._a = i * 36; return z; });
  clk.at(H, () => {
    A(icw, [{ transform: "translateY(0)" }, { transform: "translateY(-9cqw)", offset: .18 }, { transform: "translateY(0)", offset: .36 }, { transform: "translateY(-6cqw)", offset: .52 }, { transform: "translateY(0)", offset: .68 }, { transform: "translateY(-3cqw)", offset: .8 }, { transform: "translateY(0)", offset: .9 }, { transform: "translateY(0)" }], 1500, { e: "ease-in-out" });
    A(sq, [{ transform: "scale(1.15,.84)" }, { transform: "scale(.86,1.16)", offset: .09 }, { transform: "scale(1)", offset: .18 }, { transform: "scale(1.2,.8)", offset: .36 }, { transform: "scale(.88,1.12)", offset: .44 }, { transform: "scale(1)", offset: .52 }, { transform: "scale(1.14,.86)", offset: .68 }, { transform: "scale(.94,1.06)", offset: .74 }, { transform: "scale(1.08,.92)", offset: .9 }, { transform: "scale(1)" }], 1500, { e: "ease-in-out" });
    A(tilt, [{ transform: "rotate(0)" }, { transform: "rotate(-8deg)", offset: .18 }, { transform: "rotate(6deg)", offset: .52 }, { transform: "rotate(-3deg)", offset: .8 }, { transform: "rotate(0)" }], 1500);
    A(halo, [{ opacity: 0, transform: "scale(.3) rotate(0)" }, { opacity: 1, transform: "scale(1.05) rotate(20deg)", offset: .25 }, { opacity: .9, transform: "scale(.95) rotate(60deg)", offset: .6 }, { opacity: 1, transform: "scale(1.05) rotate(100deg)" }], 1800, { e: "ease-in-out", fill: "forwards" });
    zaps.forEach((z, i) => A(z, [{ opacity: 0, transform: `rotate(${z._a}deg) translateY(-15cqw) scaleY(.3)` }, { opacity: 1, transform: `rotate(${z._a}deg) translateY(-19cqw) scaleY(1)`, offset: .4 }, { opacity: 0, transform: `rotate(${z._a}deg) translateY(-23cqw) scaleY(.4)` }], 520, { d: (i % 2) * 180 + Math.floor(i / 2) * 60, it: 3 }));
    [0, 520, 1020].forEach((d) => clk.at(d, () => cue("boingOnly")));
  });
}
