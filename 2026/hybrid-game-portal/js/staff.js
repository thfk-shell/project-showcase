/* 안내 부원 운영 화면 (#/staff): 좌석·대기 줄 · 앞문(도장·키캡·추가 간식) · 준비 점검 · 이 기기
   + 좌석 PC 빠른 설정 (#/seat → 숫자판, 또는 #/seat/9). 운영 코드로 등록한 기기와 관리자 계정만 쓸 수 있다. 학번·이름은 이 화면에 나오지 않는다 */
import { $, $$, esc, safeImg, icon, nf, scoreText, runText, relTime, toast, openDialog, confirmBox, busy, auth, ops, SEAT, STAMP, APP_V, mySeat, setMySeat, elapsedMin, ms, pickSeats, whoKey, seatLinked } from "./lib.js";

const TABS = [["", "좌석·대기", "seat"], ["door", "앞문", "stamp"], ["ready", "준비 점검", "list"], ["device", "이 기기", "monitor"]];
const STATE = { free: "빈자리", held: "안내 중", busy: "사용 중", off: "사용 안 함" };
const SUB = {
  "": "뒷문: 몇 명이 왔는지 누르면 대기 줄에 들어가고, 앉을 자리를 추천해 줘요. 좌석은 실시간으로 바뀌어요.",
  door: "앞문: \"몇 번 자리였어요?\" 물어보고, 그 자리를 찾아 도장을 찍은 뒤 '도장 줌'을 눌러요. 키캡과 랭킹 추가 간식도 여기서 줘요.",
  ready: "발표회 30분 전에 여기서 모든 기기와 설정을 확인해요. 전광판 띠 문구와 키캡 수도 여기서 정해요.",
  device: "이 기기를 좌석 PC로 정하거나 운영 모드를 끝내요."
};
const CHECK = [
  ["admin", "관리자 설정: '발표회 당일' 단계 · 랭킹 보이기 · 좌석 자동 표시가 켜져 있어요 (아래 '설정 상태'가 모두 '됨')"],
  ["tv", "큰 화면(TV)에 관리자 계정으로 랭킹 전광판을 띄우고 전체 화면으로 했어요"],
  ["code", "전광판 위쪽에 입장 코드가 크게 보여요 (2분마다 바뀌면 남은 시간 고리도 보여요)"],
  ["pings", "아래 '기기 신호'에서 쓰는 좌석 PC가 모두 초록색이에요"],
  ["gate", "좌석 PC마다 입장 화면에 자리 번호가 보여요"],
  ["tablets", "뒷문 태블릿은 '뒷문 전체 화면', 앞문 태블릿은 '앞문' 탭을 열어 두었어요"],
  ["stuff", "도장판 · 도장 · 인주 · 입장 선물 간식 · 칸별 간식 · 키캡을 앞문에 놓고, 키캡 수를 아래에 넣었어요"],
  ["sound", "좌석 PC 소리를 꺼 두었어요 (포털 효과음은 켜져 있어서, 켜면 소리가 나요)"],
  ["test", "'시험 축하 화면'을 한 번 띄워서 전광판이 반응하는지 봤어요"],
  ["cards", "문 카드를 뒷문·앞문 태블릿 옆에 붙이고, 컴퓨터실 도우미가 '만약 ~라면' 카드를 한 장씩 가졌어요"]
];

export function render(app, ctx) {
  const { S, r, header, footer, isAdmin } = ctx;
  S.unmountFor = r.a + "/" + r.b;
  app.innerHTML = header() + `<main class="console staff" id="main"><div class="wrap"><div class="card panel"><p>확인하는 중…</p></div></div></main>` + footer();
  (async () => {
    const ok = isAdmin() || (S.user && S.user.isAnonymous && (await ops.isStaff(S.user)));
    if (r.a === "seat") return seatSetup(app, ctx, ok);
    if (ok && !S.loaded && S.cfg && (S.cfg.siteOpen || isAdmin())) { try { await ctx.reload(); } catch (e) {} }
    if (!document.contains($(".staff", app))) return;
    if (!ok) joinView(app, ctx); else mainView(app, ctx);
  })();
}

/* ---------- 운영 코드로 이 기기 등록 ---------- */
function codeForm(title, lead, btn) {
  return `<form class="gate-card card" novalidate>
    <div class="maint-art">${icon("seat")}</div>
    <h1>${title}</h1>
    <p>${lead}</p>
    <div class="gate-form">
      <label class="field"><span>운영 코드</span><input class="input big num" name="code" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="000000" spellcheck="false" required></label>
      <label class="field" data-labelf><span>이 기기 이름 <small>선택 · 예: 뒷문 태블릿</small></span><input class="input" name="label" maxlength="20" autocomplete="off" spellcheck="false"></label>
      <p class="note">${icon("shield")}<span>운영 코드는 입장 코드와 달라요. 학생에게 보이지 않게 해 주세요.</span></p>
      <p class="err" role="alert" hidden></p>
      <button class="btn primary big" type="submit">${icon("login")}<span>${btn}</span></button>
    </div>
    <div class="gate-foot"><a class="linkbtn" href="#/">포털 홈으로</a><button type="button" class="linkbtn" data-act="login">관리자 로그인</button></div>
  </form>`;
}
const codeErr = (ex) => ex && ex.code === "permission-denied" ? "운영 코드를 다시 확인해 주세요. 코드가 맞는데도 안 되면 관리자에게 알려 주세요." : "등록하지 못했어요. 인터넷 연결을 확인해 주세요.";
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
      await ops.staffJoin(code, f.label.value.trim().slice(0, 20));
      try { localStorage.setItem("ks-staffdev", "1"); } catch (_) {}
      S.user = auth.currentUser; S.role = { kind: "visitor" }; S.entering = false;
      toast("이 기기를 운영 기기로 등록했어요");
      ctx.route();
    } catch (ex) {
      S.user = auth.currentUser; S.entering = false; busy(btn, false);
      err.textContent = codeErr(ex); err.hidden = false; f.code.focus();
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
  const card = $(".seat-setup", app);
  let left = SEAT_AUTO;
  const t = setInterval(() => {
    if (!document.contains(card)) return clearInterval(t);
    left -= 1; const el = $("[data-left]", card); if (el) el.textContent = String(Math.max(0, left));
    if (left <= 0) { clearInterval(t); location.hash = "#/"; }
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
        if (!isStaffNow) await leave(); // 코드 확인용 운영 등록은 자리를 정하면 바로 지운다
        toast(`이 컴퓨터를 ${n}번 자리로 정했어요`);
        seatDone(app, ctx, n, !isStaffNow);
      } catch (ex) { going = false; pad.removeAttribute("aria-busy"); b.classList.remove("sp-wait"); toast(seatErr(ex), true); }
    });
    const first = $(".sp-n.sp-cur", app) || $(".sp-n", app); if (first) first.focus({ preventScroll: true });
  };
  const leave = async () => { S.entering = true; try { await ops.staffLeave(); } catch (e) {} S.user = null; S.role = { kind: "visitor" }; S.entering = false; };
  if (isStaffNow) return padView();
  app.innerHTML = header() + `<main class="gate" id="main">${codeForm("이 컴퓨터의 자리 번호 정하기", "운영 코드를 넣으면 자리 번호를 고르는 숫자판이 나와요. 이 컴퓨터는 운영 기기로 남지 않아요.", "숫자판 열기")}</main>` + footer();
  const f = $("form", app), err = $(".err", f);
  $("[data-labelf]", f).hidden = true;
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); err.hidden = true;
    const code = f.code.value.trim();
    if (!code) { err.textContent = "운영 코드를 넣어 주세요."; err.hidden = false; f.code.focus(); return; }
    const btn = $("button[type=submit]", f); busy(btn, true, "확인하는 중…");
    S.entering = true;
    try {
      ["ks-entered", "ks-who", "ks-seat-on", "ks-me", "ks-snh"].forEach((k) => sessionStorage.removeItem(k));
      await ops.staffJoin(code, "좌석 번호 설정");
      // 자리 연결은 운영 코드를 확인한 상태에서만 남길 수 있다 → 숫자를 누를 때까지 잠깐 운영 기기로 둔다
      // (그동안 S.entering을 켜 둬서, 로그인 변화로 화면이 운영 화면으로 바뀌지 않게 한다. leave()에서 끈다)
      S.user = auth.currentUser; S.role = { kind: "visitor" };
      padView();
    } catch (ex) {
      try { if (auth.currentUser) await ops.staffLeave(); } catch (_) {}
      S.user = null; S.role = { kind: "visitor" }; S.entering = false; busy(btn, false);
      err.textContent = codeErr(ex); err.hidden = false; f.code.focus();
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
  app.innerHTML = header() + `<main class="gate" id="main">${codeForm(`이 컴퓨터를 ${n}번 자리로 정해요`, "운영 코드를 넣으면 이 컴퓨터를 <b class=\"num\">" + n + "번</b> 자리로 정하고, 바로 학생용 입장 화면으로 돌아가요.", `${n}번 자리로 정하기`)}</main>` + footer();
  const f = $("form", app), err = $(".err", f);
  $("[data-labelf]", f).hidden = true;
  f.addEventListener("submit", async (e) => {
    e.preventDefault(); err.hidden = true;
    const code = f.code.value.trim();
    if (!code) { err.textContent = "운영 코드를 넣어 주세요."; err.hidden = false; f.code.focus(); return; }
    const btn = $("button[type=submit]", f); busy(btn, true, "확인하는 중…");
    S.entering = true;
    try {
      ["ks-entered", "ks-who", "ks-seat-on", "ks-me", "ks-snh"].forEach((k) => sessionStorage.removeItem(k));
      let joined = false;
      try { await ops.staffJoin(code, `좌석 ${n}번 설정`); joined = true; }
      catch (ex) { ex.join = true; throw ex; }
      const ok = joined && (await claimSeat(n, false));
      await ops.staffLeave();
      S.user = null; S.role = { kind: "visitor" }; S.entering = false;
      if (!ok) { busy(btn, false); err.innerHTML = `${n}번 자리는 정하지 못했어요. 번호표를 확인하고, 맞다면 <b>관리자에게 알려 주세요</b>.`; err.hidden = false; return; }
      doneView(); toast(`이 컴퓨터를 ${n}번 자리로 정했어요`);
    } catch (ex) {
      try { if (auth.currentUser) await ops.staffLeave(); } catch (_) {}
      S.user = null; S.role = { kind: "visitor" }; S.entering = false; busy(btn, false);
      err.textContent = ex && ex.join ? codeErr(ex) : seatErr(ex); err.hidden = false; f.code.focus();
    }
  });
}

/* ---------- 운영 화면 ---------- */
function mainView(app, ctx) {
  const { S, r, header, footer, isAdmin, gameById } = ctx;
  const tab = r.b === "rewards" ? "door" : TABS.some((t) => t[0] === r.b) ? r.b : "";
  app.innerHTML = header() + `<main class="console staff" id="main"><div class="wrap">
    <div class="console-head"><div><h1>운영 화면</h1><p>${SUB[tab]}</p></div></div>
    <nav class="tabs" aria-label="운영 메뉴">${TABS.map(([k, l, ic]) => `<a href="#/staff${k ? "/" + k : ""}" ${k === tab ? 'aria-current="page"' : ""}>${icon(ic)}${l}${k === "door" ? '<span class="cnt" data-pend hidden></span>' : k === "" ? '<span class="cnt" data-qn hidden></span>' : ""}</a>`).join("")}</nav>
    ${!S.featOk ? `<p class="note danger">${icon("alert")}<span>랭킹·좌석 기능 설정을 읽지 못했어요. 관리자가 새 보안 규칙을 게시했는지 확인해 주세요.</span></p>` : !S.feat.seatOn && tab === "" ? `<p class="note warn">${icon("info")}<span>좌석 자동 표시가 꺼져 있어요. 지금은 컴퓨터실 PC가 자리 상태를 바꾸지 않아요. (관리자 → 랭킹·좌석에서 켜요)</span></p>` : ""}
    <div data-tab></div></div></main>` + footer();
  const box = $("[data-tab]", app);
  const V = { seats: null, rewards: null, queue: null, done: null, live: null, pings: null, err: "", qerr: "", derr: "", lerr: "" };
  const unsubs = [];
  let timer = 0;
  S.unmount = () => { unsubs.forEach((u) => { try { u(); } catch (e) {} }); clearInterval(timer); fsMode(false); };
  /* 뒷문 전체 화면: 위·아래 메뉴를 숨기고 좌석 지도 · 대기 줄 · 방금 끝난 자리를 한 화면에 (스크롤 없이) */
  function fsMode(on) {
    document.body.classList.toggle("staff-fs", on);
    try {
      if (on && !document.fullscreenElement && document.documentElement.requestFullscreen) { const p = document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); }
      if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    } catch (e) {}
  }
  const onFsChange = () => { if (!document.fullscreenElement && document.body.classList.contains("staff-fs")) { document.body.classList.remove("staff-fs"); if (tab === "") drawSeats(); } };
  document.addEventListener("fullscreenchange", onFsChange);
  unsubs.push(() => document.removeEventListener("fullscreenchange", onFsChange));
  const title = (gid) => { const g = gameById(gid); return g ? g.title : gid ? "게임" : ""; };
  const gicon = (gid, sz = 22) => { const g = gameById(gid); return g ? `<img src="${safeImg(g.icon)}" alt="" width="${sz}" height="${sz}">` : ""; };
  const sub = (fn) => { try { unsubs.push(fn()); } catch (e) {} };
  const alive = () => document.contains(box);

  // 추가 간식: 탭 숫자는 어느 탭에서나
  let firstRew = true, known = new Set();
  sub(() => ops.watchRewards((list) => {
    V.rewards = list;
    const pend = list.filter((x) => !x.given);
    const b = $("[data-pend]", app); if (b) { b.textContent = pend.length; b.hidden = !pend.length; }
    if (!firstRew) pend.filter((x) => !known.has(x.id)).forEach((x) => toast(`추가 간식: ${x.seat ? x.seat + "번 자리 · " : ""}${title(x.gid)} ${x.rank}등`));
    list.forEach((x) => known.add(x.id)); firstRew = false;
    if (tab === "door") drawDoor();
  }, (e) => { V.err = (e && e.code) || "error"; if (tab === "door") drawDoor(); }));
  // 대기 줄 숫자도 어느 탭에서나
  sub(() => ops.watchQueue((list) => {
    V.queue = list;
    const b = $("[data-qn]", app); if (b) { b.textContent = list.length; b.hidden = !list.length; }
    if (tab === "") drawSeats();
  }, (e) => { V.qerr = (e && e.code) || "error"; if (tab === "") drawSeats(); }));

  if (tab === "") {
    box.innerHTML = `<div class="card panel"><p>좌석을 불러오는 중…</p></div>`;
    sub(() => ops.watchSeats((list) => { V.seats = list; drawSeats(); }, (e) => { V.err = (e && e.code) || "error"; drawSeats(); }));
    timer = setInterval(() => { if (V.seats) drawSeats(); }, 20000);
  } else if (tab === "door") {
    box.innerHTML = `<div class="card panel"><p>불러오는 중…</p></div>`;
    sub(() => ops.watchDone((list) => { V.done = list; drawDoor(); }, (e) => { V.derr = (e && e.code) || "error"; drawDoor(); }));
    sub(() => ops.watchLive((x) => { V.live = x; drawDoor(); }, (e) => { V.lerr = (e && e.code) || "error"; drawDoor(); }));
    timer = setInterval(() => { if (V.done) drawDoor(); }, 30000);
  } else if (tab === "ready") {
    box.innerHTML = `<div class="card panel"><p>불러오는 중…</p></div>`;
    sub(() => ops.watchSeats((list) => { V.seats = list; drawReady(); }, (e) => { V.err = (e && e.code) || "error"; drawReady(); }));
    sub(() => ops.watchPings((x) => { V.pings = x; drawReady(); }, (e) => { V.perr = (e && e.code) || "error"; drawReady(); }));
    sub(() => ops.watchLive((x) => { V.live = x; drawReady(); }, (e) => { V.lerr = (e && e.code) || "error"; drawReady(); }));
    timer = setInterval(() => drawReady(), 15000);
  } else drawDevice();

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
      box.innerHTML = `<div class="card panel"><h2>${icon("seat")}좌석이 아직 없어요</h2><p>컴퓨터실 좌석 ${SEAT.count}개를 만들어요. 벽 쪽 ${SEAT.wall.length}자리(${SEAT.wall.join("·")}번)는 지나가기 어려워 '사용 안 함'으로 시작해요. 나중에 자리마다 바꿀 수 있어요.</p>
        <button class="btn primary" data-make>${icon("plus")}좌석 ${SEAT.count}개 만들기</button></div>`;
      $("[data-make]", box).addEventListener("click", async (e) => {
        busy(e.currentTarget, true, "만드는 중…");
        try { for (let n = 1; n <= SEAT.count; n++) await ops.setSeat(n, SEAT.wall.includes(n) ? "off" : "free"); toast("좌석을 만들었어요"); }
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
    const recent = seats.filter((x) => x.last && x.last.at && elapsedMin(x.last.at) < 15).sort((a, b) => ms(b.last.at) - ms(a.last.at));
    const fs = document.body.classList.contains("staff-fs");
    box.innerHTML = `<div class="st-sum" role="status">
        <span class="chip c-free">${icon("check")}빈자리 <b class="num">${count("free")}</b></span><span class="chip c-held">${icon("users")}안내 중 <b class="num">${count("held")}</b></span>
        <span class="chip c-busy">${icon("pad")}사용 중 <b class="num">${count("busy")}</b></span><span class="chip c-off">사용 안 함 <b class="num">${count("off")}</b></span>
        <span class="grow"></span><button type="button" class="btn sm${fs ? "" : " primary"}" data-fsm>${icon(fs ? "close" : "expand")}<span>${fs ? "전체 화면 끝내기" : "뒷문 전체 화면"}</span></button></div>
      <div class="ad-grid st-grid">
        <section class="card panel"><h2>${icon("seat")}컴퓨터실 좌석 <small>번호는 컴퓨터에 붙은 번호 · 세로 줄 사이는 통로</small></h2>
          <div class="seatmap">${seatGrid(tile)}</div>
          <p class="mini-hint">사용 중 ${SEAT.longMin}분이 넘거나 안내 중 3분이 넘은 자리는 주황색 테두리로 보여요. 게임이 멈췄는지 확인해 주세요.</p></section>
        <div class="st-side">
          <section class="card panel q-panel" data-queue>${queueHtml()}</section>
          <section class="card panel done-panel"><h2>${icon("history")}방금 끝난 자리 <small>15분 안</small></h2>
          ${recent.length ? `<ul class="done-list">${recent.map((x) => `<li><span class="dl-n num">${x.n}번</span><span class="dl-g">${gicon(x.last.gid)}<span>${esc(title(x.last.gid) || "게임 없이 나감")}</span></span>${x.last.rank ? `<span class="chip c-rank">${icon("medal")}${x.last.rank}등</span>` : ""}<span class="dl-t">${esc(relTime(x.last.at))}</span></li>`).join("")}</ul>` : `<p class="empty-line">${icon("clock")}아직 끝난 자리가 없어요</p>`}
          </section></div></div>`;
    $(".seatmap", box).addEventListener("click", (e) => { const b = e.target.closest("[data-seat]"); if (b) seatDialog(Number(b.dataset.seat)); });
    $("[data-fsm]", box).addEventListener("click", () => { fsMode(!document.body.classList.contains("staff-fs")); drawSeats(); });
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
    return `<h2>${icon("users")}대기 줄 <small class="num">${q.length}팀 · ${people}명</small></h2>
      <div class="q-add"><span id="q-add-l">같이 온 사람 수를 눌러 줄에 넣어요</span>
        <div class="q-btns" role="group" aria-labelledby="q-add-l">${[1, 2, 3, 4, 5, 6, 7, 8].map((k) => `<button class="btn" data-qadd="${k}" aria-label="${k}명 팀 줄에 넣기"><b class="num">${k}</b><small>명</small></button>`).join("")}</div></div>
      ${q.length ? `<ol class="q-list">${q.map((x, i) => `<li class="q-item${recs[i].kind !== "short" ? " ready" : ""}">
          <span class="q-no num" aria-label="${i + 1}번째">${i + 1}</span>
          <span class="q-main"><b><span class="num">${x.people}</span>명</b>${x.note ? ` · ${esc(x.note)}` : ""}<small>${x.at ? `${elapsedMin(x.at)}분째 기다리는 중` : "방금"} · ${recText(recs[i])}</small></span>
          <span class="q-acts"><button class="btn sm ${recs[i].kind !== "short" ? "primary" : ""}" data-qseat="${esc(x.id)}">${icon("seat")}<span>자리 안내</span></button><button class="btn sm ghost icon" data-qdrop="${esc(x.id)}" aria-label="${i + 1}번째 팀 줄에서 빼기">${icon("close")}</button></span></li>`).join("")}</ol>`
        : `<p class="empty-line">${icon("check")}기다리는 팀이 없어요</p>`}
      <p class="mini-hint">추천은 1명이면 통로 옆 1인석(2·5열)부터, 2명이면 가운데 짝 자리(3·4열)부터, 3~4명이면 한 줄, 5명 이상이면 앞뒤 두 줄이에요. '자리 안내'에서 바꿀 수 있어요.</p>`;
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
    box.innerHTML = `<ol class="door-steps" aria-label="앞문 순서">
        <li><b>1</b><span>"<em>몇 번 자리였어요?</em>" 물어봐요</span></li>
        <li><b>2</b><span>아래에서 그 자리를 눌러 찾아요<small>모르면 학번·이름으로 찾기</small></span></li>
        <li><b>3</b><span>처음 온 학생이면 <em>도장판 + 입장 선물</em></span></li>
        <li><b>4</b><span>도장 찍고 <em>'도장 줌'</em> · 선물 칸이면 선물</span></li></ol>
      <div class="ad-grid door-grid">
      <div class="door-main">
        <section class="card panel find-panel"><h2>${icon("search")}자리 찾기</h2>
          <div class="seat-pad" role="group" aria-label="자리 번호로 찾기" data-pad></div>
          <details class="find-who"><summary>${icon("users")}자리 번호를 모르면: 학번·이름으로 찾기</summary>
            <form class="row-acts" data-findf novalidate autocomplete="off"><input class="input num" name="sn" inputmode="numeric" maxlength="5" placeholder="학번 5자리" aria-label="학번" style="max-width:130px"><input class="input" name="name" maxlength="20" placeholder="이름" aria-label="이름" style="max-width:150px"><button class="btn" type="submit">${icon("search")}찾기</button></form>
            <p class="mini-hint">입력한 학번·이름은 저장되지 않고 화면에도 남지 않아요. 입장할 때 넣은 것과 같은 사람인지만 확인해요.</p></details>
          <p class="find-on" data-findon hidden></p></section>
        <section class="card panel" data-stamps></section>
        <section class="card panel" data-rew></section></div>
      <div class="door-side">
        <section class="card panel"><h2>${icon("key")}키캡</h2><div data-kcbox></div></section>
        <section class="card panel say-card"><h2>${icon("message")}이럴 땐 이렇게 말해요</h2><ul>
          <li><b>"게임 2개 했어요"</b> → "게임은 한 번에 하나만 할 수 있어요. 도장은 기록이 남은 판만큼 찍어 드릴게요." (목록에 있는 만큼만)</li>
          <li><b>목록에 자리가 없어요</b> → "별점까지 남겨야 기록이 와요. 자리로 돌아가서 별점을 남겨 주세요."</li>
          <li><b>도장판을 잃어버렸어요</b> → 새 도장판에 목록의 '몇 칸째'만큼 찍어 줘요.</li>
          <li><b>키캡이 다 떨어졌어요</b> → "${esc(STAMP.keycapNote)}"</li></ul></section>
        <section class="card panel"><h2>${icon("gift")}도장판 선물</h2><ol class="ladder">${ladder}</ol>
          <p class="mini-hint">1칸은 입장 선물로 미리 찍혀 있어요. 게임 한 판에 도장 하나.</p></section></div></div>`;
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
    $("[data-findon]", box).addEventListener("click", (e) => { if (e.target.closest("[data-findx]")) { FIND.seat = 0; FIND.who = ""; FIND.label = ""; drawDoor(); } });
    box.onclick = doorClick;
  }
  function drawDoor() {
    if (!alive() || tab !== "door") return;
    if (!doorDrawn) doorShell();
    const live = V.live;
    $("[data-kcbox]", box).innerHTML = V.lerr && !live ? `<p class="note danger">${icon("alert")}<span>키캡 수를 불러오지 못했어요 (${esc(V.lerr)}).</span></p>`
      : !live ? `<p>불러오는 중…</p>`
      : !live.keycapTotal ? `<p class="empty-line">${icon("info")}아직 키캡 수를 넣지 않았어요. '준비 점검' 탭에서 넣어 주세요.</p>`
      : `<div class="kc-row"><span class="kc-num${live.keycapLeft ? "" : " out"}"><b class="num">${live.keycapLeft}</b><small>/ ${live.keycapTotal}개 남음</small></span>
          <span class="row-acts"><button class="btn primary" data-kc="-1" ${live.keycapLeft ? "" : "disabled"}>${icon("key")}<span>키캡 1개 드림</span></button><button class="btn ghost sm" data-kc="1" ${live.keycapLeft < live.keycapTotal ? "" : "disabled"}>되돌리기</button></span></div>
        ${live.keycapLeft ? "" : `<p class="note warn">${icon("alert")}<span>키캡이 다 떨어졌어요. 11칸을 채운 학생에게는 더 좋은 간식을 드려요.</span></p>`}`;
    // 도장
    const sb = $("[data-stamps]", box);
    const pendAll = V.done ? V.done.filter((x) => !x.stamped && elapsedMin(x.at) < 40) : [];
    // 자리 번호 패드: 도장 기다리는 자리는 진하게
    const waiting = new Set(pendAll.map((x) => x.seat));
    $("[data-pad]", box).innerHTML = Array.from({ length: SEAT.count }, (_, i) => i + 1).map((n) => `<button type="button" class="pn${waiting.has(n) ? " w" : ""}${FIND.seat === n ? " on" : ""}" data-pn="${n}" aria-pressed="${FIND.seat === n}" aria-label="${n}번 자리${waiting.has(n) ? ", 도장 기다림" : ""}">${n}</button>`).join("");
    const fo = $("[data-findon]", box);
    fo.hidden = !FIND.label;
    if (V.derr && !V.done) sb.innerHTML = `<p class="note danger">${icon("alert")}<span>체험 끝 기록을 불러오지 못했어요 (${esc(V.derr)}). 관리자가 새 보안 규칙을 게시했는지 확인해 주세요.</span></p>`;
    else if (!V.done) sb.innerHTML = `<p>불러오는 중…</p>`;
    else {
      const all = V.done, nth = {};
      all.slice().sort((a, b) => ms(a.at) - ms(b.at)).forEach((x) => { if (x.who) { nth[x.who] = (nth[x.who] || 0) + 1; x._n = nth[x.who]; } });
      const match = (x) => FIND.who ? x.who === FIND.who : FIND.seat ? x.seat === FIND.seat : true;
      const pend = pendAll.filter(match);
      const given = all.filter((x) => x.stamped).sort((a, b) => ms(b.stampedAt) - ms(a.stampedAt));
      if (FIND.label) fo.innerHTML = `${icon("search")}<span><b>${esc(FIND.label)}</b> 찾는 중 · <b class="num">${pend.length}</b>건${FIND.who ? ` · 오늘 이 학생의 게임 <b class="num">${all.filter((x) => x.who === FIND.who).length}</b>판` : ""}</span><button type="button" class="btn sm ghost" data-findx>${icon("close")}모두 보기</button>`;
      const item = (x) => {
        const cell = x._n ? x._n + 1 : 0, prize = cell && STAMP.prizes[cell];
        return `<li class="stp card${x._n === 1 ? " first" : ""}">
            <span class="rw-seat"><b class="num">${x.seat || "?"}</b><small>번 자리</small></span>
            <span class="rw-main"><span class="rw-g">${gicon(x.gid, 28)}<b>${esc(title(x.gid))}</b>${x.rank ? `<span class="chip c-rank">${icon("medal")}${x.rank}등</span>` : ""}</span>
              <span class="rw-sub">${esc(relTime(x.at))}${x._n ? ` · 오늘 <b class="num">${x._n}</b>번째 게임 → 도장판 <b class="num">${cell}</b>칸째` : " · 학번 없이 입장 (선생님·손님)"}</span>
              ${x._n === 1 ? `<span class="stp-tip first">${icon("gift")}처음 온 학생이에요: <b>도장판 + 입장 선물 간식</b>을 먼저 줘요</span>` : ""}
              ${prize ? `<span class="stp-tip prize">${icon("sparkle")}<b class="num">${cell}</b>칸 선물: <b>${esc(prize)}</b>${cell === STAMP.cells ? " (오른쪽 '키캡 1개 드림'도 눌러요)" : ""}</span>` : ""}</span>
            <button class="btn primary" data-stamp="${esc(x.id)}">${icon("stamp")}<span>도장 줌</span></button></li>`;
      };
      sb.innerHTML = `<h2>${icon("stamp")}도장 줄 사람 <small class="num">${pend.length}명${FIND.label ? ` / 전체 ${pendAll.length}명` : ""}</small></h2>
        ${pend.length ? `<ul class="stp-list">${pend.map(item).join("")}</ul>`
          : `<p class="empty-line">${icon(FIND.label ? "search" : "check")}${FIND.label ? "찾는 기록이 없어요. 별점까지 남겼는지 물어봐 주세요" : "지금 도장 줄 사람이 없어요"}</p>`}
        <p class="mini-hint">자리 번호와 게임이 학생 말과 맞는지 보고 도장을 찍어 주세요. '도장판 몇 칸째'는 입장 선물 1칸을 더한 숫자예요. 학생 도장판과 다르면 도장판을 믿어 주세요.</p>
        <details><summary>${icon("history")}도장 준 기록 <span class="num">${given.length}</span>개</summary>
          ${given.length ? `<ul class="rw-done">${given.slice(0, 60).map((x) => `<li><span class="num">${x.seat || "?"}번</span><span>${esc(title(x.gid))}</span><span class="dl-t">${esc(relTime(x.stampedAt))}</span><button class="btn sm ghost" data-unstamp="${esc(x.id)}">취소</button></li>`).join("")}</ul>` : `<p class="empty-line">아직 없어요</p>`}</details>`;
    }
    $("[data-rew]", box).innerHTML = rewardsHtml();
  }
  async function doorClick(e) {
    const st = e.target.closest("[data-stamp]"), us = e.target.closest("[data-unstamp]"), kc = e.target.closest("[data-kc]");
    const gb = e.target.closest("[data-give]"), ub = e.target.closest("[data-undo]");
    if (st) { busy(st, true, "저장 중…"); try { await ops.stampDone(st.dataset.stamp, true); toast("도장 줌으로 표시했어요"); } catch (err) { busy(st, false); toast("저장하지 못했어요", true); } }
    if (us) { if (!(await confirmBox("도장 준 기록을 취소할까요?", "다시 '도장 줄 사람' 목록으로 돌아가요.", { ok: "취소하기" }))) return; try { await ops.stampDone(us.dataset.unstamp, false); } catch (err) { toast("바꾸지 못했어요", true); } }
    if (kc) {
      const give = kc.dataset.kc === "-1";
      if (give && !(await confirmBox("키캡을 1개 드릴까요?", "도장판 11칸이 모두 찼는지 확인해 주세요. 전광판에 축하 화면이 떠요.", { ok: "드렸어요" }))) return;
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
    const pend = V.rewards.filter((x) => !x.given).sort((a, b) => ms(a.at) - ms(b.at));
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
    return `<h2>${icon("medal")}랭킹 추가 간식 <small class="num">${pend.length}명</small></h2>
      <p class="mini-hint">${top ? `랭킹 <b>${top}등</b> 안에 새로 든 기록이 올라와요. 도장과 별개로 주는 간식이에요.` : "관리자가 추가 간식을 꺼 두었어요 (0등까지)."} 학생이 보여 주는 결과 화면과 자리 번호를 확인하고 주세요.${cap ? ` 한 사람당 최대 <b>${cap}개</b>예요.` : ""}</p>
      ${pend.length ? `<ul class="rw-list">${pend.map(card).join("")}</ul>` : `<p class="empty-line">${icon("check")}지금 줄 사람이 없어요</p>`}
      <details><summary>${icon("history")}지급 완료 <span class="num">${given.length}</span>개</summary>
        ${given.length ? `<ul class="rw-done">${given.slice(0, 50).map((x) => { const g = gameById(x.gid); return `<li><span class="num">${x.seat || "?"}번</span><span>${esc(g ? g.title : "게임")} ${x.rank}등 · ${esc(x.nick || "닉네임 없음")}</span><span class="dl-t">${esc(relTime(x.givenAt))}</span><button class="btn sm ghost" data-undo="${esc(x.id)}">취소</button></li>`; }).join("")}</ul>` : `<p class="empty-line">아직 없어요</p>`}</details>`;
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
    if (live && !formDirty) { f.total.value = live.keycapTotal; f.left.value = live.keycapLeft; f.ticker.value = live.ticker || ""; }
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
        <p class="mini-hint">'신호 없음'이면 그 PC에서 포털이 안 열렸거나 자리 번호가 지워진 거예요. 그 PC 주소창에 <b class="num">…/#/seat</b>를 붙여 열고 운영 코드를 넣은 뒤 숫자판에서 번호를 누르면 다시 정해져요. 좌석 기능이 켜져 있고 사이트가 공개 중일 때만 신호를 보내요.</p></section>
      <div class="st-side">
        <section class="card panel"><h2>${icon("shield")}설정 상태</h2><ul class="flags" data-flags></ul></section>
        <section class="card panel"><h2>${icon("tv")}전광판 · 키캡</h2>
          <p class="note danger" data-lerr hidden>${icon("alert")}<span>전광판 설정을 불러오지 못했어요. 관리자가 새 보안 규칙(4차)을 게시했는지 확인해 주세요.</span></p>
          <form class="live-form" data-livef novalidate>
            <div class="two"><label class="field"><span>준비한 키캡 수</span><input class="input num" name="total" type="number" min="0" max="500" inputmode="numeric" value="0"></label>
              <label class="field"><span>지금 남은 수</span><input class="input num" name="left" type="number" min="0" max="500" inputmode="numeric" value="0"></label></div>
            <label class="field"><span>전광판 아래 띠 문구 <small>한 줄에 하나 · 400자까지</small></span><textarea class="input" name="ticker" rows="5" maxlength="400" placeholder="예: 게임 한 판마다 도장 하나!"></textarea></label>
            <div class="row-acts"><button class="btn primary" type="submit">${icon("check")}저장</button><button class="btn ghost" type="button" data-sample>예시 문구 넣기</button><button class="btn" type="button" data-test>${icon("sparkle")}시험 축하 화면</button></div>
          </form>
          <p class="mini-hint">띠에는 이 문구와 함께 남은 키캡 수, 빈자리 수, 게임 만든 사람이 자동으로 지나가요. '시험 축하 화면'은 전광판에만 잠깐 떠요.</p></section></div></div>`;
    const f = $("[data-livef]", box);
    f.addEventListener("input", () => { formDirty = true; });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const total = Number(f.total.value), left = Number(f.left.value);
      if (!Number.isInteger(total) || total < 0 || total > 500) return toast("키캡 수는 0~500 사이로 넣어 주세요", true);
      if (!Number.isInteger(left) || left < 0 || left > total) return toast("남은 수는 0부터 준비한 수까지예요", true);
      const btn = $("button[type=submit]", f); busy(btn, true, "저장 중…");
      try { await ops.saveLive({ keycapTotal: total, keycapLeft: left, ticker: f.ticker.value.trim() }); formDirty = false; toast("전광판 설정을 저장했어요"); } catch (err) { toast("저장하지 못했어요 (" + ((err && err.code) || "오류") + ")", true); }
      busy(btn, false);
    });
    $("[data-sample]", f).addEventListener("click", () => {
      formDirty = true;
      f.ticker.value = ["게임 한 판마다 도장 하나! 앞문에서 자리 번호를 말해 주세요", "도장판 3·7·9칸 간식 · 5칸 더 좋은 간식 · 11칸 키캡", "랭킹 3등 안에 들면 추가 간식도 있어요", "다른 게임도 하고 싶으면 뒷문 줄에 다시 서 주세요"].join("\n");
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
    box.innerHTML = `<div class="ad-grid">
      <section class="card panel"><h2>${icon("seat")}이 컴퓨터를 좌석 PC로 정하기</h2>
        <p>컴퓨터실 PC마다 한 번씩, 그 컴퓨터에 붙은 번호를 넣어 주세요. 학생이 입장하면 그 자리가 자동으로 '사용 중'이 되고, 별점까지 끝내면 '빈자리'가 돼요.</p>
        <p class="status-line"><span class="chip">${seat ? `지금: <b class="num">${seat}</b>번 자리` : "아직 정하지 않았어요"}</span></p>
        <form class="row-acts" data-seatf novalidate><input class="input num" name="n" type="number" min="1" max="${SEAT.count}" value="${seat || ""}" inputmode="numeric" aria-label="자리 번호" style="max-width:120px"><button class="btn primary" type="submit">${icon("check")}저장</button>${seat && isAdmin() ? `<button class="btn ghost" type="button" data-clear>연결 풀고 지우기</button>` : ""}</form>
        ${seat && !isAdmin() ? `<p class="mini-hint">${icon("info")} 자리를 바꾸거나 지우려면 관리자에게 알려 주세요. 연결은 관리자만 풀 수 있어요.</p>` : ""}
        <p class="mini-hint">더 빠른 방법: 각 PC 주소창에 <b class="num">${esc(base)}#/seat</b> 를 열고 운영 코드를 넣은 뒤 숫자판에서 자리 번호를 누르면 돼요. 운영 모드는 저절로 끝나요.</p>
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
