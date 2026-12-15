"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseBrandQuest } from "@/lib/brand-quests";
import { requireFounder } from "@/lib/data/session";
import { PILOT_TIME_ZONE } from "@/lib/rules/config";

const FIELDS = ["brand", "brand_instagram", "title", "quest_id", "brief", "prize", "ends_on"] as const;

// Only after the brand's written yes (docs/business/revenue-plan.md): its name goes live in the app.
export async function createBrandQuest(formData: FormData) {
  const { supabase } = await requireFounder();
  const raw = Object.fromEntries(FIELDS.map((k) => [k, String(formData.get(k) ?? "")]));
  const parsed = parseBrandQuest(raw, PILOT_TIME_ZONE, new Date());
  if (!parsed.ok) redirect(`/admin/brands?error=${encodeURIComponent(parsed.error)}`);
  const { error } = await supabase.from("brand_quests").insert(parsed.value);
  if (error) redirect(`/admin/brands?error=${encodeURIComponent("Couldn't save the brand quest")}`);
  revalidatePath("/", "layout");
  redirect("/admin/brands?saved=1");
}

// Closing hides it from athletes straight away; their finished entries and posts stay.
export async function setBrandQuestActive(formData: FormData) {
  const { supabase } = await requireFounder();
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "true";
  await supabase.from("brand_quests").update({ active }).eq("id", id);
  revalidatePath("/", "layout");
}

// A brand's request from /brands (Dec 15). Approving is the brand's verification: do it only once
// the fee is agreed and paid. Only pending requests change, so a double click does nothing.
export async function reviewBrandRequest(formData: FormData) {
  const { supabase } = await requireFounder();
  const id = String(formData.get("id") ?? "");
  const decision = formData.get("decision");
  if (decision !== "approve" && decision !== "reject") return;
  const { error } = await supabase
    .from("brand_quests")
    .update({ status: decision === "approve" ? "live" : "rejected" })
    .eq("id", id)
    .eq("status", "pending");
  if (error) redirect(`/admin/brands?error=${encodeURIComponent("Couldn't update that request")}`);
  revalidatePath("/", "layout");
  redirect(`/admin/brands?saved=${decision === "approve" ? "approved" : "rejected"}`);
}
