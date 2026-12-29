// 완성한 사진을 '중간 컴퓨터'로 자동 전송한다. 끊겨도 이 컴퓨터(IndexedDB)에 쌓아 두고 될 때까지 다시 보낸다.
import { kvGet, kvSet } from "./save.js";

let cfg = { url: "", code: "", booth: "A" };
let box = [],
  busy = false,
  timer = 0,
  loaded = null;
export const state = { on: false, ok: false, waiting: 0, ahead: 0, msg: "" };
let onChange = () => {};
const fix = (u) => {
  u = (u || "").trim().replace(/\/+$/, "");
  if (!u) return "";
  if (!/^https?:\/\//.test(u)) u = "http://" + u;
  return /:\d+$/.test(u) ? u : u + ":8790";
};
const head = () => ({ "X-Code": cfg.code, "X-Booth": encodeURIComponent(cfg.booth) });
const emit = (o) => {
  Object.assign(state, o, { waiting: box.length });
  onChange(state);
};
async function call(path, opt = {}, ms = 6000) {
  const c = new AbortController(),
    t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(cfg.url + path, { ...opt, headers: { ...head(), ...opt.headers }, signal: c.signal, cache: "no-store" });
    if (r.status === 403) throw new Error("연결 번호가 달라요");
    if (!r.ok) throw new Error("응답 오류 " + r.status);
    return await r.json();
  } catch (e) {
    throw e.name === "AbortError" || e instanceof TypeError ? new Error("중간 컴퓨터를 찾지 못했어요") : e;
  } finally {
    clearTimeout(t);
  }
}
export async function setHub(c, cb) {
  if (cb) onChange = cb;
  cfg = { url: fix(c.url), code: (c.code || "").trim(), booth: c.booth || "A" };
  await (loaded ||= kvGet("outbox").then((v) => (box = v || [])));
  clearInterval(timer);
  emit({ on: !!cfg.url, ok: false, msg: "" });
  if (!cfg.url) return;
  timer = setInterval(beat, 8000);
  return beat();
}
export async function beat() {
  if (!cfg.url) return false;
  try {
    const r = await call("/api/ping", {}, 4000);
    emit({ ok: true, ahead: r.waiting, msg: "" });
    pump();
    return true;
  } catch (e) {
    emit({ ok: false, msg: e.message });
    return false;
  }
}
async function pump() {
  if (busy || !cfg.url) return;
  busy = true;
  try {
    while (box.length) {
      const j = box[0];
      const r = await call("/api/photo?name=" + encodeURIComponent(j.name), { method: "POST", body: j.blob, headers: { "Content-Type": "image/png" } }, 20000);
      box = box.filter((x) => x !== j);
      await kvSet("outbox", box); // 받았다는 답을 들은 뒤에만 지운다
      emit({ ok: true, ahead: r.waiting, msg: "" });
    }
  } catch (e) {
    emit({ ok: false, msg: e.message });
  } finally {
    busy = false;
  }
}
// 보관부터 하고 보낸다. 3초 안에 도착하면 true
export async function send(blob, name) {
  box = [...box, { blob, name }];
  await kvSet("outbox", box);
  emit({});
  await Promise.race([pump(), new Promise((r) => setTimeout(r, 3000))]);
  return !box.some((j) => j.name === name);
}
