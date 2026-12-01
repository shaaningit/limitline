import { describe, expect, it } from "vitest";
import { parseBrandQuest } from "./brand-quests";

const now = new Date("2026-12-01T12:00:00Z");
const good = { brand: "Trail Co", brand_instagram: "@TrailCo", title: "Weekend 10K", quest_id: "run10k", brief: "Show your finish", prize: "Trail shoes", ends_on: "2026-12-07" };

describe("parseBrandQuest", () => {
  it("accepts a full quest and ends it at the end of the chosen day", () => {
    const r = parseBrandQuest(good, "UTC", now);
    expect(r).toEqual({
      ok: true,
      value: { brand: "Trail Co", brand_instagram: "trailco", title: "Weekend 10K", quest_id: "run10k", brief: "Show your finish", prize: "Trail shoes", ends_at: "2026-12-07T23:59:00.000Z" },
    });
  });
  it("treats the handle and prize as optional", () => {
    const r = parseBrandQuest({ ...good, brand_instagram: "", prize: "" }, "UTC", now);
    expect(r.ok && r.value).toMatchObject({ brand_instagram: null, prize: null });
  });
  it("rejects a past end date, an unknown quest and missing text", () => {
    expect(parseBrandQuest({ ...good, ends_on: "2026-11-30" }, "UTC", now)).toEqual({ ok: false, error: "The end date has to be in the future" });
    expect(parseBrandQuest({ ...good, quest_id: "chess" }, "UTC", now).ok).toBe(false);
    expect(parseBrandQuest({ ...good, brief: "" }, "UTC", now).ok).toBe(false);
    expect(parseBrandQuest({ ...good, brand_instagram: "not a handle!" }, "UTC", now).ok).toBe(false);
  });
});
