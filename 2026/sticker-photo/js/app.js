// 스티커 사진관 — 키오스크 흐름
// 입장(풀밭의 부스) → 찍기(5분 안에 최대 8번) → 고르기(최대 4장 + 종이) → 찾아가기 안내 → 입장
import { FilterGL, MODES } from "./gl.js";
import { MAGIC } from "./magic.js";
import { PARTY } from "./party.js";
import { ready, loadBody, findHands, findBody, newMask } from "./body.js";
import { FILTERS, drawOverlay, clearParts } from "./stickers.js";
import { loadFace, detect, toFaces, smooth } from "./face.js";
import { LAYOUTS, MODES2, ASPECT, MAX_PICK, layoutFor, fillCells, FRAMES, CUSTOM, FRAME_FONTS, compose, forPrint } from "./frames.js";
import { sampleCuts } from "./person.js";
import { filterFace, copy } from "./preview.js";
import { png300, saveBlob, canPickFolder, pickFolder, restoreFolder, forgetFolder, folderName, kvGet, kvSet, useArtifactDownloads } from "./save.js";
import { startMusic, setMusic, duck, beep, shutter, curtain, chime } from "./sound.js";
import { art, letters } from "./decor.js";
import { setHub, beat, send, state as hub } from "./hub.js";

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stage = $("#stage");
const video = $("#video");
const glc = $("#gl");
const ovc = $("#ov");
const og = ovc.getContext("2d");
const cam = $("#cam");
// 인쇄 줄(중간 컴퓨터·저장 폴더·제한 시간·운영 설정)은 부스 컴퓨터에서 start.bat으로 켰을 때만 있다.
// 인터넷 주소로 들어온 사람은 필터로 놀고 자기 기기에 저장만 한다. ?web 은 부스 컴퓨터에서 공개용 화면을 확인할 때
const WEB = !/^(127\.0\.0\.1|localhost)$/.test(location.hostname) || new URLSearchParams(location.search).has("web");
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
stage.classList.toggle("web", WEB);
const MAX = 8,
  MIN = 2;

/* ---------- 무대 크기: 1920×1080을 화면에 꽉 맞게 ---------- */
function fitStage() {
  // innerWidth는 휴대폰에서 넘친 내용만큼 커지므로 문서 크기로 잰다
  const w = document.documentElement.clientWidth,
    h = document.documentElement.clientHeight;
  // 세로로 든 휴대폰은 1080 폭 무대로 바꾸고, 남는 세로 길이는 필터 칸이 쓴다
  const was = stage.classList.contains("tall"),
    tall = WEB && h > w;
  const k = tall ? Math.min(w / 1080, h / 1700) : Math.min(w / 1920, h / 1080);
  stage.classList.toggle("tall", tall);
  stage.style.setProperty("--k", k);
  stage.style.setProperty("--h", (tall ? Math.min(2500, Math.round(h / k)) : 1080) + "px");
  return was !== tall;
}
addEventListener("resize", () => {
  if (!fitStage() || !gl) return;
  if (st.scene === "shoot") renderFilters();
  if (st.scene === "pick") renderMini();
});
fitStage();

/* ---------- 설정 ---------- */
const DEF = { shop: "스티커 사진관", title: "2026 하이브리드 동아리 발표회", date: "2026.12.30", count: 3, limit: 5, mirror: true, guide: false, camId: "", bgm: true, hub: "", code: "", booth: "25번" };
let S = { ...DEF };
try {
  S = { ...DEF, ...JSON.parse(localStorage.getItem("booth-set3") || "{}") };
} catch {}
if (S.shop === "하이브리드 사진관") S.shop = DEF.shop; // 예전 이름을 저장해 둔 컴퓨터
if (WEB) {
  const d = new Date();
  Object.assign(S, { hub: "", code: "", camId: "", mirror: true, title: DEF.title, count: 3, guide: false, date: `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}` });
}
const saveS = () => {
  try {
    localStorage.setItem("booth-set3", JSON.stringify(S));
  } catch {}
};

/* ---------- 필터 ---------- */
const byId = Object.fromEntries([...PARTY, ...MAGIC, ...FILTERS].map((f) => [f.id, f]));
const BASIC = byId.soft;
// 이름, 필터들, 한 줄에 몇 개, 견본 크기, 글자 크기
const TABS = {
  party: ["다 같이", PARTY.map((f) => f.id), 4, 74, 17],
  magic: ["몸으로", MAGIC.map((f) => f.id), 3, 72, 20],
  classic: ["스티커", ["dog", "cat", "bunny", "pig", "santa", "crown", "8bit", "hearts", "stars", "bigeye", "puff", "tiny", "toon", "pop", "sketch", "film", "thermal", "vhs", "mirror", "kaleido"], 4, 62, 17],
};
const ALL = Object.values(TABS).flatMap((t) => t[1]);

/* ---------- 상태 ---------- */
// shots: 찍은 사진(최대 8), pick: 고른 순서대로 shots의 번호(최대 4), mode: strip | big
const st = { scene: "enter", filter: BASIC, frame: FRAMES[0], mode: "strip", shots: [], pick: [], face: "off", tab: "party", ms: {}, late: false, src: null, custom: null, grab: null, busy: false, stop: false, saving: false };

let toastT;
function toast(msg, ms = 2800) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("on");
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("on"), ms);
}

/* ---------- 장면 전환 ---------- */
function go(scene) {
  st.scene = scene;
  stage.dataset.scene = scene;
  if (scene === "enter") {
    if (!WEB) $("#slotEnter").append(cam);
    startAttract();
  } else stopAttract();
  if (scene === "shoot") {
    $("#slotShoot").append(cam);
    renderFilters();
    updateShoot();
    if (!WEB) startClock();
    cue();
  }
  if (scene === "pick") {
    if (!WEB) extendClock();
    if (!st.pick.length && st.shots.length <= MAX_PICK) st.pick = st.shots.map((_, i) => i); // 네 장 이하면 고를 게 없으니 다 넣어 둔다
    renderModes();
    renderShots();
    renderMini();
    drawSheet();
  }
}
// 나가기: 찍은 사진이 있으면 한 번 더 물어본다 (실수로 눌러 날리지 않게)
let sureT;
$("#btnHome").onclick = () => {
  if (st.busy || st.saving) return;
  const b = $("#btnHome");
  if (st.shots.length && !b.classList.contains("go")) {
    b.classList.add("go");
    b.textContent = "정말요?";
    toast("한 번 더 누르면 찍은 사진이 모두 사라져요");
    sureT = setTimeout(calmHome, 3000);
    return;
  }
  withCurtain(resetToEnter);
};
function calmHome() {
  clearTimeout(sureT);
  $("#btnHome").classList.remove("go");
  $("#btnHome").textContent = "나가기";
}

/* ---------- 빨랫줄에 걸기 ---------- */
// el: .line, nodes: 걸 것들, sag: 줄이 처지는 깊이(px), from~to: 줄에서 쓰는 구간(0~1)
function hang(el, nodes, { sag, from = 0, to = 1, tilt = 1.6 }) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(NS, "path");
  const H = el.offsetHeight || sag;
  path.setAttribute("d", `M0 0Q50 ${(200 * sag) / H} 100 0`);
  svg.append(path);
  nodes.forEach((n, i) => {
    const t = from + ((i + 0.5) / nodes.length) * (to - from);
    n.classList.add("item");
    n.style.left = `calc(${t * 100}% - ${n._w / 2}px)`;
    n.style.width = n._w + "px";
    n.style.top = 4 * sag * t * (1 - t) + 8 + "px";
    n.style.setProperty("--a", `${((i * 7) % 5 - 2) * 0.5 * tilt}deg`);
    for (const c of ["peg", "peg r"]) {
      const p = document.createElement("i");
      p.className = c;
      n.append(p);
    }
  });
  el.replaceChildren(svg, ...nodes);
}

/* ---------- 커튼 ---------- */
let entering = false;
async function withCurtain(change) {
  if (entering) return;
  entering = true;
  const c = $("#curtain");
  try {
    c.className = "on shut";
    curtain(false, 0.85);
    await sleep(880);
    change();
    // 다음 장면을 다 그린 뒤에 연다. 그래야 열리는 움직임이 끊기지 않는다
    await sleep(380);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    c.className = "on open";
    curtain(true, 1.2);
    await sleep(1270);
  } finally {
    c.className = "";
    entering = false;
  }
}

/* ---------- 입장 화면 ---------- */
// 부스와 풀밭에 붙인 스티커 [그림, x, y, 크기, 기울기]
const DECOR = [
  ["camera", 474, 872, 128, -9], ["star", 604, 894, 88, 10], ["berry", 1226, 872, 104, -8], ["donut", 1340, 880, 118, 11],
  ["heart", 1040, 756, 78, 12], ["rainbow", 838, 750, 88, -6],
  ["tulip", 18, 930, 96, -6], ["tulip", 392, 962, 82, 7], ["tulip", 1452, 966, 78, -7], ["tulip", 1822, 934, 92, 6],
];
function buildEnter() {
  $("#decor").innerHTML = DECOR.map(([id, x, y, w, r]) => art(id, w, r, id === "tulip" ? "tu" : "st").replace("style=\"", `style="left:${x}px;top:${y}px;`)).join("");
  $(".bulbs").replaceChildren(...Array.from({ length: 13 }, (_, i) => el("i", { style: `--i:${i};--h:${["#ffd15c", "#ff8fa6", "#7fd0ef"][i % 3]}` })));
  const photo = (id, n, w) => {
    const d = el("div", { className: "photo", _w: w });
    d.append(copy(filterFace(byId[id], 360, n, false)));
    return d;
  };
  const print = (id, w) => {
    const d = el("div", { _w: w });
    d.append(shrink(compose(sampleCuts(ASPECT), { layout: LAYOUTS.strip, frame: FRAMES.find((f) => f.id === id), info: info() }), 380));
    return d;
  };
  hang($("#lineL"), [print("berry", 190), photo("dog", 0, 184)], { sag: 40, from: 0.055, to: 0.87, tilt: 2.4 });
  hang($("#lineR"), [photo("crown", 1, 184), print("snow", 190)], { sag: 40, from: 0.13, to: 0.945, tilt: 2.4 });
}
const ATTRACT = ["board", "think", "feast", "rainbow", "lots", "aquarium", "rainbowm", "header", "sticker", "warm", "bighead"];
let attractT,
  attractI = 0;
function startAttract() {
  stopAttract();
  if (WEB) return startDemo();
  const step = () => {
    const f = byId[ATTRACT[attractI++ % ATTRACT.length]];
    setFilter(usable(f) ? f : byId.noodle);
    $("#mirrorName").textContent = st.filter.name;
  };
  step();
  attractT = setInterval(step, 6000);
}
// 공개용 입장 화면: 카메라를 켜기 전이라 그림 친구로 필터를 보여 준다
function startDemo() {
  const step = () => {
    const [a, b] = [0, 1].map(() => byId[ATTRACT[attractI++ % ATTRACT.length]]);
    $("#demo").replaceChildren(...[a, b].map((f) => el("figure", {}, copy(thumb(f.id)), el("figcaption", { textContent: f.name }))));
  };
  step();
  attractT = setInterval(step, 3000);
}
function stopAttract() {
  clearInterval(attractT);
}
function enter() {
  if (st.scene !== "enter" || entering) return;
  startMusic();
  withCurtain(() => {
    setFilter(BASIC);
    go("shoot");
    if (WEB) startCam();
  });
}
$("#btnEnter").onclick = enter;
function resetToEnter() {
  st.shots = [];
  st.pick = [];
  st.busy = false;
  st.tab = "party";
  st.mode = "strip";
  st.frame = FRAMES[0];
  stopClock();
  calmHome();
  stage.classList.remove("busy");
  clearParts();
  clearTimeout(doneT);
  if (WEB) {
    // 카메라 불을 끄고, 만든 사진도 놓아 준다
    video.srcObject?.getTracks().forEach((t) => t.stop());
    st.src = video.srcObject = null;
    URL.revokeObjectURL($("#doneImg").src);
    $("#doneImg").removeAttribute("src");
    st.out = null;
  }
  // 화면에 남은 사진도 지운다
  for (const id of ["#sheet", "#donePaper"]) $(id).width = $(id).width;
  for (const id of ["#shots", "#taken", "#miniFrames"]) $(id).replaceChildren();
  go("enter");
}

/* ---------- 음악 ---------- */
function showMusic() {
  $("#bgm").setAttribute("aria-pressed", S.bgm);
}
$("#bgm").onclick = () => {
  S.bgm = !S.bgm;
  saveS();
  setMusic(S.bgm);
  showMusic();
  $("#bgm").blur(); // 스페이스바가 다시 음악을 끄지 않게
};

/* ---------- 필터 고르기 ---------- */
const usable = (f) => (f.magic ? (!f.need.hand || ready.hand) && (!f.need.seg || ready.seg) && (!f.need.face || st.face === "ready") : !f.face || st.face === "ready");
function renderFilters() {
  $("#ftabs").replaceChildren(
    ...Object.entries(TABS).map(([id, t]) => {
      const b = el("button", { type: "button", textContent: t[0] });
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", id === st.tab);
      b.onclick = () => {
        st.tab = id;
        if (id === "magic") needBody();
        renderFilters();
      };
      return b;
    })
  );
  const [, ids, n, t, fs] = stage.classList.contains("tall") ? [0, TABS[st.tab][1], 4, 150, 33] : TABS[st.tab];
  const box = $("#filters");
  box.style.setProperty("--n", n);
  box.style.setProperty("--t", t + "px");
  box.style.setProperty("--fs", fs + "px");
  box.replaceChildren(
    ...ids.map((id) => {
      const f = byId[id];
      const b = el("button", { type: "button", _f: f, disabled: !usable(f) }, copy(thumb(id), Math.min(252, t * 2), Math.min(252, t * 2)), f.name);
      b.setAttribute("role", "radio");
      b.onclick = () => setFilter(f === st.filter ? BASIC : f); // 다시 누르면 꺼진다
      return b;
    })
  );
  markFilter();
  const wait = st.tab === "magic" ? !ready.fail && !(ready.hand && ready.seg) : st.face !== "ready" && st.face !== "fail";
  const bad = st.tab === "magic" ? ready.fail : st.face === "fail";
  $("#hint").textContent = wait ? "얼굴과 손을 알아보는 중이에요" : bad ? "지금은 일부 필터만 쓸 수 있어요" : "";
}
const thumb = (id) => filterFace(byId[id], 252, 0, id !== "mirror" && id !== "kaleido");
function markFilter() {
  for (const b of document.querySelectorAll("#filters button")) b.setAttribute("aria-checked", b._f === st.filter);
  $("#btnPlain").setAttribute("aria-checked", st.filter === BASIC);
}
$("#btnPlain").onclick = () => setFilter(BASIC);
function setFilter(f) {
  if (!usable(f)) return toast("이 필터는 아직 준비 중이에요");
  st.filter = f;
  st.ms = {}; // 필터가 기억하던 낙서·잔상 지우기
  clearParts();
  markFilter();
  cue();
}
// 카메라 아래에 뜨는 말: 무엇을 하면 되는지 (사진에는 안 찍힘)
function cue(hands = 9, faces = 9) {
  const f = st.filter;
  let t = f.hint || "";
  if (f.magic && f.need.face) {
    if (!faces) t = "얼굴이 화면에 다 보이게 서 주세요";
    else if (faces < (f.need.many || 1)) t = "친구를 한 명 더 불러 주세요";
  } else if (f.magic && f.need.hand && hands < f.need.hand) t = f.need.hand > 1 ? "두 손을 카메라에 보여 주세요" : "손을 카메라에 보여 주세요. " + f.hint;
  const c = $("#cue");
  if (c.textContent !== t) c.textContent = t;
}

/* ---------- 제한 시간 ---------- */
const clock = { end: 0, from: 0, t: 0, warned: false, ext: false };
function startClock() {
  if (clock.end) return; // 다시 찍으러 와도 시간은 이어서 간다
  st.late = false;
  clock.warned = clock.ext = false;
  clock.from = Date.now();
  clock.end = clock.from + S.limit * 60000;
  $("#clock").hidden = false;
  clearInterval(clock.t);
  clock.t = setInterval(tick, 200);
  tick();
}
// 고를 시간은 적어도 1분 준다 (한 번만. 찍다가 시간이 끝난 경우는 언제나)
function extendClock() {
  if (clock.ext && !st.late) return;
  clock.ext = true;
  clock.end = Math.max(clock.end, Date.now() + 60000);
  clearInterval(clock.t);
  clock.t = setInterval(tick, 200);
  tick();
}
function stopClock() {
  clearInterval(clock.t);
  clock.end = 0;
  st.late = false;
  $("#clock").hidden = true;
}
let lastSec = -1;
function tick() {
  const left = Math.max(0, Math.ceil((clock.end - Date.now()) / 1000));
  const c = $("#clock");
  $("#clock b").textContent = left < 60 ? `${left}초` : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  c.classList.toggle("hurry", left < 60);
  c.classList.toggle("last", left <= 10);
  if (left !== lastSec && left <= 5 && left > 0 && !st.busy) beep(520, 0.09, 0.07);
  lastSec = left;
  if (left <= 60 && left > 5 && !clock.warned && st.scene === "shoot") {
    clock.warned = true;
    toast("이제 1분 남았어요");
  }
  if (left > 0 || st.busy || entering) return; // 숫자를 세는 중이면 그 컷까지는 찍고 끝낸다
  clearInterval(clock.t);
  timeUp();
}
function timeUp() {
  st.late = true;
  if (!$("#set").hidden) closeSet();
  if (st.scene === "pick") return finish();
  if (!st.shots.length) {
    resetToEnter();
    return toast("시간이 다 돼서 처음으로 돌아왔어요", 4000);
  }
  go("pick");
  toast("찍는 시간이 끝났어요. 1분 안에 골라 주세요", 4000);
}

/* ---------- 카메라 ---------- */
async function listCams() {
  try {
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
    const sel = $("#sCam");
    sel.replaceChildren(
      ...cams.map((d, i) => {
        const o = document.createElement("option");
        o.value = d.deviceId;
        o.textContent = d.label || `카메라 ${i + 1}`;
        return o;
      })
    );
    sel.value = S.camId || cams[0]?.deviceId || "";
  } catch {}
}
async function startCam() {
  $("#nocam").hidden = true;
  try {
    video.srcObject?.getTracks().forEach((t) => t.stop());
    const v = WEB ? { facingMode: st.back ? "environment" : "user", width: { ideal: 1280 }, height: { ideal: 960 } } : { width: { ideal: 1920 }, height: { ideal: 1080 } };
    if (S.camId) v.deviceId = { exact: S.camId };
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: v, audio: false });
    } catch (e) {
      if (S.camId && e.name === "OverconstrainedError") {
        S.camId = "";
        saveS();
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } } });
      } else throw e;
    }
    video.srcObject = stream;
    await video.play();
    st.src = video;
    if (WEB) S.mirror = !st.back;
    updateShoot();
    if (!WEB) listCams();
    else if (st.scene === "enter") resetToEnter(); // 허용을 누르기 전에 나갔으면 카메라를 다시 끈다
    else $("#btnFlip").hidden = !matchMedia("(pointer:coarse)").matches;
  } catch (e) {
    console.warn(e);
    $("#nocamMsg").textContent =
      WEB && e.name === "NotAllowedError" ? "카메라를 쓸 수 있게 허용해 주세요. 묻는 창이 안 뜨면 크롬이나 사파리로 열어 주세요." : WEB && e.name === "NotFoundError" ? "카메라를 찾지 못했어요." : e.name === "NotAllowedError" ? "카메라 사용이 막혀 있어요. 주소창 왼쪽 자물쇠에서 카메라를 '허용'으로 바꿔 주세요." : e.name === "NotFoundError" ? "웹캠이 연결돼 있지 않아요. USB 웹캠을 꽂고 다시 눌러 주세요." : `카메라를 켜지 못했어요 (${e.name || e.message})`;
    $("#nocam").hidden = false;
  }
}
$("#btnCam").onclick = startCam;
$("#btnFlip").onclick = () => {
  if (st.busy) return;
  st.back = !st.back;
  startCam();
};
$("#fileIn").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const img = new Image();
  img.src = URL.createObjectURL(f);
  await img.decode();
  st.src = img;
  updateShoot();
  $("#nocam").hidden = true;
};

/* ---------- 그리기 루프 ---------- */
let lastT = performance.now();
// 느린 PC에서는 필터 화면을 스스로 줄여 끊김을 막는다 (인쇄 칸 높이는 356px부터라 480도 충분)
const pace = { cap: 720, sum: 0, n: 0 };
function keepPace(dt) {
  pace.sum += dt;
  if (++pace.n < 45) return;
  const fps = pace.n / pace.sum;
  if (fps < 16 && pace.cap > 480) pace.cap = pace.cap === 720 ? 600 : 480;
  pace.sum = pace.n = 0;
}
const srcSize = (s) => (s === video ? [video.videoWidth, video.videoHeight] : [s.naturalWidth || s.width, s.naturalHeight || s.height]);
function loop(now) {
  requestAnimationFrame(loop);
  const real = (now - lastT) / 1000,
    dt = Math.min(0.1, real);
  lastT = now;
  const s = st.src;
  if (!s || !((st.scene === "enter" && !WEB) || st.scene === "shoot")) return;
  const [vw, vh] = srcSize(s);
  if (!vw) return;
  const A = st.scene === "enter" ? 572 / 396 : ASPECT;
  let crop;
  if (vw / vh > A) {
    const cw = (vh * A) / vw;
    crop = [(1 - cw) / 2, 0, cw, 1];
  } else {
    const ch = vw / A / vh;
    crop = [0, (1 - ch) / 2, 1, ch];
  }
  const f = st.filter;
  let H = Math.min(1080, Math.round(vh * crop[3]));
  if (st.scene === "enter") H = Math.min(H, 480);
  else if (f.magic) {
    H = Math.min(H, pace.cap);
    if (real < 1) keepPace(real);
  }
  const W = Math.round(H * A);
  gl.size(W, H);
  if (ovc.width !== W || ovc.height !== H) {
    ovc.width = W;
    ovc.height = H;
  }
  if (f.magic) magicFrame(s, f, crop, vw, vh, W, H, now, dt);
  else {
    let faces = [];
    if (f.face && st.face === "ready") {
      const raw = detect(s, now);
      if (raw) faces = smooth(toFaces(raw, crop, S.mirror, W, H));
    }
    const warps = f.warp ? faces.flatMap((x) => f.warp(x, W, H)) : [];
    gl.draw(s, { mode: MODES[f.mode], crop, mirror: S.mirror, time: now / 1000, warps });
    drawOverlay(og, f, faces, now / 1000, dt, W, H);
  }
  if (st.grab) {
    const c = el("canvas", { width: W, height: H });
    const g = c.getContext("2d");
    g.drawImage(glc, 0, 0);
    g.drawImage(ovc, 0, 0);
    st.grab(c);
    st.grab = null;
  }
}

/* ---------- 움직임에 반응하는 필터 한 장면 ----------
   느린 PC에서도 끊기지 않게, 인식은 한 장면에 하나씩 돌아가며 하고 걸린 시간만큼 쉬게 한다 */
const cur = document.createElement("canvas"),
  mini = document.createElement("canvas");
const mask = newMask();
const job = { hand: { last: 0, cost: 15 }, seg: { last: 0, cost: 15 }, face: { last: 0, cost: 15 } };
let mHands = [],
  mFaces = [],
  segFor = null;
function shot(g, s, crop, vw, vh, w, h) {
  g.save();
  if (S.mirror) g.translate(w, 0), g.scale(-1, 1);
  g.drawImage(s, crop[0] * vw, crop[1] * vh, crop[2] * vw, crop[3] * vh, 0, 0, w, h);
  g.restore();
}
function magicFrame(s, f, crop, vw, vh, W, H, now, dt) {
  if (cur.width !== W || cur.height !== H) {
    cur.width = W;
    cur.height = H;
    mini.height = 384;
    mini.width = Math.round((384 * W) / H);
    st.ms = {};
    segFor = null;
  }
  if (!f.need.hand) mHands = [];
  const todo = ["seg", "hand", "face"].filter((k) => f.need[k]);
  if (f.need.seg && segFor !== st.ms) job.seg.last = 0; // 필터를 막 골랐으면 몸부터
  const k = todo.filter((k) => now - job[k].last > job[k].cost * 1.3).sort((a, b) => job[a].last - job[b].last)[0];
  let fresh = false;
  const g = cur.getContext("2d");
  // 몸이나 얼굴을 오려 붙이는 필터는 '인식한 바로 그 장면'을 보여 줘야 테두리가 안 밀린다. 나머지는 매 장면 새로
  const live = !f.need.seg && (!f.need.face || f.live);
  if (live) shot(g, s, crop, vw, vh, W, H), (fresh = true);
  if (k) {
    const t0 = performance.now();
    if (k === "face") {
      if (!live) shot(g, s, crop, vw, vh, W, H), (fresh = true);
      const raw = detect(s, now);
      if (raw) mFaces = smooth(toFaces(raw, crop, S.mirror, W, H), 0.8);
    } else {
      const m = mini.getContext("2d");
      if (k === "seg") {
        shot(g, s, crop, vw, vh, W, H);
        m.drawImage(cur, 0, 0, mini.width, mini.height);
        fresh = findBody(mini, mask, segFor === st.ms ? 0.7 : 1);
        segFor = st.ms;
      } else {
        shot(m, s, crop, vw, vh, mini.width, mini.height);
        mHands = findHands(mini, W, H);
      }
    }
    job[k].cost += (performance.now() - t0 - job[k].cost) * 0.2;
    job[k].last = performance.now();
  }
  if (st.scene === "shoot") cue(mHands.length, mFaces.length);
  og.save();
  og.imageSmoothingQuality = "high";
  f.draw(og, { cur, W, H, t: now / 1000, dt, fresh, mask, hands: mHands, faces: f.need.face ? mFaces : [], alt: (mode) => (gl.draw(s, { mode: MODES[mode], crop, mirror: S.mirror, time: now / 1000, warps: [] }), glc) }, st.ms);
  og.restore();
}

/* ---------- 1. 찍기 ---------- */
const grabFrame = () => new Promise((r) => (st.grab = r));
function updateShoot() {
  const n = st.shots.length;
  $("#btnGo").disabled = st.busy || !st.src || n >= MAX;
  $("#btnPick").disabled = st.busy || n < MIN;
  const b = $("#btnSeries");
  b.classList.toggle("stop", st.busy);
  b.disabled = st.busy ? st.stop : !st.src || n >= MAX;
  if (st.busy) b.textContent = "그만";
  else b.replaceChildren("연달아", el("br"), `${Math.min(4, MAX - n)}장`);
  $("#taken").replaceChildren(
    ...Array.from({ length: MAX }, (_, i) => {
      const c = st.shots[i];
      if (!c) return el("span", { textContent: i + 1 });
      const d = el("button", { type: "button", disabled: st.busy }, copy(c, 164, 116));
      d.setAttribute("aria-label", `${i + 1}번 사진 지우기`);
      d.onclick = () => {
        st.shots.splice(i, 1);
        st.pick = [];
        updateShoot();
      };
      return d;
    })
  );
}
function pop(text) {
  const c = $("#count");
  c.textContent = text;
  c.classList.remove("pop");
  void c.offsetWidth;
  c.classList.add("pop");
}
async function shoot(times) {
  if (st.busy || !st.src || st.scene !== "shoot" || st.shots.length >= MAX) return;
  st.busy = true;
  st.stop = false;
  stage.classList.add("busy");
  duck(true);
  updateShoot();
  try {
    for (let i = 0; i < times && st.shots.length < MAX; i++) {
      for (let k = S.count; k > 0; k--) {
        pop(k);
        beep(k === 1 ? 1175 : 784);
        await sleep(1000);
        if (st.stop) return;
      }
      pop("찰칵!");
      const c = await grabFrame();
      shutter();
      const fl = $("#flash");
      fl.classList.remove("go");
      void fl.offsetWidth;
      fl.classList.add("go");
      st.shots.push(c);
      st.pick = [];
      updateShoot();
      await sleep(900);
      if (st.stop || (clock.end && Date.now() >= clock.end)) break;
    }
  } finally {
    $("#count").textContent = "";
    st.busy = st.stop = false;
    stage.classList.remove("busy");
    duck(false);
    updateShoot();
  }
  if (st.shots.length >= MAX) go("pick");
}
$("#btnGo").onclick = () => shoot(1);
$("#btnSeries").onclick = () => {
  if (!st.busy) return shoot(4);
  st.stop = true;
  updateShoot();
};
$("#btnPick").onclick = () => !st.busy && st.shots.length >= MIN && go("pick");

/* ---------- 2. 고르기 ---------- */
const info = () => ({ title: S.title, date: S.date });
const allFrames = () => [...FRAMES, ...(st.custom ? [CUSTOM] : [])].filter((f) => !f.only || f.only === st.mode);
function shrink(big, w) {
  const c = el("canvas", { width: w, height: Math.round((w * big.height) / big.width) });
  const g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(big, 0, 0, c.width, c.height);
  return c;
}
// 아직 안 고른 칸은 번호만
const blanks = [];
function blank(i) {
  if (!blanks[i]) {
    const c = el("canvas", { width: 504, height: 356 }),
      g = c.getContext("2d");
    g.fillStyle = "#fff3cd";
    g.fillRect(0, 0, 504, 356);
    g.fillStyle = "#e9c46a";
    g.font = '170px "Bagel Fat One"';
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(i + 1, 252, 188);
    blanks[i] = c;
  }
  return blanks[i];
}
function paint(frame, canvas) {
  const pics = st.pick.map((i) => st.shots[i]),
    L = layoutFor(st.mode, pics.length || MAX_PICK);
  const cells = pics.length ? fillCells(pics, L) : Array.from({ length: L.n }, (_, i) => blank(i));
  return compose(cells, { layout: L, frame, info: info(), overlay: frame === CUSTOM ? st.custom : null, cutGuide: S.guide, canvas });
}
function drawSheet() {
  const cv = paint(st.frame, $("#sheet"));
  $("#hungSheet").classList.toggle("wide", cv.width > cv.height);
  const n = st.pick.length;
  $("#pickT").replaceChildren(...(n ? [el("b", { textContent: `${n}장` }), n < MAX_PICK ? " 골랐어요. 네 장까지 고를 수 있어요" : " 다 골랐어요"] : ["사진을 누르면 종이에 들어가요. 네 장까지!"]));
  $("#btnSave").disabled = !n || st.saving;
  $("#btnMore").hidden = st.late || st.shots.length >= MAX || (!WEB && clock.end - Date.now() < 15000);
}
function renderShots() {
  $("#shots").replaceChildren(
    ...st.shots.map((c, i) => {
      const at = st.pick.indexOf(i);
      const b = el("button", { type: "button", className: "shot" }, copy(c, 460, Math.round(460 / ASPECT)), el("b", { textContent: at < 0 ? "" : at + 1 }));
      b.setAttribute("aria-pressed", at >= 0);
      b.setAttribute("aria-label", `${i + 1}번 사진`);
      b.onclick = () => togglePick(i);
      return b;
    })
  );
}
function togglePick(i) {
  if (st.saving || !st.shots[i]) return;
  const at = st.pick.indexOf(i);
  if (at >= 0) st.pick.splice(at, 1);
  else if (st.pick.length >= MAX_PICK) return toast("네 장을 다 골랐어요. 뺄 사진을 먼저 눌러 주세요");
  else st.pick.push(i);
  document.querySelectorAll("#shots .shot").forEach((b, k) => {
    const a = st.pick.indexOf(k);
    b.setAttribute("aria-pressed", a >= 0);
    b.lastChild.textContent = a < 0 ? "" : a + 1;
  });
  drawSheet();
  lazyMini();
}
function renderModes() {
  $("#modes").replaceChildren(
    ...Object.entries(MODES2).map(([id, m]) => {
      const b = el("button", { type: "button" }, m.name, el("small", { textContent: m.sub }));
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", id === st.mode);
      b.onclick = () => {
        if (st.saving) return;
        st.mode = id;
        if (st.frame.only && st.frame.only !== id) st.frame = FRAMES[0];
        renderModes();
        drawSheet();
        renderMini();
      };
      return b;
    })
  );
}
let miniT;
const lazyMini = () => {
  clearTimeout(miniT);
  miniT = setTimeout(renderMini, 260);
};
// 견본이 아니라 방금 찍은 내 사진으로 종이를 보여 준다
const tmp = document.createElement("canvas");
function renderMini() {
  if (st.scene !== "pick") return;
  const box = $("#miniFrames");
  const items = allFrames().map((fr) => {
    const b = el("button", { type: "button", _w: stage.classList.contains("tall") ? 140 : 98, _f: fr }, shrink(paint(fr, tmp), 210), el("span", { textContent: fr.name }));
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", fr === st.frame);
    b.setAttribute("aria-label", fr.name);
    b.onclick = () => pickFrame(fr);
    return b;
  });
  hang(box, items, { sag: 16, from: 0.02, to: 0.95 });
}
function pickFrame(fr) {
  if (st.saving) return;
  st.frame = fr;
  for (const b of document.querySelectorAll("#miniFrames .item")) b.setAttribute("aria-checked", b._f === fr);
  drawSheet();
}
$("#btnMore").onclick = () => !st.saving && !st.late && go("shoot");

let doneT;
async function finish() {
  if (st.saving || st.scene !== "pick") return;
  if (!st.pick.length) {
    if (!st.late) return;
    st.pick = st.shots.slice(0, MAX_PICK).map((_, i) => i); // 시간이 다 됐는데 안 골랐으면 앞에서부터
  }
  st.saving = true;
  $("#btnSave").disabled = true;
  try {
    drawSheet();
    const sheet = $("#sheet");
    const blob = await png300(WEB ? sheet : forPrint(sheet)) /* 눕히는 건 인쇄할 때만 */;
    const d = new Date(),
      p2 = (v, n = 2) => String(v).padStart(n, "0");
    const name = `4cut_${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}${p2(d.getMilliseconds(), 3)}.png`;
    let note = "";
    if (WEB) {
      st.out = new File([blob], name.replace("4cut", "sticker"), { type: "image/png" });
      $("#doneImg").src = URL.createObjectURL(st.out);
      $("#btnShare").hidden = !canShare();
    } else if (hub.on) {
      if (await send(blob, name)) note = hub.ahead > 1 ? `앞에 ${hub.ahead - 1}장 있어요. 약 ${Math.ceil(hub.ahead * 1.3)}분 뒤에 걸려요` : "2분쯤 뒤에 걸려요";
    } else await saveBlob(blob, name);
    stopClock();
    const dp = $("#donePaper"),
      wide = sheet.width > sheet.height;
    dp.width = wide ? 1200 : 800;
    dp.height = wide ? 800 : 1200;
    dp.getContext("2d").drawImage(sheet, 0, 0, dp.width, dp.height);
    dp.parentNode.classList.toggle("wide", wide);
    $("#wait").textContent = note;
    st.shots = [];
    st.pick = []; // 찍은 원본은 바로 지운다 (걸린 사진은 입장 화면으로 갈 때 지움)
    chime();
    go("done");
    if (WEB) return;
    const bar = $("#doneBar");
    bar.classList.remove("run");
    void bar.offsetWidth;
    bar.style.setProperty("--d", "15s");
    bar.classList.add("run");
    clearTimeout(doneT);
    doneT = setTimeout(leave, 15000);
  } catch (e) {
    console.warn(e);
    toast(e?.code === "declined" ? "저장을 취소했어요" : "저장하지 못했어요. 다시 눌러 주세요 (" + (e.message || e.code || e) + ")", 5000);
  } finally {
    st.saving = false;
    $("#btnSave").disabled = false;
  }
}
$("#btnSave").onclick = finish;
function leave() {
  clearTimeout(doneT);
  if (st.scene === "done") withCurtain(resetToEnter);
}
$("#btnNext").onclick = $("#btnAgain").onclick = leave;
/* 공개용: 저장과 보내기. 아이폰은 공유 창의 '이미지 저장'이라야 사진첩에 들어간다 */
const canShare = () => {
  try {
    return matchMedia("(pointer:coarse)").matches && !!st.out && navigator.canShare({ files: [st.out] });
  } catch {
    return false;
  }
};
async function sharePic() {
  try {
    await navigator.share({ files: [st.out] });
  } catch (e) {
    if (e.name !== "AbortError") toast("안 열리면 사진을 꾹 눌러 저장해 주세요", 4000);
  }
}
$("#btnShare").onclick = sharePic;
$("#btnKeep").onclick = async () => {
  if (!st.out) return;
  if (IOS && canShare()) return sharePic();
  try {
    await saveBlob(st.out, st.out.name);
    toast("저장했어요. 사진첩이나 다운로드에서 찾아보세요", 4000);
  } catch (e) {
    if (e?.code !== "declined") toast("사진을 꾹 눌러 저장해 주세요", 4000);
  }
};

/* ---------- 중간 컴퓨터 ---------- */
function showHub() {
  const bad = hub.on && !hub.ok && (hub.msg || hub.waiting);
  $("#link").hidden = !bad;
  if (bad) $("#link").textContent = `${hub.msg || "연결 중"}${hub.waiting ? ` · 보낼 사진 ${hub.waiting}장 보관 중` : ""}`;
  $("#hubState").textContent = !hub.on ? "주소를 넣으면 켜져요" : hub.ok ? "연결됐어요" : hub.msg || "연결하는 중";
}
const applyHub = () => setHub({ url: S.hub, code: S.code, booth: S.booth }, showHub);

/* ---------- 운영 설정 ---------- */
function openSet() {
  if (WEB) return;
  $("#sShop").value = S.shop;
  $("#sTitle").value = S.title;
  $("#sDate").value = S.date;
  $("#sLimit").value = S.limit;
  $("#sCount").value = String(S.count);
  $("#sMirror").checked = S.mirror;
  $("#sGuide").checked = S.guide;
  $("#sHub").value = S.hub;
  $("#sCode").value = S.code;
  $("#sBooth").value = S.booth;
  $("#folderName").textContent = folderName() ? `지정됨: ${folderName()}` : "지정 안 함 → 다운로드 폴더에 저장";
  $("#btnFolder").disabled = !canPickFolder();
  showHub();
  listCams();
  $("#set").hidden = false;
}
function readHub() {
  S.hub = $("#sHub").value.trim();
  S.code = $("#sCode").value.trim();
  S.booth = $("#sBooth").value.trim() || DEF.booth;
}
$("#btnHub").onclick = async () => {
  readHub();
  saveS();
  $("#hubState").textContent = "연결하는 중";
  await applyHub();
  showHub();
};
function closeSet() {
  S.shop = $("#sShop").value.trim() || DEF.shop;
  letters($("#shopName"), S.shop);
  S.title = $("#sTitle").value.trim() || DEF.title;
  S.date = $("#sDate").value.trim();
  S.limit = Math.max(1, Math.min(30, parseFloat($("#sLimit").value) || 5));
  S.count = parseInt($("#sCount").value, 10) || 3;
  S.mirror = $("#sMirror").checked;
  S.guide = $("#sGuide").checked;
  readHub();
  const camSel = $("#sCam").value;
  const camChanged = camSel && camSel !== S.camId && st.src === video;
  S.camId = camSel;
  if (clock.end && !clock.ext) clock.end = clock.from + S.limit * 60000;
  saveS();
  applyHub();
  $("#set").hidden = true;
  if (st.scene === "pick") {
    renderMini();
    drawSheet();
  }
  if (camChanged) startCam();
}
$("#setForm").onsubmit = (e) => {
  e.preventDefault();
  closeSet();
};
let pressT;
for (const n of [$("#sign"), $("#title")]) {
  n.onpointerdown = () => (pressT = setTimeout(() => !st.busy && openSet(), 2000));
  ["pointerup", "pointerleave"].forEach((t) => n.addEventListener(t, () => clearTimeout(pressT)));
}
$("#btnFolder").onclick = async () => {
  try {
    await pickFolder();
    $("#folderName").textContent = `지정됨: ${folderName()}`;
  } catch (e) {
    if (e.name !== "AbortError") toast("폴더를 지정하지 못했어요");
  }
};
$("#btnFolderX").onclick = async () => {
  await forgetFolder();
  $("#folderName").textContent = "지정 안 함 → 다운로드 폴더에 저장";
};
$("#customIn").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const img = new Image();
  img.src = URL.createObjectURL(f);
  await img.decode();
  if (img.naturalWidth !== 1200 || img.naturalHeight !== 1800) toast(`크기가 ${img.naturalWidth}×${img.naturalHeight}이에요. 1200×1800에 맞춰 늘려서 씁니다`, 4000);
  st.custom = img;
  await kvSet("custom", f);
  toast("내 프레임을 불러왔어요. 고르기 화면 종이 맨 끝에 있어요");
};
$("#btnCustomX").onclick = async () => {
  st.custom = null;
  await kvSet("custom", undefined);
  if (st.frame === CUSTOM) st.frame = FRAMES[0];
};

/* ---------- 키보드 (발표용 리모컨의 '다음' 버튼 = PageDown 으로도 찍힌다) ---------- */
addEventListener("keydown", (e) => {
  if (e.target.closest?.("input,select,textarea")) return;
  if (!$("#set").hidden) {
    if (e.key === "Escape") closeSet();
    return;
  }
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
  const k = e.key.toLowerCase();
  const ok = e.key === " " || e.key === "Enter" || e.key === "PageDown";
  if (k === "s") return st.busy || st.saving || openSet();
  if (k === "m") return $("#bgm").click();
  if (k === "f") {
    try {
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    } catch {}
    return;
  }
  if (ok) e.preventDefault();
  if (entering) return;
  if (st.scene === "enter" && ok) enter();
  else if (st.scene === "shoot") {
    if (ok) shoot(1);
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const ids = ["soft", ...TABS[st.tab][1].filter((id) => usable(byId[id]))];
      const i = Math.max(0, ids.indexOf(st.filter.id));
      setFilter(byId[ids[(i + (e.key === "ArrowRight" ? 1 : ids.length - 1)) % ids.length]]);
    }
  } else if (st.scene === "pick") {
    if (/^[1-8]$/.test(k)) togglePick(+k - 1);
    if (e.key === "Enter") finish();
  } else if (st.scene === "done" && ok) leave();
});
// 마우스로 누른 버튼에 초점이 남으면 스페이스바가 그 버튼을 또 누른다 → 바로 뗀다
addEventListener("click", (e) => e.detail && e.target.closest?.("button")?.blur(), true);
// 새로고침·뒤로가기 같은 걸로 찍던 사진을 잃지 않게
addEventListener("contextmenu", (e) => e.target.id !== "doneImg" && e.preventDefault());
addEventListener("beforeunload", (e) => (st.shots.length ? e.preventDefault() : 0));

/* ---------- 시작 ---------- */
// 공개용은 손·몸 인식 파일을 '몸으로'를 열 때 받는다 (휴대폰 데이터 아끼기)
let bodyOn = false;
function needBody() {
  if (bodyOn) return;
  bodyOn = true;
  loadBody(() => {
    if (st.scene === "shoot") renderFilters();
  });
}
function webTexts() {
  $("#step3").textContent = "저장하기";
  $("#promise").innerHTML = "사진은 어디에도 <br>안 보내요. <br>내 기기에만 남아요.";
  $("#sEnter .window>figcaption").textContent = `움직이는 필터 ${ALL.length}가지`;
  $("#demo").hidden = false;
  $("#doneImg").hidden = $("#webDone").hidden = false;
  $("#donePaper").hidden = $("#printDone").hidden = true;
  $("#steps li:last-child").textContent = "저장하기";
}
let gl;
async function boot() {
  try {
    gl = new FilterGL(glc);
  } catch (e) {
    $("#nocamMsg").textContent = "이 컴퓨터에서는 화면 효과(WebGL)를 쓸 수 없어요. 크롬이나 엣지 최신 버전으로 열어 주세요.";
    $("#nocam").hidden = false;
    return;
  }
  letters($("#shopName"), S.shop);
  showMusic();
  setMusic(S.bgm);
  addEventListener("pointerdown", () => S.bgm && startMusic(), { once: true, capture: true });
  addEventListener("keydown", () => S.bgm && startMusic(), { once: true, capture: true });
  await Promise.all(FRAME_FONTS.map((f) => document.fonts.load(f, "가A1"))).catch(() => {});
  if (WEB) webTexts(), $("#slotShoot").append(cam);
  buildEnter();
  // 필터 견본은 쉬는 틈에 하나씩 미리 그려 둔다
  const warm = [...ALL];
  const w1 = setInterval(() => {
    const id = warm.shift();
    if (!id) return clearInterval(w1);
    thumb(id);
  }, 120);
  requestAnimationFrame(loop);
  go("enter");
  applyHub();

  loadFace((s) => {
    st.face = s;
    if (st.scene === "shoot") renderFilters();
    if (st.scene === "enter") startAttract();
  }).catch(() => {});

  if (window.claude?.use) window.claude.use("downloads").then((d) => d && useArtifactDownloads(d)).catch(() => {});
  if (WEB) return;
  restoreFolder();
  needBody();
  const cf = await kvGet("custom");
  if (cf) {
    const img = new Image();
    img.src = URL.createObjectURL(cf);
    try {
      await img.decode();
      st.custom = img;
    } catch {}
  }
  if (location.search.includes("demo")) {
    $("#nocamMsg").textContent = "미리보기예요. 카메라를 켜거나 사진 파일을 골라 보세요";
    $("#nocam").hidden = false;
  } else startCam();
}
boot();
