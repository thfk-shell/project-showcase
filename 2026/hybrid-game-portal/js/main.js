/* 게임 포털 본체: 시작 · 길 안내(해시 주소) · 입장 · 홈 · 게임 설명 · 플레이 · 별점 */
import {
  $, $$, esc, safeImg, icon, LOGO_MARK, CATS, CAT, AD_SECONDS, IDLE_MS, LIMITS, DEFAULT_RULES, MENU_URL,
  avg, nf, scoreText, shuffle, reduced, coarse, toast, openDialog, confirmBox, busy,
  initFirebase, api, auth, mountGame, when
} from "./lib.js";

const S = {
  cfg: undefined, user: null, role: { kind: "visitor" }, authReady: false,
  catalog: {}, order: [], stats: {}, ads: [], loaded: false, loadErr: "",
  filter: "all", q: "", play: null, last: null, detail: null, board: null, idle: null
};
window.__portal = S; // 점검용 (화면 상태 확인)
const app = $("#app");
const entered = () => !!(S.user && S.user.isAnonymous && sessionStorage.getItem("ks-entered") === S.user.uid);
const browseOnly = () => sessionStorage.getItem("ks-browse") === "1";
const isAdmin = () => S.role.kind === "admin";
const isDev = () => S.role.kind === "dev";
const mode = () => (S.cfg && S.cfg.playMode) || "dev";
const games = () => S.order.map((id) => ({ id, ...S.catalog[id] })).filter((g) => g.title);

/* ---------- 시작 ---------- */
try { initFirebase(); }
catch (e) { app.innerHTML = gateShell(`<div class="maint-art">${icon("alert")}</div><h1>인터넷 연결을 확인해 주세요</h1><p>포털을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.</p>`); throw e; }

auth.onAuthStateChanged(async (u) => {
  const skip = S.entering; // 입장 처리 중(익명 로그인·실패 시 로그아웃)에는 화면을 다시 그리지 않는다
  S.user = u; S.role = await api.role(u); S.authReady = true;
  if (skip || S.entering) return;
  if (u && !u.isAnonymous) sessionStorage.removeItem("ks-entered");
  if (S.cfg && (S.cfg.siteOpen || isAdmin()) && !S.loaded) await loadPublic();
  if (!S.play) { lastRoute = ""; route(); }
});
api.watchConfig(async (cfg) => {
  const first = S.cfg === undefined;
  S.cfg = cfg;
  if (cfg && (cfg.siteOpen || isAdmin()) && !S.loaded && S.authReady) await loadPublic();
  const inConsole = ["studio", "admin"].includes(parse().a);
  if (first) route();
  else if (inConsole) { if (S.onCfg) S.onCfg(cfg); }
  else if (!S.play && !S.detail && parse().a !== "after") { lastRoute = ""; route(); }
}, (err) => { S.cfg = null; S.cfgErr = (err && err.code) || "error"; route(); });
window.addEventListener("hashchange", () => route(true));
window.addEventListener("scroll", () => { const t = $(".top"); if (t) t.classList.toggle("scrolled", scrollY > 8); }, { passive: true });

async function loadPublic(force) {
  if (S.loaded && !force) return;
  try {
    const [cat, st, ads] = await Promise.all([api.catalog(), api.stats(), api.ads()]);
    S.catalog = cat; S.stats = st; S.ads = ads;
    const ids = Object.keys(cat).filter((id) => cat[id] && cat[id].title);
    if (!S.order.length || force) S.order = shuffle(ids); else S.order = S.order.filter((id) => ids.includes(id)).concat(ids.filter((id) => !S.order.includes(id)));
    S.loaded = true; S.loadErr = "";
  } catch (e) { S.loadErr = e && e.code === "permission-denied" ? "denied" : "network"; }
}

/* ---------- 길 안내 ---------- */
let lastRoute = "";
function parse() {
  const h = location.hash.replace(/^#\/?/, "");
  const [a, b, c] = h.split("/");
  return { a: a || "", b: b || "", c: c || "" };
}
async function route(fromHash) {
  const r = parse();
  if (S.cfg === undefined || !S.authReady) { app.innerHTML = `<div class="gate" aria-busy="true"><div class="gate-card card"><div class="logo">${LOGO_MARK}<span>하이브리드 게임 포털</span></div><p>불러오는 중…</p></div></div>`; return; }
  // 플레이 중에 주소가 바뀌면(뒤로 가기 등) 그 판을 끝낸다
  if (S.play && r.a !== "play") { finishPlay(true); return; }
  if (r.a === "studio") return mod("studio", r);
  if (r.a === "admin") return mod("admin", r);
  if (S.cfg === null) return showPrep();
  if (!S.cfg.siteOpen && !isAdmin()) return showMaint();
  if (!S.loaded) await loadPublic();
  if (r.a === "play") return startPlayView(r.b);
  if (r.a === "after") return afterView(r.b);
  // 홈 (+ 게임 설명 창)
  if (mode() === "lab" && !entered() && !browseOnly() && !isAdmin() && !isDev()) return gateView();
  const key = "home";
  if (lastRoute !== key || !$(".hero")) { homeView(); lastRoute = key; }
  syncNav();
  if (r.a === "g" && r.b) { if (!S.detail || S.detail.gid !== r.b) openDetail(r.b, fromHash); }
  else if (S.detail) { S.detail.d.close("route"); S.detail = null; }
  armIdle();
}
async function mod(name, r) {
  stopBoard(); disarmIdle(); lastRoute = name;
  if (S.detail) { S.detail.d.close("route"); S.detail = null; }
  const m = await import(name === "studio" ? "./studio.js" : "./admin.js");
  m.render(app, { S, r, header, footer, route, reload: () => loadPublic(true) });
  syncNav();
}

/* ---------- 머리·바닥 ---------- */
function header() {
  const g = S.user && !S.user.isAnonymous;
  const nav = [
    `<a href="#/" data-nav="home">${icon("home")}<span>홈</span></a>`,
    `<a href="#/" data-nav="games" data-scroll="games">${icon("grid")}<span>게임 둘러보기</span></a>`,
    (isDev() || isAdmin()) ? `<a href="#/studio" data-nav="studio">${icon("code")}<span>개발자 스튜디오</span></a>` : "",
    isAdmin() ? `<a href="#/admin" data-nav="admin">${icon("shield")}<span>관리자</span></a>` : ""
  ].join("");
  let right;
  if (g) right = `<span class="who"><span class="dot" aria-hidden="true"></span><span class="label">${esc(isAdmin() ? "관리자" : isDev() ? (S.role.name || S.role.sn) + " 개발자" : S.user.email)}</span></span><button class="btn icon sm ghost" data-act="logout" aria-label="로그아웃">${icon("logout")}</button>`;
  else if (entered()) right = `<button class="btn sm soft" data-act="exit-session" aria-label="처음 화면으로">${icon("logout")}<span>처음 화면으로</span></button>`;
  else right = `<button class="btn sm ghost" data-act="login" aria-label="개발자 로그인">${icon("login")}<span>개발자 로그인</span></button>`;
  return `<a class="skip" href="#main">본문으로 건너뛰기</a><header class="top"><div class="wrap">
    <a class="logo" href="#/" aria-label="하이브리드 게임 포털 홈">${LOGO_MARK}<span>하이브리드 게임 포털<small>2026 HYBRID CLUB</small></span></a>
    <nav class="nav" aria-label="주요 메뉴">${nav}</nav><span class="grow"></span>${right}</div></header>`;
}
function footer() {
  return `<footer class="foot"><div class="wrap"><span>2026 하이브리드 동아리 · 게임 포털</span><span class="row-acts"><a href="${MENU_URL}" target="_blank" rel="noopener noreferrer">게임 형식 메뉴판</a><a href="#/studio">개발자 스튜디오</a></span></div></footer>`;
}
function syncNav() {
  const r = parse(), cur = r.a === "studio" ? "studio" : r.a === "admin" ? "admin" : "home";
  $$(".nav a").forEach((a) => { if (a.dataset.nav === cur) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
}
document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-act],[data-scroll]");
  if (!t) return;
  if (t.dataset.scroll) {
    e.preventDefault();
    if (parse().a !== "" && parse().a !== "g") { location.hash = "#/"; setTimeout(() => scrollToGames(), 60); } else scrollToGames();
    return;
  }
  const a = t.dataset.act;
  if (a === "login") { try { await api.google(); } catch (err) { toast(loginErr(err), true); } }
  else if (a === "logout") { await api.signOut(); location.hash = "#/"; toast("로그아웃했어요"); }
  else if (a === "exit-session") { if (await confirmBox("처음 화면으로 갈까요?", "지금 입장 정보가 지워지고, 다음 사람이 새로 입장할 수 있어요.", { ok: "처음 화면으로" })) endSession(); }
});
function scrollToGames() { const g = $("#games"); if (g) g.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" }); }
function loginErr(err) {
  const c = err && err.code;
  if (c === "auth/unauthorized-domain") return "이 주소는 아직 로그인이 허용되지 않았어요. 관리자에게 알려 주세요.";
  return "로그인하지 못했어요. 잠시 뒤 다시 해 주세요.";
}

/* ---------- 준비 중 · 점검 중 ---------- */
function gateShell(inner) { return `<main class="gate" id="main"><div class="gate-card card">${inner}</div></main>`; }
function showPrep() {
  stopBoard(); lastRoute = "prep";
  // 관리자가 로그인하면 기본 설정을 만들 수 있는 관리자 화면으로 바로 보낸다
  if (isAdmin()) { location.hash = "#/admin/ops"; return; }
  const signed = S.user && !S.user.isAnonymous;
  let extra;
  if (S.cfgErr === "permission-denied") extra = `<p class="note warn">${icon("alert")}<span>Firebase 보안 규칙이 아직 적용되지 않은 것 같아요. 콘솔의 Firestore → 규칙에 새 규칙을 붙여 넣고 '게시'했는지 확인해 주세요.</span></p>`;
  else if (signed) extra = `<p class="note warn">${icon("alert")}<span>지금 로그인한 계정(${esc(S.user.email || "")})은 관리자 계정이 아니에요. 관리자 계정으로 다시 로그인해 주세요.</span></p>`;
  else extra = "";
  app.innerHTML = gateShell(`<div class="logo">${LOGO_MARK}<span>하이브리드 게임 포털</span></div><div class="maint-art">${icon("wrench")}</div><h1>포털을 준비하고 있어요</h1><p>곧 문을 열어요. 조금만 기다려 주세요.</p>${extra}
    <div class="gate-foot">${signed ? `<button class="linkbtn" data-act="logout">로그아웃</button><button class="linkbtn" data-act="login">다른 계정으로 로그인</button>` : `<button class="linkbtn" data-act="login">관리자 로그인</button>`}</div>`);
}
function showMaint() {
  stopBoard(); disarmIdle(); lastRoute = "maint";
  const signedOther = S.user && !S.user.isAnonymous;
  app.innerHTML = gateShell(`<div class="logo">${LOGO_MARK}<span>하이브리드 게임 포털</span></div><div class="maint-art">${icon("wrench")}</div><h1>서버 점검 중이에요</h1><p>지금은 들어갈 수 없어요. 점검이 끝나면 다시 열려요.</p>
    <div class="gate-foot">${signedOther ? `<button class="linkbtn" data-act="logout">로그아웃</button>` : `<button class="linkbtn" data-act="login">관리자 로그인</button>`}</div>`);
}

/* ---------- 입장 (발표회 당일, 컴퓨터실 모드) ---------- */
function gateView() {
  stopBoard(); disarmIdle(); lastRoute = "gate";
  app.innerHTML = `<main class="gate" id="main"><form class="gate-card card" novalidate>
    <div class="logo">${LOGO_MARK}<span>하이브리드 게임 포털</span></div>
    <h1>게임 포털에 입장해요</h1>
    <p>학번과 이름, 컴퓨터실 화면에 있는 입장 코드를 넣어 주세요.</p>
    <div class="gate-form">
      <div class="two">
        <label class="field"><span>학번</span><input class="input big num" name="sn" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="10203" spellcheck="false" required></label>
        <label class="field"><span>이름</span><input class="input big" name="name" autocomplete="off" maxlength="20" placeholder="김동아" spellcheck="false"></label>
      </div>
      <label class="field"><span>입장 코드 <small>컴퓨터실 화면에 있어요</small></span><input class="input big num" name="code" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="0000" spellcheck="false" required></label>
      <p class="note">${icon("shield")}<span>입력한 학번과 이름은 어디에도 공개되지 않아요. 랭킹 선물 확인처럼 특별한 경우에만 기획자와 선생님이 확인해요.</span></p>
      <p class="err" role="alert" hidden></p>
      <button class="btn primary big" type="submit">${icon("play")}<span>입장하기</span></button>
    </div>
    <div class="gate-foot"><button type="button" class="linkbtn" data-browse>구경만 할게요</button><button type="button" class="linkbtn" data-act="login">개발자 로그인</button></div>
  </form></main>`;
  const f = $("form", app), err = $(".err", f);
  setTimeout(() => { if (!coarse()) f.sn.focus(); }, 50);
  $("[data-browse]", f).addEventListener("click", () => { sessionStorage.setItem("ks-browse", "1"); lastRoute = ""; route(); });
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); err.hidden = true;
    const sn = f.sn.value.trim(), name = f.name.value.trim(), code = f.code.value.trim(), guest = /^0/.test(sn);
    const bad = (m, el) => { err.textContent = m; err.hidden = false; el && el.focus(); };
    if (!/^\d{5}$/.test(sn)) return bad("학번 5자리를 숫자로 넣어 주세요. (예: 10203)", f.sn);
    if (!guest && !/^[1-3]\d{4}$/.test(sn)) return bad("학번을 다시 확인해 주세요.", f.sn);
    if (!guest && !name) return bad("이름을 넣어 주세요.", f.name);
    if (!code) return bad("입장 코드를 넣어 주세요.", f.code);
    const btn = $("button[type=submit]", f); busy(btn, true, "입장하는 중…");
    S.entering = true;
    try {
      await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
      await api.enter({ sn, name, code, guest });
      sessionStorage.setItem("ks-entered", auth.currentUser.uid);
      sessionStorage.removeItem("ks-browse");
      S.user = auth.currentUser; S.role = { kind: "visitor" };
      S.entering = false;
      await portalIntro();
      lastRoute = ""; history.replaceState(null, "", "#/"); route();
    } catch (ex) {
      try { await api.signOut(); } catch (_) {}
      S.user = null; S.role = { kind: "visitor" }; S.entering = false;
      busy(btn, false);
      bad(ex && ex.code === "permission-denied" ? "입장 코드나 학번을 다시 확인해 주세요." : "입장하지 못했어요. 인터넷 연결을 확인해 주세요.", f.code);
    }
  });
}
/* 대표 효과: 빛의 점이 커져 화면을 채운 뒤 포털이 드러난다 (누르면 건너뜀, 움직임 줄이기 설정이면 짧게) */
function portalIntro() {
  return new Promise((resolve) => {
    if (reduced()) return resolve();
    const p = document.createElement("div");
    p.className = "portal"; p.setAttribute("role", "status");
    p.innerHTML = `<span class="p-ring" aria-hidden="true"></span><span class="p-dot" aria-hidden="true"></span><p class="p-text">게임 포털로 이동 중…</p>`;
    document.body.appendChild(p);
    let done = false;
    const finish = () => { if (done) return; done = true; p.classList.add("done"); resolve(); setTimeout(() => p.remove(), 560); };
    p.addEventListener("click", finish);
    setTimeout(finish, 1450);
  });
}
async function endSession() {
  disarmIdle();
  sessionStorage.removeItem("ks-entered");
  try { await api.signOut(); } catch (e) {}
  S.user = null; S.role = { kind: "visitor" };
  lastRoute = ""; location.hash = "#/"; route();
}

/* 컴퓨터실에서 한동안 아무 동작이 없으면 처음 화면으로 */
function armIdle() {
  disarmIdle();
  if (!(mode() === "lab" && entered())) return;
  const reset = () => { clearTimeout(S.idle.t); S.idle.t = setTimeout(warnIdle, IDLE_MS); };
  S.idle = { reset, t: 0 };
  ["pointerdown", "keydown", "wheel", "touchstart", "mousemove"].forEach((ev) => document.addEventListener(ev, reset, { passive: true }));
  reset();
}
function disarmIdle() {
  if (!S.idle) return;
  clearTimeout(S.idle.t);
  ["pointerdown", "keydown", "wheel", "touchstart", "mousemove"].forEach((ev) => document.removeEventListener(ev, S.idle.reset));
  S.idle = null;
}
async function warnIdle() {
  if (S.play) return;
  let left = 10;
  const d = openDialog(`<div class="confirm"><h3>아직 계신가요?</h3><p>아무 동작이 없어서 <b class="num" data-left>${left}</b>초 뒤에 처음 화면으로 돌아가요.</p><div class="acts"><button class="btn primary" data-close autofocus>계속할게요</button></div></div>`, { cls: "sm", label: "자동 로그아웃 안내" });
  const timer = setInterval(() => {
    left -= 1; const el = $("[data-left]", d.el); if (el) el.textContent = left;
    if (left <= 0) { clearInterval(timer); d.close("timeout"); endSession(); }
  }, 1000);
  const obs = new MutationObserver(() => { if (!document.contains(d.el)) { clearInterval(timer); obs.disconnect(); if (S.idle) S.idle.reset(); } });
  obs.observe(document.body, { childList: true });
}

/* ---------- 홈 ---------- */
function homeView() {
  stopBoard();
  const list = games(), n = list.length;
  app.innerHTML = header() + `<main id="main">
    <section class="hero" aria-label="소개"><div class="wrap">
      <div class="hero-copy">
        <h1>우리가 만든 게임,<br><em>지금 플레이!</em></h1>
        <p class="hero-sub">동아리 부원들이 AI와 함께 직접 만든 웹게임을 한곳에 모았어요. 마음에 드는 게임을 골라 플레이하고 별점을 남겨 주세요.</p>
        <div class="hero-meta"><span>${icon("calendar")}12월 30일 발표회</span><span>${icon("pin")}컴퓨터실</span><span>${icon("pad")}<span>게임 <b class="num">${nf.format(n)}</b>개</span></span></div>
      </div>
      <div class="board" id="board" role="region" aria-roledescription="광고판" aria-label="광고판"></div>
    </div></section>
    <section class="games" id="games" aria-labelledby="games-h"><div class="wrap">
      <div class="sec-head"><h2 id="games-h">${icon("pad")}동아리 게임 모음 <small class="num" data-count>${n}개</small></h2><span class="grow"></span>
        <label class="search"><span class="sr">게임 찾기</span>${icon("search")}<input class="input" type="search" placeholder="게임 이름이나 만든 사람…" autocomplete="off" spellcheck="false" data-q value="${esc(S.q)}"></label></div>
      <div class="cats" role="group" aria-label="분류">${[{ key: "all", label: "전체", color: "var(--ink)" }].concat(CATS).map((c) => `<button class="cat" data-cat="${c.key}" aria-pressed="${S.filter === c.key}"><i style="--c:${c.color}"></i>${esc(c.label)}</button>`).join("")}</div>
      <div class="grid" data-grid></div>
    </div></section>
  </main>` + footer();
  drawGrid();
  S.board = mountBoard($("#board"));
  $(".cats", app).addEventListener("click", (e) => { const b = e.target.closest("[data-cat]"); if (!b) return; S.filter = b.dataset.cat; $$(".cat", app).forEach((x) => x.setAttribute("aria-pressed", x === b)); drawGrid(); });
  $("[data-q]", app).addEventListener("input", (e) => { S.q = e.target.value; drawGrid(); });
  $("[data-grid]", app).addEventListener("click", (e) => { const t = e.target.closest("[data-gid]"); if (t) openFromTile(t); });
}
function drawGrid() {
  const grid = $("[data-grid]", app); if (!grid) return;
  if (S.loadErr) { grid.innerHTML = emptyBox("alert", "게임을 불러오지 못했어요", "인터넷 연결을 확인하고 새로고침해 주세요."); return; }
  const q = S.q.trim().toLowerCase();
  const list = games().filter((g) => (S.filter === "all" || g.category === S.filter) && (!q || (g.title + " " + g.devName).toLowerCase().includes(q)));
  const cnt = $("[data-count]", app); if (cnt) cnt.textContent = list.length + "개";
  if (!games().length) { grid.innerHTML = emptyBox("pad", "아직 공개된 게임이 없어요", "부원들이 게임을 열심히 만들고 있어요. 곧 만나요!"); return; }
  if (!list.length) { grid.innerHTML = emptyBox("search", "찾는 게임이 없어요", "다른 이름으로 찾거나 분류를 바꿔 보세요."); return; }
  grid.innerHTML = list.map((g, i) => {
    const st = S.stats[g.id], a = avg(st);
    return `<button class="tile" data-gid="${esc(g.id)}" style="--i:${Math.min(i, 18)}" aria-label="${esc(g.title)}, ${esc(g.devName)} 제작${a ? ", 별점 " + a : ""}">
      <img class="t-icon" src="${safeImg(g.icon)}" alt="" width="240" height="240" loading="${i < 12 ? "eager" : "lazy"}" decoding="async">
      ${g.isTest ? '<span class="badge test t-test">테스트</span>' : ""}
      <span class="t-name">${esc(g.title)}</span>
      <span class="t-meta"><span class="t-dev">${esc(g.devName)}</span>${a ? `<span class="stars">${icon("star", "fill")}<span class="num">${a}</span></span>` : ""}</span>
    </button>`;
  }).join("");
}
function emptyBox(ic, h, p) { return `<div class="empty" style="grid-column:1/-1"><div class="em-art">${icon(ic)}</div><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`; }

/* 광고판: 첫 장은 컴퓨터실 이용 규칙, 이어서 광고 이미지와 무작위 게임 랭킹. 3초마다 넘어가고, 마우스를 올리면 멈춘다 */
function mountBoard(el) {
  const rules = String((S.cfg && S.cfg.rulesText) || DEFAULT_RULES).split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 5);
  const slides = [{ kind: "rules", rules }];
  S.ads.forEach((ad) => { if (safeImg(ad.img)) slides.push({ kind: "ad", ad }); });
  shuffle(games().filter((g) => !g.isTest)).slice(0, 4).forEach((g) => slides.push({ kind: "rank", g }));
  el.innerHTML = `<div class="board-ui" role="tablist" aria-label="광고판 장면">${slides.map((s, i) => `<button class="seg-bar" role="tab" aria-label="${i + 1}번째 장면" data-i="${i}"><i></i></button>`).join("")}</div>
    <div class="board-track">${slides.map((s, i) => slideHtml(s, i)).join("")}</div>
    <button class="board-pause" aria-label="광고판 멈추기" data-pause>${icon("pause")}</button>`;
  el.style.setProperty("--dur", AD_SECONDS + "s");
  const slideEls = $$(".slide", el), bars = $$(".seg-bar", el);
  let i = -1, timer = 0, paused = reduced(), hover = false;
  const show = (n) => {
    const prev = i; i = (n + slides.length) % slides.length;
    slideEls.forEach((s, k) => { s.classList.toggle("on", k === i); s.classList.toggle("out", k === prev && k !== i); s.setAttribute("aria-hidden", k !== i); s.querySelectorAll("button,a").forEach((x) => (x.tabIndex = k === i ? 0 : -1)); });
    bars.forEach((b, k) => { b.classList.toggle("done", k < i); b.classList.remove("on"); b.setAttribute("aria-selected", k === i); });
    void bars[i].offsetWidth; bars[i].classList.add("on");
    schedule();
  };
  const schedule = () => { clearTimeout(timer); if (!paused && !hover && slides.length > 1 && !document.hidden) timer = setTimeout(() => show(i + 1), AD_SECONDS * 1000); };
  const setPaused = (p) => { paused = p; el.classList.toggle("paused", paused || hover); const b = $("[data-pause]", el); b.innerHTML = icon(paused ? "resume" : "pause"); b.setAttribute("aria-label", paused ? "광고판 다시 넘기기" : "광고판 멈추기"); if (!paused) { bars[i].classList.remove("on"); void bars[i].offsetWidth; bars[i].classList.add("on"); } schedule(); };
  el.addEventListener("mouseenter", () => { hover = true; el.classList.add("paused"); clearTimeout(timer); });
  el.addEventListener("mouseleave", () => { hover = false; el.classList.toggle("paused", paused); bars[i].classList.remove("on"); void bars[i].offsetWidth; bars[i].classList.add("on"); schedule(); });
  el.addEventListener("focusin", () => { hover = true; el.classList.add("paused"); clearTimeout(timer); });
  el.addEventListener("focusout", (e) => { if (!el.contains(e.relatedTarget)) { hover = false; el.classList.toggle("paused", paused); schedule(); } });
  el.addEventListener("click", (e) => {
    const bar = e.target.closest("[data-i]"); if (bar) { show(Number(bar.dataset.i)); return; }
    if (e.target.closest("[data-pause]")) { setPaused(!paused); return; }
    const go = e.target.closest("[data-open]"); if (go) { S.pushed = true; location.hash = "#/g/" + go.dataset.open; }
  });
  const vis = () => schedule();
  document.addEventListener("visibilitychange", vis);
  if (paused) el.classList.add("paused");
  show(0);
  if (paused) setPaused(true);
  return { destroy() { clearTimeout(timer); document.removeEventListener("visibilitychange", vis); } };
}
function slideHtml(s, i) {
  if (s.kind === "rules") return `<div class="slide rules" aria-roledescription="장면" aria-label="컴퓨터실 이용 규칙"><h2>${icon("book")}컴퓨터실 이용 규칙</h2><ol>${s.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ol></div>`;
  if (s.kind === "ad") {
    const g = S.catalog[s.ad.gameId];
    return `<div class="slide" aria-roledescription="장면" aria-label="광고${g ? ": " + esc(g.title) : ""}"><img class="slide-img" src="${safeImg(s.ad.img)}" alt="${g ? esc(g.title) + " 광고" : "광고"}" width="1280" height="720">${g ? `<button class="slide-link" data-open="${esc(s.ad.gameId)}" aria-label="${esc(g.title)} 게임 보기"></button>` : ""}</div>`;
  }
  const g = s.g, st = S.stats[g.id], has = st && st.best != null;
  return `<div class="slide rank" aria-roledescription="장면" aria-label="${esc(g.title)} 랭킹">
    <img class="r-icon" src="${safeImg(g.icon)}" alt="" width="132" height="132">
    <div><span class="r-k">${icon("trophy")}지금 1등</span><h2>${esc(g.title)}</h2>
      ${has ? `<p class="r-best"><b class="num">${esc(scoreText(st.best, g.scoreRule))}</b> · ${esc(st.bestNick || "익명")}</p>` : `<p class="r-best">아직 아무도 플레이하지 않았어요.<br>플레이하고 1등을 차지해 보세요!</p>`}
      <button class="btn primary" data-open="${esc(g.id)}">게임 보기</button></div></div>`;
}
function stopBoard() { if (S.board) { S.board.destroy(); S.board = null; } }

/* ---------- 게임 설명 창: 누른 아이콘 자리에서 펼쳐진다 ---------- */
let originRect = null;
function openFromTile(tile) {
  originRect = tile.getBoundingClientRect();
  S.pushed = true;
  location.hash = "#/g/" + tile.dataset.gid;
}
function openDetail(gid) {
  const g = S.catalog[gid];
  if (!g) { toast("찾는 게임이 없어요", true); history.replaceState(null, "", "#/"); return; }
  const st = S.stats[gid], a = avg(st), cat = CAT[g.category];
  const d = openDialog(`<button class="btn icon dlg-close" data-close aria-label="닫기">${icon("close")}</button>
    <div class="gd-cover"><div class="skel" style="position:absolute;inset:0" data-cover></div></div>
    <div class="gd-head">
      <img class="gd-icon" src="${safeImg(g.icon)}" alt="" width="108" height="108">
      <div class="gd-title"><h2 id="gd-h">${esc(g.title)}</h2>
        <div class="gd-sub"><span class="by">${esc(g.devName)} 제작</span>${cat ? `<span class="chip c-${g.category}">${esc(cat.label)}</span>` : ""}
          ${a ? `<span class="stars">${icon("star", "fill")}<span class="num">${a}</span><span class="cnt">· ${nf.format(st.count)}명</span></span>` : `<span>아직 별점이 없어요</span>`}</div></div>
      <div class="play-row">${playButton(g)}</div>
    </div>
    <div class="gd-body">
      ${g.tagline ? `<p class="gd-tagline">${esc(g.tagline)}</p>` : ""}
      ${g.desc ? `<section class="gd-sec"><h3>${icon("info")}게임 소개</h3><p class="gd-text">${esc(g.desc)}</p></section>` : ""}
      <section class="gd-sec"><h3>${icon("pad")}플레이 방법</h3>${g.howto ? `<p class="gd-text">${esc(g.howto)}</p>` : ""}<div class="shots" data-shots></div></section>
      ${st && st.best != null ? `<div class="best">${icon("trophy")}<div><b class="num">${esc(scoreText(st.best, g.scoreRule))}</b><br><span>최고 기록 · ${esc(st.bestNick || "익명")}</span></div></div>` : ""}
      <section class="gd-sec"><h3>${icon("message")}한줄평</h3><ul class="reviews" data-reviews><li class="review skel" style="height:62px"></li></ul></section>
    </div>`, { label: g.title, onClose: (why) => {
      S.detail = null;
      if (why !== "route" && parse().a === "g") { if (S.pushed) history.back(); else history.replaceState(null, "", "#/"); }
      S.pushed = false;
    } });
  S.detail = { gid, d };
  // 누른 타일 자리에서 펼쳐지는 느낌 (컴퓨터 화면)
  if (originRect && !reduced() && innerWidth > 720) {
    const r = d.el.getBoundingClientRect();
    d.el.style.transformOrigin = `${originRect.left + originRect.width / 2 - r.left}px ${originRect.top + originRect.height / 2 - r.top}px`;
    d.el.animate([{ opacity: 0, transform: "translate(-50%,-50%) scale(.82)" }, { opacity: 1, transform: "translate(-50%,-50%) scale(1)" }], { duration: 260, easing: "cubic-bezier(.22,1,.36,1)" });
  }
  originRect = null;
  d.el.setAttribute("aria-labelledby", "gd-h");
  d.el.addEventListener("click", (e) => { const b = e.target.closest("[data-play]"); if (b) tryPlay(g, gid, b); });
  api.media(gid).then((m) => {
    if (!document.contains(d.el)) return;
    const cov = $(".gd-cover", d.el), src = safeImg(m.cover);
    cov.innerHTML = src ? `<img src="${src}" alt="${esc(g.title)} 대표 화면" width="1600" height="900" fetchpriority="high">` : "";
    const shots = (m.howto || []).filter((s) => safeImg(s));
    $("[data-shots]", d.el).innerHTML = shots.map((s, i) => `<figure class="shot"><img src="${safeImg(s)}" alt="플레이 방법 ${i + 1}" width="640" height="400" loading="lazy">${(g.captions || [])[i] ? `<figcaption>${esc(g.captions[i])}</figcaption>` : ""}</figure>`).join("");
  }).catch(() => { const cov = $(".gd-cover", d.el); if (cov) cov.innerHTML = ""; });
  api.reviews(gid).then((rs) => {
    const ul = $("[data-reviews]", d.el); if (!ul) return;
    ul.innerHTML = rs.length ? rs.map((r) => `<li class="review"><div class="rv-top"><span class="rv-nick">${esc(r.nick || "익명")}</span><span class="rv-stars" aria-label="별 ${r.stars}개">${"★".repeat(r.stars)}${"☆".repeat(5 - r.stars)}</span><span>${esc(when(r.at))}</span></div>${r.text ? `<p>${esc(r.text)}</p>` : ""}</li>`).join("") : `<li class="note">${icon("message")}<span>아직 한줄평이 없어요. 플레이하고 첫 한줄평을 남겨 주세요!</span></li>`;
  }).catch(() => { const ul = $("[data-reviews]", d.el); if (ul) ul.innerHTML = ""; });
}
function playButton(g) {
  const m = mode();
  let why = "";
  if (m === "dev" && !isDev() && !isAdmin()) why = (S.cfg && S.cfg.lockMessage) || "발표회 날 컴퓨터실에 와서 플레이해 주세요!";
  else if (m === "lab" && !entered() && !isAdmin()) why = "컴퓨터실에서 입장 코드로 입장하면 플레이할 수 있어요.";
  return `<button class="btn primary big" data-play ${why ? 'aria-describedby="play-why"' : ""}>${icon("play")}<span>플레이</span></button>${why ? `<span class="why" id="play-why">${esc(why)}</span>` : ""}`;
}
async function tryPlay(g, gid, btn) {
  const m = mode();
  if (m === "dev" && !isDev() && !isAdmin()) { await confirmBox("지금은 플레이할 수 없어요", esc((S.cfg && S.cfg.lockMessage) || "발표회 날 컴퓨터실에 와서 플레이해 주세요!"), { ok: "알겠어요", cancel: "" }); return; }
  if (m === "lab" && !entered() && !isAdmin()) {
    if (await confirmBox("입장이 필요해요", "컴퓨터실에서 학번·이름과 입장 코드로 입장하면 플레이할 수 있어요.", { ok: "입장하러 가기", cancel: "구경 계속하기" })) { sessionStorage.removeItem("ks-browse"); lastRoute = ""; history.replaceState(null, "", "#/"); route(); }
    return;
  }
  if (coarse() && !(await confirmBox("컴퓨터에서 하는 게 좋아요", "이 게임들은 컴퓨터(키보드·마우스) 기준으로 만들어졌어요. 그래도 해 볼까요?", { ok: "그래도 할래요", cancel: "다음에 할게요" }))) return;
  const r = btn.getBoundingClientRect();
  await revealFrom(r.left + r.width / 2, r.top + r.height / 2);
  location.hash = "#/play/" + gid;
}
function revealFrom(x, y) {
  return new Promise((resolve) => {
    if (reduced()) return resolve();
    const v = document.createElement("div"); v.className = "reveal"; v.style.setProperty("--x", x + "px"); v.style.setProperty("--y", y + "px");
    document.body.appendChild(v); requestAnimationFrame(() => v.classList.add("go"));
    setTimeout(() => { resolve(); setTimeout(() => { v.classList.add("leave"); setTimeout(() => v.remove(), 300); }, 120); }, 500);
  });
}

/* ---------- 플레이 ---------- */
async function startPlayView(gid) {
  const g = S.catalog[gid];
  if (!g) { location.hash = "#/"; return; }
  if (S.play && S.play.gid === gid) return;
  if (S.detail) { S.detail.d.close("route"); S.detail = null; }
  stopBoard(); disarmIdle();
  const stage = document.createElement("div");
  stage.className = "stage"; stage.setAttribute("role", "dialog"); stage.setAttribute("aria-label", g.title + " 플레이");
  stage.innerHTML = `<div class="stage-bar"><button class="btn sm" data-exit>${icon("back")}<span>나가기</span></button><img src="${safeImg(g.icon)}" alt="" width="34" height="34"><span class="s-title">${esc(g.title)}</span><span class="grow"></span><span class="score-pill" data-pill aria-live="polite">${icon("trophy")}<span>게임이 끝나면 점수가 기록돼요</span></span></div>
    <div style="position:relative"><div class="stage-load" data-load><span class="btn ghost" style="--b-ink:#cfc8ff"><span class="spin"></span></span><span>게임을 불러오는 중…</span></div></div>`;
  document.body.appendChild(stage); document.body.classList.add("no-scroll");
  S.play = { gid, g, stage, pid: null, runner: null, ended: false };
  $("[data-exit]", stage).addEventListener("click", () => exitPlay());
  stage.addEventListener("keydown", (e) => { if (e.key === "Escape" && e.target === stage) exitPlay(); });
  try {
    const pid = await api.startPlay(gid); // 익명 로그인이 먼저 끝나야 게임 파일을 받을 수 있다
    const html = await api.file(gid);
    if (!S.play || S.play.stage !== stage) return;
    S.play.pid = pid;
    const host = stage.lastElementChild; host.innerHTML = "";
    S.play.runner = mountGame(host, html, {
      onScore: (v) => { const p = $("[data-pill]", stage); p.classList.add("got"); p.innerHTML = icon("trophy") + `<span>점수 ${esc(scoreText(v, g.scoreRule))} 기록됨</span>`; }
    });
  } catch (e) {
    const msg = e && e.code === "permission-denied" ? "지금은 이 게임을 플레이할 수 없어요." : "게임을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.";
    const host = stage.lastElementChild; host.innerHTML = `<div class="stage-load"><span>${esc(msg)}</span><button class="btn sm" data-exit2>돌아가기</button></div>`;
    $("[data-exit2]", stage).addEventListener("click", () => { teardownPlay(); location.hash = "#/"; });
    S.play.failed = true;
  }
}
async function exitPlay() {
  if (!S.play) return;
  if (S.play.failed) { teardownPlay(); location.hash = "#/"; return; }
  const got = S.play.runner && S.play.runner.score != null;
  if (!got && !(await confirmBox("게임을 그만할까요?", "아직 점수가 기록되지 않았어요. 지금 나가면 이번 판은 점수 없이 끝나요.", { ok: "나가기", cancel: "계속하기" }))) return;
  finishPlay(false);
}
async function finishPlay(fromNav) {
  const p = S.play; if (!p || p.ended) return;
  p.ended = true;
  const score = p.runner ? p.runner.score : null;
  teardownPlay();
  if (!p.pid) { location.hash = "#/"; return; }
  try { await api.endPlay(p.pid, score); } catch (e) { /* 점수 범위 초과 등: 점수 없이 끝낸다 */ try { await api.endPlay(p.pid, null); } catch (_) {} }
  S.last = { pid: p.pid, gid: p.gid, score };
  if (fromNav) history.replaceState(null, "", "#/after/" + p.pid); else location.replace("#/after/" + p.pid);
  route();
}
function teardownPlay() {
  const p = S.play; if (!p) return;
  if (p.runner) p.runner.destroy();
  p.stage.remove(); document.body.classList.remove("no-scroll");
  S.play = null;
}

/* ---------- 별점·한줄평 ---------- */
async function afterView(pid) {
  const L = S.last;
  if (!L || L.pid !== pid) { location.replace("#/"); return; }
  stopBoard(); disarmIdle(); lastRoute = "after";
  const g = S.catalog[L.gid] || {};
  let st = {};
  try { st = (await api.stats())[L.gid] || {}; } catch (e) {}
  const rule = g.scoreRule || { better: "high" };
  const record = L.score != null && (st.best == null || (rule.better === "low" ? L.score < st.best : L.score > st.best));
  app.innerHTML = header() + `<main class="after" id="main"><form class="after-card card" novalidate>
    <div class="after-head"><img src="${safeImg(g.icon)}" alt="" width="64" height="64"><div><h1>${esc(g.title || "게임")}, 어땠나요?</h1><p>별점과 한줄평을 남겨 주세요</p></div></div>
    ${L.score != null ? `<div class="result"><span>이번 기록</span><b class="num">${esc(scoreText(L.score, rule))}</b></div>` : ""}
    ${record ? `<div class="record" role="status"><strong>새 기록! 지금 1등이에요</strong><span>별점을 남기면 랭킹에 올라가요. 안내하는 부원에게 화면을 보여 주세요.</span></div>` : ""}
    <fieldset class="rate"><legend>별점</legend>${[1, 2, 3, 4, 5].map((n) => `<label data-n="${n}"><input type="radio" name="stars" value="${n}" aria-label="별 ${n}개"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9L12 2.8Z"/></svg></label>`).join("")}</fieldset>
    <p class="rate-hint" data-hint>별을 눌러 주세요</p>
    <label class="field"><span>한줄평 <small>선택</small></span><textarea class="textarea" name="text" maxlength="${LIMITS.review}" rows="2" placeholder="예: 은행잎 피하는 게 생각보다 짜릿해요!"></textarea><span class="counter num" data-cnt>0 / ${LIMITS.review}</span></label>
    <label class="field"><span>닉네임 <small>선택</small></span><input class="input" name="nick" maxlength="${LIMITS.nick}" autocomplete="off" spellcheck="false" placeholder="예: 은행잎장인"></label>
    <p class="note">${icon("shield")}<span>학번과 이름은 표시되지 않으니 안심하세요. 닉네임을 비우면 익명으로 올라가요.</span></p>
    <p class="err" role="alert" hidden></p>
    <div class="acts"><button type="button" class="linkbtn" data-skip>남기지 않고 나가기</button><button class="btn primary big" type="submit">${icon("check")}<span>올리기</span></button></div>
  </form></main>`;
  const f = $("form", app), err = $(".err", f), hints = ["", "아쉬워요", "그저 그래요", "괜찮아요", "재밌어요", "최고예요!"];
  let stars = 0;
  const paint = (n) => $$(".rate label", f).forEach((l) => l.classList.toggle("on", Number(l.dataset.n) <= n));
  $(".rate", f).addEventListener("change", (e) => { stars = Number(e.target.value); paint(stars); $("[data-hint]", f).textContent = hints[stars]; });
  $(".rate", f).addEventListener("mouseover", (e) => { const l = e.target.closest("label"); if (l) paint(Number(l.dataset.n)); });
  $(".rate", f).addEventListener("mouseleave", () => paint(stars));
  f.text.addEventListener("input", () => { $("[data-cnt]", f).textContent = f.text.value.length + " / " + LIMITS.review; });
  $("[data-skip]", f).addEventListener("click", () => afterDone(false));
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); err.hidden = true;
    if (!stars) { err.textContent = "별점을 골라 주세요."; err.hidden = false; $(".rate input", f).focus(); return; }
    let nick = f.nick.value.trim().slice(0, LIMITS.nick);
    if (!nick && !(await confirmBox("닉네임 없이 올릴까요?", "익명으로 작성돼요.", { ok: "익명으로 올리기", cancel: "닉네임 쓰기" }))) { f.nick.focus(); return; }
    const btn = $("button[type=submit]", f); busy(btn, true, "올리는 중…");
    try {
      const res = await api.review({ pid: L.pid, gid: L.gid, stars, text: f.text.value.trim().slice(0, LIMITS.review), nick, score: L.score, rule });
      toast(res.isRecord ? "올렸어요. 랭킹 1등에 올랐어요!" : "올렸어요. 고마워요!");
      afterDone(true);
    } catch (ex) { busy(btn, false); err.textContent = "올리지 못했어요. 잠시 뒤 다시 눌러 주세요."; err.hidden = false; }
  });
}
async function afterDone(sent) {
  S.last = null;
  if (sent) { try { S.stats = await api.stats(); } catch (e) {} }
  if (mode() === "lab" && entered()) { await endSession(); toast("다음 분이 입장할 수 있어요"); return; }
  lastRoute = ""; location.replace("#/"); route();
}
