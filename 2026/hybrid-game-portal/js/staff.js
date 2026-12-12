/* 안내 부원 운영 화면 (#/staff): 좌석 지도(실시간) · 추가 간식 지급 · 이 기기 설정
   운영 코드로 등록한 기기와 관리자 계정만 쓸 수 있다. 학번·이름은 이 화면에 나오지 않는다 */
import { $, $$, esc, safeImg, icon, nf, scoreText, relTime, toast, openDialog, confirmBox, busy, auth, ops, SEAT, mySeat, setMySeat, elapsedMin, ms } from "./lib.js";

const TABS = [["", "좌석", "seat"], ["rewards", "추가 간식", "gift"], ["device", "이 기기", "monitor"]];
const STATE = { free: "빈자리", held: "안내 중", busy: "사용 중", off: "사용 안 함" };

export function render(app, ctx) {
  const { S, r, header, footer, isAdmin } = ctx;
  S.unmountFor = "staff/" + r.b;
  app.innerHTML = header() + `<main class="console staff" id="main"><div class="wrap"><div class="card panel"><p>확인하는 중…</p></div></div></main>` + footer();
  (async () => {
    const ok = isAdmin() || (S.user && S.user.isAnonymous && (await ops.isStaff(S.user)));
    if (ok && !S.loaded && S.cfg && (S.cfg.siteOpen || isAdmin())) { try { await ctx.reload(); } catch (e) {} }
    if (!document.contains($(".staff", app))) return;
    if (!ok) joinView(app, ctx); else mainView(app, ctx);
  })();
}

/* ---------- 운영 코드로 이 기기 등록 ---------- */
function joinView(app, ctx) {
  const { S, header, footer } = ctx;
  app.innerHTML = header() + `<main class="gate" id="main"><form class="gate-card card" novalidate>
    <div class="maint-art">${icon("seat")}</div>
    <h1>안내 부원 운영 화면</h1>
    <p>관리자에게 받은 <b>운영 코드</b>를 넣어 주세요. 이 기기에서 좌석과 추가 간식을 관리할 수 있어요.</p>
    <div class="gate-form">
      <label class="field"><span>운영 코드</span><input class="input big num" name="code" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="000000" spellcheck="false" required></label>
      <label class="field"><span>이 기기 이름 <small>선택 · 예: 뒷문 태블릿</small></span><input class="input" name="label" maxlength="20" autocomplete="off" spellcheck="false"></label>
      <p class="note">${icon("shield")}<span>운영 코드는 입장 코드와 달라요. 학생에게 보이지 않게 해 주세요.</span></p>
      <p class="err" role="alert" hidden></p>
      <button class="btn primary big" type="submit">${icon("login")}<span>운영 화면 열기</span></button>
    </div>
    <div class="gate-foot"><a class="linkbtn" href="#/">포털 홈으로</a><button type="button" class="linkbtn" data-act="login">관리자 로그인</button></div>
  </form></main>` + footer();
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
      S.user = auth.currentUser; S.role = { kind: "visitor" }; S.entering = false;
      toast("이 기기를 운영 기기로 등록했어요");
      ctx.route();
    } catch (ex) {
      S.user = auth.currentUser; S.entering = false; busy(btn, false);
      err.textContent = ex && ex.code === "permission-denied" ? "운영 코드를 다시 확인해 주세요. 코드가 맞는데도 안 되면 관리자에게 알려 주세요." : "등록하지 못했어요. 인터넷 연결을 확인해 주세요.";
      err.hidden = false; f.code.focus();
    }
  });
}

/* ---------- 운영 화면 ---------- */
function mainView(app, ctx) {
  const { S, r, header, footer, isAdmin, gameById } = ctx;
  const tab = TABS.some((t) => t[0] === r.b) ? r.b : "";
  app.innerHTML = header() + `<main class="console staff" id="main"><div class="wrap">
    <div class="console-head"><div><h1>운영 화면</h1><p>${tab === "rewards" ? "랭킹에 들어 추가 간식을 받을 사람이에요. 주고 나면 '지급 완료'를 눌러요." : tab === "device" ? "이 기기를 좌석 PC로 정하거나 운영 모드를 끝내요." : "좌석이 실시간으로 바뀌어요. 자리를 누르면 상태를 바꿀 수 있어요."}</p></div></div>
    <nav class="tabs" aria-label="운영 메뉴">${TABS.map(([k, l, ic]) => `<a href="#/staff${k ? "/" + k : ""}" ${k === tab ? 'aria-current="page"' : ""}>${icon(ic)}${l}${k === "rewards" ? '<span class="cnt" data-pend hidden></span>' : ""}</a>`).join("")}</nav>
    ${!S.featOk ? `<p class="note danger">${icon("alert")}<span>랭킹·좌석 기능 설정을 읽지 못했어요. 관리자가 새 보안 규칙(3차)을 게시했는지 확인해 주세요.</span></p>` : !S.feat.seatOn && tab === "" ? `<p class="note warn">${icon("info")}<span>좌석 자동 표시가 꺼져 있어요. 지금은 컴퓨터실 PC가 자리 상태를 바꾸지 않아요. (관리자 → 랭킹·좌석에서 켜요)</span></p>` : ""}
    <div data-tab></div></div></main>` + footer();
  const box = $("[data-tab]", app);
  const V = { seats: null, rewards: null, err: "" };
  const unsubs = [];
  let timer = 0;
  S.unmount = () => { unsubs.forEach((u) => { try { u(); } catch (e) {} }); clearInterval(timer); };
  const title = (gid) => { const g = gameById(gid); return g ? g.title : gid ? "게임" : ""; };
  const gicon = (gid) => { const g = gameById(gid); return g ? `<img src="${safeImg(g.icon)}" alt="" width="22" height="22">` : ""; };

  // 추가 간식: 탭 숫자는 어느 탭에서나
  let firstRew = true, known = new Set();
  unsubs.push(ops.watchRewards((list) => {
    V.rewards = list;
    const pend = list.filter((x) => !x.given);
    const b = $("[data-pend]", app); if (b) { b.textContent = pend.length; b.hidden = !pend.length; }
    if (!firstRew) pend.filter((x) => !known.has(x.id)).forEach((x) => toast(`추가 간식: ${x.seat ? x.seat + "번 자리 · " : ""}${title(x.gid)} ${x.rank}등`));
    list.forEach((x) => known.add(x.id)); firstRew = false;
    if (tab === "rewards") drawRewards();
  }, (e) => { V.err = (e && e.code) || "error"; if (tab === "rewards") drawRewards(); }));

  if (tab === "") {
    box.innerHTML = `<div class="card panel"><p>좌석을 불러오는 중…</p></div>`;
    unsubs.push(ops.watchSeats((list) => { V.seats = list; drawSeats(); }, (e) => { V.err = (e && e.code) || "error"; drawSeats(); }));
    timer = setInterval(() => { if (V.seats) drawSeats(); }, 20000);
  } else if (tab === "rewards") drawRewards();
  else drawDevice();

  /* ----- 좌석 지도 ----- */
  function drawSeats() {
    if (!document.contains(box)) return;
    if (V.err && !V.seats) { box.innerHTML = `<p class="note danger">${icon("alert")}<span>좌석을 불러오지 못했어요 (${esc(V.err)}).</span></p>`; return; }
    const seats = V.seats || [];
    if (!seats.length) {
      box.innerHTML = `<div class="card panel"><h2>${icon("seat")}좌석이 아직 없어요</h2><p>컴퓨터실 좌석 ${SEAT.count}개를 만들어요. 벽 쪽 ${SEAT.wall.length}자리(${SEAT.wall.join("·")}번)는 통로가 없어 '사용 안 함'으로 시작해요. 나중에 자리마다 바꿀 수 있어요.</p>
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
    const rows = Math.ceil(Math.max(SEAT.count, ...seats.map((x) => x.n)) / SEAT.cols);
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
    let grid = "";
    for (let row = 0; row < rows; row++) {
      grid += `<div class="seat-row">`;
      for (let c = 1; c <= SEAT.cols; c++) { grid += tile(row * SEAT.cols + c); if (c % 2 === 0 && c < SEAT.cols) grid += `<span class="aisle" aria-hidden="true"></span>`; }
      grid += `</div>`;
    }
    const recent = seats.filter((x) => x.last && x.last.at && elapsedMin(x.last.at) < 15).sort((a, b) => ms(b.last.at) - ms(a.last.at));
    box.innerHTML = `<div class="st-sum" role="status">
        <span class="chip c-free">${icon("check")}빈자리 <b class="num">${count("free")}</b></span><span class="chip c-held">${icon("users")}안내 중 <b class="num">${count("held")}</b></span>
        <span class="chip c-busy">${icon("pad")}사용 중 <b class="num">${count("busy")}</b></span><span class="chip c-off">사용 안 함 <b class="num">${count("off")}</b></span></div>
      <div class="ad-grid st-grid">
        <section class="card panel"><h2>${icon("seat")}컴퓨터실 좌석 <small>번호는 컴퓨터에 붙은 번호 · 세로 줄 사이는 통로</small></h2>
          <div class="seatmap">${grid}</div>
          <p class="mini-hint">사용 중 ${SEAT.longMin}분이 넘거나 안내 중 3분이 넘은 자리는 주황색 테두리로 보여요. 게임이 멈췄는지 확인해 주세요.</p></section>
        <section class="card panel"><h2>${icon("history")}방금 끝난 자리 <small>앞문 도장 확인용 · 15분 안</small></h2>
          ${recent.length ? `<ul class="done-list">${recent.map((x) => `<li><span class="dl-n num">${x.n}번</span><span class="dl-g">${gicon(x.last.gid)}<span>${esc(title(x.last.gid) || "게임 없이 나감")}</span></span>${x.last.rank ? `<span class="chip c-rank">${icon("medal")}${x.last.rank}등</span>` : ""}<span class="dl-t">${esc(relTime(x.last.at))}</span></li>`).join("")}</ul>` : `<p class="empty-line">${icon("clock")}아직 끝난 자리가 없어요</p>`}
        </section></div>`;
    $(".seatmap", box).addEventListener("click", (e) => { const b = e.target.closest("[data-seat]"); if (b) seatDialog(Number(b.dataset.seat), b); });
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

  /* ----- 추가 간식 ----- */
  function drawRewards() {
    if (!document.contains(box)) return;
    if (V.err && !V.rewards) { box.innerHTML = `<p class="note danger">${icon("alert")}<span>추가 간식 목록을 불러오지 못했어요 (${esc(V.err)}).</span></p>`; return; }
    if (!V.rewards) { box.innerHTML = `<div class="card panel"><p>불러오는 중…</p></div>`; return; }
    const cap = S.feat.rewardCap | 0, top = S.feat.rewardTop | 0;
    const pend = V.rewards.filter((x) => !x.given).sort((a, b) => ms(a.at) - ms(b.at));
    const given = V.rewards.filter((x) => x.given).sort((a, b) => ms(b.givenAt) - ms(a.givenAt));
    const got = (who) => (who ? given.filter((y) => y.who === who).length : 0);
    const card = (x) => {
      const g = gameById(x.gid), n = got(x.who), over = cap && n >= cap;
      return `<li class="rw card${over ? " over" : ""}" data-id="${esc(x.id)}">
        <span class="rw-seat"><b class="num">${x.seat || "?"}</b><small>번 자리</small></span>
        <span class="rw-main"><span class="rw-g">${g ? `<img src="${safeImg(g.icon)}" alt="" width="28" height="28">` : ""}<b>${esc(g ? g.title : "게임")}</b><span class="chip c-rank">${icon("medal")}${x.rank}등</span></span>
          <span class="rw-sub"><span class="num">${esc(scoreText(x.score, g && g.scoreRule))}</span> · ${esc(x.nick || "닉네임 없음")} · ${esc(relTime(x.at))}</span>
          ${x.who ? `<span class="rw-cap${over ? " warn" : ""}">${over ? `${icon("alert")}이 학생은 이미 ${n}개 받았어요 (한 사람당 최대 ${cap}개)` : n ? `이 학생은 지금까지 ${n}개 받았어요${cap ? ` (최대 ${cap}개)` : ""}` : "처음 받는 학생이에요"}</span>` : `<span class="rw-cap">학번 없이 입장한 기록이에요 (선생님·외부)</span>`}</span>
        <button class="btn primary" data-give="${esc(x.id)}">${icon("gift")}<span>지급 완료</span></button></li>`;
    };
    box.innerHTML = `<p class="note">${icon("info")}<span>${top ? `랭킹 <b>${top}등</b> 안에 새로 든 기록이 여기에 올라와요.` : "관리자가 추가 간식을 꺼 두었어요 (0등까지)."} 학생이 보여 주는 결과 화면과 자리 번호를 확인하고 주세요.${cap ? ` 한 사람당 최대 <b>${cap}개</b>예요.` : ""}</span></p>
      <section class="card panel"><h2>${icon("gift")}줄 사람 <small class="num">${pend.length}명</small></h2>
        ${pend.length ? `<ul class="rw-list">${pend.map(card).join("")}</ul>` : `<p class="empty-line">${icon("check")}지금 줄 사람이 없어요</p>`}</section>
      <details class="card panel"><summary>${icon("history")}지급 완료 <span class="num">${given.length}</span>개</summary>
        ${given.length ? `<ul class="rw-done">${given.slice(0, 50).map((x) => { const g = gameById(x.gid); return `<li><span class="num">${x.seat || "?"}번</span><span>${esc(g ? g.title : "게임")} ${x.rank}등 · ${esc(x.nick || "닉네임 없음")}</span><span class="dl-t">${esc(relTime(x.givenAt))}</span><button class="btn sm ghost" data-undo="${esc(x.id)}">취소</button></li>`; }).join("")}</ul>` : `<p class="empty-line">아직 없어요</p>`}</details>`;
    box.onclick = async (e) => {
      const gb = e.target.closest("[data-give]"), ub = e.target.closest("[data-undo]");
      if (gb) { busy(gb, true, "저장 중…"); try { await ops.giveReward(gb.dataset.give, true); toast("지급 완료로 표시했어요"); } catch (err) { busy(gb, false); toast("저장하지 못했어요", true); } }
      if (ub) { if (!(await confirmBox("지급 완료를 취소할까요?", "다시 '줄 사람' 목록으로 돌아가요.", { ok: "취소하기" }))) return; try { await ops.giveReward(ub.dataset.undo, false); } catch (err) { toast("바꾸지 못했어요", true); } }
    };
  }

  /* ----- 이 기기 ----- */
  function drawDevice() {
    const seat = mySeat();
    box.innerHTML = `<div class="ad-grid">
      <section class="card panel"><h2>${icon("seat")}이 컴퓨터를 좌석 PC로 정하기</h2>
        <p>컴퓨터실 PC마다 한 번씩, 그 컴퓨터에 붙은 번호를 넣어 주세요. 학생이 입장하면 그 자리가 자동으로 '사용 중'이 되고, 별점까지 끝내면 '빈자리'가 돼요.</p>
        <p class="status-line"><span class="chip">${seat ? `지금: <b class="num">${seat}</b>번 자리` : "아직 정하지 않았어요"}</span></p>
        <form class="row-acts" data-seatf novalidate><input class="input num" name="n" type="number" min="1" max="${SEAT.count}" value="${seat || ""}" inputmode="numeric" aria-label="자리 번호" style="max-width:120px"><button class="btn primary" type="submit">${icon("check")}저장</button>${seat ? `<button class="btn ghost" type="button" data-clear>지우기</button>` : ""}</form>
        <p class="mini-hint">번호는 이 브라우저에만 저장돼요. 학교 컴퓨터를 다시 켜면 지워질 수 있으니, 발표회 날 아침에 확인해 주세요. 다 정했으면 아래 '운영 모드 끝내기'를 눌러 입장 화면으로 돌려 두세요.</p></section>
      <section class="card panel"><h2>${icon("tv")}큰 화면</h2><p>컴퓨터실 TV에는 실시간 랭킹 전광판을 띄워요.</p>
        <div class="row-acts"><a class="btn" href="#/rank/tv">${icon("podium")}랭킹 전광판 열기</a></div>
        <h2 style="margin-top:18px">${icon("logout")}운영 모드 끝내기</h2>
        <p>${isAdmin() ? "관리자 계정은 언제나 운영 화면을 쓸 수 있어요. 로그아웃은 오른쪽 위에서 해요." : "이 기기에서 운영 화면을 닫고, 학생용 입장 화면으로 돌아가요. 다시 쓰려면 운영 코드를 넣어요."}</p>
        ${isAdmin() ? "" : `<button class="btn danger" data-leave>${icon("logout")}운영 모드 끝내기</button>`}</section></div>`;
    $("[data-seatf]", box).addEventListener("submit", (e) => {
      e.preventDefault(); const n = Number(e.currentTarget.n.value);
      if (!Number.isInteger(n) || n < 1 || n > SEAT.count) return toast(`1~${SEAT.count} 사이 번호를 넣어 주세요`, true);
      if (!setMySeat(n)) return toast("이 브라우저에 저장하지 못했어요", true);
      toast(`이 컴퓨터를 ${n}번 자리로 정했어요`); drawDevice();
    });
    const clr = $("[data-clear]", box); if (clr) clr.addEventListener("click", () => { setMySeat(0); toast("자리 번호를 지웠어요"); drawDevice(); });
    const lv = $("[data-leave]", box); if (lv) lv.addEventListener("click", async () => {
      if (!(await confirmBox("운영 모드를 끝낼까요?", mySeat() ? `이 컴퓨터는 ${mySeat()}번 자리로 남아요. 학생용 입장 화면으로 돌아가요.` : "학생용 화면으로 돌아가요.", { ok: "끝내기" }))) return;
      S.entering = true; await ops.staffLeave(); S.user = null; S.role = { kind: "visitor" }; S.entering = false;
      location.hash = "#/"; toast("운영 모드를 끝냈어요");
    });
  }
}
