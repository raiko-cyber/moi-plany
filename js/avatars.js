/* avatars.js — 16 аватарок для профиля (картинки в img/ava/1.jpg … 16.jpg).
   Выбранная аватарка сохраняется как обычное фото профиля, поэтому её видят и друзья. */
window.Avatars = (() => {
  const N = 16;
  const src = i => `img/ava/${i}.jpg`;
  const list = () => Array.from({ length: N }, (_, k) => k + 1);

  // картинку → data:image (так фото профиля хранится и отправляется друзьям)
  function toData(i) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        c.getContext('2d').drawImage(img, 0, 0, 256, 256);
        try { resolve(c.toDataURL('image/jpeg', 0.86)); } catch (e) { reject(e); }
      };
      img.onerror = reject;
      img.src = src(i);
    });
  }

  async function pick(i) {
    const photo = await toData(i);
    Store.set('profile', { ...Store.get('profile', {}), photo, ava: i });
  }

  // сетка кружков для выбора; cur — номер выбранной
  function grid(cur, cls) {
    return list().map(i => `<button type="button" class="ava-o${cur === i ? ' on' : ''}${cls ? ' ' + cls : ''}" data-ava="${i}" aria-label="Аватарка ${i}" aria-pressed="${cur === i}"><img src="${src(i)}" alt="" loading="lazy"></button>`).join('');
  }

  return { N, src, list, toData, pick, grid };
})();
