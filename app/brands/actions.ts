"use server";

import { BRAND_REQUEST_FIELDS, parseBrandRequest } from "@/lib/brand-requests";
import { brandRequestEmail, sendEmail } from "@/lib/email";
import { PILOT_TIME_ZONE } from "@/lib/rules/config";
import { createClient } from "@/lib/supabase/server";

export interface BrandRequestState {
  status: "idle" | "sent" | "error";
  message: string;
  values?: Record<string, string>; // shown again after an error (React clears forms after an action)
}

// The public "Launch a quest" form (15 Dec). It only creates a pending request: nothing reaches
// athletes until the founder approves it in Admin → Brand quests.
export async function requestBrandQuest(
  _prev: BrandRequestState,
  formData: FormData,
): Promise<BrandRequestState> {
  const raw = Object.fromEntries(
    [...BRAND_REQUEST_FIELDS, "website"].map((k) => [
      k,
      String(formData.get(k) ?? ""),
    ]),
  );
  // "website" is a hidden field people never see. Bots fill it in; pretend it worked.
  if (raw.website) return { status: "sent", message: "" };

  const parsed = parseBrandRequest(raw, PILOT_TIME_ZONE, new Date());
  if (!parsed.ok)
    return { status: "error", message: parsed.error, values: raw };
  const r = parsed.value;

  const supabase = await createClient();
  const { error } = await supabase.rpc("request_brand_quest", {
    p_brand: r.brand,
    p_instagram: r.instagram,
    p_contact_email: r.contactEmail,
    p_template: r.templateId,
    p_brief: r.brief,
    p_prize: r.prize,
    p_winners: r.winners,
    p_winner_rule: r.winnerRule,
    p_coupon_code: r.couponCode ?? "",
    p_coupon_offer: r.couponOffer ?? "",
    p_starts_at: r.startsAt,
    p_ends_at: r.endsAt,
    p_city: r.city ?? "",
  });
  if (error) {
    const message =
      error.code === "54000"
        ? "You already have requests waiting for review. We'll reply to those first."
        : "Couldn't send that. Try again in a moment.";
    return { status: "error", message, values: raw };
  }

  // Best effort: the request is saved either way, and it shows in admin.
  const founder = process.env.NEXT_PUBLIC_FOUNDER_EMAIL;
  if (founder) await sendEmail(brandRequestEmail(founder, r));
  return { status: "sent", message: r.contactEmail };
}
