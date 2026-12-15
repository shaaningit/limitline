// Quest templates (founder, 15 Dec): the short list of ready-made quests a brand chooses from.
// Brands don't design quests; they pick one of these, set the prize and dates, and the founder
// approves it. Re-exported from config.ts, so this stays part of the single source of truth.
//
// "Run a 42K in a suit" is the founder's own example. The others are DRAFTS for the founder to
// edit (wording, safety notes, difficulty) before brands see them.
//
// The database repeats each template's id, title, proof and quest in request_brand_quest()
// (supabase/migrations/20261215000000_brand_quest_templates.sql); schema-sync.test.ts fails if
// the two drift. Keep titles free of apostrophes so that list stays easy to check.
import type { QuestId, Sport } from "./config";

export type TemplateId =
  | "suit42k"
  | "sunrise10k"
  | "climb1000"
  | "swim1500"
  | "ride100k"
  | "brandKit";

// activity_and_post: a Strava activity for `questId` is checked first, then the post.
// post_only: content quests; the approved post is the proof, and Strava never blocks them.
export type Proof = "activity_and_post" | "post_only";
export type Difficulty = "easy" | "medium" | "hard";

export interface QuestTemplate {
  id: TemplateId;
  title: string;
  description: string;
  sport: Sport | "any";
  proof: Proof;
  questId?: QuestId; // only for activity_and_post
  postBrief: string; // what to post, by default; the brand can change it
  safetyNotes: string;
  difficulty: Difficulty;
}

export const QUEST_TEMPLATES: Record<TemplateId, QuestTemplate> = {
  suit42k: {
    id: "suit42k",
    title: "Run a 42K in a suit",
    description:
      "Run a full marathon, 42.2 km, dressed in a suit. Shoes are up to you.",
    sport: "run",
    proof: "post_only",
    postBrief:
      "A Reel of your 42K in a suit: the start, the hardest kilometre and the finish.",
    safetyNotes:
      "A marathon is a big effort in any outfit. Only take it on if you've trained for the distance, drink often, and stop if you feel unwell.",
    difficulty: "hard",
  },
  sunrise10k: {
    id: "sunrise10k",
    title: "Sunrise 10K",
    description: "Run 10 km and finish before 7 a.m.",
    sport: "run",
    proof: "activity_and_post",
    questId: "run10k",
    postBrief: "Show the sunrise, the empty roads and your finish time.",
    safetyNotes:
      "Run where drivers can see you in low light: wear something bright or reflective.",
    difficulty: "medium",
  },
  climb1000: {
    id: "climb1000",
    title: "Climb 1000 m in a day",
    description: "Hike with at least 1000 m of climbing in one go.",
    sport: "hike",
    proof: "activity_and_post",
    questId: "hikeUp1000",
    postBrief:
      "A Reel from the steepest part of the climb, and the view at the top.",
    safetyNotes:
      "Check the weather, tell someone your route, and carry water and a warm layer.",
    difficulty: "hard",
  },
  swim1500: {
    id: "swim1500",
    title: "Swim 1500 m",
    description: "Swim 1500 m in a pool, nonstop or with short rests.",
    sport: "swim",
    proof: "activity_and_post",
    questId: "swim1500",
    postBrief: "Show the last length and your time on the watch.",
    safetyNotes: "Swim where there's a lifeguard, or with a buddy.",
    difficulty: "medium",
  },
  ride100k: {
    id: "ride100k",
    title: "Ride 100 km",
    description: "Ride 100 km outdoors in one go.",
    sport: "bike",
    proof: "activity_and_post",
    questId: "bike100k",
    postBrief:
      "A Reel of the ride: the start, the toughest stretch and the finish.",
    safetyNotes:
      "Wear a helmet and lights, and carry food, water and a spare tube.",
    difficulty: "hard",
  },
  brandKit: {
    id: "brandKit",
    title: "Brand kit challenge",
    description:
      "Wear the brand's product on a long session and film it in action.",
    sport: "any",
    proof: "post_only",
    postBrief:
      "A Reel from a long session in the brand's gear: show it working, not just on the start line.",
    safetyNotes:
      "Pick a session you're trained for, and try new kit on a short one first.",
    difficulty: "easy",
  },
};

export const TEMPLATE_IDS = Object.keys(QUEST_TEMPLATES) as TemplateId[];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

// How a brand quest's winners are chosen (founder, 15 Dec: the brand picks, and views count most).
export const WINNER_RULES = {
  brand_choice: "The brand picks the winners (views count most)",
  most_views: "The posts with the most views win",
} as const;
export type WinnerRule = keyof typeof WINNER_RULES;

// Shown on every brand quest; taking part means agreeing to it (founder, 15 Dec).
export const CONTENT_RIGHTS =
  "By taking part you agree that the brand and LIMITLINE may reuse your post in their own ads, crediting you.";

export const BRAND_REQUEST_LIMITS = { maxWinners: 20, maxDaysLong: 120 };
