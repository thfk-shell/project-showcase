// 손과 몸 알아보기 (MediaPipe, 컴퓨터 안에서만 실행)
// - 손: 손마디 21점  - 몸: 사람/배경 나누기  
const REL = (p) => new URL(p, import.meta.url).href;
let hand = null,
  seg = null;
export const ready = { hand: false, seg: false, fail: false };

export async function loadBody(onState = () => {}) {
  try {
    const { FilesetResolver, HandLandmarker, ImageSegmenter } = await import("../vendor/mediapipe/vision_bundle.mjs");
    const fs = await FilesetResolver.forVisionTasks(REL("../vendor/mediapipe/wasm"));
    const make = async (K, model, opts) => {
      const o = (delegate) => ({ baseOptions: { modelAssetPath: REL("../vendor/models/" + model), delegate }, runningMode: "VIDEO", ...opts });
      try {
        return await K.createFromOptions(fs, o("GPU"));
      } catch {
        return await K.createFromOptions(fs, o("CPU"));
      }
    };
    seg = await make(ImageSegmenter, "selfie_segmenter.tflite", { outputConfidenceMasks: true, outputCategoryMask: false });
    ready.seg = true;
    onState();
    hand = await make(HandLandmarker, "hand_landmarker.task", { numHands: 6, minHandDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    ready.hand = true;
  } catch (e) {
    console.warn("손·몸 인식을 불러오지 못함", e);
    ready.fail = true;
  }
  onState();
}

const stamp = { h: 0, s: 0 };
const ts = (k) => (stamp[k] = Math.max(stamp[k] + 1, Math.round(performance.now())));

/* ---------- 손 ---------- */
let prev = [];
// cv: 화면과 같은 모양(잘라내고 뒤집은) 캔버스 → 화면 좌표의 손 목록
export function findHands(cv, W, H) {
  const now = performance.now();
  let raw = [];
  try {
    raw = hand.detectForVideo(cv, ts("h")).landmarks || [];
  } catch {}
  const used = new Set();
  const out = raw.map((pts) => {
    const p = pts.map((q) => ({ x: q.x * W, y: q.y * H }));
    let best = null,
      bd = W * 0.2;
    for (const o of prev) {
      const d = Math.hypot(o[9].x - p[9].x, o[9].y - p[9].y);
      if (d < bd && !used.has(o)) (bd = d), (best = o);
    }
    if (best) {
      used.add(best);
      const k = Math.min(1, 0.45 + bd / (W * 0.04)); // 천천히 움직일 땐 떨림 제거, 빨리 움직이면 바로 따라감
      for (let i = 0; i < 21; i++) (p[i].x = best[i].x + (p[i].x - best[i].x) * k), (p[i].y = best[i].y + (p[i].y - best[i].y) * k);
      p.id = best.id;
    } else p.id = Math.random();
    p.seen = now;
    return p;
  });
  // 잠깐 놓친 손은 0.18초만 이어 준다
  for (const o of prev) if (!used.has(o) && now - o.seen < 180) out.push(o);
  prev = out;
  return out.map(handInfo);
}
export function handInfo(p) {
  const d = (a, b) => Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y);
  const size = Math.max(1, d(0, 9));
  const ext = [8, 12, 16, 20].map((t) => d(0, t) > d(0, t - 2) * 1.12);
  const palm = [0, 5, 9, 13, 17].reduce((a, i) => ({ x: a.x + p[i].x / 5, y: a.y + p[i].y / 5 }), { x: 0, y: 0 });
  return { p, id: p.id, size, palm, point: ext[0] && !ext[1] && !ext[2], open: ext.filter(Boolean).length >= 4 };
}

/* ---------- 몸 ---------- */
export function newMask(w = 256, h = 256) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return { cv, w, h, data: new Float32Array(w * h), img: null };
}
export function findBody(cv, mask, blend = 0.65) {
  let r;
  try {
    r = seg.segmentForVideo(cv, ts("s"));
    const m = r.confidenceMasks[r.confidenceMasks.length - 1];
    const a = m.getAsFloat32Array();
    if (mask.w !== m.width || mask.h !== m.height) Object.assign(mask, newMask(m.width, m.height)), (blend = 1);
    const D = mask.data,
      g = mask.cv.getContext("2d");
    const im = (mask.img ||= g.createImageData(mask.w, mask.h)),
      px = im.data;
    for (let i = 0; i < D.length; i++) {
      D[i] += (a[i] - D[i]) * blend;
      const v = (D[i] - 0.35) / 0.3;
      px[i * 4 + 3] = v <= 0 ? 0 : v >= 1 ? 255 : v * 255;
    }
    g.putImageData(im, 0, 0);
    return true;
  } catch (e) {
    return false;
  } finally {
    r?.close?.();
  }
}
