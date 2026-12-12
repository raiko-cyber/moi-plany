/* reminders.js — напоминания о задачах.
   В обычном браузере / на iPhone: скачивается файл календаря (.ics) → «Добавить» → уведомление за 10 минут.
   Внутри Claude: событие создаётся в твоём Google Календаре. */
window.Rem = (() => {
  const CAL = 'Google Calendar';
  let mcp = null;
  if (Store.inClaude()) window.claude.use('mcp').then(m => { mcp = m || null; }).catch(() => {});

  function times(t) {
    const [h, m] = t.tm.split(':').map(Number);
    const s = U.parse(t.d); s.setHours(h, m, 0, 0);
    return [s, new Date(s.getTime() + 30 * 60000)];
  }
  const iso = d => `${U.key(d)}T${U.pad(d.getHours())}:${U.pad(d.getMinutes())}:00`;
  const icsTime = d => `${d.getFullYear()}${U.pad(d.getMonth() + 1)}${U.pad(d.getDate())}T${U.pad(d.getHours())}${U.pad(d.getMinutes())}00`;
  const icsText = v => String(v).replace(/[\\;,]/g, c => '\\' + c).replace(/\n/g, '\\n');

  function ics(t) {
    const [s, e] = times(t);
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Moi plany//RU',
      'BEGIN:VEVENT',
      'UID:' + U.uid('e') + '@moi-plany',
      'DTSTAMP:' + stamp,
      'DTSTART:' + icsTime(s),
      'DTEND:' + icsTime(e),
      'SUMMARY:' + icsText(t.t),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(t.t), 'TRIGGER:-PT10M', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'
    ];
    U.download('napominanie.ics', lines.join('\r\n'), 'text/calendar');
    U.toast('Открой файл и нажми «Добавить» в Календарь');
    return 'ics';
  }

  function errText(e) {
    const c = e && e.code;
    if (c === 'needs_reauth') return 'Переподключи Google Календарь в настройках Claude';
    if (c === 'server_not_connected' || c === 'selection_required' || c === 'server_not_found') return 'Google Календарь не подключён в Claude';
    if (c === 'approval_required' || c === 'not_in_manifest' || c === 'blocked_by_policy') return 'Нужно разрешить доступ к календарю';
    return 'Напоминание не добавилось, задача сохранена';
  }

  async function add(t) {
    if (Push.isOn()) { U.toast('Напомню за 10 минут'); return 'push'; }   // уведомление придёт само (push.js)
    if (!Store.inClaude()) return ics(t);
    if (!mcp) { U.toast('Google Календарь сейчас недоступен'); return ''; }
    const [s, e] = times(t);
    try {
      const r = await mcp.callTool(CAL, 'create_event', {
        summary: t.t, startTime: iso(s), endTime: iso(e),
        description: 'Из приложения «Мои планы»',
        overrideReminders: [{ method: 'popup', minutes: 10 }],
        notificationLevel: 'NONE'
      });
      U.toast('Напоминание добавлено в Google Календарь');
      const p = r && r.payload;
      if (p && typeof p === 'object') return p.id || p.eventId || (p.event && p.event.id) || '?';
      if (typeof p === 'string') { const m = p.match(/"id"\s*:\s*"([^"]+)"/); return m ? m[1] : '?'; }
      return '?';
    } catch (err) { U.toast(errText(err)); return ''; }
  }

  function remove(id) {
    if (!mcp || !id || id === '?' || id === 'ics' || id === 'push') return;
    mcp.callTool(CAL, 'delete_event', { eventId: id, notificationLevel: 'NONE' }).catch(() => {});
  }

  const hint = () => Push.isOn() ? 'Пришлю уведомление за 10 минут' : Store.inClaude()
    ? 'Добавлю в Google Календарь, уведомление за 10 минут'
    : 'Скачается файл календаря — нажми «Добавить», уведомление за 10 минут';

  return { add, remove, hint };
})();
