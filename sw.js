// sw.js — быстрый запуск и офлайн: сначала сразу из кэша, а свежая версия тихо скачивается в фоне.
// Если поменять номер в CACHE, открытое приложение само обновится до новой версии. На localhost всегда берётся свежий файл.
const CACHE = 'moi-plany-v8-7';
const FILES = [
  './', './index.html', './manifest.webmanifest',
  './css/base.css', './css/header.css', './css/home.css', './css/calendar.css', './css/water.css',
  './css/mood.css', './css/timer.css', './css/stats.css', './css/profile.css', './css/friends.css', './css/register.css', './css/rooms.css', './css/nav.css', './css/desktop.css', './css/phone.css', './css/push.css', './js/push.js',
  './js/theme.js', './js/config.js', './js/utils.js', './js/cloud.js', './js/register.js', './js/friends.js', './js/avatars.js', './js/scenes.js', './js/ambience.js', './js/rooms.js', './js/storage.js', './js/quotes.js', './js/reminders.js', './js/header.js',
  './js/calendar.js', './js/water.js', './js/mood.js', './js/timer.js', './js/stats.js', './js/streak.js', './js/level.js', './js/home.js', './js/profile.js', './js/nav.js', './js/app.js',
  './img/forest.jpg', './img/mountains.jpg', './img/aurora.jpg',
  './img/ava/1.jpg', './img/ava/2.jpg', './img/ava/3.jpg', './img/ava/4.jpg', './img/ava/5.jpg', './img/ava/6.jpg', './img/ava/7.jpg', './img/ava/8.jpg', './img/ava/9.jpg', './img/ava/10.jpg', './img/ava/11.jpg', './img/ava/12.jpg', './img/ava/13.jpg', './img/ava/14.jpg', './img/ava/15.jpg', './img/ava/16.jpg',
  './icons/flame-180.png', './icons/flame-192.png', './icons/flame-512.png', './icons/badge-96.png'
];

const LOCAL = ['localhost', '127.0.0.1'].includes(self.location.hostname);

// сначала сохраняем само приложение (без картинок) — так оно быстрее готово к мгновенному запуску;
// один не скачавшийся файл не должен ломать установку целиком
const isPic = f => /\.(jpg|png)$/.test(f);
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(FILES.filter(f => !isPic(f)).map(f => c.add(new Request(f, { cache: 'no-cache' }))))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  // чужие кэши на этом же адресе (другие сайты) не трогаем
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('moi-plany') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
  // картинки — потом, по одной, чтобы не забивать медленный интернет
  caches.open(CACHE).then(async c => {
    for (const f of FILES.filter(isPic)) { try { if (!(await c.match(f))) await c.add(f); } catch (err) {} }
  });
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;  // сервер друзей — всегда напрямую
  const page = req.mode === 'navigate';
  const saved = () => caches.open(CACHE).then(c => c.match(page ? './index.html' : req, { ignoreSearch: true }));
  const fresh = fetch(page ? req.url : req, { cache: 'no-cache' }).then(async r => {
    if (r.ok) { const c = await caches.open(CACHE); await c.put(page ? './index.html' : req, r.clone()); }
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(LOCAL
    ? fresh.catch(async () => (await saved()) || Response.error())
    : saved().then(r => r || fresh));
});

// напоминания: пришёл push — показываем уведомление
const VIEW = { water: 'water', study: 'time', sport: 'time', mood: 'mood', tasks: 'cal', task: 'cal' };
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (err) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Мои планы', {
    body: d.body || '', icon: 'icons/flame-192.png', badge: 'icons/badge-96.png', lang: 'ru',
    tag: d.kind === 'task' ? 'task-' + d.title : d.kind || 'mp', renotify: true, data: { go: VIEW[d.kind] || 'home' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const go = (e.notification.data && e.notification.data.go) || 'home';
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(list => {
    const c = list.find(x => x.url.startsWith(self.registration.scope));
    if (c) { c.postMessage({ go }); return c.focus(); }
    return self.clients.openWindow('./#' + go);
  }));
});
