import Link from "next/link";
import { notFound } from "next/navigation";
import { Reveal } from "@/components/motion";
import { StravaConnectButton, StravaReturnMessage } from "@/components/strava-connect";
import { getBrandQuest, getMyStrava } from "@/lib/data/athlete";
import { requireAthlete } from "@/lib/data/session";
import { questRules } from "@/lib/rules";
import { EMBERS, QUESTS } from "@/lib/rules/config";
import { stravaEnabled } from "@/lib/strava/config";
import { LinkForm } from "../../[questId]/link-form";

const HANDLE = process.env.NEXT_PUBLIC_INSTAGRAM_HANDLE ?? "limitline";

// A brand quest (Nov 30): a normal quest type, so the same Strava check applies, plus the
// brand's brief and prize. Posting it with the brand as a collaborator is how you enter.
export default async function BrandQuestPage({ params, searchParams }: PageProps<"/quests/brand/[id]">) {
  const { id } = await params;
  const { strava: stravaReturn } = await searchParams;
  const session = await requireAthlete();
  const [bq, strava] = await Promise.all([getBrandQuest(session, id), getMyStrava(session)]);
  if (!bq) notFound();
  const rules = questRules(bq.quest_id);
  const open = bq.open;
  const enabled = stravaEnabled();
  const ends = new Date(bq.ends_at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

  return (
    <>
      <Reveal />
      <p style={{ margin: "var(--space-2) 0 0" }}>
        <Link href="/quests?tab=brands" className="muted small">
          ← Brand quests
        </Link>
      </p>
      <p className="eyebrow brand-eyebrow">{bq.brand} presents</p>
      <h1 className="ltitle">{bq.title}</h1>
      <p className="reward-line">
        {QUESTS[bq.quest_id].label} · <span className="ok">+{EMBERS.base} embers</span>, ×{EMBERS.postMultiplier} when you post it ·{" "}
        {open ? `ends ${ends}` : "ended"}
      </p>

      <section className="brand-brief" aria-label={`${bq.brand} brief`}>
        <p className="eyebrow">What {bq.brand} wants to see</p>
        <p>{bq.brief}</p>
        {bq.prize && (
          <p>
            <strong>Prize:</strong> {bq.prize}. {bq.brand} picks the winners from the posts.
          </p>
        )}
        <p className="muted small">
          To enter: finish the quest, then post it with @{HANDLE}
          {bq.brand_instagram ? ` and @${bq.brand_instagram}` : ""} as collaborators.
        </p>
      </section>

      <h2>What counts</h2>
      <ul className="rule-list">
        <li>{rules.counts}</li>
        <li>{rules.timedOn}</li>
        <li>{rules.rejected}</li>
        <li>Recorded after you signed up, with a watch or phone (not typed in), visible to Everyone or Followers on Strava.</li>
      </ul>

      {open ? (
        <>
          <StravaReturnMessage status={stravaReturn} />
          <LinkForm questId={bq.quest_id} brandQuestId={bq.id} instant={enabled && Boolean(strava)} />
          {enabled && !strava && (
            <div style={{ marginTop: "var(--space-3)" }}>
              <p className="muted small">Without Strava connected, the founder checks your link by hand. Connect it for results in seconds.</p>
              <StravaConnectButton next={`/quests/brand/${bq.id}`} />
            </div>
          )}
        </>
      ) : (
        <p className="muted">This brand quest has ended.</p>
      )}
    </>
  );
}
