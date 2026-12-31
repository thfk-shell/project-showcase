/* 게임 포털 본체: 시작 · 길 안내(해시 주소) · 입장 · 홈 · 게임 상세 · 개발자 프로필 · 알림 · 플레이 · 별점 */
import {
  $, $$, esc, safeImg, icon, LOGO_MARK, AD_SECONDS, IDLE_MS, LIMITS, DEFAULT_RULES, SNACK_RULE, oldStampLine, MENU_URL, PLAY_TIME,
  avg, nf, nf1x, scoreText, runText, ruleSteps, ruleShort, scoreItem, rankOffFor, tiedTop, RANK_TIE_MSG, shuffle, reduced, coarse, toast, openDialog, confirmBox, busy, copyText,
  initFirebase, api, auth, mountGame, when, relTime, starRow, avatarHtml, swap, revealOnScroll, countUp, ms, verOf, verLog, hasUpdates, VER_KIND,
  ops, FEAT_DEFAULT, whoKey, mySeat, rankList, rankRows, CONTROL, REVIEW_TAGS, TAG, hasBad, BAD_MSG, nickErr, stickySide,
  EMU, emuDevLogin, devTag, cleanName, teacherName, isDevTag, devBadge,
  loadNews, newsLines, newsSeen, markNewsSeen, openNews, db, AUTO_PUB_END, REVIEW_END, isOpenPhase,
} from "./lib.js";
import { rankerCut, RANK_LEN } from "./cine.js";
import { SFX } from "./sfx.js";
import { mountBackground, mountPointer, openGameFx, portalIntro as portalFx } from "./fx.js";

const S = {
  cfg: undefined, user: null, role: { kind: "visitor" }, authReady: false,
  catalog: {}, order: [], stats: {}, ads: { hide: [] }, loaded: false, loadErr: "",
  q: "", play: null, last: null, board: null, idle: null,
  autoOff: {}, // 11차: 1·2·3등 동점으로 저절로 꺼진 랭킹 (게임 id → true)
  thumbs: {}, peeks: {}, profiles: {}, homeScroll: 0, backFrom: "",
  my: { gids: [], reviews: [], read: {}, unsub: null, uid: "", first: true },
  feat: { ...FEAT_DEFAULT }, featOk: false, unmount: null, unmountFor: "", lastDone: null
};
window.__portal = S; // 점검용 (화면 상태 확인)
const app = $("#app");
const entered = () => !!(S.user && S.user.isAnonymous && sessionStorage.getItem("ks-entered") === S.user.uid);
const browseOnly = () => sessionStorage.getItem("ks-browse") === "1";
const isAdmin = () => S.role.kind === "admin";
const isDev = () => S.role.kind === "dev";
/* 15차: 예전 '수정 마감' 값(제출 마감 이전)이 남아 있으면 서버 규칙이 검토 요청까지 막는다 → 관리자가 접속했을 때 한 번 늦춘다 */
let lockFixed = false; // 저장 중에 두 번 보내지 않게 (끝나면 풀림. 조건이 맞춰지면 다시 보내지 않는다)
function openReview() {
  const t = S.cfg && S.cfg.devLockAt && S.cfg.devLockAt.toMillis ? S.cfg.devLockAt.toMillis() : 0;
  if (lockFixed || !isAdmin()) return;
  // 22차: 이 기능 전에 이미 '모두에게 공개'로 바꿔 둔 경우 → 관리자가 접속했을 때 개발자 잠금을 한 번 건다
  if (isOpenPhase(S.cfg)) {
    if (t && t <= Date.now()) return;
    lockFixed = true;
    db.doc("portal/config").update({ devLockAt: firebase.firestore.Timestamp.fromMillis(Date.now()) })
      .then(() => toast("'모두에게 공개' 기간이라 개발자의 게임 고치기·지우기를 잠갔어요")).catch(() => {}).finally(() => { lockFixed = false; });
    return;
  }
  // 다른 단계인데 잠금 시각이 지나 있으면(예전 마감 값, 또는 '모두에게 공개'에서 다른 길로 단계가 바뀐 경우) 다시 연다
  if (!t || t > Date.now()) return;
  lockFixed = true;
  db.doc("portal/config").update({ devLockAt: firebase.firestore.Timestamp.fromMillis(REVIEW_END) })
    .then(() => toast("개발자들이 '검토 요청'으로 게임을 올릴 수 있게 열었어요")).catch(() => {}).finally(() => { lockFixed = false; });
}
const signedDev = () => (isDev() || isAdmin()) && S.user && !S.user.isAnonymous;
const mode = () => (S.cfg && S.cfg.playMode) || "dev";
const games = () => S.order.map((id) => ({ id, ...S.catalog[id] })).filter((g) => g.title);
const coverOff = (id) => (S.ads.hide || []).includes(id);
const gameById = (id) => (S.catalog[id] && S.catalog[id].title ? { id, ...S.catalog[id] } : null);
const fine = () => matchMedia("(hover: hover) and (pointer: fine)").matches;
/* 평가 숨기기(관리자 스위치): 방문자 화면에서 별점·한줄평을 가린다 (저장은 계속). 관리자에게는 보인다 */
const rvOff = () => !!S.feat.rvHide && !isAdmin();
/* 숨김 중이어도 만든 사람(구글 로그인한 본인)은 자기 게임 평가를 봐요: 알림에서 눌러 들어와도 빈 화면이 아니게 */
const rvOffFor = (g) => rvOff() && !(signedDev() && g && g.devUid && S.user && g.devUid === S.user.uid);
/* 랭킹 숨기기(8차): 기록은 계속 쌓이고, 방문자 화면의 랭킹 메뉴·게임 랭킹·전광판만 가린다. 관리자에게는 보인다 */
const rankShow = () => !!S.feat.rankOn && (!S.feat.rankHide || isAdmin());
const rstat = (id) => (rvOff() ? {} : S.stats[id] || {});

/* ---------- 시작 ---------- */
// 효과음: 관리자가 켜 두었으면 발표회 당일에도 난다 (학교 PC는 원래 소리가 꺼져 있어서 PC마다 조절)
SFX.setRule(() => S.feat.sfx !== false);
mountBackground(); mountPointer();
try { initFirebase(); }
catch (e) { app.innerHTML = gateShell(`<div class="maint-art">${icon("alert")}</div><h1>인터넷 연결을 확인해 주세요</h1><p>포털을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.</p>`); throw e; }

auth.onAuthStateChanged(async (u) => {
  const skip = S.entering; // 입장 처리 중(익명 로그인·실패 시 로그아웃)에는 화면을 다시 그리지 않는다
  S.user = u; S.role = await api.role(u); S.authReady = true;
  if (u && !u.isAnonymous && (S.role.kind === "school" || S.role.kind === "other")) {
    // 개발자 로그인은 등록된 개발자·관리자만. 그 밖의 계정은 로그인하지 않은 것으로 되돌린다
    const email = u.email || "";
    S.user = null; S.role = { kind: "visitor" };
    try { await api.signOut(); } catch (e) {}
    notRegistered(email);
    return;
  }
  if (skip || S.entering) return;
  if (u && !u.isAnonymous) sessionStorage.removeItem("ks-entered");
  // 개발자·관리자도 로그인 버튼으로 들어올 때 학생과 같은 입장 연출 (화면이 하얗게 덮인 사이에 홈을 그린다)
  const intro = u && !u.isAnonymous && (S.role.kind === "dev" || S.role.kind === "admin") && sessionStorage.getItem("ks-intro") === "1";
  if (intro) { sessionStorage.removeItem("ks-intro"); if (!S.play) await portalIntro(); }
  if (S.cfg && (S.cfg.siteOpen || isAdmin()) && !S.loaded) await loadPublic();
  syncInbox();
  if (S.featRaw) { S.feat = { ...FEAT_DEFAULT, ...S.featRaw, ...betaFeatOver() }; if (!Array.isArray(S.feat.rankOff)) S.feat.rankOff = []; }
  syncStaleBeta();
  if (!S.play) { lastRoute = ""; route(); }
});
/* 12차: 서버에 예전 설정(입장 코드 필요 · 단계 이름 없음 · 12/24 전에 저장)이 남아 있으면
   12/29까지는 관리자가 단계를 누르지 않아도 '공개 베타'로 보여 준다. 관리자가 로그인하면 서버 설정도 베타로 맞춘다 */
const BETA_PLAN_AT = Date.parse("2026-12-24T00:00:00Z"), BETA_END_AT = Date.parse("2026-12-29T15:00:00Z"); // 끝 = 12/30 0시(한국)
const BETA_PRESET = {
  cfg: { siteOpen: true, playMode: "all", phase: "beta" },
  feat: { rankDup: false, devPlay: false, sfx: true, rewardTop: 3, rewardCap: 2, rankHide: false, rankOn: true, seatOn: false, rvHide: false, autoPub: true }
};
function normCfg(c) {
  if (!c || c.phase || c.playMode !== "lab" || Date.now() >= BETA_END_AT) return c;
  if (ms(c.updatedAt) >= BETA_PLAN_AT) return c;
  return { ...c, siteOpen: true, playMode: "all", phase: "beta", staleBeta: true };
}
// 예전 설정이 남은 동안 방문자 화면에서는 좌석 연결 끄기 · 별점·한줄평 보이기 (관리자 화면은 서버 값 그대로)
const betaFeatOver = () => (S.cfg && S.cfg.staleBeta && !isAdmin() ? { seatOn: false, rvHide: false } : {});
let betaSynced = false;
async function syncStaleBeta() {
  if (betaSynced || !isAdmin() || !(S.cfg && S.cfg.staleBeta)) return;
  betaSynced = true;
  try { await ops.applyPhase(BETA_PRESET.cfg, BETA_PRESET.feat); }
  catch (e) {
    // 12차 보안 규칙 게시 전에는 단계 이름(phase) 없이 저장
    const { phase, ...c0 } = BETA_PRESET.cfg;
    try { await ops.applyPhase(c0, BETA_PRESET.feat); } catch (e2) { betaSynced = false; return; }
  }
  toast("서버 설정을 '2 공개 베타'로 맞췄어요");
}
api.watchConfig(async (cfg) => {
  const first = S.cfg === undefined;
  S.cfg = normCfg(cfg);
  openReview(); // 22차: 설정이 바뀔 때마다 개발자 잠금이 단계와 맞는지 확인 (관리자일 때만)
  if (S.featRaw) { S.feat = { ...FEAT_DEFAULT, ...S.featRaw, ...betaFeatOver() }; if (!Array.isArray(S.feat.rankOff)) S.feat.rankOff = []; }
  syncStaleBeta();
  if (cfg && (cfg.siteOpen || isAdmin()) && !S.loaded && S.authReady) { await loadPublic(); syncInbox(); }
  const a = parse().a;
  if (first) route();
  else if (["studio", "admin", "staff", "rank"].includes(a)) { if (S.onCfg) S.onCfg(cfg); }
  else if (!S.play && a !== "after") { lastRoute = ""; route(); }
}, (err) => { S.cfg = null; S.cfgErr = (err && err.code) || "error"; route(); });
/* 랭킹·좌석 기능 켜기 (새 보안 규칙을 게시하기 전에는 읽기가 막혀 모두 꺼진 것으로 본다) */
ops.watchFeatures((f, ok) => {
  const before = JSON.stringify(S.feat);
  S.featRaw = f; S.feat = { ...FEAT_DEFAULT, ...f, ...betaFeatOver() }; S.featOk = ok;
  if (!Array.isArray(S.feat.rankOff)) S.feat.rankOff = [];
  if (JSON.stringify(S.feat) === before) return;
  if (S.onFeat) S.onFeat(S.feat);
  const a = parse().a;
  if (S.cfg !== undefined && S.authReady && !S.play && ["", "g", "dev"].includes(a)) { lastRoute = ""; route(); }
});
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
export async function reloadPublic() { await loadPublic(true); syncInbox(); }

/* ---------- 길 안내 ---------- */
let lastRoute = "";
function parse() {
  const h = location.hash.replace(/^#\/?/, "");
  const [a, b, c] = h.split("/");
  return { a: a || "", b: decodeURIComponent(b || ""), c: decodeURIComponent(c || "") };
}
async function route(fromHash) {
  const r = parse();
  if (S.cfg === undefined || !S.authReady) { app.innerHTML = `<div class="gate" aria-busy="true"><div class="gate-card card"><div class="logo">${LOGO_MARK}<span>하이브리드 게임 포털</span></div><p>불러오는 중…</p></div></div>`; return; }
  // 플레이 중에 주소가 바뀌면(뒤로 가기 등) 그 판을 끝낸다
  if (S.play && r.a !== "play") { finishPlay(true); return; }
  closePanel();
  if (r.a !== "") dropGuide(); // '이용 방법'은 홈에서만. 관리자·전광판 화면을 덮어 멈춘 것처럼 보이지 않게
  if (S.unmount && S.unmountFor !== r.a + "/" + r.b) { const u = S.unmount; S.unmount = null; S.onFeat = null; try { u(); } catch (e) {} }
  if (r.a === "staff" || r.a === "seat") { location.replace("#/"); return; } // 12차: 좌석·운영 화면은 쓰지 않아요
  openReview();
  if (r.a === "studio") return mod("studio", r);
  if (r.a === "admin") return mod("admin", r);
  if (S.cfg === null) return showPrep();
  if (!S.cfg.siteOpen && !isAdmin()) return showMaint();
  if (!S.loaded) await loadPublic();
  if (S.finishing) return; // 점수를 저장하는 중: 끝나면 별점 화면으로 간다
  if (await dueGuard(r)) return;
  if (r.a === "play") return startPlayView(r.b);
  if (r.a === "after") return afterView(r.b);
  if (r.a === "rank") return mod("rank", r);
  if (mode() === "lab" && !entered() && !browseOnly() && !isAdmin() && !isDev()) return gateView();
  const key = r.a === "g" ? "g/" + r.b : r.a === "dev" ? "dev/" + r.b : "home";
  if (key === lastRoute && $("#main")) { if (r.a === "g" && r.c) focusReview(r.c); return; }
  const prev = lastRoute;
  if (prev === "home") S.homeScroll = scrollY;
  S.cameFromHome = prev === "home";
  lastRoute = key;
  if (r.a === "dev") await loadProfiles([r.b]); // 화면 전환 전에 미리 불러 둔다
  const draw = () => {
    stopBoard();
    if (r.a === "g") detailView(r.b, r.c);
    else if (r.a === "dev") profileView(r.b);
    else { homeView(); }
    syncNav();
  };
  await swap(() => {
    draw();
    if (key === "home" && prev.startsWith("g/") && S.homeScroll) window.scrollTo(0, S.homeScroll);
    else window.scrollTo(0, 0);
  });
  if (key === "home") afterHome();
  armIdle();
}
async function mod(name, r) {
  stopBoard(); disarmIdle(); lastRoute = name;
  const m = await import("./" + name + ".js");
  m.render(app, { S, r, header, footer, route, reload: reloadPublic, api, gameById, games, isAdmin, parse, armIdle });
  syncNav();
}

/* ---------- 머리·바닥 ---------- */
function header() {
  const g = S.user && !S.user.isAnonymous;
  const nav = [
    `<a href="#/" data-nav="home" data-s="홈" aria-label="홈">${icon("home")}<span>홈</span></a>`,
    `<a href="#/" data-nav="games" data-scroll="games" data-s="게임" aria-label="게임 둘러보기">${icon("grid")}<span>게임 둘러보기</span></a>`,
    rankShow() ? `<a href="#/rank" data-nav="rank" data-s="랭킹" aria-label="랭킹">${icon("podium")}<span>랭킹</span></a>` : "",
    (isDev() || isAdmin()) ? `<a href="#/studio" data-nav="studio" data-s="스튜디오" aria-label="개발자 스튜디오">${icon("code")}<span>개발자 스튜디오</span></a>` : "",
    isAdmin() ? `<a href="#/admin" data-nav="admin" data-s="관리자" aria-label="관리자">${icon("shield")}<span>관리자</span></a>` : ""
  ].join("");
  const snd = S.feat.sfx !== false ? `<button class="btn icon sm ghost snd-btn" data-act="sfx" aria-pressed="${SFX.pref()}" aria-label="효과음 ${SFX.pref() ? "끄기" : "켜기"}" title="효과음">${icon(SFX.pref() ? "volume" : "mute")}</button>` : "";
  let right;
  if (g) {
    const unread = unreadCount();
    const bell = signedDev() ? `<button class="btn icon sm ghost bell" data-act="bell" aria-haspopup="dialog" aria-expanded="false" aria-label="알림${unread ? ` (안 읽은 알림 ${unread}개)` : ""}">${icon("bell")}<span class="bell-dot num" ${unread ? "" : "hidden"}>${unread > 9 ? "9+" : unread}</span></button>` : "";
    right = `${bell}<span class="who"><span class="dot" aria-hidden="true"></span><span class="label">${esc(isAdmin() ? "관리자" : isDev() ? myTag() : S.user.email)}</span>${isDev() ? devBadge(true) : ""}</span><button class="btn icon sm ghost" data-act="logout" aria-label="로그아웃">${icon("logout")}</button>`;
  }
  else if (entered()) {
    // 입장한 사람: 내가 누구로 들어왔는지 (이 컴퓨터 화면에만, 나가면 지워짐)
    const me = sessionStorage.getItem("ks-me") || "";
    right = `${me ? `<span class="who me-chip" title="지금 입장한 사람"><span class="dot" aria-hidden="true"></span><span class="label"><span class="sr">입장한 사람: </span>${esc(me)}</span></span>` : ""}<button class="btn sm soft" data-act="exit-session" aria-label="처음 화면으로">${icon("logout")}<span>처음 화면으로</span></button>`;
  }
  else right = `<button class="btn sm ghost" data-act="login" aria-label="개발자 로그인">${icon("login")}<span>개발자 로그인</span></button>`;
  return `<a class="skip" href="#main">본문으로 건너뛰기</a><header class="top"><div class="wrap">
    <a class="logo" href="#/" aria-label="하이브리드 게임 포털 홈">${LOGO_MARK}<span>하이브리드 게임 포털<small>2026 HYBRID CLUB</small></span></a>
    <nav class="nav" aria-label="주요 메뉴">${nav}</nav><span class="grow"></span>${snd}${right}</div></header>`;
}
function myNick() { const p = S.user && S.profiles[S.user.uid]; return p ? p.nick : ""; }
/* 12차: 개발자 표시 이름 = 학번_이름 (기획자 등록 이름 → 학교 구글 계정 이름) */
function myName() { return cleanName(S.role.name) || cleanName(S.user && S.user.displayName) || (isDevTag(myNick()) ? (myNick().split("_")[1] || "") : ""); }
function myTag() { return devTag(S.role.sn, myName()); }
function gateTag() { return sessionStorage.getItem("ks-dev") || ""; } // 입장 화면으로 들어온 개발자
function footer() {
  // 학생에게는 이용 규칙만. 메뉴판·스튜디오는 개발자에게, 운영 화면은 운영 기기·관리자에게만 보인다
  const links = [
    guideOk() ? `<button class="linkbtn" data-act="guide">이용 방법</button>` : "",
    mode() === "lab" ? `<button class="linkbtn" data-act="rules">컴퓨터실 이용 규칙</button>` : "",
    mode() === "lab" && browseOnly() && !S.user ? `<button class="linkbtn" data-act="gate">입장 화면</button>` : "",
    signedDev() ? `<a href="${MENU_URL}" target="_blank" rel="noopener noreferrer">게임 형식 메뉴판</a><a href="#/studio">개발자 스튜디오</a>` : ""
  ].join("");
  return `<footer class="foot"><div class="wrap"><span>숭신고등학교 2026 하이브리드 동아리 · 게임 포털</span>${links ? `<span class="row-acts">${links}</span>` : ""}</div></footer>`;
}
function syncNav() {
  const r = parse(), cur = ["studio", "admin", "rank"].includes(r.a) ? r.a : "home";
  $$(".nav a").forEach((a) => { if (a.dataset.nav === cur) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  setTitle(r);
}
// 브라우저 탭·방문 기록에 지금 화면 이름이 보이게
function setTitle(r) {
  const base = "하이브리드 게임 포털";
  let t = "";
  if (r.a === "g") { const g = gameById(r.b); t = g ? g.title : ""; }
  else if (r.a === "dev") { const m = makers().find((x) => x.uid === r.b); const n = (S.profiles[r.b] && S.profiles[r.b].nick) || (m && m.name) || ""; t = n ? n + "의 게임" : ""; }
  else if (r.a === "studio") t = "개발자 스튜디오";
  else if (r.a === "admin") t = "관리자";
  else if (r.a === "rank") t = "랭킹";
  document.title = t ? t + " · " + base : base;
}
// 발표회까지 남은 날 (한국 시간 기준)
function ddayText() {
  const k = new Date(Date.now() + 9 * 3600e3);
  const d = Math.round((Date.UTC(2026, 11, 30) - Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate())) / 864e5);
  return d > 0 ? "D-" + d : d === 0 ? "오늘!" : "";
}
document.addEventListener("click", async (e) => {
  const t = e.target.closest("[data-act],[data-scroll]");
  if (!t) return;
  if (t.dataset.scroll) {
    e.preventDefault();
    if (parse().a !== "") { location.hash = "#/"; setTimeout(() => scrollToGames(), 380); } else scrollToGames();
    return;
  }
  const a = t.dataset.act;
  if (a === "login") devLogin(t);
  else if (a === "logout") { await api.signOut(); location.hash = "#/"; toast("로그아웃했어요"); }
  else if (a === "exit-session") { if (await confirmBox("처음 화면으로 갈까요?", "지금 입장 정보가 지워지고, 다음 사람이 새로 입장할 수 있어요.", { ok: "처음 화면으로" })) endSession(); }
  else if (a === "bell") togglePanel(t);
  else if (a === "sfx") { const on = !SFX.pref(); SFX.setPref(on); t.setAttribute("aria-pressed", on); t.setAttribute("aria-label", "효과음 " + (on ? "끄기" : "켜기")); t.innerHTML = icon(on ? "volume" : "mute"); toast(on ? "효과음을 켰어요" : "효과음을 껐어요"); }
  else if (a === "rules") showNotice(true);
  else if (a === "guide") showGuide(true);
  else if (a === "gate") { sessionStorage.removeItem("ks-browse"); lastRoute = ""; history.replaceState(null, "", "#/"); route(); }
});
document.addEventListener("click", (e) => { const b = e.target.closest(".btn, .linkbtn, .nav a, .seg button, .ph-dot"); if (b && !b.closest(".stage") && !b.matches("[data-play], [data-snd]")) SFX.play("tap"); }, true);
document.addEventListener("pointerover", (e) => { if (e.pointerType !== "mouse") return; const c = e.target.closest(".gcard, .maker"); if (c && !c.contains(e.relatedTarget)) SFX.play("hover"); });
function scrollToGames() { const g = $("#games"); if (g) g.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" }); }
function loginErr(err) {
  const c = err && err.code;
  if (c === "auth/unauthorized-domain") return "이 주소는 아직 로그인이 허용되지 않았어요. 관리자에게 알려 주세요.";
  if (c === "auth/popup-blocked") return "로그인 창이 막혔어요. 주소창 오른쪽에서 팝업을 허용한 뒤 다시 눌러 주세요.";
  if (c === "auth/network-request-failed") return "인터넷 연결을 확인하고 다시 눌러 주세요.";
  return "로그인하지 못했어요. 잠시 뒤 다시 해 주세요.";
}
/* 개발자 로그인 (8차): 등록된 개발자·관리자 계정만 들어간다.
   등록되지 않은 계정(학교 계정 포함)은 경고만 띄우고, 지금 화면은 누르기 전 그대로 둔다 */
let loginBusy = false;
async function devLogin(btn) {
  if (loginBusy) return;
  loginBusy = true;
  const noIntro = () => sessionStorage.removeItem("ks-intro");
  sessionStorage.setItem("ks-intro", "1"); // 로그인이 끝나면 입장 연출 (이동식 로그인에서 돌아온 뒤에도)
  try {
    const r = await api.google();
    if (r && r.kind === "redirect") return;
    if (!r || r.kind === "cancel") return noIntro();
    if (r.kind === "unregistered") { noIntro(); return notRegistered(r.email); }
    if (r.kind === "unknown") { noIntro(); return toast("계정을 확인하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.", true); }
    if (r.kind === "again") {
      // 확인은 끝났는데 자격 증명을 넘기지 못한 경우: 한 번 더 누르면 같은 계정으로 바로 들어간다
      if (await confirmBox("한 번만 더 눌러 주세요", `${esc(r.email)} 계정은 등록된 ${r.role === "admin" ? "관리자" : "개발자"} 계정이에요. 아래 버튼을 누르고 같은 계정을 한 번 더 골라 주세요.`, { ok: "로그인 마치기", cancel: "닫기" })) {
        try { const d = await api.googleDirect(); if (!d || d.kind !== "ok") noIntro(); } catch (err) { noIntro(); toast(loginErr(err), true); }
      } else noIntro();
      return;
    }
    setTimeout(() => toast(r.kind === "admin" ? "관리자로 로그인했어요" : "개발자로 로그인했어요"), reduced() ? 0 : 2400);
  } catch (err) { noIntro(); toast(loginErr(err), true); }
  finally { loginBusy = false; }
}
function notRegistered(email) {
  SFX.play("error");
  confirmBox("등록된 계정이 아니에요", `${email ? `<b>${esc(email)}</b> 계정은 ` : "이 계정은 "}게임 포털에 등록된 개발자·관리자 계정이 아니라서 로그인하지 않았어요. 지금 화면은 그대로예요.<br><br>동아리 개발자라면 <b>학교 계정(s26_학번)</b>으로 다시 해 보고, 그래도 안 되면 기획자에게 등록을 부탁해 주세요. 게임을 하러 왔다면 로그인 없이 입장 화면에서 학번·이름을 넣으면 돼요.`, { ok: "알겠어요", cancel: "" });
}
if (EMU) window.__emuDevLogin = (email) => emuDevLogin(email).then((r) => { if (r.kind === "unregistered") notRegistered(r.email); return r; });

/* ---------- 준비 중 · 점검 중 ---------- */
function gateShell(inner) { return `<main class="gate" id="main"><div class="gate-card card">${inner}</div></main>`; }
function showPrep() {
  stopBoard(); lastRoute = "prep";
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
const G = { sn: "", name: "", err: "", bad: "" }; // 입장 화면에 쓰던 값 (틀려도 다시 쓰지 않게)
function gateView() {
  dropGuide(); stopBoard(); disarmIdle(); lastRoute = "gate";
  app.innerHTML = `<main class="gate" id="main"><form class="gate-card card" novalidate>
    <div class="logo">${LOGO_MARK}<span>하이브리드 게임 포털</span></div>
    <h1>게임 포털에 입장해요</h1>
    <p>학번과 이름만 넣으면 바로 시작해요.</p>
    <div class="gate-form">
      <div class="two">
        <label class="field"><span>학번</span><input class="input big num" name="sn" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="10203" spellcheck="false" required value="${esc(G.sn)}"></label>
        <label class="field"><span>이름</span><input class="input big" name="name" autocomplete="off" maxlength="20" placeholder="김동아" spellcheck="false" value="${esc(G.name)}"></label>
      </div>
      <p class="note">${icon("shield")}<span>학번과 이름은 화면에 공개되지 않고, 랭킹·한줄평에는 닉네임만 보여요. <b>동아리 개발자</b>는 학번_이름과 개발자 표시가 함께 보여요.</span></p>
      <p class="err" role="alert" ${G.err ? "" : "hidden"}>${esc(G.err)}</p>
      <button class="btn primary big" type="submit">${icon("play")}<span>입장하기</span></button>
    </div>
    <div class="gate-foot"><button type="button" class="linkbtn" data-browse>구경만 할게요</button><button type="button" class="linkbtn" data-act="login">개발자 로그인</button></div>
  </form></main>`;
  const f = $("form", app), err = $(".err", f);
  const first = G.sn ? f.name : f.sn;
  if (G.bad) f[G.bad].classList.add("bad");
  setTimeout(() => { if (!coarse() || G.err) first.focus(); }, 50);
  f.addEventListener("input", (e) => { if (e.target.name === "sn") G.sn = e.target.value; if (e.target.name === "name") G.name = e.target.value; e.target.classList.remove("bad"); });
  $("[data-browse]", f).addEventListener("click", () => { sessionStorage.setItem("ks-browse", "1"); lastRoute = ""; route(); });
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); err.hidden = true;
    const sn = f.sn.value.trim(), guest0 = /^0/.test(sn), name = guest0 ? teacherName(f.name.value) : f.name.value.trim(), guest = /^0/.test(sn);
    const bad = (m, el) => { err.textContent = m; err.hidden = false; G.err = m; G.bad = el ? el.name : ""; $$(".input", f).forEach((x) => x.classList.toggle("bad", x === el)); if (el) { el.focus(); el.select && el.select(); } };
    if (!/^\d{5}$/.test(sn)) return bad("학번 5자리를 숫자로 넣어 주세요. (예: 10203)", f.sn);
    if (!guest && !/^[1-3]\d{4}$/.test(sn)) return bad("학번을 다시 확인해 주세요.", f.sn);
    if (!name) return bad(guest ? "선생님 성함을 두 글자 이상 넣어 주세요. (번호가 모두 같아서 성함으로 구분해요)" : "이름을 넣어 주세요.", f.name);
    const btn = $("button[type=submit]", f); busy(btn, true, "입장하는 중…");
    S.entering = true;
    try {
      await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL); // 창을 닫았다 열어도 같은 계정을 쓰게
      await api.enter({ sn, name, guest });
      sessionStorage.setItem("ks-entered", auth.currentUser.uid);
      sessionStorage.setItem("ks-who", await whoKey(guest ? "guest" : sn, name));
      sessionStorage.setItem("ks-me", guest ? "선생님" + (name ? " " + name : "") : sn + " " + name);
      // 개발자가 입장 화면으로 들어오면 랭킹·한줄평에 학번_이름 + 개발자 표시
      if (!guest && cleanName(name) && await api.isDevSn(sn)) sessionStorage.setItem("ks-dev", devTag(sn, name)); else sessionStorage.removeItem("ks-dev");
      S.order = shuffle(S.order); // 입장할 때마다 게임 순서를 새로 섞는다 (앞사람과 같은 순서가 되지 않게)
      sessionStorage.removeItem("ks-browse");
      sessionStorage.removeItem("ks-notice"); sessionStorage.removeItem("ks-guide");
      G.sn = G.name = G.err = G.bad = "";
      S.user = auth.currentUser; S.role = { kind: "visitor" };
      S.entering = false;
      await portalIntro();
      lastRoute = ""; history.replaceState(null, "", "#/"); route();
    } catch (ex) {
      S.user = null; S.role = { kind: "visitor" }; S.entering = false; // 계정은 남겨 두고 다음 시도에 이어서 쓴다
      const busyNow = ex && /too-many-requests|quota/.test(ex.code || ""), denied = ex && ex.code === "permission-denied";
      G.sn = sn; G.name = name; G.bad = "sn";
      G.err = busyNow ? "지금 한꺼번에 많이 들어와서 잠깐 막혔어요. 1분 뒤에 입장하기를 다시 눌러 주세요." : !denied ? "입장하지 못했어요. 인터넷 연결을 확인해 주세요. (" + ((ex && ex.code) || "오류") + ")" : guest ? "선생님 번호가 맞지 않아요. 안내하는 부원에게 번호를 다시 확인해 주세요." : "입장하지 못했어요. 한 번 더 눌러 보고, 계속 안 되면 옆에 있는 부원을 불러 주세요.";
      // 로그아웃하면서 입장 화면이 다시 그려질 수 있다: 학번·이름은 그대로 둔다
      if (document.contains(f)) { busy(btn, false); bad(G.err, f.sn); } else gateView();
    }
  });
}
/* 입장 연출: 가운데로 모이는 속도선 + 네모 별 (fx.js). 누르면 건너뜀, 움직임 줄이기 설정이면 생략 */
const portalIntro = () => portalFx();
async function endSession() {
  disarmIdle();
  S.lastDone = null; S.last = null; // 별점 화면이 남지 않게 (다음 사람이 이어서 평가하지 못하게)
  ["ks-entered", "ks-notice", "ks-guide", "ks-who", "ks-seat-on", "ks-me", "ks-snh", "ks-dev", DUE].forEach((k) => sessionStorage.removeItem(k));
  if (auth.currentUser && !auth.currentUser.isAnonymous) { try { await api.signOut(); } catch (e) {} } // 익명 계정은 다음 사람이 이어서 쓴다 (20차)
  S.user = null; S.role = { kind: "visitor" };
  dropGuide(); lastRoute = ""; location.hash = "#/"; route();
}

/* 15차: 게임을 시작하면 별점을 남길 때까지 '할 일'로 적어 둔다. 새로고침·뒤로 가기·주소 바꾸기로 별점을 건너뛰지 못하게 (이 창에만 저장) */
const DUE = "ks-due";
const setDue = (v) => { try { v ? sessionStorage.setItem(DUE, JSON.stringify(v)) : sessionStorage.removeItem(DUE); } catch (e) {} };
function getDue() { try { return JSON.parse(sessionStorage.getItem(DUE) || "null"); } catch (e) { return null; } }
/* 별점이 남아 있으면 별점 화면으로 돌려보낸다. 돌려보냈으면 true */
async function dueGuard(r) {
  const d = getDue(); if (!d) return false;
  if (isAdmin() || !S.user || S.user.uid !== d.uid || !S.catalog[d.gid]) { setDue(null); return false; }
  if (!S.last || S.last.pid !== d.pid) {
    if (!d.ended) { try { await api.endPlay(d.pid, d.score, d.score2); } catch (e) { try { await api.endPlay(d.pid, null); d.score = null; } catch (_) {} } setDue({ ...d, ended: true }); }
    S.lastDone = { gid: d.gid, rank: 0 };
    S.last = { pid: d.pid, gid: d.gid, ver: d.ver, score: d.score, score2: d.score2, rankP: !d.ended && d.score != null ? recordRun(d.gid, d.pid, d.score, d.score2, d.ver) : null };
  } else if (r.a !== "after") toast("별점을 남겨야 나갈 수 있어요", true);
  if (r.a !== "after" || r.b !== d.pid) history.replaceState(null, "", "#/after/" + d.pid);
  if (lastRoute === "after" && $("main.after", app)) return true; // 쓰던 내용은 그대로 둔다
  afterView(d.pid); return true;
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

/* ---------- 공용 조각: 개발자 · 카드 · 그림 불러오기 ---------- */
function makers() {
  const by = new Map();
  games().forEach((g) => {
    const key = g.devUid ? "u:" + g.devUid : "n:" + g.devName;
    if (!by.has(key)) by.set(key, { key, uid: g.devUid || "", name: g.devName, games: [] });
    by.get(key).games.push(g);
  });
  return Array.from(by.values());
}
/* 12차: 개발자는 늘 학번_이름 (관리자 '이름 맞추기' 뒤 카드 이름 = 학번_이름). 프로필이 먼저 바뀌었으면 그쪽을 쓴다 */
function devLabel(m) { const p = m.uid && S.profiles[m.uid]; return (p && isDevTag(p.nick) ? p.nick : "") || m.name || "개발자"; }
function devAvatar(uid, name) { const p = uid && S.profiles[uid]; return (p && p.avatar) || (uid || name || "x"); }
async function loadProfiles(uids) {
  const need = Array.from(new Set(uids.filter((u) => u && !(u in S.profiles))));
  await Promise.all(need.map(async (u) => { try { S.profiles[u] = await api.profile(u); } catch (e) { S.profiles[u] = null; } }));
}
/* 13차: 최근 이틀 안에 고친 게임은 카드에 '업데이트' 표시 */
const fresh = (g) => { const L = verLog(g), x = L[L.length - 1]; return L.length > 1 && x.kind === "update" && x.at && Date.now() - x.at < 48 * 3600e3; }; // 카드 표시는 '게임 업데이트'만
const kDate = (t) => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const KIND_IC = { first: "sparkle", fix: "check", update: "sparkle", back: "refresh" };
function verItem(x, now) {
  return `<li class="vk-${x.kind}${now ? " now" : ""}"><span class="vchip">v${esc(x.v)}</span><div><p><span class="vkind">${esc(VER_KIND[x.kind] || "")}</span>${esc(x.note || "내용을 고쳤어요")}</p>${x.at ? `<time>${esc(kDate(x.at))}</time>` : ""}</div></li>`;
}
/* 13차: 게임 설명 아래 '업데이트 소식' — 최신 버전은 크게, 이전 기록은 접어 두기 (앱 스토어 '새로운 기능'과 같은 방식) */
function verLogHtml(g) {
  const log = verLog(g).slice().reverse(), [top, ...rest] = log;
  return `<ol class="vlog">${verItem(top, true)}</ol>${rest.length ? `<details class="vmore"><summary>${icon("clock")}이전 버전 기록 ${rest.length}개 보기</summary><ol class="vlog">${rest.map((x) => verItem(x, false)).join("")}</ol></details>` : ""}`;
}
function cardHtml(g, i = 0) {
  const st = rstat(g.id), a = avg(st), t = PLAY_TIME[g.playTime];
  const th = S.thumbs[g.id];
  return `<a class="gcard" href="#/g/${encodeURIComponent(g.id)}" data-gid="${esc(g.id)}" data-rise style="--i:${i}" aria-label="${esc(g.title)}${g.devName ? ", " + esc(g.devName) + " 제작" : ""}${a ? ", 별점 " + a : ""}">
    <span class="gc-media${th === "" ? " noimg" : ""}" style="--icon:url('${safeImg(g.icon)}')">
      ${th ? `<img class="gc-thumb" src="${th}" alt="" width="640" height="360" decoding="async">` : th === "" ? `<img class="gc-ph" src="${safeImg(g.icon)}" alt="" width="120" height="120">` : `<span class="gc-load skel"></span>`}
      <span class="gc-peek" aria-hidden="true"></span>
      ${t ? `<span class="gc-time">${icon("clock")}${esc(t)}</span>` : ""}
      ${g.isTest ? '<span class="badge test gc-test">테스트</span>' : fresh(g) ? `<span class="badge gc-upd">${icon("refresh")}v${verOf(g)} 업데이트</span>` : ""}
    </span>
    <span class="gc-body">
      <img class="gc-icon" src="${safeImg(g.icon)}" alt="" width="56" height="56" loading="lazy" decoding="async">
      <span class="gc-text"><span class="gc-title">${esc(g.title)}</span><span class="gc-tag">${esc(g.tagline || "")}</span></span>
    </span>
    <span class="gc-foot"><span class="gc-dev">${avatarHtml(devAvatar(g.devUid, g.devName), { size: 22 })}<span class="dev-name">${esc(devLabel({ uid: g.devUid, name: g.devName }))}</span></span>
      ${a ? `<span class="stars">${icon("star", "fill")}<span class="num">${a}</span><span class="cnt num">(${nf.format(st.count)})</span></span>` : `<span class="gc-new">새 게임</span>`}</span>
  </a>`;
}
/* 카드 그림은 화면에 보일 때 불러온다 */
let thumbIO = null;
function wireCards(root) {
  const cards = $$(".gcard", root);
  const load = async (card) => {
    const gid = card.dataset.gid;
    if (!(gid in S.thumbs)) { try { S.thumbs[gid] = coverOff(gid) ? "" : await api.thumb(gid); } catch (e) { S.thumbs[gid] = ""; } }
    const m = $(".gc-media", card); if (!m || m.dataset.done) return;
    m.dataset.done = "1";
    const th = S.thumbs[gid];
    const old = $(".gc-load", m);
    if (th) { const img = new Image(); img.className = "gc-thumb fade"; img.alt = ""; img.width = 640; img.height = 360; img.decoding = "async"; img.src = th; m.prepend(img); img.decode().catch(() => {}).then(() => { img.classList.add("in"); if (old) setTimeout(() => old.remove(), 300); }); }
    else { m.classList.add("noimg"); const g = gameById(gid); if (old) old.outerHTML = `<img class="gc-ph" src="${safeImg(g && g.icon)}" alt="" width="120" height="120">`; }
  };
  if (!("IntersectionObserver" in window)) cards.forEach(load);
  else {
    if (!thumbIO) thumbIO = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { thumbIO.unobserve(en.target); load(en.target); } }), { rootMargin: "300px 0px" });
    cards.forEach((c) => { if (c.dataset.gid in S.thumbs && $(".gc-thumb,.gc-ph", c)) $(".gc-media", c).dataset.done = "1"; else thumbIO.observe(c); });
  }
  if (fine() && !reduced()) cards.forEach(wirePeek);
  revealOnScroll(root);
}
/* 마우스를 올리면 플레이 화면이 차례로 바뀌는 미리보기 (컴퓨터) */
function wirePeek(card) {
  let timer = 0, cycle = 0, on = false;
  const peek = $(".gc-peek", card);
  const stop = () => { on = false; clearTimeout(timer); clearInterval(cycle); card.classList.remove("peeking"); };
  card.addEventListener("pointerenter", () => {
    on = true;
    timer = setTimeout(async () => {
      const gid = card.dataset.gid;
      if (!(gid in S.peeks)) { try { S.peeks[gid] = await api.peek(gid); } catch (e) { S.peeks[gid] = []; } }
      const shots = (S.peeks[gid] || []).filter((s) => safeImg(s));
      if (!on || !shots.length) return;
      if (!peek.dataset.ready) {
        peek.innerHTML = shots.map((s, k) => `<img src="${safeImg(s)}" alt="" width="480" height="300" class="${k === 0 ? "on" : ""}">`).join("") + `<span class="gc-dots">${shots.map((_, k) => `<i class="${k === 0 ? "on" : ""}"></i>`).join("")}</span>`;
        peek.dataset.ready = "1";
      }
      card.classList.add("peeking");
      let k = 0; const imgs = $$("img", peek), dots = $$(".gc-dots i", peek);
      const show = (n) => { imgs.forEach((im, j) => im.classList.toggle("on", j === n)); dots.forEach((d, j) => d.classList.toggle("on", j === n)); };
      show(0);
      if (imgs.length > 1) cycle = setInterval(() => { k = (k + 1) % imgs.length; show(k); }, 1100);
    }, 280);
  });
  card.addEventListener("pointerleave", stop);
  card.addEventListener("click", stop);
}
function emptyBox(ic, h, p) { return `<div class="empty" style="grid-column:1/-1"><div class="em-art">${icon(ic)}</div><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`; }

/* ---------- 홈 ---------- */
function homeView() {
  const list = games(), n = list.length, ms_ = makers();
  const cfg = S.cfg || {};
  const welcome = cfg.welcome || "우리가 만든 게임, 지금 플레이!";
  const sub = cfg.welcomeSub || "동아리 부원들이 AI와 함께 직접 만든 웹게임을 한곳에 모았어요. 마음에 드는 게임을 골라 플레이하고 별점을 남겨 주세요.";
  app.innerHTML = header() + `<main id="main" class="home">
    <section class="hero" aria-label="소개"><div class="wrap hero-grid">
      <div class="hero-copy">
        ${S.cfg && S.cfg.playMode === "all" && S.cfg.phase !== "open" ? `<p class="beta-pill">${icon("sparkle")}<span><b>공개 베타</b> · 로그인 없이 누구나 플레이하고 평가할 수 있어요 · 🎧 소리를 켜 주세요</span></p>` : ""}
        <h1 class="hero-h">${splitWords(welcome)}</h1>
        <p class="hero-sub">${esc(sub)}</p>
        <dl class="hero-stats">
          <div><dt>게임</dt><dd class="num" data-count-to="${n}">0</dd></div>
          <div><dt>개발자</dt><dd class="num" data-count-to="${ms_.length}">0</dd></div>
          <div><dt>발표회${ddayText() ? ` <span class="dday num">${ddayText()}</span>` : ""}</dt><dd>12월 30일</dd></div>
        </dl>
        <div class="hero-acts"><a class="btn primary big" href="#/" data-scroll="games">${icon("grid")}<span>게임 둘러보기</span></a>${n ? `<button class="btn big" data-random>${icon("sparkle")}<span>아무거나 해 볼래요</span></button>` : ""}</div>
      </div>
      <div class="hero-art" aria-hidden="true">${iconWall(list)}</div>
    </div></section>
    <section class="promo" aria-labelledby="promo-h"><div class="wrap">
      <div class="sec-head"><h2 id="promo-h">${icon("megaphone")}지금 주목할 게임</h2></div>
      <div class="board" id="board" role="region" aria-roledescription="홍보판" aria-label="홍보판"></div>
    </div></section>
    ${ms_.length ? `<section class="makers" aria-labelledby="makers-h"><div class="wrap">
      <div class="sec-head"><h2 id="makers-h">${icon("users")}만든 사람들</h2><span class="sec-sub">이름을 누르면 그 개발자의 게임을 모아 볼 수 있어요</span></div>
      <ul class="maker-row" data-makers data-rise>${makerItems(ms_)}</ul>
    </div></section>` : ""}
    <section class="games" id="games" aria-labelledby="games-h"><div class="wrap">
      <div class="sec-head"><h2 id="games-h">${icon("pad")}모든 게임 <small class="num" data-count>${n}개</small></h2><span class="grow"></span>
        ${n > 1 ? `<button class="btn sm ghost" data-shuffle aria-label="게임 순서 다시 섞기">${icon("refresh")}<span>다시 섞기</span></button>` : ""}
        <label class="search"><span class="sr">게임 찾기</span>${icon("search")}<input class="input" type="search" placeholder="게임 이름, 소개, 만든 사람…" autocomplete="off" spellcheck="false" data-q value="${esc(S.q)}"><kbd aria-hidden="true">/</kbd></label></div>
      <div class="grid" data-grid></div>
    </div></section>
  </main>` + footer();
  drawGrid();
  S.board = mountBoard($("#board"));
  const q = $("[data-q]", app);
  q.addEventListener("input", () => { S.q = q.value; drawGrid(); });
  const sh = $("[data-shuffle]", app); if (sh) sh.addEventListener("click", () => reshuffle(sh));
  const rnd = $("[data-random]", app); if (rnd) rnd.addEventListener("click", () => randomGame(rnd));
  $$("[data-count-to]", app).forEach((el) => countUp(el, Number(el.dataset.countTo)));
  revealOnScroll(app);
  loadProfiles(ms_.map((m) => m.uid)).then(() => {
    const row = $("[data-makers]", app); if (row) row.innerHTML = makerItems(makers());
    $$(".gcard", app).forEach((c) => { const g = gameById(c.dataset.gid); const dv = $(".gc-dev", c); if (g && dv) dv.innerHTML = avatarHtml(devAvatar(g.devUid, g.devName), { size: 22 }) + `<span class="dev-name">${esc(devLabel({ uid: g.devUid, name: g.devName }))}</span>`; });
  });
}
function afterHome() {
  if (S.backFrom) {
    const c = $(`.gcard[data-gid="${CSS.escape(S.backFrom)}"]`);
    if (c) { c.classList.add("came-back"); setTimeout(() => c.classList.remove("came-back"), 900); }
    S.backFrom = "";
  }
  if (!showGuide(false)) setTimeout(() => showNotice(false), 700);
}
function splitWords(text) {
  // 단어마다 아래에서 올라오는 효과 (줄바꿈은 쉼표 뒤에서)
  const parts = String(text).split(/(,\s*)/);
  let k = 0;
  return parts.map((p) => /^,\s*$/.test(p) ? ",<br>" : p.split(/(\s+)/).map((w) => /^\s+$/.test(w) || !w ? w : `<span class="w" style="--k:${k++}"><span>${esc(w)}</span></span>`).join("")).join("");
}
function iconWall(list) {
  const icons = shuffle(Array.from(new Set(list.map((g) => safeImg(g.icon)).filter(Boolean))));
  const cols = [0, 1, 2].map((c) => {
    const mine = icons.filter((_, k) => k % 3 === c).slice(0, 8);
    // 게임이 적으면 같은 아이콘을 되풀이하지 않고 파스텔 칸으로 채운다
    const cells = mine.map((s) => `<img src="${s}" alt="" width="120" height="120" loading="lazy">`);
    for (let k = 0; cells.length < 6; k++) cells.splice(Math.min(cells.length, 1 + k * 2), 0, `<span class="ph p${(k + c * 2) % 5}"></span>`);
    const html = cells.join("");
    return `<div class="wall-col c${c}"><div class="wall-track">${html}${html}</div></div>`;
  });
  return `<div class="wall">${cols.join("")}</div><div class="wall-fade"></div>`;
}
function makerItems(ms_) {
  const sorted = ms_.slice().sort((a, b) => b.games.length - a.games.length);
  return sorted.map((m, i) => {
    const tier = Math.min(4, m.games.length), href = m.uid ? `#/dev/${encodeURIComponent(m.uid)}` : "";
    const inner = `${avatarHtml(devAvatar(m.uid, m.name), { size: 64 })}<span class="mk-name">${esc(devLabel(m))}</span><span class="mk-cnt num">게임 ${m.games.length}개</span>`;
    return `<li style="--i:${Math.min(i, 12)}">${href ? `<a class="maker tier${tier}" href="${href}">${inner}</a>` : `<span class="maker tier${tier}">${inner}</span>`}</li>`;
  }).join("");
}
function drawGrid() {
  const grid = $("[data-grid]", app); if (!grid) return;
  if (S.loadErr) { grid.innerHTML = emptyBox("alert", "게임을 불러오지 못했어요", "인터넷 연결을 확인하고 새로고침해 주세요."); return; }
  const q = S.q.trim().toLowerCase();
  const list = games().filter((g) => !q || [g.title, g.tagline, g.devName, devLabel({ uid: g.devUid, name: g.devName })].join(" ").toLowerCase().includes(q));
  const cnt = $("[data-count]", app); if (cnt) cnt.textContent = list.length + "개";
  if (!games().length) { grid.innerHTML = emptyBox("pad", "아직 공개된 게임이 없어요", "부원들이 게임을 열심히 만들고 있어요. 곧 만나요!"); return; }
  if (!list.length) { grid.innerHTML = emptyBox("search", "찾는 게임이 없어요", "다른 이름으로 찾아보세요."); return; }
  grid.innerHTML = list.map((g, i) => cardHtml(g, i)).join("") + (q ? "" : soonCards(list.length));
  if (S.backFrom) { const c = $(`.gcard[data-gid="${CSS.escape(S.backFrom)}"]`, grid); if (c) vtName(c, true); }
  wireCards(grid);
}
// 줄 끝의 빈칸을 채우는 안내 카드. 한 줄 칸 수(3·2·1)에 맞춰 필요한 만큼만 CSS로 보인다
function soonCards(n) {
  if (mode() !== "dev" || !n) return "";
  const f3 = n < 3 ? 3 - n : (3 - (n % 3)) % 3, f2 = n % 2, f1 = n < 4 ? 1 : 0;
  const k = Math.max(f3, f2, f1);
  return Array.from({ length: k }, (_, i) => `<div class="soon-card${i < f3 ? " s3" : ""}${i < f2 ? " s2" : ""}${i < f1 ? " s1" : ""}" role="note">
    <span class="soon-art" aria-hidden="true">${icon(i % 2 ? "sparkle" : "code")}</span>${i % 2 ? "<b>어떤 게임이 올라올까요?</b><span>새 게임이 공개되면 여기에 바로 나타나요</span>" : "<b>더 많은 게임이 오고 있어요</b><span>부원들이 지금 만드는 중이에요. 12월&nbsp;30일 발표회에서 만나요</span>"}</div>`).join("");
}
/* 카드 ↔ 상세 화면이 이어지는 느낌 (View Transitions 이름 붙이기) */
function vtName(card, on) {
  const m = $(".gc-media", card), ic = $(".gc-icon", card);
  if (m) m.style.viewTransitionName = on ? "g-cover" : "";
  if (ic) ic.style.viewTransitionName = on ? "g-icon" : "";
  if (on) setTimeout(() => vtName(card, false), 900);
}
/* 게임 아이콘·카드를 누르면: 아이콘이 화면 가득 커지며 살짝 기울고(띠롱) 게임 화면으로 들어간다 */
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#/g/"]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  const gid = decodeURIComponent(a.getAttribute("href").slice(4).split("/")[0]), g = gameById(gid);
  if (!g || a.closest(".np, .d-back") || location.hash === a.getAttribute("href")) return;
  e.preventDefault();
  const from = $(".gc-icon, .slide-icon, img", a) || a;
  openGameFx(safeImg(g.icon), from, () => { location.hash = a.getAttribute("href"); });
});
/* 다시 섞기: 카드가 새 자리로 미끄러져 간다 (FLIP) */
function reshuffle(btn) {
  const grid = $("[data-grid]", app); if (!grid) return;
  const before = new Map($$(".gcard", grid).map((c) => [c.dataset.gid, c.getBoundingClientRect()]));
  S.order = shuffle(S.order);
  const cards = new Map($$(".gcard", grid).map((c) => [c.dataset.gid, c]));
  games().forEach((g) => { const c = cards.get(g.id); if (c) grid.appendChild(c); });
  btn.classList.remove("spun"); void btn.offsetWidth; btn.classList.add("spun"); SFX.play("shuffle");
  if (reduced()) return;
  $$(".gcard", grid).forEach((c, i) => {
    const a = before.get(c.dataset.gid), b = c.getBoundingClientRect(); if (!a) return;
    const dx = a.left - b.left, dy = a.top - b.top; if (!dx && !dy) return;
    c.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 520, delay: Math.min(i, 12) * 18, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" });
  });
}
function randomGame(btn) {
  const list = games().filter((g) => !g.isTest); const pool = list.length ? list : games();
  if (!pool.length) return;
  const g = shuffle(pool)[0];
  btn.classList.add("rolling"); SFX.play("dice");
  setTimeout(() => { btn.classList.remove("rolling"); location.hash = "#/g/" + encodeURIComponent(g.id); }, reduced() ? 0 : 420);
}
document.addEventListener("keydown", (e) => {
  if (e.key !== "/" || e.target.closest("input,textarea,select,[contenteditable]")) return;
  const q = $("[data-q]"); if (q) { e.preventDefault(); q.focus(); }
});

/* ---------- 홍보판(공개 게임 대표 이미지 무작위): 컴퓨터는 두 장씩 천천히 흐르고, 휴대폰은 한 장씩 3초마다 넘어간다 ---------- */
function boardSlides() {
  const out = [];
  // 관리자가 숨긴 대표 이미지는 빼고, 공개 게임 중에서 무작위로 8장
  const real = games().filter((g) => !g.isTest && !coverOff(g.id)), pool = real.length ? real : games().filter((g) => !coverOff(g.id));
  shuffle(pool).slice(0, 8).forEach((g) => out.push({ kind: "game", g }));
  return out;
}
function slideHtml(s) {
  if (s.kind === "ad") {
    const g = s.g;
    return `<div class="slide ad">${g ? `<a class="slide-hit" href="#/g/${encodeURIComponent(g.id)}" aria-label="${esc(g.title)} 게임 보기">` : `<span class="slide-hit">`}<img class="slide-img" src="${safeImg(s.ad.img)}" alt="${g ? esc(g.title) + " 광고" : "광고"}" width="1280" height="720" draggable="false">${g ? "</a>" : "</span>"}</div>`;
  }
  const g = s.g, st = rstat(g.id), a = avg(st), th = S.thumbs[g.id];
  return `<div class="slide game" data-sg="${esc(g.id)}" style="--icon:url('${safeImg(g.icon)}')"><a class="slide-hit" href="#/g/${encodeURIComponent(g.id)}" aria-label="${esc(g.title)} 게임 보기">
    ${th ? `<img class="slide-img" src="${th}" alt="" width="640" height="360" draggable="false">` : `<span class="slide-ph"></span>`}
    <span class="slide-shade"></span>
    <span class="slide-info"><img class="slide-icon" src="${safeImg(g.icon)}" alt="" width="64" height="64" draggable="false"><span><b>${esc(g.title)}</b><span>${esc(g.tagline || g.devName || "")}</span></span>
      <span class="slide-cta">${a ? `${icon("star", "fill")}<span class="num">${a}</span>` : "자세히 보기"}${icon("right")}</span></span></a></div>`;
}
function mountBoard(el) {
  if (!el) return null;
  const slides = boardSlides();
  if (!slides.length) { el.innerHTML = `<div class="board-empty">${icon("megaphone")}<span>곧 홍보할 게임들이 올라와요</span></div>`; return null; }
  const mq = matchMedia("(max-width: 720px)");
  let inst = null;
  const build = () => { if (inst) inst.destroy(); inst = mq.matches ? phoneBoard(el, slides) : wideBoard(el, slides); fillSlideThumbs(el, slides); };
  build();
  const onMq = () => build();
  mq.addEventListener("change", onMq);
  return { destroy() { mq.removeEventListener("change", onMq); if (inst) inst.destroy(); } };
}
async function fillSlideThumbs(el, slides) {
  for (const s of slides) {
    if (s.kind !== "game") continue;
    const gid = s.g.id;
    if (!(gid in S.thumbs)) { try { S.thumbs[gid] = coverOff(gid) ? "" : await api.thumb(gid); } catch (e) { S.thumbs[gid] = ""; } }
    const th = S.thumbs[gid]; if (!th) continue;
    $$(`.slide[data-sg="${CSS.escape(gid)}"] .slide-ph`, el).forEach((ph) => { const img = new Image(); img.className = "slide-img fade"; img.src = th; img.alt = ""; img.draggable = false; ph.replaceWith(img); img.decode().catch(() => {}).then(() => img.classList.add("in")); });
  }
}
/* 컴퓨터: 끊김 없이 한 방향으로 흐르는 띠. 마우스를 올리거나 아래 막대를 잡으면 멈춘다 */
function wideBoard(el, slides) {
  const loop = slides.length >= 3;
  el.className = "board wide";
  el.innerHTML = `<div class="marq" data-marq><div class="marq-track" data-track>${slides.map(slideHtml).join("")}${loop ? slides.map(slideHtml).join("").replace(/<a /g, '<a tabindex="-1" aria-hidden="true" ') : ""}</div></div>
    ${loop ? `<div class="marq-ui"><button class="board-btn" data-pause aria-label="홍보판 멈추기">${icon("pause")}</button><input class="marq-range" type="range" min="0" max="1000" value="0" aria-label="홍보판 위치" data-range></div>` : ""}`;
  if (!loop) {
    el.classList.add("static");
    if (slides.length === 1) $("[data-track]", el).insertAdjacentHTML("beforeend", `<div class="slide soon-slide" role="note"><span class="soon-art" aria-hidden="true">${icon("megaphone")}</span><b>더 많은 게임이 곧 올라와요</b><span>12월&nbsp;30일 발표회에서 모두 만나요</span></div>`);
    return { destroy() {} };
  }
  const track = $("[data-track]", el), range = $("[data-range]", el), btn = $("[data-pause]", el);
  let pos = 0, last = 0, raf = 0, hover = false, drag = false, paused = reduced(), setW = 0;
  const SPEED = 38; // px/초: 천천히
  const measure = () => { const items = $$(".slide", track); const n = slides.length; setW = items[n] ? items[n].offsetLeft - items[0].offsetLeft : track.scrollWidth / 2; };
  const paint = () => { track.style.transform = `translate3d(${-pos}px,0,0)`; if (!drag && setW) range.value = Math.round((pos / setW) * 1000); };
  const tick = (t) => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min(64, t - last) : 0; last = t;
    if (hover || drag || paused || document.hidden || !setW) return;
    pos = (pos + (SPEED * dt) / 1000) % setW; paint();
  };
  const setPaused = (p) => { paused = p; btn.innerHTML = icon(p ? "resume" : "pause"); btn.setAttribute("aria-label", p ? "홍보판 다시 움직이기" : "홍보판 멈추기"); el.classList.toggle("paused", p); };
  measure(); paint(); raf = requestAnimationFrame(tick); setPaused(paused);
  const ro = new ResizeObserver(() => { const k = setW ? pos / setW : 0; measure(); pos = k * setW; paint(); }); ro.observe(el);
  const marq = $("[data-marq]", el);
  marq.addEventListener("pointerenter", () => { hover = true; });
  marq.addEventListener("pointerleave", () => { hover = false; });
  marq.addEventListener("focusin", () => { hover = true; });
  marq.addEventListener("focusout", (e) => { if (!marq.contains(e.relatedTarget)) hover = false; });
  range.addEventListener("input", () => { drag = true; pos = (Number(range.value) / 1000) * setW; paint(); });
  range.addEventListener("change", () => { drag = false; });
  range.addEventListener("pointerup", () => { drag = false; });
  btn.addEventListener("click", () => setPaused(!paused));
  return { destroy() { cancelAnimationFrame(raf); ro.disconnect(); } };
}
/* 휴대폰: 한 장씩, 3초마다 다음 그림으로. 손가락으로 넘길 수도 있다 */
function phoneBoard(el, slides) {
  el.className = "board phone";
  el.innerHTML = `<div class="ph-view"><div class="ph-track" data-track>${slides.map(slideHtml).join("")}</div></div>
    <div class="ph-ui"><div class="ph-dots" role="tablist" aria-label="홍보판 장면">${slides.map((s, i) => `<button role="tab" class="ph-dot" data-i="${i}" aria-label="${i + 1}번째"><i></i></button>`).join("")}</div><button class="board-btn" data-pause aria-label="홍보판 멈추기">${icon("pause")}</button></div>`;
  el.style.setProperty("--dur", AD_SECONDS + "s");
  const track = $("[data-track]", el), dots = $$(".ph-dot", el), items = $$(".slide", track), btn = $("[data-pause]", el);
  let i = 0, timer = 0, paused = reduced(), hold = false;
  const show = (n, instant) => {
    i = (n + slides.length) % slides.length;
    track.style.transition = instant ? "none" : "";
    track.style.transform = `translate3d(${-i * 100}%,0,0)`;
    items.forEach((s, k) => { s.setAttribute("aria-hidden", k !== i); $$("a", s).forEach((a) => (a.tabIndex = k === i ? 0 : -1)); });
    dots.forEach((d, k) => { d.classList.toggle("done", k < i); d.classList.remove("on"); d.setAttribute("aria-selected", k === i); });
    void dots[i].offsetWidth; dots[i].classList.add("on");
    schedule();
  };
  const schedule = () => { clearTimeout(timer); if (!paused && !hold && slides.length > 1 && !document.hidden) timer = setTimeout(() => show(i + 1), AD_SECONDS * 1000); };
  const setPaused = (p) => { paused = p; el.classList.toggle("paused", p); btn.innerHTML = icon(p ? "resume" : "pause"); btn.setAttribute("aria-label", p ? "홍보판 다시 넘기기" : "홍보판 멈추기"); if (!p) { dots[i].classList.remove("on"); void dots[i].offsetWidth; dots[i].classList.add("on"); } schedule(); };
  // 손가락으로 넘기기
  let x0 = 0, y0 = 0, dx = 0, sw = false;
  const view = $(".ph-view", el);
  view.addEventListener("pointerdown", (e) => { x0 = e.clientX; y0 = e.clientY; dx = 0; sw = true; hold = true; el.classList.add("holding"); clearTimeout(timer); });
  view.addEventListener("pointermove", (e) => { if (!sw) return; dx = e.clientX - x0; if (Math.abs(dx) > Math.abs(e.clientY - y0) && Math.abs(dx) > 6) { track.style.transition = "none"; track.style.transform = `translate3d(calc(${-i * 100}% + ${dx}px),0,0)`; } });
  const up = () => { if (!sw) return; sw = false; hold = false; el.classList.remove("holding"); if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1)); else show(i); };
  view.addEventListener("pointerup", up); view.addEventListener("pointercancel", up); view.addEventListener("pointerleave", up);
  view.addEventListener("dragstart", (e) => e.preventDefault()); // 마우스로 끌 때 그림 끌기가 밀기를 취소하지 않게
  view.addEventListener("click", (e) => { if (Math.abs(dx) > 8) { e.preventDefault(); e.stopPropagation(); } }, true);
  el.addEventListener("click", (e) => { const d = e.target.closest("[data-i]"); if (d) show(Number(d.dataset.i)); });
  btn.addEventListener("click", () => setPaused(!paused));
  const vis = () => schedule();
  document.addEventListener("visibilitychange", vis);
  show(0, true); setPaused(paused);
  return { destroy() { clearTimeout(timer); document.removeEventListener("visibilitychange", vis); } };
}
function stopBoard() { if (S.board) { S.board.destroy(); S.board = null; } }

/* ---------- 게임 알림창 (화면 아래): 컴퓨터실 이용 규칙 / 발표회 안내 ---------- */
function showNotice(force) {
  if (parse().a !== "" || $(".notice")) return;
  const m = mode();
  let n = null;
  if (m === "lab" && (force || !signedDev())) n = { tone: "violet", ic: "book", k: "컴퓨터실 안내", h: "컴퓨터실 이용 규칙", lines: String((S.cfg && S.cfg.rulesText) || DEFAULT_RULES).split("\n").map((s) => s.trim()).filter(Boolean).map((s) => oldStampLine(s) ? SNACK_RULE : s).slice(0, 5) };
  else if (m === "dev" && !isDev() && !isAdmin()) n = { tone: "yellow", ic: "megaphone", k: "발표회 안내", h: "지금은 구경만 할 수 있어요", lines: [(S.cfg && S.cfg.lockMessage) || "발표회 날 컴퓨터실에 와서 플레이해 주세요!"] };
  if (!n) return;
  const sig = n.h + "|" + n.lines.join("|");
  if (!force && sessionStorage.getItem("ks-notice") === sig) return;
  const box = document.createElement("section");
  box.className = "notice t-" + n.tone; box.setAttribute("role", "dialog"); box.setAttribute("aria-labelledby", "notice-h"); box.setAttribute("aria-modal", "false");
  box.innerHTML = `<div class="nt-badge" aria-hidden="true">${icon(n.ic)}<i></i></div>
    <div class="nt-body"><span class="nt-k">${esc(n.k)}<span class="nt-new">NEW</span></span><h2 id="notice-h">${esc(n.h)}</h2>
      ${n.lines.length > 1 ? `<ol>${n.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ol>` : `<p>${esc(n.lines[0])}</p>`}
      <div class="nt-acts"><button class="btn primary sm" data-ok>${icon("check")}<span>확인했어요</span></button></div></div>
    <button class="btn icon sm ghost nt-x" data-ok aria-label="알림 닫기">${icon("close")}</button>`;
  document.body.appendChild(box);
  requestAnimationFrame(() => box.classList.add("in"));
  const close = () => { sessionStorage.setItem("ks-notice", sig); box.classList.remove("in"); box.classList.add("out"); setTimeout(() => box.remove(), 320); };
  box.addEventListener("click", (e) => { if (e.target.closest("[data-ok]")) close(); });
  box.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  if (force) setTimeout(() => $("[data-ok]", box).focus(), 60);
}
function dropNotice() { $$(".notice").forEach((x) => x.remove()); dropGuide(); }

/* ---------- 이용 방법 (13차): 들어오면 화면 가운데에 한 번. 스크롤 없이 한눈에 보이고, 2초 뒤에 닫을 수 있다 ---------- */
const GUIDE_LOCK = 2;
let guideEnd = null;
// 실제로 플레이할 수 있을 때만 (구경만 하는 사람에게 '플레이를 눌러요'라고 하지 않게)
const guideOk = () => mode() === "all" || signedDev() || (mode() === "lab" && !browseOnly());
function dropGuide() { if (guideEnd) guideEnd(true); }
function showGuide(force) {
  if (guideEnd || !guideOk() || (!force && isAdmin()) || (!force && (parse().a !== "" || sessionStorage.getItem("ks-guide")))) return false;
  const lab = mode() === "lab" && entered();
  const pics = shuffle(games().filter((g) => !g.isTest).map((g) => safeImg(g.icon)).filter(Boolean)).slice(0, 3);
  const steps = [
    ["pick", `<span class="gd-icons">${pics.map((x) => `<img src="${x}" alt="" width="72" height="72">`).join("") || icon("grid")}</span>`, "게임을 골라요", "마음에 드는 그림을 눌러요"],
    ["play", `<span class="gd-play">${icon("play")}플레이</span>`, "플레이를 눌러요", "시작하면 중간에 못 나가요"],
    ["star", `<span class="gd-stars">${icon("star").repeat(5)}</span>`, "별점을 남겨요", "만든 친구에게 큰 힘이 돼요"]
  ];
  if (lab) steps.push(["door", `<span class="gd-door">${icon("door")}</span>`, "앞문으로 나가요", "학교 도장판에 도장을 받아요"]);
  const el = document.createElement("div"), prev = document.activeElement;
  el.className = "gd-over"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "guide-h"); el.style.setProperty("--lock", GUIDE_LOCK + "s");
  el.innerHTML = `<div class="guide-card card">
    <h2 id="guide-h">게임 포털, 이렇게 이용해요!</h2>
    <ol class="gd-steps n${steps.length}">${steps.map(([k, art, h, t], i) => `<li class="gd-${k}" style="--i:${i}"><span class="gd-art" aria-hidden="true">${art}</span><div><b><i class="num">${i + 1}</i>${h}</b><span>${t}</span></div></li>`).join("")}</ol>
    <p class="gd-tip">${lab ? "이어폰이나 헤드셋을 먼저 써 주세요. 한 번 입장하면 게임 하나를 할 수 있어요." : "소리를 켜면 더 재미있어요."}</p>
    <button class="btn primary big bye-ok" data-ok disabled><span>알겠어요!</span><i class="bye-lock" aria-hidden="true"></i></button></div>`;
  document.body.appendChild(el); document.body.classList.add("no-scroll");
  const ok = $("[data-ok]", el);
  const close = (now) => {
    if (!guideEnd) return; guideEnd = null; clearTimeout(timer); document.removeEventListener("keydown", onKey, true);
    if (!$(".dialog")) document.body.classList.remove("no-scroll");
    if (now === true) { el.remove(); return; }
    sessionStorage.setItem("ks-guide", "1"); el.classList.add("out"); setTimeout(() => el.remove(), 260);
    if (prev && prev !== document.body && prev.focus && document.contains(prev)) prev.focus({ preventScroll: true });
  };
  const onKey = (e) => {
    if (e.key === "Tab") { e.preventDefault(); if (!ok.disabled) ok.focus(); }
    else if (e.key === "Escape") { e.preventDefault(); if (!ok.disabled) close(); }
    else if (e.key === "/") e.stopPropagation(); // 뒤쪽 검색칸으로 넘어가지 않게
  };
  const timer = setTimeout(() => { ok.disabled = false; ok.classList.add("ready"); try { ok.focus({ preventScroll: true }); } catch (e) {} }, GUIDE_LOCK * 1000);
  guideEnd = close;
  document.addEventListener("keydown", onKey, true);
  ok.addEventListener("click", () => close());
  el.addEventListener("click", (e) => { if (e.target === el && !ok.disabled) close(); });
  return true;
}

/* ---------- 게임 상세 화면 (앱스토어의 앱 페이지처럼, 플레이 전에 꼭 거친다) ---------- */
function detailView(gid, rid) {
  dropNotice();
  const g = gameById(gid);
  if (!g) { app.innerHTML = header() + `<main id="main" class="wrap">${emptyBox("search", "찾는 게임이 없어요", "공개가 끝났거나 주소가 바뀌었어요.")}<p style="text-align:center"><a class="btn" href="#/">${icon("back")}홈으로</a></p></main>` + footer(); return; }
  S.backFrom = gid;
  const st = S.stats[gid] || {}, rvX = rvOffFor(g), rs = rvX ? {} : st, a = avg(rs), t = PLAY_TIME[g.playTime], th = S.thumbs[gid];
  const devName = devLabel({ uid: g.devUid, name: g.devName });
  const others = makers().find((m) => (g.devUid ? m.uid === g.devUid : m.name === g.devName));
  const more = others ? others.games.filter((x) => x.id !== gid) : [];
  const recs = shuffle(games().filter((x) => x.id !== gid && !more.some((m) => m.id === x.id))).slice(0, 3);
  const rule = g.scoreRule || { better: "high" }, rOff = rankIsOff(gid);
  app.innerHTML = header() + `<main id="main" class="detail">
    <section class="d-hero"><div class="d-bg" aria-hidden="true">${th ? `<img src="${th}" alt="">` : ""}</div><div class="wrap">
      <a class="d-back" href="#/" data-back>${icon("back")}<span>모든 게임</span></a>
      <div class="d-top">
        <div class="d-cover" style="view-transition-name:g-cover">${th ? `<img src="${th}" alt="${esc(g.title)} 대표 화면" width="640" height="360">` : `<span class="skel"></span>`}</div>
        <div class="d-info">
          <div class="d-id"><img class="d-icon" src="${safeImg(g.icon)}" alt="" width="96" height="96" style="view-transition-name:g-icon">
            <div><h1>${esc(g.title)}${g.isTest ? ' <span class="badge test">테스트</span>' : ""}</h1>${g.tagline ? `<p class="d-tag">${esc(g.tagline)}</p>` : ""}</div></div>
          ${devLink(g, devName, 28)}
          <ul class="d-meta">
            <li><b class="num">${a || "–"}</b><span>${a ? `${starRow(rs.sum / rs.count)}<span class="num">${nf.format(rs.count)}명</span>` : rvX ? "별점은 나중에 공개돼요" : "아직 별점 없음"}</span></li>
            ${t ? `<li><b>${icon("clock")}</b><span>${esc(t)}</span></li>` : ""}
            <li><b>${icon("volume")}</b><span>소리 있음 · 이어폰 추천</span></li>
            ${(rule.two && (!S.feat.rankOn || rOff)) || (S.feat.rankOn && !rankShow()) ? "" : `<li><b>${icon("trophy")}</b><span>${st.best != null && !rule.two ? `<span class="num">${esc(scoreText(st.best, rule))}</span> · ${esc(st.bestNick || "익명")}` : "아직 기록 없음"}</span></li>`}
          </ul>
          <div class="play-row">${playButton()}<button class="btn" data-share>${icon("copy")}<span>${navigator.share && coarse() ? "공유" : "링크 복사"}</span></button></div>
          ${ruleBox(rule, rOff)}
        </div>
      </div>
    </div></section>
    <div class="wrap d-body">
      <section class="d-sec d-gal" aria-labelledby="sh-h"><h2 id="sh-h">${icon("image")}플레이 화면</h2><div class="gallery" data-gallery><span class="g-item skel"></span><span class="g-item skel"></span></div></section>
      <div class="d-main">
        ${g.desc ? `<section class="d-sec" aria-labelledby="ds-h"><h2 id="ds-h">${icon("info")}게임 소개</h2><div class="clamp" data-clamp><p class="d-text">${esc(g.desc)}</p></div></section>` : ""}
        ${hasUpdates(g) ? `<section class="d-sec" aria-labelledby="vl-h" id="updates"><h2 id="vl-h">${icon("refresh")}업데이트 소식 <small>지금 v${esc(verOf(g))} · 랭킹·한줄평 옆 숫자는 플레이한 버전이에요</small></h2>${verLogHtml(g)}</section>` : ""}
        ${g.howto || g.keys ? `<section class="d-sec" aria-labelledby="ht-h"><h2 id="ht-h">${icon("pad")}플레이 방법</h2>${g.keys ? `<div class="d-keys"><span class="d-keys-k">${icon("pad")}조작</span><p class="d-text">${esc(g.keys)}</p></div>` : ""}${g.howto ? `<p class="d-text">${esc(g.howto)}</p>` : ""}</section>` : ""}
        ${S.feat.rankOn && !rankShow() ? `<section class="d-sec" aria-labelledby="rk-h" id="ranking"><h2 id="rk-h">${icon("podium")}랭킹</h2><p class="note">${icon("eyeoff")}<span>지금은 랭킹을 숨겨 두었어요. 기록은 그대로 쌓이고, 나중에 한꺼번에 공개돼요.</span></p></section>` : ""}
        ${rankShow() ? `<section class="d-sec" aria-labelledby="rk-h" id="ranking"><h2 id="rk-h">${icon("podium")}랭킹 <small>${S.feat.rankHide ? "숨김 중 · 관리자에게만 보여요 · " : ""}${esc(ruleShort(rule))}${S.feat.rankDup ? "" : " · 한 사람당 최고 기록 하나"}</small></h2>
          ${rOff ? `<p class="note warn">${icon("info")}<span>${RANK_OFF_MSG}</span></p>` : `<ol class="rk-list" data-rank><li class="rk-row skel"></li><li class="rk-row skel"></li><li class="rk-row skel"></li></ol>`}
          <a class="rk-all" href="#/rank">${icon("podium")}모든 게임 랭킹 보기${icon("right")}</a></section>` : ""}
        <section class="d-sec" aria-labelledby="rv-h" id="reviews"><h2 id="rv-h">${icon("message")}별점과 한줄평</h2>
          ${rvX ? `<p class="note">${icon("eyeoff")}<span>지금은 별점과 한줄평을 숨겨 두었어요. 남긴 평가는 그대로 저장되고, 나중에 한꺼번에 공개돼요.</span></p>` : `<div class="rating-sum">${ratingSummary(st)}</div>
          <div class="rv-tools" data-rvtools hidden><div class="seg" role="group" aria-label="정렬">${[["new", "최신순"], ["high", "별점 높은 순"], ["low", "별점 낮은 순"]].map(([k, l], i) => `<button type="button" data-sort="${k}" aria-pressed="${i === 0}">${l}</button>`).join("")}</div></div>
          <ul class="reviews" data-reviews><li class="review skel" style="height:72px"></li><li class="review skel" style="height:72px"></li></ul>
          <div class="rv-more" data-rvmore hidden><button class="btn sm" data-more>${icon("plus")}한줄평 더 보기</button></div>`}
        </section>
      </div>
      <aside class="d-side">
        <div class="card side-card"><h2>만든 사람</h2>
          <div class="maker-card">${avatarHtml(devAvatar(g.devUid, g.devName), { size: 56 })}<div><b data-devnick class="dev-name">${esc(devName)}</b>${devBadge(true)}<p data-devbio>${esc((g.devUid && S.profiles[g.devUid] && S.profiles[g.devUid].bio) || "")}</p></div></div>
          ${more.length ? `<p class="side-k">이 개발자의 다른 게임${more.length > 3 ? ` <small class="num">${more.length}개</small>` : ""}</p><ul class="mini">${more.slice(0, 3).map((x) => `<li><a href="#/g/${encodeURIComponent(x.id)}"><img src="${safeImg(x.icon)}" alt="" width="40" height="40"><span>${esc(x.title)}</span></a></li>`).join("")}</ul>` : ""}
          ${g.devUid ? `<a class="btn sm soft" href="#/dev/${encodeURIComponent(g.devUid)}">${icon("user")}프로필 보기</a>` : ""}
        </div>
        <div class="card side-card"><h2>게임 정보</h2>
          <dl class="kv"><dt>버전</dt><dd><span class="vchip">v${verOf(g)}</span>${g.verAt ? ` <small>${esc(kDate(g.verAt))}</small>` : ""}</dd><dt>한 판 시간</dt><dd>${t ? `<b class="t-chip">${icon("clock")}${esc(t)}</b>` : "정보 없음"}</dd><dt>1등 기준</dt><dd>${esc(ruleShort(rule))} <button type="button" class="linkbtn" data-rule>자세히</button></dd><dt>조작</dt><dd>${controlsHtml(g)}</dd></dl>
        </div>
      </aside>
    </div>
    ${recs.length ? `<section class="recs" aria-labelledby="rc-h"><div class="wrap"><div class="sec-head"><h2 id="rc-h">${icon("sparkle")}이런 게임은 어때요?</h2></div><div class="grid">${recs.map((x, i) => cardHtml(x, i)).join("")}</div></div></section>` : ""}
  </main>` + footer();
  const main = $("#main");
  wireCards(main);
  // 뒤로 가기: 홈에서 왔으면 브라우저 뒤로(스크롤 자리 유지)
  $("[data-back]", main).addEventListener("click", (e) => { if (history.length > 1 && S.cameFromHome) { e.preventDefault(); history.back(); } });
  main.addEventListener("click", (e) => {
    const b = e.target.closest("[data-play]"); if (b) return tryPlay(g, gid, b);
    if (e.target.closest("[data-rule]")) return ruleDialog(g);
    if (e.target.closest("[data-share]")) {
      const url = location.href.split("#")[0] + "#/g/" + encodeURIComponent(gid);
      if (navigator.share && coarse()) navigator.share({ title: g.title + " · 하이브리드 게임 포털", text: g.tagline || "", url }).catch(() => {});
      else copyText(url).then((ok) => toast(ok ? "게임 주소를 복사했어요" : "복사하지 못했어요", !ok));
    }
  });
  wireClamp(main);
  stickySide($(".d-side", main));
  if (g.devUid) loadProfiles([g.devUid]).then(() => {
    const p = S.profiles[g.devUid]; if (!p || !document.contains(main)) return;
    $$(".dev-link", main).forEach((el) => { el.outerHTML = devLink(g, devLabel({ uid: g.devUid, name: g.devName }), 28); });
    const mc = $(".maker-card", main); if (mc) mc.innerHTML = `${avatarHtml(p.avatar, { size: 56 })}<div><b class="dev-name">${esc(devLabel({ uid: g.devUid, name: g.devName }))}</b>${devBadge(true)}<p>${esc(p.bio || "")}</p></div>`;
  });
  // 그림: 대표 화면 + 플레이 화면
  api.media(gid).then((m) => {
    if (!document.contains(main)) return;
    const cover = coverOff(gid) ? "" : safeImg(m.cover), shots = (m.howto || []).map(safeImg).filter(Boolean);
    if (cover) { const box = $(".d-cover", main); const img = new Image(); img.src = cover; img.alt = g.title + " 대표 화면"; img.width = 1600; img.height = 900; img.className = "fade"; img.decode().catch(() => {}).then(() => { box.innerHTML = ""; box.appendChild(img); requestAnimationFrame(() => img.classList.add("in")); const bg = $(".d-bg", main); if (bg && !th) bg.innerHTML = `<img src="${cover}" alt="">`; }); }
    const items = (cover ? [{ src: cover, cap: "대표 화면" }] : []).concat(shots.map((s, k) => ({ src: s, cap: (g.captions || [])[k] || "" })));
    const gal = $("[data-gallery]", main);
    gal.innerHTML = items.length ? items.map((it, k) => `<figure class="g-item"><button class="g-open" data-lb="${k}" aria-label="${k + 1}번째 화면 크게 보기"><img src="${it.src}" alt="${esc(it.cap || g.title + " 화면 " + (k + 1))}" width="640" height="400" loading="lazy"><span class="g-zoom">${icon("expand")}</span></button>${it.cap ? `<figcaption>${esc(it.cap)}</figcaption>` : ""}</figure>`).join("") : `<p class="note">${icon("image")}<span>플레이 화면이 아직 없어요.</span></p>`;
    gal.addEventListener("click", (e) => { const b = e.target.closest("[data-lb]"); if (b) lightbox(items, Number(b.dataset.lb), b); });
  }).catch(() => { const gal = $("[data-gallery]", main); if (gal) gal.innerHTML = ""; });
  if (!rvX) loadReviews(g, main, rid);
  if (rankShow() && !rOff) loadRanking(g, main);
}
/* 점수 산정 방식: 플레이 버튼 바로 아래(플레이 전에 보는 곳)와 '자세히 보기' 창 */
function rankIsOff(gid) { return rankOffFor(S.feat, gid) || !!S.autoOff[gid]; }
async function checkAutoOff(gid) {
  const g = S.catalog[gid] || {}, rule = g.scoreRule || { better: "high" };
  const top = rankList(await ops.runs(gid, rule, 60), rule, 3, !!S.feat.rankDup);
  S.autoOff[gid] = tiedTop(top, rule);
  return S.autoOff[gid];
}
const RANK_OFF_MSG = "이 게임은 도장은 받을 수 있지만, 지금은 랭킹에 오를 수 없어요. 같은 최고 점수가 너무 많이 나와서 순위를 가릴 수 없기 때문이에요. 불편을 드려 죄송해요.";
function ruleBox(rule, off) {
  const st = ruleSteps(rule);
  return `<div class="rule-box"><span class="rb-ic" aria-hidden="true">${icon("trophy")}</span><div><b>${S.feat.rankOn && !off ? "랭킹 순서" : "점수 기준"}</b>
    <ol class="rb-steps">${st.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
    <button type="button" class="linkbtn" data-rule>${icon("info")}점수 산정 방식 자세히 보기</button></div></div>
    ${off && S.feat.rankOn ? `<p class="note warn rank-off">${icon("info")}<span>${RANK_OFF_MSG}</span></p>` : ""}`;
}
function ruleDialog(g) {
  const rule = g.scoreRule || { better: "high" }, st = ruleSteps(rule), it = scoreItem(rule);
  const items = [rule].concat(rule.two ? [rule.two] : []);
  const ex = rule.two ? "예: “클리어 · 3:12.4”, “7/10단계 · 1,240점”" : it.kind === "time" ? "예: “1:05.3”, “48.2초”" : "";
  const what = (x) => { const k = scoreItem(x); return k.kind === "clear" ? "끝까지 깼는지 (깼으면 클리어)" : k.kind === "time" ? "걸린 시간 (0.1초까지)" : (x.label || "점수") + (k.unit ? ` (${k.unit})` : "") + (k.max ? ` · 최고 ${nf.format(k.max)}` : ""); };
  openDialog(`<div class="confirm rule-dlg"><h3>${icon("trophy")}점수 산정 방식</h3>
    <p class="rd-g"><img src="${safeImg(g.icon)}" alt="" width="32" height="32"><b>${esc(g.title)}</b></p>
    <h4>순위를 정하는 순서</h4><ol class="rb-steps big">${st.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
    <h4>기록하는 값</h4><ul class="rd-list">${items.map((x, i) => `<li><span class="num">${["①", "②"][i]}</span>${esc(what(x))}</li>`).join("")}</ul>
    ${ex ? `<p class="note">${icon("info")}<span>랭킹에는 ${rule.two ? "두 값이 함께" : "이렇게"} 보여요. ${esc(ex)}</span></p>` : ""}
    <ul class="rd-list sm"><li>점수는 게임이 끝날 때 <b>한 번만</b> 기록돼요. 게임 안에서 다시 시작해도 처음 기록이 남아요.</li>${S.feat.rankDup ? "" : "<li>한 사람의 기록은 가장 좋은 것 하나만 랭킹에 올라가요.</li>"}<li>점수를 반올림하지 않아요. 그래서 같은 등수가 거의 생기지 않아요.</li></ul>
    <div class="acts"><button class="btn primary" data-close autofocus>확인</button></div></div>`, { label: "점수 산정 방식" });
}
/* 게임 상세의 랭킹 TOP 10 */
async function loadRanking(g, main) {
  const box = $("[data-rank]", main); if (!box) return;
  const rule = g.scoreRule || { better: "high" };
  try {
    const top = rankList(await ops.runs(g.id, rule, 60), rule, 10, S.feat.rankDup);
    if (!document.contains(box)) return;
    box.innerHTML = top.length ? rankRows(top, rule, { verChip: hasUpdates(g) }) : `<li class="rk-empty">${icon("trophy")}<span>아직 기록이 없어요. 플레이하고 첫 1등이 되어 보세요!</span></li>`;
    if (top.length) { const t = $(".d-meta li:last-child span", main); if (t) t.innerHTML = `<span class="num">${esc(runText(top[0], rule))}</span> · ${esc(top[0].nick || "익명")}`; }
  } catch (e) { const sec = $("#ranking", main); if (sec) sec.remove(); }
}
/* 조작: 개발자가 쓴 글(짧게 줄여서). 예전 형식(키 고르기)으로 저장된 게임은 키 이름만 글로 */
function controlsHtml(g) {
  if (g.keys) { const s = String(g.keys).replace(/\s+/g, " "); return esc(s.length > 46 ? s.slice(0, 45) + "…" : s); }
  const ks = (g.controls || []).filter((k) => CONTROL[k]);
  if (!ks.length) return "키보드·마우스 <small class=\"muted\">(플레이 방법을 확인해 주세요)</small>";
  return esc(ks.map((k) => CONTROL[k].l).join(", "));
}
function devLink(g, name, size) {
  const inner = `${avatarHtml(devAvatar(g.devUid, g.devName), { size })}<span class="dev-name">${esc(name)}</span>${devBadge(true)}`;
  return g.devUid ? `<a class="dev-link" href="#/dev/${encodeURIComponent(g.devUid)}">${inner}${icon("right")}</a>` : `<span class="dev-link">${inner}</span>`;
}
function ratingSummary(st) {
  const c = st.count || 0;
  if (!c) return `<div class="rs-empty">${icon("star")}<span>아직 별점이 없어요. 플레이하고 첫 별점을 남겨 주세요!</span></div>`;
  const rows = [5, 4, 3, 2, 1].map((k) => { const v = st["s" + k] || 0, pct = c ? Math.round((v / c) * 100) : 0; return `<li><span class="num">${k}</span><span class="bar"><i style="--w:${pct}%"></i></span><span class="num rs-n">${nf.format(v)}</span></li>`; });
  const hasDist = [1, 2, 3, 4, 5].some((k) => st["s" + k]);
  return `<div class="rs-big"><b class="num" data-avg="${(st.sum / c).toFixed(2)}">${avg(st)}</b>${starRow(st.sum / c)}<span class="num">${nf.format(c)}명 참여</span></div>
    ${hasDist ? `<ol class="rs-bars" aria-label="별점 분포">${rows.join("")}</ol>` : ""}`;
}
function wireClamp(root) {
  $$("[data-clamp]", root).forEach((c) => {
    requestAnimationFrame(() => {
      if (c.scrollHeight <= c.clientHeight + 4) { c.classList.add("open"); return; }
      const b = document.createElement("button"); b.className = "linkbtn clamp-btn"; b.textContent = "더 보기"; b.setAttribute("aria-expanded", "false");
      b.addEventListener("click", () => { const o = c.classList.toggle("open"); b.textContent = o ? "접기" : "더 보기"; b.setAttribute("aria-expanded", o); });
      c.after(b);
    });
  });
}
/* 한줄평: 정렬, 더 보기, 개발자 답글(만든 사람만 쓸 수 있음) */
async function loadReviews(g, main, rid) {
  const ul = $("[data-reviews]", main);
  let list = [], sort = "new", shown = 6;
  const mine = signedDev() && g.devUid && S.user && g.devUid === S.user.uid;
  const draw = () => {
    const arr = list.slice().sort((a, b) => sort === "high" ? b.stars - a.stars || ms(b.at) - ms(a.at) : sort === "low" ? a.stars - b.stars || ms(b.at) - ms(a.at) : ms(b.at) - ms(a.at));
    const vis = arr.slice(0, Math.max(shown, rid ? arr.findIndex((r) => r.id === rid) + 1 : 0));
    ul.innerHTML = arr.length ? vis.map((r) => reviewHtml(r, g, mine)).join("") : `<li class="note">${icon("message")}<span>아직 한줄평이 없어요. 플레이하고 첫 한줄평을 남겨 주세요!</span></li>`;
    $("[data-rvmore]", main).hidden = arr.length <= vis.length;
    $("[data-rvtools]", main).hidden = arr.length < 2;
  };
  try { list = await api.reviews(g.id); } catch (e) { ul.innerHTML = `<li class="note">${icon("alert")}<span>한줄평을 불러오지 못했어요.</span></li>`; return; }
  if (!document.contains(main)) return;
  draw();
  tagSummary(list, main);
  if (rid) focusReview(rid);
  $("[data-rvtools]", main).addEventListener("click", (e) => { const b = e.target.closest("[data-sort]"); if (!b) return; sort = b.dataset.sort; $$("[data-sort]", main).forEach((x) => x.setAttribute("aria-pressed", x === b)); draw(); });
  $("[data-more]", main).addEventListener("click", () => { shown += 10; draw(); });
  ul.addEventListener("click", async (e) => {
    const open = e.target.closest("[data-reply]");
    if (open) { const li = open.closest(".review"); const r = list.find((x) => x.id === li.dataset.rid); replyForm(li, r, async (text) => { await api.reply(r.id, text); r.reply = text ? { text, at: { toMillis: () => Date.now(), toDate: () => new Date() } } : null; markRead([r.id]); draw(); toast(text ? "답글을 달았어요" : "답글을 지웠어요"); }); return; }
  });
}
function tagsHtml(tags) {
  const t = (tags || []).filter((k) => TAG[k]);
  return t.length ? `<ul class="rv-tags">${t.map((k) => `<li class="${REVIEW_TAGS.bad.some(([b]) => b === k) ? "bad" : ""}">${esc(TAG[k])}</li>`).join("")}</ul>` : "";
}
function tagSummary(list, main) {
  const cnt = {}; list.forEach((r) => (r.tags || []).forEach((k) => { if (TAG[k]) cnt[k] = (cnt[k] || 0) + 1; }));
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const box = $(".rating-sum", main); if (!box || !top.length) return;
  box.insertAdjacentHTML("beforeend", `<div class="tag-sum"><span class="side-k">많이 고른 평가</span><ul class="rv-tags big">${top.map(([k, n]) => `<li class="${REVIEW_TAGS.bad.some(([b]) => b === k) ? "bad" : ""}">${esc(TAG[k])}<b class="num">${n}</b></li>`).join("")}</ul></div>`);
}
function reviewHtml(r, g, mine) {
  const rp = r.reply && r.reply.text, seeTime = mine || isAdmin();
  return `<li class="review" data-rid="${esc(r.id)}" id="rv-${esc(r.id)}">
    <div class="rv-top"><span class="rv-nick${r.dev ? " is-dev" : ""}">${esc(r.nick || "익명")}${r.dev ? devBadge(true) : ""}</span>${starRow(r.stars)}${hasUpdates(g) ? `<span class="vchip" title="v${r.ver || 1}에서 플레이">v${r.ver || 1}</span>` : ""}${seeTime ? `<span class="rv-time">${esc(relTime(r.at))}</span>` : ""}</div>
    ${tagsHtml(r.tags)}
    ${r.text ? `<p class="rv-text">${esc(r.text)}</p>` : (r.tags || []).length ? "" : `<p class="rv-text muted">별점만 남겼어요</p>`}
    ${rp ? `<div class="rv-reply">${avatarHtml(devAvatar(g.devUid, g.devName), { size: 26 })}<div><span class="rv-dev"><span class="dev-name">${esc(devLabel({ uid: g.devUid, name: g.devName }))}</span>${devBadge(true)}${seeTime ? `<span class="rv-time">${esc(relTime(r.reply.at))}</span>` : ""}</span><p>${esc(r.reply.text)}</p></div></div>` : ""}
    ${mine ? `<div class="rv-acts"><button class="linkbtn" data-reply>${icon("reply")}${rp ? "답글 고치기" : "답글 달기"}</button></div>` : ""}
  </li>`;
}
function replyForm(li, r, onSave) {
  if ($(".reply-form", li)) { $(".reply-form textarea", li).focus(); return; }
  const f = document.createElement("form"); f.className = "reply-form"; f.noValidate = true;
  f.innerHTML = `<label class="field"><span>개발자 답글 <small>정중하게, 짧게. 개인정보는 쓰지 않아요</small></span><textarea class="textarea" maxlength="${LIMITS.reply}" rows="2" placeholder="예: 플레이해 줘서 고마워요! 말한 부분 고쳐 볼게요">${esc((r.reply && r.reply.text) || "")}</textarea></label>
    <div class="row-acts">${r.reply ? `<button type="button" class="btn sm danger" data-rm>${icon("trash")}지우기</button>` : ""}<span class="grow"></span><button type="button" class="btn sm ghost" data-cancel>취소</button><button class="btn sm primary">${icon("reply")}올리기</button></div>`;
  li.appendChild(f); const ta = $("textarea", f); ta.focus();
  f.addEventListener("click", async (e) => {
    if (e.target.closest("[data-cancel]")) f.remove();
    if (e.target.closest("[data-rm]")) { try { await onSave(""); } catch (err) { toast("지우지 못했어요", true); } }
  });
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); const text = ta.value.trim().slice(0, LIMITS.reply); if (!text) { ta.focus(); return; }
    const btn = $("button.primary", f); busy(btn, true, "올리는 중…");
    try { await onSave(text); } catch (err) { busy(btn, false); toast(err && err.code === "permission-denied" ? "답글을 쓸 수 없어요 (내 게임이 아니거나 점검 중)" : "올리지 못했어요", true); }
  });
}
function focusReview(rid) {
  const el = document.getElementById("rv-" + rid); if (!el) return;
  el.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" });
  el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
}
/* 크게 보기: 화살표·키보드로 넘기기 */
function lightbox(items, start, from) {
  let i = start;
  const d = openDialog(`<div class="lb"><button class="btn icon lb-x" data-close aria-label="닫기">${icon("close")}</button>
    <figure class="lb-fig"><img data-img alt="" width="1600" height="900"><figcaption data-cap></figcaption></figure>
    ${items.length > 1 ? `<button class="btn icon lb-nav l" data-nav="-1" aria-label="이전 화면">${icon("left")}</button><button class="btn icon lb-nav r" data-nav="1" aria-label="다음 화면">${icon("right")}</button><span class="lb-n num" data-n></span>` : ""}</div>`, { cls: "lb-dlg", label: "화면 크게 보기" });
  const img = $("[data-img]", d.el), cap = $("[data-cap]", d.el), n = $("[data-n]", d.el);
  const show = (k, dir = 0) => {
    i = (k + items.length) % items.length; img.src = items[i].src; img.alt = items[i].cap || "게임 화면 " + (i + 1); cap.textContent = items[i].cap || ""; if (n) n.textContent = `${i + 1} / ${items.length}`;
    if (dir && !reduced()) img.animate([{ opacity: 0, transform: `translateX(${dir * 24}px)` }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(.22,1,.36,1)" });
  };
  show(i);
  d.el.addEventListener("click", (e) => { const b = e.target.closest("[data-nav]"); if (b) show(i + Number(b.dataset.nav), Number(b.dataset.nav)); });
  d.el.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") show(i + 1, 1); if (e.key === "ArrowLeft") show(i - 1, -1); });
}
const labOk = () => entered() || isAdmin() || (isDev() && S.feat.devPlay);
function playButton() {
  const m = mode();
  let why = "";
  if (m === "dev" && !isDev() && !isAdmin()) why = (S.cfg && S.cfg.lockMessage) || "발표회 날 컴퓨터실에 와서 플레이해 주세요!";
  else if (m === "lab" && !labOk()) why = isDev() ? "발표회 날에는 개발자도 입장 화면에서 입장해요." : "입장은 컴퓨터실에서만 가능해요.";
  return `<button class="btn primary big play-btn" data-play ${why ? 'aria-describedby="play-why"' : ""}>${icon("play")}<span>플레이</span></button>${why ? `<span class="why" id="play-why">${esc(why)}</span>` : ""}`;
}
async function tryPlay(g, gid, btn) {
  const m = mode();
  if (m === "dev" && !isDev() && !isAdmin()) { await confirmBox("지금은 플레이할 수 없어요", esc((S.cfg && S.cfg.lockMessage) || "발표회 날 컴퓨터실에 와서 플레이해 주세요!"), { ok: "알겠어요", cancel: "" }); return; }
  if (m === "lab" && !labOk()) {
    if (isDev()) {
      if (await confirmBox("발표회 날에는 입장해서 플레이해요", "개발자도 다른 학생처럼 컴퓨터실 입장 화면에서 학번·이름을 넣으면 플레이할 수 있어요.", { ok: "로그아웃하고 입장하기", cancel: "닫기" })) { await api.signOut(); sessionStorage.removeItem("ks-browse"); lastRoute = ""; history.replaceState(null, "", "#/"); }
      return;
    }
    await confirmBox("발표회 당일 입장은 컴퓨터실에서만 가능해요", "컴퓨터실에서 입장해 주세요. 지금은 게임 소개와 별점, 한줄평을 구경할 수 있어요.", { ok: "구경 계속하기", cancel: "" });
    return;
  }
  // 15차: 시작 전에 꼭 한 번 묻는다 (시작하면 나가기가 없다). 랭킹이 꺼진 게임·휴대폰 안내도 이 창 하나에
  const notes = [];
  if (S.feat.rankOn && m !== "dev") {
    if (!rankIsOff(gid)) { busy(btn, true); try { await Promise.race([checkAutoOff(gid), new Promise((r) => setTimeout(r, 1500))]); } catch (e) {} busy(btn, false); }
    if (rankIsOff(gid)) notes.push("이 게임은 랭킹이 꺼져 있어서 1등을 해도 랭킹에 올라가지 않아요.");
  }
  if (coarse()) notes.push("컴퓨터(키보드·마우스)로 하는 게 좋아요.");
  if (!(await confirmBox("이 게임을 플레이할까요?", `<p><b>${esc(g.title)}</b></p><ul class="play-ask"><li><b>시작하면 게임이 끝날 때까지 나갈 수 없어요.</b></li><li>끝나면 <b>별점</b>을 꼭 남겨 주세요.</li>${m === "lab" && entered() ? "<li>한 번 입장하면 <b>게임 하나</b>만 할 수 있어요.</li>" : ""}${notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`, { ok: "게임 입장하기", cancel: "다른 게임 볼래요" }))) return;
  const r = btn.getBoundingClientRect();
  await revealFrom(r.left + r.width / 2, r.top + r.height / 2);
  location.hash = "#/play/" + encodeURIComponent(gid);
}
function revealFrom(x, y) {
  return new Promise((resolve) => {
    if (reduced()) return resolve();
    const v = document.createElement("div"); v.className = "reveal"; v.style.setProperty("--x", x + "px"); v.style.setProperty("--y", y + "px");
    document.body.appendChild(v); requestAnimationFrame(() => v.classList.add("go"));
    setTimeout(() => { resolve(); setTimeout(() => { v.classList.add("leave"); setTimeout(() => v.remove(), 300); }, 120); }, 500);
  });
}

/* ---------- 개발자 프로필: 그동안 만든 게임 모아 보기 ---------- */
function profileView(uid) {
  dropNotice();
  const mine = games().filter((g) => g.devUid === uid);
  const p = S.profiles[uid];
  const name = devLabel({ uid, name: mine[0] && mine[0].devName });
  if (!p && !mine.length) { app.innerHTML = header() + `<main id="main" class="wrap">${emptyBox("user", "찾는 개발자가 없어요", "주소를 다시 확인해 주세요.")}<p style="text-align:center"><a class="btn" href="#/">${icon("back")}홈으로</a></p></main>` + footer(); return; }
  const rated = mine.map((g) => rstat(g.id)).filter((s) => s && s.count);
  const cnt = rated.reduce((n, s) => n + s.count, 0), sum = rated.reduce((n, s) => n + s.sum, 0);
  app.innerHTML = header() + `<main id="main" class="profile">
    <section class="p-hero"><div class="p-band" aria-hidden="true"></div><div class="wrap">
      <a class="d-back" href="#/">${icon("back")}<span>홈</span></a>
      <div class="p-card card">
        <div class="p-av tier${Math.min(4, Math.max(1, mine.length))}">${avatarHtml(devAvatar(uid, name), { size: 112, label: name + " 프로필 그림" })}</div>
        <div class="p-who"><span class="p-k">${icon("code")}하이브리드 동아리 개발자</span><h1>${esc(name)}</h1>${p && p.bio ? `<p>${esc(p.bio)}</p>` : ""}</div>
        <dl class="p-stats"><div><dt>만든 게임</dt><dd class="num" data-count-to="${mine.length}">0</dd></div>${rvOff() ? "" : `<div><dt>받은 별점</dt><dd class="num" data-count-to="${cnt}">0</dd></div><div><dt>평균 별점</dt><dd class="num">${cnt ? nf1x.format(Math.round((sum / cnt) * 10) / 10) : "–"}</dd></div>`}</dl>
      </div>
    </div></section>
    <section class="games"><div class="wrap"><div class="sec-head"><h2>${icon("pad")}${esc(name)}의 게임 <small class="num">${mine.length}개</small></h2></div>
      <div class="grid">${mine.length ? mine.map((g, i) => cardHtml(g, i)).join("") : emptyBox("pad", "아직 공개된 게임이 없어요", "곧 멋진 게임이 올라올 거예요.")}</div></div></section>
  </main>` + footer();
  const main = $("#main");
  const band = $(".p-band", main), av = $(".av", main);
  if (band && av) { band.style.setProperty("--a", getComputedStyle(av).getPropertyValue("--av-a") || "#ebe4ff"); band.style.setProperty("--b", getComputedStyle(av).getPropertyValue("--av-b") || "#6a4cf0"); }
  $$("[data-count-to]", main).forEach((el) => countUp(el, Number(el.dataset.countTo)));
  wireCards(main);
}

/* ---------- 개발자 알림: 내 게임에 새 한줄평이 달리면 ---------- */
function syncInbox() {
  const uid = signedDev() ? S.user.uid : "";
  // 내 공개 게임 목록이 바뀌면(새로 공개됨 등) 다시 구독
  const gids = uid && S.loaded ? Object.keys(S.catalog).filter((id) => S.catalog[id] && S.catalog[id].devUid === uid).sort() : [];
  if (S.my.uid === uid && S.my.unsub && S.my.gids.join() === gids.join()) return;
  if (S.my.unsub) { S.my.unsub(); S.my.unsub = null; }
  const keepRead = S.my.uid === uid ? S.my.read : {};
  S.my = { gids, reviews: [], read: keepRead, unsub: null, uid, first: true };
  if (!uid || !S.loaded) return;
  api.inbox(uid).then((r) => { S.my.read = r || {}; paintBell(); }).catch(() => {});
  loadProfiles([uid]);
  S.my.unsub = api.watchMyReviews(S.my.gids, (list) => {
    const before = new Set(S.my.reviews.map((r) => r.id));
    S.my.reviews = list;
    if (!S.my.first) { const fresh = list.filter((r) => !before.has(r.id)); if (fresh.length) { toast(`내 게임에 새 한줄평이 ${fresh.length}개 왔어요`); const b = $(".bell"); if (b) { b.classList.remove("ring"); void b.offsetWidth; b.classList.add("ring"); } } }
    S.my.first = false;
    paintBell();
    if (S.onMyReviews) S.onMyReviews();
  }, () => {});
}
export function unreadCount() { return S.my.reviews.filter((r) => !S.my.read[r.id]).length + (newsUnread() ? 1 : 0); }
/* 포털 새 소식: 개발자에게만, 안 읽었을 때 알림 맨 위에 한 줄 */
let NEWS = [];
function newsUnread() { return signedDev() && NEWS[0] && newsSeen() !== NEWS[0].id; }
loadNews().then((l) => { NEWS = l; paintBell(); });
addEventListener("hgp-news-seen", () => paintBell());
function paintBell() {
  const b = $(".bell"); if (!b) return;
  const n = unreadCount(), dot = $(".bell-dot", b);
  dot.hidden = !n; dot.textContent = n > 9 ? "9+" : n;
  b.setAttribute("aria-label", "알림" + (n ? ` (안 읽은 알림 ${n}개)` : ""));
  const panel = $(".np"); if (panel) drawPanel(panel);
}
async function markRead(ids) {
  if (!S.my.uid) return;
  let changed = false;
  ids.forEach((id) => { if (!S.my.read[id]) { S.my.read[id] = true; changed = true; } });
  if (!changed) return;
  // 지운 한줄평의 읽음 표시는 정리해서 문서가 커지지 않게
  const live = new Set(S.my.reviews.map((r) => r.id));
  Object.keys(S.my.read).forEach((k) => { if (!live.has(k)) delete S.my.read[k]; });
  paintBell();
  try { await api.saveInbox(S.my.uid, S.my.read); } catch (e) {}
}
S.markRead = markRead;
function togglePanel(btn) {
  if ($(".np")) { closePanel(); return; }
  const p = document.createElement("div");
  p.className = "np"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "알림");
  document.body.appendChild(p);
  const r = btn.getBoundingClientRect();
  p.style.top = r.bottom + 10 + "px";
  // 휴대폰에서 왼쪽으로 잘리지 않게: 창 너비(최대 400px)가 화면 안에 들어오도록 오른쪽 여백을 줄인다
  const right = Math.max(12, Math.min(innerWidth - r.right - 8, innerWidth - Math.min(400, innerWidth - 24) - 12));
  p.style.right = right + "px";
  p.style.transformOrigin = `${Math.round(Math.min(innerWidth - right - 12, r.left + r.width / 2) - (innerWidth - right - Math.min(400, innerWidth - 24)))}px 0`;
  drawPanel(p);
  btn.setAttribute("aria-expanded", "true");
  requestAnimationFrame(() => p.classList.add("in"));
  setTimeout(() => { const f = $("button,a", p); if (f) f.focus(); }, 30);
  const outside = (e) => { if (!p.contains(e.target) && !e.target.closest(".bell")) closePanel(); };
  const key = (e) => { if (e.key === "Escape") { closePanel(); btn.focus(); } };
  setTimeout(() => document.addEventListener("pointerdown", outside), 0);
  document.addEventListener("keydown", key);
  p._off = () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key); };
}
function closePanel() { const p = $(".np"); if (!p) return; p._off && p._off(); p.remove(); const b = $(".bell"); if (b) b.setAttribute("aria-expanded", "false"); }
function drawPanel(p) {
  const list = S.my.reviews.slice(0, 30), n = unreadCount(), nw = newsUnread() ? NEWS[0] : null;
  p.innerHTML = `<div class="np-head"><h2>알림</h2>${n ? `<span class="np-cnt num">${n}</span>` : ""}<span class="grow"></span>${n ? `<button class="linkbtn" data-allread>모두 읽음</button>` : ""}</div>
    <ul class="np-list">${nw ? `<li><a class="np-item np-news" href="#/studio" data-news-open><span class="np-ic" aria-hidden="true">📢</span><span class="np-txt"><span class="np-line"><b>포털 새 소식</b> · ${esc(nw.title)}</span><span class="np-quote">${esc(newsLines(nw)[0] ? newsLines(nw)[0].replace(/\*\*/g, "") : "")}</span><span class="np-time">${esc(nw.date)}</span></span><i class="np-dot" aria-label="안 읽음"></i></a></li>` : ""}${list.length ? list.map((r) => { const g = S.catalog[r.gid] || {}; const read = !!S.my.read[r.id];
      return `<li><a class="np-item${read ? " read" : ""}" href="#/g/${encodeURIComponent(r.gid)}/${encodeURIComponent(r.id)}" data-nid="${esc(r.id)}">
        <img src="${safeImg(g.icon)}" alt="" width="40" height="40"><span class="np-txt"><span class="np-line"><b>${esc(r.nick || "익명")}</b>님이 <b>${esc(g.title || "내 게임")}</b>에 ${starRow(r.stars, false)}<span class="sr">별 ${r.stars}개</span></span>
        ${r.text ? `<span class="np-quote">“${esc(r.text.length > 46 ? r.text.slice(0, 46) + "…" : r.text)}”</span>` : ""}<span class="np-time">${esc(relTime(r.at))}${r.reply ? " · 답글 달림" : ""}</span></span>${read ? "" : '<i class="np-dot" aria-label="안 읽음"></i>'}</a></li>`; }).join("")
      : `<li class="np-empty">${icon("bell")}<span>${S.my.gids.length ? "아직 알림이 없어요. 내 게임에 한줄평이 달리면 여기에 떠요." : "공개된 내 게임이 생기면, 한줄평 알림이 여기에 떠요."}</span></li>`}</ul>
    <a class="np-foot" href="#/studio/comments">${icon("message")}스튜디오에서 모든 한줄평 보기</a>`;
  p.onclick = (e) => {
    if (e.target.closest("[data-news-open]")) { e.preventDefault(); closePanel(); openNews(NEWS); return; }
    if (e.target.closest("[data-allread]")) { if (NEWS[0]) markNewsSeen(NEWS[0].id); markRead(S.my.reviews.map((r) => r.id)); paintBell(); return; }
    const it = e.target.closest("[data-nid]"); if (it) { markRead([it.dataset.nid]); closePanel(); }
    if (e.target.closest(".np-foot")) closePanel();
  };
}

/* ---------- 플레이 ---------- */
async function startPlayView(gid) {
  const g = gameById(gid);
  if (!g) { location.hash = "#/"; return; }
  if (S.play && S.play.gid === gid) return;
  stopBoard(); disarmIdle(); dropNotice(); closePanel();
  const stage = document.createElement("div");
  stage.className = "stage"; stage.setAttribute("role", "dialog"); stage.setAttribute("aria-label", g.title + " 플레이");
  // 15차: 플레이 중에는 위쪽 막대(나가기·제목)를 없애고 게임만 보인다
  stage.innerHTML = `<div style="position:relative"><div class="stage-load" data-load><span class="loader" aria-hidden="true"><i></i><i></i><i></i></span><span>게임을 불러오는 중…</span></div></div>`;
  document.body.appendChild(stage); document.body.classList.add("no-scroll");
  SFX.play("open"); // 게임 속으로 들어가는 바람 소리 (포털 효과음이 꺼져 있으면 안 남)
  S.last = null;
  S.play = { gid, g, stage, pid: null, runner: null, ended: false, timers: [], ver: verOf(g) };
  try {
    const pid = await api.startPlay(gid, verOf(g)); // 익명 로그인이 먼저 끝나야 게임 파일을 받을 수 있다
    const html = await api.file(gid);
    if (!S.play || S.play.stage !== stage) return;
    S.play.pid = pid;
    const due = { uid: auth.currentUser && auth.currentUser.uid, pid, gid, ver: verOf(g), score: null, ended: false };
    if (!isAdmin()) setDue(due);
    const host = stage.lastElementChild; host.innerHTML = "";
    const P = S.play;
    P.runner = mountGame(host, html, {
      rule: g.scoreRule,
      onScore: (v, v2) => {
        if (!isAdmin()) setDue({ ...due, score: v, ...(g.scoreRule && g.scoreRule.two ? { score2: v2 } : {}) });
        // 점수가 오면 1.2초 뒤(게임의 끝 화면을 잠깐 본 뒤) 기록 완료 창을 덮는다
        P.timers.push(setTimeout(() => { if (S.play === P && !P.ended) playCover(P); }, 1200));
      }
    });
    // 점수 신호가 없는 게임: 5분이 지나면 나가는 방법을 알려 준다
    P.timers.push(setTimeout(() => { if (S.play === P && !P.ended && P.runner && P.runner.score == null) noSignalHint(P); }, 5 * 60e3));
  } catch (e) {
    const msg = e && e.code === "permission-denied" ? "지금은 이 게임을 플레이할 수 없어요." : "게임을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.";
    const host = stage.lastElementChild; host.innerHTML = `<div class="stage-load"><span>${esc(msg)}</span><button class="btn sm" data-exit2>돌아가기</button></div>`;
    $("[data-exit2]", stage).addEventListener("click", () => { teardownPlay(); location.hash = "#/g/" + encodeURIComponent(gid); });
    S.play.failed = true;
  }
}
async function finishPlay(fromNav) {
  const p = S.play; if (!p || p.ended) return;
  p.ended = true;
  const two = !!(p.g.scoreRule && p.g.scoreRule.two);
  const score = p.runner ? p.runner.score : null, score2 = two && score != null ? p.runner.score2 : undefined;
  teardownPlay();
  if (!p.pid) { location.hash = "#/"; return; }
  S.finishing = true;
  let kept = score;
  try { await api.endPlay(p.pid, score, score2); } catch (e) { /* 점수 범위 초과 등: 점수 없이 끝낸다 */ kept = null; try { await api.endPlay(p.pid, null); } catch (_) {} }
  const due = getDue(); if (due && due.pid === p.pid) setDue({ ...due, score: kept, score2: kept != null ? score2 : undefined, ended: true });
  S.finishing = false;
  S.lastDone = { gid: p.gid, rank: 0 };
  S.last = { pid: p.pid, gid: p.gid, ver: p.ver, score: kept, score2: kept != null ? score2 : undefined, rankP: kept != null ? recordRun(p.gid, p.pid, kept, score2, p.ver) : null };
  if (fromNav) history.replaceState(null, "", "#/after/" + p.pid); else location.replace("#/after/" + p.pid);
  route();
}
/* 랭킹 기록: 점수가 남은 판은 모두 기록하고, 지금 몇 등인지 확인한다. 추가 간식 대상이면 안내 부원 화면에 올린다 */
/* 12차 규칙을 게시하기 전에는 닉네임이 8자까지라서 학번_이름 대신 이름만 */
const oldNick = (tag) => cleanName(tag).slice(0, LIMITS.nick);
async function recordRun(gid, pid, score, score2, ver) {
  // 발표회 날(컴퓨터실 모드): 입장한 사람 + '개발자 계정으로 플레이 허용'일 때의 개발자 계정만 랭킹에 넣는다
  // 공개 베타·모두에게 공개: 누구나 (같은 브라우저는 한 사람으로 본다). 관리자 계정 기록은 넣지 않는다
  if (isAdmin()) return null;
  const lab = mode() === "lab";
  const devRun = lab && !entered() && isDev() && !!S.feat.devPlay && S.user && !S.user.isAnonymous;
  if (lab && !entered() && !devRun) return null;
  if (rankIsOff(gid)) return null; // 관리자가 껐거나 1·2·3등 동점으로 저절로 꺼졌다
  try {
    const g = S.catalog[gid] || {}, rule = g.scoreRule || { better: "high" };
    const signed = S.user && !S.user.isAnonymous && isDev();
    const who = signed ? await whoKey("dev" + (S.role.sn || S.user.uid), "") : entered() ? sessionStorage.getItem("ks-who") || "" : await whoKey("anon" + ((S.user && S.user.uid) || ""), "");
    const devNick = signed ? myTag() : entered() ? gateTag() : "";
    await ops.addRun(gid, pid, { score, score2, rule, who, seat: 0, nick: devNick, dev: !!devNick, ver }).catch((e) => {
      if (devNick && e && e.code === "permission-denied") return ops.addRun(gid, pid, { score, score2, rule, who, seat: 0, nick: oldNick(devNick), ver }); // 12차 규칙 게시 전: 이름만
      throw e;
    });
    const top = rankList(await ops.runs(gid, rule, 60), rule, 10, S.feat.rankDup), me = top.find((x) => x.id === pid);
    if (tiedTop(top.slice(0, 3), rule)) { S.autoOff[gid] = true; return null; } // 이번 기록으로 1·2·3등이 모두 같아졌다 → 랭킹 꺼짐
    const rank = me ? me.rank : 0;
    if (S.lastDone && S.lastDone.gid === gid) S.lastDone.rank = rank;
    return { rank, reward: false, seat: 0, nick: devNick, dev: !!devNick, score: runText({ score, score2 }, rule) };
  } catch (e) { return null; }
}
/* ---------- 기록 완료 창 (7차) ----------
   점수가 기록되면 게임 화면을 덮는다: 게임 안에서 다시 시작해도 점수는 처음 한 번만 기록되기 때문.
   '조금 더 보기'로 이스터에그·엔딩을 볼 수 있다. 컴퓨터실(발표회 당일)에서는 60초, 그 외에는 시간 제한 없음 */
const MORE_SEC = 60, MORE_WARN = 10;
function playCover(P) {
  const stage = P.stage; if (!stage.isConnected || $(".pcov", stage)) return;
  const lab = mode() === "lab", used = !!P.moreUsed;
  const band = $(".pcov-band", stage); if (band) band.remove();
  const el = document.createElement("div");
  el.className = "pcov"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "pcov-h"); el.tabIndex = -1;
  el.innerHTML = `<div class="pcov-card">
    <span class="pcov-ic" aria-hidden="true">${icon("check")}</span>
    <h2 id="pcov-h">점수 기록 완료!</h2>
    <p class="pcov-score"><span>이번 기록</span><b class="num">${esc(scoreText(P.runner.score, P.g.scoreRule, P.runner.score2))}</b></p>
    <p class="pcov-sub">점수는 게임이 끝날 때 <b>한 번만</b> 기록돼요. 게임 안에서 다시 해도 이 기록이 남아요.</p>
    <button class="btn primary big" data-pc-exit>${icon("star")}<span>별점 남기고 나가기</span></button>
    ${used ? `<p class="pcov-note">${icon("clock")}<span>더 보기 시간이 끝났어요. 별점을 남겨 주세요.</span></p>` : `<button class="btn ghost pcov-more" data-pc-more>${icon("eye")}<span>게임 화면 조금 더 보기<small>점수는 더 기록되지 않아요${lab ? " · 60초만 돼요" : ""}</small></span></button>`}
  </div>`;
  stage.appendChild(el);
  requestAnimationFrame(() => el.classList.add("in"));
  // 게임 안에서 누르던 키(스페이스 등)로 버튼이 눌리지 않게, 버튼이 아니라 창에 초점을 둔다
  try { el.focus({ preventScroll: true }); } catch (e) {}
  SFX.play("submit");
  el.addEventListener("click", (e) => {
    if (e.target.closest("[data-pc-exit]")) finishPlay(false);
    else if (e.target.closest("[data-pc-more]")) { P.moreUsed = true; el.remove(); moreBand(P, lab); }
  });
  el.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); } });
}
function moreBand(P, lab) {
  const stage = P.stage;
  const b = document.createElement("div");
  b.className = "pcov-band" + (lab ? " timed" : ""); b.setAttribute("role", "status");
  const R = 22, C = +(2 * Math.PI * R).toFixed(1);
  b.innerHTML = lab
    ? `<span class="pcov-clock" aria-hidden="true"><svg viewBox="0 0 52 52"><circle class="pcov-track" cx="26" cy="26" r="${R}"/><circle class="pcov-ring" cx="26" cy="26" r="${R}" style="stroke-dasharray:${C};stroke-dashoffset:0"/></svg></span>
       <span class="pcov-t"><b class="num" data-left>1:00</b><small data-msg>더 보는 중 · 점수는 기록되지 않아요</small></span>
       <button class="btn sm primary" data-pc-exit>${icon("star")}<span>별점 남기고 나가기</span></button>`
    : `<span class="pcov-t"><b>${icon("check")}점수는 이미 기록됐어요</b><small>게임 화면을 더 볼 수 있어요</small></span><button class="btn sm primary" data-pc-exit>${icon("star")}<span>별점 남기고 나가기</span></button>`;
  stage.appendChild(b);
  requestAnimationFrame(() => b.classList.add("in"));
  try { P.runner.frame.focus(); } catch (e) {}
  b.addEventListener("click", (e) => { if (e.target.closest("[data-pc-exit]")) finishPlay(false); });
  if (!lab) return;
  const end = Date.now() + MORE_SEC * 1000, ring = $(".pcov-ring", b), left = $("[data-left]", b), msg = $("[data-msg]", b);
  let last = -1;
  const tick = () => {
    if (S.play !== P || P.ended) return;
    const n = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    if (n === last) return; last = n;
    left.textContent = Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
    ring.style.strokeDashoffset = (C * (1 - n / MORE_SEC)).toFixed(1);
    if (n <= MORE_WARN) {
      b.classList.add("warn"); msg.textContent = "곧 기록 화면으로 돌아가요";
      if (!reduced()) { left.classList.remove("beat"); void left.offsetWidth; left.classList.add("beat"); }
    }
    if (n === 0) {
      clearInterval(iv);
      b.classList.add("out");
      P.timers.push(setTimeout(() => { b.remove(); if (S.play === P && !P.ended) playCover(P); }, 1000));
    }
  };
  const iv = setInterval(tick, 200); P.timers.push(iv); tick();
}
function noSignalHint(P) {
  if ($(".pcov", P.stage) || $(".pcov-band", P.stage)) return;
  const b = document.createElement("div");
  b.className = "pcov-band hint"; b.setAttribute("role", "status");
  b.innerHTML = `<span class="pcov-t"><b>${icon("clock")}아직 점수가 오지 않았어요</b><small>게임이 멈췄다면 별점을 남기고 끝내도 돼요</small></span><button class="btn sm" data-pc-exit>${icon("star")}<span>별점 남기고 끝내기</span></button><button class="btn sm ghost icon" data-pc-x aria-label="이 알림 닫기">${icon("close")}</button>`;
  P.stage.appendChild(b);
  requestAnimationFrame(() => b.classList.add("in"));
  b.addEventListener("click", (e) => { if (e.target.closest("[data-pc-exit]")) finishPlay(false); if (e.target.closest("[data-pc-x]")) { b.remove(); P.timers.push(setTimeout(() => { if (S.play === P && !P.ended && P.runner && P.runner.score == null) noSignalHint(P); }, 2 * 60e3)); } });
}
function teardownPlay() {
  const p = S.play; if (!p) return;
  (p.timers || []).forEach((t) => { clearTimeout(t); clearInterval(t); });
  if (p.runner) p.runner.destroy();
  p.stage.remove(); document.body.classList.remove("no-scroll");
  S.play = null;
}

/* ---------- 별점·한줄평 ---------- */
async function afterView(pid) {
  const L = S.last;
  if (!L || L.pid !== pid) { location.replace("#/"); return; }
  stopBoard(); disarmIdle(); dropNotice(); lastRoute = "after";
  const g = S.catalog[L.gid] || {};
  let st = {};
  try { st = (await api.stats())[L.gid] || {}; } catch (e) {}
  // 기다리는 사이 다른 화면으로 갔거나 입장이 끝났으면 그리지 않는다
  if (S.last !== L || parse().a !== "after") return;
  const rule = g.scoreRule || { better: "high" };
  // 입장 화면(학번·이름·코드)으로 들어온 사람은 개발자여도 '학생'으로 본다. 개발자 로그인을 한 경우에만 자기 게임을 막는다
  if (S.user && !S.user.isAnonymous && g.devUid && g.devUid === S.user.uid) {
    app.innerHTML = header() + `<main class="after" id="main"><div class="after-card card own-game">
      <div class="after-head"><img src="${safeImg(g.icon)}" alt="" width="64" height="64"><div><h1>내가 만든 게임이에요</h1><p>${esc(g.title || "게임")}</p></div></div>
      ${L.score != null ? `<div class="result"><span>이번 기록</span><b class="num" data-score>${esc(scoreText(L.score, rule, L.score2))}</b></div>` : ""}
      <p class="note">${icon("info")}<span>자기 게임에는 별점과 한줄평을 남길 수 없어요. 다른 친구들의 게임을 플레이하고 평가해 주세요.</span></p>
      <button type="button" class="btn primary big" data-own-done>${icon("check")}<span>확인</span></button></div></main>` + footer();
    const b = $("[data-own-done]", app); b.focus({ preventScroll: true });
    b.addEventListener("click", () => { busy(b, true, "잠시만요…"); afterDone(false); });
    return;
  }
  const devNick = S.user && !S.user.isAnonymous && isDev() ? myTag() : entered() ? gateTag() : "";
  const record = !S.feat.rankOn && !rule.two && L.score != null && (st.best == null || (scoreItem(rule).better === "low" ? L.score < st.best : L.score > st.best));
  // 15차: 별점을 남기기 전에는 위쪽 메뉴(홈·처음 화면으로·로그아웃)를 보이지 않는다 (관리자만 보임)
  app.innerHTML = (isAdmin() ? header() : "") + `<main class="after" id="main"><form class="after-card card" novalidate>
    <div class="after-head"><img src="${safeImg(g.icon)}" alt="" width="64" height="64"><div><h1>${esc(g.title || "게임")}, 어땠나요?</h1><p>별점과 짧은 평가는 꼭, ${devNick ? "한줄평은" : "한줄평과 닉네임은"} 원하면 남겨요</p></div></div>
    ${L.score != null ? `<div class="result"><span>이번 기록</span><b class="num" data-score>${esc(scoreText(L.score, rule, L.score2))}</b></div>` : ""}
    ${record ? `<div class="record" role="status"><span class="confetti" aria-hidden="true">${Array.from({ length: 14 }, (_, k) => `<i style="--k:${k}"></i>`).join("")}</span><strong>새 기록! 지금 1등이에요</strong><span>별점을 남기면 랭킹에 올라가요. 안내하는 부원에게 화면을 보여 주세요.</span></div>` : ""}
    ${S.feat.rankOn && L.rankP ? `<div data-rankbox aria-live="polite"></div>` : ""}
    <fieldset class="rate"><legend>별점 <small class="req">필수</small></legend>${[1, 2, 3, 4, 5].map((n) => `<label data-n="${n}"><input type="radio" name="stars" value="${n}" aria-label="별 ${n}개"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9L12 2.8Z"/></svg></label>`).join("")}</fieldset>
    <p class="rate-hint" data-hint>별을 눌러 주세요</p>
    <fieldset class="tag-pick" data-tags disabled><legend><span data-tlabel>어떤 점이 좋았나요?</span> <small class="req">필수 · 1~3개</small></legend>
      <div class="tag-row" data-trow>${tagButtons("good")}</div><p class="tag-hint" data-thint>별을 먼저 눌러 주세요</p></fieldset>
    <label class="field"><span>한줄평 <small>선택</small></span><textarea class="textarea" name="text" maxlength="${LIMITS.review}" rows="2" placeholder="예: 은행잎 피하는 게 생각보다 짜릿해요!"></textarea><span class="counter num" data-cnt>0 / ${LIMITS.review}</span></label>
    ${devNick ? `<div class="field dev-as"><span>이렇게 보여요</span><p class="dev-as-row"><b class="dev-name">${esc(devNick)}</b>${devBadge(true)}</p><small>동아리 개발자는 닉네임 대신 학번_이름과 개발자 표시가 보여요.</small></div>`
      : `<label class="field"><span>닉네임 <small>선택 · 8자까지 · 한글·영어·숫자와 _ - · (띄어쓰기 안 돼요)</small></span><input class="input" name="nick" maxlength="${LIMITS.nick}" autocomplete="off" spellcheck="false" placeholder="예: 은행잎장인"></label>
    <p class="note">${icon("shield")}<span>${entered() ? "학번과 이름은 표시되지 않으니 안심하세요. " : ""}닉네임을 비우면 익명으로 올라가요. 개발자가 답글을 달 수도 있어요.</span></p>`}
    <p class="err" role="alert" hidden></p>
    <div class="acts"><button class="btn primary big" type="submit">${icon("check")}<span>올리기</span></button></div>
  </form></main>`;
  armIdle(); // 별점 화면에 두고 간 자리: 3분 동안 아무 동작이 없으면 처음 화면으로
  let fails = 0;
  const f = $("form", app), err = $(".err", f), hints = ["", "아쉬워요", "그저 그래요", "괜찮아요", "재밌어요", "최고예요!"];
  let stars = 0, group = "good", tags = [];
  const paint = (n) => $$(".rate label", f).forEach((l) => l.classList.toggle("on", Number(l.dataset.n) <= n));
  const tbox = $("[data-tags]", f);
  const paintTags = () => {
    $$("[data-tag]", tbox).forEach((b) => { const on = tags.includes(b.dataset.tag); b.setAttribute("aria-pressed", on); b.disabled = !on && tags.length >= 3; });
    $("[data-thint]", f).textContent = !stars ? "별을 먼저 눌러 주세요" : tags.length ? `${tags.length}개 골랐어요${tags.length >= 3 ? " (최대 3개)" : ""}` : "1개 이상 골라 주세요";
  };
  $(".rate", f).addEventListener("change", (e) => {
    stars = Number(e.target.value); paint(stars); $("[data-hint]", f).textContent = hints[stars]; SFX.play("star", stars);
    const l = e.target.closest("label"); if (l && !reduced()) { l.classList.remove("pop"); void l.offsetWidth; l.classList.add("pop"); }
    const g2 = stars <= 2 ? "bad" : "good";
    if (g2 !== group) { group = g2; tags = []; $("[data-trow]", f).innerHTML = tagButtons(group); $("[data-tlabel]", f).textContent = group === "bad" ? "어떤 점이 아쉬웠나요?" : "어떤 점이 좋았나요?"; }
    tbox.disabled = false; tbox.classList.remove("bad"); paintTags();
  });
  tbox.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tag]"); if (!b) return;
    const k = b.dataset.tag, was = tags.includes(k); tags = was ? tags.filter((x) => x !== k) : tags.length < 3 ? tags.concat(k) : tags; SFX.play("tag", !was);
    tbox.classList.remove("bad"); paintTags();
    if (!reduced()) { b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); }
  });
  const swear = (el) => { el.classList.toggle("bad", hasBad(el.value)); };
  f.text.addEventListener("input", () => swear(f.text)); if (f.nick) f.nick.addEventListener("input", () => swear(f.nick));
  $(".rate", f).addEventListener("mouseover", (e) => { const l = e.target.closest("label"); if (l) paint(Number(l.dataset.n)); });
  $(".rate", f).addEventListener("mouseleave", () => paint(stars));
  f.text.addEventListener("input", () => { $("[data-cnt]", f).textContent = f.text.value.length + " / " + LIMITS.review; });
  if (f.nick) f.nick.addEventListener("input", () => f.nick.classList.toggle("bad", !!nickErr(f.nick.value.trim())));
  if (S.feat.rankOn && L.rankP) L.rankP.then((res) => {
    const box = $("[data-rankbox]", f); if (!box || !res || !res.rank) return;
    const n = res.rank;
    box.outerHTML = `<div class="record${n > 1 ? " minor" : ""}" role="status">${n <= 3 && !reduced() ? `<span class="confetti" aria-hidden="true">${Array.from({ length: n === 1 ? 14 : 8 }, (_, k) => `<i style="--k:${k}"></i>`).join("")}</span>` : ""}
      <strong>${n === 1 ? "새 기록! 이 게임 1등이에요" : `랭킹 ${n}등에 올랐어요!`}</strong>
      <span>${res.dev ? "개발자 표시와 함께 랭킹에 올라가요." : "닉네임을 남기면 랭킹에 닉네임이 보여요."}</span></div>`;
    // 12차: 1~3등이면 전광판과 같은 '새로운 랭커 등장' 연출을 이 화면에서 바로 (누르면 건너뜀)
    if (n <= 3 && rankShow() && parse().a === "after") rankCelebrate(g, res);
    else if (n <= 3) SFX.play("record");
  });
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); err.hidden = true;
    const stop = (m, el) => { err.textContent = m; err.hidden = false; if (el) { el.classList.add("bad"); (el.focus ? el : $("input,button", el)).focus(); } };
    if (!stars) return stop("별점을 골라 주세요.", $(".rate input", f));
    if (!tags.length) { tbox.classList.add("bad"); return stop("짧은 평가를 1개 이상 골라 주세요.", $("[data-tag]", tbox)); }
    if (hasBad(f.text.value)) return stop(BAD_MSG, f.text);
    const nErr = f.nick ? nickErr(f.nick.value.trim()) : "";
    if (nErr) return stop(nErr, f.nick);
    let nick = devNick || (f.nick ? f.nick.value.trim().slice(0, LIMITS.nick) : "");
    const btn = $("button[type=submit]", f); busy(btn, true, "올리는 중…");
    try {
      const base = { pid: L.pid, gid: L.gid, stars, text: f.text.value.trim().slice(0, LIMITS.review), nick, score: L.score, rule, tags, ver: L.ver };
      const res = await api.review({ ...base, dev: !!devNick }).catch((e1) => { if (devNick && e1 && e1.code === "permission-denied") return api.review({ ...base, nick: oldNick(devNick) }); throw e1; }); // 12차 규칙 게시 전: 이름만
      if (nick && !devNick && L.rankP) {
        const rr = await L.rankP;
        if (rr) { await ops.runNick(L.gid, L.pid, nick).catch(() => {}); if (rr.reward) await ops.rewardNick(L.pid, nick).catch(() => {}); }
      }
      SFX.play("submit");
      toast(res.isRecord && !S.feat.rankOn ? "올렸어요. 랭킹 1등에 올랐어요!" : "올렸어요. 고마워요!");
      afterDone(true);
    } catch (ex) { busy(btn, false); err.textContent = "올리지 못했어요. 잠시 뒤 다시 눌러 주세요."; err.hidden = false;
      // 인터넷 문제 등으로 계속 올라가지 않으면 자리가 묶이지 않게 끝낼 수 있게 한다
      if (++fails >= 2 && !$("[data-giveup]", f)) { const g2 = document.createElement("button"); g2.type = "button"; g2.className = "btn ghost"; g2.dataset.giveup = ""; g2.textContent = "계속 안 올라가요 · 그만 끝내기"; g2.addEventListener("click", () => { busy(g2, true); afterDone(false); }); $(".acts", f).prepend(g2); } }
  });
}
/* 플레이 직후 랭킹 1~3등: 전광판(rank.js)과 같은 연출을 화면 전체에. 누르거나 Esc를 누르면 바로 닫힌다 */
function rankCelebrate(g, res) {
  if (reduced()) { SFX.play("record"); return; }
  const host = document.createElement("div");
  host.className = "after-cut"; host.setAttribute("role", "status"); host.setAttribute("aria-label", `축하해요! 랭킹 ${res.rank}등`);
  host.innerHTML = `<button type="button" class="after-cut-skip btn sm ghost">${icon("close")}<span>닫기</span></button>`;
  document.body.appendChild(host);
  const sound = S.feat.sfx !== false && SFX.pref();
  let stop = null, done = false;
  const close = () => { if (done) return; done = true; try { stop && stop(); } catch (e) {} host.classList.add("leave"); setTimeout(() => host.remove(), 320); document.removeEventListener("keydown", onKey, true); };
  const onKey = (e) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") { e.preventDefault(); close(); } };
  try { stop = rankerCut(host, { icon: safeImg(g.icon), title: esc(g.title || ""), rank: res.rank, nick: esc(res.nick || "나") + (res.dev ? " · 개발자" : ""), score: esc(res.score || ""), seat: 0 }, sound); }
  catch (e) { host.remove(); SFX.play("record"); return; }
  if (!sound) SFX.play("record");
  requestAnimationFrame(() => host.classList.add("in"));
  host.addEventListener("click", close);
  document.addEventListener("keydown", onKey, true);
  setTimeout(close, (RANK_LEN[Math.min(3, res.rank)] || 6000) + 400);
  window.addEventListener("hashchange", close, { once: true });
}
function tagButtons(group) { return REVIEW_TAGS[group].map(([k, l]) => `<button type="button" class="tag-btn" data-tag="${k}" aria-pressed="false">${esc(l)}</button>`).join(""); }
async function afterDone(sent) {
  const gid = S.last && S.last.gid, pid = S.last && S.last.pid;
  S.last = null; setDue(null);
  if (sent) { try { S.stats = await api.stats(); } catch (e) {} }
  if (mode() === "lab" && entered()) { const done = S.lastDone && { ...S.lastDone }; await endSession(); byeScreen(done, 0); return; }
  // 그 외에는 방금 한 게임의 상세 화면으로 (내가 쓴 한줄평이 보이게)
  lastRoute = ""; location.replace(gid ? "#/g/" + encodeURIComponent(gid) + (sent ? "/" + encodeURIComponent(pid) : "") : "#/"); route();
}

/* 체험 끝 안내 (10차): 앞문으로 나가기 + 뒤쪽 사진관 안내. 확인은 2초 뒤에 눌리고, 8초 뒤에 저절로 닫힌다 */
const BYE = { lock: 2, life: 8 };
function byeScreen(done, seat) {
  const g = done && done.gid ? gameById(done.gid) : null;
  const el = document.createElement("div");
  el.className = "bye"; el.setAttribute("role", "status"); el.style.setProperty("--lock", BYE.lock + "s");
  el.innerHTML = `<div class="bye-card card">
    <div class="bye-art">${icon("door")}</div>
    <h2>${g ? "수고했어요!" : "다음에 또 와요!"}</h2>
    ${g ? `<p class="bye-big"><b>앞문</b>으로 나가 주세요</p>
      <p class="bye-g"><img src="${safeImg(g.icon)}" alt="" width="40" height="40"><span><b>${esc(g.title)}</b>${done.rank ? ` · <span class="chip c-rank">${icon("medal")}${done.rank}등</span>` : ""}</span></p>
      <p class="bye-sub">학교 <b>도장판</b>에 도장을 받아 가세요. 1·3·5번째 방문이면 간식도 있어요!<br>헤드셋은 제자리에 놓아 주세요. 한 판 더 하고 싶으면 뒷문 줄에 다시 서 주세요.</p>` : `<p class="bye-sub">게임을 하고 싶으면 아무 빈자리에서 다시 입장해 주세요.</p>`}
    <p class="bye-photo">${icon("camera")}<span>뒤쪽 <b>25·26번 사진관</b>에서 네 컷 스티커 사진도 찍어 가세요!</span></p>
    <button class="btn primary big bye-ok" data-ok disabled aria-disabled="true"><span>확인</span><i class="bye-lock" aria-hidden="true"></i></button>
    <p class="bye-count" aria-live="off"><b class="num" data-left>${BYE.life}</b>초 뒤에 사라져요</p></div>`;
  document.body.appendChild(el);
  SFX.play("bye");
  const ok = $("[data-ok]", el), left = $("[data-left]", el);
  let n = BYE.life;
  const close = () => { if (!el.isConnected) return; clearInterval(tick); el.classList.add("out"); setTimeout(() => el.remove(), 260); };
  setTimeout(() => { ok.disabled = false; ok.removeAttribute("aria-disabled"); ok.classList.add("ready"); try { ok.focus({ preventScroll: true }); } catch (e) {} }, BYE.lock * 1000);
  ok.addEventListener("click", close);
  const paintN = () => { left.textContent = n; left.style.setProperty("--k", (0.55 + 0.45 * (n / BYE.life)).toFixed(2)); if (!reduced()) { left.classList.remove("tick"); void left.offsetWidth; left.classList.add("tick"); } };
  paintN();
  const tick = setInterval(() => { n -= 1; if (n < 0) { close(); return; } paintN(); }, 1000);
}

/* ---------- 인터넷 연결 끊김 알림 ---------- */
function netState() {
  let b = $(".netbar");
  if (navigator.onLine) { if (b) { b.remove(); toast("인터넷이 다시 연결됐어요"); } return; }
  if (b) return;
  b = document.createElement("div"); b.className = "netbar"; b.setAttribute("role", "status");
  b.innerHTML = icon("alert") + "<span>인터넷 연결이 끊겼어요. 연결되면 이 알림이 사라져요.</span>";
  document.body.appendChild(b);
}
addEventListener("offline", netState);
addEventListener("online", netState);
