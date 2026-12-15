# LIMITLINE design system

The look of the app, as one set of values every screen uses. Written from the approved design decisions 9A, 10A and 13A, with the color amended on Nov 1 (volt on matte black replaces the gold of 9A/11A), in `docs/designs/limitline-mvp.md`. Change a value here first, then in `app/globals.css`.

## Use scene

Athletes open LIMITLINE right after a run, ride or swim, on a phone held in one hand. The brand is **volt on matte black** (founder's call, locked Nov 1): every screen is dark and flat, and volt is the one accent. Volt on matte black is ~16:1 contrast, so it stays readable even in daylight.

## Logo

**Sprint** (Nov 20, the founder's pick; replaced the Nov 4 break-out mark on Nov 30): an italic volt L with three speed slits cut through its stem and three dashes trailing behind it. It sits beside the wordmark LIMITLINE, set in Archivo Expanded (125% width) ExtraBold with 0.04em tracking, in off-white. The mark lives in `components/logo.tsx` (`SprintMark`), `app/icon.svg`, the share card (`app/api/share-card`) and the end of the opening film (`lib/intro/story.ts`). The source file is `marketing/brand/limitline-sprint-mark.svg`.

## Color

Dark only, matte. Glow is reserved for volt: the main button, the progress line, and the athlete in the opening graphic. One accent, volt, used for the main button, the embers chip, badges, the +% hero number and the active tab. Text on a volt fill is always matte black.

| Token | Value | Use |
|---|---|---|
| `--ground` | `#0C0C0C` | Page background (matte black) |
| `--surface` | `#141414` | Inputs; cards use a #161616 to #111111 gradient |
| `--line` / `--line-strong` | 8% / 14% white | Hairline dividers and borders |
| `--ink` | `#F4F4F0` | Body text, headings, the wordmark |
| `--ink-muted` | `#9A9A94` | Secondary text (~7:1 on ground) |
| `--volt` | `#CEFF00` | Accent: fills, the +% number, active tab, focus ring |
| `--on-volt` | `#121212` | Text on volt fills |
| `--danger` | `#FF6B6B` | Errors and rejected results |
| `--link-visited` | `#E2FF80` | Visited links |

The share image uses the same colors: matte black ground, volt wordmark and +%.

## Feel (founder, Nov 4: "premium, not childish")

Premium sports product, not a kids' game; it keeps the game mechanics (streak, embers, progress, ranks) but dresses them quietly.
- **Buttons:** slim (52px), 14px corners, sentence case, no bottom edge. Volt for the one main action (an inner highlight and a soft volt glow); glass (4.5% white) with a hairline border for the rest; white for Google. Pressing scales to 98.5%. No capitals, no bounce.
- **Surfaces:** hairline borders (8% white), a faint top-to-bottom gradient on cards, no drop shadows. The sport tile is a tinted volt square with a volt hairline, not a solid volt circle.
- **Stats:** streak flame and embers as glass pills. Progress is a 4px volt line with a faint glow.
- **Bottom bar:** glass, icons only, the active tab marked by a small volt dot. Profile is the athlete's photo or a silhouette.
- **Quests:** LIMITLINE and Brands tabs (a volt pill marks the open one); brand quest cards carry a soft volt glow and the prize as a pill. "Post it" chips on finished quests: volt to post, outlined while in review, tinted once posted.
- **Opening screen:** the six-chapter film below; its last chapter is the way in: the wordmark, "Train. Post. Get rewarded.", Google first, then Phone and Email side by side.
- **The opening film (Nov 5, replaces the single march graphic):** a six-chapter story you scroll through, scrubbed by scroll with a little inertia and snapping per chapter (`lib/intro/story.ts`, `components/landing-film.tsx`): I Fire (a campfire, two ancestors, embers rising and turning volt), II Rise (the march from all fours to upright), III Endurance (a runner with a motion trail), IV Stillness (layered mountains rise, a lone figure on the summit against the sunrise, "What stands in the way becomes the way." Marcus Aurelius, Meditations), V The line (the athlete breaks the limit line in a burst of sparks), VI You (the Sprint mark builds itself; the way in). Chapter text fades, slides and un-blurs with the scene; dots on the right show the chapter; Skip jumps to the end.
- **Depth and motion in the app (Nov 5):** a drifting ambient light behind everything that moves slower than the content (parallax); big page titles that shrink away as the header turns to glass; cards that spring into place as they scroll into view (staggered); cards that tilt in 3D toward your finger with a light sheen; a rubber-band stretch when you pull past the top; a tab indicator that springs between tabs; the "This week" card (streak, embers, the days you showed up). `components/motion.tsx` applies it through classes (`.rv`, `.tilt`, `.ltitle`), so pages opt in without code. All of it is off under reduced motion.
- **One celebration:** a new +% result scales in (0.5 s). Off under reduced motion.

## Type

- **Display, numbers and wordmark:** Archivo (variable width). Headings at 112% width Bold; big numbers ExtraBold with tabular digits; the wordmark at 125% width. Wide and athletic without shouting.
- **Text and buttons:** Manrope, 500 to 800: clean and modern (replaced Nunito on Nov 4, which read as childish).
- **Labels:** 11px, 700, uppercase, 0.14 to 0.18em tracking, muted.
- Body text is at least 15-16px.

| Token | Size | Use |
|---|---|---|
| `--text-hero` | 56px | +% beyond your limit |
| `--text-h1` | 30px | Page titles |
| `--text-h2` | 18px | Section titles |
| `--text-body` | 16px | Everything else |
| `--text-small` | 14px | Hints and secondary lines |

## Space, shape, motion

- Spacing on an 8px grid: `--space-1` 8px, `--space-2` 16px, `--space-3` 24px, `--space-4` 32px, `--space-6` 48px. A heading has more space above it than below it.
- Corners: `--radius` 14px for buttons and inputs, 18-20px for cards, fully round for pills.
- Motion (founder, Dec 15: "the most banger UI/UX, animations and transitions, even the tap gestures"). Every new screen and control must feel alive to the touch. This replaces the earlier "motion is quiet" rule:
  - **Taps:** everything tappable sinks while pressed and springs back past its size on release; a volt ring opens where the finger lands; buttons, tabs and cards give a haptic tick (Android vibrate; iPhone iOS 18+ via the system switch). One listener does this app-wide: `components/tap.tsx`. Tune how far a control sinks with `--press`.
  - **Pages:** links say which way they go with `transitionTypes`: `nav-forward` (deeper), `nav-back`, `tab-next`, `tab-prev`. The page slides that way; the top bar and bottom nav stay still. A card's title that reappears as the next page's heading shares a `<ViewTransition name>` so it flies across. New links must carry a type.
  - **Scroll and touch depth** (Nov 5): reveal on scroll (`.rv`), tilt toward the finger (`.tilt`), rubber-band pull, collapsing title (`components/motion.tsx`).
  - Springs, not linear easing (`--spring`, `--glide`). Old content leaves fast (~0.14 s), new content arrives gently (~0.45 s).
  - Everything is off under `prefers-reduced-motion`.

## Browser details

- Focus ring: 3px `--volt` outline with a 2px offset, on every interactive element.
- Text selection: `--volt` background, `--on-volt` text.
- Links are underlined, with visited links in `--link-visited`.

## Layout and accessibility (12A, 13A)

- Athlete screens are phone-first from 360px wide: one column with the icon-only bottom bar (left to right: Quests, Shop, Profile photo; the Board tab was removed on Nov 30). Wider screens stay centered, capped at 480px.
- Admin is laptop-first: queue on the left, entry form on the right. Below 768px it becomes one column.
- Tap targets are at least 44×44px.
- Every field has a visible label above it. Placeholder text is never the only label.
- Pages use header, main and nav landmarks.
- Results are read to screen readers in full words, e.g. "3.4 percent beyond your limit, double embers".
