-- Assertion tests for supabase/migrations/20261213000000_public_profile.sql
-- Run via scripts/test-sql.sh after the social migration (fresh cluster).
\set ON_ERROR_STOP on
set client_min_messages = warning;
\o /dev/null

-- ---------- helpers (session-local) ----------
create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is distinct from true then raise exception 'ASSERTION FAILED: %', msg; end if;
end $$;

-- run SQL and expect an error whose message equals (or, for constraint errors, contains) `expected`
create function pg_temp.fails(stmt text, expected text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlerrm = expected or position(expected in sqlerrm) > 0 then return; end if;
    raise exception 'EXPECTED ERROR "%" FOR [%] BUT GOT "%"', expected, stmt, sqlerrm;
  end;
  raise exception 'EXPECTED ERROR "%" FOR [%] BUT IT SUCCEEDED', expected, stmt;
end $$;

-- switch identity: pg_temp.as_user(uuid) ; superuser: reset role
create function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(u::text, ''), false);
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'p1@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'p2@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'p3@example.com'),
  ('00000000-0000-0000-0000-0000000000d1', 'p4@example.com');
\set A '''00000000-0000-0000-0000-0000000000a1'''
\set B '''00000000-0000-0000-0000-0000000000b1'''
\set C '''00000000-0000-0000-0000-0000000000c1'''
\set D '''00000000-0000-0000-0000-0000000000d1'''
insert into public.profiles (id, username, display_name) values
  (:A, 'anna', 'Anna'), (:B, 'ben', 'Ben'), (:C, 'cem', 'Cem');

-- anna and ben are friends
set role authenticated;
select pg_temp.as_user(:A);
select public.send_friend_request('ben');
select pg_temp.as_user(:B);
select public.respond_friend_request((select friendship_id from public.list_friends() where username = 'anna'), true);
reset role;

-- =========================================================
-- publishing: validation
-- =========================================================
set role authenticated;
select pg_temp.as_user(:D);
select pg_temp.fails($$select public.publish_profile('public', 1, '{}', '[]')$$, 'profile_missing');
select pg_temp.as_user(:A);
select pg_temp.ok((select visibility from public.profiles where id = :A) = 'private', 'private by default');
select pg_temp.fails($$select public.publish_profile('everyone', 1, '{}', '[]')$$, 'invalid_visibility');
select pg_temp.fails($$select public.publish_profile('public', 0, '{}', '[]')$$, 'invalid_level');
select pg_temp.fails($$select public.publish_profile('public', 3, '{"skin":"<script>"}', '[]')$$, 'invalid_look');
select pg_temp.fails($$select public.publish_profile('public', 3, '{"email":"x"}', '[]')$$, 'invalid_look');
select pg_temp.fails($$select public.publish_profile('public', 3, '{"tier":7}', '[]')$$, 'invalid_look');
select pg_temp.fails($$select public.publish_profile('public', 3, '{}', '[{"id":"cheat","tier":1,"month":"2026-12"}]')$$, 'invalid_badges');
select pg_temp.fails($$select public.publish_profile('public', 3, '{}', '[{"id":"hike10","tier":4,"month":"2026-12"}]')$$, 'invalid_badges');
select pg_temp.fails($$select public.publish_profile('public', 3, '{}', '[{"id":"hike10","tier":1,"month":"12/2026"}]')$$, 'invalid_badges');
select pg_temp.fails($$select public.publish_profile('public', 3, '{}', '[{"id":"hike10","tier":1,"month":"2026-12"},{"id":"hike10","tier":2,"month":"2026-12"}]')$$, 'invalid_badges');
-- extra fields in a badge are dropped
select public.publish_profile('friends', 12, '{"skin":"skin-flame","accessory":"acc-cape","background":"bg-mountain","tier":3}',
  '[{"id":"hike10","tier":3,"month":"2026-11","secret":"x"},{"id":"workouts10","tier":1,"month":"2026-12"}]');
select pg_temp.ok((select badges from public.profile_badges where user_id = :A) = '[{"id":"hike10","tier":3,"month":"2026-11"},{"id":"workouts10","tier":1,"month":"2026-12"}]'::jsonb, 'badges stored clean');
select pg_temp.fails($$insert into public.profile_badges (user_id) values ('00000000-0000-0000-0000-0000000000b1')$$, 'permission denied');
select pg_temp.fails($$update public.profile_badges set level = 999$$, 'permission denied');
reset role;

-- =========================================================
-- visibility: friends
-- =========================================================
set role authenticated;
select pg_temp.as_user(:A);
select pg_temp.ok((select is_me from public.get_profile('anna')), 'owner sees own profile');
select pg_temp.as_user(:B);
select pg_temp.ok((select level from public.get_profile('Anna ')) = 12, 'friend sees friends-profile');
select pg_temp.ok((select is_friend from public.get_profile('anna')), 'is_friend flag');
select pg_temp.ok((select count(*) from public.profile_badges) = 0, 'table itself not readable for others');
select pg_temp.ok((select count(*) from public.search_profiles('ann')) = 1, 'friend finds friends-profile');
select pg_temp.as_user(:C);
select pg_temp.ok((select count(*) from public.get_profile('anna')) = 0, 'stranger cannot see friends-profile');
select pg_temp.ok((select count(*) from public.search_profiles('ann')) = 0, 'stranger cannot find friends-profile');
reset role;
set role anon;
select pg_temp.as_user(null);
select pg_temp.ok((select count(*) from public.get_profile('anna')) = 0, 'anon cannot see friends-profile');
select pg_temp.fails($$select public.publish_profile('public', 1, '{}', '[]')$$, 'permission denied');
select pg_temp.fails('select * from public.profile_badges', 'permission denied');
select pg_temp.fails('select * from public.profiles', 'permission denied');
reset role;

-- private: nobody but the owner; a profile without badges row works too
set role authenticated;
select pg_temp.as_user(:C);
select pg_temp.ok((select count(*) from public.get_profile('cem')) = 1, 'owner sees own private profile');
select pg_temp.as_user(:A);
select pg_temp.ok((select count(*) from public.get_profile('cem')) = 0, 'private hidden');
select pg_temp.ok((select count(*) from public.get_profile('nobody')) = 0, 'unknown and private look the same');

-- =========================================================
-- visibility: public (also without an account)
-- =========================================================
select pg_temp.as_user(:A);
select public.publish_profile('public', 12, '{"tier":3}', '[{"id":"hike10","tier":3,"month":"2026-11"}]');
select pg_temp.as_user(:C);
select pg_temp.ok((select level from public.get_profile('anna')) = 12, 'stranger sees public profile');
select pg_temp.ok(not (select is_friend from public.get_profile('anna')), 'stranger is no friend');
reset role;
set role anon;
select pg_temp.as_user(null);
select pg_temp.ok((select badges->0->>'id' from public.get_profile('anna')) = 'hike10', 'anon sees public profile');
select pg_temp.ok((select badge_count from public.search_profiles('@ann')) = 1, 'anon finds public profile');
select pg_temp.ok((select count(*) from public.search_profiles('a')) = 0, 'too short query → nothing');
select pg_temp.ok((select count(*) from public.search_profiles('%%%')) = 0, 'wildcards rejected');
select pg_temp.ok((select count(*) from public.search_profiles('a__')) = 0, 'underscore is literal');
reset role;

-- back to private → gone for others
set role authenticated;
select pg_temp.as_user(:A);
select public.publish_profile('private', 12, '{}', '[]');
reset role;
set role anon;
select pg_temp.as_user(null);
select pg_temp.ok((select count(*) from public.get_profile('anna')) = 0, 'private again → hidden');
reset role;

-- deleting the social data removes the badges
set role authenticated;
select pg_temp.as_user(:A);
select public.delete_my_social_data();
reset role;
select pg_temp.ok(not exists (select 1 from public.profile_badges where user_id = :A), 'badges deleted with profile');
select pg_temp.ok((select bool_and(c.relrowsecurity) from pg_class c join pg_namespace n on n.oid = c.relnamespace
                   where n.nspname = 'public' and c.relkind = 'r'), 'RLS enabled on every public table');
select pg_temp.ok(not has_function_privilege('anon', 'public.can_see_profile(uuid)', 'execute'), 'helper hidden');

\o
\echo 'profile assertions ok'
