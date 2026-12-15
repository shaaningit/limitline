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
