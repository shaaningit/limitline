# Launch campaign: reels

## The promise

**Beat your limit. Get rewarded.**

Every athlete-facing ad sells this one promise and ends on it. Strava, Garmin and Nike already
show your personal bests for free, so "beat your limit" alone is not a reason to download us.
What only LIMITLINE does is what happens *after* you beat it:

1. **You get rewarded.** Beating your limit earns embers, and embers buy real gear in the shop.
2. **Brands back you.** Brands sponsor quests and you win their gear, the way pros get sponsored.
3. **The board is fair.** It ranks % beyond your *own* limit, so a beginner can beat a pro.

"Cross your limit" stays as the brand feel (the logo is a line being broken), but the ads lead
with the reward.

### How the three arcs fit

- **Product arc** (quests, rewards, fair board): the promise itself. It is in every athlete ad.
- **Sponsorship arc**: athletes only see it as "win gear from brands" (reel 05). The business pitch
  (reel 04) goes to brands through email and LinkedIn, never in the athlete feed.
- **Content arc**: athletes' own posts ("I did this quest and won this") are the proof. Repost
  them. They are the cheapest and most believable ads we will have.

From campaign to campaign, change the **hook**, not the promise.

## Waitlist first (Nov 26)

Until the app opens, every post points to the waitlist page (`/waitlist`, see SETUP.md). Put
`yourdomain/waitlist?ref=<reel>` in the bio and change the tag with each post, so the sign-ups
show which reel works. Reel 08 (badge vs gear) is the first one made for this: it ends on
"Train. Post. Get rewarded." and a "Join the waitlist" button.

## The reels

The videos are in [`reels/`](reels/).

| Reel | Hook | Role |
| --- | --- | --- |
| 05 Get sponsored | "Pros get sponsors. You get... nothing. Until now." | Lead ad. Biggest emotional hook |
| 06 Pays you back | "POV: your workouts start paying you back" | Looks like a real user's screen recording. Native to TikTok/Reels |
| 07 How to get gear | "How to get gear for working out: 3 steps" | Clearest explainer. Best for paid ads and retargeting |
| 02 Beginner beats a pro | "This beginner just beat a pro." | Proof of the fair board |
| 01 Cross the line | "What happens when you beat your own limit?" | Science hook, ends on embers and gear |
| 03 Ghost race | "I raced myself from last month." | Hook test only. Closest to what Strava already does |
| 04 For brands | "What if your ad was someone's personal best?" | Brands only: email and LinkedIn |

All athlete reels end on "Beat your limit. Get rewarded."

## Before posting

- **Link in bio** must open the app's sign-up page, and the app must be live.
- **Rewards must be real.** The reward ads only work if the shop has real items people can redeem.
  Stock the shop before launch, even if you fund the first items yourself.
- **"Get sponsored" is a hook, not a contract.** Reel 05 says right away what it means: brands
  sponsor quests and you win their gear. Keep that line in any edit, and don't promise
  sponsorship deals.
- **Sample brands**: MOXA TRAIL and HALDO are the app's sample sponsors, not real companies.
  Reels 05 and 06 say "Illustrative example" on screen. Swap in real partners (with their
  permission) as soon as they sign, and re-export.
- **Made-up athletes**: Maya, Leo and the riders in reels 02 and 04 are examples, and those
  reels say so on screen.
- **Embers and prices**: +20 embers for beating your limit follows the app's current rule (10 for
  a quest, doubled for a beat). The base amount is still a placeholder in `lib/rules/config.ts`.
  If you change it, re-export reels 05 and 06 to match.
- **Strava**: several reels say results are "checked with" or "synced from" Strava. Strava has
  brand rules for apps that use its data. Read them before running *paid* ads, and change the
  wording if needed.
- **Heart fact** (reel 01): "up to 20 litres a minute" is the peak figure usually quoted for
  well-trained athletes. Keep the "up to".

## Posting order (updated Dec 7)

The product changed on Nov 30: no leaderboards, no "beat your limit". Only reels **09** and **08**
say the current promise ("Train. Post. Get rewarded."). Reels 01, 02, 03, 05, 06 and 07 sell the old
idea; don't post them unless they're re-cut. Reel 04 (for brands) is still fine for LinkedIn and emails.

| When | Reel | Why |
| --- | --- | --- |
| Day before launch | 08 Badge vs gear | So the profile isn't empty when the first visitors land |
| Launch day | 09 Pays you back (voiced) | The main ad. Pin it to the top of the profile |
| Day 3 | 09 again as a Trial reel with a new hook, or a re-cut of 07 | Test a second hook on non-followers |
| Day 7 | Boost the winner | Put money behind whichever brought the most waitlist sign-ups |
| Any time | 04 For brands | LinkedIn, and attached to every brand email |

Post as a Reel, not a feed video. Use `instagram/reel-09-cover.jpg` as 09's cover and each other reel's `cover.jpg`.

## Launch kit: reel 09

### Must be true before you post (don't skip)
- [ ] **The voice is in the video.** The version in `reels/09-pays-you-back-voice/` is music-only until `voice.mp3` is added and re-exported.
- [ ] **The waitlist is live and tested**: open the link on your phone, sign up, see "You're #N".
- [ ] **Bio link** is `https://YOUR-DOMAIN/waitlist?ref=reel09`, so you can count this reel's sign-ups.
- [ ] **Profile is set up**: picture, name, bio (`instagram/PROFILE.md`), and reel 08 posted the day before.
- [ ] **Your 10 athletes know it's coming** (message them the day before; see "First hour" below).

### Caption (the first line is all most people see, so it's the hook)
> Your 5 a.m. swim deserves more than kudos. 🏊🚴🏃
>
> LIMITLINE turns training into real gear. Do a quest, Strava checks it. Post it with us and your reward doubles. Brand quests with real prizes are coming.
>
> First athletes get in soon. Join the waitlist: link in bio 👆
>
> #triathlon #triathlete #triathlontraining #swimbikerun #brickrun

Keep it to 3 to 5 hashtags; Instagram now ranks by what the video is about, not hashtag count.

### Settings when posting
- **Cover**: `instagram/reel-09-cover.jpg` (check it in the grid preview; the text should sit in the middle).
- **Audio name**: rename "Original audio" to **LIMITLINE · Pays you back**, so it's findable if others reuse it.
- **Collaborator**: invite 1 or 2 of your named athletes as collaborators on the reel. It then shows on their profiles too. That's LIMITLINE's own mechanic, used on day one.
- **Topics/location**: add "Triathlon" as a topic if offered, and your city if your first athletes are local.
- **Captions**: the words are burned into the video, so leave auto-captions off (two sets of captions look messy).

### When to post
Tuesday to Thursday, **6 to 7 a.m. or 7 to 9 p.m. your time**. That's when triathletes are on their phones (before training or after).
Be free for the hour after you post.

### The first hour (this decides how far Instagram pushes it)
1. **Post a comment yourself** and pin it: "Which would you get paid for first: swim, bike or run? 👇"
2. **Share it to your Story with a link sticker** to the waitlist (`?ref=story09`). A Story link is one tap; the bio link is two.
3. **Message your 10 athletes** the link: ask each to watch it to the end, comment their answer, and share it to their Story.
4. **Reply to every comment** in the first hour, with a question back where you can.
5. Don't delete and repost if it starts slowly; that resets everything.

### After 48 hours, check
- **3-second hold** (Insights → Reel): above ~60% means the "5 a.m. swims" hook works. Below, re-cut the first 2 seconds.
- **Watched to the end**: if most drop before 9 s ("That's it"), the kudos part is too slow; trim it.
- **Sign-ups**: Supabase → Table Editor → waitlist, filter `ref` = `reel09` / `story09`. This is the number that matters.
- **Shares and saves**: sends to training partners mean the message lands.

### Honest-claim check (already true in the video)
- Shows #ad and "Sponsored" on the example post, as athletes will have to.
- Brand quest cards are generic ("Climb 1000 m"), with no real brand names.
- "Brands drop quests with real prizes" is a promise to keep: have at least one brand quest (even a free pilot) ready by the time the first athletes get in.
- "Strava checks it": read Strava's brand guidelines before you run *paid* ads with this wording.

## Captions to paste

**05 Get sponsored**
> Pros get sponsored for winning. On LIMITLINE brands sponsor quests, and you win their gear
> every time you beat your own limit. No pro contract needed. Link in bio.
> #running #triathlon #cycling #hiking #fitnessmotivation

**06 Pays you back**
> POV: your workouts start paying you back. Beat your limit, earn double embers, spend them on
> real gear. Run, ride, swim or hike. Link in bio.
> #runtok #fitness #running #cycling #gymtok

**07 How to get gear**
> How to get gear for working out: 1. pick a quest, 2. beat your limit, 3. get rewarded.
> That's it. Link in bio.
> #running #fitnesstips #cycling #swimming #hiking

**02 Beginner beats a pro**
> On every other app the fastest person wins. On LIMITLINE the board ranks how far you went past
> *your own* limit, so a beginner's +6% beats a pro's +0.5%. Beat your limit. Get rewarded.
> #beginnerrunner #couchto5k #running #triathlete

**01 Cross the line**
> Cross your limit once and your heart, lungs and muscles start to adapt. LIMITLINE rewards
> every run, ride, swim and hike that beats your own best. Earn embers, spend them on real gear.
> #running #triathlon #cycling #personalbest

**03 Ghost race**
> I raced myself from last month and won by 24 seconds. On LIMITLINE, beating your old self
> earns you real gear. Link in bio.
> #running #5k #runningmotivation #pb

**04 For brands** (LinkedIn or email)
> What if your ad was someone's personal best? Sponsor a quest on LIMITLINE: athletes push past
> their own limit to complete it, post about it, and win your gear. Get in touch to sponsor
> the first quests.

## Brand emails

Attach `reels/04-for-brands/limitline-for-brands.mp4`, or upload it and link to it. The athlete
reels are also useful here: reel 05 shows a brand exactly what their patch on an athlete looks like.

> Hi {name}, we're launching LIMITLINE, an app where endurance athletes get rewarded for beating
> their own limit. Brands sponsor quests, and athletes who complete them win the brand's gear and
> post about it. We'd love {brand} to sponsor one of the first quests. Here's a 19-second idea of
> how it works: {link}

## What to measure after 48 hours

- **3-second hold**: the share of viewers still watching after 3 s. This tells you if the hook works.
- **Average watch time / completion**: tells you if the story holds to the promise at the end.
- **Shares and saves**: tells you if people want to send it to a training partner.
- **Profile visits and link clicks**: tells you if it turns into sign-ups. This is the one that counts.

Make more ads in the style that wins on link clicks. A cheap variation is to keep the reel and
change only the hook, or swap the sport (a swim or hike version of 05 or 06).
