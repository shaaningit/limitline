-- Access-rule tests for brand quest templates and the public launch form. Run with
-- scripts/test-db.sh, after access_rules.sql (athletes A and B, the founder) and
-- posts_and_brand_quests.sql (the old-style brand quests, which must keep working).
\set ON_ERROR_STOP on

-- ---------- A visitor without an account sends launch requests ----------
set role anon;
set app.uid = '';
do $$
begin
  perform public.request_brand_quest('Suit Co', '@SuitCo', 'Hello@SuitCo.example', 'suit42k', 'Run it in our suit',
    'A tailored suit', 3, 'brand_choice', 'SUIT20', '20% off any suit', null, now() + interval '30 days', 'Bangalore');
  perform public.request_brand_quest('Ride Co', '', 'team@ride.example', 'ride100k', 'Show the ride',
    'A bike fit', 1, 'most_views', '', '', now() + interval '1 day', now() + interval '20 days', '');

  begin
    perform public.request_brand_quest('X', '', 'x@x.example', 'madeUp', 'b', 'p', 1, 'brand_choice', '', '', null, now() + interval '5 days', '');
    raise exception 'TEST FAIL: an unknown template was accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.request_brand_quest('X', '', 'not-an-email', 'suit42k', 'b', 'p', 1, 'brand_choice', '', '', null, now() + interval '5 days', '');
    raise exception 'TEST FAIL: a bad email was accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.request_brand_quest('X', '', 'x@x.example', 'suit42k', 'b', 'p', 1, 'brand_choice', '', '', null, now() - interval '1 day', '');
    raise exception 'TEST FAIL: an end date in the past was accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.request_brand_quest('X', '', 'x@x.example', 'suit42k', 'b', 'p', 1, 'brand_choice', 'CODE10', '', null, now() + interval '5 days', '');
    raise exception 'TEST FAIL: a coupon code without a description was accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.request_brand_quest('X', '', 'x@x.example', 'suit42k', 'b', 'p', 99, 'brand_choice', '', '', null, now() + interval '5 days', '');
    raise exception 'TEST FAIL: 99 winners was accepted';
  exception when check_violation then null; end;

  -- flood guard: three open requests per email
  perform public.request_brand_quest('Spam', '', 'spam@spam.example', 'brandKit', 'b', 'p', 1, 'brand_choice', '', '', null, now() + interval '5 days', '');
  perform public.request_brand_quest('Spam', '', 'spam@spam.example', 'brandKit', 'b', 'p', 1, 'brand_choice', '', '', null, now() + interval '5 days', '');
  perform public.request_brand_quest('Spam', '', 'spam@spam.example', 'brandKit', 'b', 'p', 1, 'brand_choice', '', '', null, now() + interval '5 days', '');
  begin
    perform public.request_brand_quest('Spam', '', 'SPAM@spam.example', 'brandKit', 'b', 'p', 1, 'brand_choice', '', '', null, now() + interval '5 days', '');
    raise exception 'TEST FAIL: a fourth open request from one email was accepted';
  exception when program_limit_exceeded then null; end;

  begin perform 1 from public.brand_quests; raise exception 'TEST FAIL: anon read brand quests';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.brand_quest_private; raise exception 'TEST FAIL: anon read brand contacts';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- The template decides title, proof and activity; dates and contact are stored as sent.
do $$
declare b public.brand_quests;
begin
  select * into b from public.brand_quests where brand = 'Suit Co';
  if b.status <> 'pending' or b.proof <> 'post_only' or b.quest_id is not null or b.title <> 'Run a 42K in a suit'
     or b.brand_instagram <> 'suitco' or b.city <> 'Bangalore' or b.winners_count <> 3 then
    raise exception 'TEST FAIL: suit request stored wrongly: %', row_to_json(b);
  end if;
  if (select contact_email || ' ' || coupon_code from public.brand_quest_private where brand_quest_id = b.id) <> 'hello@suitco.example SUIT20' then
    raise exception 'TEST FAIL: contact or coupon not stored privately';
  end if;
  select * into b from public.brand_quests where brand = 'Ride Co';
  if b.proof <> 'activity_and_post' or b.quest_id <> 'bike100k' or b.coupon_offer is not null then
    raise exception 'TEST FAIL: ride request stored wrongly: %', row_to_json(b);
  end if;
end $$;

-- ---------- Athlete A: sees no pending request and no private details ----------
set role authenticated;
set app.uid = '00000000-0000-0000-0000-00000000000a';
do $$
begin
  if exists (select 1 from public.brand_quests where status <> 'live') then
    raise exception 'TEST FAIL: an athlete can see pending requests';
  end if;
  if (select count(*) from public.brand_quests where brand = 'Trail Co') <> 1 then
    raise exception 'TEST FAIL: old-style brand quests should still be visible';
  end if;
  if exists (select 1 from public.brand_quest_private) then
    raise exception 'TEST FAIL: an athlete can read brand contacts or coupon codes';
  end if;
  begin
    update public.brand_quests set status = 'live' where brand = 'Ride Co';
    if found then raise exception 'TEST FAIL: an athlete approved a brand quest'; end if;
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- ---------- The founder sees requests and approves the ride ----------
set role authenticated;
set app.uid = '00000000-0000-0000-0000-0000000000f0';
do $$
begin
  if (select count(*) from public.brand_quests where status = 'pending') <> 5 then
    raise exception 'TEST FAIL: the founder should see all 5 pending requests';
  end if;
  if (select count(*) from public.brand_quest_private) <> 5 then
    raise exception 'TEST FAIL: the founder should read every contact';
  end if;
  update public.brand_quests set status = 'live' where brand in ('Ride Co', 'Suit Co');
end $$;
reset role;

-- ---------- Athlete A: live quests appear; entries respect start dates and proof ----------
set role authenticated;
set app.uid = '00000000-0000-0000-0000-00000000000a';
do $$
declare ride uuid; suit uuid;
begin
  select id into ride from public.brand_quests where brand = 'Ride Co';
  select id into suit from public.brand_quests where brand = 'Suit Co';
  if ride is null or suit is null then raise exception 'TEST FAIL: approved quests should be visible'; end if;
  begin
    insert into public.entries (athlete_id, quest_id, link, strava_activity_id, brand_quest_id)
      values (auth.uid(), 'bike100k', 'https://www.strava.com/activities/9201', '9201', ride);
    raise exception 'TEST FAIL: an entry was accepted before the brand quest starts';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.entries (athlete_id, quest_id, link, strava_activity_id, brand_quest_id)
      values (auth.uid(), 'run10k', 'https://www.strava.com/activities/9202', '9202', suit);
    raise exception 'TEST FAIL: a Strava entry was accepted for a post-only quest';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

update public.brand_quests set starts_at = now() - interval '1 hour' where brand = 'Ride Co';
set role authenticated;
set app.uid = '00000000-0000-0000-0000-00000000000a';
insert into public.entries (athlete_id, quest_id, link, strava_activity_id, brand_quest_id)
  select auth.uid(), 'bike100k', 'https://www.strava.com/activities/9203', '9203', id from public.brand_quests where brand = 'Ride Co';
reset role;

\echo 'brand quest templates access rules: all passed'
