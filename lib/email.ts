import { formatValue } from "@/lib/format";
import type { BrandRequest } from "@/lib/brand-requests";
import { EMBERS, QUESTS, QUEST_TEMPLATES, REJECT_REASONS, WINNER_RULES, type QuestId, type RejectReason } from "@/lib/rules/config";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface ResultFacts {
  questId: QuestId;
  status: "verified" | "rejected";
  value: number | null;
  percent: number | null;
  beatLimit: boolean | null;
  embers: number | null;
  rejectReason: RejectReason | null;
}

const appLink = () => `${process.env.APP_URL ?? ""}/quests`;

// The full result is in the email body, so athletes don't need to tap through (re-review #6).
export function resultEmail(to: string, r: ResultFacts): EmailMessage {
  const quest = QUESTS[r.questId].label;
  const time = r.value === null ? "" : formatValue(r.questId, r.value);
  return {
    to,
    subject: `Quest done: ${quest}`,
    text: [
      `Quest done: ${quest}${time ? ` in ${time}` : ""}. +${r.embers} embers.`,
      `Post it on Instagram with @limitline as a collaborator and your embers double (${Number(r.embers) * EMBERS.postMultiplier} in total).`,
      "",
      `LIMITLINE: ${appLink()}`,
    ].join("\n"),
  };
}

// Corrections are explained, including when embers go down (re-review D3).
export function correctionEmail(to: string, r: ResultFacts, embersBefore: number | null): EmailMessage {
  const quest = QUESTS[r.questId].label;
  const lines =
    r.status === "rejected"
      ? [`The founder corrected your ${quest} result: it no longer counts (${REJECT_REASONS[r.rejectReason!]}).`]
      : [`The founder corrected your ${quest} result${r.value === null ? "" : ` to ${formatValue(r.questId, r.value)}`}.`];
  const after = r.status === "rejected" ? 0 : Number(r.embers);
  if (embersBefore !== null && embersBefore !== after) lines.push(`Embers: ${embersBefore} → ${after}.`);
  return {
    to,
    subject: `Result corrected: ${quest}`,
    text: [...lines.filter(Boolean), "", `LIMITLINE: ${appLink()}`].join("\n"),
  };
}

// Tells the founder a brand asked to launch a quest (15 Dec). Nothing is live until they approve it.
export function brandRequestEmail(to: string, r: BrandRequest): EmailMessage {
  const t = QUEST_TEMPLATES[r.templateId];
  const day = (iso: string) => iso.slice(0, 10);
  return {
    to,
    subject: `Brand quest request: ${r.brand} · ${t.title}`,
    text: [
      `${r.brand} (@${r.instagram}, ${r.contactEmail}) wants to launch "${t.title}".`,
      `Prize: ${r.prize} for ${r.winners} winner${r.winners === 1 ? "" : "s"}. ${WINNER_RULES[r.winnerRule]}.`,
      r.couponCode ? `Coupon for everyone approved: ${r.couponOffer} (code ${r.couponCode}).` : "No coupon.",
      `Runs ${r.startsAt ? `from ${day(r.startsAt)}` : "from approval"} to ${day(r.endsAt)}${r.city ? `, ${r.city}` : ""}.`,
      "",
      "Agree the fee with them, then approve or reject it in Admin → Brand quests.",
      `${process.env.APP_URL ?? ""}/admin/brands`,
    ].join("\n"),
  };
}

// Sends through Resend's web API. Returns false instead of throwing so a failed email
// never undoes a saved result; the caller records the failure for a retry (re-review #3).
export async function sendEmail(message: EmailMessage): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text }),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
