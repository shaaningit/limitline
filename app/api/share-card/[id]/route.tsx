import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getSession } from "@/lib/data/session";
import { formatValue } from "@/lib/format";
import { QUESTS, type QuestId } from "@/lib/rules/config";

const font = readFile(join(process.cwd(), "assets/fonts/BarlowCondensed-SemiBold.ttf"));

const VOLT = "#CEFF00";
const GROUND = "#0C0C0C";

// Story-sized "Quest done" image for any finished quest (Nov 30), made to be posted: the
// "Post it" step suggests it. Only the athlete's own result (re-review #8); first name only if
// they opted in (15A). No embers.
export async function GET(_request: Request, ctx: RouteContext<"/api/share-card/[id]">) {
  const { id } = await ctx.params;
  const session = await getSession();
  if (!session?.profile) return new Response("Not found", { status: 404 });

  const { data } = await session.supabase
    .from("entries")
    .select("quest_id, value, status, brand_quests(brand, title)")
    .eq("id", id)
    .eq("athlete_id", session.userId)
    .maybeSingle();
  const entry = data as unknown as { quest_id: QuestId; value: number | null; status: string; brand_quests: { brand: string; title: string } | null } | null;
  if (!entry || entry.status !== "verified") return new Response("Not found", { status: 404 });

  const quest = QUESTS[entry.quest_id];
  const title = entry.brand_quests?.title ?? quest.label;
  const value = entry.value === null ? null : formatValue(entry.quest_id, Number(entry.value));
  const name = session.profile.show_name_on_share ? session.profile.display_name.split(" ")[0] : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 96,
          background: `radial-gradient(circle at 50% 30%, #1E2606 0%, ${GROUND} 60%)`,
          color: "#F2F2EE",
          fontFamily: "Barlow Condensed",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width="110" height="110" viewBox="0 0 200 200">
            <polygon fill={VOLT} points="78,30 114,30 90,134 156,134 148,170 42,170" />
            <rect x="28" y="58" width="92" height="8" fill="#151a06" />
            <rect x="28" y="80" width="92" height="8" fill="#151a06" />
            <rect x="28" y="102" width="92" height="8" fill="#151a06" />
            <rect x="20" y="58" width="22" height="8" rx="4" fill={VOLT} />
            <rect x="10" y="80" width="26" height="8" rx="4" fill={VOLT} />
            <rect x="4" y="102" width="22" height="8" rx="4" fill={VOLT} />
          </svg>
          <div style={{ display: "flex", fontSize: 60, letterSpacing: 8 }}>LIMITLINE</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 64, letterSpacing: 6, color: VOLT }}>QUEST DONE</div>
          <div style={{ display: "flex", fontSize: 170, lineHeight: 1, marginTop: 16 }}>{title}</div>
          {value && <div style={{ display: "flex", fontSize: 200, lineHeight: 1, marginTop: 24, color: VOLT }}>{value}</div>}
          {entry.brand_quests && (
            <div style={{ display: "flex", fontSize: 60, marginTop: 24, color: "#A6A6A0" }}>{`${entry.brand_quests.brand} quest`}</div>
          )}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 52, color: "#A6A6A0" }}>
          <div style={{ display: "flex" }}>{name ?? " "}</div>
          <div style={{ display: "flex" }}>Train. Post. Get rewarded.</div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1920,
      fonts: [{ name: "Barlow Condensed", data: await font, weight: 600, style: "normal" }],
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
