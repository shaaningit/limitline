import Link from "next/link";
import { ViewTransition } from "react";
import { Reveal } from "@/components/motion";
import { notFound } from "next/navigation";
import { StravaConnectButton, StravaReturnMessage } from "@/components/strava-connect";
import { getMyStrava } from "@/lib/data/athlete";
import { requireAthlete } from "@/lib/data/session";
import { questRules } from "@/lib/rules";
import { EMBERS, QUESTS, QUEST_IDS, type QuestId } from "@/lib/rules/config";
import { stravaEnabled } from "@/lib/strava/config";
import { LinkForm } from "./link-form";

export function generateStaticParams() {
  return QUEST_IDS.map((questId) => ({ questId }));
}

// Quest first, then the link: the athlete opens a quest and pastes an activity for it.
export default async function QuestPage({ params, searchParams }: PageProps<"/quests/[questId]">) {
  const { questId: raw } = await params;
  const { strava: stravaReturn } = await searchParams;
  if (!QUEST_IDS.includes(raw as QuestId)) notFound();
  const questId = raw as QuestId;
  const quest = QUESTS[questId];
  const rules = questRules(questId);

  const session = await requireAthlete();
  const strava = await getMyStrava(session);
  const enabled = stravaEnabled();

  return (
    <>
      <Reveal />
      <p style={{ margin: "var(--space-2) 0 0" }}>
        <Link href="/quests" className="muted small" transitionTypes={["nav-back"]}>
          ← My quests
        </Link>
      </p>
      <ViewTransition name={`quest-${questId}`} share="morph" default="none">
        <h1 className="ltitle">{quest.label}</h1>
      </ViewTransition>
      <p className="reward-line">
        <span className="ok">+{EMBERS.base} embers</span> when it&apos;s checked ·{" "}
        <span className="ok">×{EMBERS.postMultiplier}</span> when you post it
      </p>

      <h2>What counts</h2>
      <ul className="rule-list">
        <li>{rules.counts}</li>
        <li>{rules.timedOn}</li>
        <li>{rules.rejected}</li>
        <li>Recorded after you signed up, with a watch or phone (not typed in), visible to Everyone or Followers on Strava.</li>
      </ul>

      <StravaReturnMessage status={stravaReturn} />
      <LinkForm questId={questId} instant={enabled && Boolean(strava)} />

      {enabled && strava && (
        <p className="muted small" style={{ marginTop: "var(--space-2)" }}>
          Checked with your Strava in seconds. Unusual results get a quick look from the founder. Powered by Strava.
        </p>
      )}
      {enabled && !strava && (
        <div style={{ marginTop: "var(--space-3)" }}>
          <p className="muted small">Without Strava connected, the founder checks your link by hand. Connect it for results in seconds.</p>
          <StravaConnectButton next={`/quests/${questId}`} />
        </div>
      )}
    </>
  );
}
