// mp-push — отправляет напоминания «Мои планы» из очереди mp_push_log.
// Вызывает её только база (секрет в заголовке x-mp-cron).
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

Deno.serve(async (req: Request) => {
  const { data: conf, error } = await db.from('mp_push_conf').select('*').eq('id', 1).single();
  if (error || !conf) return new Response('conf', { status: 500 });
  if (req.headers.get('x-mp-cron') !== conf.cron_secret) return new Response('forbidden', { status: 403 });

  // ключи создаются один раз и остаются в базе
  if (!conf.vapid_private) {
    const k = webpush.generateVAPIDKeys();
    await db.from('mp_push_conf').update({ vapid_public: k.publicKey, vapid_private: k.privateKey }).eq('id', 1).is('vapid_private', null);
    return new Response('keys ready');
  }

  const { data: rows, error: e2 } = await db.rpc('mp_push_take');
  if (e2) return new Response('take: ' + e2.message, { status: 500 });

  await Promise.allSettled((rows ?? []).map(async (r: any) => {
    let status = 0;
    try {
      const d = webpush.generateRequestDetails(
        { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
        JSON.stringify({ title: r.title, body: r.body, kind: r.kind }),
        { TTL: 3600, urgency: 'high', vapidDetails: { subject: 'https://raiko-cyber.github.io', publicKey: conf.vapid_public, privateKey: conf.vapid_private } },
      );
      const res = await fetch(d.endpoint, { method: 'POST', headers: d.headers as Record<string, string>, body: d.body, signal: AbortSignal.timeout(15000) });
      status = res.status;
      if (status >= 400) console.error('push', status, (await res.text()).slice(0, 200));
    } catch (e) { console.error('push', String(e)); }
    // подписки больше нет (приложение удалили) — убираем
    if (status === 404 || status === 410) await db.from('mp_push').delete().eq('id', r.push_id);
    else await db.from('mp_push_log').update({ status }).match({ push_id: r.push_id, item: r.item, day: r.day });
  }));
  return new Response('sent ' + (rows ?? []).length);
});
