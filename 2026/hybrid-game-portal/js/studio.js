/* 개발자 스튜디오: 내 게임 목록 · 편집기 · 도움 프롬프트 · 미리 해 보기 · 검토 요청 */
import { $, $$, esc, safeImg, icon, CATS, CAT, LIMITS, MENU_URL, nf, when, toast, openDialog, confirmBox, copyText, busy, db, TS, media, readGameFile, scanHtml, mountGame, scoreText } from "./lib.js";

const ADMIN_SN = "00000";
let E = null; // 편집 중인 게임
let leaveGuard = null;

export function render(app, ctx) {
  const { S, r, header, footer } = ctx;
  if (leaveGuard) { window.removeEventListener("beforeunload", leaveGuard); leaveGuard = null; }
  const signed = S.user && !S.user.isAnonymous, kind = S.role.kind;
  const shell = (inner) => { app.innerHTML = header() + `<main class="console" id="main"><div class="wrap">${inner}</div></main>` + footer(); };
  if (!signed || (kind !== "dev" && kind !== "admin")) {
    const msg = !signed ? "학교 계정(s26_학번@ssh.hs.kr)으로 로그인하면 내 게임을 올릴 수 있어요."
      : kind === "school" ? `학번 ${esc(S.role.sn)}은 아직 개발자로 등록되지 않았어요. 기획자에게 학번을 알려 주세요.`
      : "이 계정은 개발자 계정이 아니에요. 학교 계정으로 다시 로그인해 주세요.";
    shell(`<div class="gate-card card" style="margin:40px auto"><div class="maint-art">${icon("code")}</div><h1>개발자 스튜디오</h1><p>${msg}</p>
      <div class="row-acts" style="justify-content:center">${signed ? `<button class="btn" data-act="logout">${icon("logout")}로그아웃</button>` : ""}<button class="btn primary" data-act="login">${icon("login")}${signed ? "다른 계정으로 로그인" : "학교 계정으로 로그인"}</button></div></div>`);
    return;
  }
  const isAdmin = kind === "admin", mySn = isAdmin ? ADMIN_SN : S.role.sn;
  const lockAt = S.cfg && S.cfg.devLockAt && S.cfg.devLockAt.toDate ? S.cfg.devLockAt.toDate() : null;
  const locked = !isAdmin && (!lockAt || Date.now() >= lockAt.getTime());
  const closed = !isAdmin && !(S.cfg && S.cfg.siteOpen);
  const ctxx = { S, isAdmin, mySn, locked: locked || closed, lockAt, closed, shell, ctx };
  if (!r.b) return listView(ctxx);
  return editorView(ctxx, r.b === "new" ? null : r.b);
}

function lockText(c) {
  if (c.closed) return "지금은 서버 점검 중이라 저장할 수 없어요.";
  if (!c.lockAt) return "수정 마감 시간이 아직 정해지지 않았어요. 관리자에게 알려 주세요.";
  const f = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit" }).format(c.lockAt);
  return c.locked ? `수정 기간이 끝났어요 (${f}). 꼭 고쳐야 하면 기획자에게 이유와 파일을 보내 주세요.` : `${f}부터 수정이 잠겨요. 그 전에 검토 요청까지 마쳐 주세요.`;
}
function statusBadge(g) {
  const live = !!g.publishedAt;
  if (g.status === "live") return '<span class="badge live">공개 중</span>';
  if (g.status === "review") return `<span class="badge review">${live ? "수정본 검토 대기" : "검토 대기"}</span>`;
  if (g.status === "rejected") return '<span class="badge rejected">다시 고쳐 주세요</span>';
  if (g.status === "hidden") return '<span class="badge hidden">공개 중지</span>';
  return `<span class="badge draft">${live ? "공개 중 · 고치는 중" : "작업 중"}</span>`;
}

/* ---------- 목록 ---------- */
async function listView(c) {
  c.shell(`<div class="console-head"><div><h1>개발자 스튜디오</h1><p>${c.isAdmin ? "관리자 테스트 게임과 대신 올리는 게임을 관리해요." : "내 게임을 올리고 고쳐요. 공개는 기획자가 확인한 뒤에 돼요."}</p></div><span class="grow"></span>
    ${c.locked ? "" : `<a class="btn primary" href="#/studio/new">${icon("plus")}새 게임 만들기</a>`}</div>
    <p class="note ${c.locked ? "warn" : ""}">${icon(c.locked ? "alert" : "clock")}<span>${esc(lockText(c))}</span></p>
    <div style="height:16px"></div>
    <ul class="list" data-list><li class="item skel" style="height:86px"></li></ul>
    <div class="cols" style="margin-top:22px">
      <div class="card panel"><h2>${icon("book")}처음이라면</h2><ol style="margin:0;padding-left:20px;display:grid;gap:6px;color:var(--ink-2)"><li><a href="${MENU_URL}" target="_blank" rel="noopener noreferrer">게임 형식 메뉴판</a>에서 프롬프트를 만들어 AI로 게임을 만들어요.</li><li>"새 게임 만들기"에서 아이콘, 대표 이미지, 게임 파일을 올려요.</li><li>"미리 해 보기"로 점수가 잘 기록되는지 확인해요.</li><li>"검토 요청"을 누르면 기획자가 확인하고 공개해요.</li></ol></div>
      <div class="card panel"><h2>${icon("shield")}지켜 주세요</h2><ul style="margin:0;padding-left:20px;display:grid;gap:6px;color:var(--ink-2)"><li>소리는 넣지 않아요.</li><li>한 판은 1~3분, 길어도 5분.</li><li>게임이 끝나면 sendScoreToClub(점수)를 한 번 불러요.</li><li>이름·학번 같은 개인정보는 게임에 넣지 않아요.</li></ul></div>
    </div>`);
  try {
    const qs = c.isAdmin ? await db.collection("portal_games").get() : await db.collection("portal_games").where("devSn", "==", c.mySn).get();
    let list = qs.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (c.isAdmin) list = list.filter((g) => g.devSn === ADMIN_SN || g.isTest);
    list.sort((a, b) => ((b.updatedAt && b.updatedAt.toMillis()) || 0) - ((a.updatedAt && a.updatedAt.toMillis()) || 0));
    const ul = $("[data-list]");
    if (!list.length) { ul.innerHTML = `<li class="empty" style="padding:30px"><div class="em-art">${icon("pad")}</div><h3>아직 만든 게임이 없어요</h3><p>${c.locked ? "수정 기간이 끝났어요." : "\"새 게임 만들기\"로 시작해 보세요."}</p></li>`; return; }
    ul.innerHTML = list.map((g) => `<li class="item">${safeImg(g.icon) ? `<img class="ii" src="${safeImg(g.icon)}" alt="" width="56" height="56">` : `<span class="ii-ph">${icon("image")}</span>`}
      <div><h3>${esc(g.title)} ${statusBadge(g)}${g.isTest ? ' <span class="badge test">테스트</span>' : ""}</h3><p>${esc(CAT[g.category] ? CAT[g.category].label : "")} · ${esc(when(g.updatedAt))} 저장${g.reviewNote ? ` · 기획자 메모: ${esc(g.reviewNote)}` : ""}</p></div>
      <div class="row-acts"><a class="btn sm" href="#/studio/${esc(g.id)}">${icon(c.locked ? "eye" : "edit")}${c.locked ? "보기" : "고치기"}</a>${!c.locked && g.status !== "live" && !g.publishedAt ? `<button class="btn sm icon danger" data-del="${esc(g.id)}" aria-label="${esc(g.title)} 삭제">${icon("trash")}</button>` : ""}</div></li>`).join("");
    ul.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-del]"); if (!b) return;
      if (!(await confirmBox("이 게임을 지울까요?", "작업한 이미지와 파일도 함께 지워져요. 되돌릴 수 없어요.", { ok: "지우기", danger: true }))) return;
      try {
        const id = b.dataset.del, bt = db.batch();
        bt.delete(db.doc("portal_draftMedia/" + id)); bt.delete(db.doc("portal_draftFiles/" + id)); bt.delete(db.doc("portal_games/" + id));
        await bt.commit(); toast("지웠어요"); listView(c);
      } catch (err) { toast("지우지 못했어요", true); }
    });
  } catch (e) { $("[data-list]").innerHTML = `<li class="note danger">${icon("alert")}<span>목록을 불러오지 못했어요. ${e && e.code === "permission-denied" ? "권한이 없거나 점검 중이에요." : "인터넷 연결을 확인해 주세요."}</span></li>`; }
}

/* ---------- 편집기 ---------- */
async function editorView(c, gid) {
  c.shell(`<div class="console-head"><div><h1>${gid ? "게임 고치기" : "새 게임 만들기"}</h1><p>필수 항목을 채우고 "검토 요청"을 누르면 기획자가 확인한 뒤 공개해요.</p></div></div><div class="card panel"><p>불러오는 중…</p></div>`);
  const isNew = !gid;
  E = { gid: gid || db.collection("portal_games").doc().id, isNew, g: null, iconUrl: "", cover: "", shots: [], html: "", hosts: [], warns: [], size: 0, dirty: false, publishedAt: null, status: "draft" };
  if (!isNew) {
    try {
      const [gs, ms, fs] = await Promise.all([db.doc("portal_games/" + gid).get(), db.doc("portal_draftMedia/" + gid).get(), db.doc("portal_draftFiles/" + gid).get()]);
      if (!gs.exists) { toast("게임을 찾지 못했어요", true); location.hash = "#/studio"; return; }
      const g = gs.data(), m = ms.exists ? ms.data() : {};
      E.g = g; E.iconUrl = g.icon || ""; E.cover = m.cover || ""; E.status = g.status; E.publishedAt = g.publishedAt || null;
      E.shots = (m.howto || []).map((img, i) => ({ img, caption: (g.captions || [])[i] || "" }));
      E.html = fs.exists ? fs.data().html || "" : ""; E.size = g.htmlSize || 0; E.hosts = g.hosts || [];
      if (E.html) E.warns = scanHtml(E.html).warns;
    } catch (e) { toast("게임을 불러오지 못했어요", true); location.hash = "#/studio"; return; }
  }
  const g = E.g || { title: "", tagline: "", desc: "", category: "", howto: "", devName: c.isAdmin ? "관리자" : (c.S.role.name || ""), scoreRule: { better: "high", unit: "점", max: 0 }, consent: false, isTest: c.isAdmin };
  const ro = c.locked ? "disabled" : "";
  c.shell(`<div class="console-head"><div><a class="linkbtn" href="#/studio">${icon("back")} 내 게임 목록</a><h1>${isNew ? "새 게임 만들기" : esc(g.title)}</h1><p>${isNew ? "필수(*) 항목을 채우고 검토 요청을 눌러 주세요." : statusBadge({ status: E.status, publishedAt: E.publishedAt })}</p></div></div>
  ${c.locked ? `<p class="note warn">${icon("alert")}<span>${esc(lockText(c))}</span></p><div style="height:14px"></div>` : ""}
  ${g.reviewNote ? `<p class="note warn">${icon("message")}<span>기획자 메모: ${esc(g.reviewNote)}</span></p><div style="height:14px"></div>` : ""}
  <form class="editor" novalidate data-form>
    <div style="display:grid;gap:16px">
      <section class="card panel"><h2>${icon("info")}기본 정보</h2>
        <label class="field"><span>게임 제목 *</span><input class="input" name="title" maxlength="${LIMITS.title}" value="${esc(g.title)}" placeholder="예: 은행잎 대피 작전" autocomplete="off" ${ro} required></label>
        <label class="field"><span>한 줄 소개</span><input class="input" name="tagline" maxlength="${LIMITS.tagline}" value="${esc(g.tagline)}" placeholder="예: 떨어지는 은행잎을 피해 오래 버티기" autocomplete="off" ${ro}></label>
        <div class="cols"><label class="field"><span>분류 *</span><select class="select" name="category" ${ro} required><option value="">고르기</option>${CATS.map((k) => `<option value="${k.key}" ${g.category === k.key ? "selected" : ""}>${esc(k.label)}</option>`).join("")}</select></label>
          <label class="field"><span>만든 사람 표시 이름 * <small>이름만 또는 닉네임</small></span><input class="input" name="devName" maxlength="${LIMITS.devName}" value="${esc(g.devName)}" placeholder="예: 동아" autocomplete="off" ${ro} required></label></div>
        <label class="field"><span>게임 소개</span><textarea class="textarea" name="desc" maxlength="${LIMITS.desc}" rows="3" placeholder="어떤 게임인지 자유롭게 소개해 주세요" ${ro}>${esc(g.desc)}</textarea></label>
      </section>
      <section class="card panel"><h2>${icon("image")}아이콘 *</h2><p>앱 아이콘처럼 꽉 찬 정사각형 그림이에요. 투명한 배경은 안 돼요.</p>
        <div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap"><div data-icon-prev>${E.iconUrl ? `<img class="prev-icon" src="${safeImg(E.iconUrl)}" alt="아이콘 미리보기" width="120" height="120">` : ""}</div>
          <label class="drop" style="flex:1;min-width:220px">${icon("upload")}<span><b>아이콘 이미지 올리기</b><br>PNG·JPG·WEBP, 가운데를 정사각형으로 잘라요</span><input type="file" accept="image/png,image/jpeg,image/webp" data-up="icon" ${ro}></label></div>
        <button type="button" class="help" data-help="icon">${icon("sparkle")}아이콘을 어떻게 만들어야 할지 모르겠어요</button>
      </section>
      <section class="card panel"><h2>${icon("monitor")}대표 이미지 *</h2><p>게임 설명 창 맨 위에 크게 보여요. 실제 게임 화면을 캡처해 주세요 (16:9로 잘려요).</p>
        <div data-cover-prev>${E.cover ? `<img class="prev-cover" src="${safeImg(E.cover)}" alt="대표 이미지 미리보기" width="1600" height="900">` : ""}</div>
        <label class="drop">${icon("upload")}<span><b>대표 이미지 올리기</b><br>게임을 켜고 Win+Shift+S로 캡처한 화면</span><input type="file" accept="image/png,image/jpeg,image/webp" data-up="cover" ${ro}></label>
        <button type="button" class="help" data-help="capture">${icon("info")}게임 화면을 어떻게 캡처하나요?</button>
      </section>
      <section class="card panel"><h2>${icon("pad")}플레이 방법</h2>
        <label class="field"><span>설명</span><textarea class="textarea" name="howto" maxlength="${LIMITS.howto}" rows="4" placeholder="목표, 조작법(키보드·마우스), 점수 얻는 법을 적어 주세요" ${ro}>${esc(g.howto)}</textarea></label>
        <button type="button" class="help" data-help="howto">${icon("sparkle")}플레이 방법을 어떻게 써야 할지 모르겠어요</button>
        <div class="howto-list" data-shots></div>
        <label class="drop" data-shot-drop>${icon("upload")}<span><b>플레이 화면 추가</b> (최대 4장)<br>각 화면 아래에 짧은 설명을 붙일 수 있어요</span><input type="file" accept="image/png,image/jpeg,image/webp" data-up="shot" multiple ${ro}></label>
      </section>
      <section class="card panel"><h2>${icon("code")}게임 파일 *</h2><p>AI가 만들어 준 .html 파일 하나 (900KB 이하)</p>
        <label class="drop">${icon("upload")}<span><b>게임 파일(.html) 올리기</b></span><input type="file" accept=".html,.htm,text/html" data-up="html" ${ro}></label>
        <div data-file-info></div>
      </section>
      <section class="card panel"><h2>${icon("trophy")}점수 규칙</h2>
        <fieldset class="field" style="border:0;margin:0"><legend>어떤 기록이 1등인가요?</legend><div class="seg" role="group" data-better>${[["high", "높을수록 좋아요"], ["low", "낮을수록 좋아요 (시간 기록)"]].map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${g.scoreRule.better === k}" ${ro}>${l}</button>`).join("")}</div></fieldset>
        <div class="cols"><label class="field"><span>단위</span><select class="select" name="unit" ${ro}>${["점", "초", "개", "m", "회"].map((u) => `<option ${g.scoreRule.unit === u ? "selected" : ""}>${u}</option>`).join("")}</select></label>
          <label class="field"><span>나올 수 있는 최고 점수 <small>모르면 0 (제한 없음)</small></span><input class="input num" name="max" type="number" inputmode="numeric" min="0" step="1" value="${Number(g.scoreRule.max) || 0}" ${ro}></label></div>
        <p class="note">${icon("info")}<span>최고 점수를 정하면 그보다 큰 점수는 잘못된 기록으로 보고 저장하지 않아요.</span></p>
      </section>
      <section class="card panel"><h2>${icon("users")}공개 범위</h2>
        <label class="check"><input type="checkbox" name="consent" ${g.consent ? "checked" : ""} ${ro}><span>발표회가 끝난 뒤 학교 밖 사람들에게도 이 게임을 공개해도 괜찮아요<br><small style="color:var(--muted);font-weight:500">체크하지 않으면 나중에 전체 공개할 때 목록에서 빠져요.</small></span></label>
      </section>
    </div>
    <aside class="editor-side">
      <div class="card panel"><h2>${icon("eye")}미리 해 보기</h2><p>올린 파일로 직접 플레이하고 점수가 잘 전달되는지 확인해요. 기록은 남지 않아요.</p><button type="button" class="btn soft" data-preview>${icon("play")}미리 해 보기</button></div>
      <div class="card panel"><h2>${icon("check")}저장</h2><div data-check></div>
        ${c.locked ? "" : `<button type="button" class="btn" data-save="draft">${icon("download")}임시 저장</button><button type="button" class="btn primary" data-save="review">${icon("upload")}검토 요청</button>`}
        ${c.isAdmin ? `<label class="check"><input type="checkbox" name="isTest" ${g.isTest ? "checked" : ""}><span>테스트 게임 (평가 데이터에서 빠짐)</span></label>` : ""}
      </div>
    </aside>
  </form>`);
  const f = $("[data-form]");
  drawShots(c); drawFile(); drawCheck(f);
  const markDirty = () => { E.dirty = true; drawCheck(f); };
  f.addEventListener("input", markDirty);
  leaveGuard = (e) => { if (E && E.dirty) { e.preventDefault(); e.returnValue = ""; } };
  window.addEventListener("beforeunload", leaveGuard);
  $("[data-better]", f).addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (!b || b.disabled) return; $$("[data-v]", f).forEach((x) => x.setAttribute("aria-pressed", x === b)); markDirty(); });
  f.addEventListener("change", async (e) => {
    const inp = e.target.closest("[data-up]"); if (!inp || !inp.files || !inp.files.length) return;
    const kind = inp.dataset.up, files = Array.from(inp.files); inp.value = "";
    try {
      if (kind === "icon") { const r = await media.icon(files[0]); E.iconUrl = r.url; $("[data-icon-prev]", f).innerHTML = `<img class="prev-icon" src="${r.url}" alt="아이콘 미리보기" width="120" height="120">`; }
      if (kind === "cover") { const r = await media.cover(files[0]); E.cover = r.url; $("[data-cover-prev]", f).innerHTML = `<img class="prev-cover" src="${r.url}" alt="대표 이미지 미리보기" width="1600" height="900">`; }
      if (kind === "shot") {
        const room = 4 - E.shots.length; if (room <= 0) { toast("플레이 화면은 4장까지예요", true); return; }
        for (const file of files.slice(0, room)) { const r = await media.shot(file); E.shots.push({ img: r.url, caption: "" }); }
        if (files.length > room) toast("4장까지만 넣었어요");
        drawShots(c);
      }
      if (kind === "html") { const r = await readGameFile(files[0]); E.html = r.html; E.size = r.size; E.hosts = r.hosts; E.warns = r.warns; drawFile(); }
      markDirty();
    } catch (err) { toast(err.message || "파일을 처리하지 못했어요", true); }
  });
  f.addEventListener("click", async (e) => {
    const h = e.target.closest("[data-help]"); if (h) return helpDialog(h.dataset.help, f);
    if (e.target.closest("[data-preview]")) return previewDialog(f);
    const sv = e.target.closest("[data-save]"); if (sv) return save(c, f, sv.dataset.save, sv);
    const rm = e.target.closest("[data-rm-shot]"); if (rm) { E.shots.splice(Number(rm.dataset.rmShot), 1); drawShots(c); markDirty(); }
  });
  f.addEventListener("input", (e) => { const cap = e.target.closest("[data-cap]"); if (cap) E.shots[Number(cap.dataset.cap)].caption = cap.value.slice(0, LIMITS.caption); });
}
function drawShots(c) {
  const box = $("[data-shots]"); if (!box) return;
  box.innerHTML = E.shots.map((s, i) => `<div class="howto-item"><img src="${safeImg(s.img)}" alt="플레이 화면 ${i + 1}" width="320" height="200"><input class="input" data-cap="${i}" maxlength="${LIMITS.caption}" value="${esc(s.caption)}" placeholder="짧은 설명 (예: 방향키로 피해요)" aria-label="플레이 화면 ${i + 1} 설명" ${c.locked ? "disabled" : ""}>${c.locked ? "" : `<button type="button" class="btn sm danger" data-rm-shot="${i}">${icon("trash")}빼기</button>`}</div>`).join("");
  const drop = $("[data-shot-drop]"); if (drop) drop.hidden = E.shots.length >= 4 || c.locked;
}
function drawFile() {
  const box = $("[data-file-info]"); if (!box) return;
  if (!E.html) { box.innerHTML = ""; return; }
  box.innerHTML = `<p class="note">${icon("check")}<span>게임 파일 준비됨 · <b class="num">${nf.format(Math.round(E.size / 1024))}KB</b></span></p>
    ${E.warns.map((w) => `<p class="note warn" style="margin-top:8px">${icon("alert")}<span>${esc(w)}</span></p>`).join("")}
    ${E.hosts.length ? `<div style="margin-top:10px;display:grid;gap:8px"><span style="font-weight:700;font-size:var(--fs-14)">인터넷에서 불러오는 주소 (기획자가 확인해요)</span><div class="hosts">${E.hosts.map((h) => `<code>${esc(h)}</code>`).join("")}</div></div>` : ""}`;
}
function collect(f) {
  const better = ($('[data-better] [aria-pressed="true"]', f) || {}).dataset ? $('[data-better] [aria-pressed="true"]', f).dataset.v : "high";
  return {
    title: f.title.value.trim().slice(0, LIMITS.title), tagline: f.tagline.value.trim().slice(0, LIMITS.tagline), desc: f.desc.value.trim().slice(0, LIMITS.desc),
    category: f.category.value, devName: f.devName.value.trim().slice(0, LIMITS.devName), howto: f.howto.value.trim().slice(0, LIMITS.howto),
    scoreRule: { better, unit: f.unit.value, max: Math.max(0, Math.floor(Number(f.max.value) || 0)) }, consent: f.consent.checked
  };
}
function missing(v) {
  const m = [];
  if (!v.title) m.push("게임 제목"); if (!v.category) m.push("분류"); if (!v.devName) m.push("표시 이름");
  if (!E.iconUrl) m.push("아이콘"); if (!E.cover) m.push("대표 이미지"); if (!E.html) m.push("게임 파일");
  return m;
}
function drawCheck(f) {
  const box = $("[data-check]", f); if (!box) return;
  const m = missing(collect(f));
  box.innerHTML = m.length ? `<p class="note warn">${icon("alert")}<span>검토 요청 전에 채워 주세요: ${esc(m.join(", "))}</span></p>` : `<p class="note">${icon("check")}<span>필수 항목을 모두 채웠어요.</span></p>`;
}
async function save(c, f, kind, btn) {
  const v = collect(f), m = missing(v);
  if (kind === "review" && m.length) { toast("먼저 채워 주세요: " + m.join(", "), true); return; }
  if (kind === "draft" && (!v.title || !v.category || !v.devName)) {
    toast("임시 저장에도 게임 제목, 분류, 표시 이름은 필요해요", true);
    (!v.title ? f.title : !v.category ? f.category : f.devName).focus(); return;
  }
  if (kind === "review" && !v.consent && !(await confirmBox("외부 공개에 동의하지 않았어요", "그래도 검토 요청할까요? 발표회 뒤 전체 공개 때 이 게임은 목록에서 빠져요.", { ok: "그대로 요청" }))) return;
  const total = (E.cover || "").length + E.shots.reduce((n, s) => n + s.img.length, 0);
  if (total > 980000) { toast("이미지 용량이 너무 커요. 플레이 화면을 한 장 빼 주세요.", true); return; }
  busy(btn, true, kind === "review" ? "요청하는 중…" : "저장하는 중…");
  try {
    const status = kind === "review" ? "review" : "draft";
    const isTest = c.isAdmin ? !!(f.isTest && f.isTest.checked) : (E.g ? !!E.g.isTest : false);
    const doc = { ...v, devSn: E.g ? E.g.devSn : c.mySn, captions: E.shots.map((s) => s.caption.slice(0, LIMITS.caption)), status, reviewNote: E.g ? (E.g.reviewNote || "") : "",
      icon: E.iconUrl, isTest, hosts: E.hosts.slice(0, 30), htmlSize: E.size || 0, updatedAt: TS() };
    if (E.isNew) doc.createdAt = TS(); else if (E.g && E.g.createdAt) doc.createdAt = E.g.createdAt;
    if (status === "review") doc.submittedAt = TS(); else if (E.g && E.g.submittedAt) doc.submittedAt = E.g.submittedAt;
    if (E.publishedAt) doc.publishedAt = E.publishedAt;
    if (c.isAdmin && E.g && E.g.status && kind === "draft") doc.status = E.g.status === "live" ? "draft" : E.g.status;
    const b = db.batch();
    b.set(db.doc("portal_games/" + E.gid), doc);
    b.set(db.doc("portal_draftMedia/" + E.gid), { cover: E.cover, howto: E.shots.map((s) => s.img) });
    b.set(db.doc("portal_draftFiles/" + E.gid), { html: E.html || "", updatedAt: TS() });
    await b.commit();
    E.dirty = false; E.isNew = false; E.g = { ...doc, createdAt: doc.createdAt };
    toast(kind === "review" ? "검토를 요청했어요. 기획자가 확인한 뒤 공개해요." : "저장했어요");
    if (location.hash !== "#/studio/" + E.gid) history.replaceState(null, "", "#/studio/" + E.gid);
    busy(btn, false);
    if (kind === "review") location.hash = "#/studio";
  } catch (e) {
    busy(btn, false);
    toast(e && e.code === "permission-denied" ? "저장할 수 없어요. 수정 기간이 끝났거나 권한이 없어요." : "저장하지 못했어요. 인터넷 연결을 확인해 주세요.", true);
  }
}

/* ---------- 도움 프롬프트 ---------- */
function helpDialog(kind, f) {
  const t = f.title.value.trim() || "[게임 제목]", tag = f.tagline.value.trim() || "[한 줄 소개]";
  const P = {
    icon: { h: "아이콘 만들기 프롬프트", p: "아래 문장을 복사해서 Gemini, ChatGPT 같은 이미지 AI에 붙여 넣으세요.", text: `게임 앱 아이콘 이미지를 만들어 줘.\n게임 제목: ${t}\n게임 내용: ${tag}\n조건:\n- 1024×1024 정사각형\n- 배경을 가장자리까지 꽉 채운 색 (투명 배경 금지)\n- 가운데에 게임을 상징하는 그림 하나, 크고 단순하게\n- 글자 넣지 않기\n- 테두리와 둥근 모서리 넣지 않기\n- 밝고 선명한 색` },
    howto: { h: "플레이 방법 쓰기 프롬프트", p: "게임을 만든 AI 대화창에 붙여 넣고, 아래에 게임 코드를 함께 보내세요.", text: `아래는 내가 만든 HTML 게임 코드야. 처음 하는 사람을 위한 플레이 방법을 써 줘.\n형식: 목표 1줄, 조작법(키보드·마우스) 3줄 이내, 점수 얻는 법 1줄, 팁 1줄.\n누구나 알아듣게 쉬운 말로, 전체 300자 이내로.\n[여기에 게임 코드 붙여 넣기]` },
    capture: { h: "게임 화면 캡처하는 법", p: "플레이 화면은 AI로 만들지 말고, 실제 게임 화면을 찍어 주세요. AI 그림은 실제 게임과 달라서 헷갈려요.", text: `1. 게임 파일을 크롬으로 열고 플레이해요.\n2. 보여 주고 싶은 순간에 Win + Shift + S 를 눌러요.\n3. 게임 부분을 드래그해서 캡처해요.\n4. 오른쪽 아래 알림을 눌러 저장(PNG)해요.\n5. 그 파일을 여기에 올려요.\n\n대표 이미지: 게임이 가장 재밌어 보이는 장면\n플레이 방법: 시작 화면, 조작하는 장면, 점수가 나오는 장면` }
  }[kind];
  const d = openDialog(`<div class="confirm"><h3>${esc(P.h)}</h3><p>${esc(P.p)}</p><pre class="prompt-box">${esc(P.text)}</pre><div class="acts"><button class="btn ghost" data-close>닫기</button>${kind === "capture" ? "" : `<button class="btn primary" data-copy autofocus>${icon("copy")}복사하기</button>`}</div></div>`, { label: P.h });
  const c = $("[data-copy]", d.el);
  if (c) c.addEventListener("click", async () => { toast((await copyText(P.text)) ? "복사했어요" : "복사하지 못했어요. 직접 선택해서 복사해 주세요", false); });
}

/* ---------- 미리 해 보기 ---------- */
function previewDialog(f) {
  if (!E.html) { toast("먼저 게임 파일을 올려 주세요", true); return; }
  const v = collect(f);
  const d = openDialog(`<div class="confirm" style="gap:12px"><h3>${esc(v.title || "미리 해 보기")}</h3>
    <div class="preview-stage" data-stage></div>
    <div class="row-acts"><span class="score-pill" style="background:var(--bg-2);color:var(--ink-2)" data-pill>${icon("trophy")}<span>게임이 끝나면 여기에 점수가 떠요</span></span></div>
    <div data-errs></div><div class="acts"><button class="btn" data-restart>${icon("refresh")}처음부터</button><button class="btn primary" data-close>닫기</button></div></div>`, { label: "미리 해 보기", onClose: () => runner && runner.destroy() });
  let runner = null;
  const start = () => {
    if (runner) runner.destroy();
    $("[data-pill]", d.el).innerHTML = icon("trophy") + "<span>게임이 끝나면 여기에 점수가 떠요</span>";
    $("[data-errs]", d.el).innerHTML = "";
    runner = mountGame($("[data-stage]", d.el), E.html, {
      onScore: (s) => { const p = $("[data-pill]", d.el); p.style.background = "var(--yellow)"; p.style.color = "#3b2a00"; p.innerHTML = icon("check") + `<span>포털이 받은 점수: ${esc(scoreText(s, v.scoreRule))}</span>`; if (v.scoreRule.max && s > v.scoreRule.max) toast("최고 점수보다 커서 실제로는 저장되지 않아요", true); },
      onError: (m) => { const box = $("[data-errs]", d.el); if (box && box.children.length < 3) box.insertAdjacentHTML("beforeend", `<p class="note danger" style="margin-top:6px">${icon("alert")}<span>게임 오류: ${esc(m)}</span></p>`); }
    });
  };
  $("[data-restart]", d.el).addEventListener("click", start);
  start();
}
