-- LIMITLINE: the whole database in one file, for a NEW Supabase project.
-- Paste all of this into Supabase → SQL Editor → New query, then press Run. Run it once only.
-- Made by scripts/build-setup-sql.sh from supabase/migrations/ (don't edit by hand).

-- ===================== 20261031000000_init.sql =====================
-- LIMITLINE v1 schema and access rules (merged build list M4).
-- Decisions: D9 (server decides), D13 (founder-checked links), D15 (shop), D16 (boards),
-- D21 (seed limits with effort counts), D3 re-review (balance may go below zero),
-- design 3A/15A (boards show only %, members only, hide option), re-review #1/#2/#4/#7.
-- Ranking happens in lib/rules (buildBoard); this file decides who may see what.

-- Quest ids must match QUESTS in lib/rules/config.ts (a test fails if they differ).
create type public.quest_id as enum ('run5k', 'run10k', 'bike20', 'swim400', 'swim1500');

-- ---------- Profiles ----------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40), -- "First L."
  is_founder boolean not null default false,
  show_on_boards boolean not null default true,
  show_name_on_share boolean not null default false,
  checklist_followed boolean not null default false,   -- first-run step 1 (self-ticked, 7A)
  checklist_visibility boolean not null default false, -- first-run step 2 (self-ticked, 7A)
  signed_up_at timestamptz not null default now()
);

-- True when the signed-in user is the founder. Security definer so policies can call it
-- without recursing into profiles' own row rules.
create function public.is_founder() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select p.is_founder from public.profiles p where p.id = auth.uid()), false)
$$;

-- ---------- Entries: one submitted Strava activity ----------

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.profiles (id) on delete cascade,
  quest_id public.quest_id not null,                       -- athlete picks (2A), founder may change
  link text not null check (char_length(link) <= 500),
  strava_activity_id text unique,                          -- each activity counts once (D11)
  status text not null default 'waiting' check (status in ('waiting', 'verified', 'rejected')),
  reject_reason text check (reject_reason in
    ('cant_view', 'before_signup', 'needs_power', 'not_outdoor', 'not_own', 'not_completed')),
  activity_at timestamptz,                                 -- read off Strava by the founder (re-review #1)
  value numeric check (value > 0),                         -- seconds, or watts for bike20
  -- Results computed by lib/rules on the server and stored; recomputed on corrections.
  percent numeric,
  beat_limit boolean,
  embers integer check (embers >= 0),
  submitted_at timestamptz not null default now(),
  verified_at timestamptz,
  seen_at timestamptz,                                     -- result card shows until seen (5A)
  email_status text check (email_status in ('pending', 'sent', 'failed')),
  check (status <> 'verified' or (activity_at is not null and value is not null
                                  and strava_activity_id is not null and embers is not null)),
  check (status <> 'rejected' or reject_reason is not null)
);

create index entries_athlete_quest_time on public.entries (athlete_id, quest_id, activity_at);
create index entries_verified_time on public.entries (activity_at) where status = 'verified';

-- ---------- Seed limits (D21) ----------

create table public.seed_limits (
  athlete_id uuid not null references public.profiles (id) on delete cascade,
  quest_id public.quest_id not null,
  value numeric not null check (value > 0),
  effort_count integer not null check (effort_count >= 0),
  primary key (athlete_id, quest_id)
);

-- ---------- Shop (D15) ----------

create table public.shop_items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  price integer not null check (price > 0),
  stock integer not null check (stock >= 0),
  active boolean not null default true
);

create table public.redemptions (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.profiles (id) on delete cascade,
  item_id uuid not null references public.shop_items (id),
  price integer not null check (price > 0),
  status text not null default 'requested' check (status in ('requested', 'handed_over', 'cancelled')),
  created_at timestamptz not null default now()
);

-- Embers balance = earned on verified entries - spent on non-cancelled redemptions.
-- Derived, never stored, so corrections can't leave it stale; it may go below zero (D3).
create function public.embers_balance(p_athlete uuid) returns integer
language sql stable security definer set search_path = ''
as $$
  select coalesce((select sum(e.embers) from public.entries e
                   where e.athlete_id = p_athlete and e.status = 'verified'), 0)::integer
       - coalesce((select sum(r.price) from public.redemptions r
                   where r.athlete_id = p_athlete and r.status <> 'cancelled'), 0)::integer
$$;

-- Redeem one item for the signed-in athlete. Locks the athlete's profile row so a
-- double tap can't spend twice, checks balance and stock, then records the spend.
create function public.redeem(p_item uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_athlete uuid := auth.uid();
  v_item public.shop_items%rowtype;
  v_balance integer;
  v_id uuid;
begin
  if v_athlete is null then raise exception 'not signed in'; end if;
  perform 1 from public.profiles where id = v_athlete for update;
  if not found then raise exception 'no profile'; end if;

  select * into v_item from public.shop_items where id = p_item and active for update;
  if not found then raise exception 'item not available'; end if;
  if v_item.stock < 1 then raise exception 'sold out'; end if;

  v_balance := public.embers_balance(v_athlete);
  if v_balance < v_item.price then raise exception 'not enough embers'; end if;

  update public.shop_items set stock = stock - 1 where id = p_item;
  insert into public.redemptions (athlete_id, item_id, price)
    values (v_athlete, p_item, v_item.price) returning id into v_id;
  return v_id;
end
$$;

-- Board data for one pilot week: verified entries of athletes who show on boards.
-- Only what boards need: no link, no raw time or watts (3A). Members only (re-review #4).
-- lib/rules/buildBoard ranks these rows.
create function public.board_entries(p_week_start date, p_time_zone text)
returns table (
  athlete_id uuid,
  display_name text,
  quest_id public.quest_id,
  percent numeric,
  beat_limit boolean,
  activity_at timestamptz,
  is_me boolean
)
language sql stable security definer set search_path = ''
as $$
  select e.athlete_id, p.display_name, e.quest_id, e.percent, e.beat_limit, e.activity_at,
         e.athlete_id = auth.uid()
  from public.entries e
  join public.profiles p on p.id = e.athlete_id
  where auth.uid() is not null
    and exists (select 1 from public.profiles me where me.id = auth.uid())
    and e.status = 'verified'
    and p.show_on_boards
    and (e.activity_at at time zone p_time_zone)::date >= p_week_start
    and (e.activity_at at time zone p_time_zone)::date < p_week_start + 7
$$;

-- ---------- Access rules ----------

alter table public.profiles enable row level security;
alter table public.entries enable row level security;
alter table public.seed_limits enable row level security;
alter table public.shop_items enable row level security;
alter table public.redemptions enable row level security;

-- Logged-out visitors get nothing (Supabase grants public objects to anon by default).
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_founder(), public.embers_balance(uuid), public.redeem(uuid),
  public.board_entries(date, text) to authenticated;

-- Athletes may change only their own display and privacy settings; never is_founder.
revoke all on public.profiles from authenticated;
grant select, insert on public.profiles to authenticated;
grant update (display_name, show_on_boards, show_name_on_share, checklist_followed, checklist_visibility)
  on public.profiles to authenticated;
create policy "own profile" on public.profiles for select using (id = auth.uid() or public.is_founder());
create policy "create own profile" on public.profiles for insert
  with check (id = auth.uid() and is_founder = false);
create policy "update own profile" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
create policy "founder updates profiles" on public.profiles for update using (public.is_founder());

-- Entries: athletes see and submit their own; they can only mark results as seen.
revoke all on public.entries from authenticated;
grant select on public.entries to authenticated;
grant insert (athlete_id, quest_id, link, strava_activity_id) on public.entries to authenticated;
-- Update/delete are narrowed by the policies below; the guard trigger limits athletes to seen_at.
grant update, delete on public.entries to authenticated;
create policy "read own entries" on public.entries for select
  using (athlete_id = auth.uid() or public.is_founder());
create policy "submit own entry" on public.entries for insert
  with check (athlete_id = auth.uid() and status = 'waiting');
create policy "mark own result seen" on public.entries for update
  using (athlete_id = auth.uid()) with check (athlete_id = auth.uid());
create policy "founder manages entries" on public.entries for all
  using (public.is_founder()) with check (public.is_founder());

-- Column guard: athletes' updates may touch seen_at only (the table-wide update grant
-- above exists for the founder; this trigger stops athletes using it on other columns).
create function public.entries_athlete_update_guard() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if not public.is_founder() and (to_jsonb(new) - 'seen_at') <> (to_jsonb(old) - 'seen_at') then
    raise exception 'athletes may only mark results as seen';
  end if;
  return new;
end
$$;
create trigger entries_athlete_update_guard before update on public.entries
  for each row execute function public.entries_athlete_update_guard();

-- Seeds: athletes read their own (to show limits); only the founder writes.
revoke all on public.seed_limits from authenticated;
grant select, insert, update, delete on public.seed_limits to authenticated;
create policy "read own seeds" on public.seed_limits for select
  using (athlete_id = auth.uid() or public.is_founder());
create policy "founder manages seeds" on public.seed_limits for all
  using (public.is_founder()) with check (public.is_founder());

-- Shop: signed-in members see active items; only the founder manages items.
revoke all on public.shop_items from authenticated;
grant select, insert, update, delete on public.shop_items to authenticated;
create policy "members see active items" on public.shop_items for select
  using ((active and auth.uid() is not null) or public.is_founder());
create policy "founder manages items" on public.shop_items for all
  using (public.is_founder()) with check (public.is_founder());

-- Redemptions: created only through redeem(); athletes read their own; founder hands over.
revoke all on public.redemptions from authenticated;
grant select, update on public.redemptions to authenticated;
create policy "read own redemptions" on public.redemptions for select
  using (athlete_id = auth.uid() or public.is_founder());
create policy "founder updates redemptions" on public.redemptions for update
  using (public.is_founder()) with check (public.is_founder());

-- ===================== 20261031000100_founder_save.sql =====================
-- Founder-only, all-or-nothing update of entries (eng review: corrections recompute later
-- results; they must never be half-applied). lib/rules computes the values; this applies them.
-- p_rows: [{ "id": uuid, "status": ..., "quest_id": ..., "strava_activity_id": ..., "activity_at": ...,
--            "value": ..., "percent": ..., "beat_limit": ..., "embers": ..., "reject_reason": ...,
--            "verified_at": ..., "email_status": ... }, ...]  Missing keys keep their current value.
create function public.founder_update_entries(p_rows jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  r jsonb;
  n integer := 0;
begin
  if not public.is_founder() then raise exception 'founder only'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    update public.entries e set
      status             = coalesce(r ->> 'status', e.status),
      quest_id           = coalesce((r ->> 'quest_id')::public.quest_id, e.quest_id),
      strava_activity_id = case when r ? 'strava_activity_id' then r ->> 'strava_activity_id' else e.strava_activity_id end,
      activity_at        = case when r ? 'activity_at' then (r ->> 'activity_at')::timestamptz else e.activity_at end,
      value              = case when r ? 'value' then (r ->> 'value')::numeric else e.value end,
      percent            = case when r ? 'percent' then (r ->> 'percent')::numeric else e.percent end,
      beat_limit         = case when r ? 'beat_limit' then (r ->> 'beat_limit')::boolean else e.beat_limit end,
      embers             = case when r ? 'embers' then (r ->> 'embers')::integer else e.embers end,
      reject_reason      = case when r ? 'reject_reason' then r ->> 'reject_reason' else e.reject_reason end,
      verified_at        = case when r ? 'verified_at' then (r ->> 'verified_at')::timestamptz else e.verified_at end,
      email_status       = case when r ? 'email_status' then r ->> 'email_status' else e.email_status end
    where e.id = (r ->> 'id')::uuid;
    if not found then raise exception 'entry % not found', r ->> 'id'; end if;
    n := n + 1;
  end loop;
  return n;
end
$$;

revoke execute on function public.founder_update_entries(jsonb) from public, anon;
grant execute on function public.founder_update_entries(jsonb) to authenticated;

-- ===================== 20261031000200_profile_email.sql =====================
-- Result and correction emails (5A, re-review D3) need the athlete's address, but auth.users
-- isn't readable by the founder's session. Copy it into the profile at sign-up; profiles are
-- readable only by the athlete and the founder. (The table-wide insert grant covers this column;
-- athletes can't change it afterwards because it isn't in the update grant.)
alter table public.profiles add column email text check (email is null or char_length(email) <= 320);

-- ===================== 20261101000000_strava.sql =====================
-- Automatic checking through the Strava API (founder chose the Strava route, Nov 1).
-- An athlete connects Strava once; when they paste a link, the server reads the activity
-- from Strava's API and approves, rejects, or hands it to the founder with its numbers.
-- Trust model: athletes must never approve their own entries, so Strava results are written
-- only by the server holding the secret key (Postgres role service_role), never by the
-- athlete's session. Tokens are readable only by that role.

-- ---------- Strava connections (tokens: server only) ----------

create table public.strava_connections (
  athlete_id uuid primary key references public.profiles (id) on delete cascade,
  strava_athlete_id bigint not null unique,   -- one Strava account per LIMITLINE athlete
  strava_name text check (strava_name is null or char_length(strava_name) <= 100),
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  scope text not null,
  connected_at timestamptz not null default now()
);

alter table public.strava_connections enable row level security;
-- No policies and no grants for anon/authenticated: only service_role (which bypasses RLS)
-- can read or write tokens.
revoke all on public.strava_connections from anon, authenticated;

-- What the signed-in athlete may know about their own connection: never the tokens.
create function public.my_strava() returns table (strava_athlete_id bigint, strava_name text, connected_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select c.strava_athlete_id, c.strava_name, c.connected_at
  from public.strava_connections c
  where c.athlete_id = auth.uid()
$$;
revoke execute on function public.my_strava() from public, anon;
grant execute on function public.my_strava() to authenticated;

-- ---------- Entries: who checked it, and what Strava said ----------

alter table public.entries
  add column checked_by text check (checked_by in ('founder', 'strava')),
  -- Plain-words note from the Strava check: the measured numbers, or why it went to the founder.
  add column strava_note text check (strava_note is null or char_length(strava_note) <= 300),
  -- The Strava check's numbers for the founder to approve in one step:
  -- { "quest_id", "strava_activity_id", "activity_at", "value" }.
  add column suggested jsonb;

-- Two new reasons the automatic check can give (the founder can use them too).
alter table public.entries drop constraint entries_reject_reason_check;
alter table public.entries add constraint entries_reject_reason_check check (reject_reason in
  ('cant_view', 'before_signup', 'needs_power', 'not_outdoor', 'not_own', 'not_completed', 'wrong_sport', 'manual_entry'));

-- Athletes' updates may still touch seen_at only. The server's Strava check (service_role)
-- may write results, like the founder.
create or replace function public.entries_athlete_update_guard() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if not public.is_founder() and current_user <> 'service_role'
     and (to_jsonb(new) - 'seen_at') <> (to_jsonb(old) - 'seen_at') then
    raise exception 'athletes may only mark results as seen';
  end if;
  return new;
end
$$;

-- ---------- One all-or-nothing writer, used by the founder and by the Strava check ----------

-- Security invoker on purpose: only roles granted execute can call it, and the guard trigger
-- still sees who is really writing.
create function public.apply_entry_rows(p_rows jsonb) returns integer
language plpgsql set search_path = ''
as $$
declare
  r jsonb;
  n integer := 0;
begin
  for r in select * from jsonb_array_elements(p_rows) loop
    update public.entries e set
      status             = coalesce(r ->> 'status', e.status),
      quest_id           = coalesce((r ->> 'quest_id')::public.quest_id, e.quest_id),
      strava_activity_id = case when r ? 'strava_activity_id' then r ->> 'strava_activity_id' else e.strava_activity_id end,
      activity_at        = case when r ? 'activity_at' then (r ->> 'activity_at')::timestamptz else e.activity_at end,
      value              = case when r ? 'value' then (r ->> 'value')::numeric else e.value end,
      percent            = case when r ? 'percent' then (r ->> 'percent')::numeric else e.percent end,
      beat_limit         = case when r ? 'beat_limit' then (r ->> 'beat_limit')::boolean else e.beat_limit end,
      embers             = case when r ? 'embers' then (r ->> 'embers')::integer else e.embers end,
      reject_reason      = case when r ? 'reject_reason' then r ->> 'reject_reason' else e.reject_reason end,
      verified_at        = case when r ? 'verified_at' then (r ->> 'verified_at')::timestamptz else e.verified_at end,
      email_status       = case when r ? 'email_status' then r ->> 'email_status' else e.email_status end,
      checked_by         = case when r ? 'checked_by' then r ->> 'checked_by' else e.checked_by end,
      strava_note        = case when r ? 'strava_note' then r ->> 'strava_note' else e.strava_note end,
      suggested          = case when r ? 'suggested' then r -> 'suggested' else e.suggested end
    where e.id = (r ->> 'id')::uuid;
    if not found then raise exception 'entry % not found', r ->> 'id'; end if;
    n := n + 1;
  end loop;
  return n;
end
$$;
revoke execute on function public.apply_entry_rows(jsonb) from public, anon, authenticated;
-- service_role exists on Supabase (and in the test shim).
grant execute on function public.apply_entry_rows(jsonb) to service_role;

-- The founder's save now goes through the same writer (definer: runs with owner rights,
-- and the guard trigger lets the founder through).
create or replace function public.founder_update_entries(p_rows jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_founder() then raise exception 'founder only'; end if;
  return public.apply_entry_rows(p_rows);
end
$$;

-- ===================== 20261103000000_more_quests.sql =====================
-- More quests (founder, Nov 3: "way more quests in the app, hiking too").
-- New run, ride, swim and hike quests, and a reason for trail quests done on the road.
-- Each new quest id must match QUESTS in lib/rules/config.ts (a test fails if they differ).
-- ADD VALUE can't be used in the same transaction it's added in; nothing here uses them.

alter type public.quest_id add value if not exists 'run1mile';
alter type public.quest_id add value if not exists 'runHalf';
alter type public.quest_id add value if not exists 'run5kTrail';
alter type public.quest_id add value if not exists 'bike40k';
alter type public.quest_id add value if not exists 'bike100k';
alter type public.quest_id add value if not exists 'swim3800';
alter type public.quest_id add value if not exists 'hike10k';
alter type public.quest_id add value if not exists 'hikeUp1000';
alter type public.quest_id add value if not exists 'hikeUp2000';

-- Climb quests store metres climbed in entries.value (higher is better, like watts).
alter table public.entries drop constraint entries_reject_reason_check;
alter table public.entries add constraint entries_reject_reason_check check (reject_reason in
  ('cant_view', 'before_signup', 'needs_power', 'not_outdoor', 'not_own', 'not_completed', 'wrong_sport', 'manual_entry', 'not_trail'));

-- ===================== 20261125000000_waitlist.sql =====================
-- Waitlist (Nov 25): a public sign-up form for the Instagram bio while the app is built.
-- Visitors never read or write the table directly. They call join_waitlist(), which
-- saves the sign-up and returns their place in line. Only the founder can read the list.

create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity unique,  -- order of joining (place in line)
  email text not null unique check (email = lower(email) and char_length(email) between 3 and 254),
  name text check (char_length(name) <= 80),
  instagram text check (instagram ~ '^[a-z0-9._]{1,30}$'),
  role text not null default 'athlete' check (role in ('athlete', 'brand')),
  sport text check (sport in ('triathlon', 'run', 'ride', 'swim', 'hike')),
  company text check (char_length(company) <= 80),
  ref text check (ref ~ '^[a-z0-9_-]{1,40}$'),   -- which post or reel sent them (?ref= in the bio link)
  joined_at timestamptz not null default now()
);

alter table public.waitlist enable row level security;
revoke all on public.waitlist from anon, authenticated;
grant select on public.waitlist to authenticated;
create policy "founder reads waitlist" on public.waitlist for select using (public.is_founder());

-- Saves a sign-up (or finds the existing one for that email) and returns the place in line.
-- Security definer so logged-out visitors can join without any access to the table itself.
create function public.join_waitlist(
  p_email text, p_name text, p_instagram text, p_role text, p_sport text, p_company text, p_ref text
) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text := lower(btrim(p_email));
  v_seq bigint;
begin
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'invalid email' using errcode = '22023';
  end if;
  insert into public.waitlist (email, name, instagram, role, sport, company, ref)
  values (
    v_email,
    nullif(btrim(p_name), ''),
    nullif(lower(btrim(p_instagram)), ''),
    coalesce(nullif(p_role, ''), 'athlete'),
    nullif(p_sport, ''),
    nullif(btrim(p_company), ''),
    nullif(lower(btrim(p_ref)), '')
  )
  on conflict (email) do nothing;
  select w.seq into v_seq from public.waitlist w where w.email = v_email;
  return (select count(*) from public.waitlist w where w.seq <= v_seq)::integer;
end
$$;

revoke execute on function public.join_waitlist(text, text, text, text, text, text, text) from public;
grant execute on function public.join_waitlist(text, text, text, text, text, text, text) to anon, authenticated;

-- ===================== 20261130000000_posts_and_brand_quests.sql =====================
-- Posts and brand quests (founder, Nov 30): the app is now "do a quest, post it, get rewarded".
-- * Every finished quest earns the base embers (lib/rules/config.ts EMBERS.base).
-- * Posting it on Instagram, once the founder approves the post, earns that again (double).
-- * Brands list quests: a normal quest type (so the same Strava check applies) plus the
--   brand's name, what to post, a prize and an end date. The founder adds them in admin.

-- ---------- Brand quests ----------

create table public.brand_quests (
  id uuid primary key default gen_random_uuid(),
  brand text not null check (char_length(brand) between 1 and 60),
  brand_instagram text check (brand_instagram ~ '^[a-z0-9._]{1,30}$'),  -- for the Collab invite
  title text not null check (char_length(title) between 1 and 80),
  quest_id public.quest_id not null,                                  -- which activity counts
  brief text not null check (char_length(brief) between 1 and 500),   -- what to post
  prize text check (char_length(prize) <= 160),
  ends_at timestamptz not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.brand_quests enable row level security;
revoke all on public.brand_quests from anon, authenticated;
grant select, insert, update, delete on public.brand_quests to authenticated;
create policy "members see brand quests" on public.brand_quests for select
  using (exists (select 1 from public.profiles me where me.id = auth.uid()) or public.is_founder());
create policy "founder manages brand quests" on public.brand_quests for all
  using (public.is_founder()) with check (public.is_founder());

-- An entry can be for a brand quest. Athletes may only point at a live brand quest whose
-- activity type matches the entry.
alter table public.entries add column brand_quest_id uuid references public.brand_quests (id) on delete set null;
grant insert (brand_quest_id) on public.entries to authenticated;
drop policy "submit own entry" on public.entries;
create policy "submit own entry" on public.entries for insert
  with check (
    athlete_id = auth.uid() and status = 'waiting'
    and (
      brand_quest_id is null
      or exists (
        select 1 from public.brand_quests b
        where b.id = brand_quest_id and b.active and b.ends_at > now() and b.quest_id = entries.quest_id
      )
    )
  );

-- ---------- Posts ----------

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null unique references public.entries (id) on delete cascade,  -- one post per quest
  athlete_id uuid not null references public.profiles (id) on delete cascade,
  url text not null unique                                                         -- a post counts once
    check (url ~ '^https://www\.instagram\.com/(p|reel)/[A-Za-z0-9_-]{5,40}/$'),
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'rejected')),
  reject_reason text check (reject_reason in ('not_found', 'no_collab', 'not_own', 'off_brief')),
  embers integer check (embers >= 0),                                              -- set on approval
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz
);

alter table public.posts enable row level security;
revoke all on public.posts from anon, authenticated;
grant select on public.posts to authenticated;
create policy "read own posts" on public.posts for select
  using (athlete_id = auth.uid() or public.is_founder());

-- An athlete posts one of their own verified quests. A rejected post can be sent again with a
-- new link; a waiting or approved one can't be replaced. The app normalises the link first.
create function public.submit_post(p_entry uuid, p_url text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_athlete uuid := auth.uid();
  v_existing public.posts%rowtype;
  v_id uuid;
begin
  if v_athlete is null then raise exception 'not signed in'; end if;
  if not exists (
    select 1 from public.entries e where e.id = p_entry and e.athlete_id = v_athlete and e.status = 'verified'
  ) then
    raise exception 'quest not finished' using errcode = '22023';
  end if;
  select * into v_existing from public.posts where entry_id = p_entry for update;
  if found then
    if v_existing.status <> 'rejected' then raise exception 'already posted' using errcode = '22023'; end if;
    update public.posts set url = p_url, status = 'waiting', reject_reason = null, embers = null,
      submitted_at = now(), reviewed_at = null
      where id = v_existing.id returning id into v_id;
  else
    insert into public.posts (entry_id, athlete_id, url) values (p_entry, v_athlete, p_url) returning id into v_id;
  end if;
  return v_id;
end
$$;

-- The founder approves (with the bonus embers the app works out from config) or rejects.
create function public.review_post(p_post uuid, p_approve boolean, p_reason text, p_embers integer) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_founder() then raise exception 'founder only'; end if;
  if p_approve then
    if p_embers is null or p_embers < 0 or p_embers > 1000 then raise exception 'bad embers'; end if;
    update public.posts set status = 'approved', reject_reason = null, embers = p_embers, reviewed_at = now()
      where id = p_post;
  else
    update public.posts set status = 'rejected', reject_reason = p_reason, embers = null, reviewed_at = now()
      where id = p_post;
  end if;
  if not found then raise exception 'post not found'; end if;
end
$$;

revoke execute on function public.submit_post(uuid, text), public.review_post(uuid, boolean, text, integer) from public, anon;
grant execute on function public.submit_post(uuid, text), public.review_post(uuid, boolean, text, integer) to authenticated;

-- ---------- Embers balance: quests + approved posts - spending ----------
-- A post's bonus only counts while its quest still counts (a corrected, rejected quest takes
-- its post bonus with it).
create or replace function public.embers_balance(p_athlete uuid) returns integer
language sql stable security definer set search_path = ''
as $$
  select coalesce((select sum(e.embers) from public.entries e
                   where e.athlete_id = p_athlete and e.status = 'verified'), 0)::integer
       + coalesce((select sum(p.embers) from public.posts p
                   join public.entries e on e.id = p.entry_id
                   where p.athlete_id = p_athlete and p.status = 'approved' and e.status = 'verified'), 0)::integer
       - coalesce((select sum(r.price) from public.redemptions r
                   where r.athlete_id = p_athlete and r.status <> 'cancelled'), 0)::integer
$$;

-- ===================== 20261215000000_brand_quest_templates.sql =====================
-- Brand quests from templates (founder, 15 Dec; docs/handoff/2026-12-15-brand-quests.md).
-- * A brand picks one of a short list of ready-made quests (lib/rules/templates.ts), sets the prize,
--   winners, an optional coupon and dates, and sends it from the public /brands page.
-- * It arrives as a brand quest with status 'pending'. Nothing reaches athletes until the founder
--   approves it (status 'live'). That approval is the brand's verification; the founder collects
--   the fee by hand before approving.
-- * Proof depends on the template: 'activity_and_post' keeps the Strava check for `quest_id`;
--   'post_only' content quests have no activity type, and the approved post is the proof.
--
-- Why extend brand_quests instead of adding a brand_quest_requests table: an approved request IS
-- the live quest, so one row moves from pending to live and nothing is copied between tables.
-- Old brand quests keep working: they become status 'live', proof 'activity_and_post'.
--
-- The brand's contact email and coupon code are private: athletes can read brand quest rows, so
-- those two live in brand_quest_private, which only the founder can read. (Milestone 2 reveals the
-- coupon code to an athlete once their post is approved.)

-- ---------- New fields on brand_quests ----------

alter table public.brand_quests
  alter column quest_id drop not null,
  add column template_id text check (template_id in ('suit42k', 'sunrise10k', 'climb1000', 'swim1500', 'ride100k', 'brandKit')),
  add column proof text not null default 'activity_and_post' check (proof in ('activity_and_post', 'post_only')),
  add column winners_count smallint check (winners_count between 1 and 20),
  add column winner_rule text check (winner_rule in ('brand_choice', 'most_views')),
  add column coupon_offer text check (char_length(coupon_offer) between 1 and 120),  -- what the coupon gives
  add column starts_at timestamptz,                                                   -- null: from approval
  add column city text check (char_length(city) between 1 and 60),
  add column status text not null default 'live' check (status in ('pending', 'live', 'rejected')),
  add constraint brand_quests_proof_matches_quest check ((proof = 'activity_and_post') = (quest_id is not null)),
  add constraint brand_quests_starts_before_end check (starts_at is null or starts_at < ends_at);

create table public.brand_quest_private (
  brand_quest_id uuid primary key references public.brand_quests (id) on delete cascade,
  contact_email text not null check (contact_email = lower(contact_email) and char_length(contact_email) between 3 and 254),
  coupon_code text check (coupon_code ~ '^[A-Za-z0-9_-]{3,30}$'),
  submitted_at timestamptz not null default now()
);
alter table public.brand_quest_private enable row level security;
revoke all on public.brand_quest_private from anon, authenticated;
grant select, update, delete on public.brand_quest_private to authenticated;
create policy "founder reads brand contacts" on public.brand_quest_private for all
  using (public.is_founder()) with check (public.is_founder());

-- Athletes only ever see live brand quests; pending and rejected requests are the founder's.
drop policy "members see brand quests" on public.brand_quests;
create policy "members see live brand quests" on public.brand_quests for select
  using ((status = 'live' and exists (select 1 from public.profiles me where me.id = auth.uid())) or public.is_founder());

-- Entries may only point at a live brand quest that has started, hasn't ended, and has the same
-- activity type (post-only quests have none, so they never take Strava entries).
drop policy "submit own entry" on public.entries;
create policy "submit own entry" on public.entries for insert
  with check (
    athlete_id = auth.uid() and status = 'waiting'
    and (
      brand_quest_id is null
      or exists (
        select 1 from public.brand_quests b
        where b.id = brand_quest_id and b.status = 'live' and b.active
          and (b.starts_at is null or b.starts_at <= now()) and b.ends_at > now()
          and b.quest_id = entries.quest_id
      )
    )
  );

-- ---------- The public launch form ----------

-- Saves a brand's request as a pending brand quest. Security definer so visitors without an
-- account can send one, with no access to the tables themselves. The template decides the title,
-- the proof and the activity; the brand only chooses among templates.
create function public.request_brand_quest(
  p_brand text, p_instagram text, p_contact_email text, p_template text, p_brief text, p_prize text,
  p_winners integer, p_winner_rule text, p_coupon_code text, p_coupon_offer text,
  p_starts_at timestamptz, p_ends_at timestamptz, p_city text
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text := lower(btrim(p_contact_email));
  v_title text;
  v_proof text;
  v_quest public.quest_id;
  v_id uuid;
begin
  -- Keep in step with lib/rules/templates.ts (checked by lib/rules/schema-sync.test.ts).
  select t.title, t.proof, t.quest_id::public.quest_id into v_title, v_proof, v_quest
  from (values
    ('suit42k', 'Run a 42K in a suit', 'post_only', null),
    ('sunrise10k', 'Sunrise 10K', 'activity_and_post', 'run10k'),
    ('climb1000', 'Climb 1000 m in a day', 'activity_and_post', 'hikeUp1000'),
    ('swim1500', 'Swim 1500 m', 'activity_and_post', 'swim1500'),
    ('ride100k', 'Ride 100 km', 'activity_and_post', 'bike100k'),
    ('brandKit', 'Brand kit challenge', 'post_only', null)
  ) as t(id, title, proof, quest_id)
  where t.id = p_template;
  if v_title is null then raise exception 'unknown template' using errcode = '22023'; end if;

  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'invalid email' using errcode = '22023';
  end if;
  if p_ends_at <= now() or p_ends_at > now() + interval '120 days' then
    raise exception 'end date out of range' using errcode = '22023';
  end if;
  if p_starts_at is not null and p_starts_at < now() - interval '1 day' then
    raise exception 'start date in the past' using errcode = '22023';
  end if;
  if nullif(btrim(p_coupon_code), '') is not null and nullif(btrim(p_coupon_offer), '') is null then
    raise exception 'coupon needs a description' using errcode = '22023';
  end if;
  -- A flood guard: a few open requests per email, and a ceiling on everything waiting for review.
  if (select count(*) from public.brand_quest_private p join public.brand_quests b on b.id = p.brand_quest_id
      where p.contact_email = v_email and b.status = 'pending') >= 3
     or (select count(*) from public.brand_quests where status = 'pending') >= 100 then
    raise exception 'too many pending requests' using errcode = '54000';
  end if;

  insert into public.brand_quests (
    brand, brand_instagram, title, quest_id, brief, prize, ends_at, active,
    template_id, proof, winners_count, winner_rule, coupon_offer, starts_at, city, status
  ) values (
    btrim(p_brand), nullif(regexp_replace(lower(btrim(p_instagram)), '^@', ''), ''), v_title, v_quest, btrim(p_brief), nullif(btrim(p_prize), ''),
    p_ends_at, true, p_template, v_proof, p_winners, p_winner_rule, nullif(btrim(p_coupon_offer), ''), p_starts_at,
    nullif(btrim(p_city), ''), 'pending'
  ) returning id into v_id;
  insert into public.brand_quest_private (brand_quest_id, contact_email, coupon_code)
  values (v_id, v_email, nullif(btrim(p_coupon_code), ''));
end
$$;

revoke execute on function public.request_brand_quest(text, text, text, text, text, text, integer, text, text, text, timestamptz, timestamptz, text) from public;
grant execute on function public.request_brand_quest(text, text, text, text, text, text, integer, text, text, text, timestamptz, timestamptz, text) to anon, authenticated;
