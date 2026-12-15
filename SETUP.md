# Taking LIMITLINE live

The app is built. These steps connect it to the services it runs on. Do them in order; each takes a few minutes. Nothing here needs code.

You'll end with: a Supabase project (the database and logins), a verified email domain in Resend (login and result emails), and the app on Vercel at your domain.

## Fastest: only the waitlist live (~15 min)

Do this first if you just need a working sign-up link for the Instagram bio.

1. **Supabase:** sign up at [supabase.com](https://supabase.com) and create a project (any name, closest region, save the password).
   Open **SQL Editor → New query**, paste all of `supabase/setup-all.sql`, press **Run**. It should say "Success. No rows returned".
   Then **Project Settings → API**: copy the **Project URL** and the **publishable key** (`sb_publishable_...`).
2. **Vercel:** sign up at [vercel.com](https://vercel.com) with GitHub, **Add New → Project**, import `limitline`.
   Under **Environment Variables** add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` with those two values. Click **Deploy**.
3. **Your link:** `https://<your-project>.vercel.app/waitlist?ref=ig`. Put it in the bio. Sign up once yourself to test it: you should see "You're #1".
4. **See who joined:** Supabase → **Table Editor → waitlist** (email, sport, Instagram, which link they came from, when).

Everything else below (logins, Strava, emails, your domain) can come later; the waitlist keeps working while you do it.

## 1. Supabase: database and logins (~10 min)

1. Sign up at [supabase.com](https://supabase.com) and create a project. Pick the region closest to your athletes. Save the database password somewhere safe.
2. **Create the tables.** Open **SQL Editor → New query**, paste all of `supabase/setup-all.sql`, and press **Run** (once). That one file holds every migration below, in order. If you prefer, paste and run each file in `supabase/migrations/` instead, oldest first:
   1. `20261031000000_init.sql`
   2. `20261031000100_founder_save.sql`
   3. `20261031000200_profile_email.sql`
   4. `20261101000000_strava.sql`
   5. `20261103000000_more_quests.sql`
   6. `20261125000000_waitlist.sql`
   7. `20261130000000_posts_and_brand_quests.sql` (posts that double embers, and brand quests)
   8. `20261215000000_brand_quest_templates.sql` (brands request quests from ready-made templates)

   Never run anything from `supabase/tests/`. Those files are only for local tests.
3. **Copy the keys.** In **Project Settings → API**, note the **Project URL** and the **publishable key**. You'll paste them into Vercel in step 3. If you'll use automatic Strava checking (below), also copy the **secret key** (`sb_secret_...`). It's secret: paste it only into Vercel, never into the app's code or a chat.
4. **Make logins invite-only.** In **Authentication → Sign In / Providers**, keep **Email** on and turn off **Allow new users to sign up**. Only people you add can log in, so boards stay members-only.
5. **Make the login link work in any browser** (this prevents the stuck-in-the-mail-app problem from D23). In **Authentication → Email Templates**, change the link in both **Magic Link** and **Confirm signup** to:

   ```html
   <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email">Log in to LIMITLINE</a>
   ```
6. **Allow your web address.** In **Authentication → URL Configuration**, set **Site URL** to `https://YOUR-DOMAIN` and add `https://YOUR-DOMAIN/auth/confirm` and `https://YOUR-DOMAIN/auth/callback` under **Redirect URLs**.
7. **Add yourself first.** In **Authentication → Users → Add user → Create new user**, enter your email and tick **Auto confirm**. Log in to the app once (after step 3), complete the welcome step, then in **SQL Editor** run, with your email:

   ```sql
   update public.profiles set is_founder = true
   where id = (select id from auth.users where email = 'you@example.com');
   ```

   This is the only way to become the founder. Nobody can do it from the app.
8. **Add each pilot athlete** the same way (**Add user**, Auto confirm). They log in with their email and pick their board name.

### Google login (optional, ~15 min, free)

Athletes tap **Continue with Google** instead of waiting for an email. It still only lets in people you added: their Google account's email must match the email you added in step 8.

1. Go to [console.cloud.google.com](https://console.cloud.google.com), create a project called LIMITLINE.
2. **APIs & Services → OAuth consent screen:** choose **External**, app name LIMITLINE, your support email, and add your domain under authorized domains. Publish the app (no Google review is needed for basic email login).
3. **APIs & Services → Credentials → Create credentials → OAuth client ID:** type **Web application**. Under **Authorized redirect URIs**, paste the **Callback URL** shown in Supabase at **Authentication → Sign In / Providers → Google** (it looks like `https://YOUR-PROJECT.supabase.co/auth/v1/callback`).
4. Copy the **Client ID** and **Client secret** into that Supabase Google page and turn Google on. The client secret is secret: paste it only into Supabase.
5. In Vercel, set `NEXT_PUBLIC_LOGIN_GOOGLE=on` and redeploy. The Google button appears on the landing screen.

### Phone login (optional, ~20 min, costs per text)

Athletes get a 6-digit code by text. Each text costs a few cents, depending on the country, paid to the SMS company.

1. Sign up with an SMS company Supabase supports (Twilio is the most common) and get its account ID, auth token and a sending number or Messaging Service.
2. In Supabase **Authentication → Sign In / Providers → Phone**, turn it on, pick the SMS company and paste its details. The auth token is secret: paste it only into Supabase.
3. In Vercel, set `NEXT_PUBLIC_LOGIN_PHONE=on` and redeploy. The phone button appears on the landing screen, and **Profile** gets a "Log in with your phone" section.
4. Athletes log in once with email or Google, then add their number in **Profile** (they confirm it with a texted code). After that, the phone button works for them. Phone login never creates new accounts.

### Strava: automatic checking (~20 min, free)

Athletes tap **Connect with Strava** once. After that, every link they paste is checked against Strava's own numbers in seconds: their account, the date, the sport, outdoor or not, the distance, and the time (fastest 5 km / 10 km for runs, best 20-minute power for rides, fastest 400 m / 1500 m for pool swims). Jumps of more than 10% beyond an athlete's limit, and anything unclear, still come to you in **Admin** with the numbers already filled in. Athletes who don't connect keep the old way: you check their link by hand.

1. Log in to Strava and go to [strava.com/settings/api](https://www.strava.com/settings/api). Create an app:
   - **Application name:** LIMITLINE. **Category:** Training. **Website:** `https://YOUR-DOMAIN`.
   - **Authorization Callback Domain:** `YOUR-DOMAIN` (just the domain, no `https://`). For testing on your own computer you can use `localhost`.
   - Upload the LIMITLINE icon (`app/icon.svg` as a PNG).
2. Copy the **Client ID** (a number) and the **Client Secret**. The secret is secret: paste it only into Vercel.
3. In Vercel, set `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` and `SUPABASE_SECRET_KEY` (from step 3 above), then redeploy. The **Connect with Strava** buttons appear in My quests, on each quest and in Profile.
4. **Go past 1 athlete.** A new Strava app can connect only its owner (you) at first. Connect yourself and try a few of your own activities. Then fill in Strava's developer program form (linked from your API settings page) to ask for more athletes; they review apps by hand, so allow a week or two [estimated]. Until then, other athletes' links simply wait for your check as before.
5. **Ask Strava about the boards** in that same form: LIMITLINE shows each athlete's "% beyond their own limit" (not their times or routes) to the other pilot athletes. Strava's Nov 2024 terms limit showing a person's Strava data to other people, so get their answer in writing before relying on it.

## 2. Resend: email from your domain (~30 min, D1)

1. Buy your domain (for example `limitline.app`) from any registrar.
2. Sign up at [resend.com](https://resend.com). In **Domains**, add your domain and add the DNS records it shows at your registrar. Wait until it says **Verified**.
3. Create an **API key** with sending access. This one is secret.
4. Connect it to Supabase so login emails come from your domain: in Supabase **Authentication → Emails → SMTP Settings**, turn on custom SMTP with host `smtp.resend.com`, port `465`, username `resend`, and your Resend API key as the password. Set the sender to `hello@YOUR-DOMAIN`. Supabase's built-in email only sends about 2 an hour, which isn't enough for the pilot.

Free plan limits: 100 emails a day, 3,000 a month. That's plenty for 10 athletes.

## 3. Vercel: put the app online (~10 min)

1. Sign up at [vercel.com](https://vercel.com) with your GitHub account, then **Add New → Project** and import `shaaningit/limitline`.
2. Under **Environment Variables**, add every name from `.env.example` with your real values. `RESEND_API_KEY`, `SUPABASE_SECRET_KEY` and `STRAVA_CLIENT_SECRET` are secret; the rest are settings. Leave the Strava ones empty until you've done the Strava steps above. Leave `NEXT_PUBLIC_LOGIN_GOOGLE` and `NEXT_PUBLIC_LOGIN_PHONE` empty until you've done their optional steps above. Set `PILOT_TIME_ZONE` to your city's zone, for example `Europe/London` or `Asia/Kolkata`.
3. Deploy. Then, in **Settings → Domains**, add your domain and follow the DNS steps.
4. From now on, every push to `main` redeploys automatically.

## 4. Before the pilot (by Fri Nov 13, the launch check)

- [ ] Log in on an iPhone (Mail app), with Gmail, and on Android, by tapping the email link (D23 test).
- [ ] If Strava is on: connect your own Strava, paste one of your runs on the 5 km quest (approved in seconds), a 5 km run on the 10 km quest (rejected), and a ride on a run quest (rejected).
- [ ] If they're on: log in with Google and with your phone, and check that a Google account or phone number you didn't add is turned away.
- [ ] Add a test athlete. Paste a link, check it in **Admin**, and confirm the result email arrives and the board updates. This is the Nov 13 go/no-go check.
- [ ] Enter seed limits for each athlete in **Admin → Athletes & seeds** (their best from the last 8 weeks, plus how many efforts you saw).
- [ ] Set the embers amount in `lib/rules/config.ts` (`EMBERS.base`, currently a placeholder of 10) if you want a different number, and add shop items in **Admin → Shop**.

## Waitlist page for the Instagram bio (Nov 25)

`/waitlist` is a public sign-up page: no login, works before the app opens. People pick
athlete or brand, leave their email (Instagram and sport optional), and see their place in line.

1. **Database:** the migration `supabase/migrations/20261125000000_waitlist.sql` creates the
   `waitlist` table. Run it like the others (step 1). Visitors can only join through the
   `join_waitlist` function; nobody but the founder can read the list.
2. **Online:** it goes live with the rest of the app on Vercel (step 3). Supabase steps 1 and
   Vercel step 3 are enough; Resend and Strava aren't needed for the waitlist.
3. **Bio link:** `https://<your-domain>/waitlist`. To see which reel brought people, add a tag:
   `/waitlist?ref=reel05` (letters, numbers, - and _). It's saved with each sign-up.
4. **See who joined:** Supabase dashboard, Table editor, `waitlist`. Sort by `seq` for the order
   people joined, or export it as CSV.

## Posts and brand quests (Nov 30)

The app is now "do a quest, post it, get rewarded":

- **Posts.** After a quest is checked, the athlete gets a "Post it" page: post a photo or Reel with
  your Instagram account as a collaborator, add #ad, paste the link. In **Admin → Posts**, open
  each post, check it's public, theirs, shows the quest and has the Collab, accept the Collab
  invite on Instagram, then **Approve** (the quest's embers again) or **Reject** with a reason.
- **Your Instagram handle.** Set `NEXT_PUBLIC_INSTAGRAM_HANDLE` in Vercel to your account name
  without the @ (it defaults to `limitline`). The app tells athletes to invite that account.
- **Brand quests.** Only after a brand agrees in writing: **Admin → Brand quests**, fill in the
  brand, its Instagram (for the Collab), the title, which activity counts, what to post, the prize
  and the last day. It appears on the Brands tab straight away. **Close** hides it. The brand picks
  prize winners from the posts; record and hand those over yourself for now.
- **Brands request their own quests (Dec 15).** Send brands to `/brands` (no login needed). They
  pick one of the ready-made quests in `lib/rules/templates.ts`, set the prize, how many winners,
  an optional coupon and the dates, and send it. You get an email if `NEXT_PUBLIC_FOUNDER_EMAIL`
  and email sending are set up; either way it waits under **Admin → Brand quests → Requests from
  brands** with the brand's email and coupon code (only you can see those two). Agree the fee and
  collect it, then **Approve** (it goes live on the Brands tab from its start date) or **Reject**.
  Nothing a brand sends reaches athletes until you approve it. Quests where the post itself is the
  proof (like "Run a 42K in a suit") can be requested and approved, but athletes won't see them
  until the next update adds post-only proof.
- **Embers** are set in `lib/rules/config.ts` (`EMBERS.base` per finished quest, doubled by an
  approved post). The amount is still a placeholder.

## Running it on your own computer (optional)

```bash
npm install
```

```bash
cp .env.example .env.local
```

Fill in `.env.local`, then:

```bash
npm run dev
```

Checks:

```bash
npm test
```

```bash
npm run test:db
```

`npm run test:db` needs PostgreSQL 16 installed locally.
