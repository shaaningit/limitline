import { describe, expect, it } from "vitest";
import { parsePostLink } from "./posts";

describe("parsePostLink", () => {
  it("turns every common spelling into one standard link", () => {
    const want = "https://www.instagram.com/p/DAbc12345/";
    expect(parsePostLink("https://www.instagram.com/p/DAbc12345/")).toEqual({ ok: true, url: want });
    expect(parsePostLink("instagram.com/p/DAbc12345")).toEqual({ ok: true, url: want });
    expect(parsePostLink("https://www.instagram.com/p/DAbc12345/?igsh=MWx0ZnB4")).toEqual({ ok: true, url: want });
    expect(parsePostLink("https://www.instagram.com/ana.runs/p/DAbc12345/")).toEqual({ ok: true, url: want });
    expect(parsePostLink(" https://m.instagram.com/p/DAbc12345/ ")).toEqual({ ok: true, url: want });
  });
  it("keeps reels as reels", () => {
    expect(parsePostLink("https://www.instagram.com/reels/C9xyz_-1/")).toEqual({ ok: true, url: "https://www.instagram.com/reel/C9xyz_-1/" });
    expect(parsePostLink("https://www.instagram.com/reel/C9xyz_-1")).toEqual({ ok: true, url: "https://www.instagram.com/reel/C9xyz_-1/" });
  });
  it("rejects stories, other sites and profile links with a reason", () => {
    expect(parsePostLink("https://www.instagram.com/stories/ana.runs/123/")).toMatchObject({ ok: false, error: expect.stringContaining("Stories") });
    expect(parsePostLink("https://www.tiktok.com/@ana/video/1")).toMatchObject({ ok: false });
    expect(parsePostLink("https://www.instagram.com/ana.runs/")).toMatchObject({ ok: false });
    expect(parsePostLink("")).toMatchObject({ ok: false });
    expect(parsePostLink("https://evilinstagram.com/p/DAbc12345/")).toMatchObject({ ok: false });
  });
});
