-- Access-rule tests for posts and brand quests. Run with scripts/test-db.sh (after access_rules.sql,
-- whose athletes A and B and the founder it reuses).
\set ON_ERROR_STOP on

-- ---------- Fixtures (as the database owner) ----------
insert into public.brand_quests (id, brand, brand_instagram, title, quest_id, brief, prize, ends_at, active) values
  ('30000000-0000-0000-0000-000000000001', 'Trail Co', 'trailco', 'Weekend 10K', 'run10k', 'Show the finish', 'Trail shoes', now() + interval '7 days', true),
  ('30000000-0000-0000-0000-000000000002', 'Old Co', null, 'Ended', 'run10k', 'Too late', null, now() - interval '1 day', true);

insert into public.entries (id, athlete_id, quest_id, link, strava_activity_id, status, activity_at, value, embers) values
  ('40000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'run10k',
   'https://www.strava.com/activities/9001', '9001', 'verified', now() - interval '1 day', 3000, 10),
  ('40000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000a', 'run10k',
   'https://www.strava.com/activities/9002', '9002', 'waiting', null, null, null),
  ('40000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'run10k',
   'https://www.strava.com/activities/9003', '9003', 'verified', now() - interval '1 day', 3100, 10);

-- ---------- Logged-out visitor ----------
do $$
declare t text;
begin
  foreach t in array array['posts', 'brand_quests'] loop
    if has_table_privilege('anon', 'public.' || t, 'SELECT, INSERT, UPDATE, DELETE') then
      raise exception 'TEST FAIL: anon has privileges on %', t;
    end if;
  end loop;
end $$;

-- ---------- Athlete A ----------
set role authenticated;
set app.uid = '00000000-0000-0000-0000-00000000000a';
do $$
declare before integer; after integer;
begin
  if (select count(*) from public.brand_quests) <> 2 then raise exception 'TEST FAIL: members should see brand quests'; end if;
  begin
    insert into public.brand_quests (brand, title, quest_id, brief, ends_at) values ('Me', 'Mine', 'run5k', 'x', now() + interval '1 day');
    raise exception 'TEST FAIL: athlete created a brand quest';
  exception when insufficient_privilege then null; end;

  -- entries for brand quests: live and matching only
  insert into public.entries (athlete_id, quest_id, link, strava_activity_id, brand_quest_id)
    values (auth.uid(), 'run10k', 'https://www.strava.com/activities/9101', '9101', '30000000-0000-0000-0000-000000000001');
  begin
    insert into public.entries (athlete_id, quest_id, link, strava_activity_id, brand_quest_id)
      values (auth.uid(), 'run10k', 'https://www.strava.com/activities/9102', '9102', '30000000-0000-0000-0000-000000000002');
    raise exception 'TEST FAIL: entry accepted for an ended brand quest';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.entries (athlete_id, quest_id, link, strava_activity_id, brand_quest_id)
      values (auth.uid(), 'run5k', 'https://www.strava.com/activities/9103', '9103', '30000000-0000-0000-0000-000000000001');
    raise exception 'TEST FAIL: entry accepted with the wrong quest type for the brand quest';
  exception when insufficient_privilege then null; end;

  -- posts: own verified quests only, once per quest and once per link
  before := public.embers_balance(auth.uid());
  perform public.submit_post('40000000-0000-0000-0000-00000000000a', 'https://www.instagram.com/p/AbCdE123/');
  begin
    perform public.submit_post('40000000-0000-0000-0000-00000000000a', 'https://www.instagram.com/p/Other999/');
    raise exception 'TEST FAIL: a second post for the same quest was accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_post('40000000-0000-0000-0000-0000000000a2', 'https://www.instagram.com/p/Wait1234/');
    raise exception 'TEST FAIL: a post for an unfinished quest was accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_post('40000000-0000-0000-0000-00000000000b', 'https://www.instagram.com/p/Steal123/');
    raise exception 'TEST FAIL: a post for someone else''s quest was accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.submit_post('40000000-0000-0000-0000-00000000000a', 'https://example.com/x');
    raise exception 'TEST FAIL: a non-Instagram link was accepted';
  exception when invalid_parameter_value or check_violation then null; end;

  if (select count(*) from public.posts) <> 1 then raise exception 'TEST FAIL: athlete should see exactly their 1 post'; end if;
  begin update public.posts set status = 'approved'; raise exception 'TEST FAIL: athlete approved their own post';
  exception when insufficient_privilege then null; end;
  begin perform public.review_post((select id from public.posts limit 1), true, null, 10); raise exception 'TEST FAIL: athlete reviewed a post';
  exception when raise_exception then
    if sqlerrm <> 'founder only' then raise; end if;
  end;
  after := public.embers_balance(auth.uid());
  if after <> before then raise exception 'TEST FAIL: a waiting post changed the balance'; end if;
end $$;
reset role;

-- ---------- Athlete B can't see A's post ----------
set role authenticated;
set app.uid = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  if (select count(*) from public.posts) <> 0 then raise exception 'TEST FAIL: athlete B can see A''s post'; end if;
  begin
    perform public.submit_post('40000000-0000-0000-0000-00000000000b', 'https://www.instagram.com/p/AbCdE123/');
    raise exception 'TEST FAIL: the same Instagram post counted twice';
  exception when unique_violation then null; end;
end $$;
reset role;

-- ---------- Founder approves: A's balance goes up by the bonus ----------
set role authenticated;
set app.uid = '00000000-0000-0000-0000-0000000000f0';
do $$
declare before integer; pid uuid;
begin
  before := public.embers_balance('00000000-0000-0000-0000-00000000000a');
  select id into pid from public.posts where entry_id = '40000000-0000-0000-0000-00000000000a';
  perform public.review_post(pid, true, null, 10);
  if public.embers_balance('00000000-0000-0000-0000-00000000000a') <> before + 10 then
    raise exception 'TEST FAIL: an approved post should add its bonus';
  end if;
  insert into public.brand_quests (brand, title, quest_id, brief, ends_at) values ('Founder Co', 'Test', 'run5k', 'x', now() + interval '1 day');
end $$;
reset role;

-- A corrected (rejected) quest takes its post bonus with it.
do $$
declare before integer;
begin
  before := public.embers_balance('00000000-0000-0000-0000-00000000000a');
  update public.entries set status = 'rejected', reject_reason = 'not_own', embers = null
    where id = '40000000-0000-0000-0000-00000000000a';
  if public.embers_balance('00000000-0000-0000-0000-00000000000a') <> before - 20 then
    raise exception 'TEST FAIL: rejecting a quest should remove its embers and its post bonus';
  end if;
end $$;

-- A rejected post can be sent again with a new link.
update public.entries set status = 'verified', reject_reason = null, embers = 10 where id = '40000000-0000-0000-0000-00000000000a';
update public.posts set status = 'rejected', reject_reason = 'no_collab', embers = null where entry_id = '40000000-0000-0000-0000-00000000000a';
set role authenticated;
set app.uid = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  perform public.submit_post('40000000-0000-0000-0000-00000000000a', 'https://www.instagram.com/reel/NewOne12/');
  if (select status from public.posts where entry_id = '40000000-0000-0000-0000-00000000000a') <> 'waiting' then
    raise exception 'TEST FAIL: a rejected post should go back to waiting when sent again';
  end if;
end $$;
reset role;

\echo 'posts and brand quests access rules: all passed'
