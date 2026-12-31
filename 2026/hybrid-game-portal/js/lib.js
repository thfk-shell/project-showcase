/* 게임 포털 공용 도구: 설정값 · 아이콘 · 화면 도우미 · Firebase 데이터 · 이미지 처리 · 게임 실행 칸 */

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDYmxDbV_gnjuF41plOT4C2rFoviNsJhQI",
  authDomain: "hybrid-club-2026.firebaseapp.com",
  projectId: "hybrid-club-2026",
  storageBucket: "hybrid-club-2026.firebasestorage.app",
  messagingSenderId: "755280039525",
  appId: "1:755280039525:web:40680d9334edd904ef008c"
};
export const SCHOOL_RE = /^s26_(\d{5})@ssh\.hs\.kr$/i;
export const MENU_URL = "https://claude.ai/artifact/ENNq4MeHZkCMjbH8D9xNTt";
export const AD_SECONDS = 3;
export const IDLE_MS = 3 * 60 * 1000;
export const LIMITS = { title: 30, tagline: 60, desc: 1000, howto: 400, caption: 40, devName: 12, review: 100, nick: 8, keys: 150, lockMessage: 200, rulesText: 400, bio: 100, reply: 200, note: 100, notes: 5, welcome: 40, welcomeSub: 120, verNote: 60 };
export const BUDGET = { icon: 40000, cover: 300000, shot: 160000, ad: 150000, html: 900 * 1024, avatar: 30000, thumb: 45000, peek: 24000 };
/* 한 판에 걸리는 시간 (카드의 시계 배지) */
export const PLAY_TIMES = [["1", "1분 이내"], ["2", "약 2분"], ["3", "약 3분"], ["5", "약 5분"], ["7", "약 7분"], ["10", "10분 이상"]];
/* 조작 방법: 개발자가 고르면 게임 상세에 키 모양으로 보인다 */
export const CONTROLS = [
  ["arrows", "방향키", "← ↑ → ↓"], ["wasd", "WASD", "W A S D"], ["space", "스페이스바", "Space"], ["enter", "엔터", "Enter"],
  ["shift", "시프트", "Shift"], ["letters", "글자 키", "A~Z"], ["num", "숫자 키", "1~9"], ["r", "다시 시작", "R"],
  ["click", "마우스 클릭", "클릭"], ["move", "마우스 움직이기", "이동"], ["drag", "마우스 끌기", "끌기"], ["wheel", "마우스 휠", "휠"]
];
export const CONTROL = Object.fromEntries(CONTROLS.map(([k, l, key]) => [k, { l, key }]));
/* 별점과 함께 꼭 고르는 짧은 평가 (1~3개). 별 3개 이상이면 좋았던 점, 2개 이하면 아쉬운 점 */
export const REVIEW_TAGS = {
  good: [["fun", "재미있어요"], ["art", "그림이 예뻐요"], ["idea", "아이디어가 좋아요"], ["polish", "완성도가 높아요"], ["easy", "조작이 쉬워요"], ["time", "플레이 시간이 딱 좋아요"], ["again", "또 하고 싶어요"], ["chal", "도전 욕구가 생겨요"]],
  bad: [["hard", "너무 어려워요"], ["dull", "너무 쉬워요"], ["short", "너무 짧아요"], ["long", "너무 길어요"], ["how", "방법이 헷갈려요"], ["ctrl", "조작이 불편해요"], ["bug", "오류가 있었어요"], ["art2", "그림이 아쉬워요"]]
};
export const TAG = Object.fromEntries([...REVIEW_TAGS.good, ...REVIEW_TAGS.bad]);
export const TAG_KEYS = Object.keys(TAG);
/* 비속어 검사 (브라우저에서만): 띄어쓰기·특수문자·숫자를 빼고 비교한다. 찾으면 true */
const BAD = ["시발", "씨발", "씨빨", "씨바", "쉬발", "쓰발", "ㅅㅂ", "ㅆㅂ", "ㅅ1ㅂ", "병신", "븅신", "빙신", "ㅂㅅ", "ㅄ", "좆", "존나", "졸라", "ㅈㄴ", "개새", "개색", "개세끼", "개쉐", "새끼", "색히", "ㅅㄲ",
  "미친놈", "미친년", "미친새", "ㅁㅊ", "지랄", "ㅈㄹ", "염병", "엠창", "느금", "니애미", "니애비", "닥쳐", "꺼져", "등신", "멍청이", "찐따", "썅", "쌍놈", "쌍년", "걸레", "보지", "자지", "섹스", "fuck", "fck", "shit", "bitch", "sibal", "ssibal", "tlqkf", "qudtls", "dog새"];
export function hasBad(text) {
  const t = String(text || "").toLowerCase().normalize("NFC").replace(/[\s0-9.,!?~@#$%^&*()_+\-=\[\]{};:'"\\|<>/`·…ㆍ♡♥★☆]/g, "");
  const u = OK_WORDS.reduce((x, w) => x.split(w).join(""), t);
  return !!u && BAD.some((w) => u.includes(w));
}
const OK_WORDS = ["새끼손가락", "새끼고양이", "새끼강아지", "새끼오리", "새끼곰", "새끼새", "시바견"];
/* 닉네임: 8자까지, 한글·영어·숫자와 _ - · 만 (띄어쓰기 안 됨). 보안 규칙(6차)도 같은 규칙으로 검사한다 */
export const NICK_RE = /^[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9_·-]*$/;
export function nickErr(v, max = 8) {
  const s = String(v || "");
  if (!s) return "";
  if (/\s/.test(s)) return "닉네임에는 띄어쓰기를 쓸 수 없어요.";
  if (!NICK_RE.test(s)) return "닉네임은 한글·영어·숫자와 _ - · 만 쓸 수 있어요.";
  if (s.length > max) return `닉네임은 ${max}자까지예요.`;
  if (/^\d{5}/.test(s)) return "닉네임은 학번(숫자 5자리)으로 시작할 수 없어요.";
  if (hasBad(s)) return BAD_MSG;
  return "";
}
/* 12차: 개발자는 닉네임 대신 늘 '학번_이름'으로 보인다 (선생님 결정, 학생 동의).
   이름은 기획자가 등록한 이름 → 주제 선정 게시판 명단 이름 → 학교 구글 계정 이름 순서로 찾는다 */
/* 선생님은 번호가 모두 같아서 이름으로 구분한다: 띄어쓰기와 '선생님/쌤'을 빼고 같은 이름은 같은 사람으로 */
export function teacherName(v) { const t = String(v || "").replace(/\s+/g, "").replace(/(선생님|선생|쌤|샘|님|T|t)$/, ""); return t.length >= 2 ? t.slice(0, 20) : ""; }
export function cleanName(v) { const m = String(v || "").match(/[가-힣]{2,6}/); return m ? m[0] : ""; }
/* 학생 개발자: 학번_이름 · 메일로 등록한 개발자(선생님 등, 학번 대신 t로 시작): 이름 선생님 */
export function devTag(sn, name) { sn = String(sn || ""); const n = cleanName(name); if (!/^\d{5}$/.test(sn)) return (n ? n + " 선생님" : "선생님").slice(0, LIMITS.devName); return (n ? sn + "_" + n : sn).slice(0, LIMITS.devName); }
export const mailKey = (email) => String(email || "").trim().toLowerCase();
export const isDevTag = (v) => /^[1-3]\d{4}(_[가-힣]{2,6})?$/.test(String(v || ""));
/* 옆 칸 '양방향 고정': 화면보다 짧으면 위에 고정, 길면 페이지와 함께 내려가다가 끝이 보이면 고정.
   위로 올리면 다시 위쪽부터 보인다. 화면에서 빠지면 저절로 정리된다 */
export function stickySide(el, gap = 16) {
  if (!el) return;
  const head = () => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 72) + gap;
  let top = head(), lastY = scrollY, raf = 0;
  const apply = () => {
    raf = 0;
    if (!document.contains(el)) { off(); return; }
    const max = head(), min = Math.min(max, innerHeight - el.offsetHeight - gap), dy = scrollY - lastY;
    lastY = scrollY;
    top = Math.max(min, Math.min(max, top - dy));
    el.style.top = Math.round(top) + "px";
  };
  const on = () => { if (!raf) raf = requestAnimationFrame(apply); };
  const ro = window.ResizeObserver ? new ResizeObserver(on) : null;
  function off() { removeEventListener("scroll", on); removeEventListener("resize", on); if (ro) ro.disconnect(); }
  addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
  if (ro) ro.observe(el);
  apply();
}
export const BAD_MSG = "비속어와 욕설은 사용하면 안 돼요. 다른 말로 바꿔 주세요.";
export const PLAY_TIME = Object.fromEntries(PLAY_TIMES);
/* 간식은 학번 체크판 기준 1·3·5번째 방문. 서버에 남은 예전 "도장판 N칸" 줄은 이 문장으로 바꿔 보여 준다 */
export const SNACK_RULE = "나갈 때 앞문에서 도장을 받아요. 1·3·5번째 방문이면 간식도 받아요";
export const oldStampLine = (s) => /도장/.test(s) && /간식|키캡|선물/.test(s) && /\d\s*(칸|번째)/.test(s);
export const DEFAULT_RULES = "이어폰·헤드셋을 쓰고 게임을 하나 골라 한 판 플레이해요\n다 하면 별점과 짧은 평가를 꼭 남겨 주세요\n" + SNACK_RULE;

/* ---------- 화면 도우미 ---------- */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
export function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
export function safeImg(src) { return typeof src === "string" && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(src) ? src : ""; }
export const nf = new Intl.NumberFormat("ko-KR");
const nf1 = new Intl.NumberFormat("ko-KR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export function avg(st) { return st && st.count ? nf1.format(Math.round((st.sum / st.count) * 10) / 10) : ""; }
/* ---------- 점수 규칙 (7차) ----------
   한 가지(높을수록·낮을수록) 또는 우선순위 2가지(① 먼저 비교 → 같으면 ② → 그래도 같으면 먼저 기록한 사람).
   항목 종류: pt(숫자·정수) · time(시간: 게임은 초를 보내고, 포털은 0.1초 단위 정수로 저장) · clear(깼으면 1, 못 깼으면 0) */
export const SCORE_UNITS = ["점", "초", "개", "m", "회", "단계"];
export const SC = { A: 89999999, B: 99999999, M: 100000000 }; // 2가지 규칙의 정렬 키 = ①×1억 + ② (두 값 모두 이 범위 안으로)
export function scoreItem(r) {
  r = r || {};
  const kind = r.kind === "time" || r.kind === "clear" ? r.kind : "pt";
  return { kind, better: kind === "clear" ? "high" : r.better === "low" ? "low" : "high", unit: kind === "pt" ? String(r.unit || "점") : "", max: kind === "clear" ? 1 : kind === "time" ? 0 : Math.max(0, Number(r.max) | 0), label: String(r.label || "").slice(0, 10) };
}
const UNIT_LABEL = { 단계: "단계", 개: "개수", m: "거리", 회: "횟수", 초: "기록" };
export function itemLabel(it) { it = scoreItem(it); return it.label || (it.kind === "clear" ? "클리어" : it.kind === "time" ? "시간" : UNIT_LABEL[it.unit] || "점수"); }
const josa = (w, a, b) => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xac00 && c <= 0xd7a3 ? ((c - 0xac00) % 28 ? a : b) : a + "(" + b + ")"; };
/* 게임이 보낸 값 → 저장할 정수 (잘못된 값은 null) */
export function toStore(raw, it, cap) {
  it = scoreItem(it);
  if (raw == null || raw === "") return null;
  let v;
  if (it.kind === "clear") v = raw === true || (typeof raw === "string" ? /^(1|true|clear|yes|클리어)$/i.test(raw.trim()) : Number(raw) > 0) ? 1 : 0;
  else if (it.kind === "time") { const t = Number(raw); if (!isFinite(t) || t <= 0) return null; v = Math.round(t * 10); }
  else { const n = Number(raw); if (!isFinite(n)) return null; v = cap ? Math.max(0, Math.floor(n)) : Math.floor(n); } // 한 가지 점수는 0보다 작아도 그대로 (두 가지 점수 계산에만 0 이상 필요)
  return cap ? Math.min(v, cap) : v;
}
function timeText(t) {
  if (t < 600) return (t / 10).toFixed(1) + "초";
  const m = Math.floor(t / 600), s = (t % 600) / 10;
  return m + ":" + s.toFixed(1).padStart(4, "0");
}
export function itemText(v, it) {
  it = scoreItem(it);
  if (v == null) return "–";
  if (it.kind === "clear") return v ? "클리어" : "미클리어";
  if (it.kind === "time") return timeText(v);
  return it.unit === "단계" && it.max ? nf.format(v) + "/" + nf.format(it.max) + "단계" : nf.format(v) + (it.unit || "점");
}
/* 기록 글자: "클리어 · 3:12.4", "7/10단계 · 1,240점" */
export function scoreText(v, rule, v2) {
  if (v == null) return "";
  return itemText(v, rule) + (rule && rule.two ? " · " + itemText(v2, rule.two) : "");
}
export function runText(x, rule) { return x ? scoreText(x.score, rule, x.score2) : ""; }
/* 2가지 규칙의 정렬 키 (클수록 위). 보안 규칙에서도 같은 식으로 확인한다 */
export function rankKey(s1, s2, rule) {
  const a = scoreItem(rule), b = scoreItem(rule && rule.two);
  const A = a.better === "low" ? SC.A - s1 : s1;
  const B = s2 == null ? 0 : b.better === "low" ? SC.B - s2 : s2;
  return A * SC.M + B;
}
/* 이 기록이 앞선 기록보다 좋은가 (1등 축하·최고 기록용) */
export function betterThan(x, y, rule) {
  if (!y) return true;
  if (rule && rule.two) return rankKey(x.score, x.score2, rule) > rankKey(y.score, y.score2, rule);
  return scoreItem(rule).better === "low" ? x.score < y.score : x.score > y.score;
}
/* 점수 산정 방식 설명 (상세 화면·플레이 전 화면) */
export function ruleSteps(rule) {
  const one = (it, first) => {
    it = scoreItem(it); const L = itemLabel(it), low = it.better === "low";
    if (it.kind === "clear") return first ? "끝까지 깬 사람이 먼저" : "깬 사람이 위";
    if (it.kind === "time") return `${L}${josa(L, "이", "가")} ${low ? "짧은" : "긴"} 사람이 위`;
    return `${L}${josa(L, "이", "가")} ${low ? "낮은" : "높은"} 사람이 위`;
  };
  const s = [one(rule, true)];
  if (rule && rule.two) s.push("같으면 " + one(rule.two, false));
  s.push((rule && rule.two ? "그래도 같으면" : "같으면") + " 먼저 기록한 사람이 위");
  return s;
}
export function ruleShort(rule) { const s = ruleSteps(rule); return s.slice(0, -1).join(" → "); }
export const TZ = "Asia/Seoul"; // 학교 컴퓨터의 시간대 설정과 상관없이 항상 한국 시간
const dtf = new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
/* 한국 시간 "YYYY-MM-DDTHH:mm" ↔ Date */
export function toKstInput(d) { const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; }
export function fromKstInput(v) { return new Date(v + ":00+09:00"); }
export function when(ts) { const d = ts && ts.toDate ? ts.toDate() : ts instanceof Date ? ts : null; return d ? dtf.format(d) : ""; }
export function shuffle(arr) {
  const a = arr.slice(), r = new Uint32Array(a.length);
  crypto.getRandomValues(r);
  for (let i = a.length - 1; i > 0; i--) { const j = r[i] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function reduced() { return matchMedia("(prefers-reduced-motion: reduce)").matches; }
export function coarse() { return matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 820; }
export function uid() { const a = new Uint8Array(10); crypto.getRandomValues(a); return Array.from(a, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 16); }

/* ---------- 아이콘 (직접 그린 선 아이콘) ---------- */
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h5v-6h4v6h5V9.5"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  pad: '<path d="M7 7h10a5 5 0 0 1 4.9 6l-.6 3a3 3 0 0 1-5.2 1.4L14.5 16h-5l-1.6 1.4a3 3 0 0 1-5.2-1.4l-.6-3A5 5 0 0 1 7 7Z"/><path d="M8 10.5v3M6.5 12h3"/><circle cx="15.5" cy="11" r=".6" fill="currentColor"/><circle cx="17.5" cy="13" r=".6" fill="currentColor"/>',
  code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><path d="M12 15v2"/>',
  shield: '<path d="M12 3 5 6v5c0 4.5 3 8.2 7 10 4-1.8 7-5.5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  play: '<path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor"/>',
  back: '<path d="M15 5 8 12l7 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  star: '<path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8L12 3.6Z" fill="currentColor" stroke="none"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5v1.5A3.5 3.5 0 0 0 8.5 11M16 6h3v1.5A3.5 3.5 0 0 1 15.5 11M12 13v4M8.5 20h7M10 17h4"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  alert: '<path d="M12 4 2.8 19.5h18.4L12 4Z"/><path d="M12 10v4.5M12 17.5v.3"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m4 17 5-4.5 4 3.5 2.5-2 4.5 3.5"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-2.6 3.3M6.4 7.6C3.9 9.3 2.5 12 2.5 12S6 18 12 18c1.6 0 3-.4 4.2-1"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  resume: '<path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" stroke="none"/>',
  logout: '<path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>',
  login: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M9 8l4 4-4 4M13 12H3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  wrench: '<path d="M14.5 5.5a4 4 0 0 0 4.9 5.2L21 12.3l-8.4 8.4a2.4 2.4 0 0 1-3.4-3.4l8.4-8.4"/><path d="M14.5 5.5 12 3a4 4 0 0 0-5 5l2.5 2.5"/>',
  download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 17v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M8 20h8M12 16v4"/>',
  tablet: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M11 18h2"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 13.6a6.5 6.5 0 0 1 3.5 6.4"/>',
  message: '<path d="M4 5h16v11H9l-5 4V5Z"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4.5h-4.5"/>',
  megaphone: '<path d="M4 10v4h3l7 4V6l-7 4H4Z"/><path d="M18 9a4 4 0 0 1 0 6"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  reply: '<path d="M9 8 4 12.5 9 17"/><path d="M4.5 12.5H14a6 6 0 0 1 6 6V19"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  left: '<path d="M15 5 8 12l7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  history: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3 4v4.5h4.5M12 7.5V12l3 2"/>',
  bolt: '<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12l1-8Z"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  shrink: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  medal: '<circle cx="12" cy="15" r="5.5"/><path d="M8.5 10.3 6 3h4l2 4 2-4h4l-2.5 7.3M12 12.8v4.4M10.6 14h1.4"/>',
  podium: '<path d="M9 9h6v11H9zM3 13h6v7H3zM15 15h6v5h-6z"/><path d="m12 3 .9 1.8 2 .3-1.4 1.4.3 2L12 7.6l-1.8.9.3-2L9.1 5.1l2-.3L12 3Z"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12"/><path d="M12 8c-1.5-3.5-6-4-6-1.5C6 8 9 8 12 8Zm0 0c1.5-3.5 6-4 6-1.5C18 8 15 8 12 8Z"/>',
  seat: '<rect x="4" y="4" width="16" height="10" rx="2"/><path d="M9 18h6M12 14v4M7 21h10"/>',
  tv: '<rect x="2.5" y="4" width="19" height="13" rx="2.5"/><path d="M8 21h8"/><path d="m10 8.5 4 2.5-4 2.5z" fill="currentColor" stroke="none"/>',
  stamp: '<path d="M9.5 3.5h5l-.8 6.5h-3.4L9.5 3.5Z"/><path d="M5 13.5a3.5 3.5 0 0 1 3.5-3.5h7a3.5 3.5 0 0 1 3.5 3.5V15H5v-1.5Z"/><path d="M4 19h16"/>',
  key: '<rect x="4" y="6" width="16" height="12" rx="3"/><path d="M7.5 9.5h9l-1 5h-7z"/>',
  print: '<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
  volume: '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4Z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r=".8" fill="currentColor"/>',
  camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.5-2h5.6l1.5 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.8" r="3.4"/>',
  door: '<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21M3.5 21h17"/><circle cx="14.5" cy="12.5" r=".9" fill="currentColor"/>',
  flag: '<path d="M5 21V4M5 4.5h11l-2 4 2 4H5"/>'
};
export function icon(name, cls = "") { return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ""}</svg>`; }
export const LOGO_MARK = '<span class="logo-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h10a5 5 0 0 1 4.9 6l-.6 3a3 3 0 0 1-5.2 1.4L14.5 16h-5l-1.6 1.4a3 3 0 0 1-5.2-1.4l-.6-3A5 5 0 0 1 7 7Z" fill="rgba(255,255,255,.18)"/><path d="M8 10.5v3M6.5 12h3"/><circle cx="15.5" cy="11" r=".9" fill="#fff" stroke="none"/><circle cx="17.6" cy="13.1" r=".9" fill="#fff" stroke="none"/></svg></span>';

/* ---------- 개발자 프로필 그림 (기본 캐릭터 12개, 직접 그린 SVG) ---------- */
const AV_FACES = [
  '<circle cx="9" cy="11" r="1.6"/><circle cx="15" cy="11" r="1.6"/><path d="M9 15.2c1.6 1.4 4.4 1.4 6 0" fill="none" stroke="#1c1932" stroke-width="1.6" stroke-linecap="round"/>',
  '<path d="M7.6 10.6h3M13.4 10.6h3" stroke="#1c1932" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="15" r="1.8"/>',
  '<circle cx="9" cy="11" r="1.6"/><path d="M13.6 11h3" stroke="#1c1932" stroke-width="1.7" stroke-linecap="round"/><path d="M9.4 15c1.4 1.1 3.8 1.1 5.2 0" fill="none" stroke="#1c1932" stroke-width="1.6" stroke-linecap="round"/>',
  '<rect x="6.8" y="9.4" width="4.4" height="3.2" rx="1.2"/><rect x="12.8" y="9.4" width="4.4" height="3.2" rx="1.2"/><path d="M11.2 11h1.6M10 15.6h4" stroke="#1c1932" stroke-width="1.5" stroke-linecap="round"/>',
  '<path d="M7.8 11.6c.6-1.3 2.2-1.3 2.8 0M13.4 11.6c.6-1.3 2.2-1.3 2.8 0" fill="none" stroke="#1c1932" stroke-width="1.6" stroke-linecap="round"/><path d="M9 14.6c1.6 2 4.4 2 6 0Z"/>',
  '<circle cx="9" cy="11" r="2.1" fill="#fff"/><circle cx="15" cy="11" r="2.1" fill="#fff"/><circle cx="9.4" cy="11.3" r="1.1"/><circle cx="15.4" cy="11.3" r="1.1"/><path d="M10.4 15.4h3.2" stroke="#1c1932" stroke-width="1.6" stroke-linecap="round"/>',
  '<path d="M7.6 11.4l1.4-1.4 1.4 1.4M13.6 11.4l1.4-1.4 1.4 1.4" fill="none" stroke="#1c1932" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.2 14.4c1.5 1.7 4.1 1.7 5.6 0" fill="none" stroke="#1c1932" stroke-width="1.6" stroke-linecap="round"/><circle cx="7.4" cy="14" r="1.1" fill="#ff8fb1"/><circle cx="16.6" cy="14" r="1.1" fill="#ff8fb1"/>',
  '<circle cx="9" cy="11" r="1.5"/><path d="M13.4 10.4l2.6 1.2-2.6 1.2" fill="none" stroke="#1c1932" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 15.2c1.4.8 2.8.8 4.2-.2" fill="none" stroke="#1c1932" stroke-width="1.6" stroke-linecap="round"/><path d="M13.6 15.6l.8 1.6" stroke="#ff5c8d" stroke-width="1.4" stroke-linecap="round"/>'
];
const AV_HATS = [
  '', '<path d="M5 8.6c0-4 3.1-6 7-6s7 2 7 6Z" fill="var(--av-b)"/>',
  '<path d="M8 4.2 12 1.8l4 2.4" fill="none" stroke="var(--av-b)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  '<circle cx="12" cy="3.3" r="1.6" fill="var(--av-b)"/><path d="M12 4.9v2" stroke="var(--av-b)" stroke-width="1.6"/>',
  '<path d="M7.2 6.6 8.4 2.4l2.2 2.6L12 1.6l1.4 3.4 2.2-2.6 1.2 4.2Z" fill="#f5b10b" stroke="#a87400" stroke-width=".6" stroke-linejoin="round"/>',
  '<path d="M12 5.6c-1.2-1.8-4.4-2.6-4.6-.6-.2 1.8 3.2 1.6 4.6.6Zm0 0c1.2-1.8 4.4-2.6 4.6-.6.2 1.8-3.2 1.6-4.6.6Z" fill="var(--av-b)"/><circle cx="12" cy="5.6" r="1.1" fill="var(--av-b)"/>',
  '<path d="M6.4 8.2C6 4.6 8.6 2.4 12 2.4s6 2.2 5.6 5.8" fill="none" stroke="#1c1932" stroke-width="1.4"/><rect x="4.4" y="7.4" width="3" height="4.6" rx="1.5" fill="var(--av-b)"/><rect x="16.6" y="7.4" width="3" height="4.6" rx="1.5" fill="var(--av-b)"/>'
];
export const AV_BGS = [
  ["#ffd6e4", "#ff5c8d"], ["#fff1c2", "#f5b10b"], ["#d9f3ea", "#19a983"], ["#dcebff", "#2f8ff5"],
  ["#ebe4ff", "#6a4cf0"], ["#ffe4d4", "#f47634"], ["#e6f6c9", "#69a91f"], ["#ffe0f5", "#d24fb0"],
  ["#d6f5fb", "#1ba3bf"], ["#f1e6d8", "#a6713c"], ["#e9e7f3", "#47435f"], ["#fff0e0", "#e0563a"]
];
export const AV_PARTS = { bg: AV_BGS.length, face: AV_FACES.length, hat: AV_HATS.length };
export const AV_RE = /^a(\d{1,2})-(\d{1,2})-(\d{1,2})$/;
export function avKey(bg, face, hat) { return `a${bg}-${face}-${hat}`; }
export function avParts(av) {
  const m = AV_RE.exec(String(av || ""));
  if (m) return { bg: +m[1] % AV_PARTS.bg, face: +m[2] % AV_PARTS.face, hat: +m[3] % AV_PARTS.hat };
  const p = /^p(\d{1,2})$/.exec(String(av || ""));
  const i = p ? +p[1] % 12 : hashPick(String(av || "x"), 12);
  return { bg: i, face: i % 6, hat: (i * 5 + 1) % 4 };
}
export function randomAvatar() { const a = new Uint8Array(3); crypto.getRandomValues(a); return avKey(a[0] % AV_PARTS.bg, a[1] % AV_PARTS.face, a[2] % AV_PARTS.hat); }
export const AVATARS = AV_BGS.map(([a, b], i) => ({ key: "p" + i, a, b, face: AV_FACES[i % 6], hat: AV_HATS[(i * 5 + 1) % 4] }));
export function avatarHtml(av, { size = 40, label = "", cls = "" } = {}) {
  const img = safeImg(av);
  const lab = label ? ` role="img" aria-label="${esc(label)}"` : ' aria-hidden="true"';
  if (img) return `<span class="av ${cls}" style="--s:${size}px"${lab}><img src="${img}" alt="" width="${size}" height="${size}"></span>`;
  let p = AVATARS.find((x) => x.key === av);
  if (!p) { const q = AV_RE.test(String(av || "")) ? avParts(av) : null; p = q ? { a: AV_BGS[q.bg][0], b: AV_BGS[q.bg][1], face: AV_FACES[q.face], hat: AV_HATS[q.hat] } : AVATARS[hashPick(String(av || "x"), AVATARS.length)]; }
  return `<span class="av ${cls}" style="--s:${size}px;--av-a:${p.a};--av-b:${p.b}"${lab}><svg viewBox="0 0 24 24"><rect width="24" height="24" fill="var(--av-a)"/><circle cx="12" cy="13" r="7.4" fill="#fff" opacity=".92"/>${p.hat}<g fill="#1c1932">${p.face}</g></svg></span>`;
}
export function hashPick(s, n) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % n; }

/* ---------- 화면 전환: 지원하는 브라우저는 View Transitions로 부드럽게, 아니면 바로 ---------- */
export function swap(fn) {
  const skip = window.__noVT; window.__noVT = false; // 게임 열기 효과가 화면 전환을 대신할 때
  if (skip || !document.startViewTransition || reduced()) { fn(); return Promise.resolve(); }
  try {
    const t = document.startViewTransition(fn);
    // 화면이 빨리 두 번 바뀌면 앞의 전환은 건너뛴다(오류 아님): 기다리는 약속들의 실패를 조용히 처리
    t.ready.catch(() => {}); if (t.updateCallbackDone) t.updateCallbackDone.catch(() => {});
    return t.finished.catch(() => {});
  } catch (e) { fn(); return Promise.resolve(); }
}
/* 화면에 들어올 때 차례로 나타나기 (IntersectionObserver) */
let revealIO = null;
export function revealOnScroll(root = document) {
  const els = $$("[data-rise]:not(.risen)", root);
  if (reduced() || !("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("risen")); return; }
  if (!revealIO) revealIO = new IntersectionObserver((ents) => {
    let k = 0;
    ents.forEach((en) => { if (!en.isIntersecting) return; const el = en.target; el.style.setProperty("--d", Math.min(k++, 8) * 55 + "ms"); el.classList.add("risen"); revealIO.unobserve(el); });
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
  els.forEach((e) => revealIO.observe(e));
}
/* 숫자가 올라가는 효과 */
export function countUp(el, to, { dur = 900, fmt = (v) => nf.format(Math.round(v)) } = {}) {
  if (!el) return;
  if (reduced() || !to) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(to * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
export const nf1x = new Intl.NumberFormat("ko-KR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export function relTime(ts) {
  const d = ts && ts.toDate ? ts.toDate() : ts instanceof Date ? ts : null; if (!d) return "";
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return "방금"; if (s < 3600) return Math.floor(s / 60) + "분 전"; if (s < 86400) return Math.floor(s / 3600) + "시간 전";
  if (s < 86400 * 7) return Math.floor(s / 86400) + "일 전"; return when(d);
}
export function starRow(n, label = true) {
  const k = Math.max(0, Math.min(5, Math.round(n)));
  return `<span class="srow"${label ? ` role="img" aria-label="별 ${k}개"` : ' aria-hidden="true"'}>${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= k ? "on" : ""}"></i>`).join("")}</span>`;
}

/* ---------- 알림·확인 창 ---------- */
export function toast(msg, bad = false) {
  let box = $(".toasts");
  if (!box) { box = document.createElement("div"); box.className = "toasts"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
  const t = document.createElement("div");
  t.className = "toast" + (bad ? " bad" : "");
  if (bad && window.SFX) window.SFX.play("error");
  t.innerHTML = icon(bad ? "alert" : "check") + "<span>" + esc(msg) + "</span>";
  box.appendChild(t);
  setTimeout(() => { t.style.transition = "opacity 200ms"; t.style.opacity = "0"; setTimeout(() => t.remove(), 220); }, bad ? 4200 : 2400);
}

/* 창 하나를 띄우고 닫는 기본기: 포커스 가두기, Esc, 바깥 누르기, 닫힐 때 원래 자리로 포커스 */
export function openDialog(html, { cls = "", label = "", onClose } = {}) {
  const prev = document.activeElement;
  const scrim = document.createElement("div"); scrim.className = "scrim";
  const dlg = document.createElement("div");
  dlg.className = "dialog " + cls; dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); if (label) dlg.setAttribute("aria-label", label);
  dlg.tabIndex = -1; dlg.innerHTML = html;
  document.body.append(scrim, dlg); document.body.classList.add("no-scroll");
  let closed = false;
  const close = (why) => {
    if (closed) return; closed = true;
    document.removeEventListener("keydown", onKey, true);
    scrim.classList.add("closing"); dlg.classList.add("closing");
    const done = () => { scrim.remove(); dlg.remove(); if (!$(".dialog")) document.body.classList.remove("no-scroll"); if (prev && prev.focus && document.contains(prev)) prev.focus({ preventScroll: true }); };
    if (reduced()) done(); else setTimeout(done, 170);
    if (onClose) onClose(why);
  };
  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); close("esc"); return; }
    if (e.key !== "Tab") return;
    const f = $$('button:not([disabled]), a[href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])', dlg).filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  };
  document.addEventListener("keydown", onKey, true);
  scrim.addEventListener("click", () => close("scrim"));
  dlg.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) close("button"); });
  requestAnimationFrame(() => { const first = dlg.querySelector("[autofocus]") || dlg; first.focus({ preventScroll: true }); });
  return { el: dlg, close };
}
export function confirmBox(title, body, { ok = "확인", cancel = "취소", danger = false } = {}) {
  return new Promise((resolve) => {
    let answer = false;
    const d = openDialog(`<div class="confirm"><h3>${esc(title)}</h3>${body ? (/<(ul|ol|p|div)\b/.test(body) ? `<div class="cf-body">${body}</div>` : `<p>${body}</p>`) : ""}<div class="acts">${cancel ? `<button class="btn ghost" data-close>${esc(cancel)}</button>` : ""}<button class="btn ${danger ? "danger" : "primary"}" data-ok autofocus>${esc(ok)}</button></div></div>`,
      { cls: "sm", label: title, onClose: () => resolve(answer) });
    d.el.querySelector("[data-ok]").addEventListener("click", () => { answer = true; d.close("ok"); });
  });
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) {
    const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (_) {} ta.remove(); return ok;
  }
}
export function busy(btn, on, label) {
  if (!btn) return;
  if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin" aria-hidden="true"></span>' + esc(label || "처리 중…"); }
  else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
}

/* ---------- Firebase 데이터 ---------- */
export const Q = new URLSearchParams(location.search);
export const EMU = Q.get("emu") === "1";
export let db = null, auth = null;
export function initFirebase() {
  if (!window.firebase) throw new Error("no-firebase");
  const cfg = EMU ? { ...FIREBASE_CONFIG, projectId: "demo-portal" } : FIREBASE_CONFIG;
  firebase.initializeApp(cfg);
  db = firebase.firestore(); auth = firebase.auth();
  if (EMU) {
    db.useEmulator("127.0.0.1", 8085); auth.useEmulator("http://127.0.0.1:9099");
    window.__emuSignIn = (email) => auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({ sub: email.replace(/\W/g, ""), email, email_verified: true })));
  }
}
export const TS = () => firebase.firestore.FieldValue.serverTimestamp();
export const DEL = () => firebase.firestore.FieldValue.delete();
const d = (p) => db.doc(p);
export const ms = (t) => (t && t.toMillis ? t.toMillis() : 0);
/* 입장 코드: 4자리 무작위 (crypto). 5분마다 바뀌고, 바로 전 코드는 1분 더 받아 준다 */
export const LAB_ROT = { every: 300000, grace: 60000 }; // 12차: 5분마다 바뀌고, 바로 전 코드는 1분 더 받아 준다
export function labCode4() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(1000 + (a[0] % 9000)); }
/* 입장 코드 크게 보여 주기 (관리자 화면 전용): 코드 + 남은 시간 고리. 자동 바꾸기가 켜져 있으면 이 화면이 바꾼다
   el 안을 그리고, 끄는 함수를 돌려준다 */
export function mountLabCode(el, { onCode, pub } = {}) {
  let P = {}, last = "", t = 0, off = false, trying = false, un = () => {};
  const R = 26, L = 2 * Math.PI * R;
  el.classList.add("lc");
  el.innerHTML = `<span class="lc-code num" data-c>----</span><span class="lc-ring" data-r hidden><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${R}" class="lc-bg"/><circle cx="32" cy="32" r="${R}" class="lc-fg" data-arc style="stroke-dasharray:${L.toFixed(1)}"/></svg><b class="num" data-s></b></span><span class="lc-bar" data-bar hidden><i data-bari></i></span><span class="lc-note" data-n hidden></span>`;
  const C = $("[data-c]", el), ring = $("[data-r]", el), arc = $("[data-arc]", el), sec = $("[data-s]", el), note = $("[data-n]", el), bar = $("[data-bar]", el), bari = $("[data-bari]", el);
  const stop = () => { off = true; clearInterval(t); try { un(); } catch (e) {} };
  const paint = () => {
    if (off) return;
    if (!el.isConnected) return stop(); // 화면을 떠나면 저절로 멈춘다
    const code = P.labCode || "----";
    if (code !== last) { C.textContent = code; if (last) { el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap"); } last = code; if (onCode) onCode(code); }
    const next = ms(P.labNext), rot = !!P.labRotate && !(pub && next <= Date.now()); // 관리자 화면이 꺼져 있으면 코드는 그대로 쓸 수 있으니 시간만 숨긴다
    ring.hidden = !rot; bar.hidden = !rot;
    note.hidden = !rot;
    if (rot) {
      const left = next ? Math.max(0, next - Date.now()) : 0;
      const s = Math.ceil(left / 1000);
      const mmss = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      sec.textContent = s >= 60 ? mmss : String(s);
      arc.style.strokeDashoffset = (L * (1 - left / LAB_ROT.every)).toFixed(1);
      bari.style.width = ((left / LAB_ROT.every) * 100).toFixed(1) + "%";
      el.classList.toggle("soon", s <= 10);
      note.innerHTML = `<b class="num">${mmss}</b> 뒤에 새 코드로 바뀌어요`;
      if ((!next || left <= 0) && !trying && !pub) { trying = true; ops.rotateLab().catch(() => {}).finally(() => { setTimeout(() => { trying = false; }, 3000); }); }
    }
  };
  if (pub) {
    // 17차: 관리자가 아닌 전광판(로그인 안 해도 됨). 누구나 읽는 portal/live에 옮겨 둔 코드를 보여 주기만 하고, 바꾸는 일은 관리자 화면이 한다
    const go = () => { if (off) return; un = ops.watchLive((x) => { const v = x.lab || {}; P = { labCode: v.code || "", labNext: v.next || null, labRotate: !!v.rot }; paint(); }, () => { setTimeout(() => { if (el.isConnected) go(); }, 15000); }); };
    go();
  } else un = ops.watchPriv((p) => { P = p || {}; ops.mirrorLab(P); paint(); });
  t = setInterval(paint, 250);
  return stop;
}
export const api = {
  watchConfig(cb, onErr) { return d("portal/config").onSnapshot((s) => cb(s.exists ? s.data() : null), onErr); },
  async catalog() { const s = await d("portal/catalog").get(); return (s.exists && s.data().games) || {}; },
  async stats() { const s = await d("portal/stats").get(); return s.exists ? s.data() : {}; },
  async ads() { const s = await d("portal/ads").get(), v = s.exists ? s.data() : {}; return { hide: Array.isArray(v.hide) ? v.hide : [] }; },
  async media(gid) { const s = await d("portal_media/" + gid).get(); return s.exists ? s.data() : {}; },
  async file(gid) { const s = await d("portal_files/" + gid).get(); return s.exists ? s.data().html : ""; },
  async reviews(gid) {
    const qs = await db.collection("portal_reviews").where("gid", "==", gid).where("hidden", "==", false).limit(120).get();
    return qs.docs.map((x) => ({ id: x.id, ...x.data() })).sort((a, b) => ms(b.at) - ms(a.at));
  },
  /* 12차: 이 학번이 개발자인지 (발표회 날 입장 화면으로 들어온 개발자도 학번_이름 + 개발자 표시) */
  async isDevSn(sn) {
    for (const p of ["portal_devs/", "idmap/"]) { try { if ((await d(p + sn).get()).exists) return true; } catch (e) {} }
    return false;
  },
  async ensureAnon() { if (!auth.currentUser) await auth.signInAnonymously(); return auth.currentUser.uid; },
  async enter({ sn, name, guest }) {
    // 20차: 이 컴퓨터의 익명 계정을 다음 사람도 이어서 쓴다. 같은 인터넷에서 새 계정은 1시간에 100개쯤까지만 만들 수 있어서,
    // 사람마다 새로 만들면 발표회 중에 입장이 막힌다. 누가 들어왔는지는 visits에 시간과 함께 적는다
    if (auth.currentUser && !auth.currentUser.isAnonymous) await auth.signOut();
    if (!auth.currentUser) {
      for (let i = 0; ; i++) {
        try { await auth.signInAnonymously(); break; }
        catch (e) { if (i >= 3 || !(e && /too-many-requests|quota/.test(e.code || ""))) throw e; await new Promise((r) => setTimeout(r, 4000)); }
      }
    }
    const uid = auth.currentUser.uid, mine = d("portal_sessions/" + uid);
    const visit = () => d("portal_inbox/" + uid).set({ visits: firebase.firestore.FieldValue.arrayUnion({ sn, name, guest: !!guest, at: firebase.firestore.Timestamp.now() }) }, { merge: true }).catch(() => {});
    let had = false; try { had = (await mine.get({ source: "server" })).exists; } catch (e) {}
    if (had) { visit(); return; }
    await api.enterNew({ sn, name, guest, mine }); visit();
  },
  async enterNew({ sn, name, guest, mine }) {
    const put = (c) => mine.set({ sn, name, guest, code: c, at: TS() });
    // 18차: 입장 코드는 묻지 않는다. 서버 규칙이 아직 코드를 확인하니 지금 코드를 읽어서 대신 넣는다 (방금 바뀌었으면 한 번 더)
    const now = async () => { const s = await d("portal/live").get({ source: "server" }); return String(((s.exists && s.data().lab) || {}).code || ""); };
    if (!guest) { try { return await put(await now()); } catch (e) { if (!(e && e.code === "permission-denied")) throw e; await new Promise((r) => setTimeout(r, 1200)); return put(await now()); } }
    // 15차: 선생님은 규칙이 '코드' 칸에서 선생님 번호를 확인한다 (TV 코드를 보내면 늘 틀렸다고 나왔다). 규칙이 TV 코드도 보게 바뀌면 두 번째 줄로 들어간다
    try { await put(sn); } catch (e) { if (!(e && e.code === "permission-denied")) throw e; await put(await now()); }
  },
  async thumb(gid) { const s = await d("portal_thumbs/" + gid).get(); return s.exists ? s.data().img || "" : ""; },
  async peek(gid) { const s = await d("portal_peeks/" + gid).get(); return s.exists ? s.data().shots || [] : []; },
  async profile(id) { const s = await d("portal_profiles/" + id).get(); return s.exists ? s.data() : null; },
  saveProfile(id, p) { return d("portal_profiles/" + id).set({ nick: p.nick, bio: p.bio, avatar: p.avatar, updatedAt: TS() }); },
  async count(gid) { const s = await d("portal_counts/" + gid).get(); return s.exists ? s.data().plays || 0 : 0; },
  async inbox(id) { const s = await d("portal_inbox/" + id).get(); return (s.exists && s.data().read) || {}; },
  saveInbox(id, read) { return d("portal_inbox/" + id).set({ read, updatedAt: TS() }); },
  /* 내 게임들에 달린 한줄평을 실시간으로 (알림·답글용) */
  watchMyReviews(gids, cb, onErr) {
    if (!gids.length) { cb([]); return () => {}; }
    return db.collection("portal_reviews").where("gid", "in", gids.slice(0, 30)).where("hidden", "==", false).limit(200)
      .onSnapshot((qs) => cb(qs.docs.map((x) => ({ id: x.id, ...x.data() })).sort((a, b) => ms(b.at) - ms(a.at))), onErr);
  },
  reply(rid, text) { return d("portal_reviews/" + rid).update({ reply: text ? { text, at: TS() } : null }); },
  async startPlay(gid, ver) {
    const u = await api.ensureAnon(), pid = uid(), base = { gid, uid: u, at: TS(), score: null, ended: false, endedAt: null };
    // 13차: 몇 번째 버전을 플레이했는지 함께 남긴다 (13차 규칙 게시 전이면 버전 없이)
    if (ver && !NO_VER) { try { await d("portal_plays/" + pid).set({ ...base, ver }); } catch (e) { if (!(e && e.code === "permission-denied")) throw e; NO_VER = true; await d("portal_plays/" + pid).set(base); } }
    else await d("portal_plays/" + pid).set(base);
    // 플레이 수(개발자 화면용)는 실패해도 플레이에는 영향을 주지 않는다
    d("portal_counts/" + gid).set({ plays: firebase.firestore.FieldValue.increment(1) }, { merge: true }).catch(() => {});
    return pid;
  },
  endPlay(pid, score, score2) { return d("portal_plays/" + pid).update({ score: score == null ? null : score, ...(score2 !== undefined ? { score2 } : {}), ended: true, endedAt: TS() }); },
  /* 별점 + 통계: 트랜잭션으로 동시에 올려도 합계가 어긋나지 않게 */
  async review({ pid, gid, stars, text, nick, score, rule, tags, dev, ver }) {
    if (ver && !NO_VER) {
      try { return await api._review({ pid, gid, stars, text, nick, score, rule, tags, dev, ver }); }
      catch (e) { if (!(e && e.code === "permission-denied")) throw e; NO_VER = true; } // 13차 규칙 게시 전: 버전 없이
    }
    try { return await api._review({ pid, gid, stars, text, nick, score, rule, tags, dev }); }
    catch (e) { if (e && e.code === "permission-denied" && tags) return api._review({ pid, gid, stars, text, nick, score, rule }); throw e; } // 5차 규칙 게시 전
  },
  async _review({ pid, gid, stars, text, nick, score, rule, tags, dev, ver }) {
    const u = auth.currentUser.uid, sRef = d("portal/stats"), rRef = d("portal_reviews/" + pid);
    let isRecord = false;
    await db.runTransaction(async (tx) => {
      const s = await tx.get(sRef), all = s.exists ? s.data() : {};
      const o = all[gid] || { sum: 0, count: 0, best: null, bestNick: "" };
      // 2가지 규칙 게임은 최고 기록을 랭킹에서만 보여 준다 (여기서는 그대로 둔다)
      const better = score != null && !(rule && rule.two) && (o.best == null || (scoreItem(rule).better === "low" ? score < o.best : score > o.best));
      isRecord = better;
      const sk = "s" + stars;
      const n = { ...o, sum: o.sum + stars, count: o.count + 1, best: better ? score : o.best, bestNick: better ? nick : o.bestNick, [sk]: (o[sk] || 0) + 1 };
      tx.set(rRef, { gid, uid: u, stars, text, nick, hidden: false, at: TS(), ...(tags ? { tags } : {}), ...(dev ? { dev: true } : {}), ...(ver ? { ver } : {}) });
      tx.update(sRef, { [gid]: n, last: pid });
    });
    return { isRecord };
  },
  signOut() { return auth.signOut(); },
  /* 개발자 로그인 (8차): 화면에 쓰는 로그인과 따로 떨어진 '확인용' 앱에서 먼저 구글 로그인을 해 보고,
     등록된 개발자·관리자일 때만 진짜로 로그인한다. 등록되지 않은 계정이면 확인용 앱만 로그아웃하고
     { kind: "unregistered" }를 돌려준다 → 지금 화면(입장한 학생·구경 중)은 그대로 남는다 */
  async google() {
    const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    const P = probe();
    let res;
    try { res = await P.a.signInWithPopup(p); }
    catch (e) {
      const c = e && e.code;
      if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request" || c === "auth/user-cancelled") return { kind: "cancel" };
      // 팝업을 아예 못 쓰는 환경: 예전처럼 이동해서 로그인 (돌아온 뒤 등록 안 된 계정이면 main.js가 바로 로그아웃한다)
      if (c === "auth/operation-not-supported-in-this-environment") { await auth.signInWithRedirect(p); return { kind: "redirect" }; }
      throw e;
    }
    return api._afterProbe(P, res && res.credential);
  },
  async _afterProbe(P, cred) {
    const u = P.a.currentUser, email = (u && u.email) || "";
    let r = { kind: "other" };
    try { r = await api.role(u, P.f); } catch (e) {}
    if (r.kind !== "admin" && r.kind !== "dev") { try { await P.a.signOut(); } catch (e) {} return { kind: r.kind === "unknown" ? "unknown" : "unregistered", email }; }
    try { if (!cred) throw new Error("no-cred"); await auth.signInWithCredential(cred); }
    catch (e) { try { await P.a.signOut(); } catch (_) {} return { kind: "again", role: r.kind, email }; } // 한 번 더 눌러서 끝낸다
    try { await P.a.signOut(); } catch (e) {}
    return { kind: r.kind, email };
  },
  /* 확인을 마친 계정으로 한 번 더 로그인 (위에서 자격 증명을 넘기지 못했을 때, 사용자가 다시 눌러서) */
  async googleDirect() {
    const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    try { await auth.signInWithPopup(p); return { kind: "ok" }; }
    catch (e) { const c = e && e.code; if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return { kind: "cancel" }; throw e; }
  },
  /* 로그인한 구글 계정이 관리자·개발자인지 확인 (f: 어느 앱의 Firestore로 볼지)
     인터넷 문제로 확인하지 못하면 unknown (그때는 로그아웃시키지 않는다) */
  async role(user, f) {
    if (!user || user.isAnonymous) return { kind: "visitor" };
    const D = (p) => (f || db).doc(p);
    const denied = (e) => e && e.code === "permission-denied";
    const m = SCHOOL_RE.exec((user.email || "").trim());
    if (m) {
      let net = false;
      try { const s = await D("portal_devs/" + m[1]).get(); if (s.exists) return { kind: "dev", sn: m[1], name: s.data().displayName || "" }; } catch (e) { if (!denied(e)) net = true; }
      // 주제 선정 게시판 명단에 있는 부원은 따로 등록하지 않아도 개발자
      try { const s = await D("idmap/" + m[1]).get(); if (s.exists) return { kind: "dev", sn: m[1], name: "", roster: true }; } catch (e) { if (!denied(e)) net = true; }
      return net ? { kind: "unknown", email: user.email } : { kind: "school", sn: m[1], email: user.email };
    }
    try { await D("portal/private").get(); return { kind: "admin", email: user.email }; } catch (e) { if (!denied(e)) return { kind: "unknown", email: user.email }; }
    // 관리자가 메일 주소로 등록한 개발자 (선생님 등 학번이 없는 계정)
    try { const s = await D("portal_devmail/" + mailKey(user.email)).get(); if (s.exists && /^t\d{4}$/.test(String(s.data().sn || ""))) return { kind: "dev", sn: s.data().sn, name: s.data().name || "", byMail: true }; }
    catch (e) { if (!denied(e)) return { kind: "unknown", email: user.email }; }
    return { kind: "other", email: user.email };
  }
};
/* 확인용 앱: 로그인 정보를 저장하지 않는다 (NONE). 확인이 끝나면 늘 로그아웃 */
let probeApp = null;
function probe() {
  if (!probeApp) {
    probeApp = firebase.initializeApp(EMU ? { ...FIREBASE_CONFIG, projectId: "demo-portal" } : FIREBASE_CONFIG, "probe");
    const a = probeApp.auth(), f = probeApp.firestore();
    if (EMU) { f.useEmulator("127.0.0.1", 8085); a.useEmulator("http://127.0.0.1:9099"); }
    a.setPersistence(firebase.auth.Auth.Persistence.NONE).catch(() => {});
  }
  return { a: probeApp.auth(), f: probeApp.firestore() };
}
/* 점검용 (에뮬레이터에서만): 팝업 대신 가짜 구글 자격 증명으로 개발자 로그인 과정을 그대로 밟는다 */
export function emuDevLogin(email) {
  const P = probe(), cred = firebase.auth.GoogleAuthProvider.credential(JSON.stringify({ sub: email.replace(/\W/g, ""), email, email_verified: true }));
  return P.a.signInWithCredential(cred).then(() => api._afterProbe(P, cred));
}

/* ---------- 3차: 랭킹 · 좌석 · 운영 기기 ---------- */
/* 컴퓨터실: 6열 × 4줄 = 24자리. 한 줄의 번호는 왼쪽부터 1·2 | 3·4 | 5·6 (짝 사이가 통로).
   벽 쪽 자리(1·7·13·19, 6·12·18·24)는 통로가 없어 기본으로 '사용 안 함' */
export const SEAT = { count: 24, cols: 6, wall: [1, 6, 7, 12, 13, 18, 19, 24], longMin: 10, doneMin: 5 };
export const FEAT_DEFAULT = { rankOn: false, seatOn: false, rewardTop: 3, rewardCap: 2, rankDup: false, devPlay: false, sfx: true, rankOff: [], rvHide: false, autoPub: false, rankHide: false };
/* 게임 제출 마감 (11차 변경): 2026-12-27(일) 24:00 = 12-28 00:00. 이때부터 '바로 공개'는 저절로 꺼지고 '검토 후 공개'가 된다 (보안 규칙도 같은 시각) */
export const AUTO_PUB_END = Date.parse("2026-12-29T12:00:00+09:00"); // 12월 29일(화) 낮 12시까지 (14차에서 반나절 늘림)
// 15차: 마감 뒤에도 스튜디오는 열어 두고 '검토 요청'으로 받는다. 관리자가 따로 막는 시각을 정하지 않았으면(= 마감 시각 이전 값) 이때까지
export const REVIEW_END = Date.parse("2027-03-01T00:00:00+09:00");
export function autoPubOn(feat) { return !!(feat && feat.autoPub) && Date.now() < AUTO_PUB_END; }
/* 21차: '모두에게 공개' 단계에서는 개발자가 게임을 고치거나 지우지(삭제 요청 포함) 못한다.
   화면은 이 함수로 막고, 서버는 기존 규칙의 portal/config.devLockAt(이 시각이 지나면 개발자 게임 쓰기 막힘)으로 막는다.
   관리자가 단계를 '모두에게 공개'로 바꾸면 devLockAt을 그 순간으로, 다른 단계로 바꾸면 REVIEW_END로 되돌린다 */
export const isOpenPhase = (cfg) => !!(cfg && cfg.siteOpen && cfg.playMode === "all" && cfg.phase === "open");
/* 7차: 게임별 랭킹 끄기 (같은 최고 점수가 너무 많을 때) */
export function rankOffFor(feat, gid) { return !!(feat && Array.isArray(feat.rankOff) && feat.rankOff.includes(gid)); }
/* 같은 사람 구분용 표시: 학번·이름을 그대로 두지 않고 짧은 해시로만 (랭킹에서 한 사람은 최고 기록 하나만) */
export async function whoKey(sn, name) {
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hgp26|" + sn + "|" + String(name || "").replace(/\s+/g, "")));
    return Array.from(new Uint8Array(buf).slice(0, 6), (b) => b.toString(16).padStart(2, "0")).join("");
  } catch (e) { return ""; }
}
/* 이 컴퓨터의 자리 번호 (운영 화면에서 정함, 이 브라우저에만 저장. 8차부터 서버에도 '자리 ↔ 컴퓨터' 연결을 남긴다) */
let FEAT_NOW = {};
/* 이 컴퓨터(브라우저)를 가리키는 무작위 이름. 학번·이름과는 상관없다 */
export function deviceId() {
  try {
    let v = localStorage.getItem("ks-dev");
    if (!v || !/^[0-9a-f]{12}$/.test(v)) { const a = new Uint8Array(6); crypto.getRandomValues(a); v = Array.from(a, (x) => x.toString(16).padStart(2, "0")).join(""); localStorage.setItem("ks-dev", v); }
    return localStorage.getItem("ks-dev") === v ? v : "";
  } catch (e) { return ""; }
}
/* 서버에 연결해 둔 자리 번호 (관리자가 연결을 풀었는지 알아보려고 기억해 둔다) */
export function seatLinked() { try { return Number(localStorage.getItem("ks-seat-link")) || 0; } catch (e) { return 0; } }
function setSeatLinked(n) { try { if (n) localStorage.setItem("ks-seat-link", String(n)); else localStorage.removeItem("ks-seat-link"); } catch (e) {} }
/* 이 컴퓨터의 자리 연결 확인: 관리자가 풀었거나 다른 컴퓨터로 바뀌었으면 이 컴퓨터의 자리 번호를 지운다.
   돌려주는 값: "ok" · "cleared"(지웠음) · "unknown"(확인 못 함) */
export async function checkSeatLink() {
  const n = mySeat();
  if (!n || seatLinked() !== n) return "ok"; // 연결을 남긴 적 없는 컴퓨터(8차 전)는 건드리지 않는다
  try {
    const a = await ops.seatLinkOf(n);
    if (a && a.dev === deviceId()) return "ok";
    setMySeat(0); setSeatLinked(0);
    return "cleared";
  } catch (e) { return "unknown"; }
}
export function mySeat() { try { const n = Number(localStorage.getItem("ks-seat")); return Number.isInteger(n) && n >= 1 && n <= 39 ? n : 0; } catch (e) { return 0; } }
export function setMySeat(n) { try { if (n) localStorage.setItem("ks-seat", String(n)); else localStorage.removeItem("ks-seat"); return true; } catch (e) { return false; } }
/* 랭킹 정리 (7차): 점수 순 → 같으면 먼저 기록한 사람이 위 → 같은 사람은 최고 기록 하나만. 같은 점수라도 등수는 모두 다르다
   rule: 게임의 scoreRule (예전처럼 "high"/"low" 글자만 넘겨도 된다) */
const asRule = (r) => (typeof r === "string" ? { better: r } : r || { better: "high" });
export function rankList(runs, rule, n = 10, dup = false) {
  rule = asRule(rule);
  const two = !!rule.two, low = scoreItem(rule).better === "low";
  const key = (x) => (two ? rankKey(x.score, x.score2, rule) : low ? -x.score : x.score);
  const sorted = runs.filter((x) => x && typeof x.score === "number").sort((a, b) => key(b) - key(a) || ms(a.at) - ms(b.at) || String(a.id).localeCompare(String(b.id)));
  const seen = new Set(), out = [];
  for (const r of sorted) {
    if (r.who && !dup) { if (seen.has(r.who)) continue; seen.add(r.who); }
    out.push({ ...r, rank: out.length + 1 });
    if (out.length >= n) break;
  }
  return out;
}
/* 11차: 1·2·3등 기록이 모두 똑같으면 순위가 의미 없으니 그 게임 랭킹은 저절로 꺼진다 (기획자가 끄지 않아도) */
export function tiedTop(top, rule) {
  if (!Array.isArray(top) || top.length < 3) return false;
  const two = !!asRule(rule).two, k = (x) => (two ? x.score + "|" + (x.score2 == null ? "" : x.score2) : String(x.score));
  return k(top[0]) === k(top[1]) && k(top[1]) === k(top[2]);
}
export const RANK_TIE_MSG = "1·2·3등 기록이 모두 똑같아서 이 게임은 랭킹이 저절로 꺼졌어요.";
/* 12차: 개발자 강조 표시 (게임 카드·상세·답글·한줄평·랭킹 어디서나 같은 모양) */
export const devBadge = (small) => `<span class="dev-badge${small ? " sm" : ""}" title="이 포털에 게임을 올린 동아리 개발자"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.3 6.2 6.2 2.3-6.2 2.3L12 19.5l-2.3-6.2L3.5 11l6.2-2.3z"/></svg>개발자</span>`;
export function rankRows(top, rule, { mine = "", verChip = false } = {}) {
  return top.map((x) => `<li class="rk-row r${x.rank <= 3 ? x.rank : ""}${x.id === mine ? " me" : ""}${x.dev ? " is-dev" : ""}"><span class="rk-n num" aria-label="${x.rank}등">${x.rank <= 3 ? icon("medal") : ""}<b>${x.rank}</b></span><span class="rk-nick"><span class="rk-nm">${esc(x.nick || "익명")}</span>${x.dev ? devBadge(true) : ""}${verChip ? `<span class="vchip" title="v${x.ver || 1}에서 플레이">v${x.ver || 1}</span>` : ""}</span><span class="rk-score num">${esc(runText(x, rule))}</span><span class="rk-when">${esc(relTime(x.at))}</span></li>`).join("");
}
export function elapsedMin(ts) { const t = ms(ts); return t ? Math.max(0, Math.floor((Date.now() - t) / 60000)) : 0; }
export const ops = {
  watchFeatures(cb) { return d("portal/features").onSnapshot((s) => { FEAT_NOW = s.exists ? s.data() : {}; cb(FEAT_NOW, true); }, () => cb({}, false)); },
  // 5차 규칙 전이면 새 스위치(rankDup·devPlay·sfx)를 빼고 저장하고 "v4"를 돌려준다
  async saveFeatures(f) {
    const base = { rankOn: !!f.rankOn, seatOn: !!f.seatOn, rewardTop: f.rewardTop | 0, rewardCap: f.rewardCap | 0, updatedAt: TS() };
    try { await d("portal/features").set({ ...base, rankDup: !!f.rankDup, devPlay: !!f.devPlay, sfx: f.sfx !== false }, { merge: true }); return "v5"; }
    catch (e) { if (!(e && e.code === "permission-denied")) throw e; await d("portal/features").set(base); return "v4"; }
  },
  // 7차 스위치(게임별 랭킹 끄기·평가 숨기기·바로 공개)는 따로 저장한다 (다른 설정을 건드리지 않게)
  // 8차 고침: 보안 규칙은 랭킹·좌석 기본 설정(rankOn·seatOn·rewardTop·rewardCap)이 늘 있어야 저장을 받아 준다.
  // 한 번도 '저장'을 누르지 않았으면 이 값들이 없어서 스위치 저장이 막혔다 → 지금 값(없으면 기본값)을 같이 보낸다
  setFeat(part) {
    const c = { ...FEAT_DEFAULT, ...FEAT_NOW };
    return d("portal/features").set({ rankOn: !!c.rankOn, seatOn: !!c.seatOn, rewardTop: c.rewardTop | 0, rewardCap: c.rewardCap | 0, ...part, updatedAt: TS() }, { merge: true });
  },
  /* 발표회 단계 (8차): 설정을 미리 정해 둔 값으로 한 번에 바꾼다 (게임별 랭킹 끄기는 그대로) */
  async applyPhase(cfgPart, featPart) {
    const b = db.batch();
    b.set(d("portal/config"), { ...cfgPart, updatedAt: TS() }, { merge: true });
    b.set(d("portal/features"), { ...featPart, updatedAt: TS() }, { merge: true });
    return b.commit();
  },
  /* ----- 8차: 자리 ↔ 컴퓨터 연결 -----
     자리 번호를 정하면 서버에 '이 자리는 이 컴퓨터' 기록을 남긴다 (portal_seatpc/{자리}, portal_seatdev/{기기}).
     한 자리에 컴퓨터 하나, 컴퓨터 하나에 자리 하나. 연결을 푸는 건 관리자만 */
  async seatLinkOf(n) { const s = await d("portal_seatpc/" + n).get(); return s.exists ? s.data() : null; },
  async devLinkOf(dev) { if (!dev) return null; const s = await d("portal_seatdev/" + dev).get(); return s.exists ? s.data() : null; },
  /* 이 컴퓨터를 n번 자리로 연결. 이미 다른 컴퓨터가 쓰는 자리면 seat-taken, 이 컴퓨터가 다른 자리면 pc-has-seat.
     보안 규칙(8차) 게시 전이면 old-rules를 돌려준다 (그때는 이 컴퓨터에만 저장) */
  async bindSeat(n) {
    const dev = deviceId();
    if (!dev) { const e = new Error("storage"); e.code = "storage"; throw e; }
    let a, b;
    try { [a, b] = await Promise.all([ops.seatLinkOf(n), ops.devLinkOf(dev)]); }
    catch (e) { if (e && e.code === "permission-denied") return "old-rules"; throw e; }
    if (a && a.dev === dev && b && b.seat === n) { setSeatLinked(n); return "same"; }
    if (a && a.dev !== dev) { const e = new Error("seat-taken"); e.code = "seat-taken"; e.at = a.at; throw e; }
    if (b && b.seat !== n) { const e = new Error("pc-has-seat"); e.code = "pc-has-seat"; e.seat = b.seat; throw e; }
    const w = db.batch();
    if (!a) w.set(d("portal_seatpc/" + n), { dev, at: TS() });
    if (!b) w.set(d("portal_seatdev/" + dev), { seat: n, at: TS() });
    await w.commit();
    setSeatLinked(n);
    return "linked";
  },
  /* 관리자: n번 자리 연결 풀기 (그 자리의 컴퓨터 쪽 기록도 함께) */
  async unlinkSeat(n) {
    const a = await ops.seatLinkOf(n), w = db.batch();
    w.delete(d("portal_seatpc/" + n));
    if (a && a.dev) w.delete(d("portal_seatdev/" + a.dev));
    return w.commit();
  },
  async unlinkAllSeats() {
    const [p, q] = await Promise.all([db.collection("portal_seatpc").get(), db.collection("portal_seatdev").get()]);
    const refs = p.docs.map((x) => x.ref).concat(q.docs.map((x) => x.ref));
    for (let i = 0; i < refs.length; i += 400) { const w = db.batch(); refs.slice(i, i + 400).forEach((r) => w.delete(r)); await w.commit(); }
    return p.size;
  },
  watchSeatLinks(cb, onErr) { return db.collection("portal_seatpc").onSnapshot((qs) => cb(Object.fromEntries(qs.docs.map((x) => [Number(x.id), x.data()]))), onErr || (() => {})); },
  runsRef(gid) { return db.collection("portal_ranks").doc(gid).collection("runs"); },
  // 2가지 규칙은 정렬 키(rk) 하나로, 한 가지 규칙은 점수로 정렬해서 가져온다 (색인을 따로 만들 필요 없음)
  // 같은 점수가 많아도 '먼저 기록한 사람'이 빠지지 않게 넉넉히 가져온다
  runsQuery(gid, rule, n) {
    rule = asRule(rule);
    return rule.two ? ops.runsRef(gid).orderBy("rk", "desc").limit(n) : ops.runsRef(gid).orderBy("score", scoreItem(rule).better === "low" ? "asc" : "desc").limit(n);
  },
  async runs(gid, rule, n = 60) {
    const qs = await ops.runsQuery(gid, rule, n).get();
    return qs.docs.map((x) => ({ id: x.id, ...x.data() }));
  },
  watchRuns(gid, rule, n, cb, onErr) {
    return ops.runsQuery(gid, rule, n).onSnapshot((qs) => cb(qs.docs.map((x) => ({ id: x.id, ...x.data() })), qs), onErr || (() => {}));
  },
  async addRun(gid, pid, { score, score2, rule, who, seat, nick, dev, ver }) {
    const d = { score, nick: nick || "", who: who || "", seat: seat || 0, uid: auth.currentUser.uid, at: TS(), ...(dev ? { dev: true } : {}) };
    if (rule && rule.two) { d.score2 = score2 == null ? null : score2; d.rk = rankKey(score, score2, rule); }
    if (ver && !NO_VER) { try { return await ops.runsRef(gid).doc(pid).set({ ...d, ver }); } catch (e) { if (!(e && e.code === "permission-denied")) throw e; NO_VER = true; } }
    return ops.runsRef(gid).doc(pid).set(d);
  },
  runNick(gid, pid, nick) { return ops.runsRef(gid).doc(pid).update({ nick }); },
  addReward(pid, { gid, rank, score, score2, who, seat }) { return d("portal_rewards/" + pid).set({ gid, rank, score, ...(score2 !== undefined ? { score2 } : {}), nick: "", who: who || "", seat: seat || 0, uid: auth.currentUser.uid, at: TS(), given: false, givenAt: null }); },
  rewardNick(pid, nick) { return d("portal_rewards/" + pid).update({ nick }); },
  watchRewards(cb, onErr) { return db.collection("portal_rewards").orderBy("at", "desc").limit(300).onSnapshot((qs) => cb(qs.docs.map((x) => ({ id: x.id, ...x.data() }))), onErr); },
  giveReward(pid, given) { return d("portal_rewards/" + pid).update({ given, givenAt: given ? TS() : null }); },
  watchSeats(cb, onErr) { return db.collection("portal_seats").onSnapshot((qs) => cb(qs.docs.map((x) => ({ n: Number(x.id), ...x.data() })).filter((x) => x.n > 0).sort((a, b) => a.n - b.n)), onErr); },
  setSeat(n, state) { return d("portal_seats/" + n).set({ state, since: TS(), uid: "", gid: "", last: null }); },
  staffSeat(n, state, keepLast) { return d("portal_seats/" + n).update({ state, since: TS(), uid: "", gid: "", ...(keepLast ? {} : { last: null }) }); },
  takeSeat(n) { return d("portal_seats/" + n).update({ state: "busy", uid: auth.currentUser.uid, since: TS() }); },
  seatGame(n, gid) { return d("portal_seats/" + n).update({ gid }); },
  releaseSeat(n, last) { return d("portal_seats/" + n).update({ state: "free", uid: "", gid: "", since: TS(), last: last ? { at: TS(), gid: last.gid || "", rank: last.rank | 0 } : null }); },
  async isStaff(user) {
    if (!user) return false;
    try { return (await d("portal_staff/" + user.uid).get()).exists; } catch (e) { return false; }
  },
  /* 운영 기기 종류: 이름 옆에 '컴퓨터 / 태블릿'으로 보여 준다 */
  deviceKind() {
    const ua = navigator.userAgent || "", touch = (navigator.maxTouchPoints || 0) > 1;
    if (/iPad|Tablet|SM-T|SM-X|Tab/i.test(ua) || (/Macintosh/.test(ua) && touch) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return "tablet";
    if (/iPhone|Android.*Mobile|Mobile/i.test(ua)) return "phone";
    return "pc";
  },
  async staffJoin(code, label) {
    if (auth.currentUser) await auth.signOut();
    await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
    const cred = await auth.signInAnonymously();
    const ref = d("portal_staff/" + cred.user.uid), base = { code, label: label || "", at: TS() };
    // 기기 종류(kind)는 5차 규칙부터 저장된다. 4차 규칙이면 종류 없이 다시 저장
    try { await ref.set({ ...base, kind: ops.deviceKind() }); }
    catch (e) {
      if (e && e.code === "permission-denied") { try { await ref.set(base); return; } catch (e2) { await auth.signOut(); throw e2; } }
      await auth.signOut(); throw e;
    }
  },
  async staffLeave() { try { localStorage.removeItem("ks-staffdev"); } catch (e) {} const u = auth.currentUser; if (u) { try { await d("portal_staff/" + u.uid).delete(); } catch (e) {} } await auth.signOut(); },
  async staffList() { const qs = await db.collection("portal_staff").get(); return qs.docs.map((x) => ({ id: x.id, ...x.data() })); },
  dropStaff(id) { return d("portal_staff/" + id).delete(); },
  renameStaff(id, label) { return d("portal_staff/" + id).update({ label: String(label || "").slice(0, 20) }); },

  /* ----- 5차: 입장 코드 5분마다 바꾸기 -----
     관리자 계정으로 띄운 화면(전광판·입장 코드 크게 띄우기)이 시간이 되면 코드를 바꾼다.
     여러 화면이 함께 켜져 있어도 transaction으로 한 번만 바뀐다. 바로 전 코드도 잠깐(LAB_ROT.grace) 받아 준다 */
  watchPriv(cb, onErr) { return d("portal/private").onSnapshot((s) => cb(s.exists ? s.data() : {}), onErr || (() => {})); },
  /* 17차: 관리자 화면이 입장 코드를 portal/live에 옮겨 둔다. 그래서 로그인 안 한 전광판에도 보인다 (선생님 번호 같은 다른 값은 옮기지 않는다) */
  mirrorLab(p) {
    if (!p || !p.labCode) return;
    const k = [p.labCode, ms(p.labNext), !!p.labRotate].join("|"); if (k === ops._mir) return; ops._mir = k;
    d("portal/live").set({ lab: { code: p.labCode, next: p.labNext || null, rot: !!p.labRotate } }, { merge: true }).catch(() => { ops._mir = ""; });
  },
  async rotateLab(force) {
    const ref = d("portal/private");
    return db.runTransaction(async (tx) => {
      const s = await tx.get(ref), p = s.exists ? s.data() : {};
      if (!force && (!p.labRotate || Date.now() < ms(p.labNext) - 1500)) return false;
      let code = labCode4(); while (code === p.labCode || code === p.labPrev) code = labCode4();
      const now = Date.now();
      tx.set(ref, { labCode: code, labPrev: p.labCode || "", labPrevUntil: firebase.firestore.Timestamp.fromMillis(now + LAB_ROT.grace), labNext: firebase.firestore.Timestamp.fromMillis(now + LAB_ROT.every) }, { merge: true });
      tx.set(d("portal/live"), { lab: { code, next: firebase.firestore.Timestamp.fromMillis(now + LAB_ROT.every), rot: !!p.labRotate } }, { merge: true });
      return true;
    });
  },

  /* ----- 4차: 전광판 설정 · 키캡 · 대기 줄 · 체험 끝 기록 · 기기 점검 ----- */
  watchLive(cb, onErr) { return d("portal/live").onSnapshot((s) => cb({ ...LIVE_DEFAULT, ...(s.exists ? s.data() : {}) }, s.exists), onErr || (() => {})); },
  async saveLive(patch, cut) {
    const ref = d("portal/live");
    return db.runTransaction(async (tx) => {
      const s = await tx.get(ref), x = { ...LIVE_DEFAULT, ...(s.exists ? s.data() : {}), ...patch };
      const total = Math.max(0, Math.min(500, x.keycapTotal | 0)), left = Math.max(0, Math.min(total, x.keycapLeft | 0));
      tx.set(ref, { keycapTotal: total, keycapLeft: left, ticker: String(x.ticker || "").slice(0, 400), cut: cut ? { kind: cut.kind, n: cut.n | 0, at: TS() } : (s.exists ? s.data().cut || null : null), lab: x.lab || null, updatedAt: TS() });
      return left;
    });
  },
  /* 키캡 하나 주기: 남은 수를 1 줄이고 전광판에 축하 화면(마지막 하나면 '소진') */
  async giveKeycap(delta = -1) {
    const ref = d("portal/live");
    return db.runTransaction(async (tx) => {
      const s = await tx.get(ref), x = { ...LIVE_DEFAULT, ...(s.exists ? s.data() : {}) };
      const left = x.keycapLeft + delta;
      if (left < 0) { const e = new Error("none"); e.code = "none"; throw e; }
      if (left > x.keycapTotal) { const e = new Error("full"); e.code = "full"; throw e; }
      tx.set(ref, { keycapTotal: x.keycapTotal, keycapLeft: left, ticker: x.ticker || "", cut: delta < 0 ? { kind: left ? "keycap" : "soldout", n: left, at: TS() } : (x.cut || null), lab: x.lab || null, updatedAt: TS() });
      return left;
    });
  },
  watchQueue(cb, onErr) { return db.collection("portal_queue").where("state", "==", "wait").onSnapshot((qs) => cb(qs.docs.map((x) => ({ id: x.id, ...x.data() })).sort((a, b) => (ms(a.at) || Date.now()) - (ms(b.at) || Date.now()))), onErr); },
  addQueue(people, note) { return db.collection("portal_queue").add({ people, note: note || "", state: "wait", seats: [], at: TS(), upd: TS() }); },
  leaveQueue(id) { return d("portal_queue/" + id).update({ state: "left", upd: TS() }); },
  /* 팀을 자리로 안내: 고른 자리를 '안내 중'으로 바꾸고 대기 줄에서 뺀다 (한 번에) */
  seatGroup(qid, seats) {
    const b = db.batch();
    seats.forEach((n) => b.update(d("portal_seats/" + n), { state: "held", since: TS(), uid: "", gid: "" }));
    if (qid) b.update(d("portal_queue/" + qid), { state: "seated", seats, upd: TS() });
    return b.commit();
  },
  addDone({ seat, gid, rank, who }) { return d("portal_done/" + auth.currentUser.uid).set({ seat: seat | 0, gid, rank: rank | 0, who: who || "", at: TS(), stamped: false, stampedAt: null }); },
  watchDone(cb, onErr) { return db.collection("portal_done").orderBy("at", "desc").limit(400).onSnapshot((qs) => cb(qs.docs.map((x) => ({ id: x.id, ...x.data() }))), onErr); },
  stampDone(id, on) { return d("portal_done/" + id).update({ stamped: on, stampedAt: on ? TS() : null }); },
  ping(id) { return d("portal_pings/" + id).set({ at: TS(), v: APP_V }); },
  watchPings(cb, onErr) { return db.collection("portal_pings").onSnapshot((qs) => cb(Object.fromEntries(qs.docs.map((x) => [x.id, x.data()]))), onErr); }
};

/* ---------- 4차: 도장판 · 전광판 · 자리 추천 ---------- */
export const APP_V = "8.0";
/* 예전 우리 도장판 5칸. 14차(12/29)부터 도장판은 학교가 나눠 주는 것을 쓴다 → 방문자 화면·전광판·인쇄물에서는 쓰지 않고, 꺼 둔 운영 화면(staff.js)에만 남아 있다 */
export const STAMP = {
  cells: 5,
  prizes: { 1: "간식", 3: "간식", 5: "키캡" },
  keycapNote: "키캡은 준비한 수량이 다 떨어지면 더 좋은 간식으로 대신 드려요."
};
export const LIVE_DEFAULT = { keycapTotal: 0, keycapLeft: 0, ticker: "", cut: null };
/* 자리 위치: 한 줄은 1·2 | 3·4 | 5·6, 통로는 2와 3 사이, 4와 5 사이에만 있다. 1·6은 벽 쪽 막다른 자리 */
export function seatPos(n) { return { row: Math.floor((n - 1) / SEAT.cols), c: ((n - 1) % SEAT.cols) + 1 }; }
const AISLES = [2, 4]; // 이 칸 오른쪽이 통로
/* 같이 온 사람 수에 맞춰 빈자리를 고른다. 1명은 통로 옆 1인석(2·5)부터, 2명은 가운데 짝(3·4)부터,
   3~4명은 한 줄에, 5명 이상은 앞뒤 두 줄에. 큰 팀이 앉을 줄은 되도록 남겨 둔다 */
export function pickSeats(seats, k) {
  const free = seats.filter((x) => x.state === "free").map((x) => x.n).sort((a, b) => a - b);
  const set = new Set(free);
  if (!k || free.length < k) return { seats: free.slice(0, k), kind: "short", need: k - free.length };
  const rows = Math.ceil(Math.max(SEAT.count, ...free) / SEAT.cols);
  const rowFree = (r) => free.filter((n) => seatPos(n).row === r);
  function cost(pick) {
    let c = 0;
    const byRow = {};
    pick.forEach((n) => { const p = seatPos(n); (byRow[p.row] = byRow[p.row] || []).push(p.c); });
    const used = Object.keys(byRow).map(Number);
    c += (used.length - 1) * 12;
    used.forEach((r) => {
      const cs = byRow[r].sort((a, b) => a - b), lo = cs[0], hi = cs[cs.length - 1];
      c += (hi - lo + 1 - cs.length) * 4;                           // 사이에 빈 칸
      c += AISLES.filter((a) => a >= lo && a < hi).length * 2;       // 통로 건너기
      cs.forEach((x) => { if (x === 1 || x === SEAT.cols) c += 3; }); // 벽 쪽 막다른 자리
      const base = r * SEAT.cols;
      if (k % 2 === 1) { const has3 = cs.includes(3), has4 = cs.includes(4); if (has3 !== has4 && set.has(base + (has3 ? 4 : 3))) c += 3; } // 짝 자리 깨기
      c += (rowFree(r).length - cs.length) * 0.5;                    // 줄을 꽉 채울수록 좋다 (큰 팀 자리 남기기)
    });
    return c;
  }
  let best = null;
  const tryPool = (pool) => {
    const cur = [];
    (function go(i) {
      if (cur.length === k) { const c = cost(cur); if (!best || c < best.c) best = { c, seats: cur.slice() }; return; }
      if (pool.length - i < k - cur.length) return;
      cur.push(pool[i]); go(i + 1); cur.pop(); go(i + 1);
    })(0);
  };
  for (let r = 0; r < rows; r++) if (rowFree(r).length >= k) tryPool(rowFree(r));
  if (!best && k > 1) for (let r = 0; r + 1 < rows; r++) { const pool = rowFree(r).concat(rowFree(r + 1)); if (pool.length >= k && pool.length <= 14) tryPool(pool); }
  if (best) return { seats: best.seats, kind: new Set(best.seats.map((n) => seatPos(n).row)).size > 1 ? "two" : "row" };
  return { seats: free.slice(0, k), kind: "scatter" };
}

/* ---------- 이미지 처리: 해상도를 먼저 줄이고, 그래도 크면 화질을 조금씩 ---------- */
let webpOK = null;
function canWebp() {
  if (webpOK == null) { const c = document.createElement("canvas"); c.width = c.height = 2; webpOK = c.toDataURL("image/webp").startsWith("data:image/webp"); }
  return webpOK;
}
async function bitmap(file) {
  if (!file || !/^image\/(png|jpe?g|webp|gif|bmp)$/i.test(file.type)) throw new Error("이미지 파일(PNG, JPG, WEBP)만 올릴 수 있어요.");
  if (file.size > 25 * 1024 * 1024) throw new Error("이미지가 너무 커요 (25MB 이하).");
  try { return await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch (e) { throw new Error("이미지를 읽지 못했어요. 다른 파일로 다시 해 주세요."); }
}
function draw(bmp, sx, sy, sw, sh, w, h) {
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}
function encode(c, maxChars) {
  const type = canWebp() ? "image/webp" : "image/jpeg";
  for (let q = 0.86; q >= 0.5; q -= 0.08) { const u = c.toDataURL(type, q); if (u.length <= maxChars) return u; }
  return null;
}
/* aspect: 'square' | '16:9' | null(비율 유지). long: 긴 쪽 최대 길이 */
async function process(file, { aspect, long, maxChars, noAlpha }) {
  const bmp = await bitmap(file);
  let sx = 0, sy = 0, sw = bmp.width, sh = bmp.height;
  if (aspect === "square") { const s = Math.min(sw, sh); sx = (sw - s) / 2; sy = (sh - s) / 2; sw = sh = s; }
  if (aspect === "16:9") { const r = 16 / 9; if (sw / sh > r) { const nw = sh * r; sx = (sw - nw) / 2; sw = nw; } else { const nh = sw / r; sy = (sh - nh) / 2; sh = nh; } }
  if (noAlpha) {
    const t = draw(bmp, sx, sy, sw, sh, Math.min(256, sw), Math.min(256, sh)), px = t.getContext("2d").getImageData(0, 0, t.width, t.height).data;
    for (let i = 3; i < px.length; i += 4) if (px[i] < 250) { bmp.close && bmp.close(); throw new Error("투명한 부분이 있는 이미지는 안 돼요. 배경을 색으로 꽉 채운 그림으로 올려 주세요."); }
  }
  let scale = Math.min(1, long / Math.max(sw, sh));
  for (let tries = 0; tries < 6; tries++) {
    const c = draw(bmp, sx, sy, sw, sh, sw * scale, sh * scale), u = encode(c, maxChars);
    if (u) { bmp.close && bmp.close(); return { url: u, w: c.width, h: c.height }; }
    scale *= 0.82;
  }
  bmp.close && bmp.close();
  throw new Error("이미지를 충분히 줄이지 못했어요. 더 단순한 이미지로 해 주세요.");
}
/* 이미 올라간 그림(data URL)을 작게 다시 만들기: 카드 그림·미리보기용 (관리자가 공개할 때) */
export async function shrinkUrl(src, { w, h, maxChars }) {
  const img = new Image(); img.decoding = "async"; img.src = src; await img.decode();
  let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
  if (h) { const r = w / h; if (sw / sh > r) { const nw = sh * r; sx = (sw - nw) / 2; sw = nw; } else { const nh = sw / r; sy = (sh - nh) / 2; sh = nh; } }
  let scale = Math.min(1, w / sw);
  for (let tries = 0; tries < 6; tries++) {
    const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(sw * scale)); c.height = Math.max(1, Math.round(sh * scale));
    const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const u = encode(c, maxChars); if (u) return u;
    scale *= 0.82;
  }
  return "";
}
export const media = {
  icon: (f) => process(f, { aspect: "square", long: 256, maxChars: BUDGET.icon, noAlpha: true }),
  cover: (f) => process(f, { aspect: "16:9", long: 1600, maxChars: BUDGET.cover }),
  shot: (f) => process(f, { aspect: null, long: 1280, maxChars: BUDGET.shot }),
  ad: (f) => process(f, { aspect: "16:9", long: 1280, maxChars: BUDGET.ad }),
  avatar: (f) => process(f, { aspect: "square", long: 192, maxChars: BUDGET.avatar })
};

/* ---------- 게임 파일 검사 ---------- */
/* 공개 목록(catalog)에 들어가는 게임 정보 (관리자 공개·개발자 바로 공개 공용) */
export function catalogEntry(g) { return { title: g.title, tagline: g.tagline || "", desc: g.desc || "", howto: g.howto || "", captions: g.captions || [], scoreRule: g.scoreRule, icon: g.icon, devName: g.devName, devUid: g.devUid || "", playTime: g.playTime || "", keys: g.keys || "", controls: g.keys ? [] : (g.controls || []).filter((k) => CONTROL[k]).slice(0, 12), isTest: !!g.isTest, ...(g.devHash ? { devHash: g.devHash } : {}) }; }
/* ---------- 13차: 게임 버전과 업데이트 기록 ----------
   처음 공개 = v1. 공개 중인 게임을 다시 올릴 때 개발자가 고른다:
   🐞 버그 수정 → v1.1, v1.2 … v1.9 (뒷자리는 9까지, 그다음은 게임 업데이트로)
   ✨ 게임 업데이트 → v2, v3 …
   기록은 공개 목록(catalog) 안에 최근 12개까지. 예전에 공개된 게임(버전 없음)은 v1로 본다 */
let NO_VER = false; // 13차 규칙 게시 전이면 플레이·랭킹·한줄평에 버전을 넣지 못한다 → 한 번 막히면 이번 접속 동안은 빼고 보낸다
export const verOf = (g) => { const v = g && g.ver; return /^[1-9]\d{0,2}(\.[1-9])?$/.test(String(v)) ? String(v) : "1"; };
const verParts = (v) => { const m = /^(\d+)(?:\.(\d))?$/.exec(String(v)); return m ? [m[1] | 0, m[2] | 0] : [1, 0]; };
export const fixFull = (g) => verParts(verOf(g))[1] >= 9; // v○.9까지 썼다 → 다음은 게임 업데이트로
export function nextVer(g, kind) { if (!g) return "1"; const [a, b] = verParts(verOf(g)); return kind === "fix" && b < 9 ? `${a}.${b + 1}` : String(a + 1); }
export const VER_KIND = { first: "첫 공개", fix: "버그 수정", update: "게임 업데이트", back: "되돌림" };
export function verLog(g) {
  if (!g) return [];
  if (Array.isArray(g.log) && g.log.length) return g.log.filter((x) => x && x.v).map((x) => ({ v: String(x.v), kind: VER_KIND[x.kind] ? x.kind : "update", at: x.at || 0, note: String(x.note || "") }));
  return [{ v: verOf(g), kind: "first", at: g.verAt || 0, note: verOf(g) === "1" ? "첫 공개" : "" }];
}
export const hasUpdates = (g) => verLog(g).length > 1 || verOf(g) !== "1";
export function withVersion(entry, prev, note, kind) {
  const log0 = prev ? verLog(prev) : [], k = prev ? (kind === "fix" || kind === "back" ? kind : "update") : "first";
  const v = nextVer(prev, k === "back" ? "fix" : k), at = Date.now();
  const n = String(note || "").replace(/\s+/g, " ").trim().slice(0, LIMITS.verNote) || (k === "first" ? "첫 공개" : "내용을 고쳤어요");
  return { ...entry, ver: v, verAt: at, log: [...log0, { v, kind: k, at, note: n }].slice(-12) };
}
/* 만든 사람 표시: 학번을 그대로 두지 않고 짧은 해시로만 (발표회 날 자기 게임에 별점을 남기지 못하게) */
export async function devHash(sn) {
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hgp26dev|" + String(sn || "").trim()));
    return Array.from(new Uint8Array(buf).slice(0, 6), (b) => b.toString(16).padStart(2, "0")).join("");
  } catch (e) { return ""; }
}
// 홈 카드용 작은 그림(대표 이미지 640×360)과 마우스를 올렸을 때 보이는 플레이 화면(480px, 최대 4장)을 만든다
export async function cardMedia(md) {
  const thumb = md.cover ? await shrinkUrl(md.cover, { w: 640, h: 360, maxChars: BUDGET.thumb }) : "";
  const shots = [];
  for (const s of (md.howto || []).slice(0, 4)) { const u = await shrinkUrl(s, { w: 480, h: 300, maxChars: BUDGET.peek }).catch(() => ""); if (u) shots.push(u); }
  return { thumb, shots };
}
/* 점수 신호 확인 표시: 게임 파일 + 점수 규칙이 같으면 다시 확인하지 않아도 된다 */
export async function sigHash(html, rule) {
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(html) + "|" + JSON.stringify(rule || {})));
    return "v1-" + Array.from(new Uint8Array(buf).slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
  } catch (e) { return ""; }
}
export async function readGameFile(file) {
  if (!file) throw new Error("파일을 골라 주세요.");
  if (!/\.html?$/i.test(file.name)) throw new Error(".html 파일만 올릴 수 있어요.");
  if (file.size > BUDGET.html) throw new Error(`파일이 너무 커요 (${Math.round(file.size / 1024)}KB). 900KB 이하로 줄여 주세요. 그림을 코드 안에 통째로 넣었다면 빼 보세요.`);
  const html = await file.text();
  return { html, size: file.size, ...scanHtml(html) };
}
export function scanHtml(html) {
  const hosts = new Set();
  const pats = [/(?:src|href|action)\s*=\s*["']?\s*(?:https?:)?\/\/([^/"'\s>?#]+)/gi, /(?:fetch|import|open)\s*\(\s*["'`]\s*https?:\/\/([^/"'`\s?#]+)/gi, /url\(\s*["']?\s*https?:\/\/([^/)"'\s?#]+)/gi, /from\s+["']https?:\/\/([^/"'\s]+)/gi, /new\s+(?:WebSocket|EventSource)\s*\(\s*["'`]\s*wss?:\/\/([^/"'`\s?#]+)/gi];
  for (const re of pats) { let m; while ((m = re.exec(html))) hosts.add(m[1].toLowerCase()); }
  const hasDef = /function\s+sendScoreToClub\s*\(/.test(html) || /sendScoreToClub\s*=\s*(?:function|\()/.test(html);
  const calls = (html.match(/sendScoreToClub\s*\(/g) || []).length - (hasDef ? 1 : 0);
  const warns = [];
  if (!hasDef) warns.push("점수 전송 함수(sendScoreToClub)가 없어요. 점수가 기록되지 않아요.");
  else if (calls < 1) warns.push("점수 전송 함수가 있지만 부르지 않아요. 게임이 끝날 때 한 번 불러야 해요.");
  if (/\.key\s*[!=]==?\s*["'`]/.test(html) && !/\.code\s*[!=]==?\s*["'`]/.test(html)) warns.push("키를 e.key로 확인하고 있어요. 한글 입력 상태에서는 키가 안 먹을 수 있어요. AI에게 “키 확인을 e.code(KeyA, Space, ArrowLeft)로 바꿔 줘”라고 요청하세요.");
  if (/\b(new\s+Audio|AudioContext|<audio)/i.test(html)) warns.push("소리가 들어 있어요. 넣어도 괜찮지만 컴퓨터실에서는 소리가 나지 않아요. 소리 없이도 플레이할 수 있는지 확인해 주세요.");
  return { hosts: Array.from(hosts).slice(0, 30), warns };
}

/* ---------- 게임 실행 칸 (격리) ---------- */
/* 게임은 sandbox iframe(allow-same-origin 없음)에서만 실행된다: 포털의 로그인 정보·저장소·다른 창에 손댈 수 없다.
   게임 안의 sendScoreToClub()은 부모 창으로 {type:"club-game-over", score} 메시지를 보낸다(메뉴판 프롬프트와 같은 약속). */
const SHIM = `<script>(function(){function mem(){var s={};return{getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(s,k)?s[k]:null},setItem:function(k,v){s[String(k)]=String(v)},removeItem:function(k){delete s[String(k)]},clear:function(){s={}},key:function(i){return Object.keys(s)[i]||null},get length(){return Object.keys(s).length}}}
["localStorage","sessionStorage"].forEach(function(n){var ok=true;try{window[n].length}catch(e){ok=false}if(!ok){try{Object.defineProperty(window,n,{value:mem(),configurable:true})}catch(e){}}});
window.alert=function(){};window.confirm=function(){return true};window.prompt=function(){return null};window.open=function(){return null};
window.addEventListener("error",function(e){try{parent.postMessage({type:"club-error",message:String(e.message||"오류")},"*")}catch(_){}});})();<\/script>`;
export function srcdoc(html) {
  const s = String(html || "");
  const m = /<head[^>]*>/i.exec(s);
  if (m) return s.slice(0, m.index + m[0].length) + SHIM + s.slice(m.index + m[0].length);
  const h = /<html[^>]*>/i.exec(s);
  if (h) return s.slice(0, h.index + h[0].length) + "<head>" + SHIM + "</head>" + s.slice(h.index + h[0].length);
  return "<!DOCTYPE html><html><head><meta charset=\"utf-8\">" + SHIM + "</head><body>" + s + "</body></html>";
}
/* rule: 게임의 점수 규칙 (값 바꾸기용) · onScore(점수, 두 번째 값): 첫 점수 한 번만 · onSignal(신호): 점수 신호가 올 때마다 (스튜디오 확인용) */
export function mountGame(container, html, { onScore, onError, onSignal, rule } = {}) {
  const fr = document.createElement("iframe");
  fr.setAttribute("sandbox", "allow-scripts allow-pointer-lock");
  fr.setAttribute("referrerpolicy", "no-referrer");
  fr.setAttribute("title", "게임 화면");
  fr.setAttribute("allow", "autoplay 'none'; camera 'none'; microphone 'none'; geolocation 'none'");
  let score = null, score2 = null, t0 = performance.now();
  const two = !!(rule && rule.two);
  const onMsg = (e) => {
    if (e.source !== fr.contentWindow || !e.data || typeof e.data !== "object") return;
    if (e.data.type === "club-game-over") {
      const it = scoreItem(rule);
      const raw = it.kind === "pt" ? Number(e.data.score) || 0 : e.data.score;
      const v = toStore(raw, it, two ? SC.A : 0);
      const v2 = two ? toStore(e.data.score2, rule.two, SC.B) : null;
      onSignal && onSignal({ score: v, score2: v2, raw: e.data.score, raw2: e.data.score2, has2: e.data.score2 != null, sec: (performance.now() - t0) / 1000, first: score == null });
      if (v == null) return; // 시간 0초처럼 잘못된 값은 기록하지 않는다
      if (score == null) { score = v; score2 = v2; onScore && onScore(v, v2); }
    } else if (e.data.type === "club-error" && onError) onError(String(e.data.message || "").slice(0, 200));
  };
  window.addEventListener("message", onMsg);
  fr.srcdoc = srcdoc(html);
  fr.addEventListener("load", () => { t0 = performance.now(); try { fr.focus(); } catch (e) {} });
  container.appendChild(fr);
  return { frame: fr, get score() { return score; }, get score2() { return score2; }, destroy() { window.removeEventListener("message", onMsg); fr.srcdoc = ""; fr.remove(); } };
}

/* ---------- CSV ---------- */
export function downloadCSV(name, rows) {
  const csv = "﻿" + rows.map((r) => r.map((v) => { let s = v == null ? "" : String(v); if (typeof v === "string" && /^[=+@\t\r-]/.test(s) && !/^-?[\d.,]+$/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(",")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------- 포털 새 소식: CHANGELOG.md를 그대로 읽어서 보여 준다 ---------- */
let newsP = null;
export function loadNews() {
  if (!newsP) newsP = fetch("CHANGELOG.md", { cache: "no-cache" }).then((r) => (r.ok ? r.text() : "")).then(parseNews).catch(() => []);
  return newsP;
}
export function parseNews(md) {
  const out = []; let cur = null, grp = null;
  for (const line of String(md || "").split("\n")) {
    const h = line.match(/^## (.+?)\s*$/);
    if (h) { const [date, ...t] = h[1].split(" · "); cur = { id: h[1], date: date.trim(), title: t.join(" · ").trim(), groups: [] }; out.push(cur); grp = null; continue; }
    if (!cur) continue;
    const g = line.match(/^\*\*(.+)\*\*\s*$/);
    if (g) { grp = { name: g[1].trim(), items: [] }; cur.groups.push(grp); continue; }
    const li = line.match(/^- (.+)$/);
    if (li) { if (!grp) { grp = { name: "", items: [] }; cur.groups.push(grp); } grp.items.push(li[1].trim()); }
  }
  return out.filter((x) => x.groups.some((g) => g.items.length));
}
/* **굵게**, `코드`, [글자](주소) 만 처리 (나머지는 그대로 글자) */
export function newsInline(t) {
  return esc(t).replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`(.+?)`/g, "<code>$1</code>");
}
/* 개발자에게 먼저 보여 줄 줄: '개발자' 묶음 → '누구나' → 나머지 */
export function newsLines(n) {
  const rank = (g) => (g.name === "개발자" ? 0 : g.name === "누구나" ? 1 : 2);
  return n.groups.slice().sort((a, b) => rank(a) - rank(b)).flatMap((g) => g.items);
}
const NEWS_KEY = "hgp-news-seen";
export function newsSeen() { try { return localStorage.getItem(NEWS_KEY) || ""; } catch (e) { return ""; } }
export function markNewsSeen(id) {
  if (!id || newsSeen() === id) return;
  try { localStorage.setItem(NEWS_KEY, id); } catch (e) {}
  dispatchEvent(new CustomEvent("hgp-news-seen"));
}
export function newsHtml(list) {
  return list.map((n, i) => `<section class="nw-sec"><h3><span class="nw-date num">${esc(n.date)}</span>${esc(n.title)}${i === 0 ? ' <span class="nw-new">최신</span>' : ""}</h3>
    ${n.groups.filter((g) => g.items.length).map((g) => `${g.name ? `<h4>${esc(g.name)}</h4>` : ""}<ul>${g.items.map((x) => `<li>${newsInline(x)}</li>`).join("")}</ul>`).join("")}</section>`).join("");
}
export function openNews(list) {
  openDialog(`<div class="nw-all"><h2>${icon("megaphone")}포털 수정 내역</h2><p class="nw-sub">게임을 올리는 개발자와 플레이하는 학생에게 영향이 있는 변경만 적어요. 최신 소식이 맨 위에 있어요.</p>${newsHtml(list)}</div>`, { cls: "lg", label: "포털 수정 내역" });
  if (list[0]) markNewsSeen(list[0].id);
}
