/* theme.js — включает ночную или светлую тему и цвета кабинета ещё до показа страницы (чтобы не мигало) */
(function () {
  var mode, room;
  try { var st = JSON.parse(localStorage.getItem('mp2-settings') || '{}'); mode = st.mode; room = st.room; } catch (e) {}
  var root = document.documentElement;
  var night = mode
    ? mode === 'night'
    : (root.dataset.theme === 'dark' || (!root.dataset.theme && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches));
  root.classList.toggle('night', night);
  root.dataset.room = room || 'home';   // кабинет = тема (цвета фона)
})();
