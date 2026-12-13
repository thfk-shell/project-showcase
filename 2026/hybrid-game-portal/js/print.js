/* 관리자 → 인쇄물: 도장판 앞·뒷면, 자리 번호표, 역할 카드 (A4 한 장에 여러 개, 잘라서 씀)
   인쇄할 때는 미리보기만 따로 떼어 내 A4 그대로 찍는다 */
import { $, $$, esc, icon, LOGO_MARK, SEAT, STAMP, DEFAULT_RULES } from "./lib.js";

const SITE = "thfk-shell.github.io/project-showcase/2026/hybrid-game-portal";
const KINDS = [
  ["front", "도장판 앞면", "stamp", "11칸 도장판 · 1칸은 입장 선물로 미리 찍힘 · A4 한 장에 6개 (105×99mm)"],
  ["back", "도장판 뒷면", "grid", "게임 목록 + 포털 QR · 앞면 뒤에 양면 인쇄 (모든 칸이 같아서 뒤집는 방향 상관없음)"],
  ["seats", "자리 번호표", "seat", "PC 모니터 위에 붙이는 번호 · A4 한 장에 6개"],
  ["roles", "역할 카드", "users", "뒷문 · 앞문 · 컴퓨터실 도우미 · 총괄 · A4 한 장에 4개 (A6)"]
];
const ROLES = [
  { k: "뒷문 · 자리 안내", n: "2명", ic: "seat", steps: [
    "줄 선 사람에게 <b>“몇 명이 같이 왔어요?”</b> → 운영 화면 <b>좌석·대기</b>에서 그 숫자를 눌러요.",
    "처음 온 사람에게 <b>도장판</b>과 <b>입장 선물 간식</b>을 줘요. (1칸은 미리 찍혀 있어요)",
    "차례가 오면 <b>자리 안내</b> → 추천 자리를 확인하고 눌러요. 바꾸고 싶으면 빈자리를 눌러요.",
    "<b>“N번 자리로 가세요. 학번·이름·입장 코드를 넣고, 한 판 하고 별점까지 남기면 끝!”</b>"
  ], tip: "1명은 통로 옆 1인석, 2명은 가운데 짝 자리, 3~4명은 한 줄로 추천돼요." },
  { k: "앞문 · 도장·선물", n: "2명", ic: "stamp", steps: [
    "<b>“몇 번 자리였어요?”</b> → 운영 화면 <b>앞문</b>에서 그 자리와 게임을 확인해요.",
    "도장판에 도장을 찍고 <b>도장 줌</b>을 눌러요. 게임 한 판 = 도장 하나.",
    "방금 찍은 칸이 <b>3·7·9칸이면 간식, 5칸이면 더 좋은 간식</b>을 줘요.",
    "<b>11칸</b>을 다 채우면 <b>키캡 1개 드림</b>을 눌러요. 전광판에 축하 화면이 떠요.",
    "<b>“다른 게임도 하고 싶으면 뒷문 줄에 다시 서 주세요!”</b>"
  ], tip: "키캡이 다 떨어지면 11칸은 더 좋은 간식으로 줘요. 랭킹 추가 간식도 앞문 탭에 올라와요." },
  { k: "컴퓨터실 도우미", n: "2~3명", ic: "pad", steps: [
    "자리를 돌며 입장을 못 하는 학생을 도와요. 입장 코드는 <b>TV 위쪽</b>에 있어요.",
    "게임이 멈추면 오른쪽 위 <b>처음 화면으로</b>를 누르고, 다시 입장해서 다른 게임을 하게 해요.",
    "운영 화면에서 <b>주황 테두리</b> 자리는 10분 넘게 사용 중인 자리예요. 가서 확인해요.",
    "다 한 학생은 <b>별점을 남기고</b> 앞문으로 가게 안내해요."
  ], tip: "학생 개인 정보(학번·이름)는 화면에 보여 주거나 말로 묻지 않아요." },
  { k: "총괄 · 전광판", n: "기획자", ic: "tv", steps: [
    "30분 전: 운영 화면 <b>준비 점검</b>의 점검표를 모두 체크해요.",
    "TV에 <b>랭킹 전광판</b>을 띄우고 전체 화면, <b>시험 축하 화면</b>으로 연결을 확인해요.",
    "<b>키캡 수</b>와 <b>띠 문구</b>를 넣어요. 남은 수는 앞문에서 줄 때마다 저절로 줄어요.",
    "인터넷이 끊기면 화면 아래 알림이 떠요. 연결되면 기록은 이어서 저장돼요."
  ], tip: "문제가 생기면 혼자 고치지 말고 선생님께 먼저 알려요." }
];

export function printTab(box, C) {
  const games = (C.ctx.games ? C.ctx.games() : []).filter((g) => !g.isTest).sort((a, b) => a.title.localeCompare(b.title, "ko"));
  const st = { kind: "front", walls: false };
  box.innerHTML = `<div class="ad-grid print-grid">
    <section class="card panel"><h2>${icon("print")}무엇을 인쇄할까요</h2>
      <div class="pk-list" role="radiogroup" aria-label="인쇄물 종류">${KINDS.map(([k, l, ic, d]) => `<label class="pk"><input type="radio" name="pk" value="${k}" ${k === st.kind ? "checked" : ""}><span>${icon(ic)}<b>${l}</b><small>${d}</small></span></label>`).join("")}</div>
      <label class="switch-row" data-wallopt hidden><input type="checkbox" name="walls"><span><b>벽 쪽 자리도 만들기</b><small>보통은 ${SEAT.wall.join("·")}번을 안 써서 빼요.</small></span></label>
      <div class="row-acts"><button class="btn primary" data-print>${icon("print")}인쇄하기</button></div>
      <p class="mini-hint">인쇄 창에서 <b>용지 A4 · 배율 100%(실제 크기) · 여백 없음</b>으로 해 주세요. 도장판은 양면 인쇄하거나 앞·뒷면을 따로 뽑아 붙여요. 게임 목록은 지금 공개 중인 게임 ${games.length}개예요.</p></section>
    <section class="card panel"><h2>${icon("eye")}미리보기 <small data-pcount></small></h2><div class="print-prev"><div class="print-area" data-area></div></div></section></div>`;
  const area = $("[data-area]", box);
  const draw = () => {
    $("[data-wallopt]", box).hidden = st.kind !== "seats";
    const pages = build(st, games);
    area.innerHTML = pages.join("");
    $("[data-pcount]", box).textContent = `A4 ${pages.length}장`;
    fit();
  };
  const fit = () => {
    const prev = $(".print-prev", box); if (!prev) return;
    const w = prev.clientWidth, s = Math.min(1, w / 794); // A4 너비 210mm ≈ 794px
    area.style.setProperty("--ps", s.toFixed(3));
    prev.style.height = Math.ceil(area.scrollHeight * s) + "px";
  };
  box.addEventListener("change", (e) => {
    if (e.target.name === "pk") { st.kind = e.target.value; draw(); }
    if (e.target.name === "walls") { st.walls = e.target.checked; draw(); }
  });
  $("[data-print]", box).addEventListener("click", () => {
    const root = document.createElement("div");
    root.className = "print-root"; root.innerHTML = area.innerHTML;
    document.body.appendChild(root); document.documentElement.classList.add("print-mode");
    const done = () => { root.remove(); document.documentElement.classList.remove("print-mode"); removeEventListener("afterprint", done); };
    addEventListener("afterprint", done);
    const imgs = $$("img", root);
    Promise.all(imgs.map((im) => im.complete ? 1 : new Promise((r) => { im.onload = im.onerror = r; }))).then(() => { window.print(); setTimeout(() => { if (root.isConnected && !matchMedia("print").matches) done(); }, 1500); });
  });
  addEventListener("resize", fit);
  C.S.unmount = () => removeEventListener("resize", fit);
  C.S.unmountFor = "admin/print";
  draw();
}

function sheet(cells, cls) { return `<div class="sheet ${cls}">${cells.join("")}</div>`; }
function chunk(arr, n) { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out.length ? out : [[]]; }

function build(st, games) {
  if (st.kind === "front") return [sheet(Array.from({ length: 6 }, front), "six")];
  if (st.kind === "back") return [sheet(Array.from({ length: 6 }, () => back(games)), "six")];
  if (st.kind === "seats") {
    const ns = Array.from({ length: SEAT.count }, (_, i) => i + 1).filter((n) => st.walls || !SEAT.wall.includes(n));
    return chunk(ns, 6).map((g) => sheet(g.map(seatCard).concat(Array.from({ length: 6 - g.length }, () => `<div class="pc blank"></div>`)), "six"));
  }
  return [sheet(ROLES.map(roleCard), "four")];
}

function front() {
  const cell = (k) => {
    const p = STAMP.prizes[k], first = k === 1, cap = k === STAMP.cells;
    return `<li class="sc${p ? " gift" : ""}${first ? " filled" : ""}${cap ? " cap" : ""}"><span class="sc-o"><b>${first ? icon("check") : k}</b></span>${p ? `<small>${esc(p)}</small>` : "<small></small>"}</li>`;
  };
  return `<div class="pc stamp-front">
    <header class="pc-h">${LOGO_MARK}<span><b>게임 포털 도장판</b><small>2026 숭신여고 하이브리드 동아리 발표회</small></span></header>
    <ol class="sc-grid">${Array.from({ length: STAMP.cells }, (_, i) => cell(i + 1)).join("")}</ol>
    <p class="pc-rule"><b>게임 한 판 = 도장 하나!</b> 별점까지 남기고 앞문에서 자리 번호를 말해 주세요.</p>
    <p class="pc-fine">${esc(STAMP.keycapNote)}</p></div>`;
}
function back(games) {
  const list = games.slice(0, 24);
  return `<div class="pc stamp-back">
    <header class="pc-h">${icon("pad")}<span><b>오늘의 게임 ${games.length}개</b><small>부원들이 AI와 함께 직접 만들었어요</small></span></header>
    <ol class="gl${list.length > 12 ? " two" : ""}">${list.map((g) => `<li><span>${esc(g.title)}</span>${g.devName ? `<small>${esc(g.devName)}</small>` : ""}</li>`).join("") || "<li><span>게임 목록은 공개 후에 채워져요</span></li>"}</ol>
    <div class="pc-qr"><img src="assets/qr.png" alt="" width="96" height="96"><span><b>집에서도 해 보세요</b><small>${esc(SITE)}</small></span></div></div>`;
}
function seatCard(n) {
  return `<div class="pc seat-card"><span class="sn num">${n}</span><span class="sl">번 자리</span>
    <p>다 하면 <b>별점</b>을 남기고, 앞문에서 <b>“${n}번”</b>이라고 말해 주세요.</p>
    <small>${LOGO_MARK}하이브리드 게임 포털</small></div>`;
}
function roleCard(r) {
  return `<div class="pc role-card"><header class="pc-h">${icon(r.ic)}<span><b>${esc(r.k)}</b><small>${esc(r.n)}</small></span></header>
    <ol class="rs">${r.steps.map((s) => `<li>${s}</li>`).join("")}</ol>
    <p class="pc-fine">${icon("info")}${esc(r.tip)}</p>
    <p class="pc-rules">${DEFAULT_RULES.split("\n").map(esc).join(" · ")}</p></div>`;
}
