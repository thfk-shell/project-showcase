// 저장: 300dpi 정보를 넣은 PNG → (1) 지정한 폴더에 바로 쓰기 (2) 다운로드
// 폴더 지정은 Chrome/Edge의 File System Access 기능. 사진은 이 컴퓨터 안에만 저장된다.

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// PNG에 pHYs(해상도) 넣기 → 사진 앱·인쇄 앱이 4×6인치로 인식
export async function png300(canvas, dpi = 300) {
  const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
  const src = new Uint8Array(await blob.arrayBuffer());
  const ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(21);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
  dv.setUint32(8, ppm);
  dv.setUint32(12, ppm);
  chunk[16] = 1;
  dv.setUint32(17, crc32(chunk.subarray(4, 17)));
  const at = 33; // 서명 8 + IHDR 25
  const out = new Uint8Array(src.length + 21);
  out.set(src.subarray(0, at), 0);
  out.set(chunk, at);
  out.set(src.subarray(at), at + 21);
  return new Blob([out], { type: "image/png" });
}

/* ---------- 폴더 기억 (IndexedDB) ---------- */
function idb() {
  return new Promise((res, rej) => {
    const q = indexedDB.open("booth", 1);
    q.onupgradeneeded = () => q.result.createObjectStore("kv");
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
export async function kvGet(k) {
  try {
    const db = await idb();
    return await new Promise((r) => {
      const q = db.transaction("kv").objectStore("kv").get(k);
      q.onsuccess = () => r(q.result);
      q.onerror = () => r(undefined);
    });
  } catch {
    return undefined;
  }
}
export async function kvSet(k, v) {
  try {
    const db = await idb();
    await new Promise((r) => {
      const tx = db.transaction("kv", "readwrite");
      v === undefined ? tx.objectStore("kv").delete(k) : tx.objectStore("kv").put(v, k);
      tx.oncomplete = r;
      tx.onerror = r;
    });
  } catch {}
}

let dir = null;
export const canPickFolder = () => typeof window.showDirectoryPicker === "function";
export async function restoreFolder() {
  dir = (await kvGet("dir")) || null;
  return dir;
}
export async function pickFolder() {
  dir = await window.showDirectoryPicker({ id: "booth-print", mode: "readwrite" });
  await kvSet("dir", dir);
  return dir;
}
export async function forgetFolder() {
  dir = null;
  await kvSet("dir", undefined);
}
export const folderName = () => dir?.name || "";

let dl = null;
export function useArtifactDownloads(ns) {
  dl = ns;
}

// 반환: "folder" | "download" | "artifact"
export async function saveBlob(blob, name) {
  if (dir) {
    try {
      let p = await dir.queryPermission({ mode: "readwrite" });
      if (p !== "granted") p = await dir.requestPermission({ mode: "readwrite" });
      if (p === "granted") {
        const fh = await dir.getFileHandle(name, { create: true });
        const w = await fh.createWritable();
        await w.write(blob);
        await w.close();
        return "folder";
      }
    } catch (e) {
      console.warn("폴더 저장 실패 → 다운로드", e);
    }
  }
  if (dl) {
    await dl.save({ filename: name, data: blob });
    return "artifact";
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return "download";
}
