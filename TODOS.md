# TODOS

## Activity verification

### Automatic checking through the Strava API: built Nov 1, finish before relying on it

Built: Connect with Strava (`/strava/connect`, `/strava/callback`), tokens readable only by the server (`strava_connections`), the check itself (`lib/strava/check.ts`, every rule unit-tested), the flow after pasting a link (`lib/strava/auto-check.ts`), and Strava notes with filled-in numbers in Admin. How it decides:
- rejects: someone else's activity, before sign-up, typed in by hand, wrong sport, indoor/virtual, e-bike, shorter than the quest, ride without a power meter
- approves in seconds: everything else, timed on Strava's fastest 5 km / 10 km, best 20-minute power (from the power stream, stops count as 0 W), or fastest 400 m / 1500 m (whole swim, or consecutive laps that add up exactly)
- sends to the founder with numbers filled in: more than 10% beyond the limit, beyond world-record pace (`PLAUSIBLE`), open-water-looking swims, no Strava best effort, laps that don't add up, or any Strava error

Still to do:
- **Live test.** This sandbox can't reach Strava, so the code has only been tested with sample activities shaped like Strava's documented API. Run the SETUP.md launch-check items with real activities before the pilot.
- **Strava approval past 1 athlete**, and Strava's written answer on the boards (SETUP.md step 4-5).
- **Strava's official button and logo.** Swap the hand-made "Connect with Strava" button and the "Powered by Strava" text for Strava's official image files (brand guidelines on developers.strava.com).
- **Strava webhook** for an athlete who removes LIMITLINE on Strava's side or deletes an activity, so the app forgets their tokens and data straight away (today it notices at the next refresh).
- **Admin: show which Strava account each athlete connected** (`strava_name`), so you can spot someone connecting a friend's faster account.
- **Short links** (`strava.app.link`): the app follows the link one step to find the activity number. Not verified live; if it doesn't work, those links still reach the founder as before.

**Effort:** S (remaining)
**Priority:** P1
**Depends on:** Strava API app + capacity approval

### Automate activity checking before growing past ~20 athletes (older plan, superseded by the item above)

**Context:** The earlier fallback was file upload (.fit/.gpx read in the browser), designed in `docs/designs/limitline-mvp.md`, Section 1 of the engineering review. Keep it as plan B if Strava says no.

## Content and sponsors (founder, Nov 3: "we need content too")

### Posts and brand quests: built Nov 30

**Built:** every finished quest earns `EMBERS.base`; posting it on Instagram (LIMITLINE as a
collaborator, approved by the founder in Admin → Posts) earns it again. Brand quests are listed by
the founder in Admin → Brand quests and shown on the Brands tab; entering one is doing it and
posting it with the brand as a collaborator. Boards and limit-based doubling were removed.

**Still to do:**
- **Brand prize winners:** the brand picks winners from the posts; record them in admin (today it's by hand).
- **Email when a post is approved or rejected** (today athletes see it in the app only).
- **Brand logo on brand quest cards** (needs a `logo_url` and the brand's written OK to show it).
- **Content-only quests** ("Film the finish", "Why I train") without an activity: the mini app demo has them.
- **Real ember numbers and shop prices** (`lib/rules/config.ts`, Admin → Shop) before launch.

**Effort:** S each  **Priority:** P2

## Design

### Bring the rest of the mini app's motion into the real app

**What:** the mini app demo (`docs/demo/limitline-mini.html`) also has: a podium for the top 3 on the board, a 2-column shop with tilting product cards, confetti and count-up numbers on a beaten limit, carousels that scale cards toward the centre, and quest cards that fly into the quest page (View Transitions). The real app has the opening film, reveals, tilt, glass header, parallax light, rubber band, the tab indicator and the "This week" card.
**Priority:** P2

## Brand and money

Full plan and order: `docs/business/revenue-plan.md` (brand deals first, coaching second, subscriptions last; nothing paid during the pilot).

### Content race: grow Instagram (founder, Nov 1: "we need Instagram followers")

**What:** A high volume of brand-aligned motivation videos with catchy captions, posted to Instagram to attract followers before and during the pilot. The share card (`/api/share-card/<id>`) is already story-sized and on-brand, so athletes' results can feed the same feed.

**Priority:** P1 (the founder's next focus, outside the app)

### Tone down the volt (founder: "sort of too bright, we can work on that later")

**What:** Try a slightly softer volt than `#CEFF00` on matte black and pick one with the founder. Change DESIGN.md first, then `app/globals.css`, `app/icon.svg` and the share card.

**Priority:** P3

## Completed

- Sprint logo across the app, icon, share card and opening film (Nov 30).
- Posts that double embers, and brand quests (Nov 30).
