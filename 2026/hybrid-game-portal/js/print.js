/* 관리자 → 인쇄물 (10차, 간단 운영): 도장판 앞·뒷면, 학번 체크판(1·2·3학년), 큰 안내판 4장
   자리 번호표·문 카드·도우미 카드·준비 가이드는 '운영 안내' 사이트로 옮겼다 (종이 대신 화면)
   인쇄할 때는 미리보기만 따로 떼어 내 A4 그대로 찍는다 */
import { $, $$, esc, icon, LOGO_MARK, STAMP } from "./lib.js";

const SITE = "thfk-shell.github.io/project-showcase/2026/hybrid-game-portal";
const GIFTS = () => Object.keys(STAMP.prizes).map((k) => `${k}칸 ${STAMP.prizes[k]}`).join(" · ");
const KINDS = [
  ["front", "도장판 앞면", "stamp", `${STAMP.cells}칸 도장판 · ${Object.keys(STAMP.prizes).join("·")}칸에 선물 · A4 한 장에 6개 (105×99mm)`],
  ["back", "도장판 뒷면", "grid", "게임 목록 + 포털 QR · 앞면 뒤에 양면 인쇄 (모든 칸이 같아서 뒤집는 방향 상관없음)"],
  ["check", "학번 체크판 (1·2·3학년)", "list", "학년마다 A4 한 장 · 가로 1~10반, 세로 1~25번 · 도장을 찍을 때마다 그 칸에 바(｜) 하나"],
  ["signs", "큰 안내판 4장", "flag", "뒷문 · 앞문 · 사진관 · 플스 · 책상이나 벽에 붙이는 A4 안내판"]
];
const SIGNS = [
  { k: "뒷문", t: "여기서 시작해요", ic: "door", c: "#6d4aff", steps: [
    ["학번을 말하고 도장 받기", "도장판이 없으면 새로 받아요"],
    ["아무 빈자리에 앉기", "도우미가 빈자리를 알려 줘요"],
    ["학번 · 이름 · 입장 코드", "입장 코드는 앞쪽 TV에 크게 떠요"],
    ["게임 한 판 + 별점", "다 하면 앞문으로 나가요"]] },
  { k: "앞문", t: "도장판을 보여 주세요", ic: "gift", c: "#e2507a", steps: [
    ["방금 찍은 도장판 보여 주기", "도장 수에 맞춰 선물을 드려요"],
    ["1칸 · 3칸 → 간식", "처음 온 날도 바로 간식!"],
    ["5칸 → 키캡", "키캡이 다 떨어지면 더 좋은 간식"],
    ["한 판 더?", "뒷문 줄에 다시 서 주세요"]] },
  { k: "사진관", t: "네 컷 스티커 사진", ic: "camera", c: "#0e9f8e", steps: [
    ["25 · 26번 자리 (뒤쪽)", "학번·이름을 넣고 시작"],
    ["4초마다 찰칵, 10번", "포즈를 빨리빨리 바꿔요"],
    ["마음에 드는 4장 고르기", "AI가 그림처럼 바꿔서 인쇄해요"],
    ["복도 줄에서 찾아가기", "화면에 뜬 찾기 번호를 기억해요"]] },
  { k: "플스", t: "기다리는 동안 한 판!", ic: "pad", c: "#f08a24", steps: [
    ["자리를 기다리는 사람만", "자리가 나면 바로 컴퓨터로"],
    ["한 번에 3분", "길어도 4분이면 다음 사람에게"],
    ["포털 게임 한 판 하고 오면", "플스 한 판 더!"],
    ["소리는 작게", "옆 사람 게임에 방해되지 않게"]] }
];

export function printTab(box, C) {
  const games = (C.ctx.games ? C.ctx.games() : []).filter((g) => !g.isTest).sort((a, b) => a.title.localeCompare(b.title, "ko"));
  const st = { kind: "front" };
  box.innerHTML = `<div class="ad-grid print-grid">
    <section class="card panel"><h2>${icon("print")}무엇을 인쇄할까요</h2>
      <div class="pk-list" role="radiogroup" aria-label="인쇄물 종류">${KINDS.map(([k, l, ic, d]) => `<label class="pk"><input type="radio" name="pk" value="${k}" ${k === st.kind ? "checked" : ""}><span>${icon(ic)}<b>${l}</b><small>${d}</small></span></label>`).join("")}</div>
      <div class="row-acts"><button class="btn primary" data-print>${icon("print")}인쇄하기</button></div>
      <p class="mini-hint">인쇄 창에서 <b>용지 A4 · 배율 100%(실제 크기) · 여백 없음</b>으로 해 주세요. 도장판은 양면 인쇄하거나 앞·뒷면을 따로 뽑아 붙여요. 학번 체크판은 집게판에 세 장을 끼워 뒷문에서 써요. 게임 목록은 지금 공개 중인 게임 ${games.length}개예요.</p></section>
    <section class="card panel"><h2>${icon("eye")}미리보기 <small data-pcount></small></h2><div class="print-prev"><div class="print-area" data-area></div></div></section></div>`;
  const area = $("[data-area]", box);
  const draw = () => {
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
  if (st.kind === "check") return [1, 2, 3].map(checkPage);
  return SIGNS.map(signPage);
}

function front() {
  const cell = (k) => {
    const p = STAMP.prizes[k], cap = k === STAMP.cells;
    return `<li class="sc${p ? " gift" : ""}${cap ? " cap" : ""}"><span class="sc-o"><b>${k}</b></span>${p ? `<small>${esc(p)}</small>` : "<small></small>"}</li>`;
  };
  return `<div class="pc stamp-front">
    <header class="pc-h">${LOGO_MARK}<span><b>게임 포털 도장판</b><small>2026 숭신여고 하이브리드 동아리 발표회</small></span></header>
    <ol class="sc-grid">${Array.from({ length: STAMP.cells }, (_, i) => cell(i + 1)).join("")}</ol>
    <ol class="sf-flow"><li>${icon("stamp")}<span><b>뒷문</b>도장 받기</span></li><li>${icon("pad")}<span><b>빈자리</b>게임 한 판</span></li><li>${icon("gift")}<span><b>앞문</b>보여 주고 선물</span></li></ol>
    <p class="pc-rule"><b>들어올 때마다 도장 하나!</b> 나갈 때 앞문에서 이 도장판을 보여 주세요.</p>
    <p class="pc-fine">${esc(STAMP.keycapNote)}</p></div>`;
}
function back(games) {
  const list = games.slice(0, 24);
  return `<div class="pc stamp-back">
    <header class="pc-h">${icon("pad")}<span><b>오늘의 게임 ${games.length}개</b><small>부원들이 AI와 함께 직접 만들었어요</small></span></header>
    <ol class="gl${list.length > 12 ? " two" : ""}">${list.map((g) => `<li><span>${esc(g.title)}</span>${g.devName ? `<small>${esc(g.devName)}</small>` : ""}</li>`).join("") || "<li><span>게임 목록은 공개 후에 채워져요</span></li>"}</ol>
    <div class="pc-qr"><img src="assets/qr.png" alt="" width="96" height="96"><span><b>집에서도 해 보세요</b><small>${esc(SITE)}</small></span></div></div>`;
}
/* 학번 체크판: 학번 = 학년(1) + 반(2) + 번호(2). 칸 모서리에 학번을 옅게 적어 두어 찾기 쉽게 */
function checkPage(gr) {
  const pad = (n) => String(n).padStart(2, "0");
  const cls = Array.from({ length: 10 }, (_, i) => i + 1);
  const rows = Array.from({ length: 25 }, (_, i) => i + 1).map((no) => `<tr><th class="ck-no num">${no}번</th>${cls.map((c) => `<td><span class="num">${gr}${pad(c)}${pad(no)}</span></td>`).join("")}</tr>`).join("");
  return `<div class="sheet full"><div class="ck">
    <header class="ck-h"><span class="ck-gr num">${gr}<small>학년</small></span><div><b>학번 체크판</b><small>도장을 찍을 때마다 그 학생 칸에 바(｜) 하나 · 다섯 번째면 가로로 그어요 · 예) 3학년 6반 4번 = <span class="num">30604</span></small></div>${LOGO_MARK}</header>
    <table class="ck-t"><thead><tr><th></th>${cls.map((c) => `<th class="num">${c}반</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>
    <p class="ck-foot">26번 이상 · 선생님은 뒷면 빈 곳에 학번(또는 '선생님')을 적고 표시해요 · 이 종이는 부원만 보고, 끝나면 기획자에게 돌려줘요</p>
  </div></div>`;
}
function signPage(s) {
  return `<div class="sheet full"><div class="sg" style="--sg:${s.c}">
    <header class="sg-h"><span class="sg-k">${icon(s.ic)}${esc(s.k)}</span><b>${esc(s.t)}</b></header>
    <ol class="sg-steps">${s.steps.map(([a, b], i) => `<li><span class="sg-n num">${i + 1}</span><div><b>${esc(a)}</b><small>${esc(b)}</small></div></li>`).join("")}</ol>
    <footer class="sg-f">${LOGO_MARK}<span>하이브리드 게임 포털 · 2026 동아리 발표회</span></footer>
  </div></div>`;
}
