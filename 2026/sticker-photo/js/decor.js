// 입장 화면과 포스터가 함께 쓰는 '스티커 사진관' 장식: 흰 테두리로 오려 낸 스티커 그림과 글자
const S = {
  star: `<path fill="#ffd15c" d="M50 6l13 28 31 4-23 21 6 31-27-15-27 15 6-31L6 38l31-4z"/><g fill="#45262e"><circle cx="41" cy="48" r="4"/><circle cx="59" cy="48" r="4"/></g><path d="M43 57q7 7 14 0" fill="none" stroke="#45262e" stroke-width="3.5" stroke-linecap="round"/><g fill="#ff9d8a"><circle cx="34" cy="56" r="4"/><circle cx="66" cy="56" r="4"/></g>`,
  berry: `<path fill="#f0506b" d="M50 94C18 76 8 48 20 34c9-10 22-7 30-2 8-5 21-8 30 2 12 14 2 42-30 60z"/><path fill="#58b06c" d="M50 34c-8-2-18 2-22 8 0-10 6-17 14-18-3-4-3-8-1-12 6 2 9 6 9 11 0-5 3-9 9-11 2 4 2 8-1 12 8 1 14 8 14 18-4-6-14-10-22-8z"/><g fill="#ffe7a3"><ellipse cx="34" cy="52" rx="2.5" ry="4"/><ellipse cx="50" cy="48" rx="2.5" ry="4"/><ellipse cx="66" cy="52" rx="2.5" ry="4"/><ellipse cx="42" cy="66" rx="2.5" ry="4"/><ellipse cx="58" cy="66" rx="2.5" ry="4"/><ellipse cx="50" cy="80" rx="2.5" ry="4"/></g>`,
  camera: `<rect x="6" y="28" width="88" height="58" rx="13" fill="#4fb0d8"/><rect x="28" y="16" width="34" height="18" rx="6" fill="#3a93ba"/><rect x="6" y="46" width="88" height="12" fill="#fff3cf"/><circle cx="50" cy="56" r="23" fill="#fffaf0"/><circle cx="50" cy="56" r="16" fill="#45262e"/><circle cx="44" cy="50" r="5" fill="#fff"/><circle cx="80" cy="38" r="5" fill="#ffd15c"/>`,
  heart: `<path fill="#ff7d95" d="M50 90C14 66 4 46 12 28c8-17 30-16 38 2 8-18 30-19 38-2 8 18-2 38-38 62z"/><path d="M22 32q4-9 13-8" fill="none" stroke="#ffd0d9" stroke-width="6" stroke-linecap="round"/>`,
  rainbow: `<path fill="#ef6377" d="M8 72a42 42 0 0 1 84 0H80a30 30 0 0 0-60 0z"/><path fill="#ffd15c" d="M17 72a33 33 0 0 1 66 0H72a22 22 0 0 0-44 0z"/><path fill="#5fb7de" d="M27 72a23 23 0 0 1 46 0H61a11 11 0 0 0-22 0z"/><path fill="#fff" d="M4 80a11 11 0 0 1 12-15 12 12 0 0 1 21 3 9 9 0 0 1 0 18H12a8 8 0 0 1-8-6zM60 80a11 11 0 0 1 12-15 12 12 0 0 1 21 3 9 9 0 0 1 0 18H68a8 8 0 0 1-8-6z"/>`,
  donut: `<path fill="#dca05c" fill-rule="evenodd" d="M50 8a42 42 0 1 0 .1 0zM50 38a13 13 0 1 1-.1 0z"/><path fill="#ff9dba" fill-rule="evenodd" d="M50 13a37 37 0 0 1 36 40c-4 7-9 2-13 9-4 8-10 2-16 11-5 7-12-3-19 0-8 3-9-8-15-10-8-3-10-7-9-13a37 37 0 0 1 36-37zM50 36a15 15 0 1 0 .1 0z"/><g stroke-width="4.5" stroke-linecap="round"><path stroke="#fff" d="M30 30l5 5M72 60l-6 3"/><path stroke="#ffe38a" d="M56 22l6-2M24 52l6 2"/><path stroke="#7fd0ef" d="M74 36l3 6M42 74l5-3"/></g>`,
  tulip: `<path d="M50 50v46" stroke="#58a868" stroke-width="7" stroke-linecap="round"/><path fill="#6fbd7c" d="M50 92c-22 0-28-14-28-26 16 2 28 10 28 26zm0 0c22 0 28-14 28-26-16 2-28 10-28 26z"/><path fill="#ff8fa6" d="M26 14c9 1 14 5 16 11 2-8 5-13 8-17 3 4 6 9 8 17 2-6 7-10 16-11 6 26-6 42-24 42S20 40 26 14z"/>`,
};
export const art = (id, size, rot = 0, cls = "st") =>
  `<svg class="${cls}" viewBox="-10 -10 120 120" width="${size}" height="${size}" style="--r:${rot}deg" aria-hidden="true"><g stroke="#fff" stroke-width="17" stroke-linejoin="round" class="cut">${S[id].replace(/stroke="#[^"]+"/g, 'stroke="#fff"').replace(/stroke-width="[^"]+"/g, 'stroke-width="17"')}</g>${S[id]}</svg>`;
// 글자 하나하나를 스티커처럼
const COL = ["#e2476a", "#f08a24", "#2f9d74", "#2b86bd", "#8a5fc4"];
export function letters(node, text) {
  node.setAttribute("aria-label", text);
  let k = 0;
  node.replaceChildren(
    ...[...text].map((c) => {
      const s = document.createElement("span");
      s.setAttribute("aria-hidden", "true");
      if (c === " ") s.className = "sp";
      else (s.className = "lt"), (s.textContent = c), s.style.setProperty("--c", COL[k % 5]), s.style.setProperty("--r", [-5, 4, -3, 5, -4, 3][k % 6] + "deg"), s.style.setProperty("--y", [2, -3, 3, -2][k++ % 4] + "%");
      return s;
    })
  );
}
