import { describe, expect, it } from "vitest";
import { parseBrandRequest } from "./brand-requests";
import { QUEST_TEMPLATES } from "./rules/config";

const NOW = new Date("2026-12-15T06:00:00Z"); // 11:30 in Kolkata
const TZ = "Asia/Kolkata";
const base = {
  brand: "Suit Co",
  contact_email: "Team@SuitCo.example",
  brand_instagram: "@SuitCo",
  template_id: "suit42k",
  brief: "",
  prize: "A tailored suit",
  winners_count: "3",
  winner_rule: "brand_choice",
  coupon_code: "",
  coupon_offer: "",
  starts_on: "",
  ends_on: "2027-01-15",
  city: "Bangalore",
};
const parse = (over: Partial<typeof base> = {}) => parseBrandRequest({ ...base, ...over }, TZ, NOW);
const error = (over: Partial<typeof base>) => {
  const r = parse(over);
  return r.ok ? null : r.error;
};

describe("parseBrandRequest", () => {
  it("accepts a full request and fills in the template's post brief", () => {
    const r = parse();
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toMatchObject({
      brand: "Suit Co",
      contactEmail: "team@suitco.example",
      instagram: "suitco",
      templateId: "suit42k",
      brief: QUEST_TEMPLATES.suit42k.postBrief,
      winners: 3,
      winnerRule: "brand_choice",
      couponCode: null,
      couponOffer: null,
      startsAt: null,
      city: "Bangalore",
    });
    // the end of the last day, in the pilot time zone
    expect(r.value.endsAt).toBe("2027-01-15T18:29:00.000Z");
  });

  it("keeps the brand's own brief and a start date", () => {
    const r = parse({ brief: "Show the suit at the finish", starts_on: "2026-12-20" });
    expect(r.ok && r.value.brief).toBe("Show the suit at the finish");
    expect(r.ok && r.value.startsAt).toBe("2026-12-19T18:30:00.000Z");
  });

  it("defaults to one winner picked by the brand", () => {
    const r = parse({ winners_count: "", winner_rule: "" });
    expect(r.ok && [r.value.winners, r.value.winnerRule]).toEqual([1, "brand_choice"]);
  });

  it("needs a coupon code and what it gives together", () => {
    expect(error({ coupon_code: "SUIT20" })).toMatch(/what the coupon gives/);
    expect(error({ coupon_offer: "20% off" })).toMatch(/code too/);
    expect(error({ coupon_code: "no spaces", coupon_offer: "x" })).toMatch(/Coupon code/);
    const r = parse({ coupon_code: "SUIT20", coupon_offer: "20% off any suit" });
    expect(r.ok && [r.value.couponCode, r.value.couponOffer]).toEqual(["SUIT20", "20% off any suit"]);
  });

  it.each([
    [{ brand: "" }, /Brand name/],
    [{ contact_email: "nope" }, /valid email/],
    [{ brand_instagram: "" }, /Instagram/],
    [{ brand_instagram: "bad handle!" }, /Instagram handle/],
    [{ template_id: "madeUp" }, /Pick a quest/],
    [{ prize: "" }, /Prize/],
    [{ winners_count: "0" }, /Winners/],
    [{ winners_count: "21" }, /Winners/],
    [{ winners_count: "2.5" }, /Winners/],
    [{ winner_rule: "lottery" }, /how winners/],
    [{ starts_on: "2026-12-14" }, /past/],
    [{ ends_on: "" }, /end date/],
    [{ ends_on: "2026-12-14" }, /future/],
    [{ starts_on: "2027-01-20" }, /after the start/],
    [{ ends_on: "2027-06-01" }, /120 days/],
    [{ city: "x".repeat(61) }, /City/],
  ] as const)("rejects %o", (over, message) => {
    expect(error(over)).toMatch(message);
  });

  it("allows a start date of today", () => {
    expect(parse({ starts_on: "2026-12-15" }).ok).toBe(true);
  });
});
