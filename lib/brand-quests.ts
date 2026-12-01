// The founder's brand quest form (Nov 30). Pure, so it's unit-tested; the database re-checks
// the same limits (supabase/migrations/20261130000000_posts_and_brand_quests.sql).
import { QUEST_IDS, type QuestId } from "@/lib/rules/config";
import { zonedLocalToUtc } from "@/lib/time";
import { normalizeInstagram } from "@/lib/waitlist";

export interface BrandQuestInput {
  brand: string;
  brand_instagram: string | null;
  title: string;
  quest_id: QuestId;
  brief: string;
  prize: string | null;
  ends_at: string; // ISO, the end of the chosen day in the pilot time zone
}

export type BrandQuestParse = { ok: true; value: BrandQuestInput } | { ok: false; error: string };

export function parseBrandQuest(raw: Record<string, string | undefined>, timeZone: string, now: Date): BrandQuestParse {
  const get = (k: string) => (raw[k] ?? "").trim();
  const brand = get("brand");
  if (!brand || brand.length > 60) return { ok: false, error: "Brand name: 1 to 60 characters" };
  const handle = normalizeInstagram(get("brand_instagram"));
  if (handle && !/^[a-z0-9._]{1,30}$/.test(handle)) return { ok: false, error: "That isn't an Instagram handle" };
  const title = get("title");
  if (!title || title.length > 80) return { ok: false, error: "Title: 1 to 80 characters" };
  const quest = get("quest_id") as QuestId;
  if (!QUEST_IDS.includes(quest)) return { ok: false, error: "Pick which activity counts" };
  const brief = get("brief");
  if (!brief || brief.length > 500) return { ok: false, error: "What to post: 1 to 500 characters" };
  const prize = get("prize");
  if (prize.length > 160) return { ok: false, error: "Prize: 160 characters at most" };
  const day = get("ends_on");
  const end = /^\d{4}-\d{2}-\d{2}$/.test(day) ? zonedLocalToUtc(`${day}T23:59`, timeZone) : null;
  if (!end) return { ok: false, error: "Pick an end date" };
  if (end.getTime() <= now.getTime()) return { ok: false, error: "The end date has to be in the future" };
  return {
    ok: true,
    value: { brand, brand_instagram: handle || null, title, quest_id: quest, brief, prize: prize || null, ends_at: end.toISOString() },
  };
}
