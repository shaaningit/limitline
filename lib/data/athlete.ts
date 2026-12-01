import "server-only";
import { connection } from "next/server";
import { activeDaysThisWeek, weekdayIndex, weeklyStreak } from "@/lib/rules";
import { PILOT_TIME_ZONE, type QuestId, type RejectReason } from "@/lib/rules/config";
import type { PostRejectReason } from "@/lib/posts";
import type { requireAthlete } from "./session";

type Session = Awaited<ReturnType<typeof requireAthlete>>;

export interface MyPost {
  id: string;
  entry_id: string;
  url: string;
  status: "waiting" | "approved" | "rejected";
  reject_reason: PostRejectReason | null;
  embers: number | null;
}

export interface MyEntry {
  id: string;
  quest_id: QuestId;
  brand_quest_id: string | null;
  link: string;
  status: "waiting" | "verified" | "rejected";
  reject_reason: RejectReason | null;
  activity_at: string | null;
  value: number | null;
  percent: number | null;
  beat_limit: boolean | null;
  embers: number | null;
  submitted_at: string;
  seen_at: string | null;
  post: MyPost | null;
}

export interface BrandQuest {
  id: string;
  brand: string;
  brand_instagram: string | null;
  title: string;
  quest_id: QuestId;
  brief: string;
  prize: string | null;
  ends_at: string;
}

export async function getMyQuests(session: Session) {
  const { supabase, userId } = session;
  const [entriesRes, postsRes, balanceRes] = await Promise.all([
    supabase.from("entries").select("*").eq("athlete_id", userId).order("submitted_at", { ascending: false }),
    supabase.from("posts").select("id, entry_id, url, status, reject_reason, embers").eq("athlete_id", userId),
    supabase.rpc("embers_balance", { p_athlete: userId }),
  ]);
  if (entriesRes.error || postsRes.error || balanceRes.error) throw new Error("Couldn't load your quests");

  const posts = new Map(((postsRes.data ?? []) as MyPost[]).map((p) => [p.entry_id, p]));
  const entries = ((entriesRes.data ?? []) as Omit<MyEntry, "post">[]).map((e) => ({ ...e, post: posts.get(e.id) ?? null }));
  const verifiedDates = entries.filter((e) => e.status === "verified" && e.activity_at).map((e) => new Date(e.activity_at!));

  await connection(); // "this week" for the streak depends on when the request happens
  const now = new Date();
  const streak = weeklyStreak(verifiedDates, now, PILOT_TIME_ZONE);
  const week = { activeDays: activeDaysThisWeek(verifiedDates, now, PILOT_TIME_ZONE), today: weekdayIndex(now, PILOT_TIME_ZONE) };

  return {
    entries,
    streak,
    week,
    balance: Number(balanceRes.data ?? 0),
    unseen: entries.filter((e) => e.status === "verified" && !e.seen_at),
  };
}

// Brand quests that are still open, soonest ending first. RLS lets any member read them.
export async function getBrandQuests(session: Session): Promise<BrandQuest[]> {
  await connection(); // "still open" depends on now
  const { data, error } = await session.supabase
    .from("brand_quests")
    .select("id, brand, brand_instagram, title, quest_id, brief, prize, ends_at")
    .eq("active", true)
    .gt("ends_at", new Date().toISOString())
    .order("ends_at");
  if (error) throw new Error("Couldn't load brand quests");
  return (data ?? []) as BrandQuest[];
}

// One brand quest, open or not; `open` says whether entries are still accepted.
export async function getBrandQuest(session: Session, id: string): Promise<(BrandQuest & { open: boolean }) | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await session.supabase
    .from("brand_quests")
    .select("id, brand, brand_instagram, title, quest_id, brief, prize, ends_at, active")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  await connection(); // "still open" depends on now
  const { active, ...bq } = data as BrandQuest & { active: boolean };
  return { ...bq, open: active && new Date(bq.ends_at).getTime() > Date.now() };
}

// One of the athlete's own entries with its post and brand quest, for the "Post it" page.
export async function getMyEntry(session: Session, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { supabase, userId } = session;
  const { data } = await supabase.from("entries").select("*").eq("id", id).eq("athlete_id", userId).maybeSingle();
  if (!data) return null;
  const entry = data as Omit<MyEntry, "post">;
  const [{ data: post }, brand] = await Promise.all([
    supabase.from("posts").select("id, entry_id, url, status, reject_reason, embers").eq("entry_id", id).maybeSingle(),
    entry.brand_quest_id ? getBrandQuest(session, entry.brand_quest_id) : Promise.resolve(null),
  ]);
  return { entry: { ...entry, post: (post as MyPost | null) ?? null } as MyEntry, brand };
}

export interface ShopItem {
  id: string;
  name: string;
  price: number;
  stock: number;
}

export async function getShop(session: Session) {
  const { supabase, userId } = session;
  const [itemsRes, redemptionsRes, balanceRes] = await Promise.all([
    supabase.from("shop_items").select("id, name, price, stock").eq("active", true).order("price"),
    supabase
      .from("redemptions")
      .select("id, price, status, created_at, shop_items(name)")
      .eq("athlete_id", userId)
      .order("created_at", { ascending: false }),
    supabase.rpc("embers_balance", { p_athlete: userId }),
  ]);
  if (itemsRes.error || redemptionsRes.error || balanceRes.error) throw new Error("Couldn't load the shop");
  return {
    items: (itemsRes.data ?? []) as ShopItem[],
    redemptions: (redemptionsRes.data ?? []) as unknown as {
      id: string;
      price: number;
      status: "requested" | "handed_over" | "cancelled";
      shop_items: { name: string } | null;
    }[],
    balance: Number(balanceRes.data ?? 0),
  };
}

// The athlete's own Strava connection (never the tokens), or null.
export async function getMyStrava(session: Session): Promise<{ name: string | null; connectedAt: string } | null> {
  const { data, error } = await session.supabase.rpc("my_strava");
  if (error) return null;
  const row = (data as { strava_name: string | null; connected_at: string }[] | null)?.[0];
  return row ? { name: row.strava_name, connectedAt: row.connected_at } : null;
}
