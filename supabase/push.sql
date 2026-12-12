-- push.sql — напоминания «Мои планы» (настоящие push-уведомления).
-- Телефон присылает сюда свою подписку и расписание, раз в минуту база проверяет, кому пора напомнить,
-- и зовёт функцию mp-push (supabase/functions/mp-push), которая отправляет уведомление.
-- Прямого доступа к таблицам нет, всё через функции mp_push_save / mp_push_off / mp_push_test.

create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.mp_push (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  tz text not null,
  done_day date,
  done text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- at_time + days: повтор по дням недели (1 = пн … 7 = вс); at_ts: один раз (задача со временем)
create table if not exists public.mp_push_items (
  push_id uuid not null references public.mp_push(id) on delete cascade,
  item text not null check (char_length(item) <= 60),
  kind text not null check (kind in ('water', 'study', 'sport', 'mood', 'tasks', 'task')),
  at_time time,
  days int[],
  at_ts timestamptz,
  title text not null check (char_length(title) <= 120),
  body text not null default '' check (char_length(body) <= 240),
  primary key (push_id, item),
  check ((at_time is not null and days is not null) or at_ts is not null)
);

-- очередь отправки; ключ не даёт прислать одно и то же дважды
create table if not exists public.mp_push_log (
  push_id uuid not null references public.mp_push(id) on delete cascade,
  item text not null,
  day date not null,
  kind text not null,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  status int,
  primary key (push_id, item, day)
);
create index if not exists mp_push_log_wait_idx on public.mp_push_log (created_at) where sent_at is null;

-- ключи отправки: создаются сами при первом запуске функции mp-push и никуда не выходят
create table if not exists public.mp_push_conf (
  id int primary key default 1 check (id = 1),
  vapid_public text,
  vapid_private text,
  cron_secret text not null default encode(extensions.gen_random_bytes(32), 'hex')
);
insert into public.mp_push_conf (id) values (1) on conflict do nothing;

alter table public.mp_push enable row level security;
alter table public.mp_push_items enable row level security;
alter table public.mp_push_log enable row level security;
alter table public.mp_push_conf enable row level security;
revoke all on public.mp_push, public.mp_push_items, public.mp_push_log, public.mp_push_conf from anon, authenticated;
grant select, update, delete on public.mp_push to service_role;
grant select, update on public.mp_push_log, public.mp_push_conf to service_role;

create or replace function public.mp_push_key() returns text
language sql stable security definer set search_path = '' as $$
  select vapid_public from public.mp_push_conf where id = 1;
$$;

-- сохранить подписку и расписание
create or replace function public.mp_push_save(p_endpoint text, p_p256dh text, p_auth text, p_tz text, p_items jsonb, p_day date, p_done text[]) returns text
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_auth text;
begin
  -- только настоящие push-серверы Google, Apple, Mozilla и Microsoft
  if p_endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)/' then raise exception 'bad_endpoint'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then raise exception 'bad_tz'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 80 then raise exception 'bad_items'; end if;

  select id, auth into v_id, v_auth from public.mp_push where endpoint = p_endpoint for update;
  if v_id is null then
    if (select count(*) from public.mp_push) >= 5000 then raise exception 'full'; end if;
    insert into public.mp_push (endpoint, p256dh, auth, tz, done_day, done)
    values (p_endpoint, p_p256dh, p_auth, p_tz, p_day, coalesce(p_done, '{}')) returning id into v_id;
  else
    if v_auth <> p_auth then raise exception 'auth'; end if;
    update public.mp_push set tz = p_tz, done_day = p_day, done = coalesce(p_done, '{}'), updated_at = now() where id = v_id;
  end if;

  delete from public.mp_push_items where push_id = v_id;
  insert into public.mp_push_items (push_id, item, kind, at_time, days, at_ts, title, body)
  select v_id, x.item, x.kind, x.at_time, x.days, x.at_ts, left(x.title, 120), left(coalesce(x.body, ''), 240)
  from jsonb_to_recordset(p_items) as x(item text, kind text, at_time time, days int[], at_ts timestamptz, title text, body text);
  return 'ok';
end $$;

create or replace function public.mp_push_off(p_endpoint text, p_auth text) returns text
language sql security definer set search_path = '' as $$
  delete from public.mp_push where endpoint = p_endpoint and auth = p_auth;
  select 'ok'::text;
$$;

-- разбудить функцию отправки
create or replace function public.mp_push_wake() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://amrcrztucwtlokctidkf.supabase.co/functions/v1/mp-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-mp-cron', (select cron_secret from public.mp_push_conf where id = 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
end $$;

-- пробное уведомление (не чаще раза в 20 секунд)
create or replace function public.mp_push_test(p_endpoint text, p_auth text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from public.mp_push where endpoint = p_endpoint and auth = p_auth;
  if v_id is null then raise exception 'auth'; end if;
  if exists (select 1 from public.mp_push_log where push_id = v_id and item = 'test' and created_at > now() - interval '20 seconds') then return 'wait'; end if;
  insert into public.mp_push_log (push_id, item, day, kind, title, body)
  values (v_id, 'test', current_date, 'test', 'Напоминания работают', 'Так будут приходить уведомления из «Мои планы»')
  on conflict (push_id, item, day) do update set created_at = now(), sent_at = null, status = null;
  perform public.mp_push_wake();
  return 'ok';
end $$;

-- раз в минуту: кому пора
create or replace function public.mp_push_tick() returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.mp_push_log (push_id, item, day, kind, title, body)
  select p.id, i.item, l.t::date, i.kind, i.title, i.body
  from public.mp_push p
  cross join lateral (select now() at time zone p.tz as t) l
  join public.mp_push_items i on i.push_id = p.id
  where case when i.at_ts is not null
      then i.at_ts <= now() and i.at_ts > now() - interval '5 minutes'
      else extract(isodow from l.t)::int = any (i.days)
        and l.t >= l.t::date + i.at_time and l.t < l.t::date + i.at_time + interval '5 minutes'
        and not (p.done_day = l.t::date and i.kind = any (p.done))  -- цель на сегодня уже выполнена
    end is true
  on conflict do nothing;

  if exists (select 1 from public.mp_push_log where sent_at is null and created_at > now() - interval '10 minutes') then
    perform public.mp_push_wake();
  end if;
  delete from public.mp_push_log where created_at < now() - interval '3 days';
end $$;

-- забрать из очереди (только для функции mp-push)
create or replace function public.mp_push_take() returns table (push_id uuid, item text, day date, kind text, title text, body text, endpoint text, p256dh text, auth text)
language sql security definer set search_path = '' as $$
  with q as (
    select g.push_id, g.item, g.day from public.mp_push_log g
    where g.sent_at is null and g.created_at > now() - interval '10 minutes'
    order by g.created_at limit 200 for update skip locked
  ), u as (
    update public.mp_push_log g set sent_at = now() from q
    where g.push_id = q.push_id and g.item = q.item and g.day = q.day
    returning g.push_id, g.item, g.day, g.kind, g.title, g.body
  )
  select u.push_id, u.item, u.day, u.kind, u.title, u.body, p.endpoint, p.p256dh, p.auth
  from u join public.mp_push p on p.id = u.push_id;
$$;

revoke execute on function public.mp_push_wake(), public.mp_push_tick(), public.mp_push_take() from public, anon, authenticated;
revoke execute on function public.mp_push_key(), public.mp_push_save(text, text, text, text, jsonb, date, text[]), public.mp_push_off(text, text), public.mp_push_test(text, text) from public;
grant execute on function public.mp_push_take() to service_role;
grant execute on function public.mp_push_key(), public.mp_push_save(text, text, text, text, jsonb, date, text[]), public.mp_push_off(text, text), public.mp_push_test(text, text) to anon, authenticated;

select cron.schedule('mp-push-tick', '* * * * *', 'select public.mp_push_tick()');
