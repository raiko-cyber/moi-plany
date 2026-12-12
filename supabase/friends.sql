-- friends.sql — база для друзей в «Мои планы» (Supabase / Postgres).
-- Все таблицы с приставкой mp_, чтобы не мешать другим проектам в этой базе.
-- Напрямую к таблицам доступа нет (RLS без правил): всё идёт через функции ниже,
-- а каждая функция проверяет секретный ключ игрока, который хранится только у него на телефоне.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.mp_players (
  id uuid primary key default gen_random_uuid(),
  nick text not null unique check (nick ~ '^[a-z0-9_.]{3,20}$'),
  name text not null default '' check (char_length(name) <= 40),
  avatar text not null default '' check (char_length(avatar) <= 16000),
  secret_hash text not null,
  lvl int not null default 1,
  xp int not null default 0,
  streak int not null default 0,
  today date,
  today_study int not null default 0,
  today_sport int not null default 0,
  week_study int not null default 0,
  week_sport int not null default 0,
  studying jsonb,
  seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- a отправил заявку b; status: pending (ждёт) или accepted (дружите)
create table if not exists public.mp_friends (
  a uuid not null references public.mp_players(id) on delete cascade,
  b uuid not null references public.mp_players(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);
create index if not exists mp_friends_b_idx on public.mp_friends (b);

-- «зову заниматься»
create table if not exists public.mp_nudges (
  id bigint generated always as identity primary key,
  from_id uuid not null references public.mp_players(id) on delete cascade,
  to_id uuid not null references public.mp_players(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists mp_nudges_to_idx on public.mp_nudges (to_id, created_at);

alter table public.mp_players enable row level security;
alter table public.mp_friends enable row level security;
alter table public.mp_nudges enable row level security;
revoke all on public.mp_players, public.mp_friends, public.mp_nudges from anon, authenticated;

-- проверка секрета игрока (только для функций ниже)
create or replace function public.mp_auth(p_id uuid, p_secret text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (
    select 1 from public.mp_players
    where id = p_id and secret_hash = encode(extensions.digest(coalesce(p_secret, ''), 'sha256'), 'hex')
  );
$$;

-- свободен ли ник
create or replace function public.mp_nick_free(p_nick text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.mp_players where nick = lower(p_nick));
$$;

-- регистрация: ник + имя + секрет (секрет придумывает телефон)
create or replace function public.mp_register(p_nick text, p_name text, p_secret text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_id uuid;
begin
  if char_length(coalesce(p_secret, '')) < 24 then raise exception 'bad_secret'; end if;
  insert into public.mp_players (nick, name, secret_hash)
  values (lower(p_nick), left(coalesce(p_name, ''), 40), encode(extensions.digest(p_secret, 'sha256'), 'hex'))
  returning id into v_id;
  return json_build_object('id', v_id, 'nick', lower(p_nick));
exception when unique_violation then
  raise exception 'nick_taken';
end $$;

-- снимок для игрока: друзья, заявки и кто зовёт заниматься
create or replace function public.mp_snapshot(p_id uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'friends', coalesce((
      select json_agg(row_to_json(x)) from (
        select p.id, p.nick, p.name, p.avatar, p.lvl, p.xp, p.streak, p.today, p.today_study, p.today_sport,
               p.week_study, p.week_sport, p.studying, p.seen_at,
               case when f.status = 'accepted' then 'friend' when f.a = p_id then 'out' else 'in' end as rel
        from public.mp_friends f
        join public.mp_players p on p.id = case when f.a = p_id then f.b else f.a end
        where f.a = p_id or f.b = p_id
      ) x), '[]'::json),
    'nudges', coalesce((
      select json_agg(json_build_object('from', p.nick, 'at', n.created_at) order by n.created_at desc)
      from public.mp_nudges n join public.mp_players p on p.id = n.from_id
      where n.to_id = p_id and n.created_at > now() - interval '3 hours'), '[]'::json)
  );
$$;

-- синхронизация: обновить свою карточку и получить снимок друзей
create or replace function public.mp_sync(p_id uuid, p_secret text, p_data jsonb) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not public.mp_auth(p_id, p_secret) then raise exception 'auth'; end if;
  if p_data is not null then
    update public.mp_players set
      name        = coalesce(left(p_data->>'name', 40), name),
      avatar      = case when p_data ? 'avatar' and char_length(coalesce(p_data->>'avatar', '')) <= 16000 then coalesce(p_data->>'avatar', '') else avatar end,
      lvl         = coalesce((p_data->>'lvl')::int, lvl),
      xp          = coalesce((p_data->>'xp')::int, xp),
      streak      = coalesce((p_data->>'streak')::int, streak),
      today       = coalesce((p_data->>'today')::date, today),
      today_study = coalesce((p_data->>'today_study')::int, today_study),
      today_sport = coalesce((p_data->>'today_sport')::int, today_sport),
      week_study  = coalesce((p_data->>'week_study')::int, week_study),
      week_sport  = coalesce((p_data->>'week_sport')::int, week_sport),
      studying    = case when p_data ? 'studying' then nullif(p_data->'studying', 'null'::jsonb) else studying end,
      seen_at     = now()
    where id = p_id;
  end if;
  return public.mp_snapshot(p_id);
end $$;

-- заявка в друзья по нику (если он уже звал тебя — сразу дружите)
create or replace function public.mp_request(p_id uuid, p_secret text, p_nick text) returns text
language plpgsql security definer set search_path = public as $$
declare v_to uuid;
begin
  if not public.mp_auth(p_id, p_secret) then raise exception 'auth'; end if;
  select id into v_to from public.mp_players where nick = lower(p_nick);
  if v_to is null then return 'not_found'; end if;
  if v_to = p_id then return 'self'; end if;
  if exists (select 1 from public.mp_friends where (a = p_id and b = v_to) or (a = v_to and b = p_id and status = 'accepted')) then return 'exists'; end if;
  if exists (select 1 from public.mp_friends where a = v_to and b = p_id and status = 'pending') then
    update public.mp_friends set status = 'accepted' where a = v_to and b = p_id;
    return 'accepted';
  end if;
  insert into public.mp_friends (a, b) values (p_id, v_to);
  return 'sent';
end $$;

-- принять или отклонить заявку / удалить из друзей
create or replace function public.mp_respond(p_id uuid, p_secret text, p_other uuid, p_accept boolean) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.mp_auth(p_id, p_secret) then raise exception 'auth'; end if;
  if p_accept then
    update public.mp_friends set status = 'accepted' where a = p_other and b = p_id and status = 'pending';
    return 'accepted';
  end if;
  delete from public.mp_friends where (a = p_other and b = p_id) or (a = p_id and b = p_other);
  return 'removed';
end $$;

-- позвать друга заниматься (не чаще раза в 10 минут)
create or replace function public.mp_nudge(p_id uuid, p_secret text, p_other uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.mp_auth(p_id, p_secret) then raise exception 'auth'; end if;
  if not exists (select 1 from public.mp_friends where status = 'accepted' and ((a = p_id and b = p_other) or (a = p_other and b = p_id))) then return 'not_friend'; end if;
  if exists (select 1 from public.mp_nudges where from_id = p_id and to_id = p_other and created_at > now() - interval '10 minutes') then return 'wait'; end if;
  insert into public.mp_nudges (from_id, to_id) values (p_id, p_other);
  delete from public.mp_nudges where created_at < now() - interval '2 days';
  return 'sent';
end $$;

-- кто что может вызывать из приложения
revoke execute on function public.mp_auth(uuid, text) from public, anon, authenticated;
revoke execute on function public.mp_snapshot(uuid) from public, anon, authenticated;
grant execute on function public.mp_nick_free(text) to anon, authenticated;
grant execute on function public.mp_register(text, text, text) to anon, authenticated;
grant execute on function public.mp_sync(uuid, text, jsonb) to anon, authenticated;
grant execute on function public.mp_request(uuid, text, text) to anon, authenticated;
grant execute on function public.mp_respond(uuid, text, uuid, boolean) to anon, authenticated;
grant execute on function public.mp_nudge(uuid, text, uuid) to anon, authenticated;
