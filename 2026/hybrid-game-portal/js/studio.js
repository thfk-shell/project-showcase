/* 개발자 스튜디오: 내 게임 현황 · 한줄평 답글 · 프로필 꾸미기 · 편집기 · 도움 프롬프트 · 미리 해 보기 · 검토 요청 */
import {
  $, $$, esc, safeImg, icon, LIMITS, MENU_URL, PLAY_TIMES, nf, when, relTime, starRow, avatarHtml, avg, ms, countUp,
  toast, openDialog, confirmBox, copyText, busy, db, auth, TS, DEL, media, readGameFile, scanHtml, mountGame, scoreText,
  scoreItem, ruleSteps, SCORE_UNITS, sigHash, catalogEntry, cardMedia, devHash, autoPubOn, isOpenPhase, AUTO_PUB_END, withVersion, verOf, nextVer, fixFull,
  AV_PARTS, AV_RE, avKey, avParts, randomAvatar, hasBad, BAD_MSG, nickErr, stickySide, CONTROL, devTag, cleanName, devBadge,
  loadNews, newsLines, newsInline, newsSeen, markNewsSeen, openNews,
} from "./lib.js";

const ADMIN_SN = "00000";
let E = null; // 편집 중인 게임
let leaveGuard = null;

export function render(app, ctx) {
  const { S, r, header, footer } = ctx;
  if (leaveGuard) { window.removeEventListener("beforeunload", leaveGuard); leaveGuard = null; }
  S.onMyReviews = null;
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
  const isAdmin = kind === "admin", mySn = isAdmin ? ADMIN_SN : S.role.sn, uid = S.user.uid;
  // 16차: 올리기·고치기는 언제나 열려 있다. 막는 곳은 '공개'와 '삭제'(관리자 승인)뿐
  // 12차: 개발자는 늘 학번_이름 (기획자 등록 이름 → 학교 구글 계정 이름)
  const myTag = isAdmin ? "관리자" : devTag(mySn, cleanName(S.role.name) || cleanName(S.user.displayName));
  // 19차: '모두에게 공개' 단계에서는 개발자의 고치기·지우기(삭제 요청)를 막는다. 관리자는 그대로
  const c = { S, isAdmin, mySn, uid, locked: !isAdmin && isOpenPhase(S.cfg), shell, ctx, myTag, named: isAdmin || /_/.test(myTag) };
  if (c.locked && r.b === "new") { location.replace("#/studio"); return; }
  // 스튜디오를 열어 둔 채 관리자가 단계를 바꾸면 잠금 상태를 바로 다시 그린다 (고치던 내용이 있으면 잠글 때만 다시 그림)
  S.onCfg = (cfg) => {
    if (!location.hash.startsWith("#/studio")) return;
    const lockNow = !isAdmin && isOpenPhase(cfg);
    if (lockNow !== c.locked && (lockNow || !(E && E.dirty))) render(app, ctx);
  };
  if (!r.b) return listView(c);
  if (r.b === "comments") return commentsView(c);
  if (r.b === "profile") return profileEdit(c);
  return editorView(c, r.b === "new" ? null : r.b);
}

function tabs(cur, c) {
  const n = c.S.my.reviews.filter((x) => !c.S.my.read[x.id]).length;
  return `<nav class="tabs" aria-label="스튜디오 메뉴">
    <a href="#/studio" ${cur === "list" ? 'aria-current="page"' : ""}>${icon("pad")}내 게임</a>
    <a href="#/studio/comments" ${cur === "comments" ? 'aria-current="page"' : ""}>${icon("message")}한줄평·답글${n ? `<span class="cnt">${n > 99 ? "99+" : n}</span>` : ""}</a>
    <a href="#/studio/profile" ${cur === "profile" ? 'aria-current="page"' : ""}>${icon("user")}내 프로필</a></nav>`;
}
function lockText(c) {
  if (c.locked) return "지금은 '모두에게 공개' 기간이라 게임을 고치거나 지울 수 없어요. 올린 게임은 그대로 공개돼 있어요. 꼭 고쳐야 하면 기획자에게 이유를 알려 주세요.";
  return autoPub(c) ? "지금은 '공개하기'를 누르면 바로 공개돼요." : "게임 올리기와 고치기는 언제든 할 수 있어요. '검토 요청'을 누르면 기획자가 확인하고 공개해요. 게임 삭제도 기획자가 승인하면 지워져요.";
}
function statusBadge(g) {
  const live = !!g.publishedAt;
  if (g.status === "live") return '<span class="badge live">공개 중</span>';
  if (g.status === "review" && g.delReq) return '<span class="badge rejected">삭제 승인 대기</span>';
  if (g.status === "review") return `<span class="badge review">${live ? "수정본 검토 대기" : "검토 대기"}</span>`;
  if (g.status === "rejected") return '<span class="badge rejected">보완 요청 받음</span>';
  if (g.status === "hidden") return '<span class="badge hidden">공개 중지</span>';
  return `<span class="badge draft">${live ? "공개 중 · 고치는 중" : "작업 중"}</span>`;
}
async function myProfile(c) {
  if (!(c.uid in c.S.profiles)) { try { c.S.profiles[c.uid] = await c.ctx.api.profile(c.uid); } catch (e) { c.S.profiles[c.uid] = null; } }
  const p = c.S.profiles[c.uid];
  // 12차: 예전 닉네임으로 저장된 프로필은 학번_이름으로 저절로 바꾼다 (캐릭터·소개는 그대로)
  if (p && !c.isAdmin && c.named && p.nick !== c.myTag) { try { await c.ctx.api.saveProfile(c.uid, { ...p, nick: c.myTag }); p.nick = c.myTag; } catch (e) {} }
  return p;
}

/* ---------- 포털 새 소식 (CHANGELOG.md) ---------- */
async function newsCard(root) {
  const list = await loadNews(); const box = root.querySelector("[data-news]");
  if (!box || !list.length) return;
  const n = list[0], lines = newsLines(n), unread = newsSeen() !== n.id;
  box.innerHTML = `<div class="card panel nw-card${unread ? " unread" : ""}"><div class="nw-head"><h2>${icon("megaphone")}포털 새 소식${unread ? '<i class="nw-dot" aria-label="새 소식"></i>' : ""}</h2><span class="nw-date num">${esc(n.date)}</span></div>
    <p class="nw-t">${esc(n.title)}</p><ul>${lines.slice(0, 4).map((x) => `<li>${newsInline(x)}</li>`).join("")}</ul>
    <button type="button" class="linkbtn" data-news-all>${lines.length > 4 ? `${lines.length - 4}개 더 · ` : ""}전체 수정 내역 보기</button></div>`;
  box.querySelector("[data-news-all]").addEventListener("click", () => openNews(list));
  markNewsSeen(n.id); // 화면에 보였으면 읽은 것으로 (빨간 점은 이번 화면에서만 보임)
}

/* ---------- 내 게임 (현황판) ---------- */
async function listView(c) {
  const p = await myProfile(c);
  c.shell(`<div class="console-head"><div><h1>개발자 스튜디오</h1><p>${c.isAdmin ? "관리자 테스트 게임과 대신 올리는 게임을 관리해요." : (autoPub(c) ? "내 게임을 올리고, 받은 별점과 한줄평을 확인해요. 12월 29일(화) 낮 12시까지는 '공개하기'로 바로 올라가요." : "내 게임을 올리고, 받은 별점과 한줄평을 확인해요. 공개는 기획자가 확인한 뒤에 돼요.")}</p></div><span class="grow"></span>
    ${c.locked ? "" : `<a class="btn primary" href="#/studio/new">${icon("plus")}새 게임 만들기</a>`}</div>
    ${tabs("list", c)}
    <a class="me-card card" href="#/studio/profile">${avatarHtml(p ? p.avatar : c.uid, { size: 64 })}<div><span class="me-k">내 프로필</span><b class="dev-name">${esc(c.myTag)}</b><span>${esc((p && p.bio) || "프로필 그림과 닉네임을 정하면 게임 카드와 '만든 사람들'에 보여요.")}</span></div><span class="btn sm soft">${icon("edit")}${p ? "꾸미기" : "만들기"}</span></a>
    <p class="note ${c.locked ? "warn" : ""}">${icon(c.locked ? "alert" : "clock")}<span>${esc(lockText(c))}</span></p>
    <p class="note">${icon("info")}<span><b>발표회 날(12월 30일)에는 개발자도 컴퓨터실 입장 화면에서 학번·이름·입장 코드를 넣고 들어가요.</b> 개발자 계정으로는 구경만 할 수 있고, 플레이 기록은 랭킹에 들어가지 않아요.</span></p>
    <div data-news></div>
    <h2 class="st-h">${icon("pad")}내 게임</h2>
    <ul class="dash" data-list><li class="dash-card card skel" style="height:180px"></li></ul>
    <div class="cols" style="margin-top:26px">
      <div class="card panel"><h2>${icon("book")}처음이라면</h2><ol style="margin:0;padding-left:20px;display:grid;gap:6px;color:var(--ink-2)"><li><a href="${MENU_URL}" target="_blank" rel="noopener noreferrer">게임 형식 메뉴판</a>에서 프롬프트를 만들어 AI로 게임을 만들어요.</li><li>"새 게임 만들기"에서 아이콘, 대표 이미지, 게임 파일을 올려요.</li><li>"미리 해 보기"로 점수가 잘 기록되는지 확인해요.</li><li>${autoPub(c) ? '"공개하기"를 누르면 바로 올라가요 (12월 29일 화요일 낮 12시까지).' : '"검토 요청"을 누르면 기획자가 확인하고 공개해요.'}</li></ol></div>
      <div class="card panel"><h2>${icon("shield")}지켜 주세요</h2><ul style="margin:0;padding-left:20px;display:grid;gap:6px;color:var(--ink-2)"><li><b>게임에 소리(효과음·배경음)를 꼭 넣어요.</b> 발표회 날 컴퓨터실에는 이어폰·헤드셋이 있어요.</li><li>한 판은 1~3분, 길어도 5분. 편집기에서 '한 판 시간'을 꼭 골라요.</li><li>게임이 끝나면 sendScoreToClub(점수)를 한 번 불러요.</li><li>조작 방법(쓰는 키·마우스)을 편집기에 자세히 적어요.</li><li>이름·학번 같은 개인정보, 비속어는 게임·닉네임·답글에 넣지 않아요.</li></ul></div>
    </div>`);
  newsCard(document);
  try {
    const qs = c.isAdmin ? await db.collection("portal_games").get() : await db.collection("portal_games").where("devSn", "==", c.mySn).get();
    let list = qs.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (c.isAdmin) list = list.filter((g) => g.devSn === ADMIN_SN || g.isTest);
    list.sort((a, b) => ms(b.updatedAt) - ms(a.updatedAt));
    const ul = $("[data-list]");
    if (!list.length) { ul.innerHTML = `<li class="empty" style="padding:30px;grid-column:1/-1"><div class="em-art">${icon("pad")}</div><h3>아직 만든 게임이 없어요</h3><p>${c.locked ? "'모두에게 공개' 기간이라 새 게임을 올릴 수 없어요." : "\"새 게임 만들기\"로 시작해 보세요."}</p></li>`; return; }
    const drawList = () => {
      ul.innerHTML = list.map((g) => dashCard(c, g)).join("");
      list.forEach(async (g) => {
        if (!c.S.catalog[g.id]) return;
        try { const n = await c.ctx.api.count(g.id); countUp($(`[data-plays="${CSS.escape(g.id)}"]`), n); } catch (e) { const el = $(`[data-plays="${CSS.escape(g.id)}"]`); if (el) el.textContent = "–"; }
      });
    };
    drawList();
    c.S.onMyReviews = () => { if (document.contains(ul)) drawList(); };
    ul.addEventListener("click", async (e) => {
      // 16차: 개발자는 바로 지우지 못한다. 삭제 요청 → 관리자 '검토' 탭에서 승인하면 지워진다
      const q = e.target.closest("[data-delreq],[data-delcancel]");
      if (q && c.locked) { toast(lockText(c), true); return; }
      if (q) {
        const undo = q.hasAttribute("data-delcancel"), g = list.find((x) => x.id === (undo ? q.dataset.delcancel : q.dataset.delreq)); if (!g) return;
        if (!undo && !(await confirmBox(`'${g.title}' 삭제를 요청할까요?`, `기획자가 승인하면 게임 파일과 이미지가 모두 지워지고 되돌릴 수 없어요.${c.S.catalog[g.id] ? " 승인하기 전까지는 지금처럼 공개돼 있어요." : ""}`, { ok: "삭제 요청", danger: true }))) return;
        busy(q, true);
        try {
          await db.doc("portal_games/" + g.id).update(undo ? { status: g.delPrev === "review" ? "review" : "draft", delReq: DEL(), delPrev: DEL(), updatedAt: TS() } : { status: "review", delReq: true, delPrev: g.status || "draft", submittedAt: TS(), updatedAt: TS() });
          toast(undo ? "삭제 요청을 취소했어요" : "삭제를 요청했어요. 기획자가 승인하면 지워져요."); listView(c);
        } catch (err) { busy(q, false); toast(err && err.code === "permission-denied" ? "아직 저장이 막혀 있어요. 기획자에게 알려 주세요." : "요청하지 못했어요. 인터넷 연결을 확인해 주세요.", true); }
        return;
      }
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
function dashCard(c, g) {
  const live = !!c.S.catalog[g.id], st = c.S.stats[g.id] || {}, a = avg(st);
  const revs = c.S.my.reviews.filter((r) => r.gid === g.id), unanswered = revs.filter((r) => !r.reply).length, unread = revs.filter((r) => !c.S.my.read[r.id]).length;
  const dist = [5, 4, 3, 2, 1].map((k) => { const v = st["s" + k] || 0, pct = st.count ? Math.round((v / st.count) * 100) : 0; return `<li><span class="num">${k}</span><span class="bar"><i style="--w:${pct}%"></i></span></li>`; }).join("");
  return `<li class="dash-card card">
    <div class="dc-top">${safeImg(g.icon) ? `<img class="ii" src="${safeImg(g.icon)}" alt="" width="56" height="56">` : `<span class="ii-ph">${icon("image")}</span>`}
      <div class="dc-t"><h3>${esc(g.title)}</h3><p>${statusBadge(g)}${g.isTest ? ' <span class="badge test">테스트</span>' : ""} <span>${esc(when(g.updatedAt))} 저장</span></p></div></div>
    ${g.reviewNote ? `<p class="note warn">${icon("message")}<span>기획자 메모: ${esc(g.reviewNote)}</span></p>` : ""}
    ${live ? `<dl class="dc-stats"><div><dt>플레이</dt><dd class="num" data-plays="${esc(g.id)}">…</dd></div><div><dt>별점</dt><dd class="num">${a || "–"}</dd></div><div><dt>평가 수</dt><dd class="num">${nf.format(st.count || 0)}</dd></div><div><dt>답글 기다림</dt><dd class="num ${unanswered ? "hot" : ""}">${nf.format(unanswered)}</dd></div></dl>
      ${st.count ? `<ol class="rs-bars mini-bars" aria-label="별점 분포">${dist}</ol>` : ""}` : `<p class="dc-hint">${icon("info")}<span>공개되면 플레이 수, 별점, 한줄평이 여기에 모여요.</span></p>`}
    <div class="row-acts">
      <a class="btn sm" href="#/studio/${esc(g.id)}">${icon(c.locked ? "eye" : "edit")}${c.locked ? "보기" : "고치기"}</a>
      ${live ? `<a class="btn sm ghost" href="#/g/${encodeURIComponent(g.id)}">${icon("eye")}방문자 화면으로 보기</a>` : ""}
      ${live && revs.length ? `<a class="btn sm soft" href="#/studio/comments?g=${encodeURIComponent(g.id)}">${icon("message")}한줄평 ${nf.format(revs.length)}${unread ? ` <span class="cnt">${unread}</span>` : ""}</a>` : ""}
      ${c.locked ? "" : !c.isAdmin ? (g.status === "review" && g.delReq ? `<button class="btn sm" data-delcancel="${esc(g.id)}">${icon("back")}삭제 요청 취소</button>` : `<button class="btn sm danger" data-delreq="${esc(g.id)}">${icon("trash")}삭제 요청</button>`) : g.status !== "live" && !g.publishedAt ? `<button class="btn sm icon danger" data-del="${esc(g.id)}" aria-label="${esc(g.title)} 삭제">${icon("trash")}</button>` : ""}
    </div></li>`;
}

/* ---------- 한줄평·답글 (받은 편지함처럼) ---------- */
function commentsView(c) {
  const want = new URLSearchParams(location.hash.split("?")[1] || "").get("g") || "";
  let filter = "all", gsel = want;
  c.shell(`<div class="console-head"><div><h1>한줄평·답글</h1><p>내 게임에 달린 한줄평이에요. 별점이 낮거나 오류를 알려 준 한줄평부터 답하면 좋아요.</p></div></div>
    ${tabs("comments", c)}
    <div class="inbox-tools"><div class="seg" role="group" aria-label="보기" data-f>${[["all", "전체"], ["unread", "안 읽음"], ["todo", "답글 안 단 것"], ["low", "별점 1~2"]].map(([k, l], i) => `<button type="button" data-v="${k}" aria-pressed="${i === 0}">${l}</button>`).join("")}</div>
      <label class="field inline"><span class="sr">게임</span><select class="select" data-g><option value="">모든 게임</option>${c.S.my.gids.map((id) => `<option value="${esc(id)}" ${id === want ? "selected" : ""}>${esc((c.S.catalog[id] || {}).title || id)}</option>`).join("")}</select></label>
      <span class="grow"></span><button class="btn sm ghost" data-allread>${icon("check")}모두 읽음</button></div>
    <ul class="inbox" data-l></ul>`);
  const ul = $("[data-l]");
  const draw = () => {
    if (!document.contains(ul)) return;
    let list = c.S.my.reviews.filter((r) => !gsel || r.gid === gsel);
    if (filter === "unread") list = list.filter((r) => !c.S.my.read[r.id]);
    if (filter === "todo") list = list.filter((r) => !r.reply);
    if (filter === "low") list = list.filter((r) => r.stars <= 2);
    ul.innerHTML = list.length ? list.map((r) => { const g = c.S.catalog[r.gid] || {}, read = !!c.S.my.read[r.id];
      return `<li class="ib-item card${read ? " read" : ""}" data-rid="${esc(r.id)}">
        <div class="ib-top"><img src="${safeImg(g.icon)}" alt="" width="36" height="36"><div><b>${esc(r.nick || "익명")}</b> · ${esc(g.title || "")}<span class="ib-meta">${starRow(r.stars)} <span>${esc(relTime(r.at))}</span>${read ? "" : ' <span class="badge review">새 한줄평</span>'}</span></div>
          <a class="btn sm ghost" href="#/g/${encodeURIComponent(r.gid)}/${encodeURIComponent(r.id)}">${icon("eye")}<span>게임 화면에서 보기</span></a></div>
        ${r.text ? `<p class="ib-text">${esc(r.text)}</p>` : `<p class="ib-text muted">별점만 남겼어요</p>`}
        ${r.reply ? `<div class="rv-reply">${avatarHtml((c.S.profiles[c.uid] || {}).avatar || c.uid, { size: 26 })}<div><span class="rv-dev">내 답글<span class="rv-time">${esc(relTime(r.reply.at))}</span></span><p>${esc(r.reply.text)}</p></div></div>` : ""}
        <div class="row-acts"><button class="btn sm ${r.reply ? "" : "primary"}" data-reply>${icon("reply")}${r.reply ? "답글 고치기" : "답글 달기"}</button>${read ? "" : `<button class="btn sm ghost" data-read>${icon("check")}읽음</button>`}</div>
      </li>`; }).join("")
      : `<li class="empty"><div class="em-art">${icon("message")}</div><h3>${c.S.my.gids.length ? "여기에 보여 줄 한줄평이 없어요" : "아직 공개된 내 게임이 없어요"}</h3><p>${c.S.my.gids.length ? "다른 보기를 골라 보세요." : "게임이 공개되고 한줄평이 달리면 여기에 모여요."}</p></li>`;
  };
  draw();
  c.S.onMyReviews = draw;
  $("[data-f]").addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (!b) return; filter = b.dataset.v; $$("[data-f] [data-v]").forEach((x) => x.setAttribute("aria-pressed", x === b)); draw(); });
  $("[data-g]").addEventListener("change", (e) => { gsel = e.target.value; draw(); });
  $("[data-allread]").addEventListener("click", async () => { await c.S.markRead(c.S.my.reviews.map((r) => r.id)); draw(); toast("모두 읽음으로 표시했어요"); });
  ul.addEventListener("click", async (e) => {
    const li = e.target.closest("[data-rid]"); if (!li) return;
    const r = c.S.my.reviews.find((x) => x.id === li.dataset.rid); if (!r) return;
    if (e.target.closest("[data-read]")) { await c.S.markRead([r.id]); draw(); return; }
    if (e.target.closest("[data-reply]")) {
      if ($(".reply-form", li)) return;
      const f = document.createElement("form"); f.className = "reply-form"; f.noValidate = true;
      f.innerHTML = `<label class="field"><span>답글 <small>정중하게, 짧게. 개인정보와 홍보 문구는 쓰지 않아요</small></span><textarea class="textarea" maxlength="${LIMITS.reply}" rows="2" placeholder="예: 플레이해 줘서 고마워요! 말한 부분 고쳐 볼게요">${esc((r.reply && r.reply.text) || "")}</textarea><span class="counter num" data-cnt>0 / ${LIMITS.reply}</span></label>
        <div class="row-acts">${r.reply ? `<button type="button" class="btn sm danger" data-rm>${icon("trash")}답글 지우기</button>` : ""}<span class="grow"></span><button type="button" class="btn sm ghost" data-cancel>취소</button><button class="btn sm primary">${icon("reply")}올리기</button></div>`;
      li.appendChild(f);
      const ta = $("textarea", f), cnt = $("[data-cnt]", f); ta.focus();
      const sync = () => { cnt.textContent = ta.value.length + " / " + LIMITS.reply; }; sync(); ta.addEventListener("input", sync);
      const send = async (text, btn) => {
        busy(btn, true, "올리는 중…");
        try { await c.ctx.api.reply(r.id, text); await c.S.markRead([r.id]); toast(text ? "답글을 올렸어요" : "답글을 지웠어요"); }
        catch (err) { busy(btn, false); toast(err && err.code === "permission-denied" ? "답글을 쓸 수 없어요 (점검 중이거나 권한 없음)" : "올리지 못했어요", true); }
      };
      f.addEventListener("click", (ev) => { if (ev.target.closest("[data-cancel]")) f.remove(); const rm = ev.target.closest("[data-rm]"); if (rm) send("", rm); });
      f.addEventListener("submit", (ev) => { ev.preventDefault(); const t = ta.value.trim().slice(0, LIMITS.reply); if (!t) return ta.focus(); if (hasBad(t)) { ta.classList.add("bad"); toast(BAD_MSG, true); ta.focus(); return; } ta.classList.remove("bad"); send(t, $("button.primary", f)); });
    }
  });
}

/* ---------- 내 프로필 꾸미기: 배경 · 표정 · 모자를 골라 캐릭터 만들기 ---------- */
const AV_LABEL = { bg: "배경 색", face: "표정", hat: "머리 장식" };
async function profileEdit(c) {
  const p = (await myProfile(c)) || {};
  // 처음이면 무작위 캐릭터로 시작. 예전 그림(올린 사진·기본 캐릭터)은 비슷한 조합으로 바꿔서 이어 간다
  let cur = AV_RE.test(String(p.avatar || "")) ? avParts(p.avatar) : p.avatar ? avParts(p.avatar) : avParts(randomAvatar());
  const key = () => avKey(cur.bg, cur.face, cur.hat);
  c.shell(`<div class="console-head"><div><h1>내 프로필</h1><p>게임 카드, 상세 화면, '만든 사람들'에 보이는 내 모습이에요. 학번과 이름은 어디에도 보이지 않아요.</p></div></div>
    ${tabs("profile", c)}
    <form class="prof-grid" novalidate data-f>
      <div class="card panel av-build"><h2>${icon("user")}내 캐릭터 만들기</h2>
        <div class="avb-top"><span class="avb-big" data-big></span><div><p>배경 색, 표정, 머리 장식을 하나씩 골라요.</p><button type="button" class="btn soft" data-rand>${icon("refresh")}무작위로 바꾸기</button></div></div>
        ${["bg", "face", "hat"].map((part) => `<fieldset class="avb-row"><legend>${AV_LABEL[part]}</legend><div class="avb-opts" role="radiogroup" aria-label="${AV_LABEL[part]}" data-part="${part}"></div></fieldset>`).join("")}
        ${safeImg(p.avatar) ? `<p class="mini-hint">${icon("info")}예전에 올린 그림은 이제 쓰지 않아요. 저장하면 이 캐릭터로 바뀌어요.</p>` : ""}
      </div>
      <div style="display:grid;gap:16px;align-content:start">
        <div class="card panel"><h2>${icon("edit")}소개</h2>
          <div class="field dev-as"><span>표시 이름 <small>개발자는 학번_이름으로 고정돼요 (선생님 결정)</small></span><p class="dev-as-row"><b class="dev-name">${esc(c.myTag)}</b>${devBadge(true)}</p>${c.named ? "" : `<small>이름이 아직 등록되지 않아 학번만 보여요. 기획자에게 이름 등록을 부탁해 주세요.</small>`}<input type="hidden" name="nick" value="${esc(c.myTag)}"></div>
          <label class="field"><span>한 줄 소개 <small>선택</small></span><input class="input" name="bio" maxlength="${LIMITS.bio}" value="${esc(p.bio || "")}" placeholder="예: 피하기 게임을 좋아하는 개발자" autocomplete="off"></label>
          <p class="mini-hint">게임 카드·답글·랭킹에 학번_이름과 반짝이는 개발자 표시가 함께 보여요. 프로필 캐릭터와 한 줄 소개는 자유롭게 꾸며요. 비속어는 쓸 수 없어요.</p>
          <button class="btn primary" type="submit">${icon("check")}저장</button>
        </div>
        <div class="card panel"><h2>${icon("eye")}미리 보기</h2><div class="prof-prev" data-prev></div></div>
      </div>
    </form>`);
  const f = $("[data-f]");
  const opts = (part) => Array.from({ length: AV_PARTS[part] }, (_, i) => {
    const t = { ...cur, [part]: i };
    return `<button type="button" role="radio" class="av-opt" data-p="${part}" data-i="${i}" aria-checked="${cur[part] === i}" aria-label="${AV_LABEL[part]} ${i + 1}">${avatarHtml(avKey(t.bg, t.face, t.hat), { size: 46 })}</button>`;
  }).join("");
  const draw = () => {
    $$("[data-part]", f).forEach((row) => { row.innerHTML = opts(row.dataset.part); });
    $("[data-big]", f).innerHTML = avatarHtml(key(), { size: 112 });
    prev();
  };
  const prev = () => {
    const nick = f.nick.value.trim() || "닉네임", bio = f.bio.value.trim();
    $("[data-prev]").innerHTML = `<div class="maker-card">${avatarHtml(key(), { size: 64 })}<div><b class="dev-name">${esc(nick)}</b>${devBadge(true)}<p>${esc(bio || "한 줄 소개가 여기에 보여요")}</p></div></div>
      <span class="gc-dev">${avatarHtml(key(), { size: 22 })}<span class="dev-name">${esc(nick)}</span></span>`;
    f.bio.classList.toggle("bad", hasBad(f.bio.value));
  };
  draw();
  f.addEventListener("input", prev);
  const pop = () => { const a = $("[data-big] .av", f); if (a && a.animate) a.animate([{ transform: "scale(.86) rotate(-6deg)" }, { transform: "scale(1.06) rotate(3deg)" }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.16,1,.3,1)" }); };
  f.addEventListener("click", (e) => {
    const b = e.target.closest("[data-p]");
    if (b) { cur = { ...cur, [b.dataset.p]: Number(b.dataset.i) }; draw(); pop(); if (window.SFX) window.SFX.play("tag", true); return; }
    if (e.target.closest("[data-rand]")) { cur = avParts(randomAvatar()); draw(); pop(); if (window.SFX) window.SFX.play("dice"); }
  });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nick = f.nick.value.trim(), bio = f.bio.value.trim().slice(0, LIMITS.bio);
    if (hasBad(bio)) { toast(BAD_MSG, true); f.bio.focus(); return; }
    const btn = $("button[type=submit]", f); busy(btn, true, "저장하는 중…");
    const avatar = key();
    try { await c.ctx.api.saveProfile(c.uid, { nick, bio, avatar }); c.S.profiles[c.uid] = { nick, bio, avatar }; busy(btn, false); toast("프로필을 저장했어요"); }
    catch (err) {
      busy(btn, false);
      // 4차 규칙은 새 캐릭터 형식(a1-2-3)을 모른다 → 기본 캐릭터 번호로 저장
      if (err && err.code === "permission-denied") {
        try { const old = "p" + cur.bg; await c.ctx.api.saveProfile(c.uid, { nick, bio, avatar: old }); c.S.profiles[c.uid] = { nick, bio, avatar: old }; toast("저장했어요 (새 캐릭터는 관리자가 규칙을 바꾸면 보여요)"); return; }
        catch (e2) { toast("저장할 수 없어요 (개발자 계정인지 확인해 주세요)", true); return; }
      }
      toast("저장하지 못했어요", true);
    }
  });
}

/* ---------- 편집기 ---------- */
async function editorView(c, gid) {
  c.shell(`<div class="console-head"><div><h1>${gid ? "게임 고치기" : "새 게임 만들기"}</h1><p>필수 항목을 채우고 ${autoPub(c) ? '"공개하기"를 누르면 바로 올라가요.' : '"검토 요청"을 누르면 기획자가 확인한 뒤 공개해요.'}</p></div></div><div class="card panel"><p>불러오는 중…</p></div>`);
  const isNew = !gid;
  E = { gid: gid || db.collection("portal_games").doc().id, isNew, g: null, iconUrl: "", cover: "", shots: [], html: "", hosts: [], warns: [], size: 0, dirty: false, publishedAt: null, status: "draft", keys: "", devName: "", tried: false, sig: "", sigOk: false, c };
  if (!isNew) {
    try {
      const [gs, msn, fs] = await Promise.all([db.doc("portal_games/" + gid).get(), db.doc("portal_draftMedia/" + gid).get(), db.doc("portal_draftFiles/" + gid).get()]);
      if (!gs.exists) { toast("게임을 찾지 못했어요", true); location.hash = "#/studio"; return; }
      const g = gs.data(), m = msn.exists ? msn.data() : {};
      E.g = g; E.iconUrl = g.icon || ""; E.cover = m.cover || ""; E.status = g.status; E.publishedAt = g.publishedAt || null;
      E.keys = g.keys || (Array.isArray(g.controls) ? g.controls.filter((k) => CONTROL[k]).map((k) => CONTROL[k].l).join(", ") : "");
      E.shots = (m.howto || []).map((img, i) => ({ img, caption: (g.captions || [])[i] || "" }));
      E.html = fs.exists ? fs.data().html || "" : ""; E.size = g.htmlSize || 0; E.hosts = g.hosts || [];
      if (E.html) E.warns = scanHtml(E.html).warns;
      E.sig = g.sig || "";
    } catch (e) { toast("게임을 불러오지 못했어요", true); location.hash = "#/studio"; return; }
  }
  const prof = await myProfile(c);
  // 만든 사람 이름은 프로필 닉네임을 그대로 쓴다 (관리자가 대신 고칠 때는 원래 이름 유지)
  E.devName = c.isAdmin ? ((E.g && E.g.devName) || "관리자") : c.myTag;
  const g = E.g || { title: "", tagline: "", desc: "", howto: "", playTime: "", devName: E.devName, scoreRule: { better: "high", unit: "점", max: 0 }, consent: false, isTest: c.isAdmin };
  const ro = c.locked ? "disabled" : "";
  const req = '<em class="req-star" aria-hidden="true">*</em>';
  c.shell(`<div class="console-head"><div><a class="linkbtn" href="#/studio">${icon("back")} 내 게임 목록</a><h1>${isNew ? "새 게임 만들기" : esc(g.title)}</h1><p>${isNew ? (autoPub(c) ? "별표(*) 항목을 모두 채우고 '공개하기'를 눌러 주세요." : "별표(*) 항목을 모두 채우고 검토 요청을 눌러 주세요.") : statusBadge({ status: E.status, publishedAt: E.publishedAt })}</p></div></div>
  ${c.locked ? `<p class="note warn">${icon("alert")}<span>${esc(lockText(c))}</span></p><div style="height:14px"></div>` : ""}
  ${g.reviewNote ? `<p class="note warn">${icon("message")}<span>기획자 메모: ${esc(g.reviewNote)}</span></p><div style="height:14px"></div>` : ""}
  <form class="editor" novalidate data-form>
    <div style="display:grid;gap:16px">
      <section class="card panel step-sec"><h2><span class="step-n num">1</span>기본 정보</h2>
        <div class="by-line" data-req="devName">${avatarHtml((prof && prof.avatar) || c.uid, { size: 34 })}<span><small>만든 사람 (학번_이름으로 고정)</small><b class="dev-name">${esc(E.devName)}</b>${c.isAdmin ? "" : devBadge(true)}</span>${c.named ? "" : `<small class="mini-hint">이름이 아직 등록되지 않아 학번만 보여요. 기획자에게 이름 등록을 부탁해 주세요.</small>`}</div>
        <label class="field" data-req="title"><span>게임 제목 ${req}</span><input class="input" name="title" maxlength="${LIMITS.title}" value="${esc(g.title)}" placeholder="예: 은행잎 대피 작전" autocomplete="off" ${ro} required></label>
        <label class="field"><span>한 줄 소개 <small>카드에 보여요. 짧고 재밌게</small></span><input class="input" name="tagline" maxlength="${LIMITS.tagline}" value="${esc(g.tagline)}" placeholder="예: 떨어지는 은행잎을 피해 오래 버티기" autocomplete="off" ${ro}></label>
        <label class="field"><span>자세한 게임 소개 <small>상세 화면에 보여요 (최대 ${nf.format(LIMITS.desc)}자)</small></span><textarea class="textarea" name="desc" maxlength="${LIMITS.desc}" rows="5" placeholder="어떤 게임인지, 만들면서 신경 쓴 점, 숨은 재미를 자유롭게 소개해 주세요" ${ro}>${esc(g.desc)}</textarea><span class="counter num" data-desc-cnt>${(g.desc || "").length} / ${LIMITS.desc}</span></label>
        <fieldset class="field" data-req="playTime" style="border:0;margin:0;padding:0"><legend>한 판에 걸리는 시간 ${req} <small>처음 하는 사람 기준으로 골라요</small></legend><div class="seg wrap-seg" role="group" data-time>${PLAY_TIMES.map(([k, l]) => `<button type="button" data-v="${k}" aria-pressed="${g.playTime === k}" ${ro}>${l}</button>`).join("")}</div></fieldset>
        <label class="field" data-req="keys"><span>조작 방법 ${req} <small>무엇을 누르면 어떻게 되는지 · 키보드·마우스·터치</small></span><textarea class="textarea" name="keys" maxlength="${LIMITS.keys}" rows="3" placeholder="예: ← → 방향키로 움직이고 스페이스바로 점프해요. R을 누르면 처음부터 다시 해요." ${ro}>${esc(E.keys)}</textarea><span class="counter num" data-keys-cnt>${E.keys.length} / ${LIMITS.keys}</span></label>
        <button type="button" class="help" data-help="keys">${icon("sparkle")}조작 방법을 어떻게 써야 할지 모르겠어요</button>
        <label class="field" data-req="howto"><span>플레이 방법 ${req} <small>목표 · 점수 얻는 법 · 끝나는 조건 (조작은 위 칸에)</small></span><textarea class="textarea" name="howto" maxlength="${LIMITS.howto}" rows="4" placeholder="예: 떨어지는 별을 바구니로 받아요. 별 하나에 10점, 폭탄에 닿으면 끝나요." ${ro}>${esc(g.howto)}</textarea></label>
        <button type="button" class="help" data-help="howto">${icon("sparkle")}플레이 방법을 어떻게 써야 할지 모르겠어요</button>
        <div class="sub-sec" data-rule-ed><h3>${icon("trophy")}점수 규칙 <small>랭킹 순서를 정해요</small></h3>${ruleEditor(g.scoreRule, ro)}</div>
      </section>
      <section class="card panel step-sec"><h2><span class="step-n num">2</span>이미지</h2>
        <div class="sub-sec" data-req="icon"><h3>${icon("image")}아이콘 ${req}</h3><p>앱 아이콘처럼 꽉 찬 정사각형 그림이에요. 투명한 배경은 안 돼요.</p>
          <div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap"><div data-icon-prev>${E.iconUrl ? `<img class="prev-icon" src="${safeImg(E.iconUrl)}" alt="아이콘 미리보기" width="120" height="120">` : ""}</div>
            <label class="drop" style="flex:1;min-width:220px">${icon("upload")}<span><b>아이콘 이미지 올리기</b><br>PNG·JPG·WEBP, 가운데를 정사각형으로 잘라요</span><input type="file" accept="image/png,image/jpeg,image/webp" data-up="icon" ${ro}></label></div>
          <button type="button" class="help" data-help="icon">${icon("sparkle")}아이콘을 어떻게 만들어야 할지 모르겠어요</button></div>
        <div class="sub-sec" data-req="shots"><h3>${icon("pad")}플레이 화면 ${req}</h3><p>1장 이상 (3장 추천). 첫 번째 화면부터 차례로 보여요. 화살표로 순서를 바꿀 수 있어요.</p>
          <div class="howto-list" data-shots></div>
          <label class="drop" data-shot-drop>${icon("upload")}<span><b>플레이 화면 추가</b> (최대 4장)<br>각 화면 아래에 짧은 설명을 붙일 수 있어요</span><input type="file" accept="image/png,image/jpeg,image/webp" data-up="shot" multiple ${ro}></label>
          <button type="button" class="help" data-help="capture">${icon("info")}게임 화면을 어떻게 캡처하나요?</button></div>
        <div class="sub-sec" data-req="cover"><h3>${icon("monitor")}대표 이미지 ${req}</h3><p>홈 화면 카드와 상세 화면 맨 위에 크게 보여요. 실제 게임 화면을 캡처해서 올려요 (16:9로 잘려요).</p>
          <p class="note">${icon("info")}<span><b>대표 이미지에는 글자를 넣지 마세요.</b> 게임 제목은 카드에 따로 표시돼요. 큰 게임 사이트(Poki) 조사에서도 글자 없는 그림이 더 많이 눌렸어요.</span></p>
          <div data-cover-prev>${E.cover ? `<img class="prev-cover" src="${safeImg(E.cover)}" alt="대표 이미지 미리보기" width="1600" height="900">` : ""}</div>
          <label class="drop">${icon("upload")}<span><b>대표 이미지 올리기</b><br>게임을 켜고 Win+Shift+S로 캡처한 화면</span><input type="file" accept="image/png,image/jpeg,image/webp" data-up="cover" ${ro}></label>
          <div class="row-acts"><button type="button" class="help" data-help="capture">${icon("info")}게임 화면을 어떻게 캡처하나요?</button><button type="button" class="help" data-help="cover">${icon("sparkle")}대표 이미지를 어떻게 꾸밀까요?</button></div></div>
      </section>
      <section class="card panel step-sec" data-req="html"><h2><span class="step-n num">3</span>게임 파일 ${req}</h2><p>AI가 만들어 준 .html 파일 하나 (900KB 이하)</p>
        <label class="drop">${icon("upload")}<span><b>게임 파일(.html) 올리기</b></span><input type="file" accept=".html,.htm,text/html" data-up="html" ${ro}></label>
        <div data-file-info></div>
      </section>
    </div>
    <aside class="editor-side">
      <div class="card panel"><h2>${icon("eye")}미리 해 보기</h2><p>올린 파일로 끝까지 플레이하면서 <b>소리가 나는지</b> 듣고, <b>점수 신호 확인 ✓</b>를 받아요. 이게 있어야 ${autoPub(c) ? "공개" : "검토 요청"}할 수 있어요. 기록은 남지 않아요.</p><div data-sig></div><button type="button" class="btn soft" data-preview>${icon("play")}미리 해 보기</button></div>
      <div class="card panel"><h2>${icon("check")}저장</h2><div data-check></div>
        ${!c.locked && c.S.catalog[E.gid] ? verBox(c.S.catalog[E.gid]) : ""}
        ${c.locked ? "" : `<button type="button" class="btn" data-save="draft">${icon("download")}임시 저장</button><button type="button" class="btn primary" data-save="review">${icon("upload")}${autoPub(c) ? "공개하기" : "검토 요청"}</button>`}
        ${!c.locked && autoPub(c) ? `<p class="note">${icon("info")}<span>지금은 <b>바로 공개</b> 기간이에요(12월 29일 화요일 낮 12시까지). 누르면 기획자 검토 없이 바로 공개되고, 기획자에게 알림이 가요. 마감이 지나면 이 버튼이 '검토 요청'으로 바뀌어요.</span></p>` : ""}
      </div>
    </aside>
  </form>`);
  const f = $("[data-form]");
  drawShots(c); drawFile(); drawCheck(f);
  const markDirty = () => { E.dirty = true; drawCheck(f); };
  // 점수 규칙을 바꾸면 미리보기 문장을 바로 다시 그리고, 점수 신호 확인을 다시 해야 한다
  const ruleBox = $("[data-rule-ed]", f);
  const reRule = () => { const r = readRule(f); ruleBox.innerHTML = `<h3>${icon("trophy")}점수 규칙 <small>랭킹 순서를 정해요</small></h3>` + ruleEditor(r, ro); refreshSig(f); markDirty(); };
  ruleBox.addEventListener("change", (e) => {
    if (!e.target.matches("select")) return;
    const k = /^k([12])$/.exec(e.target.name); // 종류를 바꾸면 순서(높을수록/짧을수록)는 그 종류의 기본값으로
    if (k) $$(`[data-rv="b${k[1]}"]`, ruleBox).forEach((x) => x.setAttribute("aria-pressed", "false"));
    reRule();
  });
  ruleBox.addEventListener("click", (e) => { const b = e.target.closest("[data-rv]"); if (!b || b.disabled) return; $$(`[data-rv="${b.dataset.rv}"]`, ruleBox).forEach((x) => x.setAttribute("aria-pressed", x === b)); reRule(); });
  ruleBox.addEventListener("input", (e) => { if (e.target.matches("[name^=m],[name^=l]")) { const pv = $("[data-rule-pv]", ruleBox); if (pv) pv.innerHTML = rulePreview(readRule(f)); refreshSig(f); } });
  refreshSig(f);
  f.addEventListener("input", markDirty);
  f.desc.addEventListener("input", () => { $("[data-desc-cnt]", f).textContent = f.desc.value.length + " / " + LIMITS.desc; });
  f.keys.addEventListener("input", () => { $("[data-keys-cnt]", f).textContent = f.keys.value.length + " / " + LIMITS.keys; });
  stickySide($(".editor-side", f.parentNode));
  leaveGuard = (e) => { if (E && E.dirty) { e.preventDefault(); e.returnValue = ""; } };
  window.addEventListener("beforeunload", leaveGuard);
  const segPick = (sel, toggle) => $(sel, f).addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (!b || b.disabled) return; const on = toggle && b.getAttribute("aria-pressed") === "true"; $$(sel + " [data-v]", f).forEach((x) => x.setAttribute("aria-pressed", !on && x === b)); markDirty(); });
  segPick("[data-time]", true);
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
      if (kind === "html") { const r = await readGameFile(files[0]); E.html = r.html; E.size = r.size; E.hosts = r.hosts; E.warns = r.warns; drawFile(); refreshSig(f); }
      markDirty();
    } catch (err) { toast(err.message || "파일을 처리하지 못했어요", true); }
  });
  f.addEventListener("click", async (e) => {
    const h = e.target.closest("[data-help]"); if (h) return h.dataset.help === "score" ? scoreHelp(f) : helpDialog(h.dataset.help, f);
    if (e.target.closest("[data-preview]")) return previewDialog(f);
    const vk = e.target.closest("[data-vk]");
    if (vk && !vk.disabled) { $$("[data-vk]", f).forEach((b) => b.setAttribute("aria-pressed", String(b === vk))); const nv = $("[data-nextv]", f); if (nv) nv.textContent = "v" + vk.dataset.next; $(".vkinds", f).classList.remove("bad"); markDirty(); return; }
    const sv = e.target.closest("[data-save]"); if (sv) return save(c, f, sv.dataset.save, sv);
    const rmS = e.target.closest("[data-rm-shot]"); if (rmS) { E.shots.splice(Number(rmS.dataset.rmShot), 1); drawShots(c); markDirty(); return; }
    // 플레이 화면 순서 바꾸기: 앞으로·뒤로·맨 앞으로
    const mv = e.target.closest("[data-mv]");
    if (mv) {
      const [i, d] = mv.dataset.mv.split(",").map(Number), j = d === 0 ? 0 : i + d;
      if (j < 0 || j >= E.shots.length || j === i) return;
      const [it] = E.shots.splice(i, 1); E.shots.splice(j, 0, it); drawShots(c, j); markDirty();
    }
  });
  f.addEventListener("input", (e) => { const cap = e.target.closest("[data-cap]"); if (cap) E.shots[Number(cap.dataset.cap)].caption = cap.value.slice(0, LIMITS.caption); });
}
function drawShots(c, moved) {
  const box = $("[data-shots]"); if (!box) return;
  const n = E.shots.length;
  box.innerHTML = E.shots.map((s, i) => `<div class="howto-item${moved === i ? " moved" : ""}"><span class="hi-n num" aria-hidden="true">${i + 1}</span><img src="${safeImg(s.img)}" alt="플레이 화면 ${i + 1}" width="320" height="200"><input class="input" data-cap="${i}" maxlength="${LIMITS.caption}" value="${esc(s.caption)}" placeholder="짧은 설명 (예: 방향키로 피해요)" aria-label="플레이 화면 ${i + 1} 설명" ${c.locked ? "disabled" : ""}>${c.locked ? "" : `<span class="hi-acts">${n > 1 ? `<button type="button" class="btn sm icon" data-mv="${i},-1" aria-label="${i + 1}번 화면을 앞으로" ${i === 0 ? "disabled" : ""}>${icon("left")}</button><button type="button" class="btn sm icon" data-mv="${i},1" aria-label="${i + 1}번 화면을 뒤로" ${i === n - 1 ? "disabled" : ""}>${icon("right")}</button>${i > 0 ? `<button type="button" class="btn sm" data-mv="${i},0">맨 앞으로</button>` : ""}` : ""}<button type="button" class="btn sm danger" data-rm-shot="${i}">${icon("trash")}빼기</button></span>`}</div>`).join("");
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
  const pick = (sel, def) => { const b = $(sel + ' [aria-pressed="true"]', f); return b ? b.dataset.v : def; };
  return {
    title: f.title.value.trim().slice(0, LIMITS.title), tagline: f.tagline.value.trim().slice(0, LIMITS.tagline), desc: f.desc.value.trim().slice(0, LIMITS.desc),
    devName: (E.devName || "").slice(0, LIMITS.devName), howto: f.howto.value.trim().slice(0, LIMITS.howto), playTime: pick("[data-time]", ""), keys: f.keys.value.trim().slice(0, LIMITS.keys),
    scoreRule: readRule(f), consent: true,
    ...(f.changeNote ? { changeNote: f.changeNote.value.replace(/\s+/g, " ").trim().slice(0, LIMITS.verNote), changeKind: (($('[data-vk][aria-pressed="true"]', f) || {}).dataset || {}).vk || "" } : {})
  };
}
const REQ = { devName: "프로필", title: "게임 제목", playTime: "한 판 시간", keys: "조작 방법", howto: "플레이 방법", shots: "플레이 화면", icon: "아이콘", cover: "대표 이미지", html: "게임 파일" };
function missing(v) {
  const m = [];
  if (!v.devName) m.push("devName"); if (!v.title) m.push("title"); if (!v.playTime) m.push("playTime"); if (!v.keys) m.push("keys");
  if (!v.howto) m.push("howto"); if (!E.shots.length) m.push("shots"); if (!E.iconUrl) m.push("icon"); if (!E.cover) m.push("cover"); if (!E.html) m.push("html");
  return m;
}
/* 검토 요청을 한 번 누른 뒤에는 빠진 칸을 빨갛게 표시하고, 채우면 바로 지운다 */
function markMissing(f, m) {
  $$("[data-req]", f).forEach((el) => {
    const on = E.tried && m.includes(el.dataset.req);
    el.classList.toggle("miss", on);
    let msg = $(":scope > .miss-msg", el);
    if (on && !msg) { msg = document.createElement("p"); msg.className = "miss-msg"; msg.setAttribute("role", "alert"); msg.innerHTML = `${icon("alert")}<span>${el.dataset.req === "devName" ? "프로필 닉네임을 아직 정하지 않았습니다. '내 프로필'에서 정해 주세요" : "아직 입력하지 않았습니다. 입력해주세요"}</span>`; el.appendChild(msg); }
    if (!on && msg) msg.remove();
  });
}
function drawCheck(f) {
  const box = $("[data-check]", f); if (!box) return;
  const v = collect(f), m = missing(v), tips = [];
  if (E.shots.length && E.shots.length < 3) tips.push("플레이 화면 3장"); if (!v.tagline) tips.push("한 줄 소개"); if (!v.desc) tips.push("자세한 소개");
  box.innerHTML = (m.length ? `<p class="note warn">${icon("alert")}<span>검토 요청 전에 채워 주세요: ${esc(m.map((k) => REQ[k]).join(", "))}</span></p>` : `<p class="note">${icon("check")}<span>필수 항목을 모두 채웠어요.</span></p>`)
    + (tips.length ? `<p class="note" style="margin-top:8px">${icon("sparkle")}<span>채우면 더 눈에 띄어요: ${esc(tips.join(", "))}</span></p>` : "");
  markMissing(f, m);
}
async function save(c, f, kind, btn) {
  if (c.locked) { toast(lockText(c), true); return; }
  const v = collect(f), m = missing(v);
  if (kind === "review" && !m.length && !c.isAdmin && !E.sigOk) {
    toast("먼저 '미리 해 보기'로 끝까지 플레이해서 점수 신호 확인 ✓를 받아 주세요", true);
    const sb = $("[data-sig]", f); if (sb) sb.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (kind === "review" && m.length) {
    E.tried = true; drawCheck(f);
    const first = $(".miss", f); if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
    toast("빨간 칸을 채워 주세요: " + m.map((k) => REQ[k]).join(", "), true); return;
  }
  if (kind === "draft" && (!v.title || !v.devName)) {
    toast(!v.title ? "임시 저장에도 게임 제목은 필요해요" : "개발자 이름을 확인하지 못했어요. 다시 로그인해 주세요", true);
    if (!v.title) f.title.focus(); return;
  }
  const badAt = [["title", v.title], ["tagline", v.tagline], ["desc", v.desc], ["keys", v.keys], ["howto", v.howto]].find(([, t]) => hasBad(t)) || (E.shots.some((x) => hasBad(x.caption)) ? ["cap"] : null);
  // 13차: 공개 중인 게임을 다시 공개(검토 요청)할 때는 고친 내용을 꼭 적는다 (업데이트 기록에 보여요)
  if (kind === "review" && f.changeNote && !v.changeKind) { toast("'버그 수정'인지 '게임 업데이트'인지 골라 주세요", true); const k = $(".vkinds", f); k.classList.add("bad"); k.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
  if (kind === "review" && f.changeNote && !v.changeNote) { toast("'무엇을 고쳤나요?' 칸에 고친 내용을 한 줄로 적어 주세요", true); f.changeNote.classList.add("bad"); f.changeNote.focus(); return; }
  if (v.changeNote && hasBad(v.changeNote)) { toast(BAD_MSG, true); f.changeNote.classList.add("bad"); f.changeNote.focus(); return; }
  if (badAt) { toast(BAD_MSG, true); const el = badAt[0] === "cap" ? $("[data-cap]", f) : f[badAt[0]]; if (el) { el.classList.add("bad"); el.focus(); } return; }
  if (kind === "review" && !v.consent && !(await confirmBox("외부 공개에 동의하지 않았어요", "그래도 검토 요청할까요? 발표회 뒤 전체 공개 때 이 게임은 목록에서 빠져요.", { ok: "그대로 요청" }))) return;
  const total = (E.cover || "").length + E.shots.reduce((n, s) => n + s.img.length, 0);
  if (total > 980000) { toast("이미지 용량이 너무 커요. 플레이 화면을 한 장 빼 주세요.", true); return; }
  busy(btn, true, kind === "review" ? "요청하는 중…" : "저장하는 중…");
  try {
    const status = kind === "review" ? "review" : "draft";
    const isTest = E.g ? !!E.g.isTest : false;
    const ownerSn = E.g ? E.g.devSn : c.mySn;
    // 게임 주인 계정(uid): 개발자는 늘 자기 계정. 관리자가 대신 고칠 때는 원래 주인을 그대로 둔다
    const devUid = !c.isAdmin ? c.uid : (E.g ? (E.g.devUid || (ownerSn === c.mySn ? c.uid : "")) : c.uid);
    const v0 = v;
    const doc = { ...v0, devSn: ownerSn, devUid, captions: E.shots.map((s) => s.caption.slice(0, LIMITS.caption)), status, reviewNote: E.g ? (E.g.reviewNote || "") : "",
      icon: E.iconUrl, isTest, hosts: E.hosts.slice(0, 30), htmlSize: E.size || 0, updatedAt: TS() };
    if (E.sig) doc.sig = E.sig; // 점수 신호를 확인한 파일·규칙의 표시 (다시 열어도 확인을 또 하지 않게)
    if (E.isNew) doc.createdAt = TS(); else if (E.g && E.g.createdAt) doc.createdAt = E.g.createdAt;
    if (status === "review") doc.submittedAt = TS(); else if (E.g && E.g.submittedAt) doc.submittedAt = E.g.submittedAt;
    if (E.publishedAt) doc.publishedAt = E.publishedAt;
    if (c.isAdmin && E.g && E.g.status && kind === "draft") doc.status = E.g.status === "live" ? "draft" : E.g.status;
    const commit = (d) => {
      const b = db.batch();
      b.set(db.doc("portal_games/" + E.gid), d);
      b.set(db.doc("portal_draftMedia/" + E.gid), { cover: E.cover, howto: E.shots.map((s) => s.img) });
      b.set(db.doc("portal_draftFiles/" + E.gid), { html: E.html || "", updatedAt: TS() });
      return b.commit();
    };
    try { await commit(doc); }
    catch (e1) {
      // 예전 규칙(조작 방법 글을 모름)이면 조작 방법을 플레이 방법 앞에 붙여서 저장. 4차 규칙이면 2분·7분도 가까운 값으로
      if (!(e1 && e1.code === "permission-denied")) throw e1;
      const old = { ...doc }; delete old.keys; delete old.sig;
      // 6차 규칙은 두 가지 점수 규칙을 모른다 → 첫 번째 항목만
      old.scoreRule = { better: doc.scoreRule.better, unit: doc.scoreRule.unit || "점", max: doc.scoreRule.max | 0 };
      if (doc.keys) old.howto = ("조작: " + doc.keys + "\n" + doc.howto).slice(0, LIMITS.howto);
      try { await commit(old); }
      catch (e2) { if (!(e2 && e2.code === "permission-denied")) throw e2; old.playTime = { 2: "3", 7: "5" }[old.playTime] || old.playTime; await commit(old); }
    }
    E.dirty = false; E.isNew = false; E.g = { ...doc, createdAt: doc.createdAt };
    // 바로 공개 기간: 검토 요청 대신 내가 바로 공개한다 (이전 공개본은 관리자가 되돌릴 수 있게 남김)
    if (kind === "review" && autoPub(c) && !c.isAdmin) {
      busy(btn, true, "공개하는 중…");
      try { await selfPublish(c, doc); toast("공개했어요! 기획자에게도 알림이 갔어요."); }
      catch (e3) { busy(btn, false); toast("저장은 됐지만 공개하지 못했어요. 잠시 뒤 다시 눌러 주세요. (" + ((e3 && e3.code) || "오류") + ")", true); return; }
      busy(btn, false); await c.ctx.reload(); location.hash = "#/studio"; return;
    }
    toast(kind === "review" ? "검토를 요청했어요. 기획자가 확인한 뒤 공개해요." : "저장했어요");
    if (location.hash !== "#/studio/" + E.gid) history.replaceState(null, "", "#/studio/" + E.gid);
    busy(btn, false);
    if (kind === "review") location.hash = "#/studio";
  } catch (e) {
    busy(btn, false);
    toast(e && e.code === "permission-denied" ? "저장이 막혀 있어요. 기획자에게 알려 주세요. (쓰던 내용은 이 화면에 그대로 있어요)" : "저장하지 못했어요. 인터넷 연결을 확인해 주세요.", true);
  }
}

/* ---------- 13차: 공개 중인 게임을 다시 올릴 때 — 버그 수정(v1.1~1.9) / 게임 업데이트(v2, v3…) ---------- */
function verBox(cur) {
  const now = verOf(cur), full = fixFull(cur), was = E.g && E.g.status !== "live" ? E.g : null, pick = was && was.changeKind === "update" ? "update" : was && was.changeKind === "fix" && !full ? "fix" : "";
  const b = (k, ic, l, d) => `<button type="button" data-vk="${k}" data-next="${nextVer(cur, k)}" aria-pressed="${pick === k}" ${k === "fix" && full ? "disabled" : ""}><b>${icon(ic)}${l} <span class="vchip">v${nextVer(cur, k)}</span></b><small>${d}</small></button>`;
  return `<div class="vnote"><p class="lbl">${icon("refresh")}공개 중인 게임이에요 <small>지금 v${esc(now)} → 다음 <b data-nextv>${pick ? "v" + nextVer(cur, pick) : "?"}</b></small></p>
    <div class="vkinds" role="group" aria-label="고친 종류">${b("fix", "check", "버그 수정", "오류만 고쳤어요. 내용·점수 방식은 그대로")}${b("update", "sparkle", "게임 업데이트", "새 내용·난이도·화면 등이 바뀌었어요")}</div>
    ${full ? `<p class="note warn">${icon("alert")}<span>버그 수정은 v${esc(now.split(".")[0])}.9까지예요. 이번에는 <b>게임 업데이트</b>로 올려 주세요 (v${nextVer(cur, "update")}).</span></p>` : ""}
    <label class="field"><span>무엇을 고쳤나요? <small>한 줄 · 게임 페이지 '업데이트 소식'에 모두에게 보여요</small></span>
      <input class="input" name="changeNote" maxlength="${LIMITS.verNote}" placeholder="예: 점프가 씹히던 문제를 고쳤어요" value="${esc((was && was.changeNote) || "")}" autocomplete="off"></label></div>`;
}
/* ---------- 13차: 랭킹 연결 프롬프트 (게임을 만든 AI에게 붙여 넣기) ---------- */
function scorePrompt(rule) {
  const it = scoreItem(rule), time = it.kind === "time", low = it.better === "low";
  const crit = time ? `걸린 시간이 ${low ? "짧을수록" : "길수록"} 1등 (단위: 초)` : `점수가 ${low ? "낮을수록" : "높을수록"} 1등 (단위: ${it.unit || "점"})`;
  return `내 HTML 게임에 '동아리 게임 포털' 랭킹 연결을 넣어 줘. 아래 약속을 꼭 지켜 줘.

[랭킹 기준] ${crit}

1. 포털에는 숫자 하나만 보낸다.
   - 게임이 끝나는 순간(게임 오버 또는 클리어)에 딱 한 번만 sendScoreToClub(최종값)을 불러.
   - 게임을 시작할 때나 점수가 오를 때마다 부르면 안 돼.
   ${time ? "- 시간은 초 단위 숫자로 보내 (예: 192.4). \"1:23\" 같은 글자, 밀리초, 0초는 안 돼." : "- 점수는 정수 숫자로 보내 (예: 1240). \"1240점\" 같은 글자는 안 돼."}
2. 점수가 여러 가지(별, 남은 목숨, 남은 시간, 콤보 등)면 게임 안에서 하나의 최종 점수로 합쳐서 보내.
   예: 최종 점수 = 별 × 100 + 남은 목숨 × 50 + 남은 시간(초)
3. 아래 함수를 <script> 맨 위에 그대로 넣어 줘 (이미 있으면 그대로 둬):
function sendScoreToClub(score){try{parent.postMessage({type:"club-game-over",score:score},"*")}catch(e){}}
4. 게임이 끝난 화면에 최종 점수와 계산식을 짧게 보여 줘 (예: 별 12개×100 + 목숨 2×50 = 1,300점).
5. 다시 하기 버튼은 있어도 돼. 포털은 첫 판의 점수만 기록해.
6. 게임이 끝나는 길이 여러 개(클리어, 실패, 시간 초과 등)면 끝나는 모든 곳에서 빠짐없이 보내.
7. alert(), confirm(), prompt()는 포털 안에서 작동하지 않아. 메시지는 화면 안에 글자로 보여 줘.

마지막에 '최종 점수 계산식'을 한 줄로 알려 줘.`;
}
function scoreHelp(f) {
  const text = scorePrompt(readRule(f));
  const d = openDialog(`<div class="confirm"><h3>랭킹 연결 프롬프트</h3><p>게임을 만든 AI 대화창에 그대로 붙여 넣으세요. 위에서 고른 점수 규칙이 들어가 있어요. 받은 새 코드로 게임 파일을 다시 올리고 '미리 해 보기'로 확인해요.</p><pre class="prompt-box">${esc(text)}</pre><div class="acts"><button class="btn ghost" data-close>닫기</button><button class="btn primary" data-copy autofocus>${icon("copy")}복사하기</button></div></div>`, { label: "랭킹 연결 프롬프트" });
  $("[data-copy]", d.el).addEventListener("click", async () => { toast((await copyText(text)) ? "복사했어요" : "복사하지 못했어요. 직접 선택해서 복사해 주세요", false); });
}

/* ---------- 도움 프롬프트 ---------- */
function helpDialog(kind, f) {
  const t = f.title.value.trim() || "[게임 제목]", tag = f.tagline.value.trim() || "[한 줄 소개]";
  const P = {
    icon: { h: "아이콘 만들기 프롬프트", p: "아래 문장을 복사해서 Gemini, ChatGPT 같은 이미지 AI에 붙여 넣으세요.", text: `게임 앱 아이콘 이미지를 만들어 줘.\n게임 제목: ${t}\n게임 내용: ${tag}\n조건:\n- 1024×1024 정사각형\n- 배경을 가장자리까지 꽉 채운 색 (투명 배경 금지)\n- 가운데에 게임을 상징하는 그림 하나, 크고 단순하게\n- 글자 넣지 않기\n- 테두리와 둥근 모서리 넣지 않기\n- 밝고 선명한 색` },
    howto: { h: "플레이 방법 쓰기 프롬프트", p: "게임을 만든 AI 대화창에 붙여 넣고, 아래에 게임 코드를 함께 보내세요. 조작법은 '조작 방법' 칸에 따로 써요.", text: `아래는 내가 만든 HTML 게임 코드야. 처음 하는 사람을 위한 플레이 방법을 써 줘.\n형식: 목표 1줄, 점수 얻는 법 1줄, 게임이 끝나는 조건 1줄, 팁 1줄. (조작법은 빼고)\n누구나 알아듣게 쉬운 말로, 전체 250자 이내로.\n[여기에 게임 코드 붙여 넣기]` },
    keys: { h: "조작 방법 쓰는 법", p: "실제로 쓰는 키·마우스·터치를 '무엇을 누르면 → 어떻게 되는지'로 적어요. 아래 예시를 보고 내 게임에 맞게 바꿔 쓰면 돼요.", text: `예시 1 · 키보드 게임\n← → 방향키로 좌우로 움직이고, 스페이스바로 점프해요. R을 누르면 처음부터 다시 해요.\n\n예시 2 · 마우스 게임\n마우스로 동그라미를 클릭해요. 블록은 마우스로 끌어서 옮겨요.\n\n예시 3 · 터치도 되는 게임\n마우스 클릭으로 점프해요. 태블릿에서는 화면을 눌러도 돼요.\n\n쓸 때 챙길 것\n- 키 이름은 정확하게 (스페이스바, 엔터, W A S D)\n- 마우스는 클릭 / 끌기 / 움직이기 / 휠 중 무엇인지\n- 쓰지 않는 장치는 '마우스는 쓰지 않아요'처럼 적어도 좋아요` },
    cover: { h: "대표 이미지 꾸미기 프롬프트", p: "먼저 실제 게임 화면을 캡처하고(Win+Shift+S), 그 그림을 이미지 AI(Gemini, ChatGPT 등)에 올린 뒤 아래 문장을 붙여 넣으세요. 실제 게임과 너무 달라지면 다시 해 달라고 하세요.", text: `첨부한 그림은 내가 만든 웹게임 '${t}'의 실제 플레이 화면이야.\n이 화면을 게임 홍보용 대표 이미지(16:9)로 꾸며 줘.\n조건:\n- 게임 속 캐릭터·물체·배경 색과 배치는 그대로 두기 (실제 게임과 똑같아 보여야 해)\n- 빛, 그림자, 반짝임, 움직이는 느낌(속도선 등)을 살짝 더해서 더 신나 보이게\n- 가장 재밌는 순간처럼 보이게 가운데에 시선이 모이도록\n- 글자, 제목, 로고, 버튼은 넣지 않기\n- 밝고 선명한 색, 가로 1600×900` },
    capture: { h: "게임 화면 캡처하는 법", p: "플레이 화면은 AI로 만들지 말고, 실제 게임 화면을 찍어 주세요. AI 그림은 실제 게임과 달라서 헷갈려요.", text: `1. 게임 파일을 크롬으로 열고 플레이해요.\n2. 보여 주고 싶은 순간에 Win + Shift + S 를 눌러요.\n3. 게임 부분을 드래그해서 캡처해요.\n4. 오른쪽 아래 알림을 눌러 저장(PNG)해요.\n5. 그 파일을 여기에 올려요.\n\n대표 이미지: 게임이 가장 재밌어 보이는 장면 (글자 없이)\n플레이 화면: 시작 화면, 조작하는 장면, 점수가 나오는 장면` }
  }[kind];
  const d = openDialog(`<div class="confirm"><h3>${esc(P.h)}</h3><p>${esc(P.p)}</p><pre class="prompt-box">${esc(P.text)}</pre><div class="acts"><button class="btn ghost" data-close>닫기</button>${kind === "capture" || kind === "keys" ? "" : `<button class="btn primary" data-copy autofocus>${icon("copy")}복사하기</button>`}</div></div>`, { label: P.h });
  const cp = $("[data-copy]", d.el);
  if (cp) cp.addEventListener("click", async () => { toast((await copyText(P.text)) ? "복사했어요" : "복사하지 못했어요. 직접 선택해서 복사해 주세요", false); });
}

/* ---------- 점수 규칙 편집 (7차) ---------- */
const KIND_L = [["pt", "숫자 점수"], ["time", "걸린 시간"], ["clear", "클리어 여부"]];
function itemFields(n, it, ro, two) {
  it = scoreItem(it);
  const kinds = n === 1 && !two ? KIND_L.filter(([k]) => k !== "clear") : KIND_L;
  return `<div class="re-item"><span class="re-n num" aria-hidden="true">${two ? (n === 1 ? "①" : "②") : ""}</span><div class="re-f">
    <label class="field"><span>${two ? (n === 1 ? "먼저 비교할 값" : "같으면 비교할 값") : "무엇을 기록하나요?"}</span><select class="select" name="k${n}" ${ro}>${kinds.map(([k, l]) => `<option value="${k}" ${it.kind === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    ${it.kind === "clear" ? `<p class="re-hint">${icon("info")}<span>끝까지 깼으면 1, 못 깼으면 0을 보내요. 깬 사람이 위예요.</span></p>` : `<div class="seg" role="group" aria-label="${n}번 값의 순서">${(it.kind === "time" ? [["low", "짧을수록 위"], ["high", "길수록 위"]] : [["high", "높을수록 위"], ["low", "낮을수록 위"]]).map(([k, l]) => `<button type="button" data-rv="b${n}" data-v="${k}" aria-pressed="${it.better === k}" ${ro}>${l}</button>`).join("")}</div>`}
    ${it.kind === "pt" ? `<div class="cols"><label class="field"><span>단위</span><select class="select" name="u${n}" ${ro}>${SCORE_UNITS.map((u) => `<option ${it.unit === u ? "selected" : ""}>${u}</option>`).join("")}</select></label>
      <label class="field"><span>${it.unit === "단계" ? "전체 단계 수" : "최고 점수"} <small>모르면 0</small></span><input class="input num" name="m${n}" type="number" inputmode="numeric" min="0" step="1" value="${it.max || 0}" ${ro}></label></div>` : ""}
    ${it.kind === "time" ? `<p class="re-hint">${icon("clock")}<span>게임은 <b>초</b>를 보내요 (예: 192.4). 랭킹에는 0.1초까지 “3:12.4”처럼 보여요.</span></p>` : ""}
    <label class="field"><span>이름 <small>선택 · 비우면 “${esc(it.kind === "clear" ? "클리어" : it.kind === "time" ? "시간" : "점수")}”</small></span><input class="input" name="l${n}" maxlength="10" value="${esc(it.label)}" placeholder="예: ${it.kind === "time" ? "걸린 시간" : it.kind === "clear" ? "탈출 성공" : "모은 별"}" ${ro}></label>
  </div></div>`;
}
function ruleEditor(rule, ro) {
  rule = rule || { better: "high", unit: "점", max: 0 };
  const two = !!rule.two;
  // 13차: 랭킹은 숫자 하나로만. 예전에 '두 가지'로 저장한 게임에만 바꾸는 버튼을 보여 준다
  return `${two ? `<div class="seg" role="group" aria-label="점수 방식"><button type="button" data-rv="two" data-v="0" aria-pressed="false" ${ro}>한 가지로 바꾸기</button><button type="button" data-rv="two" data-v="1" aria-pressed="true" ${ro}>두 가지 (예전 방식)</button></div><p class="note warn">${icon("alert")}<span>이 게임은 예전 '두 가지 점수' 방식이에요. 지금 랭킹은 숫자 하나로만 정해요. 고칠 때 게임 안에서 하나로 합쳐 보내고 '한 가지로 바꾸기'를 눌러 주세요.</span></p>` : ""}
    <div class="rank-how"><p><b>${icon("trophy")}포털 랭킹은 숫자 하나로만 줄을 세워요.</b></p>
      <ul><li>게임이 끝날 때 <b>딱 한 번</b> <code>sendScoreToClub(최종 점수)</code>를 보내요.</li>
      <li>별·목숨·시간처럼 점수가 여러 가지면 <b>게임 안에서 하나로 합쳐서</b> 보내요. 예: 별×100 + 남은 시간</li>
      <li>끝 화면에 보낸 점수를 함께 보여 주면 플레이한 사람이 헷갈리지 않아요.</li></ul>
      <button type="button" class="help" data-help="score">${icon("sparkle")}랭킹 연결 프롬프트 복사하기 (게임을 만든 AI에게 붙여 넣기)</button></div>
    ${itemFields(1, rule, ro, two)}${two ? itemFields(2, rule.two, ro, two) : ""}
    <div class="re-pv" data-rule-pv>${rulePreview(rule)}</div>`;
}
function rulePreview(rule) {
  const it = scoreItem(rule), ex1 = it.kind === "clear" ? "1" : it.kind === "time" ? "192.4" : "1240", ex2 = rule.two ? (scoreItem(rule.two).kind === "clear" ? "1" : scoreItem(rule.two).kind === "time" ? "75.3" : "1240") : "";
  return `<b>방문자에게 이렇게 보여요</b><ol class="rb-steps">${ruleSteps(rule).map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
    <p class="re-code">${icon("code")}<span>게임이 끝날 때 한 번: <code>sendScoreToClub(${ex1}${rule.two ? ", " + ex2 : ""})</code> → 랭킹에 <b>${esc(scoreText(it.kind === "time" ? 1924 : it.kind === "clear" ? 1 : 1240, rule, rule.two ? (scoreItem(rule.two).kind === "time" ? 753 : scoreItem(rule.two).kind === "clear" ? 1 : 1240) : undefined))}</b></span></p>`;
}
function readRule(f) {
  const v = (n) => { const b = $(`[data-rv="${n}"][aria-pressed="true"]`, f); return b ? b.dataset.v : ""; };
  const item = (n) => {
    const kind = f["k" + n] ? f["k" + n].value : "pt";
    const r = { kind, better: kind === "clear" ? "high" : v("b" + n) || (kind === "time" ? "low" : "high"), unit: kind === "pt" ? (f["u" + n] ? f["u" + n].value : "점") : "", max: kind === "clear" ? 1 : kind === "pt" && f["m" + n] ? Math.max(0, Math.floor(Number(f["m" + n].value) || 0)) : 0 };
    const l = f["l" + n] ? f["l" + n].value.trim().slice(0, 10) : "";
    if (l) r.label = l;
    return r;
  };
  const two = v("two") === "1";
  const r = item(1);
  if (two) { r.two = item(2); if (r.kind === "pt" && r.max > 89999999) r.max = 89999999; }
  else if (r.kind === "clear") { r.kind = "pt"; r.max = 0; r.unit = "점"; }
  if (r.kind === "pt" && !r.unit) r.unit = "점";
  return r;
}

/* 점수 신호 확인: 지금 파일 + 점수 규칙으로 끝까지 해서 점수가 제대로 왔는지 */
// 바로 공개: 관리자가 켜 두었고 12월 29일(화) 12:00(제출 마감) 전일 때만
const autoPub = (c) => autoPubOn(c.S.feat);
async function refreshSig(f) {
  const want = E.html ? await sigHash(E.html, readRule(f)) : "";
  E.sigOk = !!want && E.sig === want;
  drawSig(f);
}
function drawSig(f, extra) {
  const box = $("[data-sig]", f); if (!box) return;
  box.innerHTML = (E.sigOk ? `<p class="sig ok">${icon("check")}<span><b>점수 신호 확인 ✓</b>지금 파일과 점수 규칙으로 확인했어요.</span></p>`
    : `<p class="sig">${icon("alert")}<span><b>점수 신호 확인 전</b>${E.html ? "미리 해 보기로 끝까지 플레이해 주세요." : "게임 파일을 먼저 올려 주세요."}</span></p>`) + (extra || "");
}
/* ---------- 바로 공개 (관리자가 '바로 공개'를 켰을 때) ---------- */
async function selfPublish(c, doc) {
  const gid = E.gid, wasLive = !!c.S.catalog[gid], entry = withVersion(catalogEntry({ ...doc, devHash: await devHash(c.mySn) }), c.S.catalog[gid] || null, wasLive ? doc.changeNote : "첫 공개", doc.changeKind);
  const cm = await cardMedia({ cover: E.cover, howto: E.shots.map((s) => s.img) });
  let prevHtml = "", prevMedia = null, prevEntry = null;
  if (wasLive) {
    try { const [pf, pm] = await Promise.all([db.doc("portal_files/" + gid).get(), db.doc("portal_media/" + gid).get()]); prevHtml = pf.exists ? pf.data().html || "" : ""; prevMedia = pm.exists ? pm.data() : null; } catch (e) {}
    prevEntry = c.S.catalog[gid] || null;
  }
  const b = db.batch(), FP = (...a) => new firebase.firestore.FieldPath(...a);
  b.set(db.doc("portal_prev/" + gid), { title: doc.title, html: prevHtml, entry: prevEntry, at: TS(), seen: false, by: c.uid, ver: entry.ver, note: entry.log[entry.log.length - 1].note, kind: entry.log[entry.log.length - 1].kind });
  if (prevMedia) b.set(db.doc("portal_prevMedia/" + gid), { cover: prevMedia.cover || "", howto: prevMedia.howto || [] });
  b.set(db.doc("portal_media/" + gid), { cover: E.cover, howto: E.shots.map((s) => s.img) });
  b.set(db.doc("portal_thumbs/" + gid), { img: cm.thumb });
  b.set(db.doc("portal_peeks/" + gid), { shots: cm.shots });
  b.set(db.doc("portal_files/" + gid), { html: E.html });
  b.update(db.doc("portal/catalog"), FP("games", gid), entry, "lastPub", gid);
  b.update(db.doc("portal_games/" + gid), { status: "live", publishedAt: TS() });
  await b.commit();
}

/* ---------- 미리 해 보기 ---------- */
function previewDialog(f) {
  if (!E.html) { toast("먼저 게임 파일을 올려 주세요", true); return; }
  const v = collect(f), rule = v.scoreRule, two = !!rule.two;
  const d = openDialog(`<div class="confirm" style="gap:12px"><h3>${esc(v.title || "미리 해 보기")}</h3>
    <div class="preview-stage" data-stage></div>
    <div class="row-acts"><span class="score-pill" style="background:var(--bg-2);color:var(--ink-2)" data-pill>${icon("trophy")}<span>게임이 끝나면 여기에 점수가 떠요</span></span></div>
    <div data-sigmsg></div><div data-errs></div><div class="acts"><button class="btn" data-restart>${icon("refresh")}처음부터</button><button class="btn primary" data-close>닫기</button></div></div>`, { label: "미리 해 보기", onClose: () => runner && runner.destroy() });
  let runner = null, sigs = [];
  const say = (cls, html) => { $("[data-sigmsg]", d.el).insertAdjacentHTML("beforeend", `<p class="note ${cls}" style="margin-top:6px">${icon(cls === "warn" || cls === "danger" ? "alert" : "check")}<span>${html}</span></p>`); };
  const start = () => {
    if (runner) runner.destroy();
    sigs = [];
    $("[data-pill]", d.el).innerHTML = icon("trophy") + "<span>게임이 끝나면 여기에 점수가 떠요</span>";
    $("[data-errs]", d.el).innerHTML = ""; $("[data-sigmsg]", d.el).innerHTML = "";
    runner = mountGame($("[data-stage]", d.el), E.html, {
      rule,
      onSignal: async (x) => {
        sigs.push(x);
        if (sigs.length === 2) say("warn", "점수 신호가 여러 번 왔어요. 포털은 <b>첫 번째 점수만</b> 기록해요. 게임이 끝날 때 한 번만 보내도록 고쳐 주세요.");
        if (!x.first) return;
        const p = $("[data-pill]", d.el);
        const fail = (m) => { p.style.background = "var(--danger-soft)"; p.style.color = "var(--danger)"; p.innerHTML = icon("alert") + "<span>점수 신호 확인 실패</span>"; say("danger", m); };
        if (x.score == null) return fail(scoreItem(rule).kind === "time" ? "시간이 0초이거나 숫자가 아니에요. 걸린 시간을 <b>초</b>로 보내 주세요 (예: 192.4)." : "점수가 숫자가 아니에요.");
        if (x.sec < 2 && !x.score) return fail("게임이 시작하자마자 <b>0점</b>이 왔어요. 점수는 게임이 <b>끝날 때 한 번만</b> 보내야 해요. 시작할 때 sendScoreToClub을 부르지 않게 고쳐 주세요.");
        if (two && !x.has2) return fail("두 번째 값이 오지 않았어요. <code>sendScoreToClub(①, ②)</code>처럼 두 값을 함께 보내 주세요.");
        if (two && x.score2 == null) return fail("두 번째 값이 잘못됐어요 (" + esc(String(x.raw2)) + ").");
        if (!two && x.has2) say("warn", "두 번째 값도 왔지만 지금 점수 규칙은 '한 가지'라서 쓰지 않아요.");
        const it = scoreItem(rule);
        if (it.max && x.score > it.max) return fail(`최고 점수(${it.max})보다 커서 실제로는 저장되지 않아요. 최고 점수를 바꾸거나 0(제한 없음)으로 해 주세요.`);
        if (two && scoreItem(rule.two).max && x.score2 > scoreItem(rule.two).max) return fail("두 번째 값이 최고 점수보다 커요.");
        p.style.background = "var(--yellow)"; p.style.color = "#3b2a00";
        p.innerHTML = icon("check") + `<span>포털이 받은 점수: ${esc(scoreText(x.score, rule, x.score2))}</span>`;
        E.sig = await sigHash(E.html, rule); E.sigOk = true; E.dirty = true;
        say("ok", "<b>점수 신호 확인 ✓</b> 이제 " + (E.c && autoPub(E.c) ? "공개" : "검토 요청") + "할 수 있어요. (저장해야 남아요)");
        drawSig(f);
      },
      onError: (m) => { const box = $("[data-errs]", d.el); if (box && box.children.length < 3) box.insertAdjacentHTML("beforeend", `<p class="note danger" style="margin-top:6px">${icon("alert")}<span>게임 오류: ${esc(m)}</span></p>`); }
    });
  };
  $("[data-restart]", d.el).addEventListener("click", start);
  start();
}
