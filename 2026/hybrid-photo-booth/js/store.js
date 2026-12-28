/* 사진관 저장소: 진짜(Firebase) / 연습(?demo=1, 같은 브라우저의 탭끼리 BroadcastChannel로 주고받음)
   - 촬영 PC: 익명 로그인 → booth_shots/{id} 만들기 → 인쇄 PC가 받았다는 표시(got)를 기다림
   - 인쇄 PC: 관리자 계정 → 새 사진을 받자마자 got 표시 → AI 변환·인쇄 → 걸고 나면 지움
   사진(얼굴)은 인쇄가 끝나면 지운다. 학번·이름은 인쇄 PC에서 사진을 찾아 줄 때만 쓰고 스티커에는 넣지 않는다 */
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDYmxDbV_gnjuF41plOT4C2rFoviNsJhQI",
  authDomain: "hybrid-club-2026.firebaseapp.com",
  projectId: "hybrid-club-2026",
  storageBucket: "hybrid-club-2026.firebasestorage.app",
  messagingSenderId: "0",
  appId: "0"
};
const Q = new URLSearchParams(location.search);
export const DEMO = Q.has("demo");
export const EMU = Q.has("emu");

export function newId() {
  const a = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(a, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 16);
}

/* ---------- 진짜: Firestore ---------- */
function realStore() {
  if (!window.firebase) throw new Error("no-firebase");
  const cfg = EMU ? { ...FIREBASE_CONFIG, projectId: "demo-portal" } : FIREBASE_CONFIG;
  const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg);
  const db = firebase.firestore(app), auth = firebase.auth(app);
  if (EMU) { db.useEmulator("127.0.0.1", 8085); auth.useEmulator("http://127.0.0.1:9099", { disableWarnings: true }); window.__emuSignIn = (email) => auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({ sub: email.replace(/\W/g, ""), email, email_verified: true }))); }
  const TS = () => firebase.firestore.FieldValue.serverTimestamp();
  const col = db.collection("booth_shots");
  return {
    kind: "real",
    auth,
    onUser(cb) { return auth.onAuthStateChanged(cb); },
    async anon() { if (!auth.currentUser) await auth.signInAnonymously(); return auth.currentUser; },
    async google() {
      const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
      await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
      return auth.signInWithPopup(p);
    },
    signOut() { return auth.signOut(); },
    /* 관리자인지는 서버 규칙이 정한다: 관리자만 읽을 수 있는 문서를 읽어 보고, 되면 관리자 (주소를 코드에 적지 않음) */
    async isAdmin(u) { if (!u || u.isAnonymous) return false; try { await db.doc("booth/private").get(); return true; } catch (e) { return false; } },
    /* 촬영 PC */
    async send(id, data) {
      const ref = col.doc(id), uid = auth.currentUser.uid;
      try { await ref.set({ ...data, uid, at: TS(), tries: 1 }); }
      catch (e) {
        // 이미 보낸 적이 있으면(다시 보내기) 시도 횟수만 올려서 인쇄 PC가 다시 보게 한다
        if (!(e && e.code === "permission-denied")) throw e;
        try { await ref.update({ tries: firebase.firestore.FieldValue.increment(1), at: TS() }); }
        catch (e2) { throw e; } // 처음 보내기부터 막혔으면(코드 틀림 등) 원래 오류를 알린다
      }
    },
    watchShot(id, cb) {
      // 감시가 끊기면(일시적인 오류) 1초 뒤에 다시 붙인다
      let off = () => {}, dead = false;
      const on = () => { off = col.doc(id).onSnapshot((s) => cb(s.exists ? s.data() : null), () => { if (!dead) setTimeout(() => { if (!dead) on(); }, 1000); }); };
      on();
      return () => { dead = true; off(); };
    },
    /* 인쇄 PC */
    watchQueue(cb, onErr) {
      return col.orderBy("at", "asc").onSnapshot((qs) => cb(qs.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }))), onErr);
    },
    markGot(id) { return col.doc(id).update({ got: TS() }); },
    setState(id, state) { return col.doc(id).update({ state }); },
    remove(id) { return col.doc(id).delete(); },
    async removeAll() { const qs = await col.get(); const b = db.batch(); qs.docs.forEach((d) => b.delete(d.ref)); return b.commit(); },
    async getKey() { const s = await db.doc("booth/private").get(); return s.exists ? s.data().key || "" : ""; },
    setKey(key) { return db.doc("booth/private").set({ key, updatedAt: TS() }); }
  };
}

/* ---------- 연습: 같은 브라우저 탭끼리 ---------- */
function demoStore() {
  const ch = new BroadcastChannel("hgp-booth-demo");
  const K = "hgp-booth-demo-shots";
  const load = () => { try { return JSON.parse(localStorage.getItem(K) || "{}"); } catch (e) { return {}; } };
  const save = (m) => { try { localStorage.setItem(K, JSON.stringify(m)); } catch (e) { /* 용량이 넘치면 가장 오래된 것부터 버린다 */ const ks = Object.keys(m).sort((a, b) => m[a].at - m[b].at); while (ks.length > 1) { delete m[ks.shift()]; try { localStorage.setItem(K, JSON.stringify(m)); return; } catch (e2) {} } } };
  const subs = new Set();
  const fire = () => { const m = load(); subs.forEach((f) => f(m)); };
  ch.onmessage = fire;
  const put = (fn) => { const m = load(); fn(m); save(m); fire(); ch.postMessage(1); };
  const user = { uid: "demo-" + newId().slice(0, 6), isAnonymous: true };
  return {
    kind: "demo",
    onUser(cb) { setTimeout(() => cb(DEMO_ADMIN ? { uid: "demo-admin", isAnonymous: false, email: "admin@example.com" } : user), 0); return () => {}; },
    async anon() { return user; },
    async google() { setDemoAdmin(true); location.reload(); },
    async signOut() { setDemoAdmin(false); location.reload(); },
    async isAdmin(u) { return !!(u && u.uid === "demo-admin"); },
    async send(id, data) {
      await new Promise((r) => setTimeout(r, 350));
      put((m) => { m[id] = m[id] ? { ...m[id], tries: (m[id].tries || 1) + 1, at: Date.now() } : { ...data, uid: user.uid, at: Date.now(), tries: 1 }; });
    },
    watchShot(id, cb) { const f = (m) => cb(m[id] || null); subs.add(f); f(load()); return () => subs.delete(f); },
    watchQueue(cb) { const f = (m) => cb(Object.entries(m).map(([id, v]) => ({ id, ...v })).sort((a, b) => a.at - b.at)); subs.add(f); f(load()); return () => subs.delete(f); },
    async markGot(id) { put((m) => { if (m[id]) m[id].got = Date.now(); }); },
    async setState(id, state) { put((m) => { if (m[id]) m[id].state = state; }); },
    async remove(id) { put((m) => { delete m[id]; }); },
    async removeAll() { put((m) => { Object.keys(m).forEach((k) => delete m[k]); }); },
    async getKey() { return "0000"; },
    async setKey() {}
  };
}
const ss = { get: (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} } };
let DEMO_ADMIN = ss.get("hgp-booth-demo-admin") === "1";
function setDemoAdmin(v) { DEMO_ADMIN = v; ss.set("hgp-booth-demo-admin", v ? "1" : ""); }

export function openStore() { return DEMO ? demoStore() : realStore(); }
