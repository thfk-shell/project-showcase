/* 관리자: 홈(상태·단계·할 일·입장 코드) · 검토 · 게임 · 개발자 · 홍보판 · 한줄평 · 데이터 */
import { $, $$, esc, safeImg, icon, LIMITS, BUDGET, PLAY_TIME, DEFAULT_RULES, toKstInput, fromKstInput, avg, nf, when, scoreText, runText, catalogEntry, cardMedia, devHash, ruleShort, rankOffFor, scoreItem, toast, openDialog, confirmBox, copyText, busy, db, TS, DEL, media, shrinkUrl, scanHtml, mountGame, downloadCSV, ops, FEAT_DEFAULT, rankList, relTime, SEAT, mountLabCode, LAB_ROT, TAG, CONTROL, AUTO_PUB_END, autoPubOn, STAFF_ROLES, ROLE_ORDER, zoneSeats, STAMP } from "./lib.js";
const SITE_URL = "https://thfk-shell.github.io/project-showcase/2026/hybrid-game-portal/";
/* 관리자 홈 '화면 바로가기': 주소를 외우지 않고 각 화면으로 (관리자 계정은 운영 화면도 바로 열려요) */
const JUMPS = [
  ["#/", "home", "홈", "방문자 첫 화면"], ["#/rank", "podium", "랭킹", "게임별 TOP 5"], ["#/rank/tv", "tv", "전광판", "컴퓨터실 큰 화면"],
  ["#/staff", "grid", "운영 한눈에", "당일 전체관리 · 숫자키 1~5"], ["#/staff/seats", "seat", "좌석 · 대기", "대기 줄 · 자리 안내"], ["#/staff/door", "stamp", "앞문 · 도장", "줄별 도장 · 간식"],
  ["#/staff/cap", "key", "키캡", "교시별 몫 · 키캡 주기"], ["#/staff/ready", "check", "준비 점검", "PC 신호 · 체크리스트"],
  ["#/studio", "code", "개발자 스튜디오", "부원이 게임을 올리는 곳"], ["#/admin/print", "print", "인쇄물", "도장판 · 자리 번호표"]
];
function jumpCard() {
  const seats = Array.from({ length: SEAT.count }, (_, i) => i + 1);
  return `<section class="card panel jump-card"><h2>${icon("bolt")}화면 바로가기 <small>주소를 외우지 않아도 돼요</small></h2>
    <div class="jump-grid">${JUMPS.map(([h, ic, t, s]) => `<div class="jump"><a class="jump-go" href="${h}"><span class="todo-ic">${icon(ic)}</span><span class="todo-t"><b>${esc(t)}</b><small>${esc(s)}</small></span></a><button type="button" class="btn sm icon ghost" data-copy-jump="${h}" aria-label="${esc(t)} 주소 복사">${icon("copy")}</button></div>`).join("")}</div>
    <div class="jump-seat"><p class="mini-hint">${icon("seat")}<span>가장 쉬운 방법: 모든 PC에서 같은 주소 <code class="num">${esc(SITE_URL)}#/seat</code> 를 열고 → 자리 설정 코드 → 숫자판에서 그 자리 번호를 누르면 끝이에요. 저절로 학생용 입장 화면으로 가고, PC는 운영 기기로 남지 않아요.</span></p>
      <label class="field"><span>번호가 붙은 링크 <small>그 자리 PC에서 열고 자리 설정 코드만 넣어요</small></span><select class="select" data-seatn>${seats.map((n) => `<option value="${n}">${n}번 자리</option>`).join("")}</select></label>
      <code class="jump-url" data-seat-url>${esc(SITE_URL)}#/seat/${seats[0]}</code>
      <div class="row-acts"><button type="button" class="btn" data-copy-seat>${icon("copy")}링크 복사</button></div></div></section>`;
}
function wireJumps(box) {
  const sel = $("[data-seatn]", box), out = $("[data-seat-url]", box);
  if (sel) sel.addEventListener("change", () => { out.textContent = SITE_URL + "#/seat/" + sel.value; });
  box.addEventListener("click", async (e) => {
    const c = e.target.closest("[data-copy-jump]"), cs = e.target.closest("[data-copy-seat]");
    if (!c && !cs) return;
    const url = c ? SITE_URL + c.dataset.copyJump : out.textContent;
    const ok = await copyText(url); toast(ok ? "주소를 복사했어요" : "복사하지 못했어요", !ok);
  });
}

const TABS = [["ops", "홈", "home"], ["review", "검토", "check"], ["games", "게임", "pad"], ["devs", "개발자", "users"], ["ads", "대표 이미지", "image"], ["reviews", "한줄평", "message"], ["live", "랭킹·좌석", "podium"], ["print", "인쇄물", "print"], ["data", "데이터", "download"]];
const TAB_HINT = {
  ops: "지금 상태를 확인하고, 발표회 단계를 바꾸고, 입장 코드와 문구를 관리해요.",
  review: "개발자가 검토를 요청한 게임이에요. 직접 해 보고 공개하거나, 고칠 점을 적어 보완 요청을 보내요.",
  games: "모든 게임을 관리해요. 공개 중지·다시 공개·대신 고치기·삭제를 할 수 있어요.",
  devs: "누가 개발자 스튜디오를 쓸 수 있는지 관리해요. 주제 선정 명단 학생은 자동이에요.",
  ads: "공개된 게임의 대표 이미지를 한눈에 봐요. 홈 홍보판은 여기서 '보이는 중'인 이미지 중에서 무작위로 골라 보여 줘요.",
  reviews: "최근 한줄평이에요. 심한 말은 '숨기기'로 가릴 수 있어요.",
  live: "발표회 날 쓰는 랭킹·좌석·추가 간식을 켜고, 안내 부원용 운영 코드와 랭킹 기록을 관리해요.",
  print: "도장판, 자리 번호표, 문 카드, 도우미 카드, 당일 준비 가이드를 A4로 인쇄해요.",
  data: "발표회가 끝나면 선생님께 드릴 평가 데이터를 내려받아요."
};
const FP = (...a) => new firebase.firestore.FieldPath(...a);
const LOCK_DEFAULT = new Date("2026-12-28T05:00:00+09:00");
let C = null;

export function render(app, ctx) {
  const { S, r, header, footer } = ctx;
  S.onCfg = null;
  if (S.role.kind !== "admin") {
    app.innerHTML = header() + `<main class="console" id="main"><div class="wrap"><div class="gate-card card" style="margin:40px auto"><div class="maint-art">${icon("shield")}</div><h1>관리자 전용</h1><p>관리자 계정으로 로그인해 주세요.</p><div class="row-acts" style="justify-content:center"><button class="btn primary" data-act="login">${icon("login")}관리자 로그인</button></div></div></div></main>` + footer();
    return;
  }
  const tab = TABS.some((t) => t[0] === r.b) ? r.b : "ops";
  if (S.unmount) { const u = S.unmount; S.unmount = null; try { u(); } catch (e) {} }
  C = { S, ctx, tab, subs: [] };
  S.unmountFor = "admin/" + r.b;
  S.unmount = () => { (C && C.subs || []).forEach((u) => { try { u(); } catch (e) {} }); S.onFeat = null; };
  app.innerHTML = header() + `<main class="console" id="main"><div class="wrap">
    <div class="console-head"><div><h1>관리자</h1><p>${esc(TAB_HINT[tab])}</p></div></div>
    <nav class="tabs" aria-label="관리 메뉴">${TABS.map(([k, l, ic]) => `<a href="#/admin/${k}" ${k === tab ? 'aria-current="page"' : ""}>${icon(ic)}${l}${k === "review" ? '<span class="cnt" data-rq hidden></span>' : ""}</a>`).join("")}</nav>
    <div data-tab></div></div></main>` + footer();
  reviewCount();
  if (tab === "print") { import("./print.js").then((m) => m.printTab($("[data-tab]"), C)).catch(() => fail($("[data-tab]"), { code: "load" })); return; }
  ({ ops: opsTab, review, games, devs, ads, reviews, live, data })[tab]($("[data-tab]"));
}
async function reviewCount() {
  try { const qs = await db.collection("portal_games").where("status", "==", "review").get(); const b = $("[data-rq]"); if (b && qs.size) { b.textContent = qs.size; b.hidden = false; } } catch (e) {}
}
const fail = (box, e) => { box.innerHTML = `<p class="note danger">${icon("alert")}<span>불러오지 못했어요 (${esc((e && e.code) || "오류")}). 보안 규칙이 게시됐는지, 인터넷이 연결됐는지 확인해 주세요.</span></p>`; };
function code4() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(1000 + (a[0] % 9000)); }

/* ---------- 홈: 지금 상태 · 발표회 단계 · 할 일 · 입장 코드 · 문구 설정 ---------- */
/* 8차: 단계를 고르면 방문자 화면 + 운영 스위치를 미리 정해 둔 값으로 '한 벌' 다시 맞춘다.
   그 단계에서 스위치를 바꿨어도, 다른 단계에 갔다가 돌아오면 아래 값으로 돌아간다.
   (그대로 두는 것: 게임별 랭킹 끄기 · 문구 · 마감 시각 · 코드 · 홍보판) */
const FEAT_BASE = { rankDup: false, devPlay: false, sfx: true, rewardTop: 3, rewardCap: 2, rankHide: false };
const PHASES = [
  { k: "prep", n: 1, t: "준비 중", when: "공개 전", ic: "wrench", cfg: { siteOpen: false, playMode: "dev" }, feat: { ...FEAT_BASE, rankOn: false, seatOn: false, rvHide: false, autoPub: false }, see: ["모두에게 '서버 점검 중' 화면이 보여요", "관리자만 들어올 수 있어요"] },
  { k: "promo", n: 2, t: "홍보 기간", when: "12월 22일 ~ 29일", ic: "megaphone", cfg: { siteOpen: true, playMode: "dev" }, feat: { ...FEAT_BASE, rankOn: false, seatOn: false, rvHide: false, autoPub: true }, see: ["누구나 게임을 구경해요", "플레이는 개발자만 (방문자는 안내 문구)"] },
  { k: "day", n: 3, t: "발표회 당일", when: "12월 30일 (21일 마무리 테스트)", ic: "monitor", cfg: { siteOpen: true, playMode: "lab" }, feat: { ...FEAT_BASE, rankOn: true, seatOn: true, rvHide: true, autoPub: false }, see: ["학번·이름·입장 코드로 입장해요", "별점을 남기면 다음 사람 차례"] },
  { k: "open", n: 4, t: "모두에게 공개", when: "발표회 뒤", ic: "users", cfg: { siteOpen: true, playMode: "all" }, feat: { ...FEAT_BASE, rankOn: true, seatOn: false, rvHide: false, autoPub: false }, see: ["입장 없이 누구나 플레이해요", "별점·한줄평도 누구나 남겨요"] }
];
/* 단계마다 맞춰지는 스위치를 짧게 */
const presetLines = (f) => [
  f.rankOn ? "랭킹 켬" : "랭킹 끔", f.seatOn ? "좌석 자동 표시 켬" : "좌석 표시 끔",
  f.rvHide ? "별점·한줄평 숨김(2교시쯤 공개)" : "별점·한줄평 보임", f.autoPub ? "바로 공개 (12/28 05:00까지)" : "검토 후 공개",
  "개발자 계정 플레이 끔", `추가 간식 ${f.rewardTop}등까지 · 1인 ${f.rewardCap}개`, "효과음 켬"
];
const phaseOf = (c) => (!c.siteOpen ? "prep" : c.playMode === "lab" ? "day" : c.playMode === "all" ? "open" : "promo");
function recommendedPhase() { const d = toKstInput(new Date()).slice(0, 10); return d < "2026-12-30" ? "promo" : d === "2026-12-30" ? "day" : "open"; }
function dday(dt) {
  const ms = dt.getTime() - Date.now();
  if (ms <= 0) return "마감됨";
  const days = Math.floor(ms / 86400000);
  return days >= 1 ? `D-${days}` : `${Math.max(1, Math.floor(ms / 3600000))}시간 남음`;
}
async function opsTab(box) {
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
        if (!docs.ads) b.set(db.doc("portal/ads"), { hide: [] });
        await b.commit(); toast("기본 설정을 만들었어요"); opsTab(box);
      } catch (err) { busy(e.currentTarget, false); toast("만들지 못했어요. 보안 규칙을 먼저 게시해 주세요.", true); }
    });
    return;
  }
  const lock = cfg.devLockAt && cfg.devLockAt.toDate ? cfg.devLockAt.toDate() : LOCK_DEFAULT;
  box.innerHTML = `<div data-top></div>
    ${jumpCard()}
    <div class="ad-grid">
      <div class="card panel"><h2>${icon("check")}할 일</h2><ul class="todo-list" data-todo><li class="skel" style="height:56px"></li><li class="skel" style="height:56px"></li></ul></div>
      <div class="ad-col"><div class="card panel code-card codes3"><h2>${icon("key")}코드 <small>입장 · 선생님 · 운영 — 누가 어디에 넣는지</small></h2>
        <div class="c3"><div class="c3-h"><b><span class="c3-n">1</span>입장 코드</b><span>학생 · 입장 화면의 <b>입장 코드</b> 칸 · 컴퓨터실 큰 화면에만 띄워요</span></div>
          <div class="code-big num" data-code></div>
          <label class="switch-row"><input type="checkbox" data-rot ${priv.labRotate ? "checked" : ""}><span><b>2분마다 새 코드로 자동 바꾸기</b><small>무작위 4자리로 바뀌어요. 바로 전 코드도 1분 동안은 받아 줘서, 입력하는 중에 바뀌어도 괜찮아요. 관리자 계정으로 띄운 전광판이나 '크게 띄우기' 화면이 켜져 있을 때만 바뀌어요.</small></span></label>
          <div class="row-acts"><button type="button" class="btn primary" data-show-code>${icon("expand")}크게 띄우기</button><button type="button" class="btn" data-newcode>${icon("refresh")}지금 새 코드로 바꾸기</button></div>
          <form class="row-acts c3-row" data-setlab novalidate><input class="input num" name="lab" maxlength="4" inputmode="numeric" autocomplete="off" placeholder="숫자 4자리" aria-label="입장 코드 직접 정하기" style="max-width:140px"><button class="btn sm" type="submit">${icon("check")}이 코드로 정하기</button></form>
          <p class="mini-hint">직접 정한 코드도 바로 전 코드는 1분 동안 받아 줘요. 자동 바꾸기가 켜져 있으면 2분 뒤 다시 무작위로 바뀌어요.</p></div>
        <div class="c3"><div class="c3-h"><b><span class="c3-n">2</span>선생님 번호</b><span>선생님 · 입장 화면의 <b>학번</b> 칸 (0으로 시작) + 입장 코드 · 이름은 선택</span></div>
          <form class="row-acts c3-row" data-guest novalidate><b class="code-mid num" data-guest-now>${esc(priv.guestCode || "01010")}</b><input class="input num" name="guestCode" value="${esc(priv.guestCode || "01010")}" maxlength="5" inputmode="numeric" autocomplete="off" aria-label="선생님 번호 바꾸기" style="max-width:120px"><button class="btn sm" type="submit">${icon("check")}바꾸기</button></form>
          <p class="mini-hint">선생님 별점은 평가 데이터에서 빠져요.</p></div>
        <div class="c3"><div class="c3-h"><b><span class="c3-n">3</span>운영 코드 ${ROLE_ORDER.length}개</b><span>운영 부원 · 역할마다 다른 코드 · 코드를 넣은 기기는 <b>자기 화면만</b> 보여요 (관리자는 전부) · 학생에게 보이지 않게</span></div>
          <ul class="rc-list" data-rcodes></ul>
          <div class="row-acts"><button type="button" class="btn sm" data-rcall>${icon("refresh")}빈 코드 한 번에 만들기</button></div>
          <p class="mini-hint">바꿔도 이미 등록된 기기는 그대로 써요. 새로 등록하는 기기만 새 코드를 넣어요. 교대할 때는 기기를 그대로 넘기면 돼요.</p></div>
      </div>
      <div class="card panel sw-card"><h2>${icon("bolt")}공개 · 숨기기 <small>누를 때마다 바뀌어요</small></h2><div data-sw></div></div>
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
        <label class="field" style="max-width:320px"><span>이 시각부터 개발자는 게임을 고칠 수 없어요 (한국 시간)</span><input class="input" type="datetime-local" name="devLockAt" value="${toKstInput(lock)}"></label>
        <p class="mini-hint">확정 일정: 12월 28일 05:00 게임 제출 마감. '바로 공개'는 이 칸과 상관없이 그 시각에 끝나요. 마감을 뒤로 미루면 그 사이 고친 게임은 <b>검토 후 공개</b>로 받아요.</p></fieldset>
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
  wireJumps(box);
  let cur = { siteOpen: !!cfg.siteOpen, playMode: cfg.playMode || "dev" };
  const drawTop = () => {
    const ph = phaseOf(cur), rec = recommendedPhase(), P = PHASES.find((p) => p.k === ph);
    top.innerHTML = `<section class="ad-now card t-${ph}"><span class="ad-now-ic">${icon(P.ic)}</span>
        <div><span class="ad-k">지금 방문자에게 보이는 모습</span><h2>${P.n}단계 · ${esc(P.t)}</h2><p>${P.see.map(esc).join(" · ")}</p></div>
        <a class="btn" href="#/" target="_blank" rel="noopener">${icon("eye")}방문자 화면 열기</a></section>
      <h2 class="st-h">${icon("bolt")}발표회 단계 <small>누르면 바로 바뀌어요</small></h2>
      <div class="phases" role="group" aria-label="발표회 단계">${PHASES.map((p) => `<button type="button" class="pz${p.k === ph ? " on" : ""}" data-phase="${p.k}" aria-pressed="${p.k === ph}">
        <span class="pz-top"><span class="pz-n num">${p.n}</span><span class="pz-ic">${icon(p.ic)}</span>${p.k === ph ? '<span class="pz-tag now">지금</span>' : p.k === rec ? '<span class="pz-tag rec">오늘 추천</span>' : ""}</span>
        <b>${esc(p.t)}</b><span class="pz-when">${esc(p.when)}</span><ul>${p.see.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
        <span class="pz-set">${esc(presetLines(p.feat).slice(0, 4).join(" · "))}</span>${p.k === ph ? `<span class="pz-redo">${icon("refresh")}누르면 기본값으로 되돌려요</span>` : ""}</button>`).join("")}</div>`;
  };
  drawTop();
  C.S.onCfg = (c) => { if (!c || !document.contains(top)) return; cur = { siteOpen: !!c.siteOpen, playMode: c.playMode || "dev" }; drawTop(); };
  top.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-phase]"); if (!b) return;
    const P = PHASES.find((p) => p.k === b.dataset.phase), same = P.k === phaseOf(cur);
    const warn = P.k === "prep" ? "방문자는 아무도 들어올 수 없게 돼요." : P.k === "day" ? "방문자는 입장 코드가 있어야 플레이할 수 있어요. 입장 코드를 컴퓨터실 화면에 띄워 주세요." : P.k === "open" ? "누구나 입장 없이 플레이하고 별점을 남길 수 있어요." : "누구나 구경할 수 있고, 플레이는 개발자만 할 수 있어요.";
    const list = `<ul class="preset-list">${presetLines(P.feat).map((l) => `<li>${esc(l)}</li>`).join("")}</ul><p class="mini-hint">그대로 두는 것: 게임별 랭킹 끄기 · 문구 · 마감 시각 · 코드 · 홍보판</p>`;
    if (!(await confirmBox(same ? `'${P.t}' 기본 설정으로 되돌릴까요?` : `'${P.t}' 단계로 바꿀까요?`, (same ? "이 단계에서 바꾼 스위치가 모두 아래 값으로 돌아가요." : esc(warn) + " 스위치도 이 단계의 기본값으로 한 번에 맞춰져요.") + list, { ok: same ? "되돌리기" : "바꾸기", danger: P.k === "prep" && !same }))) return;
    busy(b, true, "바꾸는 중…");
    try {
      try { await ops.applyPhase(P.cfg, P.feat); }
      catch (err) {
        if (!(err && err.code === "permission-denied")) throw err;
        // 8차 규칙 게시 전: 새 스위치(랭킹 숨기기) 없이 적용
        const { rankHide, ...old } = P.feat; await ops.applyPhase(P.cfg, old); toast("8차 보안 규칙을 게시하면 '랭킹 숨기기'까지 함께 맞춰져요", true);
      }
      cur = { ...P.cfg }; drawTop(); toast(same ? `'${P.t}' 기본 설정으로 되돌렸어요` : `'${P.t}' 단계로 바꿨어요. 방문자 화면에 바로 반영돼요.`);
    }
    catch (err) { busy(b, false); toast("바꾸지 못했어요 (" + ((err && err.code) || "오류") + ")", true); }
  });
  // 할 일 (숫자를 못 불러와도 나머지 화면은 그대로)
  (async () => {
    const [gs, dv, im, sp] = await Promise.allSettled([allGames(), db.collection("portal_devs").get(), db.collection("idmap").get(), db.collection("portal_prev").where("seen", "==", false).get()]);
    const nSelf = sp.status === "fulfilled" ? sp.value.size : 0;
    if (gs.status === "fulfilled") syncDevHash(gs.value);
    const list = gs.status === "fulfilled" ? gs.value : [];
    const rq = list.filter((g) => g.status === "review").length, live = Object.keys(C.S.catalog || {}).length;
    const nDev = (dv.status === "fulfilled" ? dv.value.size : 0), nRoster = (im.status === "fulfilled" ? im.value.size : 0);
    const nRev = Object.values(C.S.stats || {}).reduce((n, x) => n + ((x && x.count) || 0), 0), nAds = (C.S.ads || []).length;
    const item = (href, ic, b, small, hot) => `<li><a class="todo${hot ? " hot" : ""}" href="${href}"><span class="todo-ic">${icon(ic)}</span><span class="todo-t"><b>${b}</b><small>${small}</small></span><span class="todo-go" aria-hidden="true">${icon("right")}</span></a></li>`;
    $("[data-todo]", box).innerHTML = [
      item("#/admin/review", "check", rq ? `검토 대기 ${rq}개` : "검토할 게임 없음", rq ? "개발자가 공개를 기다리고 있어요" : "새 요청이 오면 여기에 숫자가 떠요", rq > 0),
      nSelf ? item("#/admin/review", "bell", `바로 공개된 게임 ${nSelf}개`, "확인하고, 문제가 있으면 이전 버전으로 되돌려요", true) : "",
      item("#/admin/games", "pad", `공개 중인 게임 ${nf.format(live)}개`, `전체 ${nf.format(list.length)}개 중`),
      item("#/admin/devs", "users", `개발자 ${nf.format(nRoster + nDev)}명`, `주제 선정 명단 자동 ${nRoster}명 + 직접 등록 ${nDev}명`),
      item("#/admin/reviews", "message", `별점·한줄평 ${nf.format(nRev)}개`, "심한 말은 숨길 수 있어요"),
      item("#/admin/ads", "megaphone", `홍보판 이미지 ${nAds}장`, nAds ? "홈 화면 홍보판에 나와요" : "없어도 게임 홍보 카드가 자동으로 나와요")
    ].join("");
  })();
  // 입장 코드
  const savePriv = (patch) => db.doc("portal/private").set({ labCode: priv.labCode, guestCode: priv.guestCode || "01010", ...patch }, { merge: true });
  $("[data-copy-url]", box).addEventListener("click", async () => { const ok = await copyText(SITE_URL); toast(ok ? "포털 주소를 복사했어요" : "복사하지 못했어요", !ok); });
  $("[data-newcode]", box).addEventListener("click", async (e) => {
    if (!(await confirmBox("입장 코드를 새로 만들까요?", "이미 입장한 사람은 그대로이고, 새로 입장하는 사람은 새 코드를 넣어야 해요.", { ok: "새로 만들기" }))) return;
    const btn = e.currentTarget; busy(btn, true, "바꾸는 중…");
    try { await ops.rotateLab(true); busy(btn, false); toast("새 입장 코드로 바꿨어요"); }
    catch (err) { busy(btn, false); toast("바꾸지 못했어요", true); }
  });
  // 입장 코드 (2분마다 바뀌면 남은 시간도 함께)
  mountLabCode($("[data-code]", box), { onCode: (c) => { priv.labCode = c; } });
  $("[data-rot]", box).addEventListener("change", async (e) => {
    const on = e.currentTarget.checked;
    if (on && !(await confirmBox("입장 코드를 2분마다 바꿀까요?", "컴퓨터실 TV(관리자 계정 전광판)나 '크게 띄우기' 화면에 코드가 크게 보여야 학생이 입장할 수 있어요. 칠판에 코드를 적어 두는 방식이면 켜지 마세요.", { ok: "켜기" }))) { e.currentTarget.checked = false; return; }
    try {
      await db.doc("portal/private").set({ labRotate: on, ...(on ? { labNext: firebase.firestore.Timestamp.fromMillis(Date.now() + LAB_ROT.every) } : {}) }, { merge: true });
      priv.labRotate = on; toast(on ? "이제 2분마다 새 코드로 바뀌어요" : "자동 바꾸기를 껐어요. 지금 코드가 그대로 유지돼요");
    } catch (err) { e.currentTarget.checked = !on; toast("저장하지 못했어요", true); }
  });
  $("[data-show-code]", box).addEventListener("click", () => {
    const d = openDialog(`<div class="code-show"><p class="cs-k">컴퓨터실 입장 코드</p><div class="code-huge num" data-huge></div><p>입장 화면에 학번 · 이름 · 이 코드를 넣어 주세요</p>
      <div class="acts"><button class="btn" data-fs>${icon("expand")}전체 화면</button><button class="btn primary" data-close>닫기</button></div></div>`, { cls: "code-dlg", label: "입장 코드" });
    mountLabCode($("[data-huge]", d.el));
    $("[data-fs]", d.el).addEventListener("click", () => { try { const p = d.el.requestFullscreen && d.el.requestFullscreen(); if (p && p.catch) p.catch(() => toast("이 기기에서는 전체 화면을 쓸 수 없어요", true)); } catch (err) { toast("이 기기에서는 전체 화면을 쓸 수 없어요", true); } });
  });
  $("[data-guest]", box).addEventListener("submit", async (e) => {
    e.preventDefault(); const v = e.currentTarget.guestCode.value.trim();
    if (!/^0\d{4}$/.test(v)) return toast("선생님 번호는 0으로 시작하는 5자리 숫자예요 (학번과 겹치지 않게)", true);
    try { await savePriv({ guestCode: v }); priv.guestCode = v; $("[data-guest-now]", box).textContent = v; toast("선생님 번호를 바꿨어요"); } catch (err) { toast("저장하지 못했어요", true); }
  });
  // 공개 · 숨기기 (8차): 버튼 하나가 '숨기기 ↔ 보이기'를 오간다
  const swBox = $("[data-sw]", box);
  const drawSw = () => {
    if (!document.contains(swBox)) return;
    const F = { ...FEAT_DEFAULT, ...C.S.feat }, past = Date.now() >= AUTO_PUB_END, ap = autoPubOn(F), allHid = !!(F.rankHide && F.rvHide);
    const row = (k, t, hid, d) => `<div class="tg-row"><span class="tg-t"><b>${t}</b><span class="tg-st ${hid ? "off" : "on"}">${icon(hid ? "eyeoff" : "eye")}${hid ? "숨김" : "보이는 중"}</span><small>${d}</small></span><button type="button" class="btn sm${hid ? " primary" : ""}" data-tg="${k}" aria-label="${t} ${hid ? "보이기" : "숨기기"}">${icon(hid ? "eye" : "eyeoff")}${hid ? "보이기" : "숨기기"}</button></div>`;
    swBox.innerHTML = `<div class="tg-row"><span class="tg-t"><b>게임 공개 방식</b><span class="tg-st ${ap ? "on" : "off"}">${ap ? icon("bolt") + "바로 공개" : icon("check") + "검토 후 공개"}</span>
        <small>${past ? "12월 28일 05:00 제출 마감이 지나서 <b>검토 후 공개</b>로 바뀌었어요. 마감 뒤 수정은 관리자가 확인하고 공개해요." : "바로 공개: 개발자가 '공개하기'로 바로 공개하고 관리자에게 알림이 와요 (이전 공개본은 '검토' 탭에서 되돌려요). 검토 후 공개: 관리자가 확인하고 공개. <b>12월 28일 05:00</b>에 저절로 검토 후 공개로 바뀌어요."}</small></span>
        ${past ? "" : `<button type="button" class="btn sm" data-tg="autoPub">${ap ? "검토 후 공개로" : "바로 공개로"}</button>`}</div>
      ${row("rankHide", "랭킹", !!F.rankHide, `숨기면 랭킹 메뉴·게임 랭킹·전광판이 가려져요. 기록은 계속 쌓여요.${F.rankOn ? "" : " (지금은 랭킹 기능이 꺼져 있어요 · '랭킹·좌석' 탭)"}`)}
      ${row("rvHide", "별점·한줄평", !!F.rvHide, "숨겨도 평가는 계속 저장돼요. 보이면 그동안 쌓인 평가가 한꺼번에 보여요.")}
      <div class="tg-all"><button type="button" class="btn${allHid ? " primary" : ""}" data-tg="all">${icon(allHid ? "eye" : "eyeoff")}${allHid ? "전체 보이기" : "전체 숨기기"}</button><small>랭킹과 별점·한줄평을 한 번에 ${allHid ? "보이게" : "숨겨요"}</small></div>`;
  };
  drawSw();
  C.S.onFeat = () => drawSw();
  swBox.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-tg]"); if (!b) return;
    const F = { ...FEAT_DEFAULT, ...C.S.feat }, k = b.dataset.tg;
    let part;
    if (k === "autoPub") {
      const on = !autoPubOn(F);
      const msg = on ? ["바로 공개로 바꿀까요?", "개발자가 검토 없이 바로 공개할 수 있어요. 공개되면 '할 일'과 '검토' 탭에 알림이 떠요. 12월 28일 05:00에 저절로 검토 후 공개로 돌아가요."] : ["검토 후 공개로 바꿀까요?", "이제부터 개발자는 '검토 요청'만 할 수 있어요. 이미 공개된 게임은 그대로예요."];
      if (!(await confirmBox(msg[0], msg[1], { ok: "바꾸기" }))) return;
      part = { autoPub: on };
    } else if (k === "all") { const hide = !(F.rankHide && F.rvHide); part = { rankHide: hide, rvHide: hide }; }
    else part = { [k]: !F[k] };
    busy(b, true, "바꾸는 중…");
    try {
      await ops.setFeat(part);
      const v = Object.values(part)[0];
      toast(k === "autoPub" ? "바꿨어요. 개발자 스튜디오에 바로 반영돼요." : `${k === "all" ? "랭킹과 별점·한줄평을" : k === "rankHide" ? "랭킹을" : "별점·한줄평을"} ${v ? "숨겼어요" : "다시 보이게 했어요"}`);
    } catch (err) {
      busy(b, false);
      toast(err && err.code === "permission-denied" ? ("rankHide" in part ? "8차 보안 규칙을 게시해야 '랭킹 숨기기'를 쓸 수 있어요" : "저장이 거부됐어요. 최신 보안 규칙(8차)을 게시했는지 확인해 주세요") : "바꾸지 못했어요 (" + ((err && err.code) || "오류") + ")", true);
    }
  });
  // 코드 직접 정하기: 입장 코드(4자리) · 운영 코드(6자리)
  $("[data-setlab]", box).addEventListener("submit", async (e) => {
    e.preventDefault(); const f2 = e.currentTarget, v = f2.lab.value.trim(), btn = $("button", f2);
    if (!/^\d{4}$/.test(v)) return toast("입장 코드는 숫자 4자리예요", true);
    if (v === priv.labCode) return toast("지금 코드와 같아요");
    busy(btn, true, "바꾸는 중…");
    try {
      const now = Date.now(), patch = { labCode: v, labPrev: priv.labCode || "", labPrevUntil: firebase.firestore.Timestamp.fromMillis(now + LAB_ROT.grace) };
      if (priv.labRotate) patch.labNext = firebase.firestore.Timestamp.fromMillis(now + LAB_ROT.every);
      await db.doc("portal/private").set(patch, { merge: true });
      priv.labCode = v; f2.lab.value = ""; toast("입장 코드를 " + v + "(으)로 정했어요");
    } catch (err) { toast("바꾸지 못했어요", true); }
    busy(btn, false);
  });
  // 운영 코드 5개 (9차): 역할마다 6자리, 서로 달라야 한다
  const rcBox = $("[data-rcodes]", box);
  const RC = () => ({ ...(priv.staffCodes || {}) });
  const drawRc = () => {
    const c = RC();
    rcBox.innerHTML = ROLE_ORDER.map((k) => { const R = STAFF_ROLES[k]; return `<li class="rc-row">
      <span class="rc-t"><b>${esc(R.t)}</b><small>${esc(R.d)}${R.zone ? ` · <span class="num">${zoneSeats(R.zone).join("·")}</span>번` : ""}</small></span>
      <b class="code-mid num" data-rc="${k}">${esc(c[k] || "없음")}</b>
      <form class="row-acts" data-rcset="${k}" novalidate><button type="button" class="btn sm" data-rcnew="${k}">${icon("refresh")}무작위</button><input class="input num" name="v" maxlength="6" inputmode="numeric" autocomplete="off" placeholder="6자리" aria-label="${esc(R.t)} 코드 직접 정하기" style="max-width:110px"><button class="btn sm" type="submit">${icon("check")}정하기</button></form></li>`; }).join("");
    $("[data-rcall]", box).hidden = ROLE_ORDER.every((k) => c[k]);
  };
  drawRc();
  const rcTaken = (v, k) => { const c = RC(); return v === priv.labCode || v === priv.guestCode || ROLE_ORDER.some((o) => o !== k && c[o] === v); };
  const saveRc = async (patch) => {
    const next = { ...RC(), ...patch };
    // 옛 운영 코드 하나(staffCode)는 지운다 → 그 코드로는 '모든 화면' 기기를 새로 등록할 수 없다
    await db.doc("portal/private").set({ staffCodes: next, staffCode: DEL() }, { merge: true });
    priv.staffCodes = next; delete priv.staffCode; drawRc();
  };
  const newRc = (k) => { let v = code6(); while (rcTaken(v, k)) v = code6(); return v; };
  rcBox.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-rcnew]"); if (!b) return;
    const k = b.dataset.rcnew, R = STAFF_ROLES[k];
    if (RC()[k] && !(await confirmBox(`'${R.t}' 코드를 새로 만들까요?`, "이미 등록된 기기는 그대로 써요. 새 기기만 새 코드를 넣어요.", { ok: "새로 만들기" }))) return;
    const v = newRc(k); busy(b, true, "만드는 중…");
    try { await saveRc({ [k]: v }); toast(`${R.t} 코드: ${v}`); } catch (err) { busy(b, false); toast(err && err.code === "permission-denied" ? "9차 보안 규칙을 게시해야 해요" : "만들지 못했어요", true); }
  });
  rcBox.addEventListener("submit", async (e) => {
    e.preventDefault(); const f2 = e.target.closest("[data-rcset]"); if (!f2) return;
    const k = f2.dataset.rcset, R = STAFF_ROLES[k], v = f2.v.value.trim(), btn = $("button[type=submit]", f2);
    if (!/^\d{6}$/.test(v)) return toast("운영 코드는 숫자 6자리예요 (학생이 짐작하기 어렵게)", true);
    if (rcTaken(v, k)) return toast("다른 코드와 같으면 안 돼요 (입장 코드·선생님 번호·다른 역할 코드)", true);
    if (RC()[k] && !(await confirmBox(`'${R.t}' 코드를 ${v}(으)로 바꿀까요?`, "이미 등록된 기기는 그대로 써요. 새 기기만 새 코드를 넣어요.", { ok: "바꾸기" }))) return;
    busy(btn, true, "바꾸는 중…");
    try { await saveRc({ [k]: v }); toast(`${R.t} 코드를 ${v}(으)로 정했어요`); } catch (err) { busy(btn, false); toast(err && err.code === "permission-denied" ? "9차 보안 규칙을 게시해야 해요" : "바꾸지 못했어요", true); }
  });
  $("[data-rcall]", box).addEventListener("click", async (e) => {
    const c = RC(), patch = {}; ROLE_ORDER.forEach((k) => { if (!c[k]) { let v = code6(); while (rcTaken(v, k) || Object.values(patch).includes(v)) v = code6(); patch[k] = v; } });
    const b = e.currentTarget; busy(b, true, "만드는 중…");
    try { await saveRc(patch); toast("운영 코드를 만들었어요"); } catch (err) { toast(err && err.code === "permission-denied" ? "9차 보안 규칙을 게시해야 해요" : "만들지 못했어요", true); }
    busy(b, false);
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
const entry = (g) => catalogEntry(g);
// 공개 목록에 '만든 사람 표시'(학번을 줄인 값)를 넣는다: 발표회 날 자기 게임에는 별점을 못 남기게
async function entryOf(g) { return catalogEntry({ ...g, devHash: g.devSn && g.devSn !== "00000" ? await devHash(g.devSn) : "" }); }
async function syncDevHash(list) {
  try {
    const cat = C.S.catalog || {}, b = db.batch(); let n = 0;
    for (const g of list) { if (cat[g.id] && !cat[g.id].devHash && g.devSn && g.devSn !== "00000") { b.update(db.doc("portal/catalog"), FP("games", g.id, "devHash"), await devHash(g.devSn)); n++; } }
    if (n) await b.commit();
  } catch (e) {}
}
const makeCardMedia = (gid, md) => cardMedia(md);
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
  b.update(db.doc("portal/catalog"), FP("games", g.id), await entryOf(g));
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
  b.update(db.doc("portal/catalog"), FP("games", g.id), await entryOf(g));
  b.update(db.doc("portal_games/" + g.id), { status: "live" });
  await b.commit();
}
function gameItem(g, acts) {
  const st = C.S.stats[g.id], a = avg(st);
  const badge = g.status === "live" ? '<span class="badge live">공개 중</span>' : g.status === "review" ? '<span class="badge review">검토 대기</span>' : g.status === "hidden" ? '<span class="badge hidden">공개 중지</span>' : g.status === "rejected" ? '<span class="badge rejected">보완 요청함</span>' : `<span class="badge draft">${g.publishedAt ? "공개 중 · 수정 중" : "작업 중"}</span>`;
  return `<li class="item">${safeImg(g.icon) ? `<img class="ii" src="${safeImg(g.icon)}" alt="" width="56" height="56">` : `<span class="ii-ph">${icon("image")}</span>`}
    <div><h3>${esc(g.title)} ${badge}${g.isTest ? ' <span class="badge test">테스트</span>' : ""}</h3><p>${esc(g.devName)} (${esc(g.devSn)})${g.playTime ? " · " + esc(PLAY_TIME[g.playTime] || "") : ""} · ${esc(when(g.updatedAt))}${a ? ` · ★${a} (${st.count}명)` : ""}${g.hosts && g.hosts.length ? ` · 외부 주소 ${g.hosts.length}개` : ""}</p></div>
    <div class="row-acts">${acts}</div></li>`;
}

/* ---------- 검토 ---------- */
const FIX_CHIPS = ["점수가 전송되지 않아요", "게임이 끝나지 않아요", "플레이 방법 설명이 부족해요", "대표 이미지가 잘 안 보여요", "글자가 너무 작아요", "너무 어려워요", "오류가 나요", "부적절한 표현이 있어요"];
async function review(box) {
  box.innerHTML = `<div data-selfpub></div><div class="card panel"><h2>${icon("check")}검토 대기</h2><p>개발자가 검토를 요청한 게임이에요. <b>직접 플레이해 보기</b>로 점수가 잘 들어오는지 확인한 뒤 공개해요. 고칠 점이 있으면 메모를 적어 <b>보완 요청</b>을 보내요. 개발자 스튜디오에 메모가 그대로 보이고, 고친 뒤 다시 검토 요청을 할 수 있어요.</p><ul class="list" data-l><li class="item skel" style="height:86px"></li></ul></div>`;
  selfPubList($("[data-selfpub]", box));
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
    <section class="gd-sec"><h3>${icon("pad")}플레이 방법</h3>${g.keys ? `<p class="gd-text"><b>조작:</b> ${esc(g.keys)}</p>` : (g.controls || []).length ? `<p class="rv-ctl">${g.controls.filter((k) => CONTROL[k]).map((k) => `<span class="chip">${esc(CONTROL[k].l)}</span>`).join("")}</p>` : ""}<p class="gd-text">${esc(g.howto || "(설명 없음)")}</p><div class="shots">${(md.howto || []).map((s, i) => `<figure class="shot"><img src="${safeImg(s)}" alt="" width="640" height="400">${(g.captions || [])[i] ? `<figcaption>${esc(g.captions[i])}</figcaption>` : ""}</figure>`).join("")}</div></section>
    <section class="gd-sec"><h3>${icon("code")}게임 파일 점검</h3>
      <dl class="kv"><dt>크기</dt><dd class="num">${nf.format(Math.round((g.htmlSize || html.length) / 1024))}KB</dd><dt>점수 규칙</dt><dd>${esc(ruleShort(g.scoreRule))}${scoreItem(g.scoreRule).max ? ` · 최고 ${nf.format(scoreItem(g.scoreRule).max)}` : ""}${g.sig ? ` · <span class="badge live">점수 신호 확인 ✓</span>` : ""}</dd></dl>
      ${scan.warns.map((w) => `<p class="note warn">${icon("alert")}<span>${esc(w)}</span></p>`).join("")}
      ${scan.hosts.length ? `<p class="note warn">${icon("alert")}<span>인터넷에서 불러오는 주소: ${scan.hosts.map((h) => `<code>${esc(h)}</code>`).join(" ")}<br>알려진 라이브러리 주소(cdnjs, jsdelivr 등)인지 확인해 주세요.</span></p>` : `<p class="note">${icon("check")}<span>외부 주소 없음</span></p>`}
      <div class="preview-stage" data-stage></div><div class="row-acts"><button class="btn sm soft" data-run>${icon("play")}직접 플레이해 보기</button><span class="score-pill" style="background:var(--bg-2);color:var(--ink-2)" data-pill>점수 대기</span></div></section>
    <section class="gd-sec rv-fix"><h3>${icon("message")}보완 요청 메모 <small>고칠 점이 있을 때만</small></h3>
      <p class="mini-hint">누르면 메모에 들어가요. 개발자 스튜디오에 '기획자 메모'로 그대로 보여요.</p>
      <div class="rv-chips">${FIX_CHIPS.map((t) => `<button type="button" class="chip-btn" data-chip>${esc(t)}</button>`).join("")}</div>
      <textarea class="textarea" data-note maxlength="200" rows="3" aria-label="보완 요청 메모">이런 부분 한 번만 더 확인해 주세요: </textarea></section>
    <div class="acts"><button class="btn" data-reject>${icon("message")}보완 요청 보내기</button><button class="btn primary" data-pub>${icon("check")}공개하기</button></div>`;
  const noteEl = $("[data-note]", d.el);
  $(".rv-chips", d.el).addEventListener("click", (e) => {
    const b = e.target.closest("[data-chip]"); if (!b) return;
    const t = b.textContent, v = noteEl.value.trim();
    if (v.includes(t)) return;
    noteEl.value = (v.endsWith(":") ? v + " " : v ? v + " / " : "") + t; b.classList.add("on"); noteEl.focus();
  });
  $("[data-run]", d.el).addEventListener("click", () => {
    if (!html) return toast("게임 파일이 없어요", true);
    if (runner) runner.destroy();
    runner = mountGame($("[data-stage]", d.el), html, { rule: g.scoreRule, onScore: (s, s2) => { $("[data-pill]", d.el).textContent = "받은 점수: " + scoreText(s, g.scoreRule, s2); } });
  });
  $("[data-pub]", d.el).addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    if (!(await confirmBox(`'${g.title}'을 공개할까요?`, "바로 홈 화면 게임 목록에 올라가요. 직접 플레이해서 점수가 들어오는 것까지 확인했는지 한 번 더 봐 주세요.", { ok: "공개하기" }))) return;
    busy(btn, true, "공개하는 중…");
    try { await publish(g); toast("공개했어요"); d.close("ok"); await C.ctx.reload(); done(); }
    catch (err) { busy(btn, false); toast(err.message || "공개하지 못했어요", true); }
  });
  $("[data-reject]", d.el).addEventListener("click", async (e) => {
    const btn = e.currentTarget, note = noteEl.value.trim();
    if (!note || /확인해 주세요:$/.test(note)) { toast("무엇을 고치면 좋을지 메모에 적어 주세요", true); noteEl.focus(); return; }
    if (!(await confirmBox("보완 요청을 보낼까요?", "게임은 공개되지 않고 개발자에게 메모가 전달돼요. 개발자가 고친 뒤 다시 검토 요청을 하면 이 탭에 다시 올라와요.", { ok: "보완 요청 보내기" }))) return;
    busy(btn, true, "보내는 중…");
    try { await db.doc("portal_games/" + g.id).update({ status: "rejected", reviewNote: note.slice(0, 200) }); toast("보완 요청을 보냈어요"); d.close("ok"); done(); }
    catch (err) { busy(btn, false); toast("처리하지 못했어요", true); }
  });
}

/* 바로 공개된 게임 (7차): 확인 표시 · 이전 공개본으로 되돌리기 */
async function selfPubList(box) {
  let list = [];
  try { list = (await db.collection("portal_prev").orderBy("at", "desc").limit(30).get()).docs.map((d) => ({ id: d.id, ...d.data() })); } catch (e) { return; }
  if (!list.length) { box.innerHTML = ""; return; }
  const unseen = list.filter((x) => !x.seen).length;
  box.innerHTML = `<div class="card panel selfpub"><h2>${icon("bell")}바로 공개된 게임 ${unseen ? `<span class="cnt">${unseen}</span>` : ""}</h2>
    <p>'바로 공개' 동안 개발자가 직접 공개한 기록이에요. 직접 해 보고 문제가 있으면 <b>이전 버전으로 되돌리기</b>를 눌러요. 처음 공개한 게임이면 공개를 멈춰요.</p>
    <ul class="list">${list.map((x) => { const live = C.S.catalog[x.id]; return `<li class="item${x.seen ? " seen" : ""}">${live && safeImg(live.icon) ? `<img class="ii" src="${safeImg(live.icon)}" alt="" width="48" height="48">` : `<span class="ii-ph">${icon("pad")}</span>`}
      <div><h3>${esc(x.title || (live && live.title) || x.id)} ${x.seen ? '<span class="badge draft">확인함</span>' : '<span class="badge review">새로 공개됨</span>'}${x.rolled ? ' <span class="badge hidden">되돌림</span>' : ""}</h3><p>${esc(when(x.at))} · ${x.entry ? "수정본 공개 (이전 공개본 있음)" : "처음 공개"}</p></div>
      <div class="row-acts">${live ? `<a class="btn sm ghost" href="#/g/${encodeURIComponent(x.id)}" target="_blank" rel="noopener">${icon("eye")}게임 보기</a>` : ""}${x.seen ? "" : `<button class="btn sm" data-seen="${esc(x.id)}">${icon("check")}확인했어요</button>`}${x.rolled ? "" : `<button class="btn sm danger" data-roll="${esc(x.id)}">${icon("history")}${x.entry ? "이전 버전으로 되돌리기" : "공개 멈추기"}</button>`}</div></li>`; }).join("")}</ul></div>`;
  box.onclick = async (e) => {
    const sn = e.target.closest("[data-seen]"), rb = e.target.closest("[data-roll]");
    if (sn) { try { await db.doc("portal_prev/" + sn.dataset.seen).update({ seen: true }); selfPubList(box); } catch (err) { toast("처리하지 못했어요", true); } return; }
    if (!rb) return;
    const x = list.find((y) => y.id === rb.dataset.roll);
    if (!(await confirmBox(x.entry ? "이전 공개본으로 되돌릴까요?" : "공개를 멈출까요?", x.entry ? "게임 파일·그림·소개가 바로 전 공개본으로 돌아가요. 개발자의 작업본은 그대로 남아서, 고친 뒤 다시 공개할 수 있어요." : "처음 공개한 게임이라 되돌릴 이전 버전이 없어요. 홈 목록에서 내려가고, 개발자가 고친 뒤 다시 공개할 수 있어요.", { ok: x.entry ? "되돌리기" : "공개 멈추기", danger: true }))) return;
    busy(rb, true, "되돌리는 중…");
    try { await rollback(x); toast(x.entry ? "이전 공개본으로 되돌렸어요" : "공개를 멈췄어요"); await C.ctx.reload(); selfPubList(box); }
    catch (err) { busy(rb, false); toast("되돌리지 못했어요 (" + ((err && err.code) || err.message || "오류") + ")", true); }
  };
}
async function rollback(x) {
  const gid = x.id, b = db.batch();
  const note = "관리자가 이전 공개본으로 되돌렸어요. 고친 뒤 다시 공개해 주세요.";
  if (!x.entry || !x.html) {
    b.update(db.doc("portal/catalog"), FP("games", gid), DEL());
    b.update(db.doc("portal_games/" + gid), { status: "hidden", reviewNote: "관리자가 공개를 멈췄어요. 고친 뒤 다시 공개해 주세요." });
  } else {
    const pm = await db.doc("portal_prevMedia/" + gid).get(), md = pm.exists ? pm.data() : null;
    b.set(db.doc("portal_files/" + gid), { html: x.html });
    if (md && md.cover) { b.set(db.doc("portal_media/" + gid), { cover: md.cover, howto: md.howto || [] }); putCardMedia(b, gid, await cardMedia(md)); }
    b.update(db.doc("portal/catalog"), FP("games", gid), x.entry);
    b.update(db.doc("portal_games/" + gid), { status: "draft", reviewNote: note });
  }
  b.update(db.doc("portal_prev/" + gid), { seen: true, rolled: true });
  await b.commit();
}

/* ---------- 게임 ---------- */
async function games(box) {
  box.innerHTML = `<div class="card panel"><div class="row-acts"><h2 style="flex:1">${icon("pad")}모든 게임</h2><a class="btn sm soft" href="#/studio/new">${icon("plus")}테스트 게임 만들기</a></div>
    <details class="guide btn-guide"><summary>${icon("info")}버튼 설명</summary><dl class="kv">
      <dt>대신 고치기</dt><dd>개발자 대신 글·그림·파일을 고쳐요. <b>임시 저장</b>하면 작업본만 바뀌고, 공개 중인 화면은 그대로예요. 다 고쳤으면 여기서 <b>지금 작업본 공개</b>를 눌러 반영해요.</dd>
      <dt>공개 중지 · 다시 공개</dt><dd>홈 목록에서 잠시 내리거나 다시 올려요. 기록·별점은 지워지지 않아요.</dd>
      <dt>홈 카드 그림 새로 만들기</dt><dd>홈 게임 카드와 홍보판에 쓰는 작은 그림을 대표 이미지에서 다시 만들어요. 카드 그림이 비어 있거나 예전 그림이 보일 때만 눌러요.</dd>
      <dt>테스트 표시</dt><dd>연습용 게임이라는 표시예요. '테스트' 배지가 붙고, 무작위 게임·홍보판·전광판에서 빠지고, 평가 데이터에는 '테스트'로 표시돼요.</dd>
      <dt>삭제(휴지통)</dt><dd>게임과 파일·이미지를 완전히 지워요. 되돌릴 수 없어요.</dd></dl></details>
    <ul class="list" data-l><li class="item skel" style="height:86px"></li></ul></div>`;
  let list; try { list = await allGames(); } catch (e) { return fail(box, e); }
  list.sort((a, b) => a.title.localeCompare(b.title, "ko"));
  const ul = $("[data-l]", box);
  if (!list.length) { ul.innerHTML = `<li class="note">${icon("info")}<span>아직 게임이 없어요.</span></li>`; return; }
  ul.innerHTML = list.map((g) => gameItem(g, [
    `<a class="btn sm" href="#/studio/${esc(g.id)}">${icon("edit")}대신 고치기</a>`,
    g.status === "live" ? `<button class="btn sm" data-a="hide" data-id="${esc(g.id)}">${icon("eyeoff")}공개 중지</button>` : (g.publishedAt || g.status === "hidden") ? `<button class="btn sm" data-a="show" data-id="${esc(g.id)}">${icon("eye")}다시 공개</button>` : "",
    g.status === "live" ? `<button class="btn sm" data-a="thumb" data-id="${esc(g.id)}">${icon("image")}홈 카드 그림 새로 만들기</button>` : "",
    (g.status === "draft" || g.status === "rejected") && g.icon ? `<button class="btn sm soft" data-a="pub" data-id="${esc(g.id)}">${icon("upload")}지금 작업본 공개</button>` : "",
    `<button class="btn sm" data-a="test" data-id="${esc(g.id)}">${icon("wrench")}${g.isTest ? "테스트 해제" : "테스트 표시"}</button>`,
    `<button class="btn sm icon danger" data-a="del" data-id="${esc(g.id)}" aria-label="${esc(g.title)} 삭제">${icon("trash")}</button>`
  ].join(""))).join("");
  ul.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-a]"); if (!b) return;
    const g = list.find((x) => x.id === b.dataset.id), a = b.dataset.a;
    try {
      if (a === "hide") { if (!(await confirmBox(`'${g.title}' 공개를 멈출까요?`, "홈 목록과 전광판에서 바로 빠져요. 기록·별점은 그대로 남고, '다시 공개'로 되돌릴 수 있어요.", { ok: "공개 중지" }))) return; await unpublish(g); toast("공개를 멈췄어요"); }
      if (a === "show") { if (!(await confirmBox(`'${g.title}'을 다시 공개할까요?`, "마지막으로 공개했던 내용으로 홈 목록에 다시 올라가요.", { ok: "다시 공개" }))) return; busy(b, true, "공개하는 중…"); await republish(g); toast("다시 공개했어요"); }
      if (a === "thumb") {
        busy(b, true, "만드는 중…");
        const m = await db.doc("portal_media/" + g.id).get();
        if (!m.exists) throw new Error("공개된 이미지가 없어요. '다시 공개'를 먼저 해 주세요.");
        const bt = db.batch(); putCardMedia(bt, g.id, await makeCardMedia(g.id, m.data())); await bt.commit();
        toast("카드 그림을 다시 만들었어요");
      }
      if (a === "pub") { if (!(await confirmBox("작업본을 바로 공개할까요?", "검토 요청 없이 지금 저장된 작업본을 공개해요."))) return; busy(b, true, "공개하는 중…"); await publish(g); toast("공개했어요"); }
      if (a === "test") {
        const v = !g.isTest;
        if (!(await confirmBox(v ? "테스트 게임으로 표시할까요?" : "테스트 표시를 뺄까요?", v ? "'테스트' 배지가 붙고 무작위 게임·홍보판·전광판에서 빠지고, 평가 데이터에는 '테스트'로 표시돼요." : "일반 게임처럼 무작위 게임·홍보판·전광판에 들어가요.", { ok: v ? "테스트로 표시" : "표시 빼기" }))) return;
        const bt = db.batch();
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

/* ---------- 대표 이미지 모아보기 (홈 홍보판은 여기서 '보이는 중'인 이미지 중 무작위) ---------- */
async function ads(box) {
  box.innerHTML = `<div class="card panel"><p>불러오는 중…</p></div>`;
  let hide;
  try { const s = await db.doc("portal/ads").get(); hide = (s.exists && Array.isArray(s.data().hide)) ? s.data().hide.slice() : []; } catch (e) { return fail(box, e); }
  const cat = C.S.catalog || {}, list = Object.keys(cat).filter((id) => cat[id] && cat[id].title).map((id) => ({ id, ...cat[id] })).sort((a, b) => a.title.localeCompare(b.title, "ko"));
  const shown = () => list.filter((g) => !hide.includes(g.id) && !g.isTest).length;
  box.innerHTML = `<div class="card panel"><h2>${icon("image")}대표 이미지 모아보기 <small data-cnt></small></h2>
      <p>공개된 게임의 대표 이미지예요. <b>홈 홍보판</b>은 '보이는 중'인 이미지 중에서 무작위로 골라 흘려 보내요(테스트 게임 제외). 따로 광고를 만들 필요는 없어요.</p>
      <p class="mini-hint">부적절한 이미지는 <b>숨기기</b>를 눌러요. 숨긴 게임은 홍보판에서 빠지고, 홈 카드·상세 화면에서도 대표 이미지 대신 아이콘이 보여요. 개발자에게 이미지를 바꿔 달라고 알려 주세요.</p>
      ${list.length ? `<ul class="cover-grid" data-l>${list.map((g) => `<li class="cv-item" data-gid="${esc(g.id)}"><button type="button" class="cv-img" data-big aria-label="${esc(g.title)} 대표 이미지 크게 보기"><span class="cv-ph">${safeImg(g.icon) ? `<img src="${safeImg(g.icon)}" alt="" width="64" height="64">` : icon("image")}</span></button>
        <div class="cv-meta"><b>${esc(g.title)}</b><span>${esc(g.devName || "")}${g.isTest ? " · 테스트" : ""}</span></div>
        <div class="cv-acts"><span class="cv-state" data-st></span><button type="button" class="btn sm" data-tog></button></div></li>`).join("")}</ul>` : `<p class="note">${icon("info")}<span>아직 공개된 게임이 없어요. 게임을 공개하면 여기에 대표 이미지가 모여요.</span></p>`}
    </div>`;
  const paint = () => {
    $$(".cv-item", box).forEach((li) => {
      const off = hide.includes(li.dataset.gid);
      li.classList.toggle("off", off);
      $("[data-st]", li).innerHTML = off ? `${icon("eyeoff")}숨김` : `${icon("eye")}보이는 중`;
      $("[data-tog]", li).innerHTML = off ? `${icon("eye")}다시 보이기` : `${icon("eyeoff")}숨기기`;
    });
    const c = $("[data-cnt]", box); if (c) c.textContent = `홍보판 ${shown()}장 · 숨김 ${hide.filter((id) => cat[id]).length}장`;
  };
  paint();
  // 작은 카드 그림(640×360)을 차례로 불러온다
  (async () => {
    for (const g of list) {
      if (!document.contains(box)) return;
      try {
        const t = await db.doc("portal_thumbs/" + g.id).get(), img = t.exists ? safeImg(t.data().img) : "";
        const li = $(`.cv-item[data-gid="${CSS.escape(g.id)}"] .cv-img`, box);
        if (li && img) li.innerHTML = `<img src="${img}" alt="${esc(g.title)} 대표 이미지" width="640" height="360" loading="lazy">`;
      } catch (e) {}
    }
  })();
  box.addEventListener("click", async (e) => {
    const li = e.target.closest(".cv-item"); if (!li) return;
    const g = list.find((x) => x.id === li.dataset.gid);
    if (e.target.closest("[data-big]")) {
      const d = openDialog(`<button class="btn icon dlg-close" data-close aria-label="닫기">${icon("close")}</button><div class="gd-body" style="padding-top:28px"><h2>${esc(g.title)}</h2><div class="prev-cover-box"><p>불러오는 중…</p></div></div>`, { label: g.title + " 대표 이미지" });
      try { const m = await db.doc("portal_media/" + g.id).get(), cv = m.exists ? safeImg(m.data().cover) : ""; $(".prev-cover-box", d.el).innerHTML = cv ? `<img class="prev-cover" src="${cv}" alt="${esc(g.title)} 대표 이미지" width="1600" height="900">` : `<p class="note">${icon("image")}<span>대표 이미지가 없어요.</span></p>`; }
      catch (err) { $(".prev-cover-box", d.el).innerHTML = `<p class="note warn">${icon("alert")}<span>불러오지 못했어요.</span></p>`; }
      return;
    }
    const b = e.target.closest("[data-tog]"); if (!b) return;
    const off = hide.includes(g.id);
    if (!off && !(await confirmBox(`'${g.title}' 대표 이미지를 숨길까요?`, "홍보판에서 빠지고, 홈 카드·상세 화면에서도 대표 이미지 대신 아이콘이 보여요. 언제든 '다시 보이기'로 되돌릴 수 있어요.", { ok: "숨기기" }))) return;
    const next = off ? hide.filter((x) => x !== g.id) : hide.concat(g.id);
    busy(b, true, "저장하는 중…");
    try { await db.doc("portal/ads").set({ hide: next.filter((id) => cat[id]).slice(0, 200), updatedAt: TS() }); hide = next; if (C.S.ads) C.S.ads.hide = hide.slice(); busy(b, false); paint(); toast(off ? "다시 보이게 했어요" : "숨겼어요"); }
    catch (err) { busy(b, false); toast("저장하지 못했어요", true); }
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

/* ---------- 랭킹·좌석 (3차) ---------- */
function code6() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(100000 + (a[0] % 900000)); }
async function rankGameIds() {
  const ids = new Set(Object.keys(C.S.catalog || {}));
  try { (await allGames()).forEach((g) => ids.add(g.id)); } catch (e) {}
  return Array.from(ids);
}
async function wipeRanks() {
  for (const gid of await rankGameIds()) {
    for (;;) {
      const qs = await ops.runsRef(gid).limit(400).get();
      if (qs.empty) break;
      const b = db.batch(); qs.docs.forEach((d) => b.delete(d.ref)); await b.commit();
    }
  }
  await wipe("portal_rewards");
  for (const col of ["portal_done", "portal_queue"]) { try { await wipe(col); } catch (e) { /* 4차 보안 규칙 게시 전 */ } }
}
async function live(box) {
  box.innerHTML = `<div class="card panel"><p>불러오는 중…</p></div>`;
  let feat = {}, featOk = true, priv = {};
  try { const s = await db.doc("portal/features").get(); feat = s.exists ? s.data() : {}; } catch (e) { featOk = false; }
  try { const p = await db.doc("portal/private").get(); priv = p.exists ? p.data() : {}; } catch (e) {}
  const F = { ...FEAT_DEFAULT, ...feat };
  const cat = C.S.catalog || {}, gl = Object.keys(cat).filter((id) => cat[id] && cat[id].title).map((id) => ({ id, ...cat[id] }));
  const opt = (n, cur, zero) => `<option value="${n}" ${n === cur ? "selected" : ""}>${n === 0 ? zero : n + (zero === "안 줌" ? "등까지" : "개")}</option>`;
  box.innerHTML = `${!featOk ? `<p class="note danger">${icon("alert")}<span><b>새 보안 규칙(4차)을 게시해야 이 탭을 쓸 수 있어요.</b> 기획자에게 받은 규칙 파일을 Firebase 콘솔 → Firestore → 규칙에 통째로 붙여 넣고 '게시'를 눌러 주세요. 게시 전에도 포털의 다른 기능은 그대로 동작해요.</span></p>` : ""}
    <div class="ad-grid">
      <form class="card panel" data-feat novalidate>
        <h2>${icon("bolt")}기능 켜기</h2>
        <label class="switch-row"><input type="checkbox" name="rankOn" ${F.rankOn ? "checked" : ""}><span><b>랭킹 기능 켜기</b><small>위쪽 메뉴에 '랭킹'이 생기고, 게임 상세에 TOP 10이 보여요. 꺼 두어도 기록은 계속 쌓여요. 잠깐 가리기만 하려면 '홈'의 '랭킹 숨기기' 버튼을 써요.</small></span></label>
        <label class="switch-row"><input type="checkbox" name="rankDup" ${F.rankDup ? "checked" : ""}><span><b>한 사람 여러 기록 보이기</b><small>끄면(기본) 같은 학생은 가장 좋은 기록 하나만 랭킹에 올라가요. 켜면 같은 사람의 기록도 여러 줄 보여요.</small></span></label>
        <label class="switch-row"><input type="checkbox" name="devPlay" ${F.devPlay ? "checked" : ""}><span><b>개발자 계정으로 플레이 허용</b><small>컴퓨터실 모드에서도 '개발자 로그인'을 한 개발자가 바로 게임을 해 볼 수 있어요. 이때 기록도 랭킹에 들어가요 (한 사람 최고 기록 하나). 추가 간식·도장은 입장한 학생만이에요.</small></span></label>
        <label class="switch-row"><input type="checkbox" name="sfx" ${F.sfx !== false ? "checked" : ""}><span><b>포털 효과음</b><small>버튼·별점·입장 효과음이에요. 발표회 당일에도 켜져 있어요 (학교 PC는 원래 소리가 꺼져 있어서 PC마다 조절해요). 끄면 모든 화면에서 소리가 안 나요.</small></span></label>
        <label class="switch-row"><input type="checkbox" name="seatOn" ${F.seatOn ? "checked" : ""}><span><b>좌석 자동 표시</b><small>자리 번호를 정해 둔 컴퓨터실 PC에서 학생이 입장하면 '사용 중', 별점까지 끝내면 '빈자리'로 바뀌어요.</small></span></label>
        <fieldset class="set-sec"><legend>랭킹 추가 간식 <small>컴퓨터실에서 입장한 학생만</small></legend>
          <div class="two">
            <label class="field"><span>몇 등까지 줄까요</span><select class="input" name="rewardTop">${[0, 1, 2, 3, 4, 5, 10].map((n) => opt(n, F.rewardTop, "안 줌")).join("")}</select></label>
            <label class="field"><span>한 사람당 최대</span><select class="input" name="rewardCap">${[0, 1, 2, 3, 5, 10].map((n) => opt(n, F.rewardCap, "제한 없음")).join("")}</select></label>
          </div>
          <p class="mini-hint">새로 그 등수 안에 든 기록이 운영 화면 '추가 간식'에 올라와요. 한 사람당 최대 개수는 운영 화면에 경고로 보여 주고, 실제로 줄지는 안내 부원이 정해요.</p></fieldset>
        <div class="row-acts"><button class="btn primary" type="submit" ${featOk ? "" : "disabled"}>${icon("check")}저장</button></div>
      </form>
      <div class="ad-col">
        <div class="card panel code-card"><h2>${icon("shield")}운영 코드 <small>역할마다 다른 코드</small></h2>
          <p>코드를 넣은 기기는 그 역할의 화면만 보여요. 바꾸기는 <a href="#/admin">관리자 홈 → 코드</a>에서 해요.</p>
          <ul class="rc-list ro">${ROLE_ORDER.map((k) => `<li class="rc-row"><span class="rc-t"><b>${esc(STAFF_ROLES[k].t)}</b><small>${esc(STAFF_ROLES[k].d)}</small></span><b class="code-mid num">${esc((priv.staffCodes || {})[k] || "없음")}</b></li>`).join("")}</ul>
          <div class="row-acts"><a class="btn primary" href="#/staff">${icon("grid")}운영 한눈에 열기</a><a class="btn" href="#/staff/cap">${icon("key")}키캡</a><a class="btn" href="#/staff/ready">${icon("list")}준비 점검</a><a class="btn ghost" href="#/rank/tv">${icon("tv")}랭킹 전광판</a></div></div>
        <div class="card panel"><h2>${icon("users")}운영 기기 <small data-scount></small></h2>
          <ul class="staff-list" data-slist><li class="skel" style="height:40px"></li></ul>
          <p class="mini-hint">운영 코드를 바꿔도 이미 등록된 기기는 그대로예요. 기기를 잃어버렸거나 발표회가 끝나면 내보내 주세요.</p>
          <button type="button" class="btn danger sm" data-dropall hidden>${icon("logout")}모두 내보내기</button></div>
      </div>
    </div>
    <section class="card panel" id="seatlink"><h2>${icon("seat")}자리 ↔ 컴퓨터 연결 <small data-lcount></small></h2>
      <p>자리 번호를 정한 컴퓨터는 그 자리에 묶여요 (한 자리에 컴퓨터 하나, 컴퓨터 하나에 자리 하나). 컴퓨터를 바꿨거나 번호를 잘못 눌렀다는 보고가 오면, 여기서 그 자리의 연결을 풀고 그 컴퓨터에서 다시 정하게 해 주세요. 연결을 풀면 그 컴퓨터의 자리 번호는 1분 안에 저절로 지워져요.</p>
      <div class="link-grid" data-links><span class="skel" style="height:60px"></span></div>
      <div class="row-acts" style="margin-top:12px"><button type="button" class="btn danger sm" data-unall hidden>${icon("trash")}연결 모두 풀기</button></div>
      <p class="mini-hint">학교 컴퓨터는 껐다 켜면 브라우저 기록이 지워질 수 있어요. 그러면 그 컴퓨터는 자리를 잃고, 자리는 '이미 연결됨'으로 남아요 → 그 자리만 풀어 주면 돼요. 12월 21일 테스트 뒤에는 '연결 모두 풀기'를 한 번 눌러 두세요.</p></section>
    <section class="card panel"><h2>${icon("podium")}게임별 랭킹 끄기 <small>누르면 바로 바뀌어요</small></h2>
      <p>같은 최고 점수가 너무 많아 순위를 가릴 수 없는 게임은 랭킹을 꺼요. 꺼도 도장은 받을 수 있고, 플레이 전에 사과 안내가 보여요. 꺼 둔 동안의 기록은 랭킹에 들어가지 않아요.</p>
      ${gl.length ? `<ul class="roff-list">${gl.map((g) => `<li><label class="switch-row"><input type="checkbox" data-roff="${esc(g.id)}" ${rankOffFor(F, g.id) ? "checked" : ""}><span><b>${esc(g.title)} 랭킹 끄기</b><small>${esc(ruleShort(g.scoreRule || { better: "high" }))}</small></span></label></li>`).join("")}</ul>` : `<p class="empty-line">공개된 게임이 없어요</p>`}</section>
    <section class="card panel"><h2>${icon("podium")}랭킹 기록 관리</h2>
      <p>장난으로 남긴 기록은 지울 수 있어요. 지운 기록은 되돌릴 수 없어요. (닉네임 · 점수 · 자리 · 시간만 보여요)</p>
      ${gl.length ? `<div class="row-acts"><select class="input" data-rgame aria-label="게임 고르기" style="max-width:320px">${gl.map((g) => `<option value="${esc(g.id)}">${esc(g.title)}${g.isTest ? " (테스트)" : ""}</option>`).join("")}</select><button type="button" class="btn ghost" data-rclear>${icon("trash")}이 게임 랭킹 비우기</button></div>
      <ol class="rk-admin" data-rlist></ol>` : `<p class="empty-line">공개된 게임이 없어요</p>`}
      <div class="row-acts" style="margin-top:14px"><button type="button" class="btn" data-rcsv>${icon("download")}게임별 랭킹 + 학번·이름 (CSV)</button><button type="button" class="btn danger" data-rwipe>${icon("trash")}랭킹·간식·도장 기록 모두 지우기</button></div>
      <p class="mini-hint">CSV는 발표회가 끝난 뒤 랭킹 선물을 줄 학생을 찾을 때 써요. 게임마다 한 사람당 최고 기록 하나로 10등까지 들어 있어요.</p></section>
    <details class="card panel guide"><summary>${icon("book")}발표회 날 쓰는 순서</summary>
      <ol>
        <li><b>전날까지:</b> 위에서 '랭킹 보이기'와 '좌석 자동 표시'를 켜고 저장해요. 운영 코드를 만들어 안내 부원에게만 알려요. '인쇄물' 탭에서 도장판·자리 번호표·문 카드·도우미 카드·당일 준비 가이드를 뽑아요.</li>
        <li><b>리허설(12/29) 뒤:</b> '랭킹·간식·도장 기록 모두 지우기'로 연습 기록을 지워요.</li>
        <li><b>당일 아침:</b> 운영 화면 '좌석·대기' 탭에서 '좌석 24개 만들기'를 한 번 눌러요. 24자리 모두 '빈자리'로 시작해요.</li>
        <li><b>컴퓨터실 PC마다:</b> 포털 주소 뒤에 <code>#/seat</code>를 붙여 열고 자리 설정 코드를 넣은 뒤, 숫자판에서 그 자리 번호를 눌러요. 입장 화면에 '9번 자리'처럼 보이면 끝이에요.</li>
        <li><b>TV:</b> 관리자 계정으로 로그인한 컴퓨터에서 '랭킹 전광판' → 전체 화면. 입장 코드도 함께 보여요. 새 1~3등과 키캡 지급 때 축하 화면이 떠요.</li>
        <li><b>30분 전:</b> 운영 화면 '준비 점검'에서 좌석 PC 신호(초록)·키캡 수·띠 문구를 확인하고 점검표를 체크해요.</li>
        <li><b>뒷문 기기 (뒷문 코드):</b> '좌석·대기' 탭에서 같이 온 사람 수를 눌러 줄에 넣고, 차례가 오면 '자리 안내'로 추천 자리에 앉혀요.</li>
        <li><b>앞문 기기 3대 (1·2·3번 줄 코드):</b> 자기 줄 자리 번호를 확인하고 도장 → '도장 줌'. ${STAMP.cells}칸이면 화면대로 학생을 기획자에게 보내거나(키캡) 더 좋은 간식, 랭킹 추가 간식은 '지급 완료'. 키캡은 관리자만 '운영 → 키캡'에서 줘요.</li>
        <li><b>끝나면:</b> 랭킹 CSV를 내려받고, 운영 기기를 모두 내보내요.</li>
      </ol></details>`;
  // 기능 저장
  const ff = $("[data-feat]", box);
  ff.addEventListener("submit", async (e) => {
    e.preventDefault(); const btn = $("button[type=submit]", ff); busy(btn, true, "저장하는 중…");
    try { await ops.saveFeatures({ rankOn: ff.rankOn.checked, seatOn: ff.seatOn.checked, rewardTop: Number(ff.rewardTop.value), rewardCap: Number(ff.rewardCap.value), rankDup: ff.rankDup.checked, devPlay: ff.devPlay.checked, sfx: ff.sfx.checked }).then((v) => { busy(btn, false); toast(v === "v4" ? "저장했어요. 단, 새 스위치 3개(여러 기록·개발자 플레이·효과음)는 5차 보안 규칙을 게시해야 저장돼요." : "저장했어요. 방문자 화면에 바로 반영돼요.", v === "v4"); }); }
    catch (err) { busy(btn, false); toast("저장하지 못했어요 (" + ((err && err.code) || "오류") + ")", true); }
  });
  // 자리 ↔ 컴퓨터 연결 (8차 규칙)
  const lg = $("[data-links]", box), unall = $("[data-unall]", box);
  let links = {};
  const drawLinks = () => {
    const ns = Array.from({ length: SEAT.count }, (_, i) => i + 1).concat(Object.keys(links).map(Number).filter((n) => n > SEAT.count)).sort((a, b) => a - b);
    const nOn = Object.keys(links).length;
    $("[data-lcount]", box).textContent = `${nOn}자리 연결됨`;
    unall.hidden = !nOn;
    lg.innerHTML = ns.map((n) => { const x = links[n]; return `<div class="lk${x ? " on" : ""}"><b class="num">${n}</b>${x ? `<small>기기 ${esc(String(x.dev || "").slice(0, 4))} · ${esc(relTime(x.at))}</small><button type="button" class="btn sm ghost" data-unlink="${n}" aria-label="${n}번 자리 연결 풀기">풀기</button>` : `<small>연결 없음</small>`}</div>`; }).join("");
  };
  C.subs.push(ops.watchSeatLinks((m) => { links = m; if (document.contains(lg)) drawLinks(); }, (err) => {
    if (document.contains(lg)) lg.innerHTML = `<p class="note warn">${icon("alert")}<span>${err && err.code === "permission-denied" ? "8차 보안 규칙을 게시해야 자리 연결을 볼 수 있어요." : "불러오지 못했어요."}</span></p>`;
  }));
  lg.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-unlink]"); if (!b) return;
    const n = Number(b.dataset.unlink);
    if (!(await confirmBox(`${n}번 자리 연결을 풀까요?`, "그 컴퓨터의 자리 번호가 지워지고, 아무 컴퓨터에서나 다시 이 자리로 정할 수 있게 돼요.", { ok: "연결 풀기" }))) return;
    busy(b, true, "");
    try { await ops.unlinkSeat(n); toast(`${n}번 자리 연결을 풀었어요`); } catch (err) { busy(b, false); toast("풀지 못했어요 (" + ((err && err.code) || "오류") + ")", true); }
  });
  unall.addEventListener("click", async () => {
    if (!(await confirmBox("자리 연결을 모두 풀까요?", "모든 컴퓨터의 자리 번호가 지워져요. 발표회 날 아침에 자리를 처음부터 다시 정할 때만 눌러 주세요.", { ok: "모두 풀기", danger: true }))) return;
    busy(unall, true, "푸는 중…");
    try { const n = await ops.unlinkAllSeats(); busy(unall, false); toast(`${n}자리 연결을 풀었어요`); } catch (err) { busy(unall, false); toast("풀지 못했어요", true); }
  });
  // 게임별 랭킹 끄기 (7차 규칙)
  $$("[data-roff]", box).forEach((el) => el.addEventListener("change", async () => {
    const id = el.dataset.roff, on = el.checked, g = gl.find((x) => x.id === id);
    if (on && !(await confirmBox(`'${g.title}' 랭킹을 끌까요?`, "랭킹·전광판에서 빠지고, 플레이 전에 '지금은 랭킹에 오를 수 없어요' 안내가 보여요. 도장은 그대로 받아요.", { ok: "랭킹 끄기" }))) { el.checked = false; return; }
    const cur = Array.isArray(C.S.feat.rankOff) ? C.S.feat.rankOff.slice() : [];
    const next = on ? Array.from(new Set(cur.concat(id))) : cur.filter((x) => x !== id);
    try { await ops.setFeat({ rankOff: next.slice(0, 80) }); toast(on ? "랭킹을 껐어요" : "랭킹을 다시 켰어요"); }
    catch (err) { el.checked = !on; toast(err && err.code === "permission-denied" ? "7차 보안 규칙을 게시해야 쓸 수 있어요" : "바꾸지 못했어요", true); }
  }));
  // 운영 기기 목록
  const drawStaff = async () => {
    const ul = $("[data-slist]", box);
    try {
      const list = (await ops.staffList()).sort((a, b) => ((b.at && b.at.toMillis()) || 0) - ((a.at && a.at.toMillis()) || 0));
      $("[data-scount]", box).textContent = list.length + "대";
      const KIND = { pc: ["monitor", "컴퓨터"], tablet: ["tablet", "태블릿"], phone: ["phone", "휴대폰"] };
      // 좌석 PC 빠른 설정은 등록 뒤 바로 나가므로 여기엔 운영에 쓰는 컴퓨터·태블릿만 남는다
      ul.innerHTML = list.length ? list.map((x) => { const k = KIND[x.kind] || ["monitor", "기기"]; return `<li class="dev-row"><span class="dev-k k-${esc(x.kind || "x")}">${icon(k[0])}<small>${k[1]}</small></span>
          <span class="dev-main"><b>${esc(x.label || "이름 없는 기기")}</b><small>${STAFF_ROLES[x.role] ? `<b>${esc(STAFF_ROLES[x.role].t)}</b> · ` : x.role ? "" : "모든 화면(옛 코드) · "}${esc(relTime(x.at))} 등록${x.at && x.at.toDate ? ` · ${esc(when(x.at))}` : ""}</small></span>
          <span class="row-acts"><button type="button" class="btn sm" data-ren="${esc(x.id)}" data-name="${esc(x.label || "")}">${icon("edit")}이름 바꾸기</button><button type="button" class="btn sm ghost" data-drop="${esc(x.id)}" data-name="${esc(x.label || "이름 없는 기기")}" data-kind="${k[1]}">내보내기</button></span></li>`; }).join("") : `<li class="empty-line">아직 등록된 기기가 없어요</li>`;
      $("[data-dropall]", box).hidden = !list.length;
    } catch (err) { ul.innerHTML = `<li class="empty-line">불러오지 못했어요</li>`; }
  };
  drawStaff();
  box.addEventListener("click", async (e) => {
    const dr = e.target.closest("[data-drop]"), da = e.target.closest("[data-dropall]"), rn = e.target.closest("[data-ren]");
    if (dr) {
      const what = dr.dataset.kind === "기기" ? "기기" : dr.dataset.kind;
      if (!(await confirmBox(`정말 이 ${what}을 내보내시겠어요?`, `'${esc(dr.dataset.name)}'에서 운영 화면이 바로 닫혀요. 다시 쓰려면 운영 코드를 다시 넣어야 해요.`, { ok: "내보내기", danger: true }))) return;
      try { await ops.dropStaff(dr.dataset.drop); toast("내보냈어요"); drawStaff(); } catch (err) { toast("내보내지 못했어요", true); }
    }
    if (rn) {
      const d = openDialog(`<form class="confirm" novalidate><h3>${icon("edit")}기기 이름 바꾸기</h3><p>안내 부원이 알아보기 쉬운 이름으로 바꿔요. 예: 뒷문 태블릿, 앞문 태블릿, 전광판 컴퓨터</p>
        <label class="field"><span>새 이름 <small>20자까지</small></span><input class="input" name="label" maxlength="20" value="${esc(rn.dataset.name)}" autocomplete="off" required></label>
        <div class="acts"><button type="button" class="btn ghost" data-close>닫기</button><button class="btn primary" type="submit">${icon("check")}저장</button></div></form>`, { cls: "sm", label: "기기 이름 바꾸기" });
      const fm = $("form", d.el); fm.label.focus(); fm.label.select();
      fm.addEventListener("submit", async (ev) => {
        ev.preventDefault(); const v = fm.label.value.trim();
        if (!v) { toast("이름을 넣어 주세요", true); return; }
        const b = $("button[type=submit]", fm); busy(b, true, "저장 중…");
        try { await ops.renameStaff(rn.dataset.ren, v); d.close("ok"); toast("이름을 바꿨어요"); drawStaff(); }
        catch (err) { busy(b, false); toast(err && err.code === "permission-denied" ? "새 보안 규칙(5차)을 게시해야 이름을 바꿀 수 있어요" : "바꾸지 못했어요", true); }
      });
    }
    if (da) {
      if (!(await confirmBox("운영 기기를 모두 내보낼까요?", "다시 쓰려면 운영 코드를 새로 넣어야 해요.", { ok: "모두 내보내기", danger: true }))) return;
      busy(da, true, "내보내는 중…");
      try { for (const x of await ops.staffList()) await ops.dropStaff(x.id); toast("모두 내보냈어요"); } catch (err) { toast("일부를 내보내지 못했어요", true); }
      busy(da, false); drawStaff();
    }
  });
  // 랭킹 기록
  const sel = $("[data-rgame]", box), rl = $("[data-rlist]", box);
  const drawRuns = async () => {
    if (!sel) return;
    const g = gl.find((x) => x.id === sel.value), rule = (g && g.scoreRule) || { better: "high" };
    rl.innerHTML = `<li class="skel" style="height:40px"></li>`;
    try {
      const runs = await ops.runs(sel.value, rule, 100);
      const best = new Set(rankList(runs, rule, 10).map((x) => x.id));
      rl.innerHTML = runs.length ? runs.map((x) => `<li class="${best.has(x.id) ? "top" : ""}"><span class="num rk-score">${esc(runText(x, rule))}</span><span>${esc(x.nick || "익명")}</span><span class="dl-t">${x.seat ? x.seat + "번 자리 · " : ""}${esc(when(x.at))}</span>${best.has(x.id) ? `<span class="chip c-rank">TOP 10</span>` : ""}<button type="button" class="btn sm ghost" data-rdel="${esc(x.id)}">${icon("trash")}삭제</button></li>`).join("") : `<li class="empty-line">아직 기록이 없어요</li>`;
    } catch (err) { rl.innerHTML = `<li class="empty-line">불러오지 못했어요 (${esc((err && err.code) || "오류")})</li>`; }
  };
  if (sel) { sel.addEventListener("change", drawRuns); drawRuns(); }
  box.addEventListener("click", async (e) => {
    const del = e.target.closest("[data-rdel]");
    if (del) {
      if (!(await confirmBox("이 기록을 지울까요?", "랭킹에서 바로 사라지고 되돌릴 수 없어요.", { ok: "지우기", danger: true }))) return;
      try { await ops.runsRef(sel.value).doc(del.dataset.rdel).delete(); try { await db.doc("portal_rewards/" + del.dataset.rdel).delete(); } catch (_) {} toast("지웠어요"); drawRuns(); } catch (err) { toast("지우지 못했어요", true); }
    }
    const clr = e.target.closest("[data-rclear]");
    if (clr && sel) {
      const g = gl.find((x) => x.id === sel.value);
      if (!(await confirmBox(`'${(g && g.title) || "이 게임"}' 랭킹을 비울까요?`, "이 게임의 랭킹 기록이 모두 지워져요. 되돌릴 수 없어요.", { ok: "비우기", danger: true }))) return;
      busy(clr, true, "지우는 중…");
      try { for (;;) { const qs = await ops.runsRef(sel.value).limit(400).get(); if (qs.empty) break; const b = db.batch(); qs.docs.forEach((d) => b.delete(d.ref)); await b.commit(); } toast("비웠어요"); } catch (err) { toast("지우지 못했어요", true); }
      busy(clr, false); drawRuns();
    }
    const wipeAll = e.target.closest("[data-rwipe]");
    if (wipeAll) {
      if (!(await confirmBox("랭킹·간식·도장 기록을 모두 지울까요?", "모든 게임의 랭킹, 추가 간식 목록, 앞문 도장 기록, 대기 줄이 지워져요. 별점·한줄평·플레이 기록은 그대로예요. 리허설 뒤에 눌러 주세요. 되돌릴 수 없어요.", { ok: "모두 지우기", danger: true }))) return;
      busy(wipeAll, true, "지우는 중…");
      try { await wipeRanks(); toast("랭킹·간식·도장 기록을 지웠어요"); } catch (err) { toast("지우지 못했어요 (" + ((err && err.code) || "오류") + ")", true); }
      busy(wipeAll, false); drawRuns();
    }
    const csv = e.target.closest("[data-rcsv]");
    if (csv) {
      if (!(await confirmBox("학번·이름이 들어간 파일이에요", "랭킹 선물을 줄 때만 쓰고, 다 쓰면 지워 주세요.", { ok: "내려받기" }))) return;
      busy(csv, true, "모으는 중…");
      try {
        let rew = {}; try { rew = Object.fromEntries((await db.collection("portal_rewards").get()).docs.map((d) => [d.id, d.data()])); } catch (_) {}
        const rows = [["게임", "등수", "기록", "점수①", "점수②", "닉네임", "학번", "이름", "게스트", "자리", "기록 시간", "추가 간식"]];
        for (const g of gl) {
          const rule = g.scoreRule || { better: "high" };
          const top = rankList(await ops.runs(g.id, rule, 100), rule, 10);
          for (const x of top) {
            let sn = "", name = "", guest = "";
            try { const p = await db.doc("portal_plays/" + x.id).get(); const u = p.exists && p.data().uid; if (u) { const s2 = await db.doc("portal_sessions/" + u).get(); if (s2.exists) { const v = s2.data(); sn = v.sn; name = v.name; guest = v.guest ? "예" : ""; } } } catch (_) {}
            const rw = rew[x.id];
            rows.push([g.title, x.rank, runText(x, rule), x.score, x.score2 == null ? "" : x.score2, x.nick || "익명", sn, name, guest, x.seat || "", when(x.at), rw ? (rw.given ? "지급 완료" : "대기") : ""]);
          }
        }
        downloadCSV(`게임포털_랭킹_${stamp()}.csv`, rows); toast("내려받았어요");
      } catch (err) { toast("만들지 못했어요 (" + ((err && err.code) || "오류") + ")", true); }
      busy(csv, false);
    }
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
          const head = ["게임", "별점", "한줄평", "태그", "닉네임", "숨김", "작성 시간"].concat(x === "who" ? ["학번", "이름", "게스트"] : []);
          const rows = [head].concat(revs.sort((a, b) => ((a.at && a.at.toMillis()) || 0) - ((b.at && b.at.toMillis()) || 0)).map((r) => {
            const base = [(G[r.gid] || {}).title || r.gid, r.stars, r.text, (r.tags || []).map((t) => TAG[t] || t).join(", "), r.nick || "익명", r.hidden ? "숨김" : "", when(r.at)];
            if (x !== "who") return base; const s = S2[r.uid]; return base.concat(s ? [s.sn, s.name, s.guest ? "예" : ""] : ["", "", ""]);
          }));
          downloadCSV(`게임포털_한줄평${x === "who" ? "_작성자포함" : ""}_${stamp()}.csv`, rows);
        }
        busy(b, false); toast("내려받았어요");
      }
      if (x === "reset") {
        if (!(await confirmBox("모든 기록을 초기화할까요?", "플레이 기록, 플레이 수, 별점, 한줄평과 답글, 최고 기록, 랭킹·추가 간식 기록, 학번·이름이 모두 지워져요. 게임과 개발자 프로필은 그대로 남아요.", { ok: "초기화", danger: true }))) return;
        if (!(await confirmBox("정말 초기화할까요?", "되돌릴 수 없어요. 평가 데이터를 먼저 내려받았는지 확인해 주세요.", { ok: "네, 모두 지울게요", danger: true }))) return;
        busy(b, true, "지우는 중…");
        await wipe("portal_reviews"); await wipe("portal_plays"); await wipe("portal_sessions"); await wipe("portal_counts");
        await db.doc("portal/stats").set({});
        try { await wipeRanks(); } catch (e) { /* 3차 보안 규칙 게시 전에는 랭킹 칸이 없다 */ }
        busy(b, false); toast("초기화했어요"); C.S.stats = {}; counts();
      }
      if (x === "ids") {
        if (!(await confirmBox("학번·이름만 지울까요?", "별점과 한줄평은 남지만, 누가 썼는지는 더 이상 확인할 수 없어요. 평가용 별점도 다시 계산할 수 없어요.", { ok: "학번·이름 삭제", danger: true }))) return;
        busy(b, true, "지우는 중…"); await wipe("portal_sessions"); busy(b, false); toast("학번·이름을 지웠어요"); counts();
      }
    } catch (err) { busy(b, false); toast("처리하지 못했어요 (" + ((err && err.code) || "오류") + ")", true); }
  });
}
