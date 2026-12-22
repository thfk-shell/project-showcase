/* 안내 부원 운영 화면 (#/staff): 좌석·대기 줄 · 앞문(도장·키캡·추가 간식) · 준비 점검 · 이 기기
   + 좌석 PC 빠른 설정 (#/seat → 숫자판, 또는 #/seat/9). 운영 코드로 등록한 기기와 관리자 계정만 쓸 수 있다. 학번·이름은 이 화면에 나오지 않는다 */
import { $, $$, esc, safeImg, icon, LOGO_MARK, nf, scoreText, runText, relTime, toast, openDialog, confirmBox, busy, auth, ops, SEAT, STAMP, APP_V, mySeat, setMySeat, elapsedMin, ms, pickSeats, whoKey, seatLinked, STAFF_ROLES, seatZone, zoneSeats, CAP_SLOTS, capPlan } from "./lib.js";

/* 이 기기의 역할 (9차): all = 관리자·옛 운영 코드, 그 밖은 STAFF_ROLES 키 */
let ROLE = "all";
const roleTabs = () => ROLE === "all" ? TABS.map((t) => t[0]) : (STAFF_ROLES[ROLE] ? STAFF_ROLES[ROLE].tabs.concat("device") : ["device"]);
let ADMZ = 0; // 관리자가 앞문에서 고른 줄 (0 = 전체)
const ZONE = () => (STAFF_ROLES[ROLE] && STAFF_ROLES[ROLE].zone) || ADMZ;
const ADMIN_TABS = ["hq", "cap"];

const TABS = [["hq", "한눈에", "grid"], ["", "좌석·대기", "seat"], ["door", "앞문", "stamp"], ["cap", "키캡", "key"], ["ready", "준비 점검", "list"], ["device", "이 기기", "monitor"]];
const STATE = { free: "빈자리", held: "안내 중", busy: "사용 중", off: "사용 안 함" };
const SUB = {
  "": "뒷문: 몇 명이 왔는지 누르면 대기 줄에 들어가고, 앉을 자리를 추천해 줘요. 좌석은 실시간으로 바뀌어요.",
  door: "앞문: \"몇 번 자리였어요?\" 물어보고, 그 자리를 찾아 도장을 찍은 뒤 '도장 줌'을 눌러요. 선물 칸 간식 · 키캡 · 랭킹 추가 간식도 여기서 줘요.",
  ready: "발표회 30분 전에 여기서 모든 기기와 설정을 확인해요. 전광판 띠 문구와 키캡 수도 여기서 정해요.",
  device: "이 기기를 좌석 PC로 정하거나 운영 모드를 끝내요.",
  hq: "발표회 전체 상황을 한 화면에서 봐요.",
  cap: "키캡은 기획자(관리자)만 줘요. 교시마다 정해진 몫이 풀려요."
};
const CHECK = [
  ["admin", "관리자 설정: '발표회 당일' 단계 · 랭킹 보이기 · 좌석 자동 표시가 켜져 있어요 (아래 '설정 상태'가 모두 '됨')"],
  ["tv", "큰 화면(TV)에 관리자 계정으로 랭킹 전광판을 띄우고 전체 화면으로 했어요"],
  ["code", "전광판 위쪽에 입장 코드가 크게 보여요 (2분마다 바뀌면 남은 시간 고리도 보여요)"],
  ["pings", "아래 '기기 신호'에서 쓰는 좌석 PC가 모두 초록색이에요"],
  ["gate", "좌석 PC마다 입장 화면에 자리 번호가 보여요"],
  ["tablets", "뒷문 기기는 '뒷문' 코드, 앞문 기기 3대는 1·2·3번 줄 코드로 등록했어요 (기기마다 자기 화면만 보여요)"],
  ["stuff", "도장판 · 입장 선물은 뒷문에, 도장 · 인주 · 선물 칸 간식 · 더 좋은 간식은 앞문 1·2·3번 줄에 나눠 놓고, 키캡 수는 관리자 '키캡' 탭에 넣었어요"],
  ["sound", "좌석 PC 소리를 꺼 두었어요 (포털 효과음은 켜져 있어서, 켜면 소리가 나요)"],
  ["test", "'시험 축하 화면'을 한 번 띄워서 전광판이 반응하는지 봤어요"],
  ["cards", "문 카드를 뒷문·앞문 태블릿 옆에 붙이고, 컴퓨터실 도우미가 '만약 ~라면' 카드를 한 장씩 가졌어요"]
];

export function render(app, ctx) {
  const { S, r, header, footer, isAdmin } = ctx;
  // 같은 탭 안에서 주소만 바뀌어도(앞문 1줄 → 2줄) 앞 화면의 감시·이벤트를 먼저 정리한다
  if (S.unmount) { const u = S.unmount; S.unmount = null; try { u(); } catch (e) {} }
  S.unmountFor = r.a + "/" + r.b;
  app.innerHTML = header() + `<main class="console staff" id="main"><div class="wrap"><div class="card panel"><p>확인하는 중…</p></div></div></main>` + footer();
  (async () => {
    const info = !isAdmin() && S.user && S.user.isAnonymous ? await ops.staffInfo(S.user) : null;
    const ok = isAdmin() || !!info;
    ROLE = isAdmin() ? "all" : info ? (STAFF_ROLES[info.role] ? info.role : "all") : "all";
    if (r.a === "seat") {
      if (ok && ROLE !== "all" && ROLE !== "seat") return roleBlocked(app, ctx, "자리 설정은 이 기기에서 할 수 없어요", "좌석 PC 번호는 '자리 설정' 코드로만 정해요. 이 기기는 운영 화면만 써요.");
      return seatSetup(app, ctx, ok);
    }
    if (ok && ROLE === "seat") return roleBlocked(app, ctx, "이 기기는 '자리 설정'용이에요", "좌석 PC 번호를 정하는 숫자판만 쓸 수 있어요.", true);
    if (ok && !S.loaded && S.cfg && (S.cfg.siteOpen || isAdmin())) { try { await ctx.reload(); } catch (e) {} }
    if (!document.contains($(".staff", app))) return;
    if (!ok) joinView(app, ctx); else mainView(app, ctx);
  })();
}

/* 역할 밖 화면 (9차): 무엇이 막혔는지 + 할 수 있는 것 */
function roleBlocked(app, ctx, title, lead, seatLink) {
  const { S, header, footer } = ctx;
  const R = STAFF_ROLES[ROLE];
  app.innerHTML = header() + `<main class="gate" id="main"><div class="gate-card card">
    <div class="maint-art">${icon("shield")}</div><h1>${esc(title)}</h1><p>${esc(lead)}</p>
    ${R ? `<p class="role-chip">${icon("key")}이 기기: <b>${esc(R.t)}</b> · ${esc(R.d)}</p>` : ""}
    <div class="row-acts" style="justify-content:center">${seatLink ? `<a class="btn primary" href="#/seat">${icon("seat")}숫자판 열기</a>` : `<a class="btn primary" href="#/staff">${icon("seat")}내 운영 화면으로</a>`}
      <button type="button" class="btn ghost" data-leave>${icon("logout")}운영 모드 끝내기</button></div></div></main>` + footer();
  $("[data-leave]", app).addEventListener("click", async () => {
    S.entering = true; await ops.staffLeave(); S.user = null; S.role = { kind: "visitor" }; S.entering = false; ROLE = "all";
    location.hash = "#/"; toast("운영 모드를 끝냈어요");
  });
}

/* ---------- 키오스크 화면 크기 (이 기기에 저장) ---------- */
const KZ = [0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.35];
function kzGet() { try { const v = Number(localStorage.getItem("ks-kz")); return KZ.includes(v) ? v : 1; } catch (e) { return 1; } }
function kzSet(d) { const i = Math.max(0, Math.min(KZ.length - 1, KZ.indexOf(kzGet()) + d)), v = KZ[i]; try { localStorage.setItem("ks-kz", String(v)); } catch (e) {} return v; }

/* ---------- 운영 코드로 이 기기 등록 ---------- */
/* 코드가 틀리면 로그아웃되면서 화면이 다시 그려질 수 있다 → 오류 문구를 잠깐 기억해 두었다가 새 화면에도 보여 준다 */
let JOIN_ERR = { t: "", at: 0 };
const joinErr = (f, msg) => { JOIN_ERR = { t: msg, at: Date.now() }; const e = $(".err", f); if (e) { e.textContent = msg; e.hidden = false; } };
function codeForm(title, lead, btn, codeName = "운영 코드") {
  const je = Date.now() - JOIN_ERR.at < 4000 ? JOIN_ERR.t : ""; JOIN_ERR = { t: "", at: 0 };
  return `<form class="gate-card card" novalidate>
    <div class="maint-art">${icon("seat")}</div>
    <h1>${title}</h1>
    <p>${lead}</p>
    <div class="gate-form">
      <label class="field"><span>${codeName}</span><input class="input big num" name="code" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="000000" spellcheck="false" required></label>
      <label class="field" data-labelf><span>이 기기 이름 <small>선택 · 예: 뒷문 태블릿</small></span><input class="input" name="label" maxlength="20" autocomplete="off" spellcheck="false"></label>
      <p class="note">${icon("shield")}<span>운영 코드는 입장 코드와 달라요. 학생에게 보이지 않게 해 주세요.</span></p>
      <p class="err" role="alert" ${je ? "" : "hidden"}>${esc(je)}</p>
      <button class="btn primary big" type="submit">${icon("login")}<span>${btn}</span></button>
    </div>
    <div class="gate-foot"><a class="linkbtn" href="#/">포털 홈으로</a><button type="button" class="linkbtn" data-act="login">관리자 로그인</button></div>
  </form>`;
}
const codeErr = (ex, what = "운영 코드") => ex && ex.code === "permission-denied" ? `${what}를 다시 확인해 주세요. 맡은 역할의 코드가 맞는데도 안 되면 관리자에게 알려 주세요.` : "등록하지 못했어요. 인터넷 연결을 확인해 주세요.";
function joinView(app, ctx) {
  const { S, header, footer } = ctx;
  app.innerHTML = header() + `<main class="gate" id="main">${codeForm("안내 부원 운영 화면", "관리자에게 받은 <b>운영 코드</b>를 넣어 주세요. 이 기기에서 좌석·대기 줄·도장·간식을 관리할 수 있어요.", "운영 화면 열기")}</main>` + footer();
  const f = $("form", app), err = $(".err", f);
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); err.hidden = true;
    const code = f.code.value.trim();
    if (!code) { err.textContent = "운영 코드를 넣어 주세요."; err.hidden = false; f.code.focus(); return; }
    const btn = $("button[type=submit]", f); busy(btn, true, "확인하는 중…");
    S.entering = true;
    try {
      ["ks-entered", "ks-who", "ks-seat-on"].forEach((k) => sessionStorage.removeItem(k));
      const role = await ops.staffJoin(code, f.label.value.trim().slice(0, 20), ["back", "door1", "door2", "door3"]);
      try { localStorage.setItem("ks-staffdev", "1"); } catch (_) {}
      S.user = auth.currentUser; S.role = { kind: "visitor" }; S.entering = false;
      toast(STAFF_ROLES[role] ? `이 기기를 '${STAFF_ROLES[role].t}' 기기로 등록했어요` : "이 기기를 운영 기기로 등록했어요");
      ctx.route();
    } catch (ex) {
      S.user = auth.currentUser; S.entering = false; busy(btn, false);
      joinErr(f, codeErr(ex)); f.code.focus();
    }
  });
}

/* ---------- 자리 연결 (8차) ----------
   자리 번호를 정할 때 서버에 '이 자리 = 이 컴퓨터'를 남긴다. 운영 코드를 확인한 상태(운영 기기)에서만 된다.
   이미 다른 컴퓨터가 쓰는 자리, 또는 이미 다른 자리로 정해진 컴퓨터면 막고 '관리자에게 알려 주세요' 안내.
   관리자 계정이면 그 자리에서 연결을 풀고 다시 정할 수 있다 */
async function claimSeat(n, isAdminNow) {
  for (let tries = 0; tries < 3; tries++) { // 관리자: 자리 쪽 · 컴퓨터 쪽 연결을 차례로 풀 수 있게 3번까지
    let res;
    try { res = await ops.bindSeat(n); }
    catch (ex) {
      if (ex && (ex.code === "seat-taken" || ex.code === "pc-has-seat")) {
        const fix = await seatProblem(ex, n, isAdminNow);
        if (fix && tries < 2) { await ops.unlinkSeat(ex.code === "seat-taken" ? n : ex.seat); if (ex.code === "pc-has-seat") setMySeat(0); continue; }
        return false;
      }
      throw ex;
    }
    if (!setMySeat(n)) { const e = new Error("storage"); e.code = "storage"; throw e; }
    if (res === "old-rules") toast("8차 보안 규칙 게시 전이라 자리 중복 확인은 건너뛰었어요", true);
    return true;
  }
  return false;
}
function seatProblem(ex, n, isAdminNow) {
  if (ex.code === "seat-taken") {
    const t = ex.at ? ` (${relTime(ex.at)} 연결)` : "";
    return confirmBox("이미 선택된 자리예요",
      `<b class="num">${n}번</b> 자리는 이미 다른 컴퓨터와 연결되어 있어요${esc(t)}. 먼저 모니터에 붙은 번호표를 다시 확인해 주세요.<br><br>`
      + (isAdminNow ? "관리자 계정이에요. 연결을 풀고 <b>이 컴퓨터</b>를 이 자리로 정할 수 있어요. 원래 컴퓨터의 자리 번호는 1분 안에 지워져요."
        : `번호가 맞는데도 이 창이 뜨면, 컴퓨터가 바뀌었거나 다시 켜지면서 연결이 꼬인 거예요. <b>관리자에게 “${n}번 자리 연결이 꼬였어요”라고 알려 주세요.</b> 관리자가 연결을 풀면 다시 정할 수 있어요.`),
      isAdminNow ? { ok: "연결 풀고 이 컴퓨터로 정하기", cancel: "그만두기", danger: true } : { ok: "알겠어요", cancel: "" }).then((v) => isAdminNow && v);
  }
  const m = ex.seat;
  return confirmBox("이 컴퓨터는 이미 자리가 있어요",
    `이 컴퓨터는 이미 <b class="num">${m}번</b> 자리로 연결되어 있어요. 컴퓨터 하나는 자리 하나만 가질 수 있어요.<br><br>`
    + (isAdminNow ? `관리자 계정이에요. ${m}번 연결을 풀고 <b class="num">${n}번</b>으로 바꿀 수 있어요.`
      : `${m}번이 맞으면 그대로 두면 돼요. 정말 바꿔야 하면 <b>관리자에게 “${m}번 컴퓨터를 ${n}번으로 바꿔 주세요”라고 알려 주세요.</b>`),
    isAdminNow ? { ok: `${n}번으로 바꾸기`, cancel: "그만두기" } : { ok: "알겠어요", cancel: "" }).then((v) => isAdminNow && v);
}
const seatErr = (ex) => ex && ex.code === "storage" ? "이 브라우저에 저장하지 못했어요. 시크릿 창이 아닌지 확인해 주세요." : "자리를 정하지 못했어요 (" + ((ex && ex.code) || "오류") + "). 인터넷 연결을 확인하고 다시 해 주세요.";

/* ---------- 좌석 PC 빠른 설정: 주소 #/seat/9 → 운영 코드 확인 후 이 컴퓨터를 9번 자리로 ---------- */
/* 다 정한 뒤 화면. auto: 몇 초 뒤 학생용 입장 화면으로 저절로 (좌석 PC는 운영 기기로 남지 않는다) */
const SEAT_AUTO = 4;
function seatDone(app, ctx, n, auto) {
  const { S, header, footer } = ctx;
  app.innerHTML = header() + `<main class="gate" id="main"><div class="gate-card card seat-setup">
    <div class="seat-big num" aria-hidden="true">${n}</div>
    <h1>이 컴퓨터는 ${n}번 자리예요</h1>
    <p>입장한 학생이 플레이하면 운영 화면 좌석 지도에서 ${n}번이 '사용 중'으로 바뀌어요.</p>
    ${S.feat.seatOn ? "" : `<p class="note warn">${icon("info")}<span>지금은 좌석 기능이 꺼져 있어요. 관리자가 켜면 자리 번호가 입장 화면에 보여요.</span></p>`}
    <p class="mini-hint">이 자리는 이제 이 컴퓨터와 연결됐어요. 학교 컴퓨터를 다시 켜서 번호가 지워지면, 다시 정할 때 '이미 선택된 자리'가 떠요 → 관리자에게 알려 주세요. 발표회 날 아침에 운영 화면 '준비 점검'에서 확인해 주세요.</p>
    ${auto ? `<p class="seat-auto" aria-live="off"><b class="num" data-left>${SEAT_AUTO}</b>초 뒤에 학생용 입장 화면으로 가요</p>` : ""}
    <a class="btn primary big" href="#/">${icon("check")}<span>입장 화면으로</span></a></div></main>` + footer();
  if (!auto) return;
  /* 운영 등록을 지우며 로그아웃한 직후라, 로그인 변화로 화면이 #/seat 코드 화면으로 다시 그려지지 않게
     S.entering을 이 화면을 떠날 때까지 켜 둔다 (부른 쪽에서 켠 채로 넘겨 줌) */
  const card = $(".seat-setup", app);
  const release = () => { S.entering = false; };
  $("a.btn.primary", card).addEventListener("click", release);
  let left = SEAT_AUTO;
  const t = setInterval(() => {
    if (!document.contains(card)) { release(); return clearInterval(t); }
    left -= 1; const el = $("[data-left]", card); if (el) el.textContent = String(Math.max(0, left));
    if (left <= 0) { clearInterval(t); release(); location.hash = "#/"; }
  }, 1000);
}
/* 숫자판: 주소 #/seat (번호 없이) → 운영 코드 확인 → 자리 번호 누르기 → 저절로 입장 화면 */
function seatPad(app, ctx, isStaffNow) {
  const { S, header, footer } = ctx;
  const padView = () => {
    const cur = mySeat(), rows = Math.ceil(SEAT.count / SEAT.cols);
    let grid = "";
    for (let row = 0; row < rows; row++) {
      grid += `<div class="seat-row">`;
      for (let c = 1; c <= SEAT.cols; c++) {
        const n = row * SEAT.cols + c, wall = SEAT.wall.includes(n);
        grid += n > SEAT.count ? "<span></span>" : `<button type="button" class="sp-n num${wall ? " sp-wall" : ""}${n === cur ? " sp-cur" : ""}" data-n="${n}" aria-label="${n}번 자리${wall ? " (벽 쪽)" : ""}${n === cur ? " (지금 정해진 자리)" : ""}">${n}</button>`;
        if (c % 2 === 0 && c < SEAT.cols) grid += `<span class="aisle" aria-hidden="true"></span>`;
      }
      grid += `</div>`;
    }
    app.innerHTML = header() + `<main class="gate" id="main"><div class="gate-card card seat-pick">
      <div class="maint-art">${icon("seat")}</div>
      <h1>이 컴퓨터는 몇 번 자리인가요?</h1>
      <p>모니터에 붙은 번호표와 같은 번호를 눌러 주세요. 누르면 바로 정해져요.</p>
      ${cur ? `<p class="note">${icon("info")}<span>지금은 <b class="num">${cur}번</b>으로 정해져 있어요. 다른 번호로 바꾸려면 관리자가 연결을 풀어야 해요.</span></p>` : ""}
      <div class="seatpad" role="group" aria-label="자리 번호 고르기">${grid}</div>
      <p class="mini-hint">점선 칸은 벽 쪽 자리예요. 한 번 정하면 그 자리는 이 컴퓨터와 연결돼요. 잘못 눌렀으면 관리자에게 알려 주세요.</p>
      <div class="gate-foot"><button type="button" class="linkbtn" data-quit>정하지 않고 나가기</button></div></div></main>` + footer();
    let going = false;
    const pad = $(".seatpad", app);
    $("[data-quit]", app).addEventListener("click", async () => { if (!isStaffNow) await leave(); location.hash = "#/"; });
    pad.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-n]"); if (!b || going) return;
      const n = Number(b.dataset.n);
      going = true; pad.setAttribute("aria-busy", "true"); b.classList.add("sp-wait");
      try {
        const ok = await claimSeat(n, ctx.isAdmin());
        if (!ok) { going = false; pad.removeAttribute("aria-busy"); b.classList.remove("sp-wait"); return; }
        if (!isStaffNow) await leave(true); // 코드 확인용 운영 등록은 자리를 정하면 바로 지운다 (완료 화면을 떠날 때까지 다시 그리지 않음)
        toast(`이 컴퓨터를 ${n}번 자리로 정했어요`);
        seatDone(app, ctx, n, !isStaffNow);
      } catch (ex) { going = false; pad.removeAttribute("aria-busy"); b.classList.remove("sp-wait"); toast(seatErr(ex), true); }
    });
    const first = $(".sp-n.sp-cur", app) || $(".sp-n", app); if (first) first.focus({ preventScroll: true });
  };
  const leave = async (hold) => { S.entering = true; try { await ops.staffLeave(); } catch (e) {} S.user = null; S.role = { kind: "visitor" }; if (!hold) S.entering = false; };
  if (isStaffNow) return padView();
  app.innerHTML = header() + `<main class="gate" id="main">${codeForm("이 컴퓨터의 자리 번호 정하기", "<b>자리 설정 코드</b>를 넣으면 자리 번호를 고르는 숫자판이 나와요. 이 컴퓨터는 운영 기기로 남지 않아요.", "숫자판 열기", "자리 설정 코드")}</main>` + footer();
  const f = $("form", app), err = $(".err", f);
  $("[data-labelf]", f).hidden = true;
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); err.hidden = true;
    const code = f.code.value.trim();
    if (!code) { err.textContent = "자리 설정 코드를 넣어 주세요."; err.hidden = false; f.code.focus(); return; }
    const btn = $("button[type=submit]", f); busy(btn, true, "확인하는 중…");
    S.entering = true;
    try {
      ["ks-entered", "ks-who", "ks-seat-on", "ks-me", "ks-snh"].forEach((k) => sessionStorage.removeItem(k));
      await ops.staffJoin(code, "좌석 번호 설정", ["seat"]);
      // 자리 연결은 운영 코드를 확인한 상태에서만 남길 수 있다 → 숫자를 누를 때까지 잠깐 운영 기기로 둔다
      // (그동안 S.entering을 켜 둬서, 로그인 변화로 화면이 운영 화면으로 바뀌지 않게 한다. leave()에서 끈다)
      S.user = auth.currentUser; S.role = { kind: "visitor" };
      padView();
    } catch (ex) {
      try { if (auth.currentUser) await ops.staffLeave(); } catch (_) {}
      S.user = null; S.role = { kind: "visitor" }; S.entering = false; busy(btn, false);
      joinErr(f, codeErr(ex, "자리 설정 코드")); f.code.focus();
    }
  });
}
function seatSetup(app, ctx, isStaffNow) {
  const { S, r, header, footer } = ctx;
  if (!r.b) return seatPad(app, ctx, isStaffNow);
  const n = Number(r.b);
  const valid = Number.isInteger(n) && n >= 1 && n <= SEAT.count;
  const doneView = () => seatDone(app, ctx, n, !isStaffNow);
  if (!valid) {
    app.innerHTML = header() + `<main class="gate" id="main"><div class="gate-card card"><div class="maint-art">${icon("alert")}</div><h1>자리 번호를 확인해 주세요</h1><p>주소를 <b class="num">#/seat</b>로만 열면 숫자판에서 고를 수 있어요. 번호를 붙일 때는 <b class="num">#/seat/1</b>부터 <b class="num">#/seat/${SEAT.count}</b>까지예요.</p><a class="btn" href="#/">포털 홈으로</a></div></main>` + footer();
    return;
  }
  if (isStaffNow) {
    app.innerHTML = header() + `<main class="gate" id="main"><div class="gate-card card"><p>${n}번 자리로 정하는 중…</p></div></main>` + footer();
    claimSeat(n, ctx.isAdmin()).then((ok) => { if (ok) doneView(); else location.hash = "#/staff/device"; }).catch((ex) => { toast(seatErr(ex), true); location.hash = "#/staff/device"; });
    return;
  }
  app.innerHTML = header() + `<main class="gate" id="main">${codeForm(`이 컴퓨터를 ${n}번 자리로 정해요`, "자리 설정 코드를 넣으면 이 컴퓨터를 <b class=\"num\">" + n + "번</b> 자리로 정하고, 바로 학생용 입장 화면으로 돌아가요.", `${n}번 자리로 정하기`)}</main>` + footer();
  const f = $("form", app), err = $(".err", f);
  $("[data-labelf]", f).hidden = true;
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); err.hidden = true;
    const code = f.code.value.trim();
    if (!code) { err.textContent = "자리 설정 코드를 넣어 주세요."; err.hidden = false; f.code.focus(); return; }
    const btn = $("button[type=submit]", f); busy(btn, true, "확인하는 중…");
    S.entering = true;
    try {
      ["ks-entered", "ks-who", "ks-seat-on", "ks-me", "ks-snh"].forEach((k) => sessionStorage.removeItem(k));
      let joined = false;
      try { await ops.staffJoin(code, `좌석 ${n}번 설정`, ["seat"]); joined = true; }
      catch (ex) { ex.join = true; throw ex; }
      const ok = joined && (await claimSeat(n, false));
      await ops.staffLeave();
      S.user = null; S.role = { kind: "visitor" }; // 성공하면 S.entering은 완료 화면을 떠날 때 끈다 (seatDone)
      if (!ok) { S.entering = false; busy(btn, false); err.innerHTML = `${n}번 자리는 정하지 못했어요. 번호표를 확인하고, 맞다면 <b>관리자에게 알려 주세요</b>.`; err.hidden = false; return; }
      doneView(); toast(`이 컴퓨터를 ${n}번 자리로 정했어요`);
    } catch (ex) {
      try { if (auth.currentUser) await ops.staffLeave(); } catch (_) {}
      S.user = null; S.role = { kind: "visitor" }; S.entering = false; busy(btn, false);
      joinErr(f, ex && ex.join ? codeErr(ex, "자리 설정 코드") : seatErr(ex)); f.code.focus();
    }
  });
}

/* ---------- 운영 화면 ---------- */
function mainView(app, ctx) {
  const { S, r, header, footer, isAdmin, gameById } = ctx;
  const okTabs = roleTabs().filter((k) => !ADMIN_TABS.includes(k) || isAdmin());
  const want = !r.b ? (isAdmin() ? "hq" : "") : r.b === "rewards" ? "door" : r.b === "seats" ? "" : TABS.some((t) => t[0] === r.b) ? r.b : "";
  const tab = okTabs.includes(want) ? want : okTabs[0];
  ADMZ = isAdmin() && tab === "door" ? Math.max(0, Math.min(3, Number(r.c) || 0)) : 0;
  const RL = STAFF_ROLES[ROLE], z = ZONE();
  const KIOSK = ["", "door", "hq", "cap"].includes(tab);
  const href = (k) => k === "" ? (isAdmin() ? "#/staff/seats" : "#/staff") : "#/staff/" + k;
  const navTabs = TABS.filter((t) => okTabs.includes(t[0]) && !(KIOSK && isAdmin() && t[0] === "device"));
  const tabsNav = `<nav class="tabs${KIOSK ? " k-tabs" : ""}" aria-label="운영 메뉴">${navTabs.map(([k, l, ic], i) => `<a href="${href(k)}" ${k === tab ? 'aria-current="page"' : ""}${KIOSK && isAdmin() ? ` title="단축키 ${i + 1}" data-key="${i + 1}"` : ""}>${icon(ic)}${l}${k === "door" ? '<span class="cnt" data-pend hidden></span>' : k === "" ? '<span class="cnt" data-qn hidden></span>' : k === "cap" ? '<span class="cnt" data-capn hidden></span>' : ""}</a>`).join("")}</nav>`;
  const kTitle = RL ? RL.t : { hq: "운영 한눈에", cap: "키캡", door: ADMZ ? `앞문 ${ADMZ}번 줄` : "앞문 · 모든 줄", "": "뒷문 · 좌석" }[tab];
  const notes = !S.featOk ? `<p class="note danger">${icon("alert")}<span>랭킹·좌석 기능 설정을 읽지 못했어요. 관리자가 새 보안 규칙을 게시했는지 확인해 주세요.</span></p>` : !S.feat.seatOn && tab === "" ? `<p class="note warn">${icon("info")}<span>좌석 자동 표시가 꺼져 있어요. 지금은 컴퓨터실 PC가 자리 상태를 바꾸지 않아요. (관리자 → 랭킹·좌석에서 켜요)</span></p>` : "";
  /* 키오스크: 태블릿 한 화면에 모두. 페이지는 스크롤되지 않고, 긴 목록만 그 칸 안에서 스크롤된다 */
  if (KIOSK) {
    const canFs = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    const LOCK = !isAdmin(); // 운영 기기: 전체 화면 자동 · 뒤로 가기 막기 · 탭 없음
    document.body.classList.add("kiosk-on");
    app.innerHTML = `<main class="console staff kiosk" id="main"><div class="k-zoom" style="--kz:${kzGet()}">
      <header class="k-bar">
        <span class="k-id">${LOGO_MARK}<span><b>${esc(kTitle)}</b>${z ? `<small><span class="num">${zoneSeats(z).join("·")}</span>번 자리</small>` : RL ? `<small>다른 화면은 관리자만</small>` : `<small>관리자 · 모든 화면</small>`}</span></span>
        ${LOCK ? "" : tabsNav}<span class="grow"></span>
        ${tab === "" || tab === "door" ? `<button type="button" class="btn sm k-help" data-khelp aria-label="이럴 땐? (말하는 법 도움말)" title="이럴 땐?">${icon("message")}<span>이럴 땐?</span></button>` : ""}
        ${canFs ? `<button type="button" class="btn sm primary" data-fsm>${icon("expand")}<span>전체 화면</span></button>` : ""}
        <button type="button" class="btn sm ghost" data-kdev aria-label="이 기기 (화면 크기 · 운영 모드 끝내기)" title="이 기기">${icon("monitor")}<span>이 기기</span></button>
        ${isAdmin() ? `<a class="btn sm ghost" href="#/admin">${icon("shield")}<span>관리자</span></a>` : ""}
      </header>${notes}
      <div class="k-body" data-tab></div></div></main>`;
  } else app.innerHTML = header() + `<main class="console staff" id="main"><div class="wrap">
    <div class="console-head"><div><h1>${RL ? esc(RL.t) : "운영 화면"}</h1><p>${SUB[tab]}</p>
      ${RL ? `<p class="role-chip">${icon("key")}이 기기: <b>${esc(RL.t)}</b>${z ? ` · <span class="num">${zoneSeats(z).join("·")}</span>번 자리` : ""} · 다른 화면은 관리자만 볼 수 있어요</p>` : ""}</div></div>
    <nav class="tabs" aria-label="운영 메뉴">${TABS.filter((t) => okTabs.includes(t[0])).map(([k, l, ic]) => `<a href="${href(k)}" ${k === tab ? 'aria-current="page"' : ""}>${icon(ic)}${l}${k === "door" ? '<span class="cnt" data-pend hidden></span>' : k === "" ? '<span class="cnt" data-qn hidden></span>' : ""}</a>`).join("")}</nav>
    ${!S.featOk ? `<p class="note danger">${icon("alert")}<span>랭킹·좌석 기능 설정을 읽지 못했어요. 관리자가 새 보안 규칙을 게시했는지 확인해 주세요.</span></p>` : !S.feat.seatOn && tab === "" ? `<p class="note warn">${icon("info")}<span>좌석 자동 표시가 꺼져 있어요. 지금은 컴퓨터실 PC가 자리 상태를 바꾸지 않아요. (관리자 → 랭킹·좌석에서 켜요)</span></p>` : ""}
    <div data-tab></div></div></main>` + footer();
  const box = $("[data-tab]", app);
  let KMAX = ""; // 크게 본 칸 (그 칸이 화면을 다 채운다)
  const V = { seats: null, rewards: null, queue: null, done: null, live: null, pings: null, err: "", qerr: "", derr: "", lerr: "" };
  const unsubs = [];
  let timer = 0;
  S.unmount = () => { unsubs.forEach((u) => { try { u(); } catch (e) {} }); clearInterval(timer); document.body.classList.remove("kiosk-on"); };
  if (KIOSK) bindKiosk();
  /* ----- 키오스크 조작: 화면 크기 · 전체 화면 · 칸 크게 보기 · 도움말 ----- */
  function bindKiosk() {
    const zb = $(".k-zoom", app), bar = $(".k-bar", app);
    const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    const LOCK = !isAdmin();
    const fsLabel = () => { const b = $("[data-fsm]", bar); if (b && LOCK) { b.hidden = !!fsEl(); } if (b) { const on = !!fsEl(); b.classList.toggle("primary", !on); const t = on ? "전체 화면 끝내기" : "전체 화면"; b.setAttribute("aria-label", t); b.title = t; b.innerHTML = `${icon(on ? "shrink" : "expand")}<span>${t}</span>`; } };
    fsLabel();
    bar.addEventListener("click", (e) => {
      const f = e.target.closest("[data-fsm]"), h = e.target.closest("[data-khelp]"), dv = e.target.closest("[data-kdev]");
      if (dv) devBox();
      if (f) {
        const d = document.documentElement;
        try {
          if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
          else { const r = (d.requestFullscreen || d.webkitRequestFullscreen).call(d); if (r && r.catch) r.catch(() => toast("이 브라우저는 전체 화면을 막았어요", true)); }
        } catch (err) { toast("이 브라우저는 전체 화면을 쓸 수 없어요", true); }
      }
      if (h) helpBox();
    });
    /* 운영 기기: 화면을 한 번 누르면 전체 화면이 저절로 켜진다 (뒤로 가기 단추·주소창이 사라짐).
       안드로이드 뒤로 가기를 누르면 전체 화면이 먼저 풀리고, 다음에 화면을 누르면 다시 켜진다 */
    if (LOCK) {
      const auto = () => {
        if (fsEl() || $(".dialog") || !document.contains(zb)) return;
        const d = document.documentElement, fn = d.requestFullscreen || d.webkitRequestFullscreen;
        if (!fn) return;
        try { const r = fn.call(d); if (r && r.catch) r.catch(() => {}); } catch (err) {}
      };
      document.addEventListener("pointerup", auto, true);
      unsubs.push(() => document.removeEventListener("pointerup", auto, true));
      // 뒤로 가기를 눌러도 이 화면에 그대로 (같은 주소를 한 칸 더 쌓아 두고, 빠지면 다시 쌓는다)
      if (!(history.state && history.state.kiosk)) { try { history.pushState({ kiosk: 1 }, "", location.href); } catch (err) {} }
      const onPop = () => { if (!document.contains(zb)) return; try { history.pushState({ kiosk: 1 }, "", location.href); } catch (err) {} toast("이 화면에서는 뒤로 가기가 안 돼요. 그대로 쓰면 돼요"); };
      window.addEventListener("popstate", onPop);
      unsubs.push(() => window.removeEventListener("popstate", onPop));
    }
    const onFs = () => fsLabel();
    document.addEventListener("fullscreenchange", onFs); document.addEventListener("webkitfullscreenchange", onFs);
    unsubs.push(() => { document.removeEventListener("fullscreenchange", onFs); document.removeEventListener("webkitfullscreenchange", onFs); });
    box.addEventListener("click", (e) => { const m = e.target.closest("[data-kmax]"); if (m) { KMAX = KMAX === m.dataset.kmax ? "" : m.dataset.kmax; applyMax(); } });
    const onKey = (e) => {
      if (e.key === "Escape" && KMAX && !$(".dialog")) { KMAX = ""; applyMax(); }
      if (isAdmin() && /^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !$(".dialog") && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "")) {
        const a = $(`.k-tabs a[data-key="${e.key}"]`, app); if (a) { e.preventDefault(); location.hash = a.getAttribute("href"); }
      }
    };
    document.addEventListener("keydown", onKey); unsubs.push(() => document.removeEventListener("keydown", onKey));
  }
  // 칸 제목 + '크게 보기' 단추
  const kh = (key, inner) => `<div class="k-h"><h2>${inner}</h2>${["st", "rw"].includes(key) ? `<button type="button" class="btn sm ghost k-max" data-kmax="${key}"></button>` : ""}</div>`;
  function applyMax() {
    if (!KIOSK) return;
    box.classList.toggle("k-maxed", !!KMAX);
    $$("[data-kp]", box).forEach((p) => p.classList.toggle("is-max", p.dataset.kp === KMAX));
    $$("[data-kmax]", box).forEach((b) => {
      const on = b.dataset.kmax === KMAX;
      b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", on ? "원래 크기로" : "이 칸 크게 보기");
      b.innerHTML = `${icon(on ? "shrink" : "expand")}<span>${on ? "원래대로" : "크게"}</span>`;
    });
  }
  // 다시 그려도 칸 안의 스크롤 위치 · 펼친 목록이 그대로 남게
  function keepView(fn) {
    const st = {}, op = {};
    $$("[data-ks]", box).forEach((el) => { st[el.dataset.ks] = el.scrollTop; });
    $$("details[data-kd]", box).forEach((d) => { op[d.dataset.kd] = d.open; });
    fn();
    $$("details[data-kd]", box).forEach((d) => { if (op[d.dataset.kd]) d.open = true; });
    $$("[data-ks]", box).forEach((el) => { if (st[el.dataset.ks]) el.scrollTop = st[el.dataset.ks]; });
    applyMax();
  }
  function devBox() {
    const RL2 = STAFF_ROLES[ROLE], d = document.documentElement, canFs = !!(d.requestFullscreen || d.webkitRequestFullscreen);
    const fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
    const dlg = openDialog(`<h2>${icon("monitor")}이 기기</h2>
      <p class="role-chip">${icon("key")}<b>${RL2 ? esc(RL2.t) : "관리자 · 모든 화면"}</b>${RL2 ? ` · ${esc(RL2.d)}` : ""}</p>
      <h3 class="k-dh">화면 크기</h3>
      <div class="k-zc" role="group" aria-label="화면 크기"><button type="button" class="btn ghost icon" data-kz="-1" aria-label="화면 줄이기"><b aria-hidden="true">−</b></button><output class="num" data-kzv aria-live="polite">${Math.round(kzGet() * 100)}%</output><button type="button" class="btn ghost icon" data-kz="1" aria-label="화면 키우기"><b aria-hidden="true">+</b></button></div>
      <p class="mini-hint">글자·단추가 너무 크거나 작을 때만 바꿔요. 이 기기에 저장돼요.</p>
      ${canFs && isAdmin() ? `<h3 class="k-dh">전체 화면</h3><button type="button" class="btn" data-kfs>${icon(fsOn() ? "shrink" : "expand")}<span>${fsOn() ? "전체 화면 끝내기" : "전체 화면 켜기"}</span></button>` : ""}
      ${isAdmin() ? `<h3 class="k-dh">다른 설정</h3><a class="btn" href="#/staff/device" data-close>${icon("seat")}<span>좌석 PC 정하기 · 큰 화면</span></a>`
        : `<h3 class="k-dh">운영 모드 끝내기</h3><p class="mini-hint"><b>교대할 때는 끝내지 말고</b> 기기를 그대로 넘겨요. 기획자가 시킬 때만 끝내요.</p><button type="button" class="btn danger" data-leave>${icon("logout")}<span>운영 모드 끝내기</span></button>`}
      <div class="row-acts end"><button class="btn primary" data-close autofocus>닫기</button></div>`, { label: "이 기기", cls: "k-dev-dlg" });
    const el = dlg.el, zb = $(".k-zoom", app);
    el.addEventListener("click", async (e) => {
      const z = e.target.closest("[data-kz]"), f = e.target.closest("[data-kfs]"), lv = e.target.closest("[data-leave]");
      if (z) { const v = kzSet(Number(z.dataset.kz)); if (zb) zb.style.setProperty("--kz", v); $("[data-kzv]", el).textContent = Math.round(v * 100) + "%"; }
      if (f) { try { if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { const r = (d.requestFullscreen || d.webkitRequestFullscreen).call(d); if (r && r.catch) r.catch(() => {}); } } catch (err) {} dlg.close("fs"); }
      if (lv) {
        dlg.close("leave");
        if (!(await confirmBox("정말 운영 모드를 끝낼까요?", "끝내면 이 기기는 학생 화면으로 돌아가고, 다시 쓰려면 운영 코드를 새로 넣어야 해요. 기획자가 시킨 게 아니면 '취소'를 눌러요.", { ok: "끝내기", danger: true }))) return;
        S.entering = true; await ops.staffLeave(); S.user = null; S.role = { kind: "visitor" }; S.entering = false; ROLE = "all";
        try { if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (err) {}
        location.hash = "#/"; toast("운영 모드를 끝냈어요");
      }
    });
  }
  function helpBox() {
    const say = tab === "door" ? [
      ["\"게임 2개 했어요\"", "\"게임은 한 번에 하나만 할 수 있어요. 도장은 기록이 남은 판만큼 찍어 드릴게요.\" (목록에 있는 만큼만)"],
      ["목록에 자리가 없어요", "\"별점까지 남겨야 기록이 와요. 자리로 돌아가서 별점을 남겨 주세요.\""],
      ["다른 줄 자리래요", "그 줄 담당에게 보내요. 급하면 '학번·이름으로 찾기'에 넣으면 모든 줄 기록이 보여요."],
      ["도장판을 잃어버렸어요", "새 도장판에 목록의 '몇 칸째'만큼 찍어 줘요."],
      ["키캡은 어디서 받아요?", "기획자(관리자)에게 가서 다 찬 도장판을 보여 주면 줘요. 앞문에서는 키캡을 주지 않아요."],
      ["키캡이 다 떨어졌어요", "\"" + STAMP.keycapNote + "\" 화면에 '지금은 키캡 없음'이면 더 좋은 간식을 줘요."]
    ] : [
      ["\"게임 여러 개 하고 싶어요\"", "\"한 번 앉으면 게임 하나예요. 앞문에서 도장 받고 다시 줄 서 주세요!\""],
      ["빈자리가 없어요", "\"금방 자리가 나요. 잠시만 기다려 주세요!\" 줄 순서대로 불러요."],
      ["친구랑 붙어 앉고 싶어요", "같이 온 사람 수로 줄에 넣으면 붙은 자리를 추천해 줘요."],
      ["자리 색이 주황 테두리예요", `사용 중 ${SEAT.longMin}분이 넘었거나 안내 중 3분이 넘은 자리예요. 게임이 멈췄는지 가서 봐 주세요.`],
      ["추천 자리 규칙", "1명은 통로 옆 1인석(2·5열)부터, 2명은 가운데 짝 자리(3·4열)부터, 3~4명은 한 줄, 5명 이상은 앞뒤 두 줄이에요."]
    ];
    openDialog(`<h2>${icon("message")}이럴 땐 이렇게</h2><ul class="k-say">${say.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join("")}</ul>
      <p class="mini-hint">모르면 혼자 고치지 말고 기획자에게 말해요.</p><div class="row-acts end"><button class="btn primary" data-close autofocus>닫기</button></div>`, { label: "이럴 땐 이렇게", cls: "k-help-dlg" });
  }
  const title = (gid) => { const g = gameById(gid); return g ? g.title : gid ? "게임" : ""; };
  const gicon = (gid, sz = 22) => { const g = gameById(gid); return g ? `<img src="${safeImg(g.icon)}" alt="" width="${sz}" height="${sz}">` : ""; };
  const sub = (fn) => { try { unsubs.push(fn()); } catch (e) {} };
  const alive = () => document.contains(box);

  // 추가 간식: 탭 숫자는 어느 탭에서나
  let firstRew = true, known = new Set();
  sub(() => ops.watchRewards((list) => {
    V.rewards = list;
    const zr = ZONE(), pend = list.filter((x) => !x.given && (!zr || !x.seat || seatZone(x.seat) === zr));
    const b = $("[data-pend]", app); if (b) { b.textContent = pend.length; b.hidden = !pend.length; }
    if (!firstRew) pend.filter((x) => !known.has(x.id)).forEach((x) => toast(`추가 간식: ${x.seat ? x.seat + "번 자리 · " : ""}${title(x.gid)} ${x.rank}등`));
    list.forEach((x) => known.add(x.id)); firstRew = false;
    if (tab === "door" || tab === "hq") redraw();
  }, (e) => { V.err = (e && e.code) || "error"; if (tab === "door") drawDoor(); }));
  // 대기 줄 숫자도 어느 탭에서나
  sub(() => ops.watchQueue((list) => {
    V.queue = list;
    const b = $("[data-qn]", app); if (b) { b.textContent = list.length; b.hidden = !list.length; }
    if (tab === "" || tab === "hq") redraw();
  }, (e) => { V.qerr = (e && e.code) || "error"; if (tab === "") drawSeats(); }));

  if (tab === "") {
    box.innerHTML = `<div class="card panel"><p>좌석을 불러오는 중…</p></div>`;
    sub(() => ops.watchSeats((list) => { V.seats = list; drawSeats(); }, (e) => { V.err = (e && e.code) || "error"; drawSeats(); }));
    timer = setInterval(() => { if (V.seats) drawSeats(); }, 20000);
  } else if (tab === "door") {
    box.innerHTML = `<div class="card panel"><p>불러오는 중…</p></div>`;
    timer = setInterval(() => { if (V.done) drawDoor(); }, 30000);
  } else if (tab === "hq") {
    box.innerHTML = `<div class="card panel"><p>불러오는 중…</p></div>`;
    sub(() => ops.watchSeats((list) => { V.seats = list; drawHQ(); }, (e) => { V.err = (e && e.code) || "error"; drawHQ(); }));
    sub(() => ops.watchPings((x) => { V.pings = x; drawHQ(); }, (e) => { V.perr = (e && e.code) || "error"; drawHQ(); }));
    timer = setInterval(() => drawHQ(), 15000);
  } else if (tab === "cap") {
    box.innerHTML = `<div class="card panel"><p>불러오는 중…</p></div>`;
    timer = setInterval(() => drawCap(), 20000);
  } else if (tab === "ready") {
    box.innerHTML = `<div class="card panel"><p>불러오는 중…</p></div>`;
    sub(() => ops.watchSeats((list) => { V.seats = list; drawReady(); }, (e) => { V.err = (e && e.code) || "error"; drawReady(); }));
    sub(() => ops.watchPings((x) => { V.pings = x; drawReady(); }, (e) => { V.perr = (e && e.code) || "error"; drawReady(); }));
    sub(() => ops.watchLive((x) => { V.live = x; drawReady(); }, (e) => { V.lerr = (e && e.code) || "error"; drawReady(); }));
    timer = setInterval(() => drawReady(), 15000);
  } else drawDevice();
  if (["door", "hq", "cap"].includes(tab) || isAdmin()) sub(() => ops.watchDone((list) => { V.done = nthOf(list); capCount(); if (["door", "hq", "cap"].includes(tab)) redraw(); }, (e) => { V.derr = (e && e.code) || "error"; redraw(); }));
  if (["door", "hq", "cap"].includes(tab)) sub(() => ops.watchLive((x) => { V.live = x; capCount(); redraw(); }, (e) => { V.lerr = (e && e.code) || "error"; redraw(); }));
  function redraw() { if (tab === "door") drawDoor(); else if (tab === "hq") drawHQ(); else if (tab === "cap") drawCap(); else if (tab === "") drawSeats(); }
  // 오늘 몇 번째 게임인지 (같은 학생 = 같은 who)
  function nthOf(all) { const nth = {}; all.slice().sort((a, b) => ms(a.at) - ms(b.at)).forEach((x) => { if (x.who) { nth[x.who] = (nth[x.who] || 0) + 1; x._n = nth[x.who]; } }); return all; }
  const capWait = () => (V.done || []).filter((x) => x.stamped && x._n && x._n + 1 === STAMP.cells && (!x.cap || x.cap === "wait")).sort((a, b) => ms(a.stampedAt) - ms(b.stampedAt));
  function capCount() { const b = $("[data-capn]", app); if (b) { const n = capWait().length; b.textContent = n; b.hidden = !n; } }

  /* ===== 좌석 · 대기 줄 ===== */
  function seatGrid(tile) {
    const seats = V.seats || [];
    const rows = Math.ceil(Math.max(SEAT.count, ...seats.map((x) => x.n)) / SEAT.cols);
    let grid = "";
    for (let row = 0; row < rows; row++) {
      grid += `<div class="seat-row">`;
      for (let c = 1; c <= SEAT.cols; c++) { grid += tile(row * SEAT.cols + c); if (c % 2 === 0 && c < SEAT.cols) grid += `<span class="aisle" aria-hidden="true"></span>`; }
      grid += `</div>`;
    }
    return grid;
  }
  function drawSeats() {
    if (!alive() || tab !== "") return;
    if (V.err && !V.seats) { box.innerHTML = `<p class="note danger">${icon("alert")}<span>좌석을 불러오지 못했어요 (${esc(V.err)}).</span></p>`; return; }
    if (!V.seats) return;
    const seats = V.seats;
    if (!seats.length) {
      box.innerHTML = `<div class="card panel"><h2>${icon("seat")}좌석이 아직 없어요</h2><p>컴퓨터실 좌석 ${SEAT.count}개를 모두 '빈자리'로 만들어요. 벽 쪽 ${SEAT.wall.length}자리(${SEAT.wall.join("·")}번)는 통로가 없어서 컴퓨터실 도우미가 드나들 때 도와줘요. 안 쓸 자리는 나중에 '사용 안 함'으로 바꿀 수 있어요.</p>
        <button class="btn primary" data-make>${icon("plus")}좌석 ${SEAT.count}개 만들기</button></div>`;
      $("[data-make]", box).addEventListener("click", async (e) => {
        busy(e.currentTarget, true, "만드는 중…");
        try { for (let n = 1; n <= SEAT.count; n++) await ops.setSeat(n, "free"); toast("좌석을 만들었어요"); }
        catch (err) { busy(e.currentTarget, false); toast("만들지 못했어요 (" + ((err && err.code) || "오류") + ")", true); }
      });
      return;
    }
    const by = Object.fromEntries(seats.map((x) => [x.n, x]));
    const count = (k) => seats.filter((x) => x.state === k).length;
    const tile = (n) => {
      const x = by[n];
      if (!x) return `<span class="seat s-none" aria-hidden="true"><span class="seat-n num">${n}</span></span>`;
      const m = elapsedMin(x.since), long = (x.state === "busy" && m >= SEAT.longMin) || (x.state === "held" && m >= 3);
      const done = x.state === "free" && x.last && elapsedMin(x.last.at) < SEAT.doneMin;
      const sub = x.state === "busy" ? `${m}분` : x.state === "held" ? `${m}분째` : done ? "방금 끝남" : "";
      return `<button type="button" class="seat s-${x.state}${long ? " long" : ""}${done ? " done" : ""}${n === mySeat() ? " here" : ""}" data-seat="${n}" aria-label="${n}번 자리, ${STATE[x.state]}${sub ? ", " + sub : ""}">
        <span class="seat-n num">${n}</span><span class="seat-s">${STATE[x.state]}</span>
        ${x.state === "busy" && x.gid ? `<span class="seat-g">${gicon(x.gid)}</span>` : ""}
        ${sub ? `<span class="seat-t${done ? " d" : ""}">${sub}</span>` : ""}${done && x.last.rank ? `<span class="seat-rk num">${x.last.rank}등</span>` : ""}</button>`;
    };
    keepView(() => { box.innerHTML = `<ol class="door-steps" aria-label="뒷문 순서">
        <li><b>1</b><span>"<em>몇 명이 같이 왔어요?</em>" → 숫자 누르기</span></li>
        <li><b>2</b><span>"<em>도장판 있어요?</em>" 없으면 도장판 · 입장 선물</span></li>
        <li><b>3</b><span>차례가 오면 <em>'자리 안내'</em></span></li>
        <li><b>4</b><span>"<em>N번 자리</em>에 앉아요"</span></li></ol>
      <div class="st-sum" role="status">
        <span class="chip c-free">${icon("check")}빈자리 <b class="num">${count("free")}</b></span><span class="chip c-held">${icon("users")}안내 중 <b class="num">${count("held")}</b></span>
        <span class="chip c-busy">${icon("pad")}사용 중 <b class="num">${count("busy")}</b></span>${count("off") ? `<span class="chip c-off">사용 안 함 <b class="num">${count("off")}</b></span>` : ""}
        <span class="grow"></span><span class="st-legend" aria-hidden="true"><i class="lg-long"></i>주황 테두리 = 오래 걸리는 자리</span></div>
      <div class="ad-grid st-grid">
        <section class="card panel" data-kp="map">${kh("map", `${icon("seat")}컴퓨터실 좌석 <small>번호는 컴퓨터에 붙은 번호 · 세로 줄 사이는 통로</small>`)}
          <div class="seatmap">${seatGrid(tile)}</div>
          <p class="mini-hint">사용 중 ${SEAT.longMin}분이 넘거나 안내 중 3분이 넘은 자리는 주황색 테두리로 보여요. 게임이 멈췄는지 확인해 주세요.</p></section>
        <div class="st-side">
          <section class="card panel q-panel" data-queue data-kp="queue">${queueHtml()}</section></div></div>`; });
    $(".seatmap", box).addEventListener("click", (e) => { const b = e.target.closest("[data-seat]"); if (b) seatDialog(Number(b.dataset.seat)); });
    bindQueue();
  }
  /* 대기 줄: 앞 팀부터 차례로 자리를 추천 (앞 팀에 추천한 자리는 뒤 팀에서 뺀다) */
  function queueHtml() {
    if (V.qerr && !V.queue) return `<h2>${icon("users")}대기 줄</h2><p class="note danger">${icon("alert")}<span>대기 줄을 불러오지 못했어요 (${esc(V.qerr)}). 관리자가 새 보안 규칙(4차)을 게시했는지 확인해 주세요.</span></p>`;
    const q = V.queue || [];
    const people = q.reduce((a, x) => a + (x.people | 0), 0);
    let pool = (V.seats || []).map((x) => ({ ...x }));
    const recs = q.map((x) => {
      const p = pickSeats(pool, x.people);
      if (p.kind !== "short") pool = pool.map((y) => (p.seats.includes(y.n) ? { ...y, state: "held" } : y));
      return p;
    });
    const recText = (p) => p.kind === "short" ? (p.seats.length ? `빈자리 ${p.seats.length}개뿐 · ${p.need}명 더 기다려요` : "빈자리가 나면 추천해요") : `추천 <b class="num">${p.seats.join("·")}</b>번${p.kind === "two" ? " (앞뒤 줄)" : p.kind === "scatter" ? " (흩어져 앉아요)" : ""}`;
    return `${kh("queue", `${icon("users")}대기 줄 <small class="num">${q.length}팀 · ${people}명</small>`)}
      <div class="q-add"><span id="q-add-l"><b>같이 온 사람 수</b>를 눌러 줄에 넣어요</span>
        <div class="q-btns" role="group" aria-labelledby="q-add-l">${[1, 2, 3, 4, 5, 6, 7, 8].map((k) => `<button class="btn" data-qadd="${k}" aria-label="${k}명 팀 줄에 넣기"><b class="num">${k}</b><small>명</small></button>`).join("")}</div></div>
      <div class="k-scroll" data-ks="q">${q.length ? `<ol class="q-list">${q.map((x, i) => `<li class="q-item${recs[i].kind !== "short" ? " ready" : ""}">
          <span class="q-no num" aria-label="${i + 1}번째">${i + 1}</span>
          <span class="q-main"><b><span class="num">${x.people}</span>명</b>${x.note ? ` · ${esc(x.note)}` : ""}<small>${x.at ? `${elapsedMin(x.at)}분째 기다리는 중` : "방금"} · ${recText(recs[i])}</small></span>
          <span class="q-acts"><button class="btn sm ${recs[i].kind !== "short" ? "primary" : ""}" data-qseat="${esc(x.id)}">${icon("seat")}<span>자리 안내</span></button><button class="btn sm ghost icon" data-qdrop="${esc(x.id)}" aria-label="${i + 1}번째 팀 줄에서 빼기">${icon("close")}</button></span></li>`).join("")}</ol>`
        : `<p class="empty-line">${icon("check")}기다리는 팀이 없어요</p>`}
      <p class="mini-hint">추천은 1명이면 통로 옆 1인석(2·5열)부터, 2명이면 가운데 짝 자리(3·4열)부터, 3~4명이면 한 줄, 5명 이상이면 앞뒤 두 줄이에요. '자리 안내'에서 바꿀 수 있어요.</p></div>`;
  }
  function bindQueue() {
    const qp = $("[data-queue]", box); if (!qp) return;
    qp.onclick = async (e) => {
      const a = e.target.closest("[data-qadd]"), s = e.target.closest("[data-qseat]"), d = e.target.closest("[data-qdrop]");
      if (a) { busy(a, true, "…"); try { await ops.addQueue(Number(a.dataset.qadd), ""); toast(`${a.dataset.qadd}명 팀을 줄에 넣었어요`); } catch (err) { toast("줄에 넣지 못했어요", true); } busy(a, false); }
      if (s) groupDialog(s.dataset.qseat);
      if (d) { if (!(await confirmBox("이 팀을 줄에서 뺄까요?", "기다리다 돌아간 팀이면 빼 주세요.", { ok: "빼기" }))) return; try { await ops.leaveQueue(d.dataset.qdrop); } catch (err) { toast("빼지 못했어요", true); } }
    };
  }
  /* 팀 자리 안내: 추천 자리가 미리 골라져 있고, 빈자리를 눌러 바꿀 수 있다 */
  function groupDialog(qid) {
    const q = (V.queue || []).find((x) => x.id === qid); if (!q) return;
    let pool = (V.seats || []).map((x) => ({ ...x }));
    for (const x of V.queue) { if (x.id === qid) break; const p = pickSeats(pool, x.people); if (p.kind !== "short") pool = pool.map((y) => (p.seats.includes(y.n) ? { ...y, state: "held" } : y)); }
    const rec = pickSeats(pool, q.people);
    const pick = new Set(rec.kind === "short" ? [] : rec.seats);
    const by = Object.fromEntries((V.seats || []).map((x) => [x.n, x]));
    const d = openDialog(`<div class="confirm grp-dlg"><h3>${icon("users")}${q.people}명 팀 자리 안내</h3>
      <p data-gmsg></p>
      <div class="seatmap mini" data-gmap></div>
      <div class="acts"><button class="btn ghost" data-close>닫기</button><button class="btn primary" data-gok></button></div></div>`, { cls: "sm", label: q.people + "명 팀 자리 안내" });
    const paint = () => {
      $("[data-gmap]", d.el).innerHTML = seatGrid((n) => {
        const x = by[n]; if (!x) return `<span class="seat s-none" aria-hidden="true"><span class="seat-n num">${n}</span></span>`;
        const on = pick.has(n), can = x.state === "free";
        return `<button type="button" class="seat s-${on ? "pick" : x.state}" data-g="${n}" ${can ? `aria-pressed="${on}"` : "disabled"} aria-label="${n}번 자리, ${on ? "고름" : STATE[x.state]}"><span class="seat-n num">${n}</span><span class="seat-s">${on ? "여기" : STATE[x.state]}</span></button>`;
      });
      const k = pick.size;
      $("[data-gmsg]", d.el).innerHTML = k === q.people ? `<b class="num">${[...pick].sort((a, b) => a - b).join("·")}</b>번 자리로 안내해요. 빈자리를 눌러 바꿀 수 있어요.` : `빈자리를 <b class="num">${q.people}</b>개 골라 주세요. 지금 <b class="num">${k}</b>개${k < q.people && rec.kind === "short" ? " · 빈자리가 모자라면 먼저 앉을 사람만 골라도 돼요" : ""}.`;
      const ok = $("[data-gok]", d.el); ok.disabled = !k; ok.innerHTML = `${icon("check")}<span>${k ? k + "자리로 안내" : "자리를 골라 주세요"}</span>`;
    };
    paint();
    d.el.addEventListener("click", async (e) => {
      const t = e.target.closest("[data-g]");
      if (t && !t.disabled) { const n = Number(t.dataset.g); if (pick.has(n)) pick.delete(n); else if (pick.size < q.people) pick.add(n); else toast(`${q.people}자리까지만 고를 수 있어요`); paint(); return; }
      const ok = e.target.closest("[data-gok]"); if (!ok || !pick.size) return;
      busy(ok, true, "안내하는 중…");
      const seats = [...pick].sort((a, b) => a - b);
      try { await ops.seatGroup(pick.size >= q.people ? qid : null, seats); d.close("ok"); toast(`${seats.join("·")}번으로 안내했어요`); }
      catch (err) { busy(ok, false); toast("안내하지 못했어요. 그 사이 자리가 바뀌었을 수 있어요", true); }
    });
  }
  function seatDialog(n) {
    const x = (V.seats || []).find((y) => y.n === n); if (!x) return;
    const m = elapsedMin(x.since);
    const acts = {
      free: [["held", "안내 중으로 표시", "primary", "이 자리로 안내할 때 눌러요. 다른 부원이 같은 자리로 안내하지 않게 돼요."], ["off", "사용 안 함", "ghost"]],
      held: [["free", "빈자리로 되돌리기", "primary"], ["off", "사용 안 함", "ghost"]],
      busy: [["free", "체험 끝 · 빈자리로", "primary", "학생이 자리를 떠났는데 '사용 중'으로 남아 있을 때 눌러요."], ["off", "사용 안 함 (고장 등)", "ghost"]],
      off: [["free", "다시 사용하기", "primary"]]
    }[x.state] || [];
    const info = x.state === "busy" ? `사용 중 ${m}분${x.gid ? ` · ${esc(title(x.gid))}` : " · 아직 게임 고르는 중"}` : x.state === "held" ? `안내 중 ${m}분째` : STATE[x.state];
    const d = openDialog(`<div class="confirm seat-dlg"><h3><span class="seat-badge s-${x.state} num">${n}</span>${n}번 자리</h3><p>${info}</p>
      <div class="seat-acts">${acts.map(([k, l, cls, hint]) => `<button class="btn ${cls}" data-to="${k}">${esc(l)}</button>${hint ? `<small>${esc(hint)}</small>` : ""}`).join("")}</div>
      <div class="acts"><button class="btn ghost" data-close>닫기</button></div></div>`, { cls: "sm", label: n + "번 자리" });
    d.el.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-to]"); if (!b) return;
      if (x.state === "busy" && b.dataset.to === "free" && !(await confirmBox(`${n}번 자리를 빈자리로 바꿀까요?`, "아직 학생이 플레이 중이면 그 학생의 자리 표시가 사라져요.", { ok: "빈자리로" }))) return;
      busy(b, true, "바꾸는 중…");
      try { await ops.staffSeat(n, b.dataset.to, true); d.close("ok"); toast(`${n}번 자리: ${STATE[b.dataset.to]}`); }
      catch (err) { busy(b, false); toast("바꾸지 못했어요", true); }
    });
  }

  /* ===== 앞문: 도장 · 키캡 · 추가 간식 =====
     틀(찾기 칸)은 한 번만 그리고 목록만 바꾼다 (입력 중인 학번·이름이 지워지지 않게).
     학번·이름은 화면에 나오지 않는다: 이 기기에서 암호처럼 바꾼 값(who)으로 같은 사람인지 비교만 한다 */
  const FIND = { seat: 0, who: "", label: "" };
  let doorDrawn = false;
  function doorShell() {
    doorDrawn = true;
    const ladder = Array.from({ length: STAMP.cells }, (_, i) => i + 1).map((k) => `<li class="${STAMP.prizes[k] ? "gift" : ""}${k === STAMP.cells ? " cap" : ""}"><b class="num">${k}</b>${STAMP.prizes[k] ? `<small>${esc(STAMP.prizes[k])}</small>` : ""}</li>`).join("");
    const z0 = ZONE();
    box.innerHTML = `<ol class="door-steps" aria-label="앞문 순서">
        <li><b>1</b><span>"<em>몇 번 자리였어요?</em>"</span></li>
        <li><b>2</b><span>번호판에서 그 자리 누르기</span></li>
        <li><b>3</b><span>도장 찍고 <em>'도장 줌'</em></span></li>
        <li><b>4</b><span>선물 칸이면 선물 <small>3칸 간식 · ${STAMP.cells}칸은 화면대로</small></span></li></ol>
      <div class="kd">
        <section class="card panel find-panel" data-kp="find">${kh("find", `${icon("search")}자리 찾기${z0 ? ` <small>앞문 ${z0}번 줄</small>` : ""}`)}
          <div class="k-scroll" data-ks="find">
          ${isAdmin() ? `<nav class="zsel" aria-label="줄 고르기">${[0, 1, 2, 3].map((k) => `<a href="#/staff/door${k ? "/" + k : ""}" ${k === z0 ? 'aria-current="page"' : ""}>${k ? k + "번 줄" : "모든 줄"}</a>`).join("")}</nav>` : ""}
          <div class="seat-pad${z0 ? " z" : ""}" role="group" aria-label="자리 번호로 찾기" data-pad></div>
          ${z0 && !isAdmin() ? `<p class="mini-hint">${icon("info")}<span>내 줄 자리만 보여요. 다른 줄 자리면 그 줄 담당에게 보내요.</span></p>` : ""}
          <details class="find-who"><summary>${icon("users")}번호를 모르면: 학번·이름으로 찾기</summary>
            <form class="row-acts" data-findf novalidate autocomplete="off"><input class="input num" name="sn" inputmode="numeric" maxlength="5" placeholder="학번 5자리" aria-label="학번" style="max-width:120px"><input class="input" name="name" maxlength="20" placeholder="이름" aria-label="이름" style="max-width:120px"><button class="btn" type="submit">${icon("search")}찾기</button></form>
            <p class="mini-hint">입력한 학번·이름은 저장되지 않고 화면에도 남지 않아요. 모든 줄의 기록에서 찾아요.</p></details></div></section>
        <section class="card panel kc-panel" data-kp="kc"><h2>${icon("key")}${STAMP.cells}칸 키캡 · 도장판 선물</h2><div data-kcbox></div><ol class="ladder">${ladder}</ol></section>
        <section class="card panel st-panel" data-stamps data-kp="st"></section>
        <section class="card panel rw-panel" data-rew data-kp="rw"></section></div>`;
    const ff = $("[data-findf]", box);
    ff.addEventListener("submit", async (e) => {
      e.preventDefault();
      const sn = ff.sn.value.trim(), name = ff.name.value.trim();
      if (!/^[1-3]\d{4}$/.test(sn) || !name) { toast("학번 5자리와 이름을 넣어 주세요", true); return; }
      FIND.who = await whoKey(sn, name); FIND.seat = 0; FIND.label = "학번·이름";
      ff.reset(); drawDoor();
    });
    $("[data-pad]", box).addEventListener("click", (e) => {
      const b = e.target.closest("[data-pn]"); if (!b) return;
      const n = Number(b.dataset.pn);
      FIND.who = ""; FIND.seat = FIND.seat === n ? 0 : n; FIND.label = FIND.seat ? `${n}번 자리` : "";
      drawDoor();
    });
    box.addEventListener("click", (e) => { if (e.target.closest("[data-findx]")) { FIND.seat = 0; FIND.who = ""; FIND.label = ""; drawDoor(); } });
    box.onclick = doorClick;
  }
  function drawDoor() {
    if (!alive() || tab !== "door") return;
    if (!doorDrawn) doorShell();
    keepView(() => drawDoorIn());
  }
  function drawDoorIn() {
    const live = V.live;
    const plan = live ? capPlan(live) : null;
    $("[data-kcbox]", box).innerHTML = V.lerr && !live ? `<p class="note danger">${icon("alert")}<span>키캡 정보를 불러오지 못했어요 (${esc(V.lerr)}).</span></p>`
      : !live ? `<p>불러오는 중…</p>`
      : plan.avail ? `<p class="kc-say ok">${icon("check")}<span><b>키캡 있음</b> → ${STAMP.cells}칸은 <b>기획자에게</b><small>${plan.slot ? esc(plan.slot.label) + " 몫 " : ""}<b class="num">${plan.avail}</b>개 남음</small></span></p>`
      : `<p class="kc-say no">${icon("gift")}<span><b>키캡 없음</b> → ${STAMP.cells}칸은 <b>더 좋은 간식</b><small>${!plan.total ? "키캡 수가 아직 안 정해졌어요" : plan.left && plan.next ? `다음 몫은 ${esc(plan.next.t)} (${esc(plan.next.label)})` : plan.left ? "" : "준비한 키캡이 모두 나갔어요"}</small></span></p>`;
    // 도장
    const sb = $("[data-stamps]", box);
    const zn = ZONE(), inZone = (x) => !zn || !x.seat || seatZone(x.seat) === zn;
    const pendEvery = V.done ? V.done.filter((x) => !x.stamped && elapsedMin(x.at) < 40) : [];
    const pendAll = pendEvery.filter(inZone);
    // 자리 번호 패드: 도장 기다리는 자리는 진하게
    const waiting = new Set(pendAll.map((x) => x.seat));
    $("[data-pad]", box).innerHTML = (zn ? zoneSeats(zn) : Array.from({ length: SEAT.count }, (_, i) => i + 1)).map((n) => `<button type="button" class="pn${waiting.has(n) ? " w" : ""}${FIND.seat === n ? " on" : ""}" data-pn="${n}" aria-pressed="${FIND.seat === n}" aria-label="${n}번 자리${waiting.has(n) ? ", 도장 기다림" : ""}">${n}</button>`).join("");
    let fo = "";
    if (V.derr && !V.done) sb.innerHTML = `<p class="note danger">${icon("alert")}<span>체험 끝 기록을 불러오지 못했어요 (${esc(V.derr)}). 관리자가 새 보안 규칙을 게시했는지 확인해 주세요.</span></p>`;
    else if (!V.done) sb.innerHTML = `<p>불러오는 중…</p>`;
    else {
      const all = V.done, nth = {};
      all.slice().sort((a, b) => ms(a.at) - ms(b.at)).forEach((x) => { if (x.who) { nth[x.who] = (nth[x.who] || 0) + 1; x._n = nth[x.who]; } });
      const match = (x) => FIND.who ? x.who === FIND.who : FIND.seat ? x.seat === FIND.seat : true;
      const pend = (FIND.who ? pendEvery : pendAll).filter(match); // 학번·이름으로 찾으면 다른 줄 기록도 보여 준다
      const given = all.filter((x) => x.stamped).sort((a, b) => ms(b.stampedAt) - ms(a.stampedAt));
      if (FIND.label) fo = `<p class="find-on">${icon("search")}<span><b>${esc(FIND.label)}</b> 찾는 중 · <b class="num">${pend.length}</b>건${FIND.who ? ` · 오늘 이 학생의 게임 <b class="num">${all.filter((x) => x.who === FIND.who).length}</b>판` : ""}</span><button type="button" class="btn sm ghost" data-findx>${icon("close")}모두 보기</button></p>`;
      const item = (x) => {
        const cell = x._n ? x._n + 1 : 0, prize = cell && STAMP.prizes[cell], full = cell > STAMP.cells;
        const isCap = cell === STAMP.cells, capOk = !!(V.live && capPlan(V.live).avail);
        return `<li class="stp card${x._n === 1 ? " first" : ""}">
            <span class="rw-seat"><b class="num">${x.seat || "?"}</b><small>번 자리</small></span>
            <span class="rw-main"><span class="rw-g">${gicon(x.gid, 28)}<b>${esc(title(x.gid))}</b>${x.rank ? `<span class="chip c-rank">${icon("medal")}${x.rank}등</span>` : ""}</span>
              <span class="rw-sub">${esc(relTime(x.at))}${x._n ? ` · 오늘 <b class="num">${x._n}</b>번째 게임 → 도장판 <b class="num">${cell}</b>칸째` : " · 학번 없이 입장 (선생님·손님)"}</span>
              ${x._n === 1 ? `<span class="stp-tip first">${icon("gift")}첫 게임이에요: 도장판 <b>2칸</b>에 찍어요 (1칸은 뒷문에서 받은 입장 선물)</span>` : ""}
              ${zn && x.seat && seatZone(x.seat) !== zn ? `<span class="stp-tip">${icon("info")}${seatZone(x.seat)}번 줄 자리예요. 여기서 찍어 줘도 괜찮아요</span>` : ""}
              ${prize && !isCap ? `<span class="stp-tip prize">${icon("sparkle")}<b class="num">${cell}</b>칸 선물: <b>${esc(prize)}</b></span>` : ""}
              ${isCap ? (capOk ? `<span class="stp-tip prize">${icon("sparkle")}<b class="num">${cell}</b>칸 완성! 도장 찍고 <b>"기획자에게 가서 키캡 받아요"</b>라고 말해요</span>` : `<span class="stp-tip prize">${icon("gift")}<b class="num">${cell}</b>칸 완성! 지금은 키캡 몫이 없어요 → <b>더 좋은 간식</b>을 줘요</span>`) : ""}
              ${full ? `<span class="stp-tip">${icon("check")}도장판이 이미 다 찼어요. 도장은 안 찍고 <b>'확인'</b>만 눌러요</span>` : ""}</span>
            <button class="btn ${full ? "" : "primary"}" data-stamp="${esc(x.id)}"${isCap ? ` data-cap="${capOk ? "wait" : "snack"}"` : ""}>${icon(full ? "check" : "stamp")}<span>${full ? "확인" : "도장 줌"}</span></button></li>`;
      };
      sb.innerHTML = `${kh("st", `${icon("stamp")}도장 줄 사람 <small class="num">${pend.length}명${FIND.label ? ` / 전체 ${pendAll.length}명` : ""}</small>`)}${fo}
        <div class="k-scroll" data-ks="st">${pend.length ? `<ul class="stp-list">${pend.map(item).join("")}</ul>`
          : `<p class="empty-line">${icon(FIND.label ? "search" : "check")}${FIND.label ? "찾는 기록이 없어요. 별점까지 남겼는지 물어봐 주세요" : "지금 도장 줄 사람이 없어요"}</p>`}
        <p class="mini-hint">학생 말과 자리·게임이 맞는지 보고 찍어요. 학생 도장판과 칸 수가 다르면 도장판을 믿어요.</p>
        <details data-kd="stg"><summary>${icon("history")}도장 준 기록 <span class="num">${given.length}</span>개</summary>
          ${given.length ? `<ul class="rw-done">${given.slice(0, 60).map((x) => `<li><span class="num">${x.seat || "?"}번</span><span>${esc(title(x.gid))}</span><span class="dl-t">${esc(relTime(x.stampedAt))}</span><button class="btn sm ghost" data-unstamp="${esc(x.id)}">취소</button></li>`).join("")}</ul>` : `<p class="empty-line">아직 없어요</p>`}</details></div>`;
    }
    $("[data-rew]", box).innerHTML = rewardsHtml();
  }
  async function doorClick(e) {
    const st = e.target.closest("[data-stamp]"), us = e.target.closest("[data-unstamp]"), kc = e.target.closest("[data-kc]");
    const gb = e.target.closest("[data-give]"), ub = e.target.closest("[data-undo]");
    if (st) { busy(st, true, "저장 중…"); try { const cp = st.dataset.cap; await ops.stampDone(st.dataset.stamp, true, cp); toast(cp === "wait" ? "도장 줌 · 학생을 기획자에게 보내 주세요 (키캡)" : cp === "snack" ? "도장 줌 · 더 좋은 간식을 줘요" : "도장 줌으로 표시했어요"); } catch (err) { busy(st, false); toast("저장하지 못했어요", true); } }
    if (us) { if (!(await confirmBox("도장 준 기록을 취소할까요?", "다시 '도장 줄 사람' 목록으로 돌아가요.", { ok: "취소하기" }))) return; try { await ops.stampDone(us.dataset.unstamp, false, null); } catch (err) { toast("바꾸지 못했어요", true); } }
    if (kc) {
      const give = kc.dataset.kc === "-1";
      if (give && !(await confirmBox("키캡을 1개 드릴까요?", `목록에 없는 학생에게만 써요. 목록에 있으면 '도장 + 키캡 줌'을 눌러요 (두 번 세지 않게).`, { ok: "드렸어요" }))) return;
      if (!give && !(await confirmBox("키캡 수를 1개 되돌릴까요?", "실수로 '키캡 1개 드림'을 눌렀을 때만 써요.", { ok: "되돌리기" }))) return;
      busy(kc, true, "저장 중…");
      try { const left = await ops.giveKeycap(give ? -1 : 1); toast(give ? (left ? `키캡 ${left}개 남았어요` : "마지막 키캡이었어요! 이제 더 좋은 간식으로 드려요") : "키캡 수를 1개 되돌렸어요"); }
      catch (err) { busy(kc, false); toast(err && err.code === "none" ? "남은 키캡이 없어요" : "저장하지 못했어요", true); }
    }
    if (gb) { busy(gb, true, "저장 중…"); try { await ops.giveReward(gb.dataset.give, true); toast("지급 완료로 표시했어요"); } catch (err) { busy(gb, false); toast("저장하지 못했어요", true); } }
    if (ub) { if (!(await confirmBox("지급 완료를 취소할까요?", "다시 '줄 사람' 목록으로 돌아가요.", { ok: "취소하기" }))) return; try { await ops.giveReward(ub.dataset.undo, false); } catch (err) { toast("바꾸지 못했어요", true); } }
  }
  function rewardsHtml() {
    if (V.err && !V.rewards) return `<p class="note danger">${icon("alert")}<span>추가 간식 목록을 불러오지 못했어요 (${esc(V.err)}).</span></p>`;
    if (!V.rewards) return `<p>불러오는 중…</p>`;
    const cap = S.feat.rewardCap | 0, top = S.feat.rewardTop | 0;
    const zr = ZONE(), pend = V.rewards.filter((x) => !x.given && (!zr || !x.seat || seatZone(x.seat) === zr)).sort((a, b) => ms(a.at) - ms(b.at));
    const given = V.rewards.filter((x) => x.given).sort((a, b) => ms(b.givenAt) - ms(a.givenAt));
    const got = (who) => (who ? given.filter((y) => y.who === who).length : 0);
    const card = (x) => {
      const g = gameById(x.gid), n = got(x.who), over = cap && n >= cap;
      return `<li class="rw card${over ? " over" : ""}" data-id="${esc(x.id)}">
        <span class="rw-seat"><b class="num">${x.seat || "?"}</b><small>번 자리</small></span>
        <span class="rw-main"><span class="rw-g">${g ? `<img src="${safeImg(g.icon)}" alt="" width="28" height="28">` : ""}<b>${esc(g ? g.title : "게임")}</b><span class="chip c-rank">${icon("medal")}${x.rank}등</span></span>
          <span class="rw-sub"><span class="num">${esc(runText(x, g && g.scoreRule))}</span> · ${esc(x.nick || "닉네임 없음")} · ${esc(relTime(x.at))}</span>
          ${x.who ? `<span class="rw-cap${over ? " warn" : ""}">${over ? `${icon("alert")}이 학생은 이미 ${n}개 받았어요 (한 사람당 최대 ${cap}개)` : n ? `이 학생은 지금까지 ${n}개 받았어요${cap ? ` (최대 ${cap}개)` : ""}` : "처음 받는 학생이에요"}</span>` : `<span class="rw-cap">학번 없이 입장한 기록이에요 (선생님·외부)</span>`}</span>
        <button class="btn primary" data-give="${esc(x.id)}">${icon("gift")}<span>지급 완료</span></button></li>`;
    };
    return `${kh("rw", `${icon("medal")}랭킹 추가 간식 <small class="num">${pend.length}명</small>`)}
      <div class="k-scroll" data-ks="rw"><p class="mini-hint">${top ? `랭킹 <b>${top}등</b> 안에 새로 든 기록이 올라와요. 도장과 별개로 주는 간식이에요.` : "관리자가 추가 간식을 꺼 두었어요 (0등까지)."} 학생이 보여 주는 결과 화면과 자리 번호를 확인하고 주세요.${cap ? ` 한 사람당 최대 <b>${cap}개</b>예요.` : ""}</p>
      ${pend.length ? `<ul class="rw-list">${pend.map(card).join("")}</ul>` : `<p class="empty-line">${icon("check")}지금 줄 사람이 없어요</p>`}
      <details data-kd="rwg"><summary>${icon("history")}지급 완료 <span class="num">${given.length}</span>개</summary>
        ${given.length ? `<ul class="rw-done">${given.slice(0, 50).map((x) => { const g = gameById(x.gid); return `<li><span class="num">${x.seat || "?"}번</span><span>${esc(g ? g.title : "게임")} ${x.rank}등 · ${esc(x.nick || "닉네임 없음")}</span><span class="dl-t">${esc(relTime(x.givenAt))}</span><button class="btn sm ghost" data-undo="${esc(x.id)}">취소</button></li>`; }).join("")}</ul>` : `<p class="empty-line">아직 없어요</p>`}</details></div>`;
  }

  /* ===== 관리자 한눈에: 발표회 전체 상황을 한 화면에. 칸을 누르면 그 화면으로 ===== */
  const hmOf = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  function periodNow() {
    const d = new Date(), mins = d.getHours() * 60 + d.getMinutes();
    const sl = CAP_SLOTS.map((x) => ({ ...x, a: hmOf(x.t), b: hmOf(x.end) }));
    const cur = sl.find((x) => mins >= x.a && mins < x.b);
    if (cur) return { t: cur.label, s: `${cur.end}까지 · ${cur.b - mins}분 남음` };
    if (mins < sl[0].a) return { t: "시작 전", s: `${sl[0].t}에 ${sl[0].label} 시작` };
    if (mins >= sl[sl.length - 1].b) return { t: "끝났어요", s: `${sl[sl.length - 1].end}에 끝남` };
    const nx = sl.find((x) => x.a > mins); return { t: "쉬는 시간", s: `${nx.t}에 ${nx.label} 시작` };
  }
  function drawHQ() {
    if (!alive() || tab !== "hq") return;
    if (V.err && !V.seats) { box.innerHTML = `<p class="note danger">${icon("alert")}<span>좌석을 불러오지 못했어요 (${esc(V.err)}).</span></p>`; return; }
    const seats = V.seats || [], q = V.queue || [], done = V.done || [], rew = V.rewards || [], live = V.live, pings = V.pings || {};
    const count = (k) => seats.filter((x) => x.state === k).length;
    const people = q.reduce((a, x) => a + (x.people | 0), 0), maxWait = q.length ? Math.max(...q.map((x) => elapsedMin(x.at))) : 0;
    const pend = done.filter((x) => !x.stamped && elapsedMin(x.at) < 40);
    const pz = [1, 2, 3].map((zz) => pend.filter((x) => x.seat && seatZone(x.seat) === zz).length);
    const rz = [1, 2, 3].map((zz) => rew.filter((x) => !x.given && x.seat && seatZone(x.seat) === zz).length);
    const rp = rew.filter((x) => !x.given).length;
    const plan = live ? capPlan(live) : null, cw = capWait().length;
    const age = (id) => { const pg = pings[id], t = pg && ms(pg.at); return t ? (Date.now() - t) / 1000 : -1; };
    const live2 = (id) => { const a = age(id); return a >= 0 && a < 150; };
    const use = seats.filter((x) => x.state !== "off").map((x) => x.n), pcOn = use.filter((n) => live2(String(n))).length;
    const pr = periodNow();
    // 주의할 것: [이동할 화면, 단계, 문장]
    const al = [];
    seats.forEach((x) => {
      const m = elapsedMin(x.since);
      if (x.state === "busy" && m >= SEAT.longMin) al.push(["seats", "warn", `${x.n}번 자리 사용 중 ${m}분 — 게임이 멈췄는지 봐 주세요`]);
      if (x.state === "held" && m >= 3) al.push(["seats", "warn", `${x.n}번 자리 안내 중 ${m}분째 — 학생이 앉았는지 봐 주세요`]);
    });
    q.forEach((x, i) => { const m = elapsedMin(x.at); if (m >= 10) al.push(["seats", "warn", `대기 ${i + 1}번째 팀(${x.people}명)이 ${m}분째 기다려요`]); });
    pz.forEach((n, i) => { if (n >= 4) al.push([`door/${i + 1}`, "warn", `앞문 ${i + 1}번 줄에 도장 기다리는 학생 ${n}명 — 도우미를 보내 주세요`]); });
    if (cw) al.push(["cap", "info", `키캡 받으러 올 학생 ${cw}명`]);
    if (plan && !plan.total) al.push(["cap", "warn", "키캡 수를 아직 안 넣었어요"]);
    else if (plan && !plan.avail && plan.left && plan.slot) al.push(["cap", "info", `${plan.slot.label} 키캡 몫이 다 나갔어요${plan.next ? ` · 다음 몫 ${plan.next.t}` : ""} (앞문은 더 좋은 간식)`]);
    if (V.pings) {
      const off = use.filter((n) => !live2(String(n)));
      if (off.length) al.push(["ready", "warn", `좌석 PC ${off.join("·")}번 신호 없음 — 포털이 꺼졌는지 봐 주세요`]);
      if (!live2("tv")) al.push(["ready", "warn", "전광판(TV) 신호가 없어요"]);
    }
    al.sort((a, b) => (a[1] === "warn" ? 0 : 1) - (b[1] === "warn" ? 0 : 1));
    const tile = (go, ic, big, lbl, sub, cls = "") => `<button type="button" class="hq-tile${cls}" ${go ? `data-go="${go}"` : "disabled"}>${icon(ic)}<b class="num">${big}</b><span>${lbl}</span>${sub ? `<small>${sub}</small>` : ""}</button>`;
    const mtile = (n) => {
      const x = seats.find((y) => y.n === n);
      if (!x) return `<span class="seat s-none" aria-hidden="true"><span class="seat-n num">${n}</span></span>`;
      const m = elapsedMin(x.since), long = (x.state === "busy" && m >= SEAT.longMin) || (x.state === "held" && m >= 3);
      return `<span class="seat s-${x.state}${long ? " long" : ""}"><span class="seat-n num">${n}</span><span class="seat-s">${STATE[x.state]}${x.state === "busy" ? ` ${m}분` : ""}</span></span>`;
    };
    keepView(() => { box.innerHTML = `<div class="hq">
      <div class="hq-tiles">
        ${tile("", "clock", esc(pr.t), "지금", esc(pr.s), " now")}
        ${tile("seats", "seat", count("free"), "빈자리", `사용 중 ${count("busy")} · 안내 중 ${count("held")}`)}
        ${tile("seats", "users", `${q.length}팀`, "대기 줄", q.length ? `${people}명 · 가장 오래 ${maxWait}분` : "기다리는 팀 없음", maxWait >= 10 ? " warn" : "")}
        ${tile("door", "stamp", pend.length, "도장 기다림", `1줄 ${pz[0]} · 2줄 ${pz[1]} · 3줄 ${pz[2]}`, pz.some((n) => n >= 4) ? " warn" : "")}
        ${tile("cap", "key", plan ? plan.avail : "–", "지금 줄 수 있는 키캡", plan ? `받으러 올 학생 ${cw}명 · 전체 ${plan.left}/${plan.total}` : "불러오는 중", cw ? " hot" : "")}
        ${tile("door", "medal", rp, "랭킹 간식 대기", "앞문에서 줘요")}
        ${tile("ready", "monitor", `${pcOn}/${use.length}`, "좌석 PC 켜짐", `전광판 ${V.pings ? (live2("tv") ? "켜짐" : "신호 없음") : "…"}`, V.pings && (pcOn < use.length || !live2("tv")) ? " warn" : "")}
      </div>
      <div class="hq-main">
        <section class="card panel hq-map"><div class="k-h"><h2>${icon("seat")}좌석</h2><button type="button" class="btn sm ghost" data-go="seats">좌석·대기 열기 ${icon("right")}</button></div>
          <div class="seatmap mini" data-go="seats">${seats.length ? seatGrid(mtile) : `<p class="empty-line">좌석을 먼저 만들어 주세요</p>`}</div></section>
        <section class="card panel hq-alert"><div class="k-h"><h2>${icon("alert")}주의할 것 <small class="num">${al.length}</small></h2></div>
          <div class="k-scroll" data-ks="al">${al.length ? `<ul class="hq-al">${al.map(([go, lv, t]) => `<li><button type="button" class="${lv}" data-go="${go}">${icon(lv === "warn" ? "alert" : "info")}<span>${esc(t)}</span>${icon("right")}</button></li>`).join("")}</ul>` : `<p class="empty-line ok">${icon("check")}지금은 살펴볼 게 없어요</p>`}</div></section>
        <section class="card panel hq-doors"><div class="k-h"><h2>${icon("stamp")}앞문 줄별</h2></div>
          <div class="hq-z">${[1, 2, 3].map((zz) => `<button type="button" data-go="door/${zz}" class="${pz[zz - 1] >= 4 ? "warn" : ""}"><b>${zz}번 줄</b><span>도장 <b class="num">${pz[zz - 1]}</b> · 간식 <b class="num">${rz[zz - 1]}</b></span></button>`).join("")}</div></section>
      </div></div>`; });
    box.onclick = (e) => { const g = e.target.closest("[data-go]"); if (g) location.hash = "#/staff/" + g.dataset.go; };
  }

  /* ===== 키캡 (관리자만): 교시마다 1/3씩 풀림 · 받으러 온 학생에게 주기 ===== */
  function drawCap() {
    if (!alive() || tab !== "cap") return;
    const live = V.live;
    if (!live) { box.innerHTML = V.lerr ? `<p class="note danger">${icon("alert")}<span>키캡 정보를 불러오지 못했어요 (${esc(V.lerr)}).</span></p>` : `<div class="card panel"><p>불러오는 중…</p></div>`; return; }
    const pl = capPlan(live), wait = capWait();
    const hist = (V.done || []).filter((x) => x.cap === "key" || x.cap === "snack").sort((a, b) => ms(b.stampedAt) - ms(a.stampedAt));
    const row = (x, acts) => `<li class="cw card"><span class="rw-seat"><b class="num">${x.seat || "?"}</b><small>번 자리</small></span>
      <span class="rw-main"><span class="rw-g">${gicon(x.gid, 26)}<b>${esc(title(x.gid))}</b></span><span class="rw-sub">도장판 ${STAMP.cells}칸 완성 · ${esc(relTime(x.stampedAt || x.at))}</span></span>${acts}</li>`;
    keepView(() => { box.innerHTML = `<div class="capv">
      <section class="card panel cap-now"><div class="k-h"><h2>${icon("key")}키캡 지금</h2></div>
        <div class="k-scroll" data-ks="cn">
        <div class="cap-big"><b class="num${pl.avail ? "" : " out"}">${pl.avail}</b><span>개 지금 줄 수 있어요<small>${!pl.total ? "아래에서 키캡 수를 먼저 넣어요" : !pl.split ? "나눠 풀기 꺼짐 · 남은 키캡 전부" : pl.slot ? `${esc(pl.slot.label)} 몫까지 풀렸어요` : `${CAP_SLOTS[0].t} ${CAP_SLOTS[0].label}에 처음 풀려요`}</small></span></div>
        <p class="cap-left">남은 키캡 <b class="num">${pl.left}</b> / ${pl.total}개 · 준 키캡 <b class="num">${pl.given}</b>개</p>
        <ol class="cap-slots">${CAP_SLOTS.map((x, i) => `<li class="${pl.split && i <= pl.idx ? "on" : ""}${pl.next === x ? " nx" : ""}"><b>${esc(x.label)}</b><span class="num">${x.t}~${x.end}</span><small>${pl.share[i]}개${!pl.split ? "" : i <= pl.idx ? " · 풀림" : pl.next === x ? " · 다음" : ""}</small></li>`).join("")}</ol>
        <div class="cap-ctl">
          <span class="switch-row"><button type="button" class="toggle" role="switch" aria-checked="${pl.split}" data-split aria-label="교시별로 나눠 풀기"></button><span>교시별로 나눠 풀기 <small>끄면 남은 키캡을 바로 다 줄 수 있어요</small></span></span>
          ${pl.split && pl.idx < CAP_SLOTS.length - 1 && pl.total ? `<button type="button" class="btn sm" data-capnext>${icon("plus")}<span>${esc(CAP_SLOTS[pl.idx + 1].label)} 몫 지금 풀기</span></button>` : ""}
          ${pl.split && (live.capManual | 0) > 0 ? `<button type="button" class="btn sm ghost" data-capauto>시간대로 되돌리기</button>` : ""}
        </div>
        <details data-kd="capset" ${pl.total ? "" : "open"}><summary>${icon("edit")}키캡 수 정하기 · 예외</summary>
          <form class="cap-form" data-capf novalidate><label class="field"><span>준비한 키캡</span><input class="input num" name="total" type="number" min="0" max="500" inputmode="numeric" value="${pl.total}"></label>
            <label class="field"><span>지금 남은 키캡</span><input class="input num" name="left" type="number" min="0" max="500" inputmode="numeric" value="${pl.left}"></label>
            <button class="btn primary" type="submit">${icon("check")}저장</button></form>
          <p class="mini-hint">교시마다 준비한 수의 1/3씩 풀리고, 남은 몫은 다음 교시로 넘어가요. 목록 없이 키캡을 줬거나 잘못 셌을 때만 아래 단추를 써요.</p>
          <div class="row-acts"><button type="button" class="btn sm ghost" data-kc="-1">1개 뺌</button><button type="button" class="btn sm ghost" data-kc="1">1개 되돌리기</button></div></details>
        </div></section>
      <section class="card panel cap-wait"><div class="k-h"><h2>${icon("users")}키캡 받으러 올 학생 <small class="num">${wait.length}명</small></h2></div>
        <div class="k-scroll" data-ks="cw">${wait.length ? `<ul class="rw-list">${wait.map((x) => row(x, `<span class="cw-acts"><button type="button" class="btn primary" data-capgive="${esc(x.id)}">${icon("key")}<span>키캡 줌</span></button><button type="button" class="btn sm ghost" data-capsnack="${esc(x.id)}">좋은 간식으로</button></span>`)).join("")}</ul>`
          : `<p class="empty-line">${icon("check")}지금 받으러 올 학생이 없어요</p>`}
          <p class="mini-hint">앞문에서 ${STAMP.cells}칸 도장을 찍으면 여기에 떠요. 학생의 자리 번호와 다 찬 도장판을 보고 줘요.</p></div></section>
      <section class="card panel cap-hist"><div class="k-h"><h2>${icon("history")}준 기록 <small class="num">${hist.length}</small></h2></div>
        <div class="k-scroll" data-ks="ch">${hist.length ? `<ul class="rw-done">${hist.slice(0, 80).map((x) => `<li><span class="num">${x.seat || "?"}번</span><span>${x.cap === "key" ? "키캡" : "좋은 간식"} · ${esc(title(x.gid))}</span><span class="dl-t">${esc(relTime(x.stampedAt || x.at))}</span><button type="button" class="btn sm ghost" data-capundo="${esc(x.id)}" data-kind="${x.cap}">취소</button></li>`).join("")}</ul>` : `<p class="empty-line">아직 없어요</p>`}</div></section>
    </div>`; });
    box.onclick = capClick; box.onsubmit = capSubmit;
  }
  async function capClick(e) {
    const g = e.target.closest("[data-capgive]"), sn = e.target.closest("[data-capsnack]"), un = e.target.closest("[data-capundo]");
    const nx = e.target.closest("[data-capnext]"), au = e.target.closest("[data-capauto]"), sp = e.target.closest("[data-split]"), kc = e.target.closest("[data-kc]");
    const pl = capPlan(V.live || {});
    try {
      if (g) {
        if (!pl.left) return toast("남은 키캡이 없어요. '좋은 간식으로'를 눌러요", true);
        if (!pl.avail && !(await confirmBox("이번 교시 몫을 다 줬어요", `그래도 키캡을 줄까요? 다음 몫은 ${pl.next ? pl.next.t : "없어요"}. 주면 다음 교시 몫에서 빠져요.`, { ok: "그래도 주기" }))) return;
        busy(g, true, "저장 중…"); const left = await ops.giveKeycap(-1); await ops.setCap(g.dataset.capgive, "key");
        toast(left ? `키캡을 줬어요 · ${left}개 남음` : "마지막 키캡이었어요!");
      }
      if (sn) { busy(sn, true, "…"); await ops.setCap(sn.dataset.capsnack, "snack"); toast("좋은 간식으로 줬다고 적었어요"); }
      if (un) {
        const key = un.dataset.kind === "key";
        if (!(await confirmBox("이 기록을 취소할까요?", key ? "키캡 수가 1개 다시 늘고, 이 학생은 '받으러 올 학생'으로 돌아가요." : "이 학생은 '받으러 올 학생'으로 돌아가요.", { ok: "취소하기" }))) return;
        if (key) await ops.giveKeycap(1);
        await ops.setCap(un.dataset.capundo, "wait"); toast("취소했어요");
      }
      if (nx) { if (!(await confirmBox(`${CAP_SLOTS[pl.idx + 1].label} 몫을 지금 풀까요?`, "발표회 시간이 당겨졌을 때 써요. 앞문 화면에 바로 '키캡 있음'이 떠요.", { ok: "지금 풀기" }))) return; await ops.saveLive({ capManual: pl.idx + 2 }); toast("다음 몫을 풀었어요"); }
      if (au) { await ops.saveLive({ capManual: 0 }); toast("시간표대로 풀리게 했어요"); }
      if (sp) { await ops.saveLive({ capSplit: !pl.split }); toast(pl.split ? "나눠 풀기를 껐어요 (남은 키캡 전부)" : "교시별로 나눠 풀어요"); }
      if (kc) {
        const give = kc.dataset.kc === "-1";
        if (!(await confirmBox(give ? "키캡 수를 1개 뺄까요?" : "키캡 수를 1개 되돌릴까요?", give ? "목록에 없는 학생에게 줬을 때만 써요. 전광판에 축하 화면이 떠요." : "잘못 뺐을 때만 써요.", { ok: give ? "1개 빼기" : "되돌리기" }))) return;
        await ops.giveKeycap(give ? -1 : 1); toast("바꿨어요");
      }
    } catch (err) { toast(err && err.code === "none" ? "남은 키캡이 없어요" : err && err.code === "full" ? "준비한 수보다 많아질 수 없어요" : "저장하지 못했어요", true); drawCap(); }
  }
  async function capSubmit(e) {
    const f = e.target.closest("[data-capf]"); if (!f) return;
    e.preventDefault();
    const total = Number(f.total.value), left = Number(f.left.value);
    if (!Number.isInteger(total) || total < 0 || total > 500) return toast("키캡 수는 0~500 사이로 넣어 주세요", true);
    if (!Number.isInteger(left) || left < 0 || left > total) return toast("남은 수는 0부터 준비한 수까지예요", true);
    const b = $("button[type=submit]", f); busy(b, true, "저장 중…");
    try { await ops.saveLive({ keycapTotal: total, keycapLeft: left }); toast("키캡 수를 저장했어요"); } catch (err) { busy(b, false); toast("저장하지 못했어요 (" + ((err && err.code) || "오류") + ")", true); }
  }

  /* ===== 준비 점검: 틀은 한 번만 그리고, 신호·설정 상태만 바꾼다 (입력 중인 문구가 지워지지 않게) ===== */
  let readyDrawn = false, formDirty = false;
  function drawReady() {
    if (!alive() || tab !== "ready") return;
    if (!readyDrawn) readyShell();
    const pings = V.pings || {}, seats = V.seats || [];
    const age = (id) => { const p = pings[id]; const t = p && ms(p.at); return t ? Math.max(0, Math.round((Date.now() - t) / 1000)) : -1; };
    const ageTxt = (s) => s < 0 ? "신호 없음" : s < 150 ? "켜짐" : s < 3600 ? `${Math.floor(s / 60)}분 전` : "오래됨";
    const lvl = (s) => s < 0 ? "none" : s < 150 ? "ok" : "old";
    const by = Object.fromEntries(seats.map((x) => [x.n, x]));
    const use = seats.filter((x) => x.state !== "off").map((x) => x.n);
    const okN = use.filter((n) => lvl(age(String(n))) === "ok").length;
    const tile = (n) => {
      const x = by[n], s = age(String(n)), l = lvl(s), off = x && x.state === "off";
      return `<span class="seat ping p-${off ? "off" : l}" role="img" aria-label="${n}번 자리 PC, ${off ? "사용 안 함" : ageTxt(s)}"><span class="seat-n num">${n}</span><span class="seat-s">${off ? "안 씀" : ageTxt(s)}</span>${pings[n] && pings[n].v && pings[n].v !== APP_V ? `<span class="seat-t">옛 버전</span>` : ""}</span>`;
    };
    $("[data-pings]", box).innerHTML = `${V.perr && !V.pings ? `<p class="note danger">${icon("alert")}<span>신호를 불러오지 못했어요 (${esc(V.perr)}). 관리자가 새 보안 규칙(4차)을 게시했는지 확인해 주세요.</span></p>` : ""}
      <p class="status-line"><span class="chip ${okN === use.length && use.length ? "c-free" : "c-held"}">${icon("monitor")}쓰는 좌석 PC <b class="num">${okN}</b> / ${use.length}대 켜짐</span>
        <span class="chip ${lvl(age("tv")) === "ok" ? "c-free" : "c-off"}">${icon("tv")}전광판 ${ageTxt(age("tv"))}</span></p>
      <div class="seatmap">${seats.length ? seatGrid(tile) : `<p class="empty-line">좌석을 먼저 만들어 주세요 (좌석·대기 탭)</p>`}</div>`;
    const cfg = S.cfg || {};
    const flags = [
      ["사이트 공개", !!cfg.siteOpen], ["컴퓨터실 모드 (입장 화면)", cfg.playMode === "lab"], ["랭킹 보이기", !!S.feat.rankOn], ["좌석 자동 표시", !!S.feat.seatOn],
      ["키캡 수 입력", !!(V.live && V.live.keycapTotal)], ["전광판 신호", lvl(age("tv")) === "ok"]
    ];
    $("[data-flags]", box).innerHTML = flags.map(([l, on]) => `<li class="${on ? "on" : ""}">${icon(on ? "check" : "alert")}<span>${l}</span><b>${on ? "됨" : "안 됨"}</b></li>`).join("");
    const f = $("[data-livef]", box), live = V.live;
    $("[data-lerr]", box).hidden = !(V.lerr && !live);
    if (live && !formDirty) f.ticker.value = live.ticker || "";
  }
  function readyShell() {
    readyDrawn = true;
    let checks = {}; try { checks = JSON.parse(localStorage.getItem("ks-check") || "{}"); } catch (e) {}
    const doneN = CHECK.filter(([k]) => checks[k]).length;
    box.innerHTML = `<section class="card panel ck-panel" data-ckp>
        <div class="ck-head"><h2>${icon("list")}발표회 30분 전 점검표</h2><span class="ck-prog"><b class="num" data-ckn>${doneN}</b> / ${CHECK.length} 완료</span><span class="ck-bar" aria-hidden="true"><i data-ckbar style="width:${Math.round((doneN / CHECK.length) * 100)}%"></i></span></div>
        <p class="mini-hint">위에서부터 차례로 확인하고 체크해요. 체크 표시는 이 기기에만 저장돼요.</p>
        <ul class="checklist big">${CHECK.map(([k, l], i) => `<li><label><input type="checkbox" data-ck="${k}" ${checks[k] ? "checked" : ""}><span class="ck-n num">${i + 1}</span><span>${esc(l)}</span></label></li>`).join("")}</ul>
        <div class="row-acts"><button class="btn sm ghost" data-ckreset>점검표 지우기</button></div></section>
      <div class="ad-grid ready-grid">
      <section class="card panel"><h2>${icon("wifi")}기기 신호 <small>좌석 PC는 1분마다 신호를 보내요</small></h2>
        <div data-pings></div>
        <p class="mini-hint">'신호 없음'이면 그 PC에서 포털이 안 열렸거나 자리 번호가 지워진 거예요. 그 PC 주소창에 <b class="num">…/#/seat</b>를 붙여 열고 자리 설정 코드를 넣은 뒤 숫자판에서 번호를 누르면 다시 정해져요. 좌석 기능이 켜져 있고 사이트가 공개 중일 때만 신호를 보내요.</p></section>
      <div class="st-side">
        <section class="card panel"><h2>${icon("shield")}설정 상태</h2><ul class="flags" data-flags></ul></section>
        <section class="card panel"><h2>${icon("tv")}전광판 띠 문구</h2>
          <p class="note danger" data-lerr hidden>${icon("alert")}<span>전광판 설정을 불러오지 못했어요. 관리자가 새 보안 규칙(4차)을 게시했는지 확인해 주세요.</span></p>
          <form class="live-form" data-livef novalidate>
            <p class="mini-hint">${icon("key")} 키캡 수는 관리자 화면의 <b>'키캡'</b> 탭에서만 바꿔요.</p>
            <label class="field"><span>전광판 아래 띠 문구 <small>한 줄에 하나 · 400자까지</small></span><textarea class="input" name="ticker" rows="5" maxlength="400" placeholder="예: 게임 한 판마다 도장 하나!"></textarea></label>
            <div class="row-acts"><button class="btn primary" type="submit">${icon("check")}저장</button><button class="btn ghost" type="button" data-sample>예시 문구 넣기</button><button class="btn" type="button" data-test>${icon("sparkle")}시험 축하 화면</button></div>
          </form>
          <p class="mini-hint">띠에는 이 문구와 함께 남은 키캡 수, 빈자리 수, 게임 만든 사람이 자동으로 지나가요. '시험 축하 화면'은 전광판에만 잠깐 떠요.</p></section></div></div>`;
    const f = $("[data-livef]", box);
    f.addEventListener("input", () => { formDirty = true; });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $("button[type=submit]", f); busy(btn, true, "저장 중…");
      try { await ops.saveLive({ ticker: f.ticker.value.trim() }); formDirty = false; toast("전광판 설정을 저장했어요"); } catch (err) { toast("저장하지 못했어요 (" + ((err && err.code) || "오류") + ")", true); }
      busy(btn, false);
    });
    $("[data-sample]", f).addEventListener("click", () => {
      formDirty = true;
      f.ticker.value = ["게임 한 판마다 도장 하나! 앞문에서 자리 번호를 말해 주세요", "도장판 " + Object.keys(STAMP.prizes).filter((k) => k > 1).map((k) => `${k}칸 ${STAMP.prizes[k]}`).join(" · "), "랭킹 3등 안에 들면 추가 간식도 있어요", "다른 게임도 하고 싶으면 뒷문 줄에 다시 서 주세요"].join("\n");
    });
    $("[data-test]", f).addEventListener("click", async (e) => {
      const b = e.currentTarget; busy(b, true, "보내는 중…");
      try { await ops.saveLive({}, { kind: "test", n: 0 }); toast("전광판에 시험 축하 화면을 보냈어요"); } catch (err) { toast("보내지 못했어요", true); }
      busy(b, false);
    });
    const saveChecks = () => {
      const ck = {}; $$("[data-ck]", box).forEach((x) => { if (x.checked) ck[x.dataset.ck] = true; }); try { localStorage.setItem("ks-check", JSON.stringify(ck)); } catch (e) {}
      const n = Object.keys(ck).length; $("[data-ckn]", box).textContent = n; $("[data-ckbar]", box).style.width = Math.round((n / CHECK.length) * 100) + "%";
      $("[data-ckp]", box).classList.toggle("all", n === CHECK.length);
    };
    $$("[data-ck]", box).forEach((c) => c.addEventListener("change", saveChecks));
    $("[data-ckreset]", box).addEventListener("click", () => { $$("[data-ck]", box).forEach((x) => { x.checked = false; }); saveChecks(); });
  }

  /* ===== 이 기기 ===== */
  function drawDevice() {
    const seat = mySeat();
    const base = location.href.split("#")[0];
    if (ROLE !== "all") {
      box.innerHTML = `<div class="ad-grid"><section class="card panel"><h2>${icon("key")}이 기기</h2>
        <p class="role-chip">${icon("key")}<b>${esc(STAFF_ROLES[ROLE].t)}</b> · ${esc(STAFF_ROLES[ROLE].d)}</p>
        <p>다른 역할의 화면은 이 기기에서 열리지 않아요. 역할을 바꾸려면 운영 모드를 끝내고, 그 역할의 코드를 새로 넣어요.</p>
        <h2 style="margin-top:18px">${icon("logout")}운영 모드 끝내기</h2><p>교대할 때는 끝내지 말고 기기를 그대로 다음 사람에게 넘겨요.</p>
        <button class="btn danger" data-leave>${icon("logout")}운영 모드 끝내기</button></section></div>`;
      $("[data-leave]", box).addEventListener("click", async () => {
        if (!(await confirmBox("운영 모드를 끝낼까요?", "다시 쓰려면 코드를 새로 넣어야 해요.", { ok: "끝내기" }))) return;
        S.entering = true; await ops.staffLeave(); S.user = null; S.role = { kind: "visitor" }; S.entering = false; ROLE = "all";
        location.hash = "#/"; toast("운영 모드를 끝냈어요");
      });
      return;
    }
    box.innerHTML = `<div class="ad-grid">
      <section class="card panel"><h2>${icon("seat")}이 컴퓨터를 좌석 PC로 정하기</h2>
        <p>컴퓨터실 PC마다 한 번씩, 그 컴퓨터에 붙은 번호를 넣어 주세요. 학생이 입장하면 그 자리가 자동으로 '사용 중'이 되고, 별점까지 끝내면 '빈자리'가 돼요.</p>
        <p class="status-line"><span class="chip">${seat ? `지금: <b class="num">${seat}</b>번 자리` : "아직 정하지 않았어요"}</span></p>
        <form class="row-acts" data-seatf novalidate><input class="input num" name="n" type="number" min="1" max="${SEAT.count}" value="${seat || ""}" inputmode="numeric" aria-label="자리 번호" style="max-width:120px"><button class="btn primary" type="submit">${icon("check")}저장</button>${seat && isAdmin() ? `<button class="btn ghost" type="button" data-clear>연결 풀고 지우기</button>` : ""}</form>
        ${seat && !isAdmin() ? `<p class="mini-hint">${icon("info")} 자리를 바꾸거나 지우려면 관리자에게 알려 주세요. 연결은 관리자만 풀 수 있어요.</p>` : ""}
        <p class="mini-hint">더 빠른 방법: 각 PC 주소창에 <b class="num">${esc(base)}#/seat</b> 를 열고 자리 설정 코드를 넣은 뒤 숫자판에서 자리 번호를 누르면 돼요. 운영 모드는 저절로 끝나요.</p>
        <p class="mini-hint">번호는 이 브라우저에만 저장돼요. 학교 컴퓨터를 다시 켜면 지워질 수 있으니, 발표회 날 아침에 '준비 점검'에서 확인해 주세요. 다 정했으면 아래 '운영 모드 끝내기'를 눌러 입장 화면으로 돌려 두세요.</p></section>
      <section class="card panel"><h2>${icon("tv")}큰 화면</h2><p>컴퓨터실 TV에는 실시간 랭킹 전광판을 띄워요. 새 1~3등과 키캡 지급 때 축하 화면이 떠요.</p>
        <div class="row-acts"><a class="btn" href="#/rank/tv">${icon("podium")}랭킹 전광판 열기</a></div>
        <h2 style="margin-top:18px">${icon("logout")}운영 모드 끝내기</h2>
        <p>${isAdmin() ? "관리자 계정은 언제나 운영 화면을 쓸 수 있어요. 로그아웃은 오른쪽 위에서 해요." : "이 기기에서 운영 화면을 닫고, 학생용 입장 화면으로 돌아가요. 다시 쓰려면 운영 코드를 넣어요."}</p>
        ${isAdmin() ? "" : `<button class="btn danger" data-leave>${icon("logout")}운영 모드 끝내기</button>`}</section></div>`;
    $("[data-seatf]", box).addEventListener("submit", async (e) => {
      e.preventDefault(); const n = Number(e.currentTarget.n.value), btn = $("button[type=submit]", e.currentTarget);
      if (!Number.isInteger(n) || n < 1 || n > SEAT.count) return toast(`1~${SEAT.count} 사이 번호를 넣어 주세요`, true);
      busy(btn, true, "정하는 중…");
      try { if (await claimSeat(n, isAdmin())) { toast(`이 컴퓨터를 ${n}번 자리로 정했어요`); drawDevice(); } else busy(btn, false); }
      catch (ex) { busy(btn, false); toast(seatErr(ex), true); }
    });
    const clr = $("[data-clear]", box); if (clr) clr.addEventListener("click", async () => {
      const n = mySeat();
      if (!(await confirmBox(`${n}번 자리 연결을 풀까요?`, "이 컴퓨터의 자리 번호가 지워지고, 그 자리는 다른 컴퓨터가 쓸 수 있게 돼요.", { ok: "연결 풀기" }))) return;
      try { if (seatLinked() === n) await ops.unlinkSeat(n); } catch (ex) { if (!(ex && ex.code === "permission-denied")) return toast("풀지 못했어요", true); }
      setMySeat(0); toast("자리 번호를 지웠어요"); drawDevice();
    });
    const lv = $("[data-leave]", box); if (lv) lv.addEventListener("click", async () => {
      if (!(await confirmBox("운영 모드를 끝낼까요?", mySeat() ? `이 컴퓨터는 ${mySeat()}번 자리로 남아요. 학생용 입장 화면으로 돌아가요.` : "학생용 화면으로 돌아가요.", { ok: "끝내기" }))) return;
      S.entering = true; await ops.staffLeave(); S.user = null; S.role = { kind: "visitor" }; S.entering = false;
      location.hash = "#/"; toast("운영 모드를 끝냈어요");
    });
  }
}
