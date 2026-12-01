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
