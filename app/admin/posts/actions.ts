"use server";

import { revalidatePath } from "next/cache";
import { requireFounder } from "@/lib/data/session";
import { POST_REJECT_REASONS, type PostRejectReason } from "@/lib/posts";
import { EMBERS } from "@/lib/rules/config";

// Approve: the post earns its quest's embers again (EMBERS.postMultiplier). Reject: with a reason
// the athlete sees, and they can send a new link.
export async function reviewPost(formData: FormData) {
  const { supabase } = await requireFounder();
  const id = String(formData.get("id") ?? "");
  const approve = formData.get("decision") === "approve";
  const reason = String(formData.get("reason") ?? "") as PostRejectReason;
  if (!approve && !(reason in POST_REJECT_REASONS)) return;

  let bonus: number | null = null;
  if (approve) {
    const { data } = await supabase.from("posts").select("entries(embers)").eq("id", id).maybeSingle();
    const questEmbers = Number((data as unknown as { entries: { embers: number | null } | null } | null)?.entries?.embers ?? EMBERS.base);
    bonus = questEmbers * (EMBERS.postMultiplier - 1);
  }
  await supabase.rpc("review_post", { p_post: id, p_approve: approve, p_reason: approve ? null : reason, p_embers: bonus });
  revalidatePath("/admin", "layout");
}
