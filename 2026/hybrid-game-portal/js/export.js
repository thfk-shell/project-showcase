/* 자세한 자료 내보내기 (21차): 기록을 표 여러 장으로 정리해서 엑셀 파일 하나 또는 CSV로 내려받는다. 관리자만 쓴다 */
import { TAG, TAG_KEYS, rankList, runText, scoreItem, teacherName } from "./lib.js";

const KST = 9 * 3600e3, ms = (x) => (x && x.toMillis ? x.toMillis() : typeof x === "number" ? x : 0);
const p2 = (n) => String(n).padStart(2, "0");
const kd = (t) => { const d = new Date(t + KST); return { day: `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`, h: d.getUTCHours(), m: d.getUTCMinutes(), s: d.getUTCSeconds() }; };
const full = (t) => { if (!t) return ""; const k = kd(t); return `${k.day} ${p2(k.h)}:${p2(k.m)}:${p2(k.s)}`; };
const day = (t) => (t ? kd(t).day : ""), time = (t) => full(t).slice(11);
const mean = (a) => (a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : "");
const med = (a) => { if (!a.length) return ""; const s = a.slice().sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : +((s[i - 1] + s[i]) / 2).toFixed(2); };
const pct = (a, b) => (b ? +((a / b) * 100).toFixed(1) : "");
const num = (sn) => (/^\d{5}$/.test(String(sn || "")) ? +sn : sn || "");
const isNum = (x) => typeof x === "number" && isFinite(x);

/* only: "2026-12-30"처럼 하루만 고르거나 "" (전체). log·who는 admin.js의 visitLog·whoFinder 결과 */
export function buildTables({ games, plays, revs, runs, log, who, devs, only = "" }) {
  const inDay = (t) => !only || day(t) === only;
  const G = Object.fromEntries(games.map((g) => [g.id, g])), title = (id) => (G[id] || {}).title || `(지워진 게임 ${id})`;
  const byUid = {}; games.forEach((g) => { if (g.devUid) byUid[g.devUid] = g; });
  const person = (v) => {
    if (!v) return { kind: "알 수 없음", sn: "", name: "", key: "" };
    if (v.guest) { const n = teacherName(v.name) || v.name || "(성함 없음)"; return { kind: "선생님", sn: "", name: n, key: "t:" + n }; }
    return { kind: devs.has(String(v.sn)) ? "부원" : "학생", sn: String(v.sn), name: v.name || "", key: "s:" + v.sn };
  };
  // 구글로 로그인한 부원은 입장 기록이 없어서, 올린 게임의 개발자 정보로 찾는다
  const owner = (uid, at) => {
    const v = who(uid, at); if (v) return person(v);
    const g = byUid[uid]; if (g) return { kind: "부원", sn: String(g.devSn || ""), name: String(g.devName || "").replace(/^\d{5}_/, ""), key: "s:" + g.devSn };
    return { kind: "알 수 없음", sn: "", name: "", key: "u:" + uid };
  };
  const R = Object.fromEntries(revs.map((r) => [r.id, r]));
  const P = plays.filter((p) => inDay(ms(p.at))).sort((a, b) => ms(a.at) - ms(b.at)).map((p) => {
    const a = ms(p.at), z = ms(p.endedAt);
    return { ...p, t: a, z, sec: p.ended && z >= a && a ? Math.round((z - a) / 1000) : null, o: owner(p.uid, p.at), r: R[p.id] || null };
  });
  const V = log.filter((v) => inDay(ms(v.at))).map((v) => ({ t: ms(v.at), o: person(v), uid: v.uid }));
  const RV = revs.filter((r) => inDay(ms(r.at))).sort((a, b) => ms(a.at) - ms(b.at)).map((r) => ({ ...r, t: ms(r.at), o: owner(r.uid, r.at) }));
  const tagText = (r) => (r && r.tags ? r.tags.map((t) => TAG[t] || t).join(", ") : "");
  const uniq = (a) => new Set(a.filter(Boolean)).size, kinds = (a, k) => a.filter((x) => x.o.kind === k);
  const T = [];

  /* 1 요약 */
  const days = [...new Set([...V.map((v) => day(v.t)), ...P.map((p) => day(p.t))].filter(Boolean))].sort();
  const line = (label, v, p, r) => {
    const secs = p.map((x) => x.sec).filter((x) => x != null), done = p.filter((x) => x.ended).length;
    return [label, uniq(v.filter((x) => x.o.kind === "학생" || x.o.kind === "선생님").map((x) => x.o.key)), uniq(kinds(v, "학생").map((x) => x.o.key)), uniq(kinds(v, "선생님").map((x) => x.o.key)), uniq(kinds(v, "부원").map((x) => x.o.key)), v.length,
      p.length, p.filter((x) => x.o.kind === "부원").length, done, pct(done, p.length), secs.length ? +(secs.reduce((a, b) => a + b, 0) / 60).toFixed(1) : 0, med(secs), r.length, mean(r.map((x) => x.stars)), r.filter((x) => x.text).length];
  };
  T.push({ name: "1 요약", rows: [["날짜", "온 사람(부원 빼고)", "학생", "선생님", "부원", "입장 횟수", "플레이 판 수", "그중 부원 판", "끝낸 판", "끝낸 비율(%)", "플레이 시간 합(분)", "한 판 시간 중앙값(초)", "별점 수", "별점 평균", "글 있는 한줄평"],
    line(only || "전체", V, P, RV), ...(only ? [] : days.map((d) => line(d, V.filter((v) => day(v.t) === d), P.filter((p) => day(p.t) === d), RV.filter((r) => day(r.t) === d))))] });

  /* 2 게임별 */
  T.push({ name: "2 게임별", rows: [["게임", "개발자", "개발자 학번", "상태", "버전", "플레이 판 수", "그중 부원 판", "플레이한 사람", "2판 이상 한 사람", "끝낸 판", "끝낸 비율(%)", "점수 나온 판", "한 판 시간 평균(초)", "한 판 시간 중앙값(초)", "점수 평균", "점수 중앙값", "점수 최고", "점수 최저",
    "별점 수", "별점 평균", "별점 평균(부원 빼고)", "5점", "4점", "3점", "2점", "1점", "글 있는 한줄평", "숨긴 한줄평", "첫 플레이", "마지막 플레이", ...TAG_KEYS.map((k) => "태그: " + TAG[k])],
    ...games.map((g) => {
      const p = P.filter((x) => x.gid === g.id), r = RV.filter((x) => x.gid === g.id), sc = p.map((x) => x.score).filter(isNum), se = p.map((x) => x.sec).filter((x) => x != null), c = {};
      p.forEach((x) => { if (x.o.key) c[x.o.key] = (c[x.o.key] || 0) + 1; });
      const done = p.filter((x) => x.ended).length, low = scoreItem(g.scoreRule || { better: "high" }).better === "low", hi = sc.length ? Math.max(...sc) : "", lo = sc.length ? Math.min(...sc) : "";
      return [g.title + (g.isTest ? " (테스트 게임)" : ""), g.devName || "", num(g.devSn), ({ live: "공개", review: "검토 대기", draft: "작성 중" })[g.status] || g.status || "", g.ver || "", p.length, p.filter((x) => x.o.kind === "부원").length, Object.keys(c).length, Object.values(c).filter((n) => n > 1).length, done, pct(done, p.length), sc.length, mean(se), med(se), mean(sc), med(sc), low ? lo : hi, low ? hi : lo,
        r.length, mean(r.map((x) => x.stars)), mean(r.filter((x) => x.o.kind !== "부원").map((x) => x.stars)), ...[5, 4, 3, 2, 1].map((n) => r.filter((x) => x.stars === n).length), r.filter((x) => x.text).length, r.filter((x) => x.hidden).length, full(p.length ? p[0].t : 0), full(p.length ? p[p.length - 1].t : 0),
        ...TAG_KEYS.map((k) => r.filter((x) => (x.tags || []).includes(k)).length)];
    }).sort((a, b) => b[5] - a[5])] });

  /* 3 플레이 기록 전체 */
  T.push({ name: "3 플레이 기록", rows: [["순서", "날짜", "시작", "끝", "걸린 시간(초)", "게임", "게임 버전", "점수①", "점수②", "결과", "구분", "학번", "이름", "별점", "한줄평", "태그"],
    ...P.map((p, i) => [i + 1, day(p.t), time(p.t), time(p.z), p.sec == null ? "" : p.sec, title(p.gid), p.ver || "", isNum(p.score) ? p.score : "", isNum(p.score2) ? p.score2 : "", !p.ended ? "중간에 나감" : isNum(p.score) ? "점수 기록" : "점수 없이 끝남", p.o.kind, num(p.o.sn), p.o.name, p.r ? p.r.stars : "", p.r ? p.r.text || "" : "", tagText(p.r)])] });

  /* 4 사람별 · 5 사람×게임 */
  const M = new Map(), get = (o) => { if (!M.has(o.key)) M.set(o.key, { o, v: [], p: [], r: [] }); const m = M.get(o.key); if (o.name) m.o = o; return m; };
  V.forEach((v) => get(v.o).v.push(v)); P.forEach((p) => { if (p.o.kind !== "알 수 없음") get(p.o).p.push(p); }); RV.forEach((r) => { if (r.o.kind !== "알 수 없음") get(r.o).r.push(r); });
  const ord = { 학생: 0, 선생님: 1, 부원: 2 }, people = [...M.values()].sort((a, b) => ord[a.o.kind] - ord[b.o.kind] || String(a.o.sn + a.o.name).localeCompare(String(b.o.sn + b.o.name)));
  const cls = (o) => (o.sn.length === 5 ? [+o.sn[0], +o.sn.slice(1, 3), +o.sn.slice(3)] : ["", "", ""]);
  T.push({ name: "4 사람별", rows: [["구분", "학번", "학년", "반", "번호", "이름", "입장 횟수", "첫 입장", "마지막 입장", "플레이 판 수", "해 본 게임 수", "플레이 시간 합(분)", "별점 수", "준 별점 평균", "글 있는 한줄평", "해 본 게임"],
    ...people.map((m) => { const s = m.p.map((x) => x.sec).filter((x) => x != null), g = [...new Set(m.p.map((x) => title(x.gid)))]; return [m.o.kind, num(m.o.sn), ...cls(m.o), m.o.name, m.v.length, full(m.v.length ? m.v[0].t : 0), full(m.v.length ? m.v[m.v.length - 1].t : 0), m.p.length, g.length, +(s.reduce((a, b) => a + b, 0) / 60).toFixed(1), m.r.length, mean(m.r.map((x) => x.stars)), m.r.filter((x) => x.text).length, g.join(", ")]; })] });
  const gs = games.filter((g) => P.some((p) => p.gid === g.id));
  T.push({ name: "5 사람별 게임 판 수", rows: [["구분", "학번", "이름", "합계", ...gs.map((g) => g.title)], ...people.filter((m) => m.p.length).map((m) => [m.o.kind, num(m.o.sn), m.o.name, m.p.length, ...gs.map((g) => m.p.filter((p) => p.gid === g.id).length || "")])] });

  /* 6 학년·반별 */
  const C = {}; people.filter((m) => m.o.kind === "학생" && m.o.sn.length === 5).forEach((m) => { const k = m.o.sn.slice(0, 3), c = C[k] || (C[k] = { n: 0, v: 0, p: 0, r: [] }); c.n++; c.v += m.v.length; c.p += m.p.length; c.r.push(...m.r.map((x) => x.stars)); });
  T.push({ name: "6 학년 반별", rows: [["학년", "반", "온 학생 수(부원 빼고)", "입장 횟수", "플레이 판 수", "별점 수", "준 별점 평균"], ...Object.keys(C).sort().map((k) => [+k[0], +k.slice(1), C[k].n, C[k].v, C[k].p, C[k].r.length, mean(C[k].r)])] });

  /* 7 시간대별 (10분) */
  const B = {}, slot = (t) => { const k = Math.floor(t / 6e5) * 6e5; return B[k] || (B[k] = { v: [], p: 0, r: 0 }); };
  V.forEach((v) => { if (v.t) slot(v.t).v.push(v); }); P.forEach((p) => { if (p.t) slot(p.t).p++; }); RV.forEach((r) => { if (r.t) slot(r.t).r++; });
  T.push({ name: "7 시간대별", rows: [["날짜", "시작 시각(10분 단위)", "입장 횟수", "들어온 사람", "시작한 판 수", "별점 수"], ...Object.keys(B).map(Number).sort((a, b) => a - b).map((k) => [day(k), time(k).slice(0, 5), B[k].v.length, uniq(B[k].v.map((v) => v.o.key)), B[k].p, B[k].r])] });

  /* 8 입장 순서 */
  const pc = {}, pcOf = (u) => pc[u] || (pc[u] = Object.keys(pc).length + 1);
  T.push({ name: "8 입장 순서", rows: [["순서", "날짜", "시각", "구분", "학번", "이름", "접속 번호(같으면 같은 컴퓨터)"], ...V.map((v, i) => [i + 1, day(v.t), time(v.t), v.o.kind, num(v.o.sn), v.o.name, pcOf(v.uid)])] });

  /* 9 한줄평 전체 */
  T.push({ name: "9 별점 한줄평", rows: [["날짜", "시각", "게임", "게임 버전", "별점", "한줄평", "태그", "닉네임", "숨김", "구분", "학번", "이름", "개발자 답글"], ...RV.map((r) => [day(r.t), time(r.t), title(r.gid), r.ver || "", r.stars, r.text || "", tagText(r), r.nick || "익명", r.hidden ? "숨김" : "", r.o.kind, num(r.o.sn), r.o.name, (r.reply && r.reply.text) || ""])] });

  /* 10 랭킹 기록 전체 */
  const PO = Object.fromEntries(plays.map((p) => [p.id, p])), rk = [];
  games.forEach((g) => {
    const rule = g.scoreRule || { better: "high" }, list = (runs[g.id] || []).filter((x) => inDay(ms(x.at))), rank = Object.fromEntries(rankList(list, rule, 1e6).map((x) => [x.id, x.rank]));
    list.sort((a, b) => (rank[a.id] || 1e9) - (rank[b.id] || 1e9) || ms(a.at) - ms(b.at)).forEach((x) => { const p = PO[x.id], o = owner(p ? p.uid : x.uid, p ? p.at : x.at); rk.push([g.title, rank[x.id] || "", runText(x, rule), isNum(x.score) ? x.score : "", isNum(x.score2) ? x.score2 : "", x.nick || "익명", x.dev || o.kind === "부원" ? "부원" : o.kind, num(o.sn), o.name, full(ms(x.at))]); });
  });
  T.push({ name: "10 랭킹 기록", rows: [["게임", "등수(한 사람 최고 기록만)", "기록", "점수①", "점수②", "닉네임", "구분", "학번", "이름", "기록 시간"], ...rk] });
  return T;
}

/* ---------- 엑셀 파일 만들기 (외부 도구 없이) ---------- */
const X = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const col = (n) => { let s = ""; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; };
const wide = (v) => [...String(v == null ? "" : v)].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 2 : 1), 0);
function sheetXml(rows) {
  const w = rows[0].map((_, c) => Math.min(48, Math.max(6, ...rows.slice(0, 300).map((r, i) => wide(r[c]) + (i ? 1 : 3)))));
  const cell = (v, r, c) => (v == null || v === "" ? "" : isNum(v) ? `<c r="${col(c)}${r + 1}"><v>${v}</v></c>` : `<c r="${col(c)}${r + 1}" t="inlineStr"${r ? "" : ' s="1"'}><is><t xml:space="preserve">${X(v)}</t></is></c>`);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${w.map((x, i) => `<col min="${i + 1}" max="${i + 1}" width="${x}" customWidth="1"/>`).join("")}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i, c)).join("")}</row>`).join("")}</sheetData><autoFilter ref="A1:${col(rows[0].length - 1)}${rows.length}"/></worksheet>`;
}
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
function zip(files) { // 압축 없이 묶기만 한다
  const enc = new TextEncoder(), parts = [], dir = []; let off = 0;
  const head = (sig, a) => { const b = new DataView(new ArrayBuffer(a.reduce((n, [s]) => n + s, 4))); b.setUint32(0, sig, true); let p = 4; a.forEach(([s, v]) => { if (s === 2) b.setUint16(p, v, true); else b.setUint32(p, v, true); p += s; }); return new Uint8Array(b.buffer); };
  files.forEach(([name, text]) => {
    const n = enc.encode(name), d = enc.encode(text); let c = ~0 >>> 0; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8); c = ~c >>> 0;
    const m = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, c], [4, d.length], [4, d.length], [2, n.length], [2, 0]], h = head(0x04034b50, m);
    parts.push(h, n, d); dir.push(head(0x02014b50, [[2, 20], ...m, [2, 0], [2, 0], [2, 0], [4, 0], [4, off]]), n); off += h.length + n.length + d.length;
  });
  const size = dir.reduce((n, x) => n + x.length, 0);
  return [...parts, ...dir, head(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, off], [2, 0]])];
}
export function xlsxBlob(tables) {
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', O = "http://schemas.openxmlformats.org/", ids = tables.map((_, i) => i + 1);
  return new Blob(zip([
    ["[Content_Types].xml", `${H}<Types xmlns="${O}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${ids.map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `${H}<Relationships xmlns="${O}package/2006/relationships"><Relationship Id="rId1" Type="${O}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${H}<workbook xmlns="${O}spreadsheetml/2006/main" xmlns:r="${O}officeDocument/2006/relationships"><sheets>${tables.map((t, i) => `<sheet name="${X(t.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${H}<Relationships xmlns="${O}package/2006/relationships">${ids.map((i) => `<Relationship Id="rId${i}" Type="${O}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i}.xml"/>`).join("")}<Relationship Id="rId${ids.length + 1}" Type="${O}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `${H}<styleSheet xmlns="${O}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="맑은 고딕"/></font><font><b/><sz val="11"/><name val="맑은 고딕"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE9E5FF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...tables.map((t, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(t.rows)])
  ]), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
export function saveBlob(name, blob) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
