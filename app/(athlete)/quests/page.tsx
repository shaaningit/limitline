import Link from "next/link";
import { ViewTransition } from "react";
import { Reveal } from "@/components/motion";
import { BikeIcon, ChevronIcon, EmberIcon, FlameIcon, HikeIcon, RunIcon, SwimIcon } from "@/components/icons";
import { StravaConnectButton, StravaReturnMessage } from "@/components/strava-connect";
import { getBrandQuests, getMyQuests, getMyStrava, type BrandQuest, type MyEntry } from "@/lib/data/athlete";
import { requireAthlete } from "@/lib/data/session";
import { formatValue } from "@/lib/format";
import { BOARDS, EMBERS, QUESTS, QUEST_IDS, REJECT_REASONS, SPORT_LABELS, type RejectReason, type Sport } from "@/lib/rules/config";
import { stravaEnabled } from "@/lib/strava/config";
import { markSeen, tickChecklist } from "./actions";

const FOUNDER_STRAVA = process.env.NEXT_PUBLIC_FOUNDER_STRAVA_NAME ?? "the founder";

const SPORT_ICONS: Record<Sport, typeof RunIcon> = { run: RunIcon, bike: BikeIcon, swim: SwimIcon, hike: HikeIcon };

function questName(e: MyEntry, brands: Map<string, BrandQuest>): string {
  if (!e.brand_quest_id) return QUESTS[e.quest_id].label;
  const b = brands.get(e.brand_quest_id);
  return b ? `${b.brand} · ${b.title}` : `Brand quest · ${QUESTS[e.quest_id].label}`;
}

function statusLine(e: MyEntry, brands: Map<string, BrandQuest>): string {
  const name = questName(e, brands);
  if (e.status === "waiting") return `${name} · Waiting for check`;
  if (e.status === "rejected") return `${name} · ${REJECT_REASONS[e.reject_reason!]}`;
  return `${name} · Done · +${e.embers} embers`;
}

// What to show next to a finished quest: post it, in review, or posted.
function PostStatus({ e }: { e: MyEntry }) {
  if (e.status !== "verified") return null;
  const p = e.post;
  if (p?.status === "approved") return <span className="chip-post done">Posted · +{p.embers}</span>;
  if (p?.status === "waiting") return <span className="chip-post wait">Post in review</span>;
  return (
    <Link className="chip-post go" href={`/post/${e.id}`} transitionTypes={["nav-forward"]}>
      {p?.status === "rejected" ? "Fix post" : `Post it ×${EMBERS.postMultiplier}`}
    </Link>
  );
}

export default async function QuestsPage({ searchParams }: PageProps<"/quests">) {
  const { submitted, reason, strava: stravaReturn, tab } = await searchParams;
  const brandsTab = tab === "brands";
  const session = await requireAthlete();
  const { profile } = session;
  const [{ entries, streak, week, balance, unseen }, strava, brandQuests] = await Promise.all([
    getMyQuests(session),
    getMyStrava(session),
    getBrandQuests(session),
  ]);
  const brands = new Map(brandQuests.map((b) => [b.id, b]));
  const offerStrava = stravaEnabled() && !strava;
  const firstRunDone = profile.checklist_followed && profile.checklist_visibility && entries.length > 0;

  return (
    <>
      <Reveal />
      <h1 className="ltitle" style={{ marginTop: "var(--space-3)" }}>
        My quests
      </h1>

      {/* This week: streak, embers and the days you showed up, as one card with depth */}
      <section className="today tilt rv" data-tilt="6" aria-label="This week">
        <span className="today-orb" aria-hidden="true" />
        <div className="today-top">
          <span className="eyebrow">This week</span>
          <Link href="/quests/embers" className="muted small" transitionTypes={["nav-forward"]}>
            How embers work
          </Link>
        </div>
        <div className="today-main">
          <div>
            <span
              className={`today-big streak${streak.weeks > 0 ? "" : " cold"}`}
              aria-label={`${streak.weeks}-week streak${streak.weeks > 0 && !streak.activeThisWeek ? ", log an activity this week to keep it" : ""}`}
            >
              <FlameIcon size={30} />
              <span aria-hidden="true">{streak.weeks}</span>
            </span>
            <div className="today-label">{streak.weeks === 1 ? "week" : "weeks"} in a row</div>
          </div>
          <div>
            <Link
              className="today-big embers"
              href="/quests/embers"
              aria-label={`${balance} embers. How embers work`}
              transitionTypes={["nav-forward"]}
            >
              <EmberIcon size={30} />
              <span aria-hidden="true">{balance}</span>
            </Link>
            <div className="today-label">embers to spend</div>
          </div>
        </div>
        <div className="week-days" aria-label={`Activities on ${week.activeDays.length} of 7 days this week`}>
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <span key={i} className={`${week.activeDays.includes(i) ? "done" : ""} ${i === week.today ? "today-mark" : ""}`}>
              <i />
              {d}
            </span>
          ))}
        </div>
      </section>

      {streak.weeks > 0 && !streak.activeThisWeek && (
        <p className="nudge rv" role="status">
          <FlameIcon size={20} /> Keep your {streak.weeks}-week streak: log one activity before Sunday ends.
        </p>
      )}

      <SubmittedMessage submitted={submitted} reason={reason} offerStrava={offerStrava} />
      <StravaReturnMessage status={stravaReturn} />

      {/* Instant checks: shown until the athlete connects Strava */}
      {offerStrava && (
        <section className="result-card" aria-labelledby="strava-offer">
          <h2 id="strava-offer" style={{ marginTop: 0 }}>
            Get results in seconds
          </h2>
          <p className="muted">Connect Strava once and every link you paste is checked straight away, instead of waiting for the founder.</p>
          <StravaConnectButton next="/quests" />
        </section>
      )}

      {/* First run (7A): above everything else until done */}
      {!firstRunDone && (
        <section aria-labelledby="first-run">
          <h2 id="first-run">Get set up</h2>
          <ol className="rows checklist">
            <li>
              <ChecklistStep
                done={profile.checklist_followed}
                step="checklist_followed"
                text={`Follow ${FOUNDER_STRAVA} on Strava`}
              />
            </li>
            <li>
              <ChecklistStep
                done={profile.checklist_visibility}
                step="checklist_visibility"
                text="Set your Strava activity visibility to Followers (Strava → Settings → Privacy Controls)"
              />
            </li>
            <li>{entries.length > 0 ? "✓ " : ""}Pick a quest below and paste your first link</li>
          </ol>
        </section>
      )}

      {/* New results (5A), each card until seen */}
      {unseen.map((e) => (
        <ResultCard key={e.id} entry={e} name={questName(e, brands)} />
      ))}

      {/* Two kinds of quests (Nov 30): LIMITLINE's own, and quests brands sponsor. */}
      <nav className="quest-tabs" aria-label="Quest type">
        <Link href="/quests" aria-current={brandsTab ? undefined : "page"} scroll={false} transitionTypes={["tab-prev"]}>
          LIMITLINE <span className="count">{QUEST_IDS.length}</span>
        </Link>
        <Link href="/quests?tab=brands" aria-current={brandsTab ? "page" : undefined} scroll={false} transitionTypes={["tab-next"]}>
          Brands <span className="count">{brandQuests.length}</span>
          {brandQuests.length > 0 && <span className="live-dot" aria-label="live" />}
        </Link>
      </nav>

      {brandsTab ? (
        <BrandQuestList quests={brandQuests} />
      ) : (
        BOARDS.map((sport) => {
          const group = QUEST_IDS.filter((q) => QUESTS[q].sport === sport);
          return (
            <section key={sport} aria-labelledby={`quests-${sport}`}>
              <h2 id={`quests-${sport}`} className="rv">
                {SPORT_LABELS[sport]} <span className="muted small">{group.length} quests</span>
              </h2>
              <ul className="quest-cards">
                {group.map((questId) => {
                  const quest = QUESTS[questId];
                  const Icon = SPORT_ICONS[quest.sport];
                  const done = entries.filter((e) => e.quest_id === questId && e.status === "verified").length;
                  return (
                    <li key={questId} className="rv">
                      <Link href={`/quests/${questId}`} className="tilt" data-tilt="4" transitionTypes={["nav-forward"]}>
                        <span className={`sport-badge ${quest.sport}`}>
                          <Icon size={26} />
                        </span>
                        <span className="quest-text">
                          <ViewTransition name={`quest-${questId}`} share="morph" default="none">
                            <span className="quest-name">{quest.label}</span>
                          </ViewTransition>
                          <span className="muted small">
                            <span className="ok">+{EMBERS.base}</span> · ×{EMBERS.postMultiplier} when posted
                            {done > 0 ? ` · done ${done}×` : ""}
                          </span>
                        </span>
                        <ChevronIcon className="go" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      )}

      <section aria-labelledby="results">
        <h2 id="results">Your activities</h2>
        {entries.length === 0 ? (
          <p className="muted">No activities yet. Pick a quest above, do it, and paste your Strava link.</p>
        ) : (
          <ul className="rows">
            {entries.slice(0, 20).map((e) => (
              <li key={e.id}>
                <span>{statusLine(e, brands)}</span>
                <PostStatus e={e} />
              </li>
            ))}
          </ul>
        )}
      </section>

    </>
  );
}

// What happened to the link just pasted (?submitted=verified|rejected|founder|skipped).
function SubmittedMessage({
  submitted,
  reason,
  offerStrava,
}: {
  submitted: string | string[] | undefined;
  reason: string | string[] | undefined;
  offerStrava: boolean;
}) {
  let text: string | null = null;
  let ok = true;
  if (submitted === "verified") text = "Checked with Strava. Your result is below.";
  if (submitted === "rejected") {
    ok = false;
    const why = typeof reason === "string" && reason in REJECT_REASONS ? REJECT_REASONS[reason as RejectReason] : null;
    text = `Checked with Strava: not approved${why ? `. ${why}` : ""}.`;
  }
  if (submitted === "founder") text = "Got it! This one needs a quick check by the founder. You'll get an email.";
  if (submitted === "skipped" || submitted === "1") {
    text = offerStrava ? "Got it! Waiting for check. Connect Strava below to get results in seconds." : "Got it! Waiting for check.";
  }
  if (!text) return null;
  return (
    <p role={ok ? "status" : "alert"} className="result-card" style={{ padding: "var(--space-2)" }}>
      {ok ? <span className="ok">✓ </span> : <span className="error">✕ </span>}
      {text}
    </p>
  );
}

function ChecklistStep({ done, step, text }: { done: boolean; step: string; text: string }) {
  if (done) return <span>✓ {text}</span>;
  return (
    <form action={tickChecklist} style={{ display: "flex", gap: "var(--space-1)", alignItems: "center", width: "100%" }}>
      <input type="hidden" name="step" value={step} />
      <span style={{ flex: 1 }}>{text}</span>
      <button className="button" type="submit">
        Done
      </button>
    </form>
  );
}

function ResultCard({ entry, name }: { entry: MyEntry; name: string }) {
  const bonus = Number(entry.embers) * (EMBERS.postMultiplier - 1);
  return (
    <section className="result-card tilt rv" data-tilt="5" aria-label={`Quest done: ${name}`}>
      <p className="muted small" style={{ margin: 0 }}>
        {name}
        {entry.value !== null ? ` · ${formatValue(entry.quest_id, Number(entry.value))}` : ""}
      </p>
      <p className="hero-number" style={{ margin: "var(--space-1) 0" }}>
        +{entry.embers}
      </p>
      <p>
        Quest done. {entry.post ? "" : <>Post it on Instagram for <span className="ok">+{bonus} more</span>.</>}
      </p>
      <div style={{ display: "flex", gap: "var(--space-1)", flexWrap: "wrap", alignItems: "center" }}>
        {!entry.post && (
          <Link className="button button-primary" href={`/post/${entry.id}`} transitionTypes={["nav-forward"]}>
            Post it
          </Link>
        )}
        <form action={markSeen}>
          <input type="hidden" name="id" value={entry.id} />
          <button className="button" type="submit">
            Got it
          </button>
        </form>
      </div>
    </section>
  );
}

// Brand quests tab: what's live, or a note that the first brands are on the way.
function BrandQuestList({ quests }: { quests: BrandQuest[] }) {
  if (quests.length === 0) {
    return (
      <section className="brand-empty rv" aria-label="Brand quests">
        <p className="eyebrow">Brand quests</p>
        <p className="brand-empty-title">The first brands are joining soon.</p>
        <p className="muted">
          Brands will post quests here with real prizes. Do the quest, post it with the brand as a collaborator, and win their
          gear. Until then, every LIMITLINE quest earns embers for the shop.
        </p>
      </section>
    );
  }
  return (
    <ul className="brand-cards">
      {quests.map((b) => {
        const quest = QUESTS[b.quest_id];
        const Icon = SPORT_ICONS[quest.sport];
        const ends = new Date(b.ends_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
        return (
          <li key={b.id} className="rv">
            <Link href={`/quests/brand/${b.id}`} className="tilt" data-tilt="4" transitionTypes={["nav-forward"]}>
              <span className="brand-top">
                <span className="eyebrow">{b.brand} presents</span>
                <span className="muted small">ends {ends}</span>
              </span>
              <ViewTransition name={`brand-${b.id}`} share="morph" default="none">
                <span className="brand-title">{b.title}</span>
              </ViewTransition>
              <span className="brand-meta">
                <span className={`sport-badge ${quest.sport} small`}>
                  <Icon size={18} />
                </span>
                <span className="muted small">{quest.label}</span>
                {b.city && <span className="muted small">· {b.city}</span>}
                {b.prize && <span className="brand-prize">Prize: {b.prize}</span>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
