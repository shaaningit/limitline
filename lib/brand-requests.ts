// The brand launch form on /brands (founder, 15 Dec). Pure, so it's unit-tested; the database
// re-checks the same limits in request_brand_quest()
// (supabase/migrations/20261215000000_brand_quest_templates.sql).
import {
  BRAND_REQUEST_LIMITS,
  QUEST_TEMPLATES,
  TEMPLATE_IDS,
  WINNER_RULES,
  type TemplateId,
  type WinnerRule,
} from "@/lib/rules/config";
import { utcToZonedLocal, zonedLocalToUtc } from "@/lib/time";
import { normalizeInstagram } from "@/lib/waitlist";

// The order the form shows its fields; the server action reads the same names.
export const BRAND_REQUEST_FIELDS = [
  "brand",
  "contact_email",
  "brand_instagram",
  "template_id",
  "brief",
  "prize",
  "winners_count",
  "winner_rule",
  "coupon_code",
  "coupon_offer",
  "starts_on",
  "ends_on",
  "city",
] as const;

export interface BrandRequest {
  brand: string;
  contactEmail: string;
  instagram: string; // without the @
  templateId: TemplateId;
  brief: string; // the template's post brief if the brand didn't change it
  prize: string;
  winners: number;
  winnerRule: WinnerRule;
  couponCode: string | null;
  couponOffer: string | null;
  startsAt: string | null; // ISO; null means "as soon as it's approved"
  endsAt: string; // ISO, the end of the last day in the pilot time zone
  city: string | null;
}

export type BrandRequestParse =
  | { ok: true; value: BrandRequest }
  | { ok: false; error: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HANDLE = /^[a-z0-9._]{1,30}$/;
const COUPON = /^[A-Za-z0-9_-]{3,30}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function parseBrandRequest(
  raw: Record<string, string | undefined>,
  timeZone: string,
  now: Date,
): BrandRequestParse {
  const get = (k: string) => (raw[k] ?? "").trim();
  const fail = (error: string): BrandRequestParse => ({ ok: false, error });

  const brand = get("brand");
  if (!brand || brand.length > 60)
    return fail("Brand name: 1 to 60 characters");
  const contactEmail = get("contact_email").toLowerCase();
  if (!EMAIL.test(contactEmail) || contactEmail.length > 254)
    return fail("Enter a valid email address");
  const instagram = normalizeInstagram(get("brand_instagram"));
  if (!instagram)
    return fail(
      "Add your brand's Instagram: athletes invite it as a collaborator",
    );
  if (!HANDLE.test(instagram))
    return fail("That doesn't look like an Instagram handle");

  const templateId = get("template_id") as TemplateId;
  if (!TEMPLATE_IDS.includes(templateId))
    return fail("Pick a quest from the list");
  const brief = get("brief") || QUEST_TEMPLATES[templateId].postBrief;
  if (brief.length > 500) return fail("What to post: 500 characters at most");

  const prize = get("prize");
  if (!prize || prize.length > 160)
    return fail("Prize for the winners: 1 to 160 characters");
  const winnersRaw = get("winners_count") || "1";
  const winners = /^\d+$/.test(winnersRaw) ? Number(winnersRaw) : NaN;
  if (!(winners >= 1 && winners <= BRAND_REQUEST_LIMITS.maxWinners))
    return fail(`Winners: 1 to ${BRAND_REQUEST_LIMITS.maxWinners}`);
  const winnerRule = (get("winner_rule") || "brand_choice") as WinnerRule;
  if (!(winnerRule in WINNER_RULES)) return fail("Pick how winners are chosen");

  const couponCode = get("coupon_code");
  const couponOffer = get("coupon_offer");
  if (couponCode && !COUPON.test(couponCode))
    return fail("Coupon code: 3 to 30 letters, numbers, - or _");
  if (couponCode && !couponOffer)
    return fail("Say what the coupon gives, e.g. 20% off");
  if (!couponCode && couponOffer) return fail("Add the coupon code too");
  if (couponOffer.length > 120)
    return fail("Coupon description: 120 characters at most");

  const today = utcToZonedLocal(now, timeZone).slice(0, 10);
  const startsOn = get("starts_on");
  if (startsOn && (!DAY.test(startsOn) || startsOn < today))
    return fail("The start date can't be in the past");
  const startsAt = startsOn
    ? zonedLocalToUtc(`${startsOn}T00:00`, timeZone)
    : null;
  const endsOn = get("ends_on");
  const endsAt = DAY.test(endsOn)
    ? zonedLocalToUtc(`${endsOn}T23:59`, timeZone)
    : null;
  if (!endsAt) return fail("Pick an end date");
  if (endsAt.getTime() <= now.getTime())
    return fail("The end date has to be in the future");
  if (startsAt && startsAt.getTime() >= endsAt.getTime())
    return fail("The end date has to be after the start date");
  if (
    endsAt.getTime() >
    now.getTime() + BRAND_REQUEST_LIMITS.maxDaysLong * 864e5
  ) {
    return fail(
      `A quest can run for ${BRAND_REQUEST_LIMITS.maxDaysLong} days at most`,
    );
  }

  const city = get("city");
  if (city.length > 60) return fail("City: 60 characters at most");

  return {
    ok: true,
    value: {
      brand,
      contactEmail,
      instagram,
      templateId,
      brief,
      prize,
      winners,
      winnerRule,
      couponCode: couponCode || null,
      couponOffer: couponOffer || null,
      startsAt: startsAt ? startsAt.toISOString() : null,
      endsAt: endsAt.toISOString(),
      city: city || null,
    },
  };
}
