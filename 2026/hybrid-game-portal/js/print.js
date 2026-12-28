/* 관리자 → 인쇄물: 학번 체크판(1·2·3학년), 큰 안내판 5장, 간식 교환권, 부원용 한 장 (도장판은 학교가 나눠 줘서 14차에 뺌)
   자리 번호표·문 카드·도우미 카드·준비 가이드는 '운영 안내' 사이트로 옮겼다 (종이 대신 화면)
   인쇄할 때는 미리보기만 따로 떼어 내 A4 그대로 찍는다 */
import { $, $$, esc, icon, LOGO_MARK } from "./lib.js";

const KINDS = [
  ["check", "학번 체크판 (1·2·3학년)", "list", "학년마다 A4 한 장 · 가로 1~10반, 세로 1~25번 · 도장을 찍을 때마다 그 칸에 바(｜) 하나"],
  ["signs", "큰 안내판 5장", "flag", "뒷문 · 앞문(안쪽) · 앞문(복도 쪽) · 사진관 · 플스"],
  ["ticket", "간식 교환권 (21장)", "gift", "자르는 선을 따라 잘라요 · 앞문에서 받은 교환권은 뒷문으로 다시 가져가서 써요"],
  ["staff", "부원용 한 장", "users", "시간표 · 역할 · 간식 규칙 · 뒷문과 벽에 하나씩"]
];
const SIGNS = [
  { k: "뒷문", t: "여기서 시작해요", ic: "door", c: "#6d4aff", steps: [
    ["학번 말하고 도장 받기", "학교에서 받은 도장판을 보여 주세요"],
    ["아무 빈자리에 앉기", "학번 · 이름 · 앞쪽 TV의 입장 코드"],
    ["게임 한 판 + 별점", "다 하면 앞문으로 나가요"],
    ["1 · 3 · 5번째 방문이면 간식!", "여기서 교환권을 받아 앞문에서 바꿔요"]] },
  { k: "앞문", t: "나가는 문이에요", ic: "door", c: "#e2507a", steps: [
    ["헤드셋은 제자리에", "의자도 넣어 주면 최고예요"],
    ["간식 교환권이 있나요?", "여기서 간식 1개로 바꿔 드려요"],
    ["한 판 더?", "복도로 나가서 뒷문 줄에 서 주세요"],
    ["사진관도 가 봤어요?", "뒤쪽 25 · 26번에서 네 컷 스티커 사진"]
  ] },
  { out: true },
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
      <p class="mini-hint">인쇄 창에서 <b>용지 A4 · 배율 100%(실제 크기) · 여백 없음</b>으로 해 주세요. 학번 체크판은 집게판에 세 장을 끼워 뒷문에서 써요. 도장판은 학교에서 나눠 주니 뽑지 않아요.</p></section>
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
  if (st.kind === "check") return [1, 2, 3].map(checkPage);
  if (st.kind === "ticket") return [ticketPage()];
  if (st.kind === "staff") return [staffPage()];
  return SIGNS.map((s) => s.out ? outPage() : signPage(s));
}

/* 학번 체크판: 학번 = 학년(1) + 반(2) + 번호(2). 칸 모서리에 학번을 옅게 적어 두어 찾기 쉽게 */
function checkPage(gr) {
  const pad = (n) => String(n).padStart(2, "0");
  const cls = Array.from({ length: 10 }, (_, i) => i + 1);
  const rows = Array.from({ length: 25 }, (_, i) => i + 1).map((no) => `<tr><th class="ck-no num">${no}번</th>${cls.map((c) => `<td><span class="num">${gr}${pad(c)}${pad(no)}</span></td>`).join("")}</tr>`).join("");
  return `<div class="sheet full"><div class="ck">
    <header class="ck-h"><span class="ck-gr num">${gr}<small>학년</small></span><div><b>학번 체크판</b><small>올 때마다 그 학생 칸에 바(｜) 하나, 다섯 번째는 가로로 · <b class="ck-gift">1 · 3 · 5번째면 간식 교환권</b> · 예) 3학년 6반 4번 = <span class="num">30604</span></small></div>${LOGO_MARK}</header>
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
/* 앞문 바깥(복도 쪽)에 붙인다. 복도에서 문을 보면 뒷문은 왼쪽 */
function outPage() {
  return `<div class="sheet full"><div class="sg sg-out" style="--sg:#e2507a">
    <b class="so-t">여기는<br>나가는 문</b>
    <svg class="so-ar" viewBox="0 0 160 80" aria-hidden="true"><path d="M62 4 8 40l54 36V54h90V26H62z"/></svg>
    <b class="so-b">들어오는 문은 <em>뒷문</em></b>
    <footer class="sg-f">${LOGO_MARK}<span>하이브리드 게임 포털 · 2026 동아리 발표회</span></footer>
  </div></div>`;
}
function ticketPage() {
  const one = `<div class="tk"><small>하이브리드 게임 포털</small><b>간식 교환권</b><span>나갈 때 <em>앞문</em>에서 간식 1개</span></div>`;
  return `<div class="sheet full"><div class="tks">${one.repeat(21)}</div></div>`;
}
function staffPage() {
  const T = [["1교시", "08:40 ~ 09:25", "다 같이 준비", "08:45 팀별 준비 · 09:05 점검 · 09:15 리허설"], ["2교시", "09:35 ~ 10:20", "앞타임 운영", "10:20 ~ 10:30 쉬는 시간에 교대"], ["3교시", "10:30 ~ 11:15", "뒷타임 운영", "끝나면 다 같이 정리"]];
  const R = [["뒷문", "학번 듣기 → 체크판에 바(｜) → 학교 도장판에 도장 → 1·3·5번째면 교환권 → \"아무 빈자리에 앉으세요!\""], ["앞문", "인사 → 교환권 받으면 간식 1개 → 헤드셋 두고 갔는지 보기. 모인 교환권은 뒷문에 돌려주기"], ["사진관", "25·26번에서 안내 → 인쇄되면 복도 줄에 걸기 → 찾기 번호로 찾아 주기"], ["플스", "자리 기다리는 사람만, 한 번에 3분"], ["도우미", "빈자리 안내 · 입장 돕기 · 남은 게임 화면은 '나가기' → '처음 화면으로'"]];
  return `<div class="sheet full"><div class="sf">
    <header class="sf-h"><div><b>부원용 한 장</b><small>12월 30일(수) 하이브리드 동아리 발표회 · 컴퓨터실</small></div>${LOGO_MARK}</header>
    <table class="sf-t"><tbody>${T.map(([a, b, c, d]) => `<tr><th>${a}<small class="num">${b}</small></th><td><b>${c}</b><small>${d}</small></td></tr>`).join("")}</tbody></table>
    <h3>역할</h3>
    <table class="sf-t sf-r"><tbody>${R.map(([a, b]) => `<tr><th>${a}</th><td>${esc(b)}</td></tr>`).join("")}</tbody></table>
    <div class="sf-g"><b>간식은 1 · 3 · 5번째 방문</b><span>학교 도장판에는 다른 동아리 도장도 있어서, <u>학번 체크판의 바 개수</u>로 세요. 2 · 4번째와 6번째부터는 도장만 찍어요. 간식은 게임이 끝나고 앞문에서 줘요.</span></div>
    <div class="sf-g q"><b>막히면</b><span>입장 코드가 틀리대요 → TV 숫자 다시 보기 (5분마다 바뀜) · 소리가 안 나요 → 헤드셋과 윈도우 소리 확인 · 그래도 안 되면 기획자 부르기</span></div>
  </div></div>`;
}
