// Kioku 用。スコープは /cbt-planner/kioku/。ネットワーク優先（オフライン時はキャッシュ）。
const CACHE = 'kioku-v37';
const PRECACHE = [
  '/cbt-planner/kioku/',
  '/cbt-planner/kioku/index.html',
  '/cbt-planner/kioku/qbank.js',
  '/cbt-planner/kioku/planner.js',
  '/cbt-planner/kioku/ability.js',
  '/cbt-planner/kioku/progress.js',
  '/cbt-planner/kioku/hospital.js',
  '/cbt-planner/kioku/arcade-core.js',
  '/cbt-planner/kioku/arcade-art.js',
  '/cbt-planner/kioku/arcade.js',
  '/cbt-planner/kioku/yomi-core.js',
  '/cbt-planner/kioku/yomi-art-data.js',
  '/cbt-planner/kioku/yomi-art.js',
  '/cbt-planner/kioku/yomi.js',
  '/cbt-planner/kioku/game.js',
  '/cbt-planner/kioku/icons.js',
  '/cbt-planner/kioku/souvenir-art.js',
  '/cbt-planner/kioku/pixel.js',
  '/cbt-planner/kioku/pet-extra.js',
  '/cbt-planner/kioku/stats-extra.js',
  '/cbt-planner/kioku/clerkship.js',
  '/cbt-planner/kioku/flow.js',
  '/cbt-planner/kioku/roadmap.js',
  '/cbt-planner/kioku/ui-nav.js',
  '/cbt-planner/kioku/ui-motion.js',
  '/cbt-planner/kioku/ui-sidebar.js',
  '/cbt-planner/kioku/ui-more.js',
  '/cbt-planner/kioku/manifest.json',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('kioku-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = e.request.url;
  if (e.request.method !== 'GET' || url.includes('googleapis.com') || url.includes('firestore')) return;
  // 自分のファイルはブラウザの HTTP キャッシュ（GitHub Pages は10分）を使わずに毎回確かめる。
  // そうしないと更新直後に新しい index.html と古い planner.js / game.js が混ざって動かなくなる
  const same = url.startsWith(self.location.origin);
  const req = !same ? e.request : e.request.mode === 'navigate' ? new Request(url, { cache: 'no-cache', credentials: 'same-origin' }) : new Request(e.request, { cache: 'no-cache' });
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok && url.startsWith(self.location.origin)) { const clone = res.clone(); caches.open(CACHE).then(c => c.put(e.request, clone)); }
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match(e.request, { ignoreSearch: true })))
  );
});
