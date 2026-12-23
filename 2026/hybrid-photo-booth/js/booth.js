/* 촬영 PC (뒤쪽 25·26번 컴퓨터) — 키오스크 한 화면
   시작(학번·이름) → 4초마다 10장 자동 촬영 → 4장 고르기 → 인쇄 PC로 보내기 → 5초 안에 받음 표시 확인 → 완료 */
import { $, $$, esc, icon, LOGO, wait, timeout } from "./ui.js";
import { openStore, newId, DEMO } from "./store.js";
import { compose, fontsReady, PAPERS } from "./sticker.js";

const Q0 = new URLSearchParams(location.search);
const SHOTS = 10, EVERY = Q0.has("fast") ? 700 : 4000, PICK = 4, ACK_MS = 5000, PICK_SEC = 90, DONE_SEC = 30;
const POSES = ["브이! 손가락 두 개", "손가락 하트", "볼 콕 찌르기", "깜짝 놀란 표정", "꽃받침", "윙크 한 번", "멋진 척 팔짱", "친구랑 어깨동무", "머리 위로 큰 하트", "마지막! 활짝 웃기"];
const Q = new URLSearchParams(location.search);
const LS = { get: (k, d = "") => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const cfg = () => ({ st: LS.get("hgp-booth-st", ""), key: LS.get("hgp-booth-key", "") });

const store = openStore();
const S = { sid: "", name: "", shots: [], pick: [], ai: true, id: "", no: "", retake: 1, timers: new Set(), stream: null };
const later = (fn, ms) => { const t = setTimeout(() => { S.timers.delete(t); fn(); }, ms); S.timers.add(t); return t; };
const clearTimers = () => { S.timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); S.timers.clear(); };

/* ---------- 뼈대 ---------- */
document.body.innerHTML = `
<div class="kiosk" id="k">
  <header class="k-top">
    <span class="logo" id="logo" title="부원: 2초 동안 누르면 설정">${LOGO}하이브리드 네 컷 사진관</span>
    <span class="k-st" id="net"><i></i><span>인쇄 PC와 연결됨</span></span>
  </header>

  <section class="scr s-start" id="s-start" aria-label="시작">
    <div class="hero-t">
      <span class="eyebrow">${icon("sparkle")}발표회 기념 · 무료</span>
      <h1>네 컷 찍고<br><em>AI 스티커</em>로 받아 가요</h1>
      <ol class="steps4">
        <li>${icon("camera")}<b>10번 찰칵</b>4초마다 자동으로 찍어요</li>
        <li>${icon("grid")}<b>4장 고르기</b>마음에 드는 4장만</li>
        <li>${icon("sparkle")}<b>AI 변환·인쇄</b>그림처럼 바꿔서 스티커로</li>
        <li>${icon("pin")}<b>복도에서 찾기</b>빨랫줄에 걸어 둘게요</li>
      </ol>
      <form id="login" class="login" autocomplete="off" novalidate>
        <label class="field"><span>학번 <small>예) 1학년 2반 3번 → 10203</small></span>
          <input class="input num" id="sid" inputmode="numeric" maxlength="5" placeholder="5자리 숫자" aria-describedby="lerr"></label>
        <label class="field"><span>이름</span>
          <input class="input" id="name" maxlength="10" placeholder="이름" aria-describedby="lerr"></label>
        <button class="btn primary go-big pulse" id="go" type="submit">${icon("camera")}촬영 시작</button>
      </form>
      <p class="err" id="lerr" role="alert"></p>
      <p class="fine">학번·이름은 사진을 찾아 줄 때만 써요. 스티커에는 찾기 번호만 인쇄되고, 사진은 인쇄가 끝나면 지워요.</p>
    </div>
    <div class="cam" id="cam1"></div>
  </section>

  <section class="scr s-shoot" id="s-shoot" aria-label="촬영">
    <div class="cam" id="cam2"></div>
    <div class="side">
      <h2 id="shoot-h">4초마다 자동으로 찍어요</h2>
      <p>화면 속 점선 안에 얼굴을 맞추고, 숫자가 줄어들면 포즈!</p>
      <div class="pose" id="pose">${icon("smile")}<span>준비하세요</span></div>
      <div class="film" id="film">${Array.from({ length: SHOTS }, () => "<i></i>").join("")}</div>
    </div>
  </section>

  <section class="scr s-pick" id="s-pick" aria-label="사진 고르기">
    <div>
      <div class="pick-h"><h2>마음에 드는 <b>4장</b>을 골라 주세요</h2><span class="timer num" id="pick-t">${icon("clock")}<span></span></span></div>
      <div class="grid10" id="grid10"></div>
    </div>
    <div class="preview-col">
      <div class="sticker-prev" id="prev"></div>
      <p class="prev-cap" id="prev-cap"></p>
      <div class="seg ai-seg" role="radiogroup" aria-label="스티커 모양">
        <label><input type="radio" name="ai" value="1" checked><span>${icon("sparkle")} AI 그림체</span><small>그림처럼 바꿔서 인쇄</small></label>
        <label><input type="radio" name="ai" value="0"><span>${icon("image")} 원본 사진</span><small>찍은 그대로 인쇄</small></label>
      </div>
      <div class="row">
        <button class="btn" id="retake" type="button">${icon("refresh")}다시 찍기 <small class="num" id="retake-n"></small></button>
        <button class="btn primary send-big" id="send" type="button" disabled>${icon("send")}인쇄 PC로 보내기</button>
      </div>
    </div>
  </section>

  <section class="scr s-send" id="s-send" aria-label="보내는 중">
    <div class="mid"><div class="fly"><div class="card">${icon("send")}</div></div><h2>인쇄 PC로 보내는 중…</h2><p>잠깐만요, 받았다는 표시를 기다리고 있어요.</p></div>
  </section>

  <section class="scr s-done" id="s-done" aria-label="전송 완료">
    <div class="mid">
      <div class="ok-badge">${icon("check")}</div>
      <h2 id="done-h">사진이 무사히 전송되었습니다.</h2>
      <p id="done-p"></p>
      <div class="pickup"><small>내 찾기 번호</small><b class="num" id="done-no"></b></div>
      <div class="where">${icon("pin")}<span>스티커는 <b>복도 빨랫줄</b>에 찾기 번호 순서로 걸어 둘게요. 나중에 찾아가세요!<br><small>출력이 안 되어 있으면 조금 뒤에 다시 와 주세요.</small></span></div>
      <div class="choice">
        <button class="btn primary" id="to-portal" type="button">${icon("gamepad")}게임 포털 구경하기</button>
        <button class="btn" id="bye" type="button">${icon("out")}나가기</button>
      </div>
      <p class="auto-note num" id="done-auto"></p>
    </div>
  </section>

  <section class="scr s-fail" id="s-fail" aria-label="전송 실패">
    <div class="mid">
      <div class="fail-ic">${icon("wifi")}</div>
      <h2>전송이 안 됐어요</h2>
      <p id="fail-p">인쇄 PC가 아직 사진을 받지 못했어요. 한 번 더 보내 볼까요?</p>
      <div class="choice">
        <button class="btn primary" id="resend" type="button">${icon("refresh")}한 번 더 보내기</button>
        <button class="btn" id="fail-back" type="button">${icon("back")}사진 다시 고르기</button>
      </div>
      <p class="auto-note">두 번 넘게 안 되면 뒤쪽의 부원을 불러 주세요.</p>
    </div>
  </section>

  <div class="toPortal" id="toPortal" role="dialog" aria-modal="true" aria-labelledby="tp-h">
    <div class="mid">
      <div class="ok-badge" style="background:var(--violet)">${icon("gamepad")}</div>
      <h2 id="tp-h">게임 포털은 앞쪽 자리에서!</h2>
      <p>이 컴퓨터는 다음 친구가 사진을 찍어야 해서, <b>앞쪽 아무 빈자리</b>에 앉아서 입장해 주세요.<br>학번 · 이름 · <b>입장 코드(앞 TV에 있어요)</b>를 넣으면 바로 게임을 할 수 있어요.</p>
      <div class="where" style="background:#efeaff;color:var(--violet-ink)">${icon("door")}<span>자리가 꽉 찼으면 뒤쪽 부원에게 말해 주세요. 기다리는 동안 플스도 할 수 있어요!</span></div>
      <button class="btn primary" id="tp-ok" type="button">${icon("check")}알겠어요</button>
      <p class="auto-note num" id="tp-auto"></p>
    </div>
  </div>
</div>
${DEMO ? '<span class="demo-tag">연습 모드 · 같은 브라우저의 인쇄 화면(print.html?demo=1)으로만 보내요</span>' : ""}`;

/* ---------- 화면 전환 ---------- */
let cur = "";
function show(id) {
  if (cur === id) return;
  $$(".scr").forEach((s) => s.classList.toggle("on", s.id === "s-" + id));
  cur = id;
  const cam = id === "start" ? $("#cam1") : id === "shoot" ? $("#cam2") : null;
  if (cam && camEl) cam.prepend(camEl);
}

/* ---------- 카메라 ---------- */
let camEl = null, video = null;
async function startCam() {
  camEl = document.createElement("div"); camEl.className = "cam-in"; camEl.style.cssText = "position:absolute;inset:0";
  const fake = Q.has("fakecam");
  try {
    if (fake) throw new Error("fake");
    const st = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }, audio: false });
    S.stream = st;
    video = document.createElement("video"); video.muted = true; video.playsInline = true; video.srcObject = st;
    await video.play();
    camEl.append(video);
  } catch (e) {
    if (fake || DEMO) { video = fakeCam(); camEl.append(video); }
    else {
      camEl.innerHTML = `<div class="nocam">${icon("camera")}<br>카메라를 찾지 못했어요.<br><small>카메라 연결과 브라우저의 카메라 허용을 확인해 주세요. (부원을 불러 주세요)</small></div>`;
      $("#go").disabled = true;
    }
  }
  camEl.insertAdjacentHTML("beforeend", '<div class="guide"></div><div class="flash"></div>');
  $("#cam1").prepend(camEl);
}
/* 연습·영상용 가짜 카메라: 실제 사람 얼굴 대신 움직이는 캐릭터 */
function fakeCam() {
  const c = document.createElement("canvas"); c.width = 960; c.height = 720; c.className = "live";
  const g = c.getContext("2d"); let t0 = performance.now();
  const draw = (t) => {
    const k = (t - t0) / 1000, W = 960, H = 720;
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#d9d2f7"); bg.addColorStop(1, "#f4dce6"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(255,255,255,.35)"; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(120 + i * 150, 120 + Math.sin(k + i) * 20, 40, 0, 7); g.fill(); }
    const cx = W / 2 + Math.sin(k * .9) * 40, cy = H / 2 + 40 + Math.cos(k * 1.3) * 12, tilt = Math.sin(k * .7) * .12;
    g.save(); g.translate(cx, cy); g.rotate(tilt);
    g.fillStyle = "#3b3060"; g.beginPath(); g.ellipse(0, 250, 230, 150, 0, Math.PI, 0); g.fill();
    g.fillStyle = "#6a4cf0"; g.beginPath(); g.ellipse(0, 260, 200, 120, 0, Math.PI, 0); g.fill();
    g.fillStyle = "#2b2140"; g.beginPath(); g.ellipse(0, -20, 175, 195, 0, 0, 7); g.fill();
    g.fillStyle = "#ffe0cf"; g.beginPath(); g.ellipse(0, 10, 140, 165, 0, 0, 7); g.fill();
    g.fillStyle = "#2b2140"; g.beginPath(); g.ellipse(0, -110, 150, 80, 0, Math.PI, 0); g.fill();
    const blink = (k % 3.2) > 3.05 ? .12 : 1;
    g.fillStyle = "#2b2140"; [-55, 55].forEach((x) => { g.beginPath(); g.ellipse(x, 5, 16, 22 * blink, 0, 0, 7); g.fill(); });
    g.fillStyle = "#fff"; [-50, 60].forEach((x) => { g.beginPath(); g.arc(x, -3, 5 * blink, 0, 7); g.fill(); });
    g.fillStyle = "rgba(240,110,140,.45)"; [-90, 90].forEach((x) => { g.beginPath(); g.ellipse(x, 55, 26, 14, 0, 0, 7); g.fill(); });
    g.strokeStyle = "#b8476a"; g.lineWidth = 8; g.lineCap = "round"; g.beginPath(); g.arc(0, 60, 40 + Math.sin(k * 2) * 6, .15 * Math.PI, .85 * Math.PI); g.stroke();
    g.restore();
    c._raf = requestAnimationFrame(draw);
  };
  c._raf = requestAnimationFrame(draw);
  return c;
}
function frameSource() { return video; }
function grab(size = 512) {
  const src = frameSource(); if (!src) return null;
  const vw = src.videoWidth || src.width, vh = src.videoHeight || src.height, s = Math.min(vw, vh);
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d");
  g.translate(size, 0); g.scale(-1, 1); // 화면에서 본 모습 그대로(거울)
  g.drawImage(src, (vw - s) / 2, (vh - s) / 2, s, s, 0, 0, size, size);
  return c.toDataURL("image/jpeg", 0.88);
}
const flash = () => { const f = $(".flash", camEl); if (!f) return; f.classList.remove("go"); void f.offsetWidth; f.classList.add("go"); };

/* ---------- 1. 시작 ---------- */
const sidOk = (v) => /^[123](0[1-9]|10)(0[1-9]|[1-3]\d)$/.test(v) || v === "00000";
$("#sid").addEventListener("input", (e) => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 5); $("#lerr").textContent = ""; });
$("#name").addEventListener("input", () => { $("#lerr").textContent = ""; });
$("#login").addEventListener("submit", (e) => {
  e.preventDefault();
  const sid = $("#sid").value.trim(), name = $("#name").value.trim().replace(/\s+/g, "");
  if (!sidOk(sid)) { $("#lerr").textContent = "학번 5자리를 확인해 주세요. 예) 1학년 2반 3번 → 10203 (선생님은 00000)"; $("#sid").focus(); return; }
  if (!/^[가-힣a-zA-Z]{2,10}$/.test(name)) { $("#lerr").textContent = "이름을 한글(또는 영어)로 2글자 이상 적어 주세요."; $("#name").focus(); return; }
  if (!cfg().st) { openSetup(); return; }
  S.sid = sid; S.name = name; S.retake = 1;
  shoot();
});

/* ---------- 2. 촬영: 4초마다 10장 ---------- */
function ringSVG() { return `<svg class="ring" viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="42"/><circle class="fg" id="ring-fg" cx="50" cy="50" r="42" stroke-dasharray="264" stroke-dashoffset="264"/><text x="50" y="52" id="ring-t"></text></svg>`; }
async function shoot() {
  clearTimers();
  S.shots = []; S.pick = [];
  $$("#film i").forEach((i) => { i.innerHTML = ""; i.classList.remove("now"); });
  show("shoot");
  const cam = $("#cam2");
  $$(".count,.ring,.shot-badge", cam).forEach((n) => n.remove());
  cam.insertAdjacentHTML("beforeend", `<div class="count"><b id="cnt"></b></div>${ringSVG()}<span class="shot-badge num" id="sb">1 / ${SHOTS}</span>`);
  const fg = $("#ring-fg"), rt = $("#ring-t"), cnt = $("#cnt");
  for (let n = 0; n < SHOTS; n++) {
    if (cur !== "shoot") return;
    $("#sb").textContent = `${n + 1} / ${SHOTS}`;
    $("#shoot-h").textContent = n === SHOTS - 1 ? "마지막 한 장!" : `${n + 1}번째 사진`;
    $("#pose span").textContent = POSES[n % POSES.length];
    $$("#film i").forEach((i, k) => i.classList.toggle("now", k === n));
    const t0 = performance.now();
    let last = "";
    await new Promise((done) => {
      const tick = () => {
        if (cur !== "shoot") return done();
        const el = performance.now() - t0, left = Math.max(0, EVERY - el);
        fg.style.strokeDashoffset = String(264 * (left / EVERY));
        rt.textContent = String(Math.ceil(left / 1000));
        const big = left <= 3000 ? String(Math.ceil(left / 1000)) : "";
        if (big !== last) { last = big; cnt.textContent = big; cnt.classList.remove("pop"); void cnt.offsetWidth; if (big) cnt.classList.add("pop"); }
        if (el >= EVERY) return done();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    if (cur !== "shoot") return;
    cnt.textContent = ""; flash();
    const url = grab();
    S.shots.push(url);
    const cell = $$("#film i")[n]; if (cell && url) cell.innerHTML = `<img src="${url}" alt="">`;
  }
  await wait(600);
  pickScreen();
}

/* ---------- 3. 고르기 ---------- */
let pickLeft = PICK_SEC;
function pickScreen() {
  clearTimers();
  show("pick");
  $("#grid10").innerHTML = S.shots.map((u, i) => `<button class="pk" type="button" data-i="${i}" aria-pressed="false" aria-label="${i + 1}번 사진"><img src="${u}" alt=""><span class="n"></span><span class="idx num">${i + 1}</span></button>`).join("");
  $("#retake").disabled = S.retake <= 0;
  $("#retake-n").textContent = S.retake > 0 ? "(1번 가능)" : "";
  S.ai = $('input[name="ai"]:checked').value === "1";
  renderPick();
  pickLeft = PICK_SEC;
  const iv = setInterval(() => {
    if (cur !== "pick") return clearInterval(iv);
    pickLeft--;
    const t = $("#pick-t"); $("span", t).textContent = pickLeft > 0 ? `${pickLeft}초` : "자동으로 골랐어요";
    t.classList.toggle("hurry", pickLeft <= 15);
    if (pickLeft <= 0) { clearInterval(iv); autoFill(); send(); }
  }, 1000);
  S.timers.add(iv);
  $("span", $("#pick-t")).textContent = `${pickLeft}초`;
  $("#pick-t").classList.remove("hurry");
}
function autoFill() { // 시간이 다 되면 남은 칸을 골고루 채운다
  const want = [0, 3, 6, 9].concat([1, 4, 7, 2, 5, 8]);
  for (const i of want) { if (S.pick.length >= PICK) break; if (!S.pick.includes(i) && S.shots[i]) S.pick.push(i); }
  renderPick();
}
let prevTimer = 0;
function renderPick() {
  $$(".pk").forEach((b) => {
    const k = S.pick.indexOf(+b.dataset.i);
    b.classList.toggle("sel", k >= 0); b.setAttribute("aria-pressed", k >= 0 ? "true" : "false");
    $(".n", b).textContent = k >= 0 ? String(k + 1) : "";
  });
  const n = S.pick.length;
  $("#send").disabled = n !== PICK;
  $("#prev-cap").textContent = n === PICK ? (S.ai ? "인쇄할 때 AI가 그림처럼 바꿔요 (미리보기는 원본)" : "이대로 스티커에 인쇄돼요") : `${n} / 4장 골랐어요 · 사진을 누르면 순서대로 들어가요`;
  clearTimeout(prevTimer);
  prevTimer = setTimeout(drawPreview, 30);
}
async function drawPreview() {
  const imgs = await Promise.all([0, 1, 2, 3].map((k) => S.pick[k] == null ? null : loadImg(S.shots[S.pick[k]])));
  const c = compose(imgs, { no: S.no || nextNo(true), paper: PAPERS[0], dpi: 150, ai: S.ai });
  const box = $("#prev"); box.innerHTML = ""; box.append(c);
}
const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
$("#grid10").addEventListener("click", (e) => {
  const b = e.target.closest(".pk"); if (!b) return;
  const i = +b.dataset.i, k = S.pick.indexOf(i);
  if (k >= 0) S.pick.splice(k, 1);
  else if (S.pick.length < PICK) S.pick.push(i);
  else { S.pick.shift(); S.pick.push(i); } // 4장이 찼으면 가장 먼저 고른 것을 빼고 넣기
  pickLeft = Math.max(pickLeft, 30);
  renderPick();
});
$$('input[name="ai"]').forEach((r) => r.addEventListener("change", () => { S.ai = $('input[name="ai"]:checked').value === "1"; renderPick(); }));
$("#retake").addEventListener("click", () => { if (S.retake <= 0) return; S.retake--; shoot(); });

/* ---------- 4. 보내기 + 5초 확인 ---------- */
function nextNo(peek = false) {
  const st = cfg().st || "A";
  const n = (+LS.get("hgp-booth-n-" + st, "0") || 0) + 1;
  if (!peek) LS.set("hgp-booth-n-" + st, String(n));
  return `${st}-${String(n).padStart(3, "0")}`;
}
let tries = 0, ackOff = () => {};
async function send() {
  if (S.pick.length !== PICK) return;
  clearTimers(); ackOff(); ackOff = () => {};
  if (!S.id) { S.id = newId(); S.no = nextNo(); tries = 0; }
  tries++;
  show("send");
  const t0 = Date.now(), id = S.id;
  let gotIt = false, wake = null;
  try {
    await store.anon();
    const frames = S.pick.map((i) => S.shots[i].replace(/^data:image\/jpeg;base64,/, ""));
    await timeout(store.send(id, { frames, ai: S.ai, no: S.no, st: cfg().st, sid: S.sid, name: S.name, key: cfg().key }), ACK_MS, "send");
    // 서버에 올라간 뒤에 '받았어요' 표시를 지켜본다 (올라가기 전에는 읽을 문서가 없어서 규칙이 막는다)
    // 실패 화면으로 넘어가도 계속 지켜보다가, 늦게라도 받았다는 표시가 오면 완료 화면으로 바꾼다
    ackOff = store.watchShot(id, (d) => { if (d && d.got && !gotIt) { gotIt = true; wake && wake(); if (cur === "fail" && S.id === id) { ackOff(); done(); } } });
    await timeout(new Promise((res) => { wake = res; if (gotIt) res(); }), Math.max(500, ACK_MS - (Date.now() - t0)), "ack");
    ackOff();
    await wait(Math.max(0, 900 - (Date.now() - t0))); // 너무 빨리 넘어가면 무슨 일이 있었는지 모르니 잠깐 보여 주기
    done();
  } catch (e) {
    const code = e && (e.code || e.message);
    if (code !== "ack") { ackOff(); ackOff = () => {}; }
    $("#fail-p").innerHTML = code === "permission-denied"
      ? "사진관 코드가 맞지 않아요. <b>뒤쪽 부원</b>을 불러 주세요. (인쇄 PC에서 코드를 바꿨을 수 있어요)"
      : code === "ack" ? "사진은 보냈는데, 인쇄 PC가 아직 받았다는 표시를 안 했어요. 한 번 더 보내 볼까요?"
      : "인쇄 PC로 사진이 가지 않았어요. 인터넷 연결을 확인하고 한 번 더 보내 볼까요?";
    show("fail");
  }
}
$("#send").addEventListener("click", send);
$("#resend").addEventListener("click", send);
$("#fail-back").addEventListener("click", () => { ackOff(); ackOff = () => {}; show("pick"); });

/* ---------- 5. 완료 ---------- */
function done() {
  show("done");
  $("#done-no").textContent = S.no;
  $("#done-p").innerHTML = S.ai
    ? "AI 변환 및 인쇄가 진행중입니다.<br>기다리는 동안 게임 포털을 이용해 보시는 건 어떠세요?"
    : "인쇄가 진행중입니다.<br>기다리는 동안 게임 포털을 이용해 보시는 건 어떠세요?";
  let left = DONE_SEC;
  const tick = () => { $("#done-auto").textContent = `${left}초 뒤에 처음 화면으로 돌아가요`; if (left-- <= 0) reset(); };
  tick();
  const iv = setInterval(() => { if (cur !== "done") return clearInterval(iv); tick(); }, 1000);
  S.timers.add(iv);
}
$("#bye").addEventListener("click", reset);
$("#to-portal").addEventListener("click", () => {
  clearTimers();
  const o = $("#toPortal"); o.classList.add("on"); $("#tp-ok").focus();
  let left = 15;
  const tick = () => { $("#tp-auto").textContent = `${left}초 뒤에 처음 화면으로 돌아가요`; if (left-- <= 0) reset(); };
  tick(); const iv = setInterval(tick, 1000); S.timers.add(iv);
});
$("#tp-ok").addEventListener("click", reset);
function reset() {
  clearTimers(); ackOff(); ackOff = () => {};
  $("#toPortal").classList.remove("on");
  Object.assign(S, { sid: "", name: "", shots: [], pick: [], id: "", no: "", retake: 1 });
  $("#sid").value = ""; $("#name").value = ""; $("#lerr").textContent = "";
  $('input[name="ai"][value="1"]').checked = true; S.ai = true;
  $("#grid10").innerHTML = ""; $("#prev").innerHTML = "";
  show("start");
  setTimeout(() => $("#sid").focus(), 50);
}

/* ---------- 연결 표시 ---------- */
function net() {
  const on = navigator.onLine;
  $("#net").classList.toggle("off", !on);
  $("#net span").textContent = on ? (DEMO ? "연습 모드" : `${cfg().st === "B" ? "26" : "25"}번 사진관 · 인터넷 연결됨`) : "인터넷이 끊겼어요";
}
addEventListener("online", net); addEventListener("offline", net);

/* ---------- 부원용 설정 (로고 2초 누르기, 또는 처음 켤 때) ---------- */
function openSetup() {
  const c = cfg();
  const box = document.createElement("div"); box.className = "setup"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
  box.innerHTML = `<form class="card" id="setup-f">
    <h1>${icon("gear")} 사진관 설정 <small style="font-size:15px;color:var(--muted)">부원용 · 한 번만</small></h1>
    <p>이 컴퓨터가 몇 번 자리인지 고르고, 인쇄 PC 화면에 보이는 <b>사진관 코드</b>를 넣어 주세요.</p>
    <div class="seg"><label><input type="radio" name="st" value="A" ${c.st !== "B" ? "checked" : ""}>25번 컴퓨터<small>찾기 번호 A-001부터</small></label>
    <label><input type="radio" name="st" value="B" ${c.st === "B" ? "checked" : ""}>26번 컴퓨터<small>찾기 번호 B-001부터</small></label></div>
    <label class="field">사진관 코드 <small>인쇄 PC 오른쪽 '사진관 코드'의 숫자 4자리</small><input class="input num" id="key" inputmode="numeric" maxlength="4" value="${esc(c.key)}" placeholder="0000"></label>
    <p class="err" id="serr"></p>
    <div class="row" style="justify-content:flex-end"><button class="btn ghost" type="button" id="s-cancel">닫기</button><button class="btn primary" type="submit">${icon("check")}저장</button></div>
    <p class="hint">다시 열기: 왼쪽 위 로고를 2초 동안 누르기 · 찾기 번호는 이 컴퓨터에 저장돼요 (지금 ${esc(nextNo(true))} 차례)</p>
  </form>`;
  document.body.append(box);
  $("#key", box).focus();
  $("#key", box).addEventListener("input", (e) => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 4); });
  $("#s-cancel", box).addEventListener("click", () => box.remove());
  $("#setup-f", box).addEventListener("submit", (e) => {
    e.preventDefault();
    const key = $("#key", box).value;
    if (!/^\d{4}$/.test(key)) { $("#serr", box).textContent = "코드 4자리를 넣어 주세요."; return; }
    LS.set("hgp-booth-st", $('input[name="st"]:checked', box).value); LS.set("hgp-booth-key", key);
    box.remove(); net();
  });
}
let hold = 0;
$("#logo").addEventListener("pointerdown", () => { hold = setTimeout(openSetup, 2000); });
["pointerup", "pointerleave", "pointercancel"].forEach((ev) => $("#logo").addEventListener(ev, () => clearTimeout(hold)));
if (Q.has("setup")) setTimeout(openSetup, 0);

/* ---------- 시작 ---------- */
(async () => {
  if (DEMO && !cfg().st) { LS.set("hgp-booth-st", "A"); LS.set("hgp-booth-key", "0000"); }
  show("start");
  net();
  await Promise.all([startCam(), fontsReady()]);
  store.anon().catch(() => {});
  if (!cfg().st) openSetup(); else $("#sid").focus();
})();
window.__booth = { S, show, send, shoot, reset }; // 자동 시험용
