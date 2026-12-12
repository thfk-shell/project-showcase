/* 관리자: 홈(상태·단계·할 일·입장 코드) · 검토 · 게임 · 개발자 · 홍보판 · 한줄평 · 데이터 */
import { $, $$, esc, safeImg, icon, LIMITS, BUDGET, PLAY_TIME, DEFAULT_RULES, toKstInput, fromKstInput, avg, nf, when, scoreText, toast, openDialog, confirmBox, copyText, busy, db, TS, DEL, media, shrinkUrl, scanHtml, mountGame, downloadCSV } from "./lib.js";
const SITE_URL = "https://thfk-shell.github.io/project-showcase/2026/hybrid-game-portal/";

const TABS = [["ops", "홈", "home"], ["review", "검토", "check"], ["games", "게임", "pad"], ["devs", "개발자", "users"], ["ads", "홍보판", "megaphone"], ["reviews", "한줄평", "message"], ["data", "데이터", "download"]];
const TAB_HINT = {
  ops: "지금 상태를 확인하고, 발표회 단계를 바꾸고, 입장 코드와 문구를 관리해요.",
  review: "개발자가 검토를 요청한 게임이에요. 직접 해 보고 공개하거나, 메모와 함께 돌려보내요.",
  games: "모든 게임을 관리해요. 공개 중지·다시 공개·대신 고치기·삭제를 할 수 있어요.",
  devs: "누가 개발자 스튜디오를 쓸 수 있는지 관리해요. 주제 선정 명단 학생은 자동이에요.",
  ads: "홈 화면 홍보판에 게임 홍보 카드와 함께 나올 이미지예요.",
  reviews: "최근 한줄평이에요. 심한 말은 '숨기기'로 가릴 수 있어요.",
  data: "발표회가 끝나면 선생님께 드릴 평가 데이터를 내려받아요."
};
const FP = (...a) => new firebase.firestore.FieldPath(...a);
const LOCK_DEFAULT = new Date("2026-12-29T00:00:00+09:00");
let C = null;

export function render(app, ctx) {
  const { S, r, header, footer } = ctx;
  S.onCfg = null;
  if (S.role.kind !== "admin") {
    app.innerHTML = header() + `<main class="console" id="main"><div class="wrap"><div class="gate-card card" style="margin:40px auto"><div class="maint-art">${icon("shield")}</div><h1>관리자 전용</h1><p>관리자 계정으로 로그인해 주세요.</p><div class="row-acts" style="justify-content:center"><button class="btn primary" data-act="login">${icon("login")}관리자 로그인</button></div></div></div></main>` + footer();
    return;
  }
  const tab = TABS.some((t) => t[0] === r.b) ? r.b : "ops";
  C = { S, ctx, tab };
  app.innerHTML = header() + `<main class="console" id="main"><div class="wrap">
    <div class="console-head"><div><h1>관리자</h1><p>${esc(TAB_HINT[tab])}</p></div></div>
    <nav class="tabs" aria-label="관리 메뉴">${TABS.map(([k, l, ic]) => `<a href="#/admin/${k}" ${k === tab ? 'aria-current="page"' : ""}>${icon(ic)}${l}${k === "review" ? '<span class="cnt" data-rq hidden></span>' : ""}</a>`).join("")}</nav>
    <div data-tab></div></div></main>` + footer();
  reviewCount();
  ({ ops, review, games, devs, ads, reviews, data })[tab]($("[data-tab]"));
}
async function reviewCount() {
  try { const qs = await db.collection("portal_games").where("status", "==", "review").get(); const b = $("[data-rq]"); if (b && qs.size) { b.textContent = qs.size; b.hidden = false; } } catch (e) {}
}
const fail = (box, e) => { box.innerHTML = `<p class="note danger">${icon("alert")}<span>불러오지 못했어요 (${esc((e && e.code) || "오류")}). 보안 규칙이 게시됐는지, 인터넷이 연결됐는지 확인해 주세요.</span></p>`; };
function code4() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(1000 + (a[0] % 9000)); }

/* ---------- 홈: 지금 상태 · 발표회 단계 · 할 일 · 입장 코드 · 문구 설정 ---------- */
const PHASES = [
  { k: "prep", n: 1, t: "준비 중", when: "공개 전", ic: "wrench", cfg: { siteOpen: false, playMode: "dev" }, see: ["모두에게 '서버 점검 중' 화면이 보여요", "관리자만 들어올 수 있어요"] },
  { k: "promo", n: 2, t: "홍보 기간", when: "지금 ~ 12월 29일", ic: "megaphone", cfg: { siteOpen: true, playMode: "dev" }, see: ["누구나 게임을 구경해요", "플레이는 개발자만 (방문자는 안내 문구)"] },
  { k: "day", n: 3, t: "발표회 당일", when: "12월 30일", ic: "monitor", cfg: { siteOpen: true, playMode: "lab" }, see: ["학번·이름·입장 코드로 입장해요", "별점을 남기면 다음 사람 차례"] },
  { k: "open", n: 4, t: "모두에게 공개", when: "발표회 뒤", ic: "users", cfg: { siteOpen: true, playMode: "all" }, see: ["입장 없이 누구나 플레이해요", "별점·한줄평도 누구나 남겨요"] }
];
const phaseOf = (c) => (!c.siteOpen ? "prep" : c.playMode === "lab" ? "day" : c.playMode === "all" ? "open" : "promo");
function recommendedPhase() { const d = toKstInput(new Date()).slice(0, 10); return d < "2026-12-30" ? "promo" : d === "2026-12-30" ? "day" : "open"; }
function dday(dt) {
  const ms = dt.getTime() - Date.now();
  if (ms <= 0) return "마감됨";
  const days = Math.floor(ms / 86400000);
  return days >= 1 ? `D-${days}` : `${Math.max(1, Math.floor(ms / 3600000))}시간 남음`;
}
async function ops(box) {
  box.innerHTML = `<div class="card panel"><p>불러오는 중…</p></div>`;
  let cfg, priv, docs;
  try {
    const [c1, p1, cat, st, ad] = await Promise.all(["portal/config", "portal/private", "portal/catalog", "portal/stats", "portal/ads"].map((p) => db.doc(p).get()));
    cfg = c1.exists ? c1.data() : null; priv = p1.exists ? p1.data() : null; docs = { config: c1.exists, private: p1.exists, catalog: cat.exists, stats: st.exists, ads: ad.exists };
  } catch (e) { return fail(box, e); }
  const missingDocs = Object.keys(docs).filter((k) => !docs[k]);
  if (missingDocs.length) {
    box.innerHTML = `<div class="card panel"><h2>${icon("wrench")}처음 설정</h2><p>포털에 필요한 기본 설정이 아직 없어요 (${esc(missingDocs.join(", "))}). 아래 버튼을 누르면 '점검 중' 상태로 만들어져요.</p>
      <button class="btn primary" data-init>${icon("sparkle")}기본 설정 만들기</button></div>`;
    $("[data-init]", box).addEventListener("click", async (e) => {
      busy(e.currentTarget, true, "만드는 중…");
      try {
        const b = db.batch();
        if (!docs.config) b.set(db.doc("portal/config"), { siteOpen: false, playMode: "dev", lockMessage: "발표회 날(12월 30일) 컴퓨터실에 와서 플레이해 주세요!", devLockAt: firebase.firestore.Timestamp.fromDate(LOCK_DEFAULT), rulesText: DEFAULT_RULES, updatedAt: TS() });
        if (!docs.private) b.set(db.doc("portal/private"), { labCode: code4(), guestCode: "01010" });
        if (!docs.catalog) b.set(db.doc("portal/catalog"), { games: {} });
        if (!docs.stats) b.set(db.doc("portal/stats"), {});
        if (!docs.ads) b.set(db.doc("portal/ads"), { items: [] });
        await b.commit(); toast("기본 설정을 만들었어요"); ops(box);
      } catch (err) { busy(e.currentTarget, false); toast("만들지 못했어요. 보안 규칙을 먼저 게시해 주세요.", true); }
    });
    return;
  }
  const lock = cfg.devLockAt && cfg.devLockAt.toDate ? cfg.devLockAt.toDate() : LOCK_DEFAULT;
  box.innerHTML = `<div data-top></div>
    <div class="ad-grid">
      <div class="card panel"><h2>${icon("check")}할 일</h2><ul class="todo-list" data-todo><li class="skel" style="height:56px"></li><li class="skel" style="height:56px"></li></ul></div>
      <div class="ad-col"><div class="card panel code-card"><h2>${icon("shield")}입장 코드 <small>발표회 당일에 써요</small></h2>
        <p>컴퓨터실 큰 화면에만 띄워 주세요. 학생은 학번·이름과 이 코드를 넣고 입장해요.</p>
        <div class="code-big num" data-code>${esc(priv.labCode || "----")}</div>
        <div class="row-acts"><button type="button" class="btn primary" data-show-code>${icon("expand")}크게 띄우기</button><button type="button" class="btn" data-newcode>${icon("refresh")}새 코드로 바꾸기</button></div>
        <details class="mini-set"><summary>선생님 게스트 코드 <b class="num" data-guest-now>${esc(priv.guestCode || "01010")}</b> <span>바꾸기</span></summary>
          <form class="row-acts" data-guest novalidate><input class="input num" name="guestCode" value="${esc(priv.guestCode || "01010")}" maxlength="5" inputmode="numeric" autocomplete="off" aria-label="게스트 코드" style="max-width:140px"><button class="btn sm" type="submit">${icon("check")}저장</button></form>
          <p class="mini-hint">선생님은 입장 화면의 학번 칸에 이 번호를 넣어요. 선생님 별점은 평가 데이터에서 빠져요.</p></details>
      </div>
      <div class="card panel qr-card"><h2>${icon("megaphone")}홍보용 QR 코드 <small>홍보지·포스터에 넣어요</small></h2>
        <div class="qr-row"><img class="qr-img" src="assets/qr.png" alt="게임 포털 주소 QR 코드" width="112" height="112">
          <div><p>휴대폰 카메라로 찍으면 이 포털 첫 화면이 열려요.</p>
          <div class="row-acts"><a class="btn" href="assets/qr.png" download="하이브리드-게임포털-QR.png">${icon("download")}QR 내려받기</a><button type="button" class="btn ghost" data-copy-url>${icon("copy")}주소 복사</button></div></div></div>
      </div></div>
    </div>
    <form class="card panel set-form" data-f novalidate>
      <h2>${icon("edit")}문구와 마감</h2><p>고친 뒤 화면 아래 <b>저장</b>을 눌러야 반영돼요.</p>
      <fieldset class="set-sec"><legend>첫 화면 환영 문구</legend>
        <label class="field"><span>큰 제목 <small>비워 두면 기본 문구 · 최대 ${LIMITS.welcome}자</small></span><input class="input" name="welcome" maxlength="${LIMITS.welcome}" value="${esc(cfg.welcome || "")}" placeholder="우리가 만든 게임, 지금 플레이!" autocomplete="off"></label>
        <label class="field"><span>작은 설명 <small>최대 ${LIMITS.welcomeSub}자</small></span><input class="input" name="welcomeSub" maxlength="${LIMITS.welcomeSub}" value="${esc(cfg.welcomeSub || "")}" placeholder="동아리 부원들이 AI와 함께 직접 만든 웹게임을 한곳에 모았어요." autocomplete="off"></label></fieldset>
      <fieldset class="set-sec"><legend>안내 문구</legend>
        <label class="field"><span>플레이가 막혔을 때 문구 <small>'홍보 기간'에 방문자가 플레이를 누르면 보여요</small></span><input class="input" name="lockMessage" maxlength="${LIMITS.lockMessage}" value="${esc(cfg.lockMessage || "")}" autocomplete="off"></label>
        <label class="field"><span>컴퓨터실 이용 규칙 <small>'발표회 당일'에 화면 아래 알림창으로 떠요 · 한 줄에 하나씩, 최대 5줄</small></span><textarea class="textarea" name="rulesText" maxlength="${LIMITS.rulesText}" rows="4">${esc(cfg.rulesText || DEFAULT_RULES)}</textarea></label></fieldset>
      <fieldset class="set-sec" id="deadline"><legend>개발자 수정 마감 <span class="chip" data-dday>${esc(dday(lock))}</span></legend>
        <label class="field" style="max-width:320px"><span>이 시각부터 개발자는 게임을 고칠 수 없어요 (한국 시간)</span><input class="input" type="datetime-local" name="devLockAt" value="${toKstInput(lock)}"></label></fieldset>
      <div class="savebar" data-savebar hidden><span>${icon("alert")}저장하지 않은 변경이 있어요</span><span class="grow"></span><button type="button" class="btn ghost" data-undo>되돌리기</button><button class="btn primary" type="submit">${icon("check")}저장</button></div>
    </form>
    <details class="card panel guide"><summary>${icon("book")}처음이라면: 관리자 화면 쓰는 순서</summary>
      <ol>
        <li><b>개발자 등록</b>은 따로 안 해도 돼요. 주제 선정 명단 학생은 자동이에요. 명단에 없는 학생만 '개발자' 탭에서 붙여 넣어요.</li>
        <li>개발자가 검토를 요청하면 '할 일'에 숫자가 떠요. <b>검토</b> 탭에서 직접 해 보고 '공개하기'를 눌러요.</li>
        <li>사이트를 열 때는 위 <b>발표회 단계</b>에서 '홍보 기간'을 눌러요. 누구나 구경만 할 수 있어요.</li>
        <li>발표회 날 아침 '발표회 당일'을 누르고, <b>입장 코드 → 크게 띄우기</b>로 컴퓨터실 화면에 띄워요.</li>
        <li>끝나면 <b>데이터</b> 탭에서 평가 데이터를 내려받아 선생님께 드리고, 원하면 '모두에게 공개'로 바꿔요.</li>
      </ol></details>`;
  const top = $("[data-top]", box), f = $("[data-f]", box);
  let cur = { siteOpen: !!cfg.siteOpen, playMode: cfg.playMode || "dev" };
  const drawTop = () => {
    const ph = phaseOf(cur), rec = recommendedPhase(), P = PHASES.find((p) => p.k === ph);
    top.innerHTML = `<section class="ad-now card t-${ph}"><span class="ad-now-ic">${icon(P.ic)}</span>
        <div><span class="ad-k">지금 방문자에게 보이는 모습</span><h2>${P.n}단계 · ${esc(P.t)}</h2><p>${P.see.map(esc).join(" · ")}</p></div>
        <a class="btn" href="#/" target="_blank" rel="noopener">${icon("eye")}방문자 화면 열기</a></section>
      <h2 class="st-h">${icon("bolt")}발표회 단계 <small>누르면 바로 바뀌어요</small></h2>
      <div class="phases" role="group" aria-label="발표회 단계">${PHASES.map((p) => `<button type="button" class="pz${p.k === ph ? " on" : ""}" data-phase="${p.k}" aria-pressed="${p.k === ph}">
        <span class="pz-top"><span class="pz-n num">${p.n}</span><span class="pz-ic">${icon(p.ic)}</span>${p.k === ph ? '<span class="pz-tag now">지금</span>' : p.k === rec ? '<span class="pz-tag rec">오늘 추천</span>' : ""}</span>
        <b>${esc(p.t)}</b><span class="pz-when">${esc(p.when)}</span><ul>${p.see.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></button>`).join("")}</div>`;
  };
  drawTop();
  C.S.onCfg = (c) => { if (!c || !document.contains(top)) return; cur = { siteOpen: !!c.siteOpen, playMode: c.playMode || "dev" }; drawTop(); };
  top.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-phase]"); if (!b) return;
    const P = PHASES.find((p) => p.k === b.dataset.phase);
    if (P.k === phaseOf(cur)) { toast(`이미 '${P.t}' 단계예요`); return; }
    const warn = P.k === "prep" ? "방문자는 아무도 들어올 수 없게 돼요." : P.k === "day" ? "방문자는 입장 코드가 있어야 플레이할 수 있어요. 입장 코드를 컴퓨터실 화면에 띄워 주세요." : P.k === "open" ? "누구나 입장 없이 플레이하고 별점을 남길 수 있어요." : "누구나 구경할 수 있고, 플레이는 개발자만 할 수 있어요.";
    if (!(await confirmBox(`'${P.t}' 단계로 바꿀까요?`, esc(warn), { ok: "바꾸기", danger: P.k === "prep" }))) return;
    busy(b, true, "바꾸는 중…");
    try { await db.doc("portal/config").update({ ...P.cfg, updatedAt: TS() }); cur = { ...P.cfg }; drawTop(); toast(`'${P.t}' 단계로 바꿨어요. 방문자 화면에 바로 반영돼요.`); }
    catch (err) { busy(b, false); toast("바꾸지 못했어요", true); }
  });
  // 할 일 (숫자를 못 불러와도 나머지 화면은 그대로)
  (async () => {
    const [gs, dv, im] = await Promise.allSettled([allGames(), db.collection("portal_devs").get(), db.collection("idmap").get()]);
    const list = gs.status === "fulfilled" ? gs.value : [];
    const rq = list.filter((g) => g.status === "review").length, live = Object.keys(C.S.catalog || {}).length;
    const nDev = (dv.status === "fulfilled" ? dv.value.size : 0), nRoster = (im.status === "fulfilled" ? im.value.size : 0);
    const nRev = Object.values(C.S.stats || {}).reduce((n, x) => n + ((x && x.count) || 0), 0), nAds = (C.S.ads || []).length;
    const item = (href, ic, b, small, hot) => `<li><a class="todo${hot ? " hot" : ""}" href="${href}"><span class="todo-ic">${icon(ic)}</span><span class="todo-t"><b>${b}</b><small>${small}</small></span><span class="todo-go" aria-hidden="true">${icon("right")}</span></a></li>`;
    $("[data-todo]", box).innerHTML = [
      item("#/admin/review", "check", rq ? `검토 대기 ${rq}개` : "검토할 게임 없음", rq ? "개발자가 공개를 기다리고 있어요" : "새 요청이 오면 여기에 숫자가 떠요", rq > 0),
      item("#/admin/games", "pad", `공개 중인 게임 ${nf.format(live)}개`, `전체 ${nf.format(list.length)}개 중`),
      item("#/admin/devs", "users", `개발자 ${nf.format(nRoster + nDev)}명`, `주제 선정 명단 자동 ${nRoster}명 + 직접 등록 ${nDev}명`),
      item("#/admin/reviews", "message", `별점·한줄평 ${nf.format(nRev)}개`, "심한 말은 숨길 수 있어요"),
      item("#/admin/ads", "megaphone", `홍보판 이미지 ${nAds}장`, nAds ? "홈 화면 홍보판에 나와요" : "없어도 게임 홍보 카드가 자동으로 나와요")
    ].join("");
  })();
  // 입장 코드
  const savePriv = (patch) => db.doc("portal/private").set({ labCode: priv.labCode, guestCode: priv.guestCode || "01010", ...patch });
  $("[data-copy-url]", box).addEventListener("click", async () => { const ok = await copyText(SITE_URL); toast(ok ? "포털 주소를 복사했어요" : "복사하지 못했어요", !ok); });
  $("[data-newcode]", box).addEventListener("click", async (e) => {
    if (!(await confirmBox("입장 코드를 새로 만들까요?", "이미 입장한 사람은 그대로이고, 새로 입장하는 사람은 새 코드를 넣어야 해요.", { ok: "새로 만들기" }))) return;
    const code = code4(), btn = e.currentTarget; busy(btn, true, "바꾸는 중…");
    try { await savePriv({ labCode: code }); priv.labCode = code; $("[data-code]", box).textContent = code; busy(btn, false); toast("새 입장 코드: " + code); }
    catch (err) { busy(btn, false); toast("바꾸지 못했어요", true); }
  });
  $("[data-show-code]", box).addEventListener("click", () => {
    const d = openDialog(`<div class="code-show"><p class="cs-k">컴퓨터실 입장 코드</p><div class="code-huge num">${esc(priv.labCode || "----")}</div><p>입장 화면에 학번 · 이름 · 이 코드를 넣어 주세요</p>
      <div class="acts"><button class="btn" data-fs>${icon("expand")}전체 화면</button><button class="btn primary" data-close>닫기</button></div></div>`, { cls: "code-dlg", label: "입장 코드" });
    $("[data-fs]", d.el).addEventListener("click", () => { try { const p = d.el.requestFullscreen && d.el.requestFullscreen(); if (p && p.catch) p.catch(() => toast("이 기기에서는 전체 화면을 쓸 수 없어요", true)); } catch (err) { toast("이 기기에서는 전체 화면을 쓸 수 없어요", true); } });
  });
  $("[data-guest]", box).addEventListener("submit", async (e) => {
    e.preventDefault(); const v = e.currentTarget.guestCode.value.trim();
    if (!/^0\d{4}$/.test(v)) return toast("게스트 코드는 0으로 시작하는 5자리 숫자예요 (학번과 겹치지 않게)", true);
    try { await savePriv({ guestCode: v }); priv.guestCode = v; $("[data-guest-now]", box).textContent = v; toast("게스트 코드를 바꿨어요"); } catch (err) { toast("저장하지 못했어요", true); }
  });
  // 문구·마감: 고치면 아래에 저장 막대
  const snapshot = () => JSON.stringify(["welcome", "welcomeSub", "lockMessage", "rulesText", "devLockAt"].map((k) => f[k].value));
  let saved = snapshot();
  const bar = $("[data-savebar]", f);
  const sync = () => { bar.hidden = snapshot() === saved; f.classList.toggle("dirty", !bar.hidden); const w = fromKstInput(f.devLockAt.value); if (!isNaN(w.getTime())) $("[data-dday]", f).textContent = dday(w); };
  f.addEventListener("input", sync);
  const guard = (e) => { if (!bar.hidden && document.contains(bar)) { e.preventDefault(); e.returnValue = ""; } };
  window.addEventListener("beforeunload", guard);
  $("[data-undo]", f).addEventListener("click", () => { const v = JSON.parse(saved); ["welcome", "welcomeSub", "lockMessage", "rulesText", "devLockAt"].forEach((k, i) => { f[k].value = v[i]; }); sync(); });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const w = fromKstInput(f.devLockAt.value);
    if (isNaN(w.getTime())) return toast("마감 시각을 확인해 주세요", true);
    const btn = $("button[type=submit]", f); busy(btn, true, "저장하는 중…");
    try {
      await db.doc("portal/config").update({ welcome: f.welcome.value.trim().slice(0, LIMITS.welcome), welcomeSub: f.welcomeSub.value.trim().slice(0, LIMITS.welcomeSub), lockMessage: f.lockMessage.value.trim().slice(0, LIMITS.lockMessage), rulesText: f.rulesText.value.trim().slice(0, LIMITS.rulesText), devLockAt: firebase.firestore.Timestamp.fromDate(w), updatedAt: TS() });
      busy(btn, false); saved = snapshot(); sync(); toast("저장했어요. 방문자 화면에 바로 반영돼요.");
    } catch (err) { busy(btn, false); toast("저장하지 못했어요", true); }
  });
}

/* ---------- 게임 데이터 공용 ---------- */
async function allGames() { const qs = await db.collection("portal_games").get(); return qs.docs.map((d) => ({ id: d.id, ...d.data() })); }
function entry(g) { return { title: g.title, tagline: g.tagline || "", desc: g.desc || "", howto: g.howto || "", captions: g.captions || [], scoreRule: g.scoreRule, icon: g.icon, devName: g.devName, devUid: g.devUid || "", playTime: g.playTime || "", notes: (g.notes || []).slice(0, LIMITS.notes), isTest: !!g.isTest }; }
// 홈 카드용 작은 그림(대표 이미지 640×360)과 마우스를 올렸을 때 보이는 플레이 화면(480px, 최대 4장)을 만든다
async function makeCardMedia(gid, md) {
  const thumb = md.cover ? await shrinkUrl(md.cover, { w: 640, h: 360, maxChars: BUDGET.thumb }) : "";
  const shots = [];
  for (const s of (md.howto || []).slice(0, 4)) { const u = await shrinkUrl(s, { w: 480, h: 300, maxChars: BUDGET.peek }).catch(() => ""); if (u) shots.push(u); }
  return { thumb, shots };
}
function putCardMedia(b, gid, cm) {
  b.set(db.doc("portal_thumbs/" + gid), { img: cm.thumb });
  b.set(db.doc("portal_peeks/" + gid), { shots: cm.shots });
}
async function publish(g) {
  const [m, fl] = await Promise.all([db.doc("portal_draftMedia/" + g.id).get(), db.doc("portal_draftFiles/" + g.id).get()]);
  const md = m.exists ? m.data() : {}, html = fl.exists ? fl.data().html : "";
  if (!g.icon || !md.cover || !html) throw new Error("아이콘·대표 이미지·게임 파일 중 빠진 것이 있어요.");
  const cm = await makeCardMedia(g.id, md);
  const b = db.batch();
  b.set(db.doc("portal_media/" + g.id), { cover: md.cover, howto: md.howto || [] });
  putCardMedia(b, g.id, cm);
  b.set(db.doc("portal_files/" + g.id), { html });
  b.update(db.doc("portal/catalog"), FP("games", g.id), entry(g));
  b.update(db.doc("portal_games/" + g.id), { status: "live", publishedAt: TS(), reviewNote: "" });
  await b.commit();
}
async function unpublish(g) {
  const b = db.batch();
  b.update(db.doc("portal/catalog"), FP("games", g.id), DEL());
  b.update(db.doc("portal_games/" + g.id), { status: "hidden" });
  await b.commit();
}
async function republish(g) {
  const m = await db.doc("portal_media/" + g.id).get();
  if (!m.exists) return publish(g);
  const cm = await makeCardMedia(g.id, m.data());
  const b = db.batch();
  putCardMedia(b, g.id, cm);
  b.update(db.doc("portal/catalog"), FP("games", g.id), entry(g));
  b.update(db.doc("portal_games/" + g.id), { status: "live" });
  await b.commit();
}
function gameItem(g, acts) {
  const st = C.S.stats[g.id], a = avg(st);
  const badge = g.status === "live" ? '<span class="badge live">공개 중</span>' : g.status === "review" ? '<span class="badge review">검토 대기</span>' : g.status === "hidden" ? '<span class="badge hidden">공개 중지</span>' : g.status === "rejected" ? '<span class="badge rejected">돌려보냄</span>' : `<span class="badge draft">${g.publishedAt ? "공개 중 · 수정 중" : "작업 중"}</span>`;
  return `<li class="item">${safeImg(g.icon) ? `<img class="ii" src="${safeImg(g.icon)}" alt="" width="56" height="56">` : `<span class="ii-ph">${icon("image")}</span>`}
    <div><h3>${esc(g.title)} ${badge}${g.isTest ? ' <span class="badge test">테스트</span>' : ""}</h3><p>${esc(g.devName)} (${esc(g.devSn)})${g.playTime ? " · " + esc(PLAY_TIME[g.playTime] || "") : ""} · ${esc(when(g.updatedAt))}${a ? ` · ★${a} (${st.count}명)` : ""}${g.hosts && g.hosts.length ? ` · 외부 주소 ${g.hosts.length}개` : ""}</p></div>
    <div class="row-acts">${acts}</div></li>`;
}

/* ---------- 검토 ---------- */
async function review(box) {
  box.innerHTML = `<div class="card panel"><h2>${icon("check")}검토 대기</h2><p>개발자가 검토를 요청한 게임이에요. 직접 플레이해 보고 공개하거나 돌려보내요.</p><ul class="list" data-l><li class="item skel" style="height:86px"></li></ul></div>`;
  let list;
  try { list = (await allGames()).filter((g) => g.status === "review").sort((a, b) => ((a.submittedAt && a.submittedAt.toMillis()) || 0) - ((b.submittedAt && b.submittedAt.toMillis()) || 0)); }
  catch (e) { return fail(box, e); }
  const ul = $("[data-l]", box);
  if (!list.length) { ul.innerHTML = `<li class="note">${icon("check")}<span>검토할 게임이 없어요.</span></li>`; return; }
  ul.innerHTML = list.map((g) => gameItem(g, `<button class="btn sm primary" data-open="${esc(g.id)}">${icon("eye")}검토하기</button>`)).join("");
  ul.addEventListener("click", (e) => { const b = e.target.closest("[data-open]"); if (b) reviewDialog(list.find((g) => g.id === b.dataset.open), () => review(box)); });
}
async function reviewDialog(g, done) {
  const d = openDialog(`<button class="btn icon dlg-close" data-close aria-label="닫기">${icon("close")}</button><div class="gd-body" style="padding-top:28px"><p>불러오는 중…</p></div>`, { label: g.title + " 검토", onClose: () => runner && runner.destroy() });
  let runner = null;
  const [m, fl] = await Promise.all([db.doc("portal_draftMedia/" + g.id).get(), db.doc("portal_draftFiles/" + g.id).get()]).catch(() => [null, null]);
  const md = m && m.exists ? m.data() : {}, html = fl && fl.exists ? fl.data().html : "", scan = scanHtml(html);
  $(".gd-body", d.el).innerHTML = `
    <div class="after-head"><img src="${safeImg(g.icon)}" alt="" width="64" height="64"><div><h2>${esc(g.title)}</h2><p>${esc(g.devName)} (${esc(g.devSn)})${g.playTime ? " · " + esc(PLAY_TIME[g.playTime] || "") : ""} · 외부 공개 ${g.consent ? "동의" : "동의 안 함"}</p></div></div>
    ${md.cover ? `<img class="prev-cover" src="${safeImg(md.cover)}" alt="대표 이미지" width="1600" height="900">` : `<p class="note warn">${icon("alert")}<span>대표 이미지가 없어요.</span></p>`}
    ${g.tagline ? `<p class="gd-tagline">${esc(g.tagline)}</p>` : ""}${g.desc ? `<p class="gd-text">${esc(g.desc)}</p>` : ""}
    ${(g.notes || []).length ? `<section class="gd-sec"><h3>${icon("history")}업데이트 내역</h3><ol class="notes">${g.notes.map((n, i) => `<li class="${i === 0 ? "latest" : ""}"><span class="num">${esc(n.at)}</span><p>${esc(n.text)}</p></li>`).join("")}</ol></section>` : ""}
    <section class="gd-sec"><h3>${icon("pad")}플레이 방법</h3><p class="gd-text">${esc(g.howto || "(설명 없음)")}</p><div class="shots">${(md.howto || []).map((s, i) => `<figure class="shot"><img src="${safeImg(s)}" alt="" width="640" height="400">${(g.captions || [])[i] ? `<figcaption>${esc(g.captions[i])}</figcaption>` : ""}</figure>`).join("")}</div></section>
    <section class="gd-sec"><h3>${icon("code")}게임 파일 점검</h3>
      <dl class="kv"><dt>크기</dt><dd class="num">${nf.format(Math.round((g.htmlSize || html.length) / 1024))}KB</dd><dt>점수 규칙</dt><dd>${g.scoreRule.better === "low" ? "낮을수록 1등" : "높을수록 1등"} · 단위 ${esc(g.scoreRule.unit)} · 최고 ${g.scoreRule.max ? nf.format(g.scoreRule.max) : "제한 없음"}</dd></dl>
      ${scan.warns.map((w) => `<p class="note warn">${icon("alert")}<span>${esc(w)}</span></p>`).join("")}
      ${scan.hosts.length ? `<p class="note warn">${icon("alert")}<span>인터넷에서 불러오는 주소: ${scan.hosts.map((h) => `<code>${esc(h)}</code>`).join(" ")}<br>알려진 라이브러리 주소(cdnjs, jsdelivr 등)인지 확인해 주세요.</span></p>` : `<p class="note">${icon("check")}<span>외부 주소 없음</span></p>`}
      <div class="preview-stage" data-stage></div><div class="row-acts"><button class="btn sm soft" data-run>${icon("play")}직접 플레이해 보기</button><span class="score-pill" style="background:var(--bg-2);color:var(--ink-2)" data-pill>점수 대기</span></div></section>
    <label class="field"><span>돌려보낼 때 개발자에게 보낼 메모</span><input class="input" data-note maxlength="200" placeholder="예: 점수 전송 함수가 없어요" autocomplete="off"></label>
    <div class="acts"><button class="btn danger" data-reject>${icon("back")}돌려보내기</button><button class="btn primary" data-pub>${icon("check")}공개하기</button></div>`;
  $("[data-run]", d.el).addEventListener("click", () => {
    if (!html) return toast("게임 파일이 없어요", true);
    if (runner) runner.destroy();
    runner = mountGame($("[data-stage]", d.el), html, { onScore: (s) => { $("[data-pill]", d.el).textContent = "받은 점수: " + scoreText(s, g.scoreRule); } });
  });
  $("[data-pub]", d.el).addEventListener("click", async (e) => {
    busy(e.currentTarget, true, "공개하는 중…");
    try { await publish(g); toast("공개했어요"); d.close("ok"); await C.ctx.reload(); done(); }
    catch (err) { busy(e.currentTarget, false); toast(err.message || "공개하지 못했어요", true); }
  });
  $("[data-reject]", d.el).addEventListener("click", async (e) => {
    const note = $("[data-note]", d.el).value.trim();
    if (!note) { toast("개발자에게 보낼 메모를 적어 주세요", true); $("[data-note]", d.el).focus(); return; }
    busy(e.currentTarget, true, "보내는 중…");
    try { await db.doc("portal_games/" + g.id).update({ status: "rejected", reviewNote: note.slice(0, 200) }); toast("돌려보냈어요"); d.close("ok"); done(); }
    catch (err) { busy(e.currentTarget, false); toast("처리하지 못했어요", true); }
  });
}

/* ---------- 게임 ---------- */
async function games(box) {
  box.innerHTML = `<div class="card panel"><div class="row-acts"><h2 style="flex:1">${icon("pad")}모든 게임</h2><a class="btn sm soft" href="#/studio/new">${icon("plus")}테스트 게임 만들기</a></div><ul class="list" data-l><li class="item skel" style="height:86px"></li></ul></div>`;
  let list; try { list = await allGames(); } catch (e) { return fail(box, e); }
  list.sort((a, b) => a.title.localeCompare(b.title, "ko"));
  const ul = $("[data-l]", box);
  if (!list.length) { ul.innerHTML = `<li class="note">${icon("info")}<span>아직 게임이 없어요.</span></li>`; return; }
  ul.innerHTML = list.map((g) => gameItem(g, [
    `<a class="btn sm" href="#/studio/${esc(g.id)}">${icon("edit")}대신 고치기</a>`,
    g.status === "live" ? `<button class="btn sm" data-a="hide" data-id="${esc(g.id)}">${icon("eyeoff")}공개 중지</button>` : (g.publishedAt || g.status === "hidden") ? `<button class="btn sm" data-a="show" data-id="${esc(g.id)}">${icon("eye")}다시 공개</button>` : "",
    g.status === "live" ? `<button class="btn sm" data-a="thumb" data-id="${esc(g.id)}">${icon("image")}카드 그림 다시 만들기</button>` : "",
    (g.status === "draft" || g.status === "rejected") && g.icon ? `<button class="btn sm soft" data-a="pub" data-id="${esc(g.id)}">${icon("upload")}지금 작업본 공개</button>` : "",
    `<button class="btn sm" data-a="test" data-id="${esc(g.id)}">${icon("wrench")}${g.isTest ? "테스트 해제" : "테스트 표시"}</button>`,
    `<button class="btn sm icon danger" data-a="del" data-id="${esc(g.id)}" aria-label="${esc(g.title)} 삭제">${icon("trash")}</button>`
  ].join(""))).join("");
  ul.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-a]"); if (!b) return;
    const g = list.find((x) => x.id === b.dataset.id), a = b.dataset.a;
    try {
      if (a === "hide") { await unpublish(g); toast("공개를 멈췄어요"); }
      if (a === "show") { busy(b, true, "공개하는 중…"); await republish(g); toast("다시 공개했어요"); }
      if (a === "thumb") {
        busy(b, true, "만드는 중…");
        const m = await db.doc("portal_media/" + g.id).get();
        if (!m.exists) throw new Error("공개된 이미지가 없어요. '다시 공개'를 먼저 해 주세요.");
        const bt = db.batch(); putCardMedia(bt, g.id, await makeCardMedia(g.id, m.data())); await bt.commit();
        toast("카드 그림을 다시 만들었어요");
      }
      if (a === "pub") { if (!(await confirmBox("작업본을 바로 공개할까요?", "검토 요청 없이 지금 저장된 작업본을 공개해요."))) return; busy(b, true, "공개하는 중…"); await publish(g); toast("공개했어요"); }
      if (a === "test") {
        const v = !g.isTest, bt = db.batch();
        bt.update(db.doc("portal_games/" + g.id), { isTest: v });
        if (g.status === "live") bt.update(db.doc("portal/catalog"), FP("games", g.id, "isTest"), v);
        await bt.commit(); toast(v ? "테스트 게임으로 표시했어요" : "테스트 표시를 뺐어요");
      }
      if (a === "del") {
        if (!(await confirmBox(`'${g.title}'을 지울까요?`, "게임 파일·이미지·공개본이 모두 지워지고 되돌릴 수 없어요. 이 게임의 플레이·별점 기록은 '데이터' 초기화 때 함께 지워져요.", { ok: "완전히 지우기", danger: true }))) return;
        const bt = db.batch();
        ["portal_games/", "portal_draftMedia/", "portal_draftFiles/", "portal_media/", "portal_files/", "portal_thumbs/", "portal_peeks/", "portal_counts/"].forEach((p) => bt.delete(db.doc(p + g.id)));
        bt.update(db.doc("portal/catalog"), FP("games", g.id), DEL());
        bt.update(db.doc("portal/stats"), FP(g.id), DEL());
        await bt.commit(); toast("지웠어요");
      }
      await C.ctx.reload(); games(box);
    } catch (err) { busy(b, false); toast(err.message && !err.code ? err.message : "처리하지 못했어요", true); }
  });
}

/* ---------- 개발자 ---------- */
async function devs(box) {
  box.innerHTML = `<div class="card panel"><h2>${icon("bolt")}자동 등록</h2><p>주제 선정 게시판 명단에 있는 학번은 따로 등록하지 않아도 <b>자동으로 개발자</b>예요. 그 학생이 학교 계정으로 로그인하면 바로 스튜디오를 쓸 수 있어요.</p><div class="status-line" data-auto><span class="chip">명단 확인 중…</span></div></div>
    <div class="card panel"><h2>${icon("users")}여러 명 한 번에 추가</h2><p>명단에 없는 학생(예: 나중에 들어온 부원)은 여기에 붙여 넣으면 한 번에 등록돼요. 한 줄에 한 명, <b>학번 표시이름</b> 순서예요. 표시 이름을 빼면 학번만 등록돼요.</p>
      <form data-bulk novalidate style="display:grid;gap:10px"><textarea class="textarea" name="lines" rows="5" placeholder="20000 동아&#10;20001 하이" aria-label="여러 명 붙여 넣기"></textarea><div data-bulk-check></div><div class="row-acts" style="justify-content:flex-end"><button class="btn primary" type="submit">${icon("plus")}한 번에 등록</button></div></form></div>
    <div class="card panel"><h2>${icon("code")}직접 등록한 개발자</h2><p>여기 등록한 학번의 학교 계정(s26_학번@ssh.hs.kr)도 개발자 스튜디오를 쓸 수 있어요.</p>
    <form class="row-acts" data-add novalidate><input class="input num" name="sn" placeholder="학번 (예: 20000)" maxlength="5" inputmode="numeric" autocomplete="off" style="max-width:180px" aria-label="학번"><input class="input" name="dn" placeholder="표시 이름 (예: 동아)" maxlength="${LIMITS.devName}" autocomplete="off" style="max-width:220px" aria-label="표시 이름"><button class="btn primary" type="submit">${icon("plus")}추가</button></form>
    <ul class="list" data-l><li class="item skel" style="height:60px"></li></ul></div>`;
  const draw = async () => {
    const ul = $("[data-l]", box);
    try {
      const qs = await db.collection("portal_devs").get();
      const list = qs.docs.map((d) => ({ sn: d.id, ...d.data() })).sort((a, b) => a.sn.localeCompare(b.sn));
      ul.innerHTML = list.length ? list.map((v) => `<li class="item"><span class="ii-ph">${icon("code")}</span><div><h3 class="num">${esc(v.sn)}</h3><p>${esc(v.displayName || "(표시 이름 없음)")}</p></div><div class="row-acts"><button class="btn sm icon danger" data-del="${esc(v.sn)}" aria-label="${esc(v.sn)} 빼기">${icon("trash")}</button></div></li>`).join("") : `<li class="note">${icon("info")}<span>아직 등록한 개발자가 없어요.</span></li>`;
    } catch (e) { fail(ul, e); }
  };
  $("[data-add]", box).addEventListener("submit", async (e) => {
    e.preventDefault(); const f = e.currentTarget, sn = f.sn.value.trim(), dn = f.dn.value.trim();
    if (!/^[1-3]\d{4}$/.test(sn)) return toast("학번 5자리를 확인해 주세요", true);
    try { await db.doc("portal_devs/" + sn).set({ displayName: dn.slice(0, LIMITS.devName) }); f.reset(); toast("추가했어요"); draw(); } catch (err) { toast("추가하지 못했어요", true); }
  });
  const parse = (txt) => {
    const ok = [], bad = [], seen = new Set();
    txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((l) => {
      const m = l.match(/^([1-3]\d{4})(?:[\s,\t]+(.+))?$/);
      if (!m) { bad.push(l); return; }
      if (seen.has(m[1])) return; seen.add(m[1]);
      ok.push({ sn: m[1], dn: (m[2] || "").trim().slice(0, LIMITS.devName) });
    });
    return { ok, bad };
  };
  const bulk = $("[data-bulk]", box);
  bulk.lines.addEventListener("input", () => {
    const { ok, bad } = parse(bulk.lines.value);
    $("[data-bulk-check]", box).innerHTML = !bulk.lines.value.trim() ? "" : `<p class="note${bad.length ? " warn" : ""}">${icon(bad.length ? "alert" : "check")}<span>${ok.length}명 등록 준비됨${bad.length ? ` · 형식이 맞지 않는 줄 ${bad.length}개 (등록 안 함): ${esc(bad.slice(0, 3).join(" / "))}` : ""}</span></p>`;
  });
  bulk.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { ok } = parse(bulk.lines.value);
    if (!ok.length) return toast("등록할 줄이 없어요. '학번 표시이름' 형식인지 확인해 주세요", true);
    const btn = $("button[type=submit]", bulk); busy(btn, true, "등록하는 중…");
    try {
      for (let i = 0; i < ok.length; i += 400) { const b = db.batch(); ok.slice(i, i + 400).forEach((v) => b.set(db.doc("portal_devs/" + v.sn), { displayName: v.dn })); await b.commit(); }
      busy(btn, false); bulk.reset(); $("[data-bulk-check]", box).innerHTML = ""; toast(`${ok.length}명을 등록했어요`); draw();
    } catch (err) { busy(btn, false); toast("등록하지 못했어요", true); }
  });
  db.collection("idmap").get().then((qs) => {
    $("[data-auto]", box).innerHTML = `<span class="chip">주제 선정 명단 ${nf.format(qs.size)}명 → 자동 개발자</span>`;
  }).catch(() => { $("[data-auto]", box).innerHTML = `<span class="chip">명단을 확인하지 못했어요 (주제 선정 게시판 규칙과 같은 프로젝트인지 확인)</span>`; });
  $("[data-l]", box).addEventListener("click", async (e) => {
    const b = e.target.closest("[data-del]"); if (!b) return;
    if (!(await confirmBox(`${b.dataset.del}을 개발자 명단에서 뺄까요?`, "이미 올린 게임은 그대로 남아요."))) return;
    try { await db.doc("portal_devs/" + b.dataset.del).delete(); toast("뺐어요"); draw(); } catch (err) { toast("처리하지 못했어요", true); }
  });
  draw();
}

/* ---------- 광고판 ---------- */
async function ads(box) {
  box.innerHTML = `<div class="card panel"><p>불러오는 중…</p></div>`;
  let items;
  try { const s = await db.doc("portal/ads").get(); items = (s.exists && s.data().items) || []; } catch (e) { return fail(box, e); }
  const live = Object.entries(C.S.catalog).map(([id, g]) => ({ id, title: g.title }));
  const draw = () => {
    box.innerHTML = `<div class="card panel"><h2>${icon("megaphone")}홍보판 이미지</h2><p>홈 화면 홍보판에 공개 게임 홍보 카드와 함께 나와요. 컴퓨터에서는 2장씩 천천히 흐르고, 휴대폰에서는 1장씩 3초마다 넘어가요. 16:9로 잘리고, 최대 6장이에요.</p>
      <div class="howto-list">${items.map((it, i) => `<div class="howto-item"><img src="${safeImg(it.img)}" alt="광고 ${i + 1}" width="320" height="180"><label class="field"><span>누르면 열릴 게임</span><select class="select" data-game="${i}"><option value="">없음</option>${live.map((g) => `<option value="${esc(g.id)}" ${it.gameId === g.id ? "selected" : ""}>${esc(g.title)}</option>`).join("")}</select></label>
        <div class="row-acts"><button class="btn sm icon" data-up="${i}" aria-label="앞으로" ${i === 0 ? "disabled" : ""}>${icon("back")}</button><button class="btn sm danger" data-rm="${i}">${icon("trash")}빼기</button></div></div>`).join("")}</div>
      ${items.length < 6 ? `<label class="drop">${icon("upload")}<span><b>광고 이미지 추가</b><br>글자는 크고 짧게 넣어 주세요 (3초만 보여요)</span><input type="file" accept="image/png,image/jpeg,image/webp" data-file></label>` : ""}
      <div class="row-acts" style="justify-content:flex-end"><button class="btn primary" data-save>${icon("check")}홍보판 저장</button></div></div>`;
  };
  draw();
  box.addEventListener("change", async (e) => {
    const sel = e.target.closest("[data-game]"); if (sel) { items[Number(sel.dataset.game)].gameId = sel.value; return; }
    const inp = e.target.closest("[data-file]"); if (!inp || !inp.files.length) return;
    try { const r = await media.ad(inp.files[0]); items.push({ id: String(Date.now()), img: r.url, gameId: "" }); draw(); } catch (err) { toast(err.message, true); }
  });
  box.addEventListener("click", async (e) => {
    const up = e.target.closest("[data-up]"); if (up) { const i = Number(up.dataset.up); [items[i - 1], items[i]] = [items[i], items[i - 1]]; draw(); return; }
    const rm = e.target.closest("[data-rm]"); if (rm) { items.splice(Number(rm.dataset.rm), 1); draw(); return; }
    const sv = e.target.closest("[data-save]"); if (!sv) return;
    const size = items.reduce((n, it) => n + it.img.length, 0);
    if (size > 980000) return toast("광고 이미지 용량이 너무 커요. 한 장을 빼 주세요.", true);
    busy(sv, true, "저장하는 중…");
    try { await db.doc("portal/ads").set({ items }); C.S.ads = items; busy(sv, false); toast("홍보판을 저장했어요"); } catch (err) { busy(sv, false); toast("저장하지 못했어요", true); }
  });
}

/* ---------- 한줄평 ---------- */
async function reviews(box) {
  box.innerHTML = `<div class="card panel"><h2>${icon("message")}최근 한줄평</h2><p>부적절한 한줄평은 숨길 수 있어요. 작성자 확인은 심한 말을 쓴 경우처럼 특별한 경우에만 해 주세요.</p><div class="scroll-x" data-l><p>불러오는 중…</p></div></div>`;
  let list;
  try { const qs = await db.collection("portal_reviews").orderBy("at", "desc").limit(150).get(); list = qs.docs.map((d) => ({ id: d.id, ...d.data() })); } catch (e) { return fail(box, e); }
  const draw = () => {
    $("[data-l]", box).innerHTML = list.length ? `<table class="table"><thead><tr><th>게임</th><th>별점</th><th>한줄평</th><th>닉네임</th><th>시간</th><th></th></tr></thead><tbody>${list.map((r) => `<tr${r.hidden ? ' style="opacity:.5"' : ""}><td>${esc((C.S.catalog[r.gid] || {}).title || r.gid)}</td><td class="num">${"★".repeat(r.stars)}</td><td>${esc(r.text)}${r.reply ? `<br><small style="color:var(--violet-ink)">↳ 개발자 답글: ${esc(r.reply.text)}</small>` : ""}</td><td>${esc(r.nick || "익명")}</td><td class="num">${esc(when(r.at))}</td>
      <td><div class="row-acts"><button class="btn sm" data-h="${esc(r.id)}">${icon(r.hidden ? "eye" : "eyeoff")}${r.hidden ? "다시 보이기" : "숨기기"}</button><button class="btn sm ghost" data-who="${esc(r.id)}">${icon("shield")}작성자</button></div></td></tr>`).join("")}</tbody></table>` : `<p class="note">${icon("info")}<span>아직 한줄평이 없어요.</span></p>`;
  };
  draw();
  box.addEventListener("click", async (e) => {
    const h = e.target.closest("[data-h]");
    if (h) { const r = list.find((x) => x.id === h.dataset.h); try { await db.doc("portal_reviews/" + r.id).update({ hidden: !r.hidden }); r.hidden = !r.hidden; draw(); toast(r.hidden ? "숨겼어요" : "다시 보이게 했어요"); } catch (err) { toast("처리하지 못했어요", true); } return; }
    const w = e.target.closest("[data-who]"); if (!w) return;
    if (!(await confirmBox("작성자를 확인할까요?", "학번·이름은 심한 말을 쓴 경우처럼 특별한 경우에만 확인하고, 선생님 외에는 알리지 않아요.", { ok: "확인하기" }))) return;
    const r = list.find((x) => x.id === w.dataset.who);
    try {
      const s = await db.doc("portal_sessions/" + r.uid).get();
      const msg = s.exists ? `${s.data().guest ? "게스트(선생님)" : "학번 " + s.data().sn} · ${s.data().name || "(이름 없음)"}` : "입장 기록이 없어요 ('모두' 모드에서 쓴 한줄평이거나 학번·이름이 삭제됐어요).";
      await confirmBox("작성자", esc(msg), { ok: "닫기", cancel: "" });
    } catch (err) { toast("확인하지 못했어요", true); }
  });
}

/* ---------- 데이터 ---------- */
async function getAll(col) { const qs = await db.collection(col).get(); return qs.docs.map((d) => ({ id: d.id, ...d.data() })); }
async function wipe(col) {
  for (;;) {
    const qs = await db.collection(col).limit(400).get();
    if (qs.empty) return;
    const b = db.batch(); qs.docs.forEach((d) => b.delete(d.ref)); await b.commit();
  }
}
function stamp() { return toKstInput(new Date()).replace(/[-:]/g, "").replace("T", "_"); }
async function data(box) {
  box.innerHTML = `<div class="card panel"><h2>${icon("download")}평가 데이터 내보내기</h2><p>선생님께 드릴 게임별 숫자예요. 엑셀에서 바로 열려요. 계산된 점수가 아니라 원래 숫자를 드려요.</p>
      <div data-counts class="status-line"><span class="chip">불러오는 중…</span></div>
      <ul style="margin:0;padding-left:20px;color:var(--ink-2);display:grid;gap:4px"><li>평가용 별점: 컴퓨터실 입장 기록이 있는 학생만, 한 사람당 게임 하나에 마지막 한 표, 자기 게임에 준 별점과 게스트(선생님) 별점은 뺀 값</li><li>테스트 게임은 '테스트' 열로 표시돼요</li></ul>
      <div class="row-acts"><button class="btn primary" data-x="eval">${icon("download")}게임별 평가 데이터 (CSV)</button><button class="btn" data-x="rev">${icon("download")}한줄평 목록 (CSV)</button><button class="btn ghost" data-x="who">${icon("shield")}한줄평 + 작성자 학번·이름</button></div></div>
    <div class="card panel"><h2>${icon("trash")}초기화</h2><p>테스트가 끝나면 기록을 지우고 본격적으로 시작해요. 되돌릴 수 없어요.</p>
      <div class="row-acts"><button class="btn danger" data-x="reset">${icon("refresh")}플레이·별점·한줄평·학번 모두 초기화</button><button class="btn danger" data-x="ids">${icon("shield")}학번·이름만 삭제</button></div></div>`;
  const counts = async () => {
    try {
      const [p, r, s] = await Promise.all([db.collection("portal_plays").get(), db.collection("portal_reviews").get(), db.collection("portal_sessions").get()]);
      $("[data-counts]", box).innerHTML = `<span class="chip">플레이 ${nf.format(p.size)}판</span><span class="chip">한줄평 ${nf.format(r.size)}개</span><span class="chip">입장 기록 ${nf.format(s.size)}명</span>`;
    } catch (e) { $("[data-counts]", box).innerHTML = `<span class="chip">개수를 불러오지 못했어요</span>`; }
  };
  counts();
  box.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-x]"); if (!b) return;
    const x = b.dataset.x;
    try {
      if (x === "eval" || x === "rev" || x === "who") {
        if (x === "who" && !(await confirmBox("학번·이름이 들어간 파일이에요", "특별한 경우에만 내려받고, 선생님께만 전달해 주세요. 파일은 사용 후 지워 주세요.", { ok: "내려받기" }))) return;
        busy(b, true, "모으는 중…");
        const [gs, plays, revs, sess, statsDoc] = await Promise.all([getAll("portal_games"), getAll("portal_plays"), getAll("portal_reviews"), getAll("portal_sessions"), db.doc("portal/stats").get()]);
        const S2 = Object.fromEntries(sess.map((s) => [s.id, s])), stats = statsDoc.exists ? statsDoc.data() : {}, G = Object.fromEntries(gs.map((g) => [g.id, g]));
        if (x === "eval") {
          const rows = [["게임", "개발자 표시 이름", "개발자 학번", "테스트", "공개 상태", "플레이 판 수(기록)", "플레이한 사람 수", "별점 평균(전체)", "별점 수(전체)", "평가용 별점 평균", "평가용 별점 수", "한줄평(글 있음) 수", "최고 기록", "최고 기록 닉네임"]];
          gs.forEach((g) => {
            const ps = plays.filter((p) => p.gid === g.id), rs = revs.filter((r) => r.gid === g.id);
            const people = new Set(ps.map((p) => (S2[p.uid] ? "sn:" + S2[p.uid].sn : "uid:" + p.uid)));
            const evalBy = {};
            rs.forEach((r) => { const s = S2[r.uid]; if (!s || s.guest || s.sn === g.devSn) return; const t = (r.at && r.at.toMillis && r.at.toMillis()) || 0; if (!evalBy[s.sn] || evalBy[s.sn].t < t) evalBy[s.sn] = { t, stars: r.stars }; });
            const ev = Object.values(evalBy), all = rs.map((r) => r.stars), mean = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : "");
            const st = stats[g.id] || {};
            rows.push([g.title, g.devName, g.devSn, g.isTest ? "테스트" : "", g.status, ps.length, people.size, mean(all), all.length, mean(ev.map((v) => v.stars)), ev.length, rs.filter((r) => r.text).length, st.best == null ? "" : st.best, st.bestNick || ""]);
          });
          downloadCSV(`게임포털_평가데이터_${stamp()}.csv`, rows);
        } else {
          const head = ["게임", "별점", "한줄평", "닉네임", "숨김", "작성 시간"].concat(x === "who" ? ["학번", "이름", "게스트"] : []);
          const rows = [head].concat(revs.sort((a, b) => ((a.at && a.at.toMillis()) || 0) - ((b.at && b.at.toMillis()) || 0)).map((r) => {
            const base = [(G[r.gid] || {}).title || r.gid, r.stars, r.text, r.nick || "익명", r.hidden ? "숨김" : "", when(r.at)];
            if (x !== "who") return base; const s = S2[r.uid]; return base.concat(s ? [s.sn, s.name, s.guest ? "예" : ""] : ["", "", ""]);
          }));
          downloadCSV(`게임포털_한줄평${x === "who" ? "_작성자포함" : ""}_${stamp()}.csv`, rows);
        }
        busy(b, false); toast("내려받았어요");
      }
      if (x === "reset") {
        if (!(await confirmBox("모든 기록을 초기화할까요?", "플레이 기록, 플레이 수, 별점, 한줄평과 답글, 최고 기록, 학번·이름이 모두 지워져요. 게임과 개발자 프로필은 그대로 남아요.", { ok: "초기화", danger: true }))) return;
        if (!(await confirmBox("정말 초기화할까요?", "되돌릴 수 없어요. 평가 데이터를 먼저 내려받았는지 확인해 주세요.", { ok: "네, 모두 지울게요", danger: true }))) return;
        busy(b, true, "지우는 중…");
        await wipe("portal_reviews"); await wipe("portal_plays"); await wipe("portal_sessions"); await wipe("portal_counts");
        await db.doc("portal/stats").set({});
        busy(b, false); toast("초기화했어요"); C.S.stats = {}; counts();
      }
      if (x === "ids") {
        if (!(await confirmBox("학번·이름만 지울까요?", "별점과 한줄평은 남지만, 누가 썼는지는 더 이상 확인할 수 없어요. 평가용 별점도 다시 계산할 수 없어요.", { ok: "학번·이름 삭제", danger: true }))) return;
        busy(b, true, "지우는 중…"); await wipe("portal_sessions"); busy(b, false); toast("학번·이름을 지웠어요"); counts();
      }
    } catch (err) { busy(b, false); toast("처리하지 못했어요 (" + ((err && err.code) || "오류") + ")", true); }
  });
}
