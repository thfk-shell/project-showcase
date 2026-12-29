// 얼굴 위치 찾기 (MediaPipe Face Landmarker, 컴퓨터 안에서만 실행 — 사진을 밖으로 보내지 않음)
// 모델·실행 파일은 vendor/ 폴더에 들어 있어서 인터넷이 없어도 된다.

let lm = null;
let loading = null;

export function loadFace(onState = () => {}) {
  if (loading) return loading;
  loading = (async () => {
    onState("loading");
    const { FilesetResolver, FaceLandmarker } = await import("../vendor/mediapipe/vision_bundle.mjs");
    const fs = await FilesetResolver.forVisionTasks(new URL("../vendor/mediapipe/wasm", import.meta.url).href);
    const opts = (delegate) => ({
      baseOptions: { modelAssetPath: new URL("../vendor/models/face_landmarker.task", import.meta.url).href, delegate },
      runningMode: "VIDEO",
      numFaces: 8,
      minFaceDetectionConfidence: 0.5,
      minFacePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
    try {
      lm = await FaceLandmarker.createFromOptions(fs, opts("GPU"));
    } catch (e) {
      console.warn("GPU 얼굴 인식 실패 → CPU", e);
      lm = await FaceLandmarker.createFromOptions(fs, opts("CPU"));
    }
    onState("ready");
    return lm;
  })().catch((e) => {
    console.warn("얼굴 인식을 불러오지 못함", e);
    onState("fail");
    loading = null;
    throw e;
  });
  return loading;
}

let lastTs = -1;
export function detect(video, now) {
  if (!lm || !(video.videoWidth || video.naturalWidth)) return null;
  const ts = Math.max(lastTs + 1, Math.round(now));
  lastTs = ts;
  try {
    return lm.detectForVideo(video, ts).faceLandmarks || [];
  } catch (e) {
    return null;
  }
}

// 쓰는 점 번호 (MediaPipe 얼굴 그물 478점)
const IDX = { top: 10, chin: 152, left: 234, right: 454, nose: 1, mT: 13, mB: 14, mL: 61, mR: 291, cL: 50, cR: 280, nL: 98, nR: 327, eL1: 33, eL2: 133, eR1: 362, eR2: 263, lA1: 159, lA2: 145, lB1: 386, lB2: 374, irL: 468, irR: 473 };

// 카메라 좌표(0~1) → 화면 좌표(px). crop=[x,y,w,h], mirror
export function toFaces(raw, crop, mirror, W, H) {
  return raw.map((pts) => {
    const P = (i) => {
      const q = pts[i];
      let u = (q.x - crop[0]) / crop[2];
      const v = (q.y - crop[1]) / crop[3];
      if (mirror) u = 1 - u;
      return { x: u * W, y: v * H };
    };
    const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const f = {};
    for (const [k, i] of Object.entries(IDX)) if (pts[i]) f[k] = P(i);
    f.eyeA = f.irL || mid(f.eL1, f.eL2);
    f.eyeB = f.irR || mid(f.eR1, f.eR2);
    return f;
  });
}

// 떨림 줄이기: 화면에서 가까운 얼굴끼리 짝지어 부드럽게 따라가기. 사람마다 같은 id가 이어진다
let prev = [],
  nextId = 1;
export function smooth(faces, k = 0.55) {
  const now = performance.now(),
    pairs = [];
  faces.forEach((f, i) => prev.forEach((p, j) => {
    const d = Math.hypot(p.nose.x - f.nose.x, p.nose.y - f.nose.y),
      w = Math.hypot(f.right.x - f.left.x, f.right.y - f.left.y);
    if (d < Math.max(60, w * 0.9)) pairs.push([d, i, j]);
  }));
  const F = new Map(),
    P = new Set();
  for (const [, i, j] of pairs.sort((a, b) => a[0] - b[0])) if (!F.has(i) && !P.has(j)) F.set(i, prev[j]), P.add(j);
  const out = faces.map((f, i) => {
    const b = F.get(i),
      g = {};
    for (const q of Object.keys(f)) g[q] = b?.[q] ? { x: b[q].x + (f[q].x - b[q].x) * k, y: b[q].y + (f[q].y - b[q].y) * k } : f[q];
    return geom(Object.assign(g, { id: b?.id ?? nextId++, seen: now }));
  });
  // 잠깐 놓친 얼굴의 번호는 0.6초 동안 기억한다
  prev = [...out, ...prev.filter((p, j) => !P.has(j) && now - p.seen < 600)];
  return out.sort((a, b) => a.cx - b.cx);
}

// 얼굴 크기·기울기·입 벌림
function geom(f) {
  let a = f.eyeA,
    b = f.eyeB;
  if (a.x > b.x) [a, b] = [b, a];
  f.L = a;
  f.Rt = b;
  f.ang = Math.atan2(b.y - a.y, b.x - a.x);
  f.w = Math.hypot(f.right.x - f.left.x, f.right.y - f.left.y);
  f.h = Math.hypot(f.chin.x - f.top.x, f.chin.y - f.top.y);
  f.open = Math.hypot(f.mB.x - f.mT.x, f.mB.y - f.mT.y) / Math.max(1, f.h);
  const lid = (u, d, a, b) => Math.hypot(f[u].x - f[d].x, f[u].y - f[d].y) / Math.max(1, Math.hypot(f[a].x - f[b].x, f[a].y - f[b].y));
  f.eye = (lid("lA1", "lA2", "eL1", "eL2") + lid("lB1", "lB2", "eR1", "eR2")) / 2; // 0에 가까우면 감은 눈
  f.cx = (f.left.x + f.right.x) / 2;
  f.cy = (f.top.y + f.chin.y) / 2;
  return f;
}
