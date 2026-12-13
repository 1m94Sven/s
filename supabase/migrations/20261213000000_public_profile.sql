-- =====================================================================
-- heben – Profil mit Abzeichen (Challenge-Stufen)
-- Run after 20261126000000_social.sql (safe to run again).
--
-- Security model:
--   * Visibility per profile: 'private' (default – nobody else), 'friends' (accepted friends),
--     'public' (everyone with the link, also without an account).
--   * Only badges, Kettli look and level are published – never training, health, body
--     or nutrition data, never e-mail addresses.
--   * The table has no policies for other users: reading other profiles works only through
--     get_profile() / search_profiles(), which check the visibility. Writes only via publish_profile().
--   * Badges are reported by the app (self-declared), so they are validated for shape only.
-- =====================================================================

alter table public.profiles
  add column if not exists visibility text not null default 'private';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_visibility_chk') then
    alter table public.profiles add constraint profiles_visibility_chk check (visibility in ('private', 'friends', 'public'));
  end if;
end $$;

create table if not exists public.profile_badges (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  level integer not null default 1 check (level between 1 and 999),
  look jsonb not null default '{}'::jsonb,
  badges jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profile_badges enable row level security;
revoke all on public.profile_badges from anon, authenticated;
grant select on public.profile_badges to authenticated;
drop policy if exists profile_badges_select_own on public.profile_badges;
create policy profile_badges_select_own on public.profile_badges for select to authenticated using (user_id = auth.uid());

-- known challenges (keep in sync with src/pet/model.ts CHALLENGES)
create or replace function public._badge_ids() returns text[]
language sql immutable as $$
  select array['hike10', 'run5', 'bike30', 'swim1', 'steps15k', 'streak7', 'workouts10', 'early', 'volume5t', 'workouts25']
$$;

-- caller may see the profile of `owner`
create or replace function public.can_see_profile(owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p
    where p.id = owner
      and (
        p.visibility = 'public'
        or (auth.uid() is not null and owner = auth.uid())
        or (auth.uid() is not null and p.visibility = 'friends' and public.is_friend(auth.uid(), owner))
      )
  )
$$;

-- publish (or update) the own profile: visibility, level, look and badges
create or replace function public.publish_profile(p_visibility text, p_level integer, p_look jsonb, p_badges jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := public.require_uid();
  b jsonb;
  k text;
  clean jsonb := '[]'::jsonb;
  seen text[] := '{}';
begin
  if not exists (select 1 from profiles where id = v_uid) then raise exception 'profile_missing'; end if;
  if p_visibility is null or p_visibility not in ('private', 'friends', 'public') then raise exception 'invalid_visibility'; end if;
  if p_level is null or p_level < 1 or p_level > 999 then raise exception 'invalid_level'; end if;

  -- look: only these keys, short slug values, tier 0–3
  if p_look is null or jsonb_typeof(p_look) <> 'object' then raise exception 'invalid_look'; end if;
  for k in select jsonb_object_keys(p_look) loop
    if k not in ('skin', 'accessory', 'background', 'tier') then raise exception 'invalid_look'; end if;
  end loop;
  if (p_look ? 'tier') and (jsonb_typeof(p_look->'tier') <> 'number' or (p_look->>'tier')::numeric not in (0, 1, 2, 3)) then
    raise exception 'invalid_look';
  end if;
  for k in select unnest(array['skin', 'accessory', 'background']) loop
    if (p_look ? k) and (jsonb_typeof(p_look->k) <> 'string' or (p_look->>k) !~ '^[a-z0-9-]{1,40}$') then raise exception 'invalid_look'; end if;
  end loop;

  -- badges: [{ id, tier 1–3, month 'YYYY-MM' }], each challenge once
  if p_badges is null or jsonb_typeof(p_badges) <> 'array' or jsonb_array_length(p_badges) > 10 then raise exception 'invalid_badges'; end if;
  for b in select * from jsonb_array_elements(p_badges) loop
    if jsonb_typeof(b) <> 'object'
       or jsonb_typeof(b->'id') <> 'string' or not ((b->>'id') = any (public._badge_ids()))
       or jsonb_typeof(b->'tier') <> 'number' or (b->>'tier')::numeric not in (1, 2, 3)
       or jsonb_typeof(b->'month') <> 'string' or (b->>'month') !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'
       or (b->>'id') = any (seen)
    then raise exception 'invalid_badges'; end if;
    seen := seen || (b->>'id');
    clean := clean || jsonb_build_object('id', b->>'id', 'tier', (b->>'tier')::int, 'month', b->>'month');
  end loop;

  update profiles set visibility = p_visibility where id = v_uid;
  insert into profile_badges (user_id, level, look, badges, updated_at)
  values (v_uid, p_level, p_look, clean, now())
  on conflict (user_id) do update set level = excluded.level, look = excluded.look, badges = excluded.badges, updated_at = now();
end $$;

-- one profile by username – empty result if it does not exist OR is not visible to the caller
create or replace function public.get_profile(p_username text)
returns table (username text, display_name text, color text, visibility text, level integer, look jsonb, badges jsonb,
               updated_at timestamptz, is_me boolean, is_friend boolean)
language sql stable security definer set search_path = public as $$
  select p.username, p.display_name, p.color, p.visibility,
         coalesce(b.level, 1), coalesce(b.look, '{}'::jsonb), coalesce(b.badges, '[]'::jsonb), b.updated_at,
         auth.uid() is not null and p.id = auth.uid(),
         auth.uid() is not null and public.is_friend(auth.uid(), p.id)
  from profiles p
  left join profile_badges b on b.user_id = p.id
  where p.username = lower(btrim(coalesce(p_username, '')))
    and public.can_see_profile(p.id)
$$;

-- find profiles by the start of the username (only ones the caller may see, at most 20)
create or replace function public.search_profiles(p_query text)
returns table (username text, display_name text, color text, badge_count integer)
language plpgsql stable security definer set search_path = public as $$
declare q text := lower(btrim(coalesce(p_query, '')));
begin
  if q !~ '^@?[a-z0-9_]{3,20}$' then return; end if;
  q := ltrim(q, '@');
  return query
    select p.username, p.display_name, p.color, coalesce(jsonb_array_length(b.badges), 0)
    from profiles p
    left join profile_badges b on b.user_id = p.id
    where p.username like replace(q, '_', '\_') || '%'
      and public.can_see_profile(p.id)
    order by p.username
    limit 20;
end $$;

-- privileges: profile reading also for visitors without an account (anon), writing only signed in
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig, p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('_badge_ids', 'can_see_profile', 'publish_profile', 'get_profile', 'search_profiles')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('get_profile', 'search_profiles') then
      execute format('grant execute on function %s to anon, authenticated', f.sig);
    elsif f.proname = 'publish_profile' then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;
