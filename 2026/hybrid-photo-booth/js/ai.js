/* AI 일꾼 모음: 여러 일꾼에게 사진을 나눠 주고, 실패하면 원본을 돌려준다 */
const N = 512;
export class AIPool {
  constructor(size) {
    const hc = navigator.hardwareConcurrency || 4;
    this.size = Math.max(1, Math.min(size || 4, hc > 2 ? hc - 1 : 1, 4));
    this.workers = []; this.free = []; this.queue = []; this.seq = 0; this.cb = new Map();
    this.ready = false; this.failed = "";
  }
  start() {
    if (this.workers.length) return this.warm;
    for (let i = 0; i < this.size; i++) {
      const w = new Worker(new URL("./ai-worker.js", import.meta.url));
      w.onmessage = (e) => { const f = this.cb.get(e.data.id); this.cb.delete(e.data.id); this.free.push(w); this.pump(); f && f(e.data); };
      w.onerror = (e) => { this.failed = e.message || "worker"; };
      this.workers.push(w);
    }
    // 모든 일꾼이 모델을 미리 불러 두게 한다
    this.warm = Promise.all(this.workers.map((w) => new Promise((res) => { const id = ++this.seq; this.cb.set(id, (d) => res(d)); w.postMessage({ id, warm: true }); })))
      .then((r) => { const bad = r.find((d) => !d.ok); if (bad) throw new Error(bad.err); this.ready = true; })
      .catch((e) => { this.failed = String(e.message || e); throw e; });
    return this.warm;
  }
  pump() {
    while (this.free.length && this.queue.length) {
      const w = this.free.shift(), job = this.queue.shift();
      this.cb.set(job.id, job.res);
      w.postMessage({ id: job.id, px: job.px }, [job.px.buffer]);
    }
  }
  run(px) { return new Promise((res) => { this.queue.push({ id: ++this.seq, px, res }); this.pump(); }); }
  /* img → 그림체 canvas (실패하면 null) */
  async convert(img) {
    const c = document.createElement("canvas"); c.width = c.height = N;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, N, N);
    const px = new Uint8ClampedArray(g.getImageData(0, 0, N, N).data);
    const r = await Promise.race([this.run(px), new Promise((res) => setTimeout(() => res({ ok: false, err: "timeout" }), 90000))]);
    if (!r.ok) return null;
    g.putImageData(new ImageData(r.out, N, N), 0, 0);
    c._ms = r.ms;
    return c;
  }
}
