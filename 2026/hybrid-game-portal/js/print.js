/* 관리자 → 인쇄물 (16차): 학번 체크판 6장, 안내판 6장, 부원용 한 장, 할 일 체크목록 2장
   도장 · 체크 · 간식은 모두 앞문에서 한다. 도장판은 학교가 나눠 준다.
   인쇄할 때는 미리보기만 따로 떼어 내 A4 그대로 찍는다 */
import { $, $$, esc, icon, LOGO_MARK } from "./lib.js";

const KINDS = [
  ["check", "학번 체크판 (6장)", "list", "학년마다 1~5반 · 6~10반 · 학생마다 칸 5개, 간식 칸이면 간식도 · 양면으로 뽑으면 3장"],
  ["signs", "안내판 (6장)", "flag", "들어오는 문 · 나가는 문 · 하는 방법 · 도장과 간식 · 사진관 · 플스"],
  ["staff", "부원용 한 장", "users", "시간표 · 역할 · 도장과 간식 규칙"],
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
  if (st.kind === "staff") return [staffPage()];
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
function staffPage() {
  const T = [["1교시", "08:40 ~ 09:25", "다 같이 준비", "08:45 팀별 준비 · 09:05 점검 · 09:15 리허설"], ["2교시", "09:35 ~ 10:20", "앞타임 운영", "10:20 ~ 10:30 쉬는 시간에 교대"], ["3교시", "10:30 ~ 11:15", "뒷타임 운영", "끝나면 다 같이 정리"]];
  const R = [["뒷문", "인사 → \"아무 빈자리에 앉으세요!\" · 자리가 꽉 차면 줄 세우고 플스나 사진관 안내"], ["앞문", "학번 듣기 → 체크판 다음 칸에 ✓ → 학교 도장판에 도장 → \"간식\" 칸이면 간식 1개"], ["도우미", "빈자리 안내 · 입장 돕기 · 남은 게임 화면은 '나가기' → '처음 화면으로' · 앞문이 밀리면 간식 돕기"], ["사진관", "25·26번에서 안내 → 인쇄되면 복도 줄에 걸기 → 찾기 번호로 찾아 주기"], ["플스", "자리 기다리는 사람만, 한 번에 3분"]];
  return `<div class="sheet full"><div class="sf">
    <header class="sf-h"><div><b>부원용 한 장</b><small>12월 30일(수) 하이브리드 동아리 발표회 · 컴퓨터실</small></div>${LOGO_MARK}</header>
    <table class="sf-t"><tbody>${T.map(([a, b, c, d]) => `<tr><th>${a}<small class="num">${b}</small></th><td><b>${c}</b><small>${d}</small></td></tr>`).join("")}</tbody></table>
    <h3>역할</h3>
    <table class="sf-t sf-r"><tbody>${R.map(([a, b]) => `<tr><th>${a}</th><td>${esc(b)}</td></tr>`).join("")}</tbody></table>
    <div class="sf-g"><b>도장과 간식은 앞문에서만</b><span>간식은 1 · 3 · 5번째 방문에 줘요. 학교 도장판에는 다른 동아리 도장도 있을 수 있으니 <u>체크판의 ✓ 개수</u>로 세요. 체크판 칸에 "간식"이라고 적혀 있으면 간식도 주고, 숫자면 도장만이에요.</span></div>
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
      sec("낮", "게임 확인", "기획자", [["올라온 게임을 하나씩 켜 보기", "낮 12시 마감 뒤에 · 소리, 점수, 끝나는지"], ["컴퓨터 조장 3명 정하고 설명하기", "운영 안내 사이트 → 컴퓨터 세팅"], ["메인 TV에 연결할 컴퓨터 정하기"], ["타임 · 역할 기록에서 빈 역할 없는지 보기"]]) +
      sec("집", "인쇄하기", "", ["포스터", "학번 체크판 6장", "안내판 6장", "부원용 한 장 · 할 일 체크목록"], "two") +
      sec("가방", "챙길 물건", "", ["동아리 도장 · 인주", "색깔펜 2~3개", "간식", "테이프 · 가위", "클립보드", "사진관 스티커 용지"], "two") +
      sec("밤", "포털 준비", "기획자", [["관리자 → 데이터 → '베타 기록 모두 초기화'", "연습 기록이 발표회 랭킹에 섞이지 않게"], ["노트북 · 휴대폰 충전"]])),
    page(2, "할 일 ② 발표회 날", "12월 30일(수) · 컴퓨터실",
      sec("08:40", "포털과 TV 켜기", "기획자", [["관리자 홈 → 발표회 단계 → '발표회 당일'", "제일 먼저! 이걸 해야 입장 화면이 나와요"], ["입장 코드 '5분마다 자동 바꾸기' 켜기"], ["메인 TV에 랭킹 전광판 → 입장 코드가 보이는지", "그 컴퓨터는 화면 꺼짐 '안 함'으로"]]) +
      `<section class="td-s"><h3><em>08:45</em>컴퓨터 24대<span>조장 3명</span></h3><p class="td-p">크롬으로 포털 열기 → F11 → 헤드셋 소리 확인. 한 대 끝날 때마다 ✓</p><div class="td-pc">${pcs}</div></section>` +
      sec("08:45", "나머지 팀", "", ["뒷문 · 앞문 안내판 붙이기", "앞문 책상: 체크판 · 펜 · 도장 · 간식", "사진관 카메라 · 시험 인쇄", "플스 켜기 · 통로 비우기"], "two") +
      sec("09:15", "리허설", "다 같이", [["한 명이 손님이 되어 뒷문부터 앞문까지 한 바퀴", "끝나면 랭킹에 남은 연습 기록 지우기"]]) +
      sec("09:35", "2교시 시작", "앞타임", ["뒷문 · 앞문 · 사진관 · 플스에 한 명씩 있는지", "10:20 쉬는 시간: 체크판 · 도장 · 간식 넘겨주기"]) +
      sec("11:15", "정리", "다 같이", ["랭킹 CSV 내려받기", "사진관에 남은 사진 지우기", "발표회 단계 → '모두에게 공개'", "학번 체크판 돌려받기", "컴퓨터 끄기 · 헤드셋 정리", "안내판 떼기 · 쓰레기 줍기"], "two"))
  ];
}
