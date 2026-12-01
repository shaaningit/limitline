"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAthlete } from "@/lib/data/session";
import { parsePostLink } from "@/lib/posts";

export interface PostState {
  message: string;
  link: string; // keep what they typed on errors
}

// Sends the Instagram link for review. The database checks the quest is the athlete's own and
// finished, and that the post hasn't been used before (submit_post).
export async function submitPost(entryId: string, _prev: PostState, formData: FormData): Promise<PostState> {
  const { supabase } = await requireAthlete();
  const link = String(formData.get("link") ?? "").trim();
  const parsed = parsePostLink(link);
  if (!parsed.ok) return { message: parsed.error, link };

  const { error } = await supabase.rpc("submit_post", { p_entry: entryId, p_url: parsed.url });
  if (error?.code === "23505") return { message: "That post was already used for another quest", link };
  if (error?.message?.includes("already posted")) return { message: "You've already sent a post for this quest", link };
  if (error?.message?.includes("quest not finished")) return { message: "Finish the quest first: it needs to be checked before you post", link };
  if (error) return { message: "Couldn't send it, try again", link };

  revalidatePath("/quests");
  redirect(`/post/${entryId}?sent=1`);
}
