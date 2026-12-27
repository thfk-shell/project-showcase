/* 미리보기 전용: 가짜 창고에 넣을 예시 데이터.
   게임 20개 · 가짜 제작자 · 별점·한줄평 · 랭킹 · 자리 · 대기 줄 · 도장 기록.
   이름은 모두 지어낸 닉네임이고, 그림은 열릴 때 캔버스로 그린다(실제 게임 그림이 아님). */
(function () {
  "use strict";
  const F = window.__fake, T = F.Timestamp, lazy = F.lazy;
  const now = Date.now(), MIN = 60000;
  const ago = (m) => T.fromMillis(now - m * MIN);
  let seedN = 20261230;
  const rnd = () => { seedN = (seedN * 1103515245 + 12345) & 0x7fffffff; return seedN / 0x7fffffff; };
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const hex = () => Array.from({ length: 12 }, () => "0123456789abcdef"[ri(0, 15)]).join("");

  /* ---------- 가짜 제작자 (실제 부원 아님) ---------- */
  const ME = "99901";
  const DEVS = [
    [ME, "김동아", "토끼처럼 빠른 게임을 만들어요", "p3"], ["99902", "이하늘", "밤에 코딩이 제일 잘 돼요", "p4"], ["99903", "박바다", "말랑한 퍼즐 좋아해요", "p0"],
    ["99904", "최구름", "반은 민트, 반은 초코", "p2"], ["99905", "정별빛", "버그는 새벽에 잡혀요", "p10"], ["99906", "한솔잎", "고양이 손으로 만든 게임", "p5"],
    ["99907", "윤새봄", "작지만 단단하게", "p9"], ["99908", "강노을", "상큼한 게임 개발자", "p1"], ["99909", "조은비", "느긋하게 오래 즐겨요", "p8"],
    ["99910", "임다온", "접고 날리는 걸 좋아해요", "p7"], ["99911", "오가람", "", "p6"], ["99912", "서나래", "달콤한 색깔이 좋아요", "p11"],
    ["99913", "신하랑", "빠른 반응속도 게임 담당", "p4"], ["99914", "권이슬", "", "p0"]
  ];
  const devUid = (sn) => "dev-" + sn;
  const devName = (sn) => sn + "_" + DEVS.find((d) => d[0] === sn)[1]; // 12차: 개발자는 학번_이름 (예시 이름)

  /* ---------- 게임 20개 ---------- */
  // [id, 제목, 한 줄 소개, 제작자, 그림 종류, 배경 색1, 색2, 강조색, 점수 규칙(better, unit, max), 한 판 시간]
  const G = [
    ["g01", "블록 쌓기 장인", "흔들리는 탑을 끝까지 쌓아 올려요", ME, "blocks", "#7b61ff", "#b9a8ff", "#ffd23f", ["high", "점", 0], "3"],
    ["g02", "별똥별 줍기", "떨어지는 별을 바구니로 받아요", "99902", "stars", "#1d2b64", "#5b4bdb", "#ffe066", ["high", "개", 0], "1"],
    ["g03", "우주 탄막 피하기", "총알 사이로 살아남는 시간 대결", "99905", "space", "#0f1b3d", "#3a2e8c", "#ff5c8d", ["high", "초", 0], "3"],
    ["g04", "과녁 명중", "바람을 읽고 한가운데를 노려요", "99913", "target", "#2f8ff5", "#9bd0ff", "#ff4d4d", ["high", "점", 100], "1"],
    ["g05", "급식 줄 서기", "새치기 없이 가장 빨리 급식실로!", "99906", "lunch", "#ff9f43", "#ffd9a0", "#2ecc71", ["low", "초", 0], "3"],
    ["g06", "숫자 순서 누르기", "1부터 25까지 순서대로 빠르게", "99903", "numbers", "#19a983", "#a8ecd3", "#1c1932", ["low", "초", 0], "1"],
    ["g07", "미로 탈출", "꼬불꼬불 미로에서 출구 찾기", "99907", "maze", "#6c5ce7", "#d6ceff", "#fdcb6e", ["low", "초", 0], "2"],
    ["g08", "공 튕기기", "패들로 공을 계속 띄워요", "99908", "ball", "#ff5c8d", "#ffc4d6", "#ffffff", ["high", "번", 0], "3"],
    ["g09", "짝 맞추기 카드", "같은 그림 카드를 기억해서 뒤집어요", "99912", "cards", "#e84393", "#fdb1d5", "#ffffff", ["low", "초", 0], "3"],
    ["g10", "꼬리잡기 뱀", "먹이를 먹을수록 길어지는 뱀", "99904", "snake", "#20bf6b", "#b8f5cf", "#eb3b5a", ["high", "점", 0], "5"],
    ["g11", "리듬 타일", "내려오는 타일을 박자에 맞춰 눌러요 (소리 없음)", "99902", "tiles", "#2d3436", "#6c5ce7", "#00cec9", ["high", "점", 0], "3"],
    ["g12", "낚시왕", "찌가 흔들릴 때 정확히 낚아요", "99909", "fish", "#0984e3", "#81ecec", "#fdcb6e", ["high", "마리", 0], "2"],
    ["g13", "화분 키우기", "물 주고 햇빛 주고 꽃을 피워요", "99914", "garden", "#55efc4", "#ffeaa7", "#e17055", ["high", "점", 0], "2"],
    ["g14", "학교 퀴즈왕", "우리 학교에 대해 얼마나 알까?", "99911", "quiz", "#fdcb6e", "#fff3c4", "#6c5ce7", ["high", "점", 100], "5"],
    ["g15", "점프 점프", "장애물을 넘으며 멀리 달려요", ME, "runner", "#74b9ff", "#dff3ff", "#ff7675", ["high", "m", 0], "3"],
    ["g16", "색깔 맞추기", "글자 색과 뜻이 같은지 빨리 판단", "99912", "colors", "#a29bfe", "#f1eeff", "#ff7675", ["high", "점", 0], "1"],
    ["g17", "종이비행기", "바람을 타고 멀리멀리 날려요", "99910", "plane", "#81ecec", "#e8fbff", "#0984e3", ["high", "m", 0], "1"],
    ["g18", "두더지 잡기", "튀어나오는 두더지를 톡톡", "99913", "mole", "#00b894", "#c7f5e5", "#a0522d", ["high", "마리", 0], "1"],
    ["g19", "계단 오르기", "방향을 바꿔 가며 끝없이 올라가요", "99908", "stairs", "#fd79a8", "#ffe1ec", "#2d3436", ["high", "층", 0], "3"],
    ["g20", "타자 연습 대결", "떨어지는 단어를 빠르게 입력해요", "99903", "typing", "#636e72", "#dfe6e9", "#6c5ce7", ["high", "타", 0], "3"]
  ].map((r) => ({ id: r[0], title: r[1], tagline: r[2], sn: r[3], motif: r[4], c1: r[5], c2: r[6], acc: r[7], rule: { better: r[8][0], unit: r[8][1], max: r[8][2] }, pt: r[9] }));
  // 제작자 화면에서 보이는 '검토 대기 · 임시 저장 · 다시 고쳐 주세요' 게임 (아직 홈에는 없음)
  const EXTRA = [
    ["g21", "눈사람 만들기", "눈을 굴려 가장 큰 눈사람을!", ME, "snow", "#74b9ff", "#ffffff", "#e17055", ["high", "cm", 0], "3", "review"],
    ["g22", "도서관 정리", "책을 번호 순서대로 꽂아요", ME, "books", "#a0522d", "#f5deb3", "#2d3436", ["low", "초", 0], "5", "draft"],
    ["g23", "시간표 퍼즐", "시간표 조각을 빈칸에 맞춰요", "99904", "blocks", "#00b894", "#dfffe9", "#6c5ce7", ["low", "초", 0], "5", "review"],
    ["g24", "운동장 달리기", "친구를 제치고 결승선까지", "99907", "runner", "#e17055", "#ffe0d1", "#2d3436", ["low", "초", 0], "1", "rejected"]
  ].map((r) => ({ id: r[0], title: r[1], tagline: r[2], sn: r[3], motif: r[4], c1: r[5], c2: r[6], acc: r[7], rule: { better: r[8][0], unit: r[8][1], max: r[8][2] }, pt: r[9], status: r[10] }));
  const CTRL = { blocks: ["space"], stars: ["arrows"], space: ["wasd", "space"], target: ["click", "move"], lunch: ["arrows", "space"], numbers: ["click"], maze: ["arrows", "wasd"], ball: ["move"], cards: ["click"], snake: ["arrows"], tiles: ["letters"], fish: ["space"], garden: ["click", "drag"], quiz: ["click", "num"], runner: ["space"], colors: ["arrows"], plane: ["click", "drag"], mole: ["click"], stairs: ["space", "enter"], typing: ["letters", "enter"], snow: ["arrows"], books: ["drag"] };
  // 조작 방법 글 (스튜디오에서 개발자가 적는 칸, 미리보기용 예시)
  const KW = { arrows: "← → 방향키로 움직여요", wasd: "W A S D로 움직여요", space: "스페이스바로 점프해요", enter: "엔터로 정해요", letters: "글자 키를 눌러 입력해요", num: "숫자 키 1~4로 답을 골라요", click: "마우스로 눌러요", move: "마우스를 움직여 따라가요", drag: "마우스로 끌어서 옮겨요", r: "R을 누르면 처음부터 다시 해요" };
  const keysOf = (m) => (CTRL[m] || ["click"]).map((k) => KW[k]).join(". ") + ". 태블릿에서는 화면을 눌러도 돼요.";
  const ALL = G.concat(EXTRA);

  /* ---------- 그림: 캔버스로 그리는 예시 장면 ---------- */
  const enc = (c, q = 0.82) => { const u = c.toDataURL("image/webp", q); return u.startsWith("data:image/webp") ? u : c.toDataURL("image/jpeg", q); };
  function canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function rr(x, X, Y, W, H, R) { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); }
  function dot(x, X, Y, R, col) { x.beginPath(); x.arc(X, Y, R, 0, Math.PI * 2); x.fillStyle = col; x.fill(); }
  function shade(hexc, k) { const n = parseInt(hexc.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(r)},${f(g)},${f(b)})`; }
  const M = {
    blocks(x, g, s, cx, cy, v) { const cols = [g.acc, "#ff7675", "#55efc4", "#74b9ff", "#fdcb6e"]; const L = [[0, 0], [1, 0], [2, 0], [0.5, -1], [1.5, -1], [1, -2], [0.3 + v * 0.2, -3]]; L.forEach(([a, b], i) => { const X = cx + (a - 1.5) * s * 0.9, Y = cy + b * s * 0.9 + s * 0.6; x.save(); x.translate(X + s * 0.42, Y + s * 0.42); x.rotate((i % 3 - 1) * 0.04); rr(x, -s * 0.42, -s * 0.42, s * 0.84, s * 0.84, s * 0.14); x.fillStyle = cols[i % cols.length]; x.fill(); rr(x, -s * 0.42, -s * 0.42, s * 0.84, s * 0.24, s * 0.12); x.fillStyle = "rgba(255,255,255,.35)"; x.fill(); x.restore(); }); },
    stars(x, g, s, cx, cy, v) { for (let i = 0; i < 26; i++) dot(x, cx + (rnd() - 0.5) * s * 7, cy + (rnd() - 0.6) * s * 4, s * (0.03 + rnd() * 0.05), "rgba(255,255,255,.8)"); for (let i = 0; i < 3; i++) { const X = cx + (i - 1) * s * 1.4 + v * s * 0.3, Y = cy - s * (1 + i * 0.35); x.strokeStyle = "rgba(255,230,102,.5)"; x.lineWidth = s * 0.12; x.lineCap = "round"; x.beginPath(); x.moveTo(X - s * 0.9, Y - s * 0.6); x.lineTo(X, Y); x.stroke(); star(x, X, Y, s * 0.32, g.acc); } rr(x, cx - s * 1.1, cy + s * 0.7, s * 2.2, s * 0.9, s * 0.3); x.fillStyle = "#e17055"; x.fill(); rr(x, cx - s * 1.2, cy + s * 0.6, s * 2.4, s * 0.3, s * 0.15); x.fillStyle = "#fab1a0"; x.fill(); },
    space(x, g, s, cx, cy, v) { for (let i = 0; i < 30; i++) dot(x, cx + (rnd() - 0.5) * s * 8, cy + (rnd() - 0.5) * s * 5, s * 0.03, "rgba(255,255,255,.6)"); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + v; dot(x, cx + Math.cos(a) * s * (1.6 + (i % 3) * 0.5), cy - s * 0.8 + Math.sin(a) * s * (1 + (i % 2) * 0.4), s * 0.12, i % 2 ? g.acc : "#ffd23f"); } x.save(); x.translate(cx, cy + s * 0.9); x.beginPath(); x.moveTo(0, -s * 0.7); x.lineTo(s * 0.5, s * 0.5); x.lineTo(0, s * 0.25); x.lineTo(-s * 0.5, s * 0.5); x.closePath(); x.fillStyle = "#dfe6e9"; x.fill(); dot(x, 0, -s * 0.1, s * 0.14, "#74b9ff"); x.beginPath(); x.moveTo(-s * 0.18, s * 0.35); x.lineTo(0, s * 0.85); x.lineTo(s * 0.18, s * 0.35); x.fillStyle = "#ffa502"; x.fill(); x.restore(); },
    target(x, g, s, cx, cy, v) { [["#fff", 1.5], [g.acc, 1.2], ["#fff", 0.9], [g.acc, 0.6], ["#ffd23f", 0.3]].forEach(([c, r]) => dot(x, cx, cy, s * r, c)); x.save(); x.translate(cx + s * 0.1, cy - s * 0.05); x.rotate(-0.6 + v * 0.2); x.fillStyle = "#2d3436"; x.fillRect(0, -s * 0.05, s * 2.2, s * 0.1); x.beginPath(); x.moveTo(s * 2.2, -s * 0.25); x.lineTo(s * 2.7, -s * 0.25); x.lineTo(s * 2.5, 0); x.lineTo(s * 2.7, s * 0.25); x.lineTo(s * 2.2, s * 0.25); x.fillStyle = "#ff7675"; x.fill(); x.restore(); },
    lunch(x, g, s, cx, cy, v) { rr(x, cx - s * 2, cy - s * 0.9, s * 4, s * 2, s * 0.3); x.fillStyle = "#dfe6e9"; x.fill(); rr(x, cx - s * 1.8, cy - s * 0.7, s * 1.6, s * 1.6, s * 0.25); x.fillStyle = "#fff"; x.fill(); dot(x, cx - s, cy + s * 0.1, s * 0.6, "#fff7e6"); dot(x, cx + s * 0.6, cy - s * 0.2, s * 0.45, "#e17055"); dot(x, cx + s * 1.3, cy + s * 0.5, s * 0.35, g.acc); dot(x, cx + s * 0.4, cy + s * 0.6, s * 0.3, "#fdcb6e"); for (let i = 0; i < 4; i++) { const X = cx - s * 3 + i * s * 0.6 + v * s * 0.2; dot(x, X, cy - s * 1.6, s * 0.22, ["#6c5ce7", "#00b894", "#e84393", "#0984e3"][i]); rr(x, X - s * 0.2, cy - s * 1.4, s * 0.4, s * 0.5, s * 0.12); x.fill(); } },
    numbers(x, g, s, cx, cy, v) { x.font = `800 ${s * 0.45}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const n = r * 4 + c + 1, X = cx + (c - 1.5) * s * 1.05, Y = cy + (r - 1) * s * 1.05; rr(x, X - s * 0.45, Y - s * 0.45, s * 0.9, s * 0.9, s * 0.2); x.fillStyle = n <= 4 + Math.round(v * 3) ? g.acc : "#fff"; x.fill(); x.fillStyle = n <= 4 + Math.round(v * 3) ? "#fff" : "#1c1932"; x.fillText(String((n * 7) % 25 + 1), X, Y + s * 0.03); } },
    maze(x, g, s, cx, cy, v) { const n = 6, u = s * 0.62, X0 = cx - n * u / 2, Y0 = cy - n * u / 2; rr(x, X0 - u * 0.3, Y0 - u * 0.3, n * u + u * 0.6, n * u + u * 0.6, u * 0.4); x.fillStyle = "rgba(255,255,255,.85)"; x.fill(); x.strokeStyle = shade(g.c1, -0.2); x.lineWidth = u * 0.22; x.lineCap = "round"; for (let i = 0; i < 16; i++) { const a = ri(0, n - 1), b = ri(0, n - 1); x.beginPath(); if (i % 2) { x.moveTo(X0 + a * u, Y0 + b * u); x.lineTo(X0 + a * u + u * ri(1, 2), Y0 + b * u); } else { x.moveTo(X0 + a * u, Y0 + b * u); x.lineTo(X0 + a * u, Y0 + b * u + u * ri(1, 2)); } x.stroke(); } dot(x, X0 + u * 0.5, Y0 + u * 0.5, u * 0.3, g.acc); star(x, X0 + n * u - u * 0.5, Y0 + n * u - u * 0.5, u * 0.35, "#ff7675"); },
    ball(x, g, s, cx, cy, v) { for (let i = 5; i > 0; i--) dot(x, cx - s * 0.5 * i + v * s, cy - s * 0.3 * i, s * 0.35, `rgba(255,255,255,${0.12 * (6 - i) / 6})`); dot(x, cx + v * s, cy, s * 0.42, "#fff"); dot(x, cx + v * s - s * 0.12, cy - s * 0.12, s * 0.12, "rgba(0,0,0,.08)"); rr(x, cx - s * 1.2, cy + s * 1.6, s * 2.4, s * 0.32, s * 0.16); x.fillStyle = "#2d3436"; x.fill(); },
    cards(x, g, s, cx, cy, v) { const sym = ["★", "♥", "♣", "●"]; for (let i = 0; i < 4; i++) { x.save(); x.translate(cx + (i - 1.5) * s * 1.1, cy + (i % 2) * s * 0.2); x.rotate((i - 1.5) * 0.12 + v * 0.05); rr(x, -s * 0.5, -s * 0.72, s, s * 1.44, s * 0.16); x.fillStyle = i % 3 === 0 ? "#fff" : shade(g.c1, -0.15); x.fill(); x.lineWidth = s * 0.06; x.strokeStyle = "#fff"; x.stroke(); if (i % 3 === 0) { x.fillStyle = g.c1; x.font = `700 ${s * 0.6}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(sym[i], 0, 0); } x.restore(); } },
    snake(x, g, s, cx, cy, v) { for (let i = 14; i >= 0; i--) { const t = i / 14, X = cx - s * 2.4 + t * s * 4.4, Y = cy + Math.sin(t * 7 + v) * s * 0.7; dot(x, X, Y, s * 0.36, i % 2 ? shade(g.c1, -0.25) : shade(g.c1, -0.1)); } const X = cx + s * 2, Y = cy + Math.sin(7 + v) * s * 0.7; dot(x, X, Y, s * 0.46, shade(g.c1, -0.25)); dot(x, X + s * 0.15, Y - s * 0.15, s * 0.1, "#fff"); dot(x, cx + s * 2.9, cy - s * 1, s * 0.3, g.acc); },
    tiles(x, g, s, cx, cy, v) { for (let c = 0; c < 4; c++) { const X = cx + (c - 2) * s * 0.95; x.fillStyle = "rgba(255,255,255,.07)"; x.fillRect(X, cy - s * 2.4, s * 0.9, s * 4.8); for (let k = 0; k < 2; k++) { const Y = cy - s * 2.4 + ((c * 1.3 + k * 2.2 + v) % 4) * s * 1.1; rr(x, X + s * 0.05, Y, s * 0.8, s * 1, s * 0.12); x.fillStyle = k ? g.acc : "#fff"; x.fill(); } } x.fillStyle = "rgba(255,255,255,.5)"; x.fillRect(cx - s * 1.9, cy + s * 1.6, s * 3.8, s * 0.06); },
    fish(x, g, s, cx, cy, v) { x.fillStyle = "rgba(255,255,255,.25)"; for (let k = 0; k < 3; k++) { x.beginPath(); for (let i = 0; i <= 40; i++) { const X = cx - s * 4 + i * s * 0.2, Y = cy - s * 1.2 + k * s * 1.1 + Math.sin(i * 0.6 + v + k) * s * 0.08; i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.lineTo(cx + s * 4, cy + s * 3); x.lineTo(cx - s * 4, cy + s * 3); x.fill(); } [[0.9, 0.6, g.acc], [-1.4, 1.2, "#ff7675"], [1.9, 1.5, "#fff"]].forEach(([a, b, c]) => { x.save(); x.translate(cx + a * s, cy + b * s); x.beginPath(); x.ellipse(0, 0, s * 0.55, s * 0.32, 0, 0, Math.PI * 2); x.fillStyle = c; x.fill(); x.beginPath(); x.moveTo(-s * 0.45, 0); x.lineTo(-s * 0.85, -s * 0.28); x.lineTo(-s * 0.85, s * 0.28); x.fill(); dot(x, s * 0.28, -s * 0.06, s * 0.06, "#1c1932"); x.restore(); }); x.strokeStyle = "#2d3436"; x.lineWidth = s * 0.04; x.beginPath(); x.moveTo(cx - s * 0.2, cy - s * 3); x.lineTo(cx - s * 0.2, cy - s * 0.2); x.stroke(); dot(x, cx - s * 0.2, cy - s * 0.3, s * 0.16, "#ff7675"); },
    garden(x, g, s, cx, cy, v) { x.strokeStyle = "#00b894"; x.lineWidth = s * 0.16; x.beginPath(); x.moveTo(cx, cy + s * 0.8); x.quadraticCurveTo(cx - s * 0.3, cy - s * 0.4, cx, cy - s * 1.3); x.stroke(); [[-1, -0.2], [1, -0.6], [-1, -0.9]].forEach(([d, y]) => { x.save(); x.translate(cx, cy + y * s); x.rotate(d * 0.7); x.beginPath(); x.ellipse(d * s * 0.45, 0, s * 0.45, s * 0.2, 0, 0, Math.PI * 2); x.fillStyle = "#00b894"; x.fill(); x.restore(); }); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + v; dot(x, cx + Math.cos(a) * s * 0.36, cy - s * 1.5 + Math.sin(a) * s * 0.36, s * 0.26, g.acc); } dot(x, cx, cy - s * 1.5, s * 0.2, "#fdcb6e"); x.beginPath(); x.moveTo(cx - s * 0.9, cy + s * 0.7); x.lineTo(cx + s * 0.9, cy + s * 0.7); x.lineTo(cx + s * 0.65, cy + s * 2); x.lineTo(cx - s * 0.65, cy + s * 2); x.fillStyle = "#e17055"; x.fill(); dot(x, cx + s * 2.2, cy - s * 1.8, s * 0.5, "#ffeaa7"); },
    quiz(x, g, s, cx, cy, v) { rr(x, cx - s * 1.6, cy - s * 1.4, s * 3.2, s * 2.4, s * 0.5); x.fillStyle = "#fff"; x.fill(); x.beginPath(); x.moveTo(cx - s * 0.5, cy + s * 0.9); x.lineTo(cx - s * 0.9, cy + s * 1.6); x.lineTo(cx + s * 0.1, cy + s * 0.9); x.fill(); x.fillStyle = g.acc; x.font = `900 ${s * 1.8}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("?", cx, cy - s * 0.15); ["O", "X"].forEach((t, i) => { dot(x, cx + (i ? 1 : -1) * s * 2.6, cy + s * 0.6, s * 0.55, i ? "#ff7675" : "#00b894"); x.fillStyle = "#fff"; x.font = `900 ${s * 0.6}px sans-serif`; x.fillText(t, cx + (i ? 1 : -1) * s * 2.6, cy + s * 0.63); }); },
    runner(x, g, s, cx, cy, v) { x.fillStyle = shade(g.c1, -0.2); x.fillRect(cx - s * 5, cy + s * 1.2, s * 10, s * 2); for (let i = 0; i < 3; i++) { const X = cx - s * 0.5 + i * s * 1.8 - v * s * 0.4; rr(x, X, cy + s * 0.5, s * 0.45, s * 0.7, s * 0.1); x.fillStyle = "#2d3436"; x.fill(); } const Y = cy - s * 0.6 - Math.sin(v * 3) * s * 0.2; dot(x, cx - s * 1.7, Y, s * 0.42, g.acc); dot(x, cx - s * 1.55, Y - s * 0.1, s * 0.08, "#fff"); x.strokeStyle = g.acc; x.lineWidth = s * 0.14; x.lineCap = "round"; x.beginPath(); x.moveTo(cx - s * 1.9, Y + s * 0.35); x.lineTo(cx - s * 2.2, Y + s * 0.8); x.moveTo(cx - s * 1.5, Y + s * 0.35); x.lineTo(cx - s * 1.2, Y + s * 0.75); x.stroke(); dot(x, cx + s * 2.4, cy - s * 1.8, s * 0.6, "#fff"); dot(x, cx + s * 2.9, cy - s * 1.9, s * 0.45, "#fff"); },
    colors(x, g, s, cx, cy, v) { const cs = ["#ff7675", "#fdcb6e", "#55efc4", "#74b9ff", "#a29bfe", "#fd79a8"]; cs.forEach((c, i) => dot(x, cx + Math.cos(i / 6 * Math.PI * 2 + v) * s * 1.3, cy + Math.sin(i / 6 * Math.PI * 2 + v) * s * 1.3, s * 0.5, c)); dot(x, cx, cy, s * 0.7, "#fff"); x.fillStyle = "#ff7675"; x.font = `900 ${s * 0.5}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("파랑", cx, cy + s * 0.03); },
    plane(x, g, s, cx, cy, v) { x.setLineDash([s * 0.2, s * 0.2]); x.strokeStyle = "rgba(255,255,255,.9)"; x.lineWidth = s * 0.08; x.beginPath(); x.moveTo(cx - s * 4, cy + s * 1.6); x.bezierCurveTo(cx - s * 2, cy - s * 0.4, cx - s, cy + s * 1.4, cx + s * 0.4, cy + v * s * 0.2); x.stroke(); x.setLineDash([]); x.save(); x.translate(cx + s * 0.9, cy - s * 0.3 + v * s * 0.2); x.rotate(-0.25); x.beginPath(); x.moveTo(s * 1.2, 0); x.lineTo(-s * 0.9, -s * 0.6); x.lineTo(-s * 0.4, 0); x.closePath(); x.fillStyle = "#fff"; x.fill(); x.beginPath(); x.moveTo(s * 1.2, 0); x.lineTo(-s * 0.4, 0); x.lineTo(-s * 0.7, s * 0.45); x.closePath(); x.fillStyle = "#dfe6e9"; x.fill(); x.restore(); [[-2.6, -1.6], [2.6, -1.9], [1.8, 1.7]].forEach(([a, b]) => { dot(x, cx + a * s, cy + b * s, s * 0.45, "rgba(255,255,255,.8)"); dot(x, cx + a * s + s * 0.45, cy + b * s + s * 0.1, s * 0.35, "rgba(255,255,255,.8)"); }); },
    mole(x, g, s, cx, cy, v) { for (let i = 0; i < 3; i++) { const X = cx + (i - 1) * s * 2, Y = cy + s * 0.9; x.beginPath(); x.ellipse(X, Y, s * 0.8, s * 0.28, 0, 0, Math.PI * 2); x.fillStyle = "#3e2723"; x.fill(); if (i !== Math.round(v * 2) % 3 || i === 1) { x.save(); x.beginPath(); x.rect(X - s, Y - s * 2, s * 2, s * 2); x.clip(); dot(x, X, Y - s * 0.3, s * 0.6, g.acc); dot(x, X - s * 0.2, Y - s * 0.5, s * 0.08, "#1c1932"); dot(x, X + s * 0.2, Y - s * 0.5, s * 0.08, "#1c1932"); dot(x, X, Y - s * 0.3, s * 0.12, "#ff7675"); x.restore(); } } x.save(); x.translate(cx + s * 1.3, cy - s * 1.2); x.rotate(0.5); rr(x, -s * 0.12, 0, s * 0.24, s * 1.4, s * 0.1); x.fillStyle = "#b2bec3"; x.fill(); rr(x, -s * 0.5, -s * 0.35, s, s * 0.5, s * 0.15); x.fillStyle = "#ff7675"; x.fill(); x.restore(); },
    stairs(x, g, s, cx, cy, v) { for (let i = 0; i < 7; i++) { const X = cx - s * 2.6 + i * s * 0.75 * (i % 4 < 2 ? 1 : 0.6), Y = cy + s * 1.6 - i * s * 0.55; rr(x, X, Y, s * 0.9, s * 0.25, s * 0.08); x.fillStyle = i % 2 ? "#fff" : shade(g.c1, -0.2); x.fill(); } dot(x, cx + s * 1.9, cy - s * 1.9, s * 0.35, g.acc); dot(x, cx + s * 2, cy - s * 2, s * 0.07, "#fff"); },
    typing(x, g, s, cx, cy, v) { for (let r = 0; r < 3; r++) for (let c = 0; c < 8 - r; c++) { const X = cx + (c - (8 - r) / 2) * s * 0.72 + r * s * 0.2, Y = cy + s * 0.5 + r * s * 0.72; rr(x, X, Y, s * 0.62, s * 0.62, s * 0.12); x.fillStyle = (r * 8 + c + Math.round(v * 5)) % 7 === 0 ? g.acc : "#fff"; x.fill(); } ["하이브리드", "게임", "포털"].forEach((t, i) => { rr(x, cx - s * 2.4 + i * s * 1.7, cy - s * 1.9 + i * s * 0.5, s * 1.5, s * 0.6, s * 0.3); x.fillStyle = "#fff"; x.fill(); x.fillStyle = "#2d3436"; x.font = `700 ${s * 0.3}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, cx - s * 1.65 + i * s * 1.7, cy - s * 1.6 + i * s * 0.5); }); },
    snow(x, g, s, cx, cy, v) { for (let i = 0; i < 30; i++) dot(x, cx + (rnd() - 0.5) * s * 8, cy + (rnd() - 0.6) * s * 5, s * 0.06, "#fff"); dot(x, cx, cy + s * 0.9, s * 1.1, "#fff"); dot(x, cx, cy - s * 0.5, s * 0.75, "#fff"); dot(x, cx - s * 0.25, cy - s * 0.65, s * 0.08, "#2d3436"); dot(x, cx + s * 0.25, cy - s * 0.65, s * 0.08, "#2d3436"); x.beginPath(); x.moveTo(cx, cy - s * 0.5); x.lineTo(cx + s * 0.5, cy - s * 0.4); x.lineTo(cx, cy - s * 0.35); x.fillStyle = g.acc; x.fill(); },
    books(x, g, s, cx, cy, v) { const cs = ["#e17055", "#0984e3", "#00b894", "#fdcb6e", "#6c5ce7", "#d63031", "#2d3436"]; for (let i = 0; i < 7; i++) { const H = s * (1.6 + (i * 37 % 7) / 10), X = cx - s * 2.4 + i * s * 0.7; rr(x, X, cy + s * 1.2 - H, s * 0.6, H, s * 0.08); x.fillStyle = cs[i]; x.fill(); x.fillStyle = "rgba(255,255,255,.6)"; x.fillRect(X + s * 0.1, cy + s * 1.2 - H + s * 0.3, s * 0.4, s * 0.08); } x.fillStyle = "#6d4c41"; x.fillRect(cx - s * 2.8, cy + s * 1.2, s * 5.6, s * 0.25); }
  };
  function star(x, X, Y, R, col) { x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? R * 0.45 : R, a = -Math.PI / 2 + i * Math.PI / 5; x.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); } x.closePath(); x.fillStyle = col; x.fill(); }
  function scene(g, w, h, v = 0, iconMode = false) {
    const c = canvas(w, h), x = c.getContext("2d");
    const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, g.c1); gr.addColorStop(1, g.c2); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    seedN = g.id.charCodeAt(1) * 977 + g.id.charCodeAt(2) * 131 + Math.round(v * 100);
    for (let i = 0; i < 7; i++) dot(x, rnd() * w, rnd() * h, (0.08 + rnd() * 0.22) * Math.max(w, h), `rgba(255,255,255,${0.05 + rnd() * 0.08})`);
    const s = Math.min(w, h) * (iconMode ? 0.2 : 0.17);
    const cx = w * (iconMode ? 0.5 : 0.5 + (v - 0.5) * 0.12), cy = h * 0.5;
    x.save(); x.shadowColor = "rgba(20,10,60,.25)"; x.shadowBlur = s * 0.35; x.shadowOffsetY = s * 0.12;
    (M[g.motif] || M.blocks)(x, g, s, cx, cy, v);
    x.restore();
    return c;
  }
  const img = {
    icon: (g) => enc(scene(g, 240, 240, 0.3, true), 0.85),
    cover: (g) => enc(scene(g, 1280, 720, 0.5)),
    thumb: (g) => enc(scene(g, 640, 360, 0.5), 0.8),
    shot: (g, k) => enc(scene(g, 960, 600, 0.15 + k * 0.35), 0.8),
    peek: (g, k) => enc(scene(g, 480, 300, 0.15 + k * 0.35), 0.75)
  };


  /* ---------- 미리보기용 빈 껍데기 게임 (소리 없음) ---------- */
  function gameHtml(g) {
    const low = g.rule.better === "low";
    return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${g.title}</title>
<style>*{box-sizing:border-box}html,body{margin:0;height:100%;font-family:-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#fff;overflow:hidden;user-select:none}
body{background:linear-gradient(135deg,${g.c1},${g.c2})}#top{position:absolute;left:0;right:0;top:0;display:flex;justify-content:space-between;align-items:center;padding:14px 18px;font-weight:800;font-size:20px;text-shadow:0 2px 8px rgba(0,0,0,.25)}
.chip{font-size:12px;background:rgba(0,0,0,.25);padding:4px 10px;border-radius:99px;font-weight:700}
#panel{position:absolute;inset:0;display:grid;place-items:center;text-align:center}#panel div{background:rgba(20,12,60,.55);padding:28px 32px;border-radius:24px;max-width:90%}
h1{margin:0 0 8px;font-size:clamp(26px,5vw,44px)}p{margin:0 0 18px;opacity:.9}button{font:inherit;font-weight:800;font-size:20px;border:0;border-radius:16px;padding:14px 28px;background:${g.acc};color:#1c1932;cursor:pointer}
.t{position:absolute;width:74px;height:74px;margin:-37px 0 0 -37px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff,${g.acc} 60%);box-shadow:0 8px 20px rgba(0,0,0,.25);cursor:pointer;animation:pop .18s ease-out}
@keyframes pop{from{transform:scale(.3)}}</style></head><body>
<div id="top"><span>${g.title}</span><span class="chip">미리보기용 가짜 게임</span><span id="hud"></span></div>
<div id="panel"><div><h1>${g.title}</h1><p>${low ? "동그라미 10개를 최대한 빨리 눌러요" : "15초 동안 동그라미를 최대한 많이 눌러요"}</p><button id="go">시작</button></div></div>
<script>
function sendScoreToClub(score){try{parent.postMessage({type:"club-game-over",score:score},"*")}catch(e){}}
var LOW=${low},hits=0,t0=0,timer=null,hud=document.getElementById("hud"),panel=document.getElementById("panel");
function spawn(){var d=document.createElement("div");d.className="t";d.style.left=(12+Math.random()*76)+"%";d.style.top=(22+Math.random()*64)+"%";d.onpointerdown=function(e){e.preventDefault();d.remove();hits++;if(LOW&&hits>=10)return end();spawn();show()};document.body.appendChild(d)}
function show(){var s=(Date.now()-t0)/1000;hud.textContent=LOW?hits+"/10 · "+s.toFixed(1)+"초":(${g.rule.unit === "초" ? "Math.floor(s)" : "hits*" + (g.rule.max ? 5 : 10)})+" ${g.rule.unit} · "+Math.max(0,15-s).toFixed(0)+"초"}
function end(){clearInterval(timer);document.querySelectorAll(".t").forEach(function(x){x.remove()});var s=(Date.now()-t0)/1000;var sc=LOW?Math.max(1,Math.round(s)):${g.rule.unit === "초" ? "Math.round(s)" : "hits*" + (g.rule.max ? 5 : 10)};${g.rule.max ? "sc=Math.min(sc," + g.rule.max + ");" : ""}
panel.innerHTML='<div><h1>끝! '+sc+' ${g.rule.unit}</h1><p>점수가 포털로 전송됐어요. 왼쪽 위 \\'나가기\\'를 눌러요.</p></div>';panel.style.display="grid";sendScoreToClub(sc)}
document.getElementById("go").onclick=function(){panel.style.display="none";hits=0;t0=Date.now();spawn();spawn();timer=setInterval(function(){show();if(!LOW&&Date.now()-t0>=15000)end()},100);show()};
<\/script></body></html>`;
  }

  /* ---------- 창고 채우기 ---------- */
  const put = F.put;
  const catalog = {};
  G.forEach((g) => {
    catalog[g.id] = { title: g.title, tagline: g.tagline, desc: `${g.tagline}.\n\n미리보기용으로 지어낸 게임 소개예요. 실제 게임은 부원이 스튜디오에서 직접 적은 설명이 여기에 나와요.`, howto: low(g) ? "화면에 나오는 동그라미를 최대한 빨리 눌러요." : "제한 시간 안에 동그라미를 최대한 많이 눌러요.", captions: ["시작 화면", "플레이 중", "결과 화면"], scoreRule: g.rule, icon: img.icon(g), devName: devName(g.sn), devUid: devUid(g.sn), playTime: g.pt, keys: keysOf(g.motif), controls: [], isTest: false };
  });
  function low(g) { return g.rule.better === "low"; }
  // 13차: 업데이트 기록 예시 (첫 게임 v3, 두 번째 게임 v2)
  { const ids = Object.keys(catalog), H = 3600e3, n0 = now;
    if (ids[0]) Object.assign(catalog[ids[0]], { ver: "2.1", verAt: n0 - 2 * H, log: [{ v: "1", kind: "first", at: n0 - 50 * H, note: "첫 공개" }, { v: "1.1", kind: "fix", at: n0 - 30 * H, note: "점프가 씹히던 문제를 고쳤어요" }, { v: "2", kind: "update", at: n0 - 20 * H, note: "새 단계 3개와 효과음을 넣었어요" }, { v: "2.1", kind: "fix", at: n0 - 2 * H, note: "블록이 가끔 겹치던 문제를 고쳤어요" }] });
    if (ids[1]) Object.assign(catalog[ids[1]], { ver: "2", verAt: n0 - 3 * H, log: [{ v: "1", kind: "first", at: n0 - 90 * H, note: "첫 공개" }, { v: "2", kind: "update", at: n0 - 3 * H, note: "시작 화면을 새로 만들고 난이도를 3단계로 나눴어요" }] }); }
  put("portal/catalog", { games: catalog });
  ALL.forEach((g, i) => {
    const live = !g.status;
    put("portal_games/" + g.id, {
      title: g.title, tagline: g.tagline, desc: live ? catalog[g.id].desc : g.tagline, devName: devName(g.sn), howto: "동그라미를 눌러요.", playTime: g.pt, keys: keysOf(g.motif), scoreRule: g.rule, consent: true,
      devSn: g.sn, devUid: devUid(g.sn), captions: ["시작 화면", "플레이 중", "결과 화면"], status: g.status || "live",
      reviewNote: g.status === "rejected" ? "게임이 끝나도 점수가 전송되지 않아요. sendScoreToClub을 불러 주세요." : "",
      icon: live ? catalog[g.id].icon : img.icon(g), isTest: false, hosts: [], htmlSize: 6200 + i * 311,
      createdAt: ago(60 * 24 * (12 - (i % 9))), updatedAt: ago(60 * 24 * (3 - (i % 3)) + i * 17), submittedAt: g.status === "draft" ? null : ago(60 * 24 * 4 + i), ...(live ? { publishedAt: ago(60 * 24 * 3 + i * 5) } : {})
    });
    put("portal_draftMedia/" + g.id, { cover: lazy(() => img.cover(g)), howto: [0, 1, 2].map((k) => lazy(() => img.shot(g, k))) });
    put("portal_draftFiles/" + g.id, { html: gameHtml(g), updatedAt: ago(100) });
    if (!live) return;
    put("portal_media/" + g.id, { cover: lazy(() => img.cover(g)), howto: [0, 1, 2].map((k) => lazy(() => img.shot(g, k))) });
    put("portal_thumbs/" + g.id, { img: lazy(() => img.thumb(g)) });
    put("portal_peeks/" + g.id, { shots: [0, 1, 2].map((k) => lazy(() => img.peek(g, k))) });
    put("portal_files/" + g.id, { html: gameHtml(g) });
  });

  /* 제작자 · 프로필 · 명단 */
  DEVS.forEach(([sn, dn, bio, av]) => {
    put("portal_devs/" + sn, { displayName: dn });
    put("portal_profiles/" + devUid(sn), { nick: sn + "_" + dn, bio, avatar: av, updatedAt: ago(60 * 24 * 2) });
  });
  ["99950", "99951", "99952", "99953", "99954", "99955"].forEach((sn) => put("idmap/" + sn, { at: ago(60 * 24 * 20) }));
  put("portal_inbox/" + devUid(ME), { read: {}, updatedAt: ago(60 * 24) });

  /* 방문 기록: 별점 · 한줄평 · 랭킹 · 선물 · 도장 */
  const NICKS = ["새별", "하늘콩", "딸기우유", "모찌", "구름", "초코칩", "별사탕", "토마토", "말랑", "반짝", "뭉치", "봄비", "콩떡", "젤리", "파도", "솔방울", "", "", "", "호두", "단비", "보리", "유자", "몽글"];
  const TEXTS = ["진짜 재밌어요!", "한 판만 하려다 다섯 판 했어요", "조작이 쉬워서 좋아요", "그림이 너무 귀여워요", "어려운데 자꾸 하게 돼요", "친구랑 점수 내기했어요 ㅋㅋ", "다음 단계도 있으면 좋겠어요", "색깔이 예뻐요", "생각보다 손이 바빠요", "1등 하고 싶다…", "설명이 친절해요", "짧게 하기 딱 좋아요", "", "", "", "", "끝판이 너무 어려워요ㅠ", "중독성 최고"];
  const SEATS_USED = [2, 3, 4, 5, 8, 9, 10, 11, 14, 15, 16, 17, 20, 21, 22, 23];
  const stats = {}, plays = [];
  let sIdx = 0;
  G.forEach((g, gi) => {
    const nRev = gi < 6 ? ri(9, 14) : gi < 14 ? ri(4, 8) : ri(1, 4);
    const runs = [];
    const lo = g.rule.better === "low";
    const range = lo ? [8, 60] : g.rule.max ? [30, g.rule.max] : g.rule.unit === "초" ? [10, 90] : [60, 480];
    const st = { sum: 0, count: 0, best: null, bestNick: "" };
    for (let k = 0; k < nRev + ri(1, 4); k++) {
      const uid = "anon-pv" + String(sIdx).padStart(4, "0"), sn = String(10001 + (sIdx % 60)).padStart(5, "0"); sIdx++;
      const at = ago(ri(3, 170)), nick = pick(NICKS), who = hex(), seat = pick(SEATS_USED);
      let score = ri(range[0], range[1]); if (!lo && !g.rule.max && g.rule.unit !== "초") score = Math.round(score / 10) * 10;
      const pid = "pv" + gi + "-" + k;
      runs.push({ pid, score, nick, who, seat, at, uid });
      put("portal_plays/" + pid, { gid: g.id, uid, at, score, ended: true, endedAt: at });
      put("portal_sessions/" + uid, { sn, name: "가짜학생" + String(sIdx % 60 + 1).padStart(2, "0"), guest: false, code: "1234", at: ago(ri(170, 200)) });
      if (k < nRev) {
        const stars = rnd() < 0.62 ? 5 : rnd() < 0.7 ? 4 : ri(2, 3), text = pick(TEXTS);
        const tg = stars >= 3 ? ["fun", "art", "idea", "polish", "easy", "time", "again", "chal"] : ["hard", "short", "how", "ctrl", "bug"], tags = [pick(tg)]; if (rnd() < 0.55) { const t2 = pick(tg); if (!tags.includes(t2)) tags.push(t2); }
        const dv = k === 1 && gi % 3 === 0 ? DEVS[(gi + 3) % DEVS.length] : null; // 다른 개발자가 남긴 한줄평 (개발자 표시 확인용)
        put("portal_reviews/" + pid, { gid: g.id, uid, stars, text, nick: dv ? dv[0] + "_" + dv[1] : nick, tags, hidden: false, at, ...(dv ? { dev: true } : {}), ...(gi < 2 ? { ver: gi === 0 ? ["1", "1.1", "2", "2.1"][k % 4] : ["1", "2"][k % 2] } : {}), ...(text && rnd() < 0.3 ? { reply: { text: "재밌게 해 줘서 고마워요!", at: ago(ri(1, 2)) } } : {}) });
        st.sum += stars; st.count++; st["s" + stars] = (st["s" + stars] || 0) + 1;
      }
      const better = st.best == null || (lo ? score < st.best : score > st.best);
      if (better) { st.best = score; st.bestNick = nick; }
      plays.push(pid);
    }
    if (st.count) stats[g.id] = st; else if (st.best != null) stats[g.id] = st;
    put("portal_counts/" + g.id, { plays: runs.length + ri(3, 20) });
    runs.forEach((r, k) => { const dv = k === 2 && gi % 2 === 0 ? DEVS[(gi + 5) % DEVS.length] : null; put(`portal_ranks/${g.id}/runs/${r.pid}`, { score: r.score, nick: dv ? dv[0] + "_" + dv[1] : r.nick, who: r.who, seat: r.seat, uid: r.uid, at: r.at, ...(dv ? { dev: true } : {}), ...(gi < 2 ? { ver: gi === 0 ? ["1", "1.1", "2", "2.1"][k % 4] : ["1", "2"][k % 2] } : {}) }); });
    // 상위 3명 선물 (일부는 이미 받음)
    runs.slice().sort((a, b) => (lo ? a.score - b.score : b.score - a.score)).slice(0, 3).forEach((r, k) => {
      put("portal_rewards/" + r.pid, { gid: g.id, rank: k + 1, score: r.score, nick: r.nick, who: r.who, seat: r.seat, uid: r.uid, at: r.at, given: gi % 3 !== 0, givenAt: gi % 3 !== 0 ? r.at : null });
    });
  });
  put("portal/stats", { ...stats, last: plays[plays.length - 1] });

  /* 설정 */
  put("portal/config", {
    siteOpen: true, playMode: "all", phase: "beta", lockMessage: "발표회 날(12월 30일) 컴퓨터실에 와서 플레이해 주세요!", rulesText: "", welcome: "", welcomeSub: "",
    devLockAt: T.fromDate(new Date("2026-12-28T05:00:00+09:00")), updatedAt: ago(30)
  });
  put("portal/private", { labCode: "1234", guestCode: "01010", staffCode: "246810" });
  put("portal/features", { rankOn: true, seatOn: false, rewardTop: 3, rewardCap: 2, updatedAt: ago(60) });
  put("portal/live", { ticker: "", cut: null, updatedAt: ago(5) });
  put("portal/ads", { hide: [] });

  /* 컴퓨터실: 자리 · 대기 줄 · 도장 · 기기 신호 */
  const WALL = [1, 6, 7, 12, 13, 18, 19, 24];
  const busy = [3, 4, 5, 8, 10, 11, 14, 15, 16, 20], held = [22, 23];
  for (let n = 1; n <= 24; n++) {
    const g = G[(n * 7) % G.length];
    const st = WALL.includes(n) ? "off" : busy.includes(n) ? "busy" : held.includes(n) ? "held" : "free";
    put("portal_seats/" + n, { state: st, since: ago(st === "busy" ? ri(1, 12) : st === "held" ? 1 : ri(2, 9)), uid: st === "busy" ? "anon-seat" + n : "", gid: st === "busy" ? g.id : "", last: st === "free" ? { at: ago(ri(2, 8)), gid: g.id, rank: n === 17 ? 2 : 0 } : null });
    if (!WALL.includes(n)) put("portal_pings/" + n, { at: ago(n === 21 ? 9 : rnd() < 0.5 ? 0.3 : 1), v: "4.0" });
  }
  put("portal_pings/tv", { at: ago(0.5), v: "4.0" });
  [[2, "", 6], [1, "", 4], [4, "친구들", 2], [3, "", 1]].forEach(([p, note, m], i) => put("portal_queue/pvq" + i, { people: p, note, state: "wait", seats: [], at: ago(m), upd: ago(m) }));
  put("portal_queue/pvq9", { people: 2, note: "", state: "seated", seats: [22, 23], at: ago(8), upd: ago(1) });
  for (let i = 0; i < 18; i++) {
    const g = G[(i * 5) % G.length];
    put("portal_done/anon-done" + i, { seat: pick(SEATS_USED), gid: g.id, rank: i === 2 ? 1 : i === 7 ? 3 : 0, who: i % 4 === 0 ? "a1b2c3d4e5f6" : hex(), at: ago(i * 2 + 1), stamped: i > 3, stampedAt: i > 3 ? ago(i * 2) : null });
  }
  put("portal_staff/pv-staff-back", { code: "246810", label: "뒷문 태블릿", kind: "tablet", at: ago(90) });
  put("portal_staff/pv-staff-tv", { code: "246810", label: "전광판 컴퓨터", kind: "pc", at: ago(95) });
  put("portal_staff/pv-staff-front", { code: "246810", label: "앞문 태블릿", kind: "tablet", at: ago(88) });

  window.__pvSeed = { G, ME, devUid, SEATS_USED, NICKS, TEXTS, gameHtml, img };
  F.done();
})();
