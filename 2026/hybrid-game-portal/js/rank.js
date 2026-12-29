/* 랭킹: 게임별 TOP 5 모아 보기 (#/rank) + 컴퓨터실 큰 화면용 전광판 (#/rank/tv)
   전광판: 한 화면에 게임 3개(세로 기둥). 1~3등은 위에 고정, 4등부터는 일정한 속도로 흘러간다
   (4등에서 1초 → 끝까지 → 0.5초 → 4등으로 돌아와 0.5초). 아래 띠(키캡·빈자리·안내 문구·만든 사람),
   새 1~3등·키캡 지급 때 축하 화면(팡파르·꽃가루·가운데 꽃잎) 차례대로 */
import { oldStampLine, SNACK_RULE, $, $$, esc, safeImg, icon, LOGO_MARK, scoreText, runText, ruleShort, rankOffFor, tiedTop, RANK_TIE_MSG, ops, rankList, rankRows, reduced, toast, ms, STAMP, mountLabCode } from "./lib.js";
import { SFX } from "./sfx.js";
import { rankerCut, RANK_LEN } from "./cine.js";

const PAGE = 3, PX_PER_S = 70, NICK_WAIT = 25000;
let state0 = null; // 지금 화면의 게임별 상태 (paintCard가 동점 여부를 본다)
// 4등부터 흐르기: 처음 멈춤 1초, 끝에서 0.5초, 다시 4등에서 0.5초. 속도는 일정(초당 px)
const REST = { head: 1000, tail: 500, back: 500, speed: 46 }, PAGE_MIN = 10000, PAGE_MAX = 18000, TV_N = 20;

/* 운영 기기(스태프): 운영 코드로 등록한 기기. 전광판을 띄울 수 있지만 입장 코드는 보이지 않는다 */
export const staffDevice = () => { try { return localStorage.getItem("ks-staffdev") === "1"; } catch (e) { return false; } };
const featSig = (f) => JSON.stringify([!!f.rankOn, !!f.rankHide, f.rankOff || [], !!f.rankDup]);
export function render(app, ctx) {
  const { S, r, header, footer, games, isAdmin } = ctx;
  const tv = r.b === "tv";
  S.unmountFor = "rank/" + r.b;
  // 관리자가 랭킹 켜기·숨기기·게임별 끄기를 바꾸면 이 화면을 바로 다시 그린다 (전광판에서 '공개' 순간이 보이게)
  const sig = featSig(S.feat);
  const watchFeat = () => { S.onFeat = (f) => { if (featSig(f) === sig || (() => { const p = ctx.parse(); return p.a + "/" + p.b; })() !== "rank/" + r.b) return; const u = S.unmount; S.unmount = null; try { if (u) u(); } catch (e) {} render(app, ctx); }; };
  if (!S.feat.rankOn && !isAdmin()) {
    app.innerHTML = header() + `<main class="wrap rank-page" id="main"><div class="empty"><div class="em-art">${icon("podium")}</div><h3>랭킹은 아직 준비 중이에요</h3><p>발표회가 가까워지면 여기에서 게임별 1등을 볼 수 있어요.</p><p><a class="btn" href="#/">${icon("back")}홈으로</a></p></div></main>` + footer();
    watchFeat(); return;
  }
  // 랭킹 숨기기(8차): 방문자 랭킹 화면은 가리고, 전광판은 누가 띄웠든 가린다 (관리자 TV에서 미리 보이지 않게)
  const hid = !!S.feat.rankHide && (tv || !isAdmin());
  if (hid && !tv) {
    app.innerHTML = header() + `<main class="wrap rank-page" id="main"><div class="empty"><div class="em-art">${icon("eyeoff")}</div><h3>랭킹을 잠시 숨겨 두었어요</h3><p>기록은 그대로 쌓이고 있어요. 곧 한꺼번에 공개돼요!</p><p><a class="btn" href="#/">${icon("back")}홈으로</a></p></div></main>` + footer();
    watchFeat(); return;
  }
  // 관리자가 랭킹을 꺼 둔 게임은 랭킹·전광판에서 뺀다
  const all = hid ? [] : games().filter((g) => !rankOffFor(S.feat, g.id)), real = all.filter((g) => !g.isTest), list = real.length ? real : all;
  const state = { cleanup: [] }; // gid → { top, known:Set, first:true }
  state0 = state;
  const unsubs = [], pend = {}; // pend: 닉네임을 기다리는 새 기록 (게임별 하나)
  state.cleanup.push(() => Object.values(pend).forEach((p) => clearTimeout(p.t)));
  S.unmount = () => {
    unsubs.forEach((u) => { try { u(); } catch (e) {} });
    state.cleanup.forEach((f) => { try { f(); } catch (e) {} });
    document.body.classList.remove("tv-on");
  };

  if (tv) renderTv(app, ctx, list, state, unsubs, hid); else renderPage(app, ctx, list, state);
  watchFeat();
  const dup = !!S.feat.rankDup;

  list.forEach((g) => {
    const rule = g.scoreRule || { better: "high" };
    state[g.id] = { top: null, known: new Set(), first: true };
    unsubs.push(ops.watchRuns(g.id, rule, tv ? 60 : 40, (runs) => {
      const st = state[g.id], full = rankList(runs, rule, tv ? TV_N : 5, dup), tie = tiedTop(full.slice(0, 3), rule), top = tie ? [] : full;
      st.tie = tie;
      if (!st.first && tv && state.announce) {
        // 새로 들어온 1~3등 기록 (가장 높은 등수 하나만). 닉네임은 별점 화면에서 적으니 조금 기다렸다가 알린다
        const fresh = top.filter((x) => x.rank <= 3 && !st.known.has(x.id)).sort((a, b) => a.rank - b.rank)[0];
        const p = pend[g.id];
        if (fresh) {
          if (p) { clearTimeout(p.t); delete pend[g.id]; }
          if (fresh.nick) state.announce(g, fresh);
          else pend[g.id] = { id: fresh.id, t: setTimeout(() => { const q = pend[g.id]; delete pend[g.id]; const cur = q && (state[g.id].top || []).find((y) => y.id === q.id); if (cur && cur.rank <= 3) state.announce(g, cur); }, NICK_WAIT) };
        } else if (p) {
          const cur = top.find((y) => y.id === p.id);
          if (!cur || cur.rank > 3) { clearTimeout(p.t); delete pend[g.id]; }
          else if (cur.nick) { clearTimeout(p.t); delete pend[g.id]; state.announce(g, cur); }
        }
      }
      runs.forEach((x) => st.known.add(x.id));
      st.first = false; st.top = top;
      paintCard(g, top);
      if (state.onTop) state.onTop();
    }, () => {
      const c = $(`[data-rk="${CSS.escape(g.id)}"] .rk-list`);
      if (c) c.innerHTML = `<li class="rk-empty">${icon("alert")}<span>랭킹을 불러오지 못했어요</span></li>`;
    }));
  });
}

function cardHtml(g, i, tv) {
  const rule = g.scoreRule || { better: "high" };
  return `<article class="rk-card card${tv ? " tvc" : ""}" data-rk="${esc(g.id)}" style="--i:${i}">
    <a class="rk-head" href="#/g/${encodeURIComponent(g.id)}"><img src="${safeImg(g.icon)}" alt="" width="48" height="48"><span><b>${esc(g.title)}</b><small>${esc(ruleShort(rule))}</small></span></a>
    <ol class="rk-list"><li class="rk-row skel"></li><li class="rk-row skel"></li><li class="rk-row skel"></li></ol>
    ${tv ? `<div class="tv-rest"><span class="tv-rest-lab">4등부터</span><div class="tv-rest-win"><ol class="rk-list tv-rest-in"></ol></div></div>` : ""}</article>`;
}
function paintCard(g, top) {
  const rule = g.scoreRule || { better: "high" };
  $$(`[data-rk="${CSS.escape(g.id)}"]`).forEach((card) => {
    const ol = $(".rk-list", card), rest = $(".tv-rest-in", card);
    const tie = state0 && state0[g.id] && state0[g.id].tie;
    if (!top.length) {
      ol.innerHTML = tie ? `<li class="rk-empty">${icon("info")}<span>${RANK_TIE_MSG}</span></li>` : `<li class="rk-empty">${icon("trophy")}<span>아직 기록이 없어요. 첫 1등에 도전해 보세요!</span></li>`;
      if (rest) { rest.innerHTML = ""; card.classList.add("no-rest"); }
      return;
    }
    if (!rest) { ol.innerHTML = rankRows(top, rule); return; }
    // 전광판: 위 3줄 고정, 나머지는 흐르는 창으로
    ol.innerHTML = rankRows(top.slice(0, 3), rule);
    rest.innerHTML = top.length > 3 ? rankRows(top.slice(3), rule) : `<li class="rk-empty soft">${icon("sparkle")}<span>4등 자리가 비어 있어요. 지금 하면 바로 순위에!</span></li>`;
    card.classList.remove("no-rest");
  });
}

/* ---------- 모아 보기 ---------- */
function renderPage(app, ctx, list) {
  const { S, header, footer } = ctx;
  app.innerHTML = header() + `<main class="rank-page" id="main"><div class="wrap">
    <div class="rk-hero"><div><h1>${icon("podium")}게임별 랭킹</h1><p>게임마다 1등 기준이 달라요. 카드 위의 기준을 확인해 보세요.</p></div>
      ${ctx.isAdmin() || S.role.kind === "dev" || staffDevice() ? `<a class="btn" href="#/rank/tv">${icon("tv")}전광판으로 크게 보기</a>` : ""}</div>
    <details class="rk-rules card"><summary>${icon("info")}랭킹은 이렇게 정해져요</summary><ul>
      <li><b>게임마다 1등 기준이 달라요.</b> 점수가 높을수록 1등인 게임도, 빨리 깰수록 1등인 게임도 있어요. 두 가지를 차례로 보는 게임도 있어요 (예: 먼저 깼는지 → 같으면 시간이 짧은 사람).</li>
      ${S.feat.rankDup ? `<li><b>같은 사람의 기록도 여러 개 보여요.</b> 지금은 관리자가 '한 사람 여러 기록 보이기'를 켜 두었어요.</li>` : `<li><b>한 사람은 가장 좋은 기록 하나만 보여요.</b> 닉네임을 바꿔서 다시 해도, 같은 사람(입장한 학번·이름)이면 가장 좋은 기록 하나만 올라가요.</li>`}
      <li><b>닉네임은 겹쳐도 되고, 비워 두면 '익명'이에요.</b> 같은 닉네임이 여러 개 보이면 서로 다른 사람이에요.</li>
      <li><b>랭킹에 안 보이는 기록도 모두 저장돼요.</b> 이미 1~3등에 들어 있다면, 그보다 낮은 다음 기록은 랭킹에 따로 보이지 않을 뿐 닉네임·등수와 함께 그대로 남아요.</li>
      <li><b>같은 점수면 먼저 기록한 사람이 위예요.</b> 그래서 같은 등수는 없어요.</li></ul></details>
    ${!S.feat.rankOn ? `<p class="note warn">${icon("eye")}<span>지금은 방문자에게 랭킹이 보이지 않아요. 관리자라서 미리 보고 있어요. (관리자 → 랭킹·좌석에서 켜요)</span></p>` : S.feat.rankHide ? `<p class="note warn">${icon("eyeoff")}<span>지금은 랭킹을 숨겨 두었어요. 관리자라서 미리 보고 있어요. 전광판에도 가려져 있어요. (관리자 → 홈 → 공개 · 숨기기)</span></p>` : ""}
    ${list.length ? `<div class="rk-grid">${list.map(cardHtml).join("")}</div>` : `<div class="empty"><div class="em-art">${icon("pad")}</div><h3>아직 공개된 게임이 없어요</h3><p>게임이 공개되면 여기에 랭킹이 생겨요.</p></div>`}
  </div></main>` + footer();
  if (ctx.armIdle) ctx.armIdle();
}

/* ---------- 전광판 ---------- */
function renderTv(app, ctx, list, state, unsubs, hid) {
  const { isAdmin } = ctx, dev = !isAdmin() && ctx.S.role.kind === "dev"; // 16차: 부원(개발자) 계정으로 띄워도 입장 코드가 보인다
  document.body.classList.add("tv-on");
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const still = reduced();
  app.innerHTML = `<main class="tv${still ? " still" : ""}" id="main" aria-label="실시간 랭킹 전광판">
    <header class="tv-top">
      <span class="logo">${LOGO_MARK}<span>하이브리드 게임 포털</span></span>
      <h1>${icon("podium")}실시간 랭킹</h1>
      <span class="grow"></span>
      <span class="tv-free" data-free hidden></span>
      ${isAdmin() || dev ? `<span class="tv-code" data-code hidden><span class="tv-code-k">입장 코드</span><span data-lc></span></span>` : ""}
      ${isAdmin() || dev ? "" : `<button type="button" class="tv-code tv-login" data-act="login"><span class="tv-code-k">입장 코드</span><small>개발자 로그인하면 보여요</small></button>`}
      <span class="tv-clock num" data-clock></span>
      <span class="tv-tools"><button class="btn sm" data-snd aria-pressed="false">${icon("mute")}<span>소리 꺼짐</span></button><button class="btn sm" data-fs>${icon("expand")}<span>전체 화면</span></button><button class="btn sm" data-lock>${icon("lock")}<span>터치 잠금</span></button><a class="btn sm ghost" href="#/rank">${icon("close")}<span>나가기</span></a></span>
    </header>
    <div class="tv-stage">${hid ? `<div class="tv-empty tv-hid">${icon("sparkle")}<p><b>랭킹 공개를 기다리는 중!</b><br>지금도 기록은 쌓이고 있어요. 곧 한꺼번에 공개돼요.</p></div>` : list.length ? Array.from({ length: pages }, (_, p) => `<section class="tv-page${p === 0 ? " on" : ""}" data-page="${p}" aria-hidden="${p !== 0}">${list.slice(p * PAGE, p * PAGE + PAGE).map((g, i) => cardHtml(g, i, true)).join("")}</section>`).join("")
      : `<div class="tv-empty">${icon("pad")}<p>게임이 공개되면 여기에 랭킹이 나와요</p></div>`}</div>
    <footer class="tv-band">
      <span class="tv-kc" data-kc hidden></span>
      <span class="tv-crawl" aria-hidden="true"><span class="tv-crawl-in" data-crawl></span></span>
      ${pages > 1 ? `<span class="tv-dots" aria-hidden="true">${Array.from({ length: pages }, (_, p) => `<i class="${p === 0 ? "on" : ""}"></i>`).join("")}</span>` : ""}
    </footer>
    <div class="tv-cut" data-cut role="status" aria-live="assertive" hidden></div>
    <div class="tv-lock" data-lockl hidden><button type="button" class="tv-unlock" data-unlock aria-label="터치 잠금 풀기: 3초 동안 길게 누르세요"><svg class="ul-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19"/><circle class="ul-p" cx="22" cy="22" r="19" pathLength="100"/></svg>${icon("lock")}<span>잠김 · 3초 길게 눌러 풀기</span></button></div>
  </main>`;
  const root = $(".tv", app);
  const V = { live: null, free: null };
  const timers = [];
  state.cleanup.push(() => timers.forEach((t) => clearInterval(t)));

  // 시계
  const clk = $("[data-clock]", root), fmt = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit" });
  const tick = () => { if (document.contains(clk)) clk.textContent = fmt.format(new Date()); };
  tick();
  // 관리자 계정으로 띄운 경우 입장 코드도 같이 보여 준다
  // 5분마다 바뀌는 설정이면 남은 시간 고리도 함께 보이고, 이 화면이 코드를 바꾼다
  if (isAdmin()) { $("[data-code]", root).hidden = false; state.cleanup.push(mountLabCode($("[data-lc]", root))); }
  if (dev) {
    let told = false; $("[data-code]", root).hidden = false;
    state.cleanup.push(mountLabCode($("[data-lc]", root), { dev: true, onErr: () => { if (!told) { told = true; toast("입장 코드를 불러오지 못했어요. 기획자에게 알려 주세요.", true); } } }));
  }

  /* 4등부터 흐르기: 기둥마다 넘치는 만큼만 일정한 속도로 내려갔다가 4등으로 돌아온다 */
  const restOf = (card) => {
    const win = $(".tv-rest-win", card), inner = $(".tv-rest-in", card);
    if (!win || !inner) return null;
    const over = Math.max(0, inner.scrollHeight - win.clientHeight);
    const run = over > 4 ? (over / REST.speed) * 1000 : 0;
    return { inner, over, cycle: run ? REST.head + run + REST.tail + REST.back : 0, run };
  };
  const pageCards = () => $$(`.tv-page[data-page="${cur}"] .rk-card`, root);
  // 이 쪽을 보여 줄 시간: 가장 긴 기둥이 한 바퀴 도는 시간 (너무 길면 최대 시간에서 멈추고 넘어간다)
  const pageMs = () => Math.min(PAGE_MAX, Math.max(PAGE_MIN, ...pageCards().map((c) => (restOf(c) || {}).cycle || 0)));
  let shownAt = Date.now();
  const scrollStep = () => {
    const t = Date.now() - shownAt;
    pageCards().forEach((c) => {
      const r = restOf(c);
      if (!r) return;
      let y = 0;
      if (r.cycle && !still && !cutOn) {
        const k = t % r.cycle;
        y = k < REST.head ? 0 : k < REST.head + r.run ? ((k - REST.head) / r.run) * r.over : k < REST.head + r.run + REST.tail ? r.over : 0;
      }
      r.inner.style.transform = y ? `translateY(${-y.toFixed(1)}px)` : "";
      c.classList.toggle("flows", !!r.cycle);
    });
  };
  let raf = 0;
  const loop = () => { scrollStep(); raf = requestAnimationFrame(loop); };
  if (!still) raf = requestAnimationFrame(loop);
  state.cleanup.push(() => cancelAnimationFrame(raf));

  // 페이지 넘기기 (축하 화면 중에는 멈춤)
  let cur = 0, cutOn = false;
  const show = (p) => {
    cur = (p + pages) % pages;
    shownAt = Date.now();
    $$(".tv-page", root).forEach((el, k) => { el.classList.toggle("on", k === cur); el.setAttribute("aria-hidden", String(k !== cur)); });
    $$(".tv-dots i", root).forEach((el, k) => el.classList.toggle("on", k === cur));
    $$(".tv-rest-in", root).forEach((el) => { el.style.transform = ""; });
    if (still) scrollStep();
  };
  timers.push(setInterval(() => { tick(); if (still) scrollStep(); if (pages > 1 && !cutOn && Date.now() - shownAt >= pageMs()) show(cur + 1); }, 250));

  /* ----- 아래 띠: 키캡 남은 수(고정) + 흐르는 안내 ----- */
  const crawl = $("[data-crawl]", root), kc = $("[data-kc]", root);
  let crawlText = "", pendingText = "";
  const bootUntil = Date.now() + 8000; // 처음 몇 초는 데이터가 들어오는 대로 바로 바꾼다
  const messages = () => {
    const out = [];
    const live = V.live;
    (live && live.ticker ? live.ticker.split("\n").map((s) => s.trim()).filter(Boolean).map((s) => oldStampLine(s) ? SNACK_RULE : s) : ["이어폰을 끼고 게임 한 판 → 별점과 짧은 평가 남기기 → 앞문으로 나가기", SNACK_RULE, "뒤쪽 25·26번 사진관에서 네 컷 스티커 사진도 찍어 가세요"]).forEach((s) => out.push(s));
    if (live && live.keycapTotal) out.push(live.keycapLeft ? `키캡 ${live.keycapLeft}개 남았어요` : STAMP.keycapNote);
    if (V.free != null) out.push(V.free ? `지금 빈자리 ${V.free}개` : "지금은 자리가 꽉 찼어요. 뒷문에서 조금만 기다려 주세요");
    const empty = list.filter((g) => state[g.id] && state[g.id].top && !state[g.id].top.length).map((g) => g.title);
    if (empty.length) out.push(`아직 1등이 없는 게임: ${empty.slice(0, 4).join(", ")}${empty.length > 4 ? " 등" : ""} — 지금 하면 바로 1등!`);
    const makers = [...new Set(list.map((g) => g.devName).filter(Boolean))];
    if (makers.length) out.push(`게임 만든 사람: ${makers.join(" · ")}`);
    out.push("2026 숭신고등학교 하이브리드 동아리");
    return out.map(esc).join(`<i class="sep" aria-hidden="true">✦</i>`);
  };
  const setCrawl = (html) => {
    crawlText = html;
    crawl.innerHTML = `<span>${html}</span><span>${html}</span>`; // 두 번 이어 붙여 끊김 없이 돈다
    requestAnimationFrame(() => {
      const w = crawl.firstElementChild ? crawl.firstElementChild.getBoundingClientRect().width : 0;
      crawl.style.setProperty("--crawl-s", Math.max(12, Math.round(w / PX_PER_S)) + "s");
      crawl.classList.remove("run"); void crawl.offsetWidth; if (!still) crawl.classList.add("run");
    });
  };
  // 글이 바뀌면 한 바퀴가 끝날 때 바꾼다 (중간에 튀지 않게)
  const updateBand = () => {
    const live = V.live;
    if (live && live.keycapTotal) { kc.hidden = false; kc.classList.toggle("out", !live.keycapLeft); kc.innerHTML = live.keycapLeft ? `${icon("key")}<span>키캡 <b class="num">${live.keycapLeft}</b><small>/${live.keycapTotal}</small></span>` : `${icon("key")}<span>키캡 소진</span>`; }
    else kc.hidden = true;
    const fr = $("[data-free]", root);
    if (V.free != null) { fr.hidden = false; fr.innerHTML = `${icon("seat")}빈자리 <b class="num">${V.free}</b>`; }
    const t = messages();
    if (!crawlText || still || Date.now() < bootUntil) { if (t !== crawlText) setCrawl(t); pendingText = ""; } else if (t !== crawlText) pendingText = t;
  };
  crawl.addEventListener("animationiteration", () => { if (pendingText) { const t = pendingText; pendingText = ""; setCrawl(t); } });
  state.onTop = () => { clearTimeout(state.topT); state.topT = setTimeout(updateBand, 800); };
  updateBand();

  /* ----- 축하 화면: 차례대로, 같은 게임은 하나로 합치고, 여러 개 밀리면 짧게 ----- */
  // 밀려 있을 때: 랭커 연출은 정보가 다 보일 때까지(4.8초), 나머지는 2.5초
  const cutEl = $("[data-cut]", root), Q = [], BURST = 2500, BURST_REC = 4800;
  let cutT = 0, cutStart = 0, cutEnd = 0, cutEv = null, stopCine = null;
  const burstOf = (ev) => ev && ev.kind === "record" && !still ? BURST_REC : BURST;
  const enqueue = (ev) => {
    if (ev.kind === "record") {
      const i = Q.findIndex((e) => e.kind === "record" && e.g.id === ev.g.id);
      if (i >= 0) { if (ev.x.rank <= Q[i].x.rank) Q[i] = ev; return; }
    }
    Q.push(ev);
    if (!cutOn) return nextCut();
    // 기다리는 축하가 생기면 지금 것은 짧게 (마지막 것만 끝까지 보여 준다)
    const end = Math.max(cutStart + burstOf(cutEv), Date.now() + 300);
    if (end < cutEnd) { clearTimeout(cutT); cutEnd = end; cutT = setTimeout(nextCut, end - Date.now()); }
  };
  // 꽃가루(계속 내림) + 가운데에서 퍼지는 꽃잎(바닥에 닿기 전에 사라짐)
  const confetti = () => still ? "" : `<span class="cf" aria-hidden="true">${Array.from({ length: 44 }, (_, i) => `<i class="k${i % 3}" style="--x:${(i * 37 + 11) % 100};--d:${((i * 53) % 23) / 10};--t:${3.6 + ((i * 29) % 15) / 10};--r:${(i * 71) % 360}deg;--w:${(i * 13) % 5 - 2}"></i>`).join("")}</span>`
    + `<span class="petals" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<i style="--a:${(i * 360 / 26 + (i % 2) * 7).toFixed(1)}deg;--dist:${44 + ((i * 17) % 15)}vmin;--dl:${((i * 7) % 5) * 40}ms;--sz:${1.4 + ((i * 11) % 7) / 10}"></i>`).join("")}</span>`;
  const cutHtml = (ev) => {
    if (ev.kind === "record" && !still) {
      // 큰 연출(cine.js)이 그림을 맡고, 여기는 화면 읽기 프로그램용 한 줄만
      const { g, x } = ev;
      return `<p class="sr">새 랭커! ${esc(g.title)} ${x.rank}등, ${esc(x.nick || "익명")}, ${esc(runText(x, g.scoreRule))}${x.seat ? `, ${x.seat}번 자리` : ""}</p>`;
    }
    if (ev.kind === "record") {
      const { g, x } = ev, rule = g.scoreRule;
      return `${confetti()}<div class="cut-card ring r${x.rank}"><span class="cut-badge">${icon("sparkle")}새 기록!</span>
        <span class="cut-medal num" aria-hidden="true">${icon("medal")}<b>${x.rank}</b></span>
        <img class="cut-ic" src="${safeImg(g.icon)}" alt="" width="120" height="120">
        <h2>${esc(g.title)} <em>${x.rank}등</em></h2>
        <p class="cut-who"><b>${esc(x.nick || "익명")}</b><span class="num">${esc(runText(x, rule))}</span>${x.seat ? `<span class="cut-seat">${x.seat}번 자리</span>` : ""}</p></div>`;
    }
    if (ev.kind === "keycap") return `${confetti()}<div class="cut-card ring kc"><span class="cut-badge">${icon("sparkle")}도장판 완성!</span><span class="cut-medal" aria-hidden="true">${icon("key")}</span><h2>키캡을 받았어요!</h2><p class="cut-who"><span>남은 키캡 <b class="num">${ev.n}</b>개</span></p></div>`;
    if (ev.kind === "soldout") return `${confetti()}<div class="cut-card kc out"><span class="cut-badge">${icon("sparkle")}마지막 키캡!</span><span class="cut-medal" aria-hidden="true">${icon("key")}</span><h2>키캡이 모두 나갔어요</h2><p class="cut-who"><span>${esc(STAMP.keycapNote)}</span></p></div>`;
    return `${confetti()}<div class="cut-card test"><span class="cut-badge">${icon("check")}시험</span><span class="cut-medal" aria-hidden="true">${icon("tv")}</span><h2>전광판이 잘 연결됐어요</h2><p class="cut-who"><span>운영 화면에서 보낸 시험 축하 화면이에요</span></p></div>`;
  };
  function nextCut() {
    clearTimeout(cutT);
    if (stopCine) { stopCine(); stopCine = null; }
    const ev = Q.shift(); cutEv = ev || null;
    if (!ev) { cutOn = false; cutEl.classList.remove("in", "cine-on"); cutEl.classList.add("leave"); cutT = setTimeout(() => { cutEl.hidden = true; cutEl.classList.remove("leave"); }, still ? 0 : 420); shownAt = Date.now(); return; }
    cutOn = true;
    const cine = ev.kind === "record" && !still;
    const dur = Q.length ? burstOf(ev) : cine ? RANK_LEN[Math.min(3, ev.x.rank)] || 6000 : ev.kind === "record" ? (ev.x.rank === 1 ? 6000 : 4000) : ev.kind === "soldout" ? 6000 : 4500;
    cutStart = Date.now(); cutEnd = cutStart + dur;
    cutEl.hidden = false; cutEl.classList.remove("leave", "in", "cine-on"); cutEl.innerHTML = cutHtml(ev); void cutEl.offsetWidth; cutEl.classList.add("in");
    if (cine) {
      const { g, x } = ev;
      cutEl.classList.add("cine-on");
      stopCine = rankerCut(cutEl, { icon: safeImg(g.icon), title: esc(g.title), rank: x.rank, nick: esc(x.nick || "익명"), score: esc(runText(x, g.scoreRule)), seat: x.seat | 0 }, sound);
    }
    if (ev.kind === "record") {
      // 축하 화면 뒤에는 그 게임이 있는 쪽을 보여 주고 카드를 반짝
      const idx = Math.max(0, Math.floor(list.findIndex((y) => y.id === ev.g.id) / PAGE));
      if (pages > 1) show(idx);
      $$(`[data-rk="${CSS.escape(ev.g.id)}"]`, root).forEach((c) => { c.classList.remove("flash"); void c.offsetWidth; c.classList.add("flash"); });
    }
    chime(ev);
    cutT = setTimeout(nextCut, dur);
  }
  state.announce = (g, x) => enqueue({ kind: "record", g, x });
  state.cleanup.push(() => { clearTimeout(cutT); if (stopCine) { stopCine(); stopCine = null; } });

  /* ----- 소리 (기본은 꺼짐: 컴퓨터실 음악과 겹치지 않게). 켜면 1~3등 팡파르 ----- */
  let sound = false;
  try { sound = localStorage.getItem("ks-tv-sound") === "1"; } catch (e) {}
  const sndBtn = $("[data-snd]", root);
  const paintSnd = () => { sndBtn.setAttribute("aria-pressed", String(sound)); sndBtn.innerHTML = `${icon(sound ? "volume" : "mute")}<span>${sound ? "소리 켜짐" : "소리 꺼짐"}</span>`; };
  paintSnd();
  sndBtn.addEventListener("click", () => {
    sound = !sound; try { localStorage.setItem("ks-tv-sound", sound ? "1" : "0"); } catch (e) {}
    paintSnd(); if (sound) chime({ kind: "test" });
  });
  function chime(ev) {
    if (!sound) return;
    if (ev.kind === "record" && !still) return; // 랭커 연출은 cine.js가 음악까지 맡는다
    const name = ev.kind === "record" ? "fanfare" + Math.min(3, ev.x.rank) : ev.kind === "keycap" ? "keycap" : ev.kind === "soldout" ? "soldout" : "test";
    SFX.play(name, null, true);
  }

  /* ----- 실시간 데이터: 전광판 설정(키캡·띠 문구·축하 신호) · 빈자리 ----- */
  let firstLive = true, lastCut = 0;
  unsubs.push(ops.watchLive((x) => {
    V.live = x;
    const c = x.cut, at = c && ms(c.at);
    if (c && at && at > lastCut) { if (!firstLive) enqueue({ kind: c.kind, n: c.n | 0 }); lastCut = at; }
    firstLive = false;
    updateBand();
  }));
  try {
    // 12차: 좌석 연결을 쓰지 않아서 빈자리 수는 보여 주지 않아요
  } catch (e) {}

  /* ----- 화면 꺼짐 막기 · 기기 점검 신호 ----- */
  let lock = null;
  const wake = async () => { try { if (navigator.wakeLock && document.visibilityState === "visible") lock = await navigator.wakeLock.request("screen"); } catch (e) {} };
  const onVis = () => { if (document.visibilityState === "visible") { wake(); ops.ping("tv").catch(() => {}); } };
  wake(); document.addEventListener("visibilitychange", onVis);
  ops.ping("tv").catch(() => {});
  // 관리자 계정 전광판(컴퓨터실 TV)은 tv, 운영 기기로 띄운 바깥 터치스크린은 kiosk로 신호를 남긴다
  timers.push(setInterval(() => { if (!document.hidden) ops.ping(isAdmin() || dev ? "tv" : "kiosk").catch(() => {}); }, 60000));
  state.cleanup.push(() => { document.removeEventListener("visibilitychange", onVis); try { if (lock) lock.release(); } catch (e) {} });

  /* ----- 터치 잠금: 터치스크린을 아무나 건드려도 화면이 바뀌지 않게. 전체 화면 위를 투명한 막이 덮고,
     왼쪽 아래 자물쇠를 3초 동안 길게 눌러야 풀린다. 새로 고침해도 잠긴 채로 시작 ----- */
  const lockL = $("[data-lockl]", root), unl = $("[data-unlock]", root), HOLD = 3000;
  let holdT = 0;
  const setLock = (on) => {
    lockL.hidden = !on; document.body.classList.toggle("tv-locked", on);
    try { localStorage.setItem("ks-tv-lock", on ? "1" : "0"); } catch (e) {}
  };
  const stopHold = () => { clearTimeout(holdT); holdT = 0; unl.classList.remove("hold"); };
  $("[data-lock]", root).addEventListener("click", () => { setLock(true); toast("터치 잠금을 켰어요. 왼쪽 아래 자물쇠를 3초 동안 누르면 풀려요"); });
  unl.addEventListener("pointerdown", (e) => {
    e.preventDefault(); stopHold(); unl.classList.add("hold");
    try { unl.setPointerCapture(e.pointerId); } catch (x) {}
    holdT = setTimeout(() => { stopHold(); setLock(false); toast("터치 잠금을 풀었어요"); }, HOLD);
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((ev) => unl.addEventListener(ev, stopHold));
  // 잠긴 동안: 막 위에서 일어나는 누르기·끌기·확대·오른쪽 버튼을 모두 무시
  ["pointerdown", "touchstart", "touchmove", "wheel", "contextmenu", "dblclick", "gesturestart"].forEach((ev) => lockL.addEventListener(ev, (e) => { if (e.target.closest && e.target.closest("[data-unlock]") && ev !== "contextmenu") return; e.preventDefault(); e.stopPropagation(); }, { passive: false }));
  unl.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") e.preventDefault(); });
  try { if (localStorage.getItem("ks-tv-lock") === "1") setLock(true); } catch (e) {}
  state.cleanup.push(() => { stopHold(); document.body.classList.remove("tv-locked"); });

  // 전체 화면: 한 번 누르면 켜지고, 한 번 더 누르면 꺼진다
  const fsBtn = $("[data-fs]", root);
  const fsPaint = () => { if (!document.contains(fsBtn)) return; const on = !!document.fullscreenElement; fsBtn.innerHTML = `${icon(on ? "shrink" : "expand")}<span>${on ? "전체 화면 끄기" : "전체 화면"}</span>`; fsBtn.setAttribute("aria-pressed", on); };
  fsPaint();
  document.addEventListener("fullscreenchange", fsPaint);
  state.cleanup.push(() => document.removeEventListener("fullscreenchange", fsPaint));
  fsBtn.addEventListener("click", () => {
    const no = () => toast("이 기기에서는 전체 화면을 쓸 수 없어요", true);
    try {
      if (document.fullscreenElement) { const p = document.exitFullscreen && document.exitFullscreen(); if (p && p.catch) p.catch(() => {}); return; }
      const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      if (!p) no(); else if (p.catch) p.catch(no);
    } catch (e) { no(); }
  });
  const onKey = (e) => {
    if (document.body.classList.contains("tv-locked")) return;
    if (e.key === "Escape" && !document.fullscreenElement) location.hash = "#/rank";
    if (e.key === "ArrowRight") show(cur + 1);
    if (e.key === "ArrowLeft") show(cur - 1);
  };
  document.addEventListener("keydown", onKey);
  state.cleanup.push(() => document.removeEventListener("keydown", onKey));
}
