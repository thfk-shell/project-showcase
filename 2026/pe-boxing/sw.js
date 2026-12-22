// 오프라인 캐시: 한 번 열면 학교 와이파이가 불안해도 다시 열 수 있게
const V = 'onetwo3d-v2';
const CORE = ['game.html', 'js/game.js', 'js/config.js', 'js/audio.js', 'js/tracker.js', 'js/boxer.js', 'js/fx.js',
  'vendor/three/three.module.js', 'vendor/three/three.core.js', 'vendor/three/addons/loaders/GLTFLoader.js',
  'vendor/three/addons/utils/BufferGeometryUtils.js', 'vendor/three/addons/utils/SkeletonUtils.js', 'assets/boxer.glb'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('onetwo3d-v') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const isCode = /\.(html|js|webmanifest)$/.test(u.pathname) || u.pathname.endsWith('/');
  if (isCode) { // 코드: 최신 우선, 안 되면 캐시
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
  } else { // 큰 파일(엔진·모델): 캐시 우선
    e.respondWith(caches.match(e.request).then(h => h || fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; })));
  }
});
