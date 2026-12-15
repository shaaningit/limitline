import { describe, expect, it } from "vitest";
import { QUESTS, QUEST_TEMPLATES, TEMPLATE_IDS, WINNER_RULES } from "./config";

describe("quest templates", () => {
  it("has the founder's 42K in a suit first, as a post-only quest", () => {
    expect(TEMPLATE_IDS[0]).toBe("suit42k");
    expect(QUEST_TEMPLATES.suit42k.proof).toBe("post_only");
    expect(QUEST_TEMPLATES.suit42k.questId).toBeUndefined();
  });

  it.each(TEMPLATE_IDS)("%s is complete and consistent", (id) => {
    const t = QUEST_TEMPLATES[id];
    expect(t.id).toBe(id);
    for (const text of [t.title, t.description, t.postBrief, t.safetyNotes]) {
      expect(text.trim().length).toBeGreaterThan(0);
    }
    expect(t.title.length).toBeLessThanOrEqual(80); // brand_quests.title limit
    expect(t.postBrief.length).toBeLessThanOrEqual(500); // brand_quests.brief limit
    expect(t.title).not.toContain("'"); // the database repeats titles in a SQL list
    if (t.proof === "activity_and_post") {
      // Strava checks the activity, so it has to be a real quest of the same sport.
      expect(t.questId).toBeDefined();
      expect(QUESTS[t.questId!].sport).toBe(t.sport);
    } else {
      expect(t.questId).toBeUndefined();
    }
  });

  it("names every winner rule", () => {
    expect(Object.keys(WINNER_RULES).sort()).toEqual(["brand_choice", "most_views"]);
  });
});
