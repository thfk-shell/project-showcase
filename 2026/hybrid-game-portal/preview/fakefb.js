/* 미리보기 전용: Firebase(compat) 흉내.
   진짜 서버에 접속하지 않고, 브라우저 메모리 안의 가짜 창고로 포털 코드를 그대로 돌린다.
   새로고침하면 처음 상태(seed.js)로 돌아간다. 보안 규칙은 흉내 내지 않는다(관리자 확인용 문서만 막음). */
(function () {
  "use strict";
  const LAT = 35; // 가짜 통신 지연(ms): 불러오는 중 표시가 실제처럼 잠깐 보이게

  /* ---------- 값 종류 ---------- */
  class Timestamp {
    constructor(s, n) { this.seconds = s; this.nanoseconds = n || 0; }
    static fromMillis(m) { return new Timestamp(Math.floor(m / 1000), (m % 1000) * 1e6); }
    static fromDate(d) { return Timestamp.fromMillis(d.getTime()); }
    static now() { return Timestamp.fromMillis(Date.now()); }
    toMillis() { return this.seconds * 1000 + Math.floor(this.nanoseconds / 1e6); }
    toDate() { return new Date(this.toMillis()); }
    isEqual(o) { return o instanceof Timestamp && o.toMillis() === this.toMillis(); }
    valueOf() { return String(this.toMillis()).padStart(16, "0"); }
  }
  class FieldPath { constructor(...seg) { this.seg = seg.map(String); } }
  const SENT = Symbol("sentinel");
  const FieldValue = {
    serverTimestamp: () => ({ [SENT]: "ts" }),
    delete: () => ({ [SENT]: "del" }),
    increment: (n) => ({ [SENT]: "inc", n }),
    arrayUnion: (...v) => ({ [SENT]: "union", v }),
    arrayRemove: (...v) => ({ [SENT]: "remove", v })
  };
  /* 그림처럼 무거운 값은 읽을 때 만든다 (lazy) */
  const LAZY = Symbol("lazy");
  const lazy = (fn) => ({ [LAZY]: fn });

  const isMap = (v) => v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Timestamp) && !(v instanceof Date) && !v[SENT] && !v[LAZY];
  function clone(v) {
    if (v instanceof Date) return Timestamp.fromDate(v);
    if (v instanceof Timestamp) return v;
    if (Array.isArray(v)) return v.map(clone);
    if (v && typeof v === "object" && (v[SENT] || v[LAZY])) return v;
    if (v && typeof v === "object") { const o = {}; for (const k of Object.keys(v)) if (v[k] !== undefined) o[k] = clone(v[k]); return o; }
    return v;
  }
  function err(code, msg) { const e = new Error(msg || code); e.code = code; e.name = "FirebaseError"; return e; }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(15)), (b) => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"[b % 62]).join("").slice(0, 20);

  /* ---------- 창고 ---------- */
  const store = new Map(); // "col/id/col/id" → 데이터
  let readyResolve; const ready = new Promise((r) => (readyResolve = r));
  const parent = (p) => p.split("/").slice(0, -1).join("/");
  const lastSeg = (p) => p.split("/").pop();

  function getField(obj, f) {
    const seg = f instanceof FieldPath ? f.seg : f === "__name__" ? null : String(f).split(".");
    if (!seg) return undefined;
    let v = obj; for (const s of seg) { if (!v || typeof v !== "object") return undefined; v = v[s]; }
    return v;
  }
  function resolve(val, old) {
    if (val && val[SENT]) {
      const k = val[SENT];
      if (k === "ts") return Timestamp.now();
      if (k === "inc") return (typeof old === "number" ? old : 0) + val.n;
      if (k === "union") { const a = Array.isArray(old) ? old.slice() : []; val.v.forEach((x) => { if (!a.some((y) => JSON.stringify(y) === JSON.stringify(x))) a.push(x); }); return a; }
      if (k === "remove") { const a = Array.isArray(old) ? old : []; return a.filter((y) => !val.v.some((x) => JSON.stringify(x) === JSON.stringify(y))); }
    }
    if (isMap(val)) { const o = {}; for (const k of Object.keys(val)) { if (val[k] && val[k][SENT] === "del") continue; o[k] = resolve(val[k], old && typeof old === "object" ? old[k] : undefined); } return o; }
    return val;
  }
  function deepMerge(base, add) {
    const out = isMap(base) ? { ...base } : {};
    for (const k of Object.keys(add)) {
      const v = add[k];
      if (v && v[SENT] === "del") { delete out[k]; continue; }
      if (isMap(v) && isMap(out[k])) out[k] = deepMerge(out[k], v);
      else out[k] = resolve(v, out[k]);
    }
    return out;
  }
  function setPath(obj, seg, v) {
    let o = obj;
    for (let i = 0; i < seg.length - 1; i++) { if (!isMap(o[seg[i]])) o[seg[i]] = {}; else o[seg[i]] = { ...o[seg[i]] }; o = o[seg[i]]; }
    const k = seg[seg.length - 1];
    if (v && v[SENT] === "del") delete o[k]; else o[k] = resolve(v, o[k]);
  }
  /* 쓰기 한 건 적용. kind: set | merge | update | delete */
  function apply(w) {
    const old = store.get(w.path);
    if (w.kind === "delete") { store.delete(w.path); return; }
    if (w.kind === "set") { store.set(w.path, resolve(clone(w.data), undefined)); return; }
    if (w.kind === "merge") { store.set(w.path, deepMerge(old || {}, clone(w.data))); return; }
    if (w.kind === "update") {
      if (!old) throw err("not-found", "No document to update: " + w.path);
      const n = { ...old };
      for (const [f, v] of w.pairs) setPath(n, f instanceof FieldPath ? f.seg : String(f).split("."), clone(v));
      store.set(w.path, n);
    }
  }
  function updatePairs(args) {
    if (args.length === 1 && isMap(args[0])) return Object.entries(args[0]);
    const pairs = []; for (let i = 0; i < args.length; i += 2) pairs.push([args[i], args[i + 1]]);
    return pairs;
  }

  /* 관리자 전용 문서 (역할 판별에 쓰임). 나머지는 모두 허용 */
  function canRead(path) {
    const u = auth.currentUser, admin = !!(u && u.email && u.email === ADMIN_EMAIL);
    if (path === "portal/private" || path.startsWith("portal_sessions/")) return admin;
    return true;
  }
  function hasLazy(v) { if (!v || typeof v !== "object") return false; if (v[LAZY]) return true; if (v instanceof Timestamp) return false; return (Array.isArray(v) ? v : Object.values(v)).some(hasLazy); }
  async function walk(v) {
    if (v && v[LAZY]) return v[LAZY]();
    if (Array.isArray(v)) return Promise.all(v.map(walk));
    if (isMap(v)) { const o = {}; for (const k of Object.keys(v)) o[k] = await walk(v[k]); return o; }
    return v;
  }
  async function materialize(path) {
    const d = store.get(path); if (!d || !hasLazy(d)) return;
    store.set(path, await walk(d));
  }

  /* ---------- 실시간 구독 ---------- */
  const docSubs = new Map(), qSubs = new Set();
  let dirty = new Set(), flushT = null;
  function touched(paths) {
    paths.forEach((p) => dirty.add(p));
    if (!flushT) flushT = setTimeout(flush, LAT);
  }
  function flush() {
    const ch = dirty; dirty = new Set(); flushT = null;
    ch.forEach((p) => { const s = docSubs.get(p); if (s) s.forEach((f) => f()); });
    const cols = new Set(Array.from(ch, parent));
    qSubs.forEach((q) => { if (cols.has(q.col)) q.fire(); });
  }
  async function commit(writes) {
    await ready; await wait(LAT);
    // 모두 되거나 모두 안 되거나
    // 입장: 실제 보안 규칙처럼 입장 코드(바로 전 코드는 잠깐 더)를 확인한다
    writes.forEach((w) => {
      if (w.kind !== "set" || !w.path.startsWith("portal_sessions/") || !w.data) return;
      const pv = store.get("portal/private") || {}, c = String(w.data.code || "");
      const prevOk = pv.labPrev && c === pv.labPrev && pv.labPrevUntil && pv.labPrevUntil.toMillis() > Date.now();
      const snOk = w.data.guest ? w.data.sn === pv.guestCode : /^[1-3]\d{4}$/.test(w.data.sn);
      if (!(c === pv.labCode || prevOk) || !snOk) throw err("permission-denied", "Missing or insufficient permissions.");
    });
    // 운영 기기 등록 (9차): 역할마다 다른 운영 코드. 역할이 없으면 옛 운영 코드 하나
    writes.forEach((w) => {
      if (w.kind !== "set" || !w.path.startsWith("portal_staff/") || !w.data) return;
      const pv = store.get("portal/private") || {}, c = String(w.data.code || ""), codes = pv.staffCodes || {};
      const ok = w.data.role ? !!codes[w.data.role] && c === codes[w.data.role] : !!pv.staffCode && c === pv.staffCode;
      if (!ok) throw err("permission-denied", "Missing or insufficient permissions.");
    });
    const backup = new Map(writes.map((w) => [w.path, store.get(w.path)]));
    try { writes.forEach(apply); }
    catch (e) { backup.forEach((v, p) => { if (v === undefined) store.delete(p); else store.set(p, v); }); throw e; }
    touched(writes.map((w) => w.path));
    if (window.__pvOnWrite) try { window.__pvOnWrite(writes); } catch (e) {}
  }

  /* ---------- 문서 · 컬렉션 · 쿼리 ---------- */
  class DocSnap {
    constructor(ref, data) { this.ref = ref; this.id = ref.id; this._d = data; this.exists = data !== undefined; this.metadata = { hasPendingWrites: false, fromCache: false }; }
    data() { return this._d === undefined ? undefined : clone(this._d); }
    get(f) { return this._d === undefined ? undefined : getField(this._d, f); }
  }
  class DocRef {
    constructor(path) { this.path = path; this.id = lastSeg(path); }
    get parent() { return new ColRef(parent(this.path)); }
    collection(c) { return new ColRef(this.path + "/" + c); }
    async get() {
      await ready; await wait(LAT);
      if (!canRead(this.path)) throw err("permission-denied", "Missing or insufficient permissions.");
      await materialize(this.path);
      return new DocSnap(this, store.get(this.path));
    }
    set(data, opt) { return commit([{ path: this.path, kind: opt && opt.merge ? "merge" : "set", data }]); }
    update(...a) { return commit([{ path: this.path, kind: "update", pairs: updatePairs(a) }]); }
    delete() { return commit([{ path: this.path, kind: "delete" }]); }
    onSnapshot(a, b) {
      const cb = typeof a === "function" ? a : a.next, onErr = typeof a === "function" ? b : a.error;
      let live = true;
      const fire = () => {
        if (!live) return;
        if (!canRead(this.path)) { if (onErr) onErr(err("permission-denied")); return; }
        materialize(this.path).then(() => { if (live) cb(new DocSnap(this, store.get(this.path))); });
      };
      if (!docSubs.has(this.path)) docSubs.set(this.path, new Set());
      docSubs.get(this.path).add(fire);
      ready.then(() => setTimeout(fire, LAT));
      return () => { live = false; const s = docSubs.get(this.path); if (s) s.delete(fire); };
    }
    isEqual(o) { return o && o.path === this.path; }
  }
  function cmp(a, b) {
    if (a instanceof Timestamp) a = a.toMillis(); if (b instanceof Timestamp) b = b.toMillis();
    if (a == null && b == null) return 0; if (a == null) return -1; if (b == null) return 1;
    if (typeof a === "number" && typeof b === "number") return a - b;
    return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
  }
  function test(v, op, x) {
    const c = () => cmp(v, x);
    switch (op) {
      case "==": return v !== undefined && cmp(v, x) === 0 && (v === null) === (x === null);
      case "!=": return v !== undefined && cmp(v, x) !== 0;
      case "<": return v != null && c() < 0; case "<=": return v != null && c() <= 0;
      case ">": return v != null && c() > 0; case ">=": return v != null && c() >= 0;
      case "in": return Array.isArray(x) && x.some((y) => cmp(v, y) === 0 && v !== undefined);
      case "not-in": return v !== undefined && !x.some((y) => cmp(v, y) === 0);
      case "array-contains": return Array.isArray(v) && v.some((y) => cmp(y, x) === 0);
      case "array-contains-any": return Array.isArray(v) && v.some((y) => x.some((z) => cmp(y, z) === 0));
    }
    return false;
  }
  class QuerySnap {
    constructor(docs) { this.docs = docs; this.size = docs.length; this.empty = !docs.length; this.metadata = { hasPendingWrites: false, fromCache: false }; }
    forEach(f) { this.docs.forEach(f); }
    docChanges() { return this.docs.map((d, i) => ({ type: "added", doc: d, oldIndex: -1, newIndex: i })); }
  }
  class Query {
    constructor(col, f = [], o = [], lim = 0) { this.col = col; this.f = f; this.o = o; this.lim = lim; }
    where(fld, op, v) { return new Query(this.col, this.f.concat([[fld, op, clone(v)]]), this.o, this.lim); }
    orderBy(fld, dir) { return new Query(this.col, this.f, this.o.concat([[fld, dir === "desc" ? -1 : 1]]), this.lim); }
    limit(n) { return new Query(this.col, this.f, this.o, n); }
    _run() {
      let rows = [];
      const depth = this.col.split("/").length + 1;
      store.forEach((d, p) => { if (p.split("/").length === depth && parent(p) === this.col) rows.push([p, d]); });
      rows = rows.filter(([p, d]) => this.f.every(([fld, op, v]) => test(fld === "__name__" || (fld && fld._isId) ? lastSeg(p) : getField(d, fld), op, v)));
      if (this.o.length) {
        rows = rows.filter(([, d]) => this.o.every(([fld]) => getField(d, fld) !== undefined));
        rows.sort((A, B) => { for (const [fld, dir] of this.o) { const c = cmp(getField(A[1], fld), getField(B[1], fld)); if (c) return c * dir; } return A[0] < B[0] ? -1 : 1; });
      } else rows.sort((A, B) => (A[0] < B[0] ? -1 : 1));
      if (this.lim) rows = rows.slice(0, this.lim);
      return rows;
    }
    async _snap() {
      const rows = this._run();
      await Promise.all(rows.map(([p]) => materialize(p)));
      return new QuerySnap(rows.map(([p]) => new DocSnap(new DocRef(p), store.get(p))));
    }
    _guard() { return !(this.col === "portal_sessions" && !canRead("portal_sessions/x")); }
    async get() { await ready; await wait(LAT); if (!this._guard()) throw err("permission-denied"); return this._snap(); }
    onSnapshot(a, b) {
      const cb = typeof a === "function" ? a : a.next, onErr = typeof a === "function" ? b : a.error;
      const sub = { col: this.col, live: true, fire: () => { if (!sub.live) return; if (!this._guard()) { onErr && onErr(err("permission-denied")); return; } this._snap().then((s) => { if (sub.live) cb(s); }); } };
      qSubs.add(sub);
      ready.then(() => setTimeout(sub.fire, LAT));
      return () => { sub.live = false; qSubs.delete(sub); };
    }
    count() { const q = this; return { async get() { await ready; await wait(LAT); const n = q._run().length; return { data: () => ({ count: n }) }; } }; }
  }
  class ColRef extends Query {
    constructor(path) { super(path); this.path = path; this.id = lastSeg(path); }
    doc(id) { return new DocRef(this.path + "/" + (id || rid())); }
    async add(data) { const r = this.doc(); await r.set(data); return r; }
  }

  /* ---------- 일괄 쓰기 · 트랜잭션 ---------- */
  class Batch {
    constructor() { this.w = []; }
    set(ref, data, opt) { this.w.push({ path: ref.path, kind: opt && opt.merge ? "merge" : "set", data }); return this; }
    update(ref, ...a) { this.w.push({ path: ref.path, kind: "update", pairs: updatePairs(a) }); return this; }
    delete(ref) { this.w.push({ path: ref.path, kind: "delete" }); return this; }
    commit() { return commit(this.w); }
  }
  let txChain = Promise.resolve();
  function runTransaction(fn) {
    const run = async () => {
      await ready;
      const b = new Batch();
      const tx = {
        async get(ref) { await materialize(ref.path); if (!canRead(ref.path)) throw err("permission-denied"); return new DocSnap(ref, store.get(ref.path)); },
        set(ref, d, o) { b.set(ref, d, o); return tx; }, update(ref, ...a) { b.update(ref, ...a); return tx; }, delete(ref) { b.delete(ref); return tx; }
      };
      const out = await fn(tx);
      await b.commit();
      return out;
    };
    const p = txChain.then(run, run); txChain = p.catch(() => {}); return p;
  }

  const db = {
    doc: (p) => new DocRef(p), collection: (p) => new ColRef(p), batch: () => new Batch(), runTransaction,
    useEmulator() {}, settings() {}, enablePersistence: () => Promise.resolve()
  };

  /* ---------- 로그인 ---------- */
  const ADMIN_EMAIL = "admin@preview.local";
  const authLs = new Set();
  const auth = {
    currentUser: null,
    onAuthStateChanged(cb) { authLs.add(cb); ready.then(() => setTimeout(() => cb(auth.currentUser), LAT)); return () => authLs.delete(cb); },
    _set(u) { auth.currentUser = u; setTimeout(() => authLs.forEach((f) => f(u)), 0); },
    async signInAnonymously() { await ready; await wait(LAT); const u = { uid: "anon-" + rid().slice(0, 12), isAnonymous: true, email: null, displayName: null }; auth._set(u); return { user: u }; },
    async signOut() { await wait(10); auth._set(null); },
    async setPersistence() {}, useEmulator() {},
    async signInWithPopup() { if (!window.__pvLogin) throw err("auth/popup-closed-by-user"); const ok = await window.__pvLogin(); if (!ok) throw err("auth/popup-closed-by-user"); return { user: auth.currentUser }; },
    async signInWithRedirect() { return auth.signInWithPopup(); },
    async signInWithCredential() { return auth.currentUser && !auth.currentUser.isAnonymous ? { user: auth.currentUser } : auth.signInWithPopup(); },
    /* 미리보기 조작판에서 쓰는 빠른 로그인 */
    _as(u) { auth._set(u); }
  };
  function GoogleAuthProvider() {} GoogleAuthProvider.prototype.setCustomParameters = function () {}; GoogleAuthProvider.credential = () => ({});

  /* ---------- firebase 전역 ---------- */
  const firestoreFn = () => db;
  firestoreFn.FieldValue = FieldValue; firestoreFn.Timestamp = Timestamp; firestoreFn.FieldPath = FieldPath;
  FieldPath.documentId = () => Object.assign(new FieldPath("__name__"), { _isId: true });
  const authFn = () => auth;
  authFn.GoogleAuthProvider = GoogleAuthProvider; authFn.Auth = { Persistence: { LOCAL: "local", SESSION: "session", NONE: "none" } };
  /* 개발자 로그인 '확인용 앱'(8차): 미리보기에서는 같은 가짜 로그인을 쓰고, 확인용 로그아웃은 하지 않는다 */
  const probeAuth = {
    get currentUser() { return auth.currentUser; },
    async setPersistence() {}, useEmulator() {}, async signOut() {},
    signInWithPopup: (p) => auth.signInWithPopup(p), signInWithCredential: (c) => auth.signInWithCredential(c)
  };
  window.firebase = { initializeApp(cfg, name) { return name ? { auth: () => probeAuth, firestore: () => db } : {}; }, apps: [], firestore: firestoreFn, auth: authFn };

  /* 미리보기 도구(seed.js, bar.js)가 쓰는 손잡이 */
  window.__fake = {
    store, ready, done: () => readyResolve(), lazy, Timestamp, ADMIN_EMAIL, auth, db, touched,
    put(path, data) { store.set(path, resolve(clone(data), undefined)); },
    write: commit
  };
})();
