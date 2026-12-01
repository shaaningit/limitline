# LIMITLINE

**Train. Post. Get rewarded.** Quests for triathletes: pick a quest (run, ride, swim or hike) and paste the Strava activity link. With Strava connected it's checked against Strava's numbers in seconds (otherwise the founder checks it), and every finished quest earns embers. Post it on Instagram with LIMITLINE as a collaborator and, once the founder approves the post, the embers double. Brands list their own quests with prizes. Spend embers on real gear in the shop.

- Product and decisions: [`docs/designs/limitline-mvp.md`](docs/designs/limitline-mvp.md)
- Look and feel: [`DESIGN.md`](DESIGN.md)
- Going live (Supabase, Resend, Vercel): [`SETUP.md`](SETUP.md)
- Ad reels (vertical videos drawn in code) and the launch plan: [`marketing/reels/`](marketing/reels/), [`marketing/CAMPAIGN.md`](marketing/CAMPAIGN.md)

## How it's put together

| Part | Where | What it does |
|---|---|---|
| Rules engine | `lib/rules/`, `lib/posts.ts`, `lib/brand-quests.ts` | Every rule as plain, tested functions: quest checks, embers, weeks, Instagram links, brand quest forms |
| Database | `supabase/migrations/` | Tables and access rules: athletes see only their own data, posts approved only by the founder, founder-only admin |
| Data and emails | `lib/data/`, `lib/email.ts` | Reads and writes for pages; corrections applied all-or-nothing; emails sent after saving |
| Pages | `app/` | Athlete pages (My quests with LIMITLINE and Brands tabs, a quest, Post it, Shop, Profile), the public waitlist, and the founder's admin (queue, posts, brand quests, athletes, shop) |

Built with Next.js 16, Supabase and Resend.

## Checks

```bash
npm test
```

```bash
npm run test:db
```

```bash
npm run lint
```
