/* 미리보기 전용 조작판: 빠른 로그인(관리자·개발자·학생) · 발표회 단계 · 화면 바로가기 · 가짜 방문자 연출 */
(function () {
  "use strict";
  const F = window.__fake, S = () => window.__pvSeed;
  const ROLE_KEY = "pv-role";
  const ROLES = {
    admin: { t: "관리자", d: "검토·설정·인쇄물까지 모든 관리 화면", go: "#/admin" },
    dev: { t: "개발자", d: "부원 '픽셀토끼'로 스튜디오에 들어가요", go: "#/studio" },
    student: { t: "학생", d: "발표회 날 방문자처럼 9번 자리에 앉아 있어요", go: "#/" },
    staff: { t: "뒷문", d: "뒷문 코드를 넣은 기기 (좌석·대기 줄만)", go: "#/staff" },
    door: { t: "앞문 1줄", d: "앞문 1번 줄 코드를 넣은 기기 (1·2열 도장만)", go: "#/staff/door" }
  };
  const PHASES = [["prep", "준비 중", { siteOpen: false, playMode: "dev" }], ["promo", "홍보 기간", { siteOpen: true, playMode: "dev" }], ["day", "발표회 당일", { siteOpen: true, playMode: "lab" }], ["open", "모두 공개", { siteOpen: true, playMode: "all" }]];
  const JUMPS = [
    ["홈", "#/", null], ["랭킹", "#/rank", null], ["전광판 (TV)", "#/rank/tv", null],
    ["운영 한눈에 (관리자)", "#/staff/hq", "admin"], ["키캡 (관리자)", "#/staff/cap", "admin"],
    ["뒷문 · 좌석", "#/staff", "staff"], ["앞문 · 도장", "#/staff/door", "door"], ["준비 점검", "#/staff/ready", "admin"],
    ["개발자 스튜디오", "#/studio", "dev"], ["관리자 홈", "#/admin", "admin"], ["게임 검토", "#/admin/review", "admin"],
    ["홍보판", "#/admin/ads", "admin"], ["랭킹·좌석 설정", "#/admin/live", "admin"], ["인쇄물", "#/admin/print", "admin"]
  ];
  const ss = { get: (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} }, del: (k) => { try { sessionStorage.removeItem(k); } catch (e) {} } };
  const ls = { set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const hex = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, "0")).join("");
  const TS = () => window.firebase.firestore.FieldValue.serverTimestamp();
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let role = "";

  /* ---------- 빠른 로그인 ---------- */
  async function loginAs(r, { go = true } = {}) {
    const db = F.db, auth = F.auth;
    ["ks-entered", "ks-who", "ks-browse", "ks-seat-on", "ks-notice"].forEach(ss.del);
    let u;
    if (r === "admin") u = { uid: "pv-admin", isAnonymous: false, email: F.ADMIN_EMAIL, displayName: "관리자" };
    else if (r === "dev") u = { uid: S().devUid(S().ME), isAnonymous: false, email: `s26_${S().ME}@ssh.hs.kr`, displayName: "픽셀토끼" };
    else {
      u = { uid: "anon-" + r + "-" + hex(), isAnonymous: true, email: null };
      // 로그인보다 먼저 창고에 바로 넣어 둔다 (포털이 확인할 때 이미 있게)
      if (r === "student") {
        ls.set("ks-seat", "9");
        F.put("portal_sessions/" + u.uid, { sn: "10001", name: "가짜학생", guest: false, code: "1234", at: new Date() });
        ss.set("ks-entered", u.uid); ss.set("ks-who", hex()); ss.set("ks-seat-on", "9");
      } else {
        F.put("portal_staff/" + u.uid, r === "door" ? { code: "111111", role: "door1", label: "미리보기 앞문 1번 줄", at: new Date() } : { code: "246810", role: "back", label: "미리보기 뒷문", at: new Date() });
      }
    }
    role = r; ss.set(ROLE_KEY, r);
    auth._as(u);
    if (r === "student") db.doc("portal_seats/9").update({ state: "busy", uid: u.uid, since: TS(), gid: "" }).catch(() => {});
    draw();
    if (go && ROLES[r]) { const want = ROLES[r].go; if (location.hash !== want) location.hash = want; else window.dispatchEvent(new HashChangeEvent("hashchange")); }
  }
  /* 포털의 '로그인' 버튼을 누르면 구글 창 대신 이 선택창 */
  window.__pvLogin = () => new Promise((resolve) => {
    const wrap = document.createElement("div");
    wrap.className = "pv-pick";
    wrap.innerHTML = `<div class="pv-pick-card" role="dialog" aria-modal="true" aria-labelledby="pv-pick-h">
      <p class="pv-eyebrow">미리보기 로그인</p><h2 id="pv-pick-h">누구로 볼까요?</h2>
      <div class="pv-pick-list">${["admin", "dev", "student"].map((k) => `<button class="pv-pick-b pv-${k}" data-r="${k}"><b>${ROLES[k].t}</b><span>${ROLES[k].d}</span></button>`).join("")}</div>
      <button class="pv-link" data-x>닫기</button></div>`;
    document.body.appendChild(wrap);
    const done = (ok) => { wrap.remove(); document.removeEventListener("keydown", onKey, true); resolve(ok); };
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); done(false); } };
    document.addEventListener("keydown", onKey, true);
    wrap.addEventListener("click", async (e) => {
      if (e.target === wrap || e.target.closest("[data-x]")) return done(false);
      const b = e.target.closest("[data-r]"); if (!b) return;
      wrap.remove(); document.removeEventListener("keydown", onKey, true);
      await loginAs(b.dataset.r); resolve(true);
    });
    setTimeout(() => { const f = wrap.querySelector("[data-r]"); f && f.focus(); }, 30);
  });

  /* ---------- 단계 ---------- */
  function phaseNow() { const c = F.store.get("portal/config") || {}; return !c.siteOpen ? "prep" : c.playMode === "lab" ? "day" : c.playMode === "all" ? "open" : "promo"; }
  async function setPhase(k) { const p = PHASES.find((x) => x[0] === k); await F.db.doc("portal/config").update({ ...p[2], updatedAt: TS() }); draw(); }

  /* ---------- 가짜 방문자 연출 ---------- */
  let simN = 0;
  async function simPlay(forceTop) {
    const sd = S(), db = F.db, g = sd.G[Math.floor(Math.random() * sd.G.length)], lo = g.rule.better === "low";
    const runs = []; F.store.forEach((d, p) => { if (p.startsWith(`portal_ranks/${g.id}/runs/`)) runs.push(d.score); });
    runs.sort((a, b) => (lo ? a - b : b - a));
    const top = forceTop || Math.random() < 0.45;
    let score;
    if (top && runs.length) { const k = Math.floor(Math.random() * Math.min(3, runs.length)); score = lo ? Math.max(1, runs[k] - 1) : runs[k] + (g.rule.unit === "초" ? 1 : 10); if (g.rule.max) score = Math.min(score, g.rule.max); }
    else score = runs.length ? runs[Math.min(runs.length - 1, 4 + Math.floor(Math.random() * 4))] : 100;
    const rank = 1 + runs.filter((s) => (lo ? s < score : s > score)).length;
    const busy = []; F.store.forEach((d, p) => { if (p.startsWith("portal_seats/") && d.state === "busy" && p !== "portal_seats/9") busy.push(Number(p.split("/")[1])); });
    const seat = busy.length ? busy[Math.floor(Math.random() * busy.length)] : 10;
    const pid = "sim" + Date.now() + (simN++), uid = "anon-sim" + pid, who = hex(), nick = sd.NICKS.filter(Boolean)[Math.floor(Math.random() * 20)];
    const b = db.batch();
    b.set(db.doc(`portal_ranks/${g.id}/runs/${pid}`), { score, nick: "", who, seat, uid, at: TS() });
    b.set(db.doc("portal_done/" + uid), { seat, gid: g.id, rank: rank <= 10 ? rank : 0, who, at: TS(), stamped: false, stampedAt: null });
    b.update(db.doc("portal_seats/" + seat), { state: "free", uid: "", gid: "", since: TS(), last: { at: TS(), gid: g.id, rank: rank <= 10 ? rank : 0 } });
    if (rank <= 3) b.set(db.doc("portal_rewards/" + pid), { gid: g.id, rank, score, nick: "", who, seat, uid, at: TS(), given: false, givenAt: null });
    const stars = Math.random() < 0.7 ? 5 : 4, text = sd.TEXTS[Math.floor(Math.random() * sd.TEXTS.length)];
    b.set(db.doc("portal_reviews/" + pid), { gid: g.id, uid, stars, text, nick, hidden: false, at: TS() });
    await b.commit();
    await db.runTransaction(async (tx) => {
      const ref = db.doc("portal/stats"), s = await tx.get(ref), all = s.exists ? s.data() : {}, o = all[g.id] || { sum: 0, count: 0, best: null, bestNick: "" };
      const better = o.best == null || (lo ? score < o.best : score > o.best);
      tx.update(ref, { [g.id]: { ...o, sum: o.sum + stars, count: o.count + 1, ["s" + stars]: (o["s" + stars] || 0) + 1, best: better ? score : o.best, bestNick: better ? nick : o.bestNick }, last: pid });
    });
    // 닉네임은 별점 화면에서 조금 뒤에 들어온다 (전광판은 이름을 잠깐 기다린다)
    setTimeout(() => { db.doc(`portal_ranks/${g.id}/runs/${pid}`).update({ nick }).catch(() => {}); if (rank <= 3) db.doc("portal_rewards/" + pid).update({ nick }).catch(() => {}); }, 2500);
    // 다음 사람이 앉는다
    setTimeout(() => { db.doc("portal_seats/" + seat).update({ state: "busy", uid: "anon-next" + pid, gid: sd.G[Math.floor(Math.random() * 20)].id, since: TS() }).catch(() => {}); }, 9000);
    return { g, rank, score, seat };
  }
  async function simQueue() { const p = 1 + Math.floor(Math.random() * 4); await F.db.collection("portal_queue").add({ people: p, note: "", state: "wait", seats: [], at: TS(), upd: TS() }); return p; }
  let auto = null;
  function toggleAuto() {
    if (auto) { clearInterval(auto); auto = null; }
    else { simPlay(true); auto = setInterval(() => { simPlay(); if (Math.random() < 0.35) simQueue(); }, 7000); }
    draw();
  }

  /* ---------- 조작판 ---------- */
  const root = document.createElement("div");
  root.className = "pv-root";
  let open = false;
  function draw() {
    const ph = phaseNow();
    root.innerHTML = `<button class="pv-fab" aria-expanded="${open}" aria-controls="pv-panel" data-t><span class="pv-dot" aria-hidden="true"></span>미리보기${role ? ` · ${ROLES[role].t}` : ""}</button>
    ${open ? `<div class="pv-panel" id="pv-panel" role="region" aria-label="미리보기 조작판">
      <div class="pv-head"><b>미리보기 조작판</b><button class="pv-x" data-t aria-label="조작판 닫기">✕</button></div>
      <p class="pv-note">가짜 데이터로 실제 포털 코드를 돌리는 화면이에요. 새로고침하면 처음 상태로 돌아가요.</p>
      <h3>누구로 볼까요?</h3>
      <div class="pv-seg">${["admin", "dev", "student", "staff", "door"].map((k) => `<button data-role="${k}" aria-pressed="${role === k}">${ROLES[k].t}</button>`).join("")}</div>
      <h3>발표회 단계</h3>
      <div class="pv-seg">${PHASES.map(([k, t]) => `<button data-ph="${k}" aria-pressed="${ph === k}">${t}</button>`).join("")}</div>
      <h3>바로가기</h3>
      <div class="pv-grid">${JUMPS.map(([t, h, need], i) => `<button data-j="${i}"${location.hash === h || (h === "#/" && !location.hash) ? ' aria-current="page"' : ""}>${esc(t)}${need && need !== role && !(role === "admin" && (need === "staff" || need === "door")) ? `<small>${ROLES[need].t}로 전환</small>` : ""}</button>`).join("")}</div>
      <h3>연출 (전광판·앞문에 바로 보여요)</h3>
      <div class="pv-grid pv-acts"><button data-sim>가짜 방문자 한 판 끝내기</button><button data-top>1~3위 기록 만들기</button><button data-q>새 팀 줄 서기</button><button data-auto aria-pressed="${!!auto}">${auto ? "자동 연출 멈추기" : "자동 연출 (7초마다)"}</button></div>
      <button class="pv-link" data-reset>처음 상태로 되돌리기</button>
    </div>` : ""}`;
  }
  root.addEventListener("click", async (e) => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.hasAttribute("data-t")) { open = !open; draw(); if (open) { const f = root.querySelector(".pv-x"); f && f.focus(); } return; }
    if (t.dataset.role) { open = false; await loginAs(t.dataset.role); return; }
    if (t.dataset.ph) { open = false; await setPhase(t.dataset.ph); return; }
    if (t.dataset.j) {
      const [, h, need] = JUMPS[Number(t.dataset.j)];
      if (need && need !== role && !(role === "admin" && (need === "staff" || need === "door"))) await loginAs(need, { go: false });
      if (location.hash === h) window.dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = h;
      open = false; draw(); return;
    }
    if (t.hasAttribute("data-sim") || t.hasAttribute("data-top")) { const r = await simPlay(t.hasAttribute("data-top")); flash(`${r.seat}번 자리 · ${r.g.title} ${r.rank <= 10 ? r.rank + "위" : "기록"}`); return; }
    if (t.hasAttribute("data-q")) { const p = await simQueue(); flash(`${p}명 팀이 뒷문 줄에 섰어요`); return; }
    if (t.hasAttribute("data-auto")) { toggleAuto(); return; }
    if (t.hasAttribute("data-reset")) { ss.del(ROLE_KEY); try { localStorage.removeItem("ks-seat"); } catch (err) {} location.reload(); }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && open && !document.querySelector(".pv-pick")) { open = false; draw(); } });
  window.addEventListener("hashchange", () => { if (open) draw(); });
  function flash(msg) {
    const n = document.createElement("div"); n.className = "pv-flash"; n.setAttribute("role", "status"); n.textContent = msg;
    document.body.appendChild(n); setTimeout(() => n.remove(), 2600);
  }

  /* 입장 화면이 나오면 가짜 학번·이름·코드를 미리 채워 둔다 (입장하기만 누르면 됨) */
  new MutationObserver(() => {
    const f = document.querySelector(".gate form, form.gate-card"); if (!f || f.dataset.pvFilled) return; f.dataset.pvFilled = "1"; const e0 = f.querySelector(".err"); if (e0 && !e0.hidden) return;
    f.dataset.pvFilled = "1";
    if (f.sn && !f.sn.value) f.sn.value = "10001";
    if (f.name && f.name.tagName === "INPUT" && !f.name.value) f.name.value = "가짜학생";
    if (f.code && !f.code.value) f.code.value = f.querySelector('[name="label"]') ? "246810" : "1234";
  }).observe(document.documentElement, { childList: true, subtree: true });

  /* 시작: 지난번 역할(같은 탭) 또는 학생 */
  F.ready.then(() => {
    document.body.appendChild(root);
    const r = ss.get(ROLE_KEY) || "student";
    loginAs(r, { go: false });
  });
})();
