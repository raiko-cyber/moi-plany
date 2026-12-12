// sw.js — офлайн-режим для версии на GitHub Pages: сначала сеть, без сети — из кэша
const CACHE = 'moi-plany-v8-1';
const FILES = [
  './', './index.html', './manifest.webmanifest',
  './css/base.css', './css/header.css', './css/home.css', './css/calendar.css', './css/water.css',
  './css/mood.css', './css/timer.css', './css/stats.css', './css/profile.css', './css/friends.css', './css/register.css', './css/rooms.css', './css/nav.css', './css/desktop.css',
  './js/theme.js', './js/config.js', './js/utils.js', './js/cloud.js', './js/register.js', './js/friends.js', './js/avatars.js', './js/scenes.js', './js/ambience.js', './js/rooms.js', './js/storage.js', './js/quotes.js', './js/reminders.js', './js/header.js',
  './js/calendar.js', './js/water.js', './js/mood.js', './js/timer.js', './js/stats.js', './js/streak.js', './js/level.js', './js/home.js', './js/profile.js', './js/nav.js', './js/app.js',
  './img/forest.jpg', './img/mountains.jpg', './img/aurora.jpg',
  './img/ava/1.jpg', './img/ava/2.jpg', './img/ava/3.jpg', './img/ava/4.jpg', './img/ava/5.jpg', './img/ava/6.jpg', './img/ava/7.jpg', './img/ava/8.jpg', './img/ava/9.jpg', './img/ava/10.jpg', './img/ava/11.jpg', './img/ava/12.jpg', './img/ava/13.jpg', './img/ava/14.jpg', './img/ava/15.jpg', './img/ava/16.jpg',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;  // сервер друзей — всегда напрямую
  e.respondWith(
    fetch(e.request)
      .then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
