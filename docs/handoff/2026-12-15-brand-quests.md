# LIMITLINE handoff for Claude Code (15 Dec 2026)

Put this file in the repo at `docs/handoff/2026-12-15-brand-quests.md`, then start Claude Code with:

> Read `docs/handoff/2026-12-15-brand-quests.md` in full, then `AGENTS.md`, `README.md`, `TODOS.md` and `docs/business/revenue-plan.md`. Build Milestone 1 first. Before building anything marked **ASK**, ask me the question and wait for my answer. Run `npm test`, `npm run test:db` and `npm run lint` before you tell me a milestone is done.

---

## 1. What LIMITLINE is now (founder's words, 13 Dec)

LIMITLINE has two sides: **brands** and **athletes**. Creating content is the heart of it.

**Brands get one feature, and it has to be simple.**
A brand (example: Decathlon) opens LIMITLINE, picks a quest from a short list of ready-made quests (example: "Run a 42K in a suit"), fills in the details, and the quest shows up for athletes. Brands don't design quests from scratch. They choose from the list.

**Athletes get two features.**
1. **LIMITLINE quests** (the normal set): do a quest, post it, and earn embers and coupons.
2. **Brand quests**: do the brand's quest and post it. Rewards go to a few winners, for example the posts with the most views. Everyone who takes part gets something extra.

In both, the athlete posts the result on Instagram. The posts are the marketing.

**How LIMITLINE makes money (founder's plan):** grow popular, run LIMITLINE's own quests with brands, and later sell its own product (the performance wear planned under K1T: headbands, socks, caps).

**Already decided earlier (keep these):**
- Embers are points, not cash. They are spent only in the shop: up to 40% off a partner product's price, or on LIMITLINE's own products.
- Taglines: "Beyond human limits" and "Limitations are just numbers on paper".
- The founder doesn't need strict verification for content quests: the post itself is the win.
- Starting cities: Bangalore and Jabalpur.

## 2. What is already built (read before changing anything)

| Part | Where | State |
|---|---|---|
| Quest list and embers rules | `lib/rules/config.ts` (single source of truth) | 14 quests (run, bike, swim, hike); `EMBERS.base = 10` placeholder; a post doubles embers |
| Strava auto-check | `lib/strava/`, `app/strava/*` | Built, never tested live; Strava allows 1 athlete until it approves more |
| Brand quests | `supabase/migrations/20261130000000_posts_and_brand_quests.sql`, `lib/brand-quests.ts`, `app/admin/brands`, `app/(athlete)/quests/brand/[id]` | Founder adds them by hand in admin. A brand quest = one of the 14 quest types + brand name, Instagram handle, title, brief, prize text, end date |
| Posts | `posts` table, `submit_post` / `review_post`, `app/(athlete)/post/[entryId]`, `app/admin/posts` | Athlete pastes an Instagram post or reel link; founder approves; approval adds the post embers |
| Shop | `shop_items`, `redemptions`, `app/(athlete)/shop`, `app/admin/shop` | Items with an embers price and stock; founder hands items over by hand |
| Waitlist | `app/waitlist`, `waitlist` table | Live, with a `ref` tag per reel |
| Look and feel | `DESIGN.md`, `app/globals.css` | Matte black with a volt accent; follow DESIGN.md |

**Repo rules that stay:**
- This Next.js version differs from what you know. Read the guide in `node_modules/next/dist/docs/` before writing code (see `AGENTS.md`).
- Every rule is a plain, tested function. The database checks the same limits again with row-level security.
- New tables get RLS and tests in `supabase/tests/`, and `supabase/setup-all.sql` is rebuilt with `scripts/build-setup-sql.sh`.
- Never show a real brand's name or logo without its written OK. Sample brands (MOXA TRAIL, HALDO) stay marked as examples.

## 3. What changes

1. **Quest templates.** Brand quests stop being "one of the 14 activity quests plus text". They become **templates**: a short list of ready-made quests. Each template has a title, a description, a sport, what proves it was done, what to post, and safety notes.
2. **Brands launch quests themselves**, from a public brand page. First version: the brand fills a form and the founder approves it before it goes live. Brands don't need accounts yet.
3. **Rewards for brand quests:** winners (top N by views, or picked by the brand), plus a coupon for every athlete whose post is approved.
4. **Coupons** become a reward type, alongside embers and shop items.
5. **Proof depends on the quest.** Some quests need a Strava activity plus a post. Content quests ("42K in a suit") need only an approved post. Strava must not block content quests.

## 4. Build plan

### Milestone 1: quest templates and the brand launch form

- Add `QUEST_TEMPLATES` to `lib/rules/config.ts` (or a sibling file it imports), tested like the quest list. Each template has: `id`, `title`, `description`, `sport`, `proof` (`"activity_and_post"` with a `questId`, or `"post_only"`), `postBrief` (default text), `safetyNotes`, `difficulty`.
- Starter templates. The first one is the founder's; the rest are **drafts for the founder to edit**:
  - Run a 42K in a suit (`post_only`): the founder's example.
  - Sunrise 10K: run 10 km and finish before 7 am (`activity_and_post`, `run10k`).
  - Climb 1000 m in a day (`activity_and_post`, `hikeUp1000`).
  - Swim 1500 m (`activity_and_post`, `swim1500`).
  - Ride 100 km (`activity_and_post`, `bike100k`).
  - Brand kit challenge: wear the brand's product on a long session and film it (`post_only`).
- A public `/brands` page: what LIMITLINE does for a brand, the template list, and a "Launch a quest" form. The form fields are brand name, contact email, Instagram handle, template, any changes to the brief, prize, number of winners, how winners are picked, coupon code and what it gives, start and end dates, and city (optional).
- Saving the form creates a **brand quest request** with status `pending`. The founder gets an email (Resend, as for the waitlist), reviews it in `app/admin/brands`, and approves or rejects it. Approval publishes it as a live brand quest.
- Migration: either add the new fields to `brand_quests` (template id, proof type, winners count, how winners are picked, coupon code and description, starts_at, city, contact email, status) or add a `brand_quest_requests` table. Pick the cleaner option and explain the choice. Keep old brand quests working.
- **Done when:** a brand can launch a quest from `/brands`; the founder approves it in admin; athletes see it on the Brands tab with the template, the prize and how winners are picked.

### Milestone 2: athletes take part, and post-only proof

- On a brand quest, an athlete taps "I'm in". For `activity_and_post` quests the existing flow applies (Strava link, then post). For `post_only` quests the athlete goes straight to submitting the post. No Strava step.
- Post review in admin works for both kinds. When the founder approves the post of a brand quest that has a coupon, the athlete sees the coupon code and what it gives.
- Embers: brand quests earn embers the same way as LIMITLINE quests (base, then doubled for an approved post), unless the founder says otherwise (**ASK** 3).
- **Done when:** an athlete can finish a post-only brand quest without Strava and gets the coupon once the post is approved.

### Milestone 3: picking winners and a report for the brand

- Admin: for each brand quest, a list of approved posts with a views field the founder fills in by hand (Instagram doesn't give us view counts). Sort by views and mark winners. Show winners on the quest page.
- A brand report page (founder-only link to share with the brand): athletes who joined, posts approved, total views entered, winners, and coupons revealed.
- **Done when:** the founder can pick winners and send a brand a one-page result.

### Later (not now)

- Brand accounts and payments.
- Coupon codes that are unique per athlete.
- Pulling view counts automatically.
- LIMITLINE's own product in the shop.
- Turning on the Strava auto-check for real (see `TODOS.md`).

## 5. ASK the founder before building these

1. **What does "create" mean for athletes?** Is it creating content (posting their quest) or creating their own quests for others to take? This plan assumes content. Ask before building athlete-made quests.
2. **Do brands pay?** If yes: a fee per quest, a free first quest, or a barter. The recommendation on the table is to charge from the first quest, even a small amount. Until he answers, show no prices on `/brands`.
3. **Embers on brand quests:** the same as LIMITLINE quests, more, or none (coupon and prize only)?
4. **Who picks winners:** most views, the brand's choice, or both?
5. **Content rights:** may the brand reuse winning posts in its own ads? If yes, add that sentence to the brand quest terms the athlete agrees to.
6. **Safety:** hard or odd quests (a 42K in a suit) need a short safety note and an "I take part at my own risk" tick. Confirm the wording with him.

## 6. Don't

- Don't remove the Strava flow. Activity quests still use it.
- Don't invent real brand names, prices or ember values in the UI. Use the existing placeholders.
- Don't add brand logins, payments or new third-party services without asking.

---

## 7. Founder answers (15 Dec)

1. **"Create" means posting content.** Athletes never make quests for others.
2. **Brands pay from the first quest**, a very small fee at first. Nothing free. Until the amount is set, `/brands` says "Pricing shared after review".
3. **Embers on brand quests:** the same as LIMITLINE quests (base, doubled for an approved post). The brand chooses the main prize for the winners.
4. **Winners:** the brand picks, guided by views. The app should be creator-first: views are what pay.
5. **Content rights: yes.** Taking part means the brand and LIMITLINE may reuse the post in their own ads, crediting the athlete. Athletes agree to this when they tap "I'm in".
6. **Safety tick: later.** Templates keep a short safety note as plain text; no consent tick yet.

**Brand side (recommended, not yet confirmed):** one app. Brands use the public `/brands` page and send a launch request;
nothing goes live until the founder approves it, which is the verification. The founder collects the fee by hand (UPI or
invoice) before approving. Brand accounts and online payment stay in "Later".

**Still open:** the launch fee amount; whether the new taglines replace "Train. Post. Get rewarded."; whether the
waitlist is actually live.
