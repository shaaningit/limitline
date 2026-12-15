import { afterEach, describe, expect, it, vi } from "vitest";
import { correctionEmail, resultEmail, sendEmail } from "./email";

describe("resultEmail", () => {
  it("says the quest is done and that posting it doubles the embers", () => {
    const m = resultEmail("a@example.com", {
      questId: "run5k",
      status: "verified",
      value: 1558,
      percent: 3.3,
      beatLimit: true,
      embers: 10,
      rejectReason: null,
    });
    expect(m.subject).toBe("Quest done: Run 5 km");
    expect(m.text).toContain("Quest done: Run 5 km in 25:58. +10 embers.");
    expect(m.text).toContain("your embers double (20 in total)");
  });

  it("sends a short note for a completed quest", () => {
    const m = resultEmail("a@example.com", {
      questId: "bike20",
      status: "verified",
      value: 240,
      percent: -2,
      beatLimit: false,
      embers: 10,
      rejectReason: null,
    });
    expect(m.subject).toBe("Quest done: Bike 20-min power");
    expect(m.text).toContain("Quest done: Bike 20-min power in 240 W. +10 embers.");
  });
});

describe("correctionEmail", () => {
  it("explains embers going down", () => {
    const m = correctionEmail(
      "a@example.com",
      { questId: "run5k", status: "verified", value: 1578, percent: 2.1, beatLimit: true, embers: 10, rejectReason: null },
      20,
    );
    expect(m.text).toContain("Embers: 20 → 10.");
  });

  it("explains a rejection with the reason", () => {
    const m = correctionEmail(
      "a@example.com",
      { questId: "run5k", status: "rejected", value: null, percent: null, beatLimit: null, embers: null, rejectReason: "not_own" },
      20,
    );
    expect(m.text).toContain("it no longer counts (This activity isn't yours)");
    expect(m.text).toContain("Embers: 20 → 0.");
  });
});

describe("sendEmail", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("reports failure instead of throwing when the service errors", async () => {
    vi.stubEnv("RESEND_API_KEY", "test");
    vi.stubEnv("EMAIL_FROM", "LIMITLINE <hello@example.com>");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    await expect(sendEmail({ to: "a@example.com", subject: "s", text: "t" })).resolves.toBe(false);
  });

  it("reports failure when not configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    await expect(sendEmail({ to: "a@example.com", subject: "s", text: "t" })).resolves.toBe(false);
  });

  it("posts to Resend and reports success", async () => {
    vi.stubEnv("RESEND_API_KEY", "test");
    vi.stubEnv("EMAIL_FROM", "LIMITLINE <hello@example.com>");
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(sendEmail({ to: "a@example.com", subject: "s", text: "t" })).resolves.toBe(true);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.resend.com/emails");
  });
});

describe("brandRequestEmail", () => {
  it("gives the founder everything needed to approve, without saying it's live", async () => {
    const { brandRequestEmail } = await import("./email");
    const m = brandRequestEmail("founder@example.com", {
      brand: "Suit Co",
      contactEmail: "team@suitco.example",
      instagram: "suitco",
      templateId: "suit42k",
      brief: "b",
      prize: "A tailored suit",
      winners: 3,
      winnerRule: "brand_choice",
      couponCode: "SUIT20",
      couponOffer: "20% off any suit",
      startsAt: null,
      endsAt: "2027-01-15T18:29:00.000Z",
      city: "Bangalore",
    });
    expect(m.subject).toBe("Brand quest request: Suit Co · Run a 42K in a suit");
    expect(m.text).toContain("team@suitco.example");
    expect(m.text).toContain("A tailored suit for 3 winners");
    expect(m.text).toContain("20% off any suit (code SUIT20)");
    expect(m.text).toContain("from approval to 2027-01-15, Bangalore");
    expect(m.text).toContain("approve or reject");
  });
});
