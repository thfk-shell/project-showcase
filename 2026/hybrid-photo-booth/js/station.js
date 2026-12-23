/* 인쇄 PC — 블루투스 스티커 프린터가 연결된 노트북 한 대
   새 사진이 오면 바로 '받았어요' 표시 → AI 그림체 변환 → 스티커 한 장으로 합치기 → 인쇄 → 복도에 걸면 사진 지우기 */
import { $, $$, esc, icon, LOGO, wait } from "./ui.js";
import { openStore, DEMO } from "./store.js";
import { compose, fontsReady, PAPERS } from "./sticker.js";
import { AIPool } from "./ai.js";

const store = openStore();
const LS = { get: (k, d = "") => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const OPT = {
  paper: LS.get("hgp-st-paper", "zink"),
  ai: LS.get("hgp-st-ai", "1") === "1",
  auto: LS.get("hgp-st-auto", "1") === "1",
  cw: +LS.get("hgp-st-cw", "0") || 0, ch: +LS.get("hgp-st-ch", "0") || 0
};
const paper = () => {
  if (OPT.paper === "custom" && OPT.cw >= 30 && OPT.ch >= 30) return { k: "custom", t: "직접", w: OPT.cw, h: OPT.ch };
  return PAPERS.find((p) => p.k === OPT.paper) || PAPERS[0];
};
const SEC_PER_PRINT = 60; // 프린터 한 장 약 1분 (1시간에 약 60장)
const pool = new AIPool(4);
const JOBS = new Map();  // id → { doc, status: ai|ready|printing|printed|error, prog, url, aiMs, note }
let DOCS = [], printing = false, user = null;
const HUNG_K = "hgp-st-hung";
const hung = () => { try { return JSON.parse(LS.get(HUNG_K, "[]")); } catch (e) { return []; } };

/* ---------- 문 (관리자 로그인) ---------- */
function gate(msg = "") {
  document.body.innerHTML = `<main class="gate"><div class="card">
    <span class="logo">${LOGO}사진관 인쇄 PC</span>
    <h1>관리자 로그인</h1>
    <p>사진을 받아서 AI 변환·인쇄하는 화면이에요.<br>동아리 관리자 구글 계정으로만 열려요.</p>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ""}
    <button class="btn primary" id="g">${icon("user")}구글 계정으로 로그인</button>
    <p class="hint">촬영 화면은 <a href="./">사진관 첫 화면</a>이에요. 이 화면은 프린터가 연결된 노트북에서만 열어 주세요.</p>
  </div></main>${DEMO ? '<span class="demo-tag">연습 모드</span>' : ""}`;
  $("#g").addEventListener("click", async () => { try { await store.google(); } catch (e) { gate("로그인하지 못했어요: " + (e.code || e.message)); } });
}

/* ---------- 본 화면 ---------- */
function shell() {
  document.body.innerHTML = `
<div class="st">
  <header class="st-top">
    <span class="logo">${LOGO}사진관 인쇄 PC</span>
    <span class="pill" id="p-net"><i></i><span>연결 확인 중</span></span>
    <span class="pill" id="p-ai"><i></i><span>AI 준비 중</span></span>
    <span class="pill" id="p-pr"><i></i><span>프린터 대기</span></span>
    <span class="grow"></span>
    <span class="pill num" id="clock"></span>
    <button class="btn ghost" id="out">${icon("out")}로그아웃</button>
  </header>
  <div class="st-main">
    <div class="lanes">
      <section class="lane" id="l-ai"><h3>${icon("sparkle")}받음 · AI 변환<span class="c num">0</span></h3><div class="list"></div></section>
      <section class="lane" id="l-ready"><h3>${icon("printer")}인쇄 차례<span class="c num">0</span></h3><div class="list"></div></section>
      <section class="lane" id="l-printed"><h3>${icon("pin")}인쇄함 → 복도에 걸기<span class="c num">0</span></h3><div class="list"></div></section>
      <section class="lane" id="l-hung"><h3>${icon("check")}걸었어요<span class="c num">0</span></h3><div class="list"></div></section>
    </div>
    <aside style="display:grid;gap:16px">
      <section class="panel">
        <h2>${icon("info")}지금 상황</h2>
        <div class="stat-line">
          <div class="stat"><b class="num" id="n-wait">0</b><small>인쇄 기다리는 장수</small></div>
          <div class="stat"><b class="num" id="n-eta">0분</b><small>새로 찍으면 대략</small></div>
          <div class="stat"><b class="num" id="n-done">0</b><small>오늘 걸어 둔 장수</small></div>
        </div>
        <p class="hint">프린터는 한 장에 약 1분(1시간에 약 60장), AI 변환은 한 장(4컷)에 약 10~30초 걸려요. AI는 앞 사진이 인쇄되는 동안 미리 해 둬요.</p>
      </section>
      <section class="panel">
        <h2>${icon("gear")}사진관 코드</h2>
        <div class="keybox">${icon("camera")}<span>촬영 PC에 넣을 코드</span><b class="num" id="key">····</b></div>
        <div class="row"><button class="btn" id="newkey">${icon("refresh")}새 코드 만들기</button></div>
        <p class="hint">25·26번 컴퓨터 사진관 화면의 로고를 2초 누르면 설정 창이 열려요. 코드를 바꾸면 촬영 PC에도 다시 넣어야 해요.</p>
      </section>
      <section class="panel">
        <h2>${icon("printer")}인쇄 설정</h2>
        <label class="field">스티커 용지<select class="sel" id="paper">${PAPERS.map((p) => `<option value="${p.k}">${esc(p.t)}</option>`).join("")}<option value="custom">직접 입력 (mm)</option></select></label>
        <div class="row" id="custom" hidden><input class="input num" id="cw" style="width:110px;font-size:17px" placeholder="가로 mm"><input class="input num" id="ch" style="width:110px;font-size:17px" placeholder="세로 mm"></div>
        <label class="sw"><input type="checkbox" id="o-ai"><span>AI 그림체 변환<small>끄면 모든 사진을 원본으로 인쇄해요. AI가 느리거나 오류가 나면 끄세요.</small></span></label>
        <label class="sw"><input type="checkbox" id="o-auto"><span>준비되면 바로 인쇄 창 열기<small>켜 두면 한 장씩 차례대로 인쇄 창이 떠요. 인쇄 창에서 Enter만 누르면 돼요.</small></span></label>
        <div class="row"><button class="btn" id="test">${icon("printer")}시험 인쇄 (용지 맞추기)</button></div>
        <p class="hint">처음 한 번: 인쇄 창에서 프린터를 고르고 <b>여백 없음 · 배율 100% (실제 크기)</b>로 맞춰 주세요. 크롬 바로 가기에 <code>--kiosk-printing</code>을 붙이면 인쇄 창 없이 바로 인쇄돼요.</p>
      </section>
      <section class="panel">
        <h2>${icon("search")}사진 찾아 주기</h2>
        <input class="input" id="find" placeholder="이름 또는 찾기 번호" style="font-size:17px">
        <div id="found" class="hint"></div>
      </section>
      <section class="panel">
        <h2>${icon("trash")}정리</h2>
        <div class="row"><button class="btn danger" id="wipe">${icon("trash")}받은 사진 모두 지우기</button><button class="btn" id="wipe-log">걸어 둔 기록 지우기</button></div>
        <p class="hint">발표회가 끝나면 '받은 사진 모두 지우기'를 꼭 눌러 주세요. 걸어 둔 사진은 걸자마자 서버에서 지워져요.</p>
      </section>
    </aside>
  </div>
  <div class="print-only" id="po"></div>
</div>${DEMO ? '<span class="demo-tag">연습 모드 · 촬영 화면은 index.html?demo=1</span>' : ""}`;

  $("#out").addEventListener("click", () => store.signOut());
  // 설정
  $("#paper").value = OPT.paper; $("#custom").hidden = OPT.paper !== "custom";
  $("#cw").value = OPT.cw || ""; $("#ch").value = OPT.ch || "";
  $("#o-ai").checked = OPT.ai; $("#o-auto").checked = OPT.auto;
  $("#paper").addEventListener("change", (e) => { OPT.paper = e.target.value; LS.set("hgp-st-paper", OPT.paper); $("#custom").hidden = OPT.paper !== "custom"; recomposeAll(); });
  ["cw", "ch"].forEach((k) => $("#" + k).addEventListener("change", (e) => { OPT[k] = +e.target.value || 0; LS.set("hgp-st-" + k, String(OPT[k])); recomposeAll(); }));
  $("#o-ai").addEventListener("change", (e) => { OPT.ai = e.target.checked; LS.set("hgp-st-ai", OPT.ai ? "1" : "0"); aiPill(); });
  $("#o-auto").addEventListener("change", (e) => { OPT.auto = e.target.checked; LS.set("hgp-st-auto", OPT.auto ? "1" : "0"); pumpPrint(); });
  $("#test").addEventListener("click", testPrint);
  $("#newkey").addEventListener("click", newKey);
  $("#find").addEventListener("input", find);
  $("#wipe").addEventListener("click", async () => {
    if (!confirm("받은 사진(인쇄 전·인쇄 후 모두)을 서버와 이 화면에서 지울까요? 되돌릴 수 없어요.")) return;
    await store.removeAll(); JOBS.clear(); render();
  });
  $("#wipe-log").addEventListener("click", () => { if (confirm("걸어 둔 기록(이름·찾기 번호)을 이 컴퓨터에서 지울까요?")) { LS.set(HUNG_K, "[]"); render(); } });
  // 일 단추 (목록 안)
  $(".lanes").addEventListener("click", onJobClick);
  const clock = () => { const d = new Date(); $("#clock").textContent = d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }); };
  clock(); setInterval(clock, 15000);
  const net = () => { const on = navigator.onLine; const p = $("#p-net"); p.className = "pill " + (on ? "ok" : "bad"); $("span", p).textContent = on ? "인터넷 연결됨" : "인터넷 끊김"; };
  net(); addEventListener("online", net); addEventListener("offline", net);
}

/* ---------- 사진관 코드 ---------- */
async function loadKey() {
  try {
    let k = await store.getKey();
    if (!/^\d{4}$/.test(k)) { k = rndKey(); await store.setKey(k); }
    $("#key").textContent = k;
  } catch (e) { $("#key").textContent = "오류"; }
}
const rndKey = () => String(crypto.getRandomValues(new Uint16Array(1))[0] % 9000 + 1000);
async function newKey() {
  if (!confirm("새 코드를 만들면 25·26번 촬영 PC에도 새 코드를 다시 넣어야 해요. 만들까요?")) return;
  const k = rndKey(); await store.setKey(k); $("#key").textContent = k;
}

/* ---------- AI ---------- */
function aiPill() {
  const p = $("#p-ai"); if (!p) return;
  if (!OPT.ai) { p.className = "pill"; $("span", p).textContent = "AI 꺼짐 (원본 인쇄)"; return; }
  if (pool.failed) { p.className = "pill bad"; $("span", p).textContent = "AI 오류 → 원본으로 인쇄"; return; }
  p.className = "pill " + (pool.ready ? "ok" : "busy");
  $("span", p).textContent = pool.ready ? `AI 준비됨 (일꾼 ${pool.size})` : "AI 불러오는 중";
}

/* ---------- 받기 ---------- */
function onQueue(docs) {
  DOCS = docs;
  const ids = new Set(docs.map((d) => d.id));
  for (const id of [...JOBS.keys()]) if (!ids.has(id)) JOBS.delete(id);
  for (const d of docs) {
    if (!d.got) store.markGot(d.id).catch(() => {}); // 촬영 PC가 5초 안에 확인할 수 있게 바로 표시
    let j = JOBS.get(d.id);
    if (!j) {
      j = { doc: d, status: d.state === "printed" ? "printed" : "ai", prog: 0, url: "", note: "" };
      JOBS.set(d.id, j);
      process(j);
    } else j.doc = d;
  }
  render();
}
const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
async function process(j) {
  const d = j.doc;
  const imgs = await Promise.all((d.frames || []).map((b) => loadImg("data:image/jpeg;base64," + b)));
  j.src = imgs;
  let out = imgs;
  const wantAI = d.ai !== false && OPT.ai;
  if (wantAI) {
    try {
      await pool.start();
      let done = 0;
      const t0 = performance.now();
      out = await Promise.all(imgs.map(async (im) => { const c = im && await pool.convert(im); done++; j.prog = done / imgs.length; render(); return c || im; }));
      j.aiMs = performance.now() - t0;
      j.ai = out.some((c, i) => c !== imgs[i]);
      if (!j.ai) j.note = "AI 변환이 안 돼서 원본으로 만들었어요";
    } catch (e) { j.note = "AI를 불러오지 못해 원본으로 만들었어요"; j.ai = false; }
    aiPill();
  } else j.ai = false;
  j.out = out;
  await fontsReady();
  j.url = compose(out, { no: d.no, paper: paper(), ai: j.ai }).toDataURL("image/jpeg", 0.95);
  if (j.status === "ai") { j.status = "ready"; store.setState(d.id, "ready").catch(() => {}); }
  render();
  pumpPrint();
}
function recomposeAll() {
  for (const j of JOBS.values()) if (j.out) j.url = compose(j.out, { no: j.doc.no, paper: paper(), ai: j.ai }).toDataURL("image/jpeg", 0.95);
  render();
}

/* ---------- 인쇄 ---------- */
function printUrl(url) {
  const p = paper();
  let st = $("#page-size"); if (!st) { st = document.createElement("style"); st.id = "page-size"; document.head.append(st); }
  st.textContent = `@page { size: ${p.w}mm ${p.h}mm; margin: 0; } html.printing .print-only { width: ${p.w}mm; height: ${p.h}mm; overflow: hidden; }`;
  $("#po").innerHTML = `<img src="${url}" alt="">`;
  document.documentElement.classList.add("printing");
  return new Promise((res) => {
    const img = $("#po img");
    const go = () => {
      const after = () => { removeEventListener("afterprint", after); document.documentElement.classList.remove("printing"); res(); };
      addEventListener("afterprint", after);
      window.print(); // 크롬은 인쇄 창이 닫힐 때까지 여기서 기다린다
      setTimeout(after, 400);
    };
    img.complete ? go() : (img.onload = go);
  });
}
async function pumpPrint() {
  if (printing || !OPT.auto) return;
  const next = [...JOBS.values()].filter((j) => j.status === "ready").sort((a, b) => order(a) - order(b))[0];
  if (!next) return;
  await printJob(next);
  await wait(400);
  pumpPrint();
}
const order = (j) => { const a = j.doc.at; return a && a.toMillis ? a.toMillis() : +a || 0; };
async function printJob(j) {
  if (printing) return;
  printing = true; j.status = "printing"; prPill(j.doc.no); render();
  try { await printUrl(j.url); } finally { printing = false; prPill(); }
  j.status = "printed"; j.printedAt = Date.now();
  store.setState(j.doc.id, "printed").catch(() => {});
  render();
}
function prPill(no) { const p = $("#p-pr"); if (!p) return; p.className = "pill " + (no ? "busy" : "ok"); $("span", p).textContent = no ? `${no} 인쇄 중` : "프린터 대기"; }
async function testPrint() {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d"); const gr = g.createLinearGradient(0, 0, 512, 512); gr.addColorStop(0, "#ffd6e2"); gr.addColorStop(1, "#d9d0ff"); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "#6a4cf0"; g.font = '900 120px "Pretendard Variable", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("TEST", 256, 256);
  await fontsReady();
  await printUrl(compose([c, c, c, c], { no: "TEST", paper: paper(), ai: false }).toDataURL("image/jpeg", 0.95));
}

/* ---------- 단추 ---------- */
async function onJobClick(e) {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const id = b.closest(".job").dataset.id, j = JOBS.get(id), act = b.dataset.act;
  if (act === "print" && j) await printJob(j);
  if (act === "hang" && j) {
    const log = hung(); log.unshift({ no: j.doc.no, name: j.doc.name || "", at: Date.now() });
    LS.set(HUNG_K, JSON.stringify(log.slice(0, 500)));
    JOBS.delete(id); await store.remove(id).catch(() => {}); render();
  }
  if (act === "del" && confirm("이 사진을 인쇄하지 않고 지울까요?")) { JOBS.delete(id); await store.remove(id).catch(() => {}); render(); }
  if (act === "orig" && j && j.src) { j.ai = false; j.out = j.src; j.url = compose(j.src, { no: j.doc.no, paper: paper(), ai: false }).toDataURL("image/jpeg", 0.95); j.note = "원본으로 바꿨어요"; render(); }
}

/* ---------- 그리기 ---------- */
const ago = (j) => { const t = order(j); if (!t) return ""; const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? `${s}초 전` : `${Math.floor(s / 60)}분 전`; };
function card(j) {
  const d = j.doc, nm = d.name ? esc(d.name) : "";
  const thumbs = j.url ? `<img class="final" src="${j.url}" alt="${esc(d.no)} 스티커 미리보기">` : `<div class="thumbs">${(d.frames || []).map((b) => `<img src="data:image/jpeg;base64,${b}" alt="">`).join("")}</div>`;
  const bar = j.status === "ai" ? `<div class="bar"><i style="width:${Math.round((j.prog || 0) * 100)}%"></i></div><div class="note">${d.ai === false || !OPT.ai ? "원본으로 만드는 중" : `AI 변환 중 ${Math.round((j.prog || 0) * 4)}/4`}</div>` : "";
  const acts = {
    ai: `<button class="btn danger" data-act="del">${icon("trash")}지우기</button>`,
    ready: `<button class="btn primary" data-act="print">${icon("printer")}인쇄</button>${j.ai ? `<button class="btn" data-act="orig">원본으로</button>` : ""}<button class="btn danger" data-act="del">${icon("trash")}</button>`,
    printing: `<span class="note">인쇄 창이 열려 있어요</span>`,
    printed: `<button class="btn mint" data-act="hang">${icon("pin")}걸었어요</button><button class="btn" data-act="print">${icon("refresh")}다시 인쇄</button>`
  }[j.status] || "";
  return `<article class="job ${j.status === "printed" ? "hang" : ""}" data-id="${esc(d.id)}">
    <div class="job-h"><b class="num">${esc(d.no || "?")}</b><span>${nm}</span><small>${(d.tries || 1) > 1 ? `다시 보냄 ${d.tries}번 · ` : ""}${ago(j)}</small></div>
    ${thumbs}${bar}${j.note ? `<div class="note">${esc(j.note)}</div>` : ""}
    <div class="acts">${acts}</div></article>`;
}
let rq = 0;
function render() {
  cancelAnimationFrame(rq);
  rq = requestAnimationFrame(() => {
    if (!$("#l-ai")) return;
    const all = [...JOBS.values()].sort((a, b) => order(a) - order(b));
    const lanes = { ai: all.filter((j) => j.status === "ai"), ready: all.filter((j) => j.status === "ready" || j.status === "printing"), printed: all.filter((j) => j.status === "printed") };
    const empty = { ai: "새 사진을 기다리는 중", ready: "인쇄할 사진이 없어요", printed: "인쇄한 스티커를 복도에 걸면 '걸었어요'를 눌러 주세요" };
    for (const k of Object.keys(lanes)) {
      const L = $("#l-" + k);
      $(".c", L).textContent = lanes[k].length;
      $(".list", L).innerHTML = lanes[k].length ? lanes[k].map(card).join("") : `<p class="empty">${empty[k]}</p>`;
    }
    const log = hung();
    $("#l-hung .c").textContent = log.length;
    $("#l-hung .list").innerHTML = log.length ? log.slice(0, 40).map((h) => `<article class="job"><div class="job-h"><b class="num">${esc(h.no)}</b><span>${esc(h.name)}</span><small>${new Date(h.at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}</small></div></article>`).join("") : `<p class="empty">아직 걸어 둔 스티커가 없어요</p>`;
    const waitN = lanes.ai.length + lanes.ready.length;
    $("#n-wait").textContent = waitN;
    $("#n-eta").textContent = `${Math.max(1, Math.ceil((waitN + 1) * SEC_PER_PRINT / 60))}분`;
    $("#n-done").textContent = log.length;
    find();
  });
}
function find() {
  const q = ($("#find") && $("#find").value.trim().toUpperCase()) || "";
  const box = $("#found"); if (!box) return;
  if (!q) { box.textContent = "학생이 사진을 찾으면 이름이나 찾기 번호를 넣어 보세요."; return; }
  const hit = [];
  for (const j of JOBS.values()) if ((j.doc.name || "").toUpperCase().includes(q) || (j.doc.no || "").includes(q)) hit.push(`${j.doc.no} ${j.doc.name || ""} · ${{ ai: "AI 변환 중", ready: "인쇄 차례", printing: "인쇄 중", printed: "인쇄함 (아직 안 걸었어요)" }[j.status]}`);
  for (const h of hung()) if ((h.name || "").toUpperCase().includes(q) || (h.no || "").includes(q)) hit.push(`${h.no} ${h.name} · 복도에 걸었어요`);
  box.innerHTML = hit.length ? hit.slice(0, 8).map((t) => `<div>• ${esc(t)}</div>`).join("") : "찾지 못했어요. 아직 안 보냈거나 지워졌을 수 있어요.";
}

/* ---------- 시작 ---------- */
let unq = null;
store.onUser(async (u) => {
  user = u;
  if (unq) { unq(); unq = null; }
  if (!u || !(await store.isAdmin(u))) { gate(u && !u.isAnonymous ? "이 계정은 관리자가 아니에요. 동아리 관리자 계정으로 로그인해 주세요." : ""); return; }
  shell(); aiPill(); prPill(); render();
  loadKey();
  unq = store.watchQueue(onQueue, (e) => { const p = $("#p-net"); if (p) { p.className = "pill bad"; $("span", p).textContent = "사진 목록을 못 읽어요 (" + (e.code || "오류") + ")"; } });
  if (OPT.ai) pool.start().then(aiPill, aiPill);
  setInterval(render, 20000);
});
window.__station = { JOBS, pool, OPT, printJob };
