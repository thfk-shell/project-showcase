/* 관리자 → 인쇄물 (16차): 학번 체크판 6장, 안내판 7장, 부원용 한 장 + 인원 배치표, 할 일 체크목록 2장
   도장 · 체크 · 간식은 모두 앞문에서 한다. 도장판은 학교가 나눠 준다.
   인쇄할 때는 미리보기만 따로 떼어 내 A4 그대로 찍는다 */
import { $, $$, esc, icon, LOGO_MARK } from "./lib.js";

const KINDS = [
  ["check", "학번 체크판 (6장)", "list", "학년마다 1~5반 · 6~10반 · 학생마다 칸 5개, 간식 칸이면 간식도 · 양면으로 뽑으면 3장"],
  ["signs", "안내판 (7장)", "flag", "들어오는 문 · 나가는 문 · 하는 방법 · 도장과 간식 · 사진관 · 복도 빨랫줄 · 플스"],
  ["staff", "부원용 한 장 + 배치표", "users", "시간표 · 역할 · 규칙, 그리고 팀마다 이름을 적는 인원 배치표"],
  ["todo", "할 일 체크목록 (2장)", "check", "전날 챙길 것 · 발표회 날 할 일을 시간 순서로"]
];
const SIGNS = [
  { door: "in" }, { door: "out" },
  { k: "하는 방법", t: "이렇게 놀아요", ic: "pad", c: "#6d4aff", steps: [
    ["아무 빈자리에 앉기", "자리 번호는 없어요"],
    ["학번 · 이름 · 입장 코드 넣기", "입장 코드 4자리는 앞쪽 TV에 있어요"],
    ["게임 골라 한 판, 별점 남기기", "한 판은 1~3분이에요"],
    ["앞문으로 나가면서 도장 받기", "1 · 3 · 5번째 방문이면 간식도 받아요"]] },
  { k: "앞문", t: "도장 받고 가세요", ic: "check", c: "#e2507a", steps: [
    ["학교 도장판 꺼내기", "게임을 한 판 하고 온 사람만"],
    ["학번 말하기", "몇 번째 왔는지 체크해요"],
    ["도장 꾹!", "1 · 3 · 5번째 방문이면 간식도 받아요"],
    ["한 판 더 하고 싶으면", "복도로 나가서 뒷문 줄에 서 주세요"]] },
  { k: "사진관", t: "네 컷 스티커 사진", ic: "camera", c: "#0e9f8e", steps: [
    ["25 · 26번 자리 (뒤쪽)", "'커튼 열고 들어가기'를 눌러요"],
    ["필터로 놀면서 찰칵!", "최대 8번 · 제한 시간 5분"],
    ["마음에 드는 4장 고르기", "사진을 담을 종이도 골라요"],
    ["복도 빨랫줄에서 가져가기", "컴퓨터실 밖에 널어 둘게요. 내 얼굴을 찾아요"]] },
  { k: "스티커 사진", t: "내 얼굴 찾아 가져가세요!", ic: "camera", c: "#1779b8", steps: [
    ["빨랫줄에서 내 얼굴 찾기", "번호표는 없어요"],
    ["내 사진만 쏙 빼 가기", "나무집게는 줄에 그대로 꽂아 주세요"],
    ["아직 없으면 조금 뒤에 다시", "한 장씩 인쇄하는 중이에요"]] },
  { k: "플스", t: "기다리는 동안 한 판!", ic: "pad", c: "#f08a24", steps: [
    ["자리를 기다리는 사람만", "자리가 나면 바로 컴퓨터로"],
    ["한 번에 3분", "길어도 4분이면 다음 사람에게"],
    ["포털 게임 한 판 하고 오면", "플스 한 판 더!"],
    ["소리는 작게", "옆 사람 게임에 방해되지 않게"]] }
];

export function printTab(box, C) {
  const st = { kind: "check" };
  box.innerHTML = `<div class="ad-grid print-grid">
    <section class="card panel"><h2>${icon("print")}무엇을 인쇄할까요</h2>
      <div class="pk-list" role="radiogroup" aria-label="인쇄물 종류">${KINDS.map(([k, l, ic, d]) => `<label class="pk"><input type="radio" name="pk" value="${k}" ${k === st.kind ? "checked" : ""}><span>${icon(ic)}<b>${l}</b><small>${d}</small></span></label>`).join("")}</div>
      <div class="row-acts"><button class="btn primary" data-print>${icon("print")}인쇄하기</button></div>
      <p class="mini-hint">인쇄 창에서 <b>용지 A4 · 배율 100%(실제 크기) · 여백 없음</b>으로 해 주세요. 학번 체크판은 앞문 책상에 펼쳐 두고 써요. 도장판은 학교에서 나눠 주니 뽑지 않아요.</p></section>
    <section class="card panel"><h2>${icon("eye")}미리보기 <small data-pcount></small></h2><div class="print-prev"><div class="print-area" data-area></div></div></section></div>`;
  const area = $("[data-area]", box);
  const draw = () => {
    const pages = build(st);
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

function build(st) {
  if (st.kind === "check") return [1, 2, 3].flatMap((g) => [checkPage(g, 1), checkPage(g, 6)]);
  if (st.kind === "staff") return [staffPage(), teamPage()];
  if (st.kind === "todo") return todoPages();
  return SIGNS.map((s) => s.door ? doorPage(s.door) : signPage(s));
}

/* 학번 체크판: 반마다 1~30번 줄, 줄마다 칸 5개. 다음 빈칸에 ✓, 간식 칸(1·3·5번째)이면 간식 */
const GC = { 1: ["#0b8a6f", "#e3f6f0"], 2: ["#2563c9", "#e6effc"], 3: ["#b4490b", "#fdeee2"] };
function checkPage(gr, from) {
  const pad = (n) => String(n).padStart(2, "0"), [c, soft] = GC[gr];
  const box = (n) => `<i class="${n % 2 ? "y" : ""}">${n % 2 ? "간식" : n}</i>`, five = [1, 2, 3, 4, 5].map(box).join("");
  const col = (k) => `<div class="cq-c"><b class="cq-k">${k}반</b>${Array.from({ length: 30 }, (_, i) => `<div class="cq-r"><span>${i + 1}</span>${five}</div>`).join("")}</div>`;
  const ex = gr + pad(from + 2) + "07";
  return `<div class="sheet full"><div class="cq" style="--c:${c};--s:${soft}">
    <header class="cq-h"><div class="cq-g"><b>${gr}학년</b><span>${from} ~ ${from + 4}반</span></div>
      <ol><li><b>학번대로 찾기</b><span class="cq-ex"><em>${ex}</em>${from + 2}반 7번</span></li>
      <li><b>다음 빈칸에 ✓</b><span class="cq-row"><i class="y v">✓</i><i class="v">✓</i><i class="y n">간식</i><i>4</i><i class="y">간식</i></span></li>
      <li><b>방금 ✓ 한 칸이</b><span class="cq-kd"><i class="y">간식</i>도장 + 간식</span><span class="cq-kd"><i>2</i>도장만</span></li></ol></header>
    <div class="cq-b">${[0, 1, 2, 3, 4].map((x) => col(from + x)).join("")}</div>
    <p class="cq-f">다섯 칸을 다 채운 뒤에는 도장만 찍어요 · 이 종이는 부원만 보고, 끝나면 기획자에게 돌려줘요</p>
  </div></div>`;
}
function signPage(s) {
  return `<div class="sheet full"><div class="sg" style="--sg:${s.c}">
    <header class="sg-h"><span class="sg-k">${icon(s.ic)}${esc(s.k)}</span><b>${esc(s.t)}</b></header>
    <ol class="sg-steps">${s.steps.map(([a, b], i) => `<li><span class="sg-n num">${i + 1}</span><div><b>${esc(a)}</b><small>${esc(b)}</small></div></li>`).join("")}</ol>
    <footer class="sg-f">${LOGO_MARK}<span>하이브리드 게임 포털 · 2026 동아리 발표회</span></footer>
  </div></div>`;
}
/* 복도 쪽 문에 붙이는 큰 안내. 복도에서 문을 보면 뒷문은 앞문의 왼쪽, 앞문은 뒷문의 오른쪽 */
function doorPage(d) {
  const go = d === "in";
  const art = go
    ? '<svg class="so-ar" viewBox="0 0 170 110" aria-hidden="true"><path d="M92 8h64v96H92" fill="none" stroke="currentColor" stroke-width="9" stroke-linejoin="round"/><path d="M74 24 112 56 74 88V69H10V43h64z" fill="currentColor"/></svg>'
    : '<svg class="so-ar" viewBox="0 0 170 110" aria-hidden="true"><path d="M66 12 10 55l56 43V72h94V38H66z" fill="currentColor"/></svg>';
  return `<div class="sheet full"><div class="sg sg-out" style="--sg:${go ? "#0b8a6f" : "#d63a68"}">
    <span class="so-k">${go ? "뒷문" : "앞문"}</span>
    <b class="so-t">${go ? "들어오는 문" : "나가는 문"}</b>${art}
    <div class="so-b">${go ? "<b>게임하러 오세요!</b><span>빈자리에 앉으면 바로 시작해요</span>" : "<b>게임하러 왔다면 <em>뒷문</em>으로</b><span>여기로는 들어올 수 없어요</span>"}</div>
    <footer class="sg-f">${LOGO_MARK}<span>하이브리드 게임 포털 · 2026 동아리 발표회</span></footer>
  </div></div>`;
}
const TEAMS = [["첫 타임", "09:35 ~ 10:05", "3팀 (하늘)", 6, "#1779b8"], ["둘째 타임", "10:05 ~ 10:40", "2팀 (노랑)", 6, "#a86800"], ["셋째 타임", "10:40 ~ 11:15", "1팀 (빨강)", 7, "#c92f45"]];
/* 인원 배치표: 이름은 손으로 적는다 (공개 저장소에 이름을 넣지 않는다) */
function teamPage() {
  const R = [["뒷문", "인사 · 빈자리 안내", 1], ["앞문 ①", "체크판 ✓ · 도장", 1], ["앞문 ②", "간식 (1 · 3 · 5번째)", 1], ["사진관", "촬영 안내 · 널기", 1], ["플스", "기다리는 사람만 · 3분", 1], ["도우미", "빈자리 · 막힌 사람", 2]];
  return `<div class="sheet full"><div class="sf tm">
    <header class="sf-h"><div><b>인원 배치표</b><small>12월 30일(수) · 이름을 적어서 앞문 책상에 붙여 두기</small></div>${LOGO_MARK}</header>
    <table class="tm-t"><thead><tr><th></th>${TEAMS.map(([a, b, c, n, k]) => `<th style="--c:${k}"><b>${a}</b><span class="num">${b}</span><em>${c} ${n}명</em></th>`).join("")}</tr></thead>
    <tbody>${R.map(([a, b, n]) => `<tr class="n${n}"><th><b>${a}</b><small>${b}</small></th>${"<td></td>".repeat(3)}</tr>`).join("")}</tbody></table>
    <div class="sf-g q"><b>교대할 때 (10:05 · 10:40)</b><span>다음 팀은 5분 먼저 와요. 앞문은 체크판 · 펜 · 도장 · 간식을 그대로 넘겨주고, 다음 사람이 자리에 온 뒤에 가요.</span></div>
  </div></div>`;
}
function staffPage() {
  const T = [["1교시", "08:40 ~ 09:25", "다 같이 준비", "08:45 팀별 준비 · 09:05 점검 · 09:15 리허설"], ...TEAMS.map(([a, b, c, n], i) => [a, b, `${c} ${n}명`, ["10:05에 2팀과 교대", "쉬는 시간에도 그대로 · 10:40에 1팀과 교대", "11:15에 끝나면 다 같이 정리"][i]])];
  const R = [["뒷문", "\"아무 빈자리에 앉으세요!\" · 꽉 차면 줄 세우고 플스나 사진관 안내"], ["앞문 2명", "학번 듣기 → 체크판 다음 칸에 ✓ → 학교 도장판에 도장 → \"간식\" 칸이면 간식 1개"], ["도우미", "빈자리 안내 · 입장 돕기 · 남은 게임 화면은 '나가기' → '처음 화면으로'"], ["사진관", "25·26번에서 안내 → 최대 8번 찍고 4장 고르기 (5분 안에) → 인쇄되면 복도 빨랫줄에 나무집게로 널기"], ["플스", "자리 기다리는 사람만, 한 번에 3분"]];
  return `<div class="sheet full"><div class="sf">
    <header class="sf-h"><div><b>부원용 한 장</b><small>12월 30일(수) 하이브리드 동아리 발표회 · 컴퓨터실</small></div>${LOGO_MARK}</header>
    <table class="sf-t"><tbody>${T.map(([a, b, c, d]) => `<tr><th>${a}<small class="num">${b}</small></th><td><b>${c}</b><small>${d}</small></td></tr>`).join("")}</tbody></table>
    <h3>역할</h3>
    <table class="sf-t sf-r"><tbody>${R.map(([a, b]) => `<tr><th>${a}</th><td>${esc(b)}</td></tr>`).join("")}</tbody></table>
    <div class="sf-g"><b>도장과 간식은 앞문에서만</b><span>학교 도장판에는 다른 동아리 도장도 있어요. 꼭 <u>체크판</u>으로 세고, ✓ 한 칸에 "간식"이라고 적혀 있으면 간식도 줘요.</span></div>
    <div class="sf-g q"><b>막히면</b><span>입장 코드가 틀리대요 → TV 숫자 다시 보기 (5분마다 바뀜) · 소리가 안 나요 → 헤드셋과 윈도우 소리 확인 · 그래도 안 되면 기획자 부르기</span></div>
  </div></div>`;
}
function todoPages() {
  const li = (x) => { const [a, b] = Array.isArray(x) ? x : [x]; return `<li><i></i><div><b>${esc(a)}</b>${b ? `<small>${esc(b)}</small>` : ""}</div></li>`; };
  const sec = (t, h, who, xs, cls) => `<section class="td-s ${cls || ""}"><h3><em>${t}</em>${h}${who ? `<span>${who}</span>` : ""}</h3><ul>${xs.map(li).join("")}</ul></section>`;
  const page = (n, t, sub, body) => `<div class="sheet full"><div class="td p${n}"><header class="sf-h"><div><b>${t}</b><small>${sub}</small></div><span class="td-n num">${n} / 2</span></header>${body}</div></div>`;
  const pcs = ["왼쪽", "가운데", "오른쪽"].map((r) => `<div><b>${r} 줄</b>${"<i></i>".repeat(8)}</div>`).join("");
  return [
    page(1, "할 일 ① 전날", "12월 29일(화) · 다 하면 네모에 ✓",
      sec("낮", "게임 확인", "기획자", [["올라온 게임을 하나씩 켜 보기", "낮 12시 마감 뒤에 · 소리, 점수, 끝나는지"], ["컴퓨터 조장 3명 정하고 설명하기", "운영 안내 사이트 → 컴퓨터 세팅"], ["메인 TV에 연결할 컴퓨터 정하기"], ["배치표에 이름 적고 팀마다 알려 주기"]], "two") +
      sec("오늘", "사야 할 것", "", [["빨랫줄로 쓸 끈", "복도에 걸 만큼 5~10m"], ["나무집게 50개 이상", "사진 한 장에 하나씩"], ["동아리 도장", "잉크가 든 도장이면 인주가 필요 없어요"], ["간식", "1 · 3 · 5번째 방문에 1개씩"]], "two") +
      sec("집", "인쇄하기", "", ["포스터", "학번 체크판 6장", "안내판 7장", "부원용 · 배치표 · 체크목록"], "two") +
      sec("가방", "챙길 물건", "", ["산 물건 모두 · 인쇄한 종이", "색깔펜 2~3개", "테이프 · 가위", ["사진관 USB · 스티커 용지", "booth · hub 폴더 · 용지는 한 통에 36장"]], "two") +
      sec("밤", "포털 준비", "기획자", [["관리자 → 데이터 → '베타 기록 모두 초기화'", "연습 기록이 발표회 랭킹에 섞이지 않게"], ["노트북 · 휴대폰 충전"]])),
    page(2, "할 일 ② 발표회 날", "12월 30일(수) · 컴퓨터실",
      sec("08:40", "포털과 TV 켜기", "기획자", [["관리자 홈 → 발표회 단계 → '발표회 당일'", "제일 먼저! 이걸 해야 입장 화면이 나와요"], ["입장 코드가 5분마다 바뀌는지 보기", "단계를 바꾸면 저절로 켜져요"], ["메인 TV에 랭킹 전광판 → 입장 코드가 보이는지", "그 컴퓨터는 화면 꺼짐 '안 함'으로"]]) +
      `<section class="td-s"><h3><em>08:45</em>컴퓨터 24대<span>조장 3명</span></h3><p class="td-p">크롬으로 포털 열기 → F11 → 헤드셋 소리 확인. 한 대 끝날 때마다 ✓</p><div class="td-pc">${pcs}</div></section>` +
      sec("08:45", "나머지 팀", "", ["뒷문 · 앞문 안내판 붙이기", "앞문 책상: 체크판 · 펜 · 도장 · 간식", "사진관: 인쇄 PC 켜기 → 25·26번 연결 → 시험 인쇄", "복도에 빨랫줄 · 나무집게", "플스 켜기 · 통로 비우기", "앞문 책상에 배치표 붙이기"], "two") +
      sec("09:15", "리허설", "다 같이", [["한 명이 손님이 되어 뒷문부터 앞문까지 한 바퀴", "끝나면 랭킹에 남은 연습 기록 지우기"]]) +
      sec("09:35", "운영 시작 · 교대 2번", "3팀부터", ["3팀이 자리에 다 있는지", "10:05 2팀으로 교대", "10:40 1팀으로 교대", "입장 코드가 TV에 보이는지"], "two") +
      sec("11:15", "정리", "다 같이", ["랭킹 CSV 내려받기", "사진관 사진 지우기 · 빨랫줄 걷기", "발표회 단계 → '모두에게 공개'", "학번 체크판 돌려받기", "컴퓨터 끄기 · 헤드셋 정리", "안내판 떼기 · 쓰레기 줍기"], "two"))
  ];
}
