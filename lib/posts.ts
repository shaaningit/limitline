// Instagram post links (Nov 30). Athletes post their quest and paste the link; this turns
// whatever the app's Share → Copy link gives into one standard form, so the same post can't
// be counted twice under two spellings. The database checks the same shape.

export type PostLink = { ok: true; url: string } | { ok: false; error: string };

export const POST_REJECT_REASONS = {
  not_found: "We couldn't open the post. Make sure your account is public",
  no_collab: "Add @limitline as a collaborator on the post",
  not_own: "This post isn't from your account",
  off_brief: "The post doesn't show this quest",
} as const;

export type PostRejectReason = keyof typeof POST_REJECT_REASONS;

// Accepts posts and reels, with or without www, the username segment Instagram sometimes adds,
// tracking parameters and a missing trailing slash. Stories expire, so they don't count.
export function parsePostLink(raw: string): PostLink {
  let s = raw.trim();
  if (!s) return { ok: false, error: "Paste the link to your post" };
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return { ok: false, error: "That's not a link" };
  }
  const host = u.hostname.toLowerCase();
  if (host !== "instagram.com" && host !== "www.instagram.com" && host !== "m.instagram.com") {
    return { ok: false, error: "Paste a link to an Instagram post or Reel" };
  }
  const parts = u.pathname.split("/").filter(Boolean);
  if (parts[0] === "stories") return { ok: false, error: "Stories disappear after a day. Post a photo or Reel instead" };
  // /p/CODE, /reel/CODE, /reels/CODE, or /username/p/CODE
  const i = parts.findIndex((p) => p === "p" || p === "reel" || p === "reels" || p === "tv");
  const code = i >= 0 ? parts[i + 1] : undefined;
  if (!code || !/^[A-Za-z0-9_-]{5,40}$/.test(code)) return { ok: false, error: "Paste a link to an Instagram post or Reel" };
  const kind = parts[i] === "p" ? "p" : "reel";
  return { ok: true, url: `https://www.instagram.com/${kind}/${code}/` };
}
