/* 관리자 → 인쇄물: 도장판 앞·뒷면, 자리 번호표, 문 카드, 도우미 카드, 당일 준비 가이드 (A4 한 장에 여러 개, 잘라서 씀)
   인쇄할 때는 미리보기만 따로 떼어 내 A4 그대로 찍는다 */
import { $, $$, esc, icon, LOGO_MARK, SEAT, STAMP, seatZone, zoneSeats } from "./lib.js";
const PRIZES = () => Object.keys(STAMP.prizes).filter((k) => k > 1).map((k) => `${k}칸 ${STAMP.prizes[k]}`).join(" · ");

const SITE = "thfk-shell.github.io/project-showcase/2026/hybrid-game-portal";
const KINDS = [
  ["front", "도장판 앞면", "stamp", `${STAMP.cells}칸 도장판 · 1칸은 입장 선물로 미리 찍힘 · A4 한 장에 6개 (105×99mm)`],
  ["back", "도장판 뒷면", "grid", "게임 목록 + 포털 QR · 앞면 뒤에 양면 인쇄 (모든 칸이 같아서 뒤집는 방향 상관없음)"],
  ["seats", "자리 번호표", "seat", "PC 모니터 위에 붙이는 번호 · A4 한 장에 6개"],
  ["doors", "문 카드 (뒷문 · 앞문 1·2·3번 줄)", "users", "운영 기기 옆 책상에 붙여 두는 큰 카드 · 순서대로 말할 문장 + '이럴 땐' · A4 2장 (4개)"],
  ["helper", "컴퓨터실 도우미 카드", "pad", "'만약 ~라면 → 이렇게' 카드 · 도우미 한 명에 한 장씩 · A4 한 장에 4개"],
  ["guide", "당일 준비 가이드 (1시간)", "list", "2학년이 1학년과 함께 따라 하는 준비 순서 · 좌석 PC·태블릿·TV 설정 방법 · A4 2장"]
];
// 문 카드: 왼쪽은 순서대로(말할 문장은 말풍선), 오른쪽은 '이럴 땐'
const DOORS = [
  { k: "뒷문 · 자리 안내", ic: "seat", where: "뒷문 기기 옆 · 2명 (자리 안내 1 · 도장판·입장 선물 1)", steps: [
    ["인사하고 사람 수 묻기", "안녕하세요! 몇 명이 같이 왔어요?", "운영 화면 <b>좌석·대기</b>에서 그 숫자를 눌러 줄에 넣어요."],
    ["처음 왔는지 확인", "도장판 있어요?", "없으면 <b>도장판 + 입장 선물 간식</b>을 줘요. 1칸은 이미 찍혀 있어요."],
    ["차례가 오면 자리 안내", "", "<b>자리 안내</b> → 추천 자리를 확인하고 눌러요. 바꾸려면 빈자리를 눌러요."],
    ["자리로 보내기", "N번 자리에 앉아서 학번·이름, TV에 보이는 입장 코드를 넣어 주세요. 한 판 하고 별점까지 남기면 앞문에서 도장을 받아요!", ""]
  ], ifs: [
    ["“게임 여러 개 하고 싶어요”", "“한 번 앉으면 게임 하나예요. 앞문에서 도장 받고 다시 줄 서 주세요!”"],
    ["빈자리가 없어요", "“금방 자리가 나요. 잠시만 기다려 주세요!” 줄 순서대로 불러요."],
    ["친구랑 붙어 앉고 싶어요", "같이 온 사람 수로 넣으면 붙은 자리를 추천해 줘요."],
    ["선생님이 오셨어요", "“학번 칸에 선생님 번호를, 입장 코드는 TV 코드를 넣으시면 돼요.” 선생님 번호는 기획자에게 받아 둬요."],
    ["화면이 멈췄어요", "새로 고침(F5). 그래도 안 되면 기획자를 불러요."]
  ] },
  { k: "앞문 · 도장 · 선물", ic: "stamp", zone: 0, where: "", steps: [
    ["자리 번호 묻기", "몇 번 자리였어요?", "<b>앞문</b> 화면에서 그 번호를 눌러요 (<b>내 줄 자리만</b> 보여요)."],
    ["도장 찍기", "", "화면의 <b>‘도장판 N칸째’</b>에 도장을 찍고 <b>도장 줌</b>을 눌러요. 게임 한 판 = 도장 하나."],
    ["선물 주기", "", "<b>3칸 간식</b>은 내 줄에 나눠 둔 것에서. <b>" + STAMP.cells + "칸</b>이면 화면대로: '키캡 있음' → <b>기획자에게</b> 보내요 · '키캡 없음' → <b>더 좋은 간식</b>."],
    ["마무리 인사", "다른 게임도 하고 싶으면 뒷문 줄에 다시 서 주세요!", ""]
  ], ifs: [
    ["“게임 2개 했어요”", "“게임은 한 번에 하나만 할 수 있어요. 도장은 기록이 남은 판만큼 찍어 드릴게요.”"],
    ["목록에 자리가 없어요", "“별점까지 남겨야 기록이 와요. 자리로 돌아가서 별점을 남겨 주세요.”"],
    ["자리 번호를 모르거나 다른 줄이래요", "<b>학번·이름으로 찾기</b>에 넣어요. 모든 줄 기록이 보여요 (학번·이름은 화면에 안 보여요)."],
    ["도장판을 잃어버렸어요", "새 도장판에 화면의 ‘몇 칸째’만큼 찍어 줘요."],
    ["키캡이 다 떨어졌어요", STAMP.keycapNote]
  ] }
];
// 컴퓨터실 도우미: 순서가 없으니 '만약 ~라면 → 이렇게'
const HELP_IFS = [
  ["입장 코드가 틀렸대요", "TV 위쪽 코드를 다시 보고 넣게 해요. 2분마다 바뀌지만 바뀐 뒤 1분은 전 코드도 돼요. 학번·이름은 그대로 남아 있어요."],
  ["학번·이름을 잘못 넣었대요", "오른쪽 위 <b>처음 화면으로</b> → 다시 입장해요."],
  ["게임이 멈췄거나 이상해요", "위쪽 <b>나가기</b> → 별점 화면으로 가요. 그래도 이상하면 기획자를 불러요."],
  ["게임 방법을 몰라요", "나가기 전에 게임 소개 화면의 <b>플레이 방법</b>을 같이 읽어 줘요. 대신 해 주지는 않아요."],
  ["다 했는데 앉아 있어요", "“별점까지 남기면 앞문에서 도장 받아요!”"],
  ["벽 쪽 자리에 드나들어요", "벽 쪽(1·6·7·12·13·18·19·24번)은 통로가 없어요. 옆 사람에게 양해를 구하고 천천히 지나가게 도와줘요."],
  ["다른 게임도 하고 싶대요", "“앞문에서 도장 받고 뒷문 줄에 다시 서 주세요!”"],
  ["화면이 하얗거나 인터넷 오류", "F5로 새로 고침. 계속되면 기획자를 불러요."],
  ["장난치거나 시끄러워요", "부드럽게 한 번 말하고, 계속되면 선생님께 알려요."]
];
// 당일 준비 1시간: [시간, 제목, 누가, 할 일[]]
const GUIDE = [
  ["0:00", "모이기 · 역할 나누기", "모두 (10분)", [
    "팀장을 따라 4팀으로 모여요: <b>컴퓨터조작팀</b> · <b>시설물관리팀</b> · <b>인쇄물팀</b> · <b>전자기기관리팀</b> · <b>TV</b>(기획자)",
    "문 카드는 뒷문·앞문 맡은 사람에게, <b>도우미 카드는 도우미 한 명에 한 장</b>씩 나눠 줘요.",
    "기획자에게 코드를 받아요: 컴퓨터조작팀은 <b>자리 설정 코드</b>, 전자기기관리팀은 <b>뒷문·앞문 1·2·3번 줄 코드</b>. (학생에게는 알려 주지 않아요)"]],
  ["0:10", "설치", "팀별로 동시에 (25분)", [
    "<b>인쇄물팀</b>: 코팅한 자리 번호표 <b>1~24번</b>을 모니터 위에 먼저 붙여요. 그다음 문 카드·도우미 카드를 나눠요.",
    "<b>컴퓨터조작팀</b>: 뒷면 '좌석 PC'대로 <b>24대 모두</b>(한 사람 4대) 자리 번호를 넣고, 한 번씩 입장해 봐요.",
    "<b>전자기기관리팀</b>: 운영 기기 4대 설정(뒷면) → 뒷문 기기 <b>좌석·대기</b>에서 <b>좌석 24개 만들기</b>를 한 번 눌러요.",
    "<b>시설물관리팀</b>: 도장판·입장 선물은 뒷문에, 도장·인주·간식(1타임 분량)은 앞문 1·2·3번 줄에 나눠 놓아요. 나머지 간식과 키캡은 기획자가 보관해요.",
    "<b>TV</b>: 관리자 계정 컴퓨터로 <b>랭킹 전광판</b> → 전체 화면. 위쪽에 입장 코드가 보이는지 확인해요."]],
  ["0:35", "한 바퀴 연습", "2학년 1명이 학생 역할 (10분)", [
    "뒷문에서 줄 서기 → 자리 안내 → 입장 → <b>테스트 게임</b> 한 판 → 별점 → 앞문에서 자리 번호 말하기 → 도장.",
    "운영 화면 좌석 지도에서 그 자리가 <b>사용 중 → 빈자리</b>로 바뀌는지, 앞문 목록에 뜨는지 봐요.",
    "막힌 곳이 있으면 지금 기획자에게 말해요."]],
  ["0:45", "마지막 점검", "팀장 2명 + 기획자 (10분)", [
    "운영 화면 <b>준비 점검</b>의 점검표 10개를 하나씩 직접 눌러 체크해요. 모두 체크되면 초록색이 돼요.",
    "기획자는 연습 기록을 지우고(관리자 → 랭킹·좌석 → 기록 모두 지우기) 키캡 수를 넣어요.",
    "좌석 PC 소리 끄기 · 입장 화면 띄워 두기 · 자기 자리로 가기."]],
  ["0:55", "문 열기", "모두", [
    "뒷문 맡은 사람부터 “안녕하세요!” 첫 손님을 받아요. 오늘 하루 잘 부탁해요!"]]
];
const SETUP = [
  ["좌석 PC (자리마다)", "monitor", [
    "Chrome을 열고 주소창에 <b class=\"mono\">" + SITE + "/#/seat</b> 를 넣어요. (모든 PC가 같은 주소)",
    "<b>자리 설정 코드</b>를 넣고 → 숫자판에서 <b>모니터 번호표와 같은 번호</b>를 눌러요. <b>‘이 컴퓨터는 N번 자리예요’</b>가 보이면 성공.",
    "몇 초 뒤 저절로 입장 화면으로 가요. F11로 전체 화면. 입장 화면에 자리 번호가 보이면 끝이에요.",
    "컴퓨터를 다시 켜면 번호가 지워질 수 있어요. 준비 점검의 <b>기기 신호</b>가 초록인지 마지막에 봐요."]],
  ["운영 기기 4대 (뒷문 1 · 앞문 3)", "tablet", [
    "Chrome에서 <b class=\"mono\">" + SITE + "/#/staff</b> 를 열고 <b>그 자리 역할의 코드</b>를 넣어요. 뒷문은 뒷문 코드, 앞문은 1·2·3번 줄 코드.",
    "기기 이름을 ‘뒷문’ · ‘앞문 1번 줄’처럼 넣어요. 코드마다 <b>자기 화면만</b> 열려요 (다른 화면은 관리자만).",
    "뒷문: <b>좌석·대기</b> → <b>뒷문 전체 화면</b>. 앞문: 열면 바로 내 줄의 도장 화면이에요. 교대할 때는 끄지 말고 넘겨요.",
    "화면이 꺼지지 않게 태블릿 설정에서 화면 자동 꺼짐을 길게 해 둬요."]],
  ["TV (전광판)", "tv", [
    "관리자 계정으로 로그인한 컴퓨터에서 <b>관리자 → 랭킹·좌석 → 랭킹 전광판</b>.",
    "F11 전체 화면 → 운영 화면 준비 점검에서 <b>시험 축하 화면</b>을 눌러 TV가 반응하는지 봐요.",
    "입장 코드는 TV 위쪽에 크게 보이고 2분마다 바뀌어요. 이 화면이 켜져 있어야 코드가 바뀌어요."]]
];
const TROUBLE = [
  ["운영 코드가 틀렸대요", "맡은 역할의 코드인지 확인해요 (뒷문 코드로는 앞문 화면이 안 열려요). 그래도 안 되면 기획자에게."],
  ["좌석 지도에 자리가 안 바뀌어요", "그 PC에서 #/seat 숫자판으로 번호를 정했는지, 입장 화면에 자리 번호가 보이는지 확인해요."],
  ["앞문 목록에 안 떠요", "학생이 별점까지 남겼는지 확인해요. 별점을 남겨야 기록이 와요."],
  ["전광판 입장 코드가 안 바뀌어요", "관리자 홈에서 ‘2분마다 새 코드로 자동 바꾸기’가 켜져 있는지 봐요."]
];

export function printTab(box, C) {
  const games = (C.ctx.games ? C.ctx.games() : []).filter((g) => !g.isTest).sort((a, b) => a.title.localeCompare(b.title, "ko"));
  const st = { kind: "front", skipWalls: false, helpers: 6 };
  box.innerHTML = `<div class="ad-grid print-grid">
    <section class="card panel"><h2>${icon("print")}무엇을 인쇄할까요</h2>
      <div class="pk-list" role="radiogroup" aria-label="인쇄물 종류">${KINDS.map(([k, l, ic, d]) => `<label class="pk"><input type="radio" name="pk" value="${k}" ${k === st.kind ? "checked" : ""}><span>${icon(ic)}<b>${l}</b><small>${d}</small></span></label>`).join("")}</div>
      <label class="field" data-helpopt hidden><span>도우미 카드 몇 장 뽑을까요 <small>도우미 한 명에 한 장</small></span><input class="input num" type="number" name="helpers" min="1" max="24" value="6" style="max-width:120px"></label>
      <label class="switch-row" data-wallopt hidden><input type="checkbox" name="walls"><span><b>벽 쪽 자리는 빼기</b><small>기본은 1~${SEAT.count}번 모두 뽑아요. 켜면 ${SEAT.wall.join("·")}번을 빼요.</small></span></label>
      <div class="row-acts"><button class="btn primary" data-print>${icon("print")}인쇄하기</button></div>
      <p class="mini-hint">인쇄 창에서 <b>용지 A4 · 배율 100%(실제 크기) · 여백 없음</b>으로 해 주세요. 도장판은 양면 인쇄하거나 앞·뒷면을 따로 뽑아 붙여요. 게임 목록은 지금 공개 중인 게임 ${games.length}개예요.</p></section>
    <section class="card panel"><h2>${icon("eye")}미리보기 <small data-pcount></small></h2><div class="print-prev"><div class="print-area" data-area></div></div></section></div>`;
  const area = $("[data-area]", box);
  const draw = () => {
    $("[data-wallopt]", box).hidden = st.kind !== "seats";
    $("[data-helpopt]", box).hidden = st.kind !== "helper";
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
    if (e.target.name === "walls") { st.skipWalls = e.target.checked; draw(); }
    if (e.target.name === "helpers") { st.helpers = Math.max(1, Math.min(24, Number(e.target.value) || 1)); draw(); }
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
    const ns = Array.from({ length: SEAT.count }, (_, i) => i + 1).filter((n) => !st.skipWalls || !SEAT.wall.includes(n));
    return chunk(ns, 6).map((g) => sheet(g.map(seatCard).concat(Array.from({ length: 6 - g.length }, () => `<div class="pc blank"></div>`)), "six"));
  }
  if (st.kind === "doors") {
    const fr = [1, 2, 3].map((z) => ({ ...DOORS[1], k: `앞문 ${z}번 줄 · 도장 · 선물`, where: `${zoneSeats(z).join("·")}번 자리 담당 · 1명` }));
    return chunk([DOORS[0], ...fr].map(doorCard), 2).map((g) => sheet(g, "two"));
  }
  if (st.kind === "helper") return chunk(Array.from({ length: st.helpers }, (_, i) => i + 1), 4).map((g) => sheet(g.map(helperCard).concat(Array.from({ length: 4 - g.length }, () => `<div class="pc blank"></div>`)), "four"));
  return [guidePage1(), guidePage2()];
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
    <p>다 하면 <b>별점</b>을 남기고, 앞문 <b>${seatZone(n)}번 줄</b>에서 <b>“${n}번”</b>이라고 말해 주세요.</p>
    <small>${LOGO_MARK}하이브리드 게임 포털</small></div>`;
}
function doorCard(r) {
  return `<div class="pc door-card"><header class="pc-h">${icon(r.ic)}<span><b>${esc(r.k)}</b><small>${esc(r.where)}</small></span></header>
    <div class="dc-cols"><ol class="dc-steps">${r.steps.map(([t, say, how]) => `<li><b class="dc-t">${t}</b>${say ? `<span class="say">“${say}”</span>` : ""}${how ? `<span class="how">${how}</span>` : ""}</li>`).join("")}</ol>
      <div class="dc-ifs"><h4>이럴 땐 이렇게</h4><dl>${r.ifs.map(([q, a]) => `<dt>${q}</dt><dd>${a}</dd>`).join("")}</dl></div></div>
    <p class="pc-rules">학번·이름은 말로 묻거나 화면을 보여 주지 않아요 · 모르면 혼자 고치지 말고 기획자에게</p></div>`;
}
function helperCard(n) {
  return `<div class="pc helper-card"><header class="pc-h">${icon("pad")}<span><b>컴퓨터실 도우미</b><small>자리를 천천히 돌며 손 든 학생을 도와요 · ${n}</small></span></header>
    <dl class="hc-ifs">${HELP_IFS.map(([q, a]) => `<div><dt><i>만약</i>${q}</dt><dd>${a}</dd></div>`).join("")}</dl>
    <p class="pc-rules">입장 코드는 TV 위쪽 · 학번·이름은 묻지 않아요 · 큰 문제는 선생님께</p></div>`;
}
function guidePage1() {
  return `<div class="sheet full"><div class="gp">
    <header class="gp-h">${LOGO_MARK}<div><b>발표회 당일 준비 가이드</b><small>12월 30일(수) · 준비 시간 1시간 · 2학년이 1학년과 함께</small></div><span class="gp-tag">1 / 2</span></header>
    <p class="gp-lead">문 열기 <b>1시간 전</b>에 모여서 이 순서대로 해요. 막히면 혼자 고치지 말고 <b>기획자</b>에게 바로 말해요. 뒷면에 기기 설정 방법이 있어요.</p>
    <ol class="gp-time">${GUIDE.map(([t, h, who, items]) => `<li><span class="gp-at num">${t}</span><div><h3>${h} <small>${who}</small></h3><ul>${items.map((x) => `<li><span class="box"></span><span>${x}</span></li>`).join("")}</ul></div></li>`).join("")}</ol>
    <div class="gp-team"><div><b>컴퓨터조작팀</b><span>24대 자리 번호 · 테스트 1회</span></div><div><b>시설물관리팀</b><span>간식 · 키캡 수 세기 · 나눠 놓기</span></div><div><b>인쇄물팀</b><span>번호표 코팅·붙이기 · 카드</span></div><div><b>전자기기관리팀</b><span>운영 기기 4대 · 큰 화면</span></div><div><b>기획자</b><span>TV · 코드 · 기록 지우기</span></div></div>
  </div></div>`;
}
function guidePage2() {
  return `<div class="sheet full"><div class="gp">
    <header class="gp-h">${LOGO_MARK}<div><b>기기 설정 방법</b><small>주소는 Chrome 주소창에 그대로 넣어요</small></div><span class="gp-tag">2 / 2</span></header>
    ${SETUP.map(([h, ic, steps]) => `<section class="gp-sec"><h3>${icon(ic)}${h}</h3><ol>${steps.map((x) => `<li>${x}</li>`).join("")}</ol></section>`).join("")}
    <section class="gp-sec gp-trouble"><h3>${icon("alert")}막히면</h3><dl>${TROUBLE.map(([q, a]) => `<dt>${q}</dt><dd>${a}</dd>`).join("")}</dl></section>
    <p class="gp-foot">운영 코드는 부원끼리만 · 학생 학번·이름은 화면에 보여 주거나 말로 묻지 않아요</p>
  </div></div>`;
}
