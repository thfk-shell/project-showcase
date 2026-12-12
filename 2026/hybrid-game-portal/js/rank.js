/* 랭킹: 게임별 TOP 5 모아 보기 (#/rank) + 컴퓨터실 큰 화면용 전광판 (#/rank/tv) */
import { $, $$, esc, safeImg, icon, LOGO_MARK, scoreText, ops, rankList, rankRows, reduced, toast, db } from "./lib.js";

const PAGE = 6, TURN_MS = 12000, TICKER_MS = 9000;

export function render(app, ctx) {
  const { S, r, header, footer, games, isAdmin } = ctx;
  const tv = r.b === "tv";
  S.unmountFor = "rank/" + r.b;
  if (!S.feat.rankOn && !isAdmin()) {
    app.innerHTML = header() + `<main class="wrap rank-page" id="main"><div class="empty"><div class="em-art">${icon("podium")}</div><h3>랭킹은 아직 준비 중이에요</h3><p>발표회가 가까워지면 여기에서 게임별 1등을 볼 수 있어요.</p><p><a class="btn" href="#/">${icon("back")}홈으로</a></p></div></main>` + footer();
    return;
  }
  const real = games().filter((g) => !g.isTest), list = real.length ? real : games();
  const state = {}; // gid → { top, known:Set, first:true }
  const unsubs = [];
  S.unmount = () => { unsubs.forEach((u) => { try { u(); } catch (e) {} }); if (state.timer) clearInterval(state.timer); document.removeEventListener("keydown", state.onKey || (() => {})); document.body.classList.remove("tv-on"); };

  if (tv) renderTv(app, ctx, list, state); else renderPage(app, ctx, list, state);

  list.forEach((g) => {
    const rule = g.scoreRule || { better: "high" };
    state[g.id] = { top: null, known: new Set(), first: true };
    unsubs.push(ops.watchRuns(g.id, rule.better, 12, (runs) => {
      const st = state[g.id], top = rankList(runs, rule.better, 5);
      if (!st.first && tv) {
        const fresh = top.find((x) => x.rank <= 3 && !st.known.has(x.id));
        if (fresh) state.announce && state.announce(g, fresh);
      }
      runs.forEach((x) => st.known.add(x.id));
      st.first = false; st.top = top;
      paintCard(g, top);
    }, (e) => {
      const c = $(`[data-rk="${CSS.escape(g.id)}"] .rk-list`);
      if (c) c.innerHTML = `<li class="rk-empty">${icon("alert")}<span>랭킹을 불러오지 못했어요</span></li>`;
    }));
  });
}

function cardHtml(g, i) {
  const rule = g.scoreRule || { better: "high" };
  return `<article class="rk-card card" data-rk="${esc(g.id)}" style="--i:${i}">
    <a class="rk-head" href="#/g/${encodeURIComponent(g.id)}"><img src="${safeImg(g.icon)}" alt="" width="48" height="48"><span><b>${esc(g.title)}</b><small>${rule.better === "low" ? "빠를수록 1등" : "높을수록 1등"}${rule.unit ? " · " + esc(rule.unit) : ""}</small></span></a>
    <ol class="rk-list"><li class="rk-row skel"></li><li class="rk-row skel"></li><li class="rk-row skel"></li></ol></article>`;
}
function paintCard(g, top) {
  const rule = g.scoreRule || { better: "high" };
  $$(`[data-rk="${CSS.escape(g.id)}"] .rk-list`).forEach((ol) => {
    ol.innerHTML = top.length ? rankRows(top, rule) : `<li class="rk-empty">${icon("trophy")}<span>아직 기록이 없어요. 첫 1등에 도전해 보세요!</span></li>`;
  });
}

/* ---------- 모아 보기 ---------- */
function renderPage(app, ctx, list, state) {
  const { S, header, footer, isAdmin } = ctx;
  app.innerHTML = header() + `<main class="rank-page" id="main"><div class="wrap">
    <div class="rk-hero"><div><h1>${icon("podium")}게임별 랭킹</h1><p>게임마다 1등 기준이 달라요. 한 사람은 가장 좋은 기록 하나만 올라가요.</p></div>
      <a class="btn" href="#/rank/tv">${icon("tv")}전광판으로 크게 보기</a></div>
    ${!S.feat.rankOn ? `<p class="note warn">${icon("eye")}<span>지금은 방문자에게 랭킹이 보이지 않아요. 관리자라서 미리 보고 있어요. (관리자 → 랭킹·좌석에서 켜요)</span></p>` : ""}
    ${list.length ? `<div class="rk-grid">${list.map(cardHtml).join("")}</div>` : `<div class="empty"><div class="em-art">${icon("pad")}</div><h3>아직 공개된 게임이 없어요</h3><p>게임이 공개되면 여기에 랭킹이 생겨요.</p></div>`}
  </div></main>` + footer();
  if (ctx.armIdle) ctx.armIdle();
}

/* ---------- 전광판: 6개씩 넘기며 보여 주고, 새 1~3등이 나오면 크게 알린다 ---------- */
function renderTv(app, ctx, list, state) {
  const { isAdmin } = ctx;
  document.body.classList.add("tv-on");
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  app.innerHTML = `<main class="tv" id="main" aria-label="실시간 랭킹 전광판">
    <header class="tv-top">
      <span class="logo">${LOGO_MARK}<span>하이브리드 게임 포털</span></span>
      <h1>${icon("podium")}실시간 랭킹</h1>
      <span class="grow"></span>
      <span class="tv-code" data-code hidden></span>
      <span class="tv-clock num" data-clock></span>
      <span class="tv-tools"><button class="btn sm" data-fs>${icon("expand")}<span>전체 화면</span></button><a class="btn sm ghost" href="#/rank">${icon("close")}<span>나가기</span></a></span>
    </header>
    <div class="tv-stage">${list.length ? Array.from({ length: pages }, (_, p) => `<section class="tv-page${p === 0 ? " on" : ""}" data-page="${p}" aria-hidden="${p !== 0}">${list.slice(p * PAGE, p * PAGE + PAGE).map(cardHtml).join("")}</section>`).join("")
      : `<div class="tv-empty">${icon("pad")}<p>게임이 공개되면 여기에 랭킹이 나와요</p></div>`}</div>
    <footer class="tv-foot"><span>${icon("trophy")}플레이하고 랭킹에 도전하세요! 별점을 남기며 쓴 닉네임이 랭킹에 올라가요.</span>${pages > 1 ? `<span class="tv-dots" aria-hidden="true">${Array.from({ length: pages }, (_, p) => `<i class="${p === 0 ? "on" : ""}"></i>`).join("")}</span>` : ""}</footer>
    <div class="tv-ticker" data-ticker role="status" aria-live="polite" hidden></div>
  </main>`;
  const root = $(".tv", app);
  // 시계
  const clk = $("[data-clock]", root), fmt = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit" });
  const tick = () => { if (document.contains(clk)) clk.textContent = fmt.format(new Date()); };
  tick();
  // 관리자 계정으로 띄운 경우 입장 코드도 같이 보여 준다
  if (isAdmin()) db.doc("portal/private").get().then((s) => { const c = s.exists && s.data().labCode; const el = $("[data-code]", root); if (c && el) { el.innerHTML = `입장 코드 <b class="num">${esc(c)}</b>`; el.hidden = false; } }).catch(() => {});
  // 페이지 넘기기
  let cur = 0, next = Date.now() + TURN_MS;
  const show = (p) => {
    cur = (p + pages) % pages;
    $$(".tv-page", root).forEach((el, k) => { el.classList.toggle("on", k === cur); el.setAttribute("aria-hidden", String(k !== cur)); });
    $$(".tv-dots i", root).forEach((el, k) => el.classList.toggle("on", k === cur));
  };
  state.timer = setInterval(() => { tick(); if (pages > 1 && Date.now() >= next) { show(cur + 1); next = Date.now() + TURN_MS; } }, 1000);
  // 새 기록 알림
  const tk = $("[data-ticker]", root);
  let tkTimer = 0;
  state.announce = (g, x) => {
    const idx = Math.max(0, Math.floor(list.findIndex((y) => y.id === g.id) / PAGE));
    if (pages > 1) { show(idx); next = Date.now() + TICKER_MS + 3000; }
    $$(`[data-rk="${CSS.escape(g.id)}"]`, root).forEach((c) => { c.classList.remove("flash"); void c.offsetWidth; c.classList.add("flash"); });
    tk.innerHTML = `<span class="tk-badge">${icon("sparkle")}새 기록!</span><img src="${safeImg(g.icon)}" alt="" width="56" height="56"><span class="tk-t"><b>${esc(g.title)} ${x.rank}등</b><span>${esc(x.nick || "익명")} · <span class="num">${esc(scoreText(x.score, g.scoreRule))}</span>${x.seat ? ` · ${x.seat}번 자리` : ""}</span></span>`;
    tk.hidden = false; tk.classList.remove("in"); void tk.offsetWidth; tk.classList.add("in");
    clearTimeout(tkTimer); tkTimer = setTimeout(() => { tk.hidden = true; }, TICKER_MS);
  };
  $("[data-fs]", root).addEventListener("click", () => {
    try { const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => toast("이 기기에서는 전체 화면을 쓸 수 없어요", true)); } catch (e) { toast("이 기기에서는 전체 화면을 쓸 수 없어요", true); }
  });
  state.onKey = (e) => { if (e.key === "Escape" && !document.fullscreenElement) location.hash = "#/rank"; if (e.key === "ArrowRight") { show(cur + 1); next = Date.now() + TURN_MS; } if (e.key === "ArrowLeft") { show(cur - 1); next = Date.now() + TURN_MS; } };
  document.addEventListener("keydown", state.onKey);
  if (reduced()) root.classList.add("still");
}
