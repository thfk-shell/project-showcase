/* AI 그림체 변환 일꾼 (인쇄 PC에서만). 브라우저 안에서 돌아가고 사진을 밖으로 보내지 않는다.
   모델: AnimeGANv2 face_paint_512_v2 (bryandlee/animegan2-pytorch, MIT) → ONNX
   실행기: onnxruntime-web (MIT). 일꾼 하나가 스레드 하나 → 인쇄 PC는 일꾼 여러 개로 4장을 동시에 */
const base = new URL("../", self.location.href).href;
importScripts(base + "vendor/ort/ort.wasm.min.js");
ort.env.wasm.wasmPaths = base + "vendor/ort/";
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
let sess = null, loading = null;
const N = 512, NN = N * N;
function load() {
  if (!loading) loading = ort.InferenceSession.create(base + "models/face_paint_512_v2.onnx", { executionProviders: ["wasm"], graphOptimizationLevel: "all" }).then((s) => (sess = s));
  return loading;
}
onmessage = async (e) => {
  const { id, px, warm } = e.data;
  try {
    await load();
    if (warm) return postMessage({ id, ok: true, warm: true });
    const f = new Float32Array(3 * NN);
    for (let i = 0; i < NN; i++) { f[i] = px[i * 4] / 127.5 - 1; f[NN + i] = px[i * 4 + 1] / 127.5 - 1; f[2 * NN + i] = px[i * 4 + 2] / 127.5 - 1; }
    const t = performance.now();
    const r = await sess.run({ input_image: new ort.Tensor("float32", f, [1, 3, N, N]) });
    const y = r.output_image.data, out = new Uint8ClampedArray(4 * NN);
    for (let i = 0; i < NN; i++) { out[i * 4] = (y[i] + 1) * 127.5; out[i * 4 + 1] = (y[NN + i] + 1) * 127.5; out[i * 4 + 2] = (y[2 * NN + i] + 1) * 127.5; out[i * 4 + 3] = 255; }
    postMessage({ id, ok: true, out, ms: performance.now() - t }, [out.buffer]);
  } catch (err) {
    postMessage({ id, ok: false, err: String((err && err.message) || err) });
  }
};
