import Link from "next/link";
import { notFound } from "next/navigation";
import { Reveal } from "@/components/motion";
import { ShareButton } from "@/components/share-button";
import { getMyEntry } from "@/lib/data/athlete";
import { requireAthlete } from "@/lib/data/session";
import { formatValue } from "@/lib/format";
import { POST_REJECT_REASONS } from "@/lib/posts";
import { EMBERS, QUESTS } from "@/lib/rules/config";
import { PostForm } from "./post-form";

const HANDLE = process.env.NEXT_PUBLIC_INSTAGRAM_HANDLE ?? "limitline";

// "Post it" (Nov 30): after a quest is checked, the athlete posts it on Instagram with
// LIMITLINE (and the brand, on brand quests) as collaborators, pastes the link, and the founder
// approves it for the same embers again.
export default async function PostPage({ params, searchParams }: PageProps<"/post/[entryId]">) {
  const { entryId } = await params;
  const { done, sent } = await searchParams;
  const session = await requireAthlete();
  const found = await getMyEntry(session, entryId);
  if (!found) notFound();
  const { entry, brand } = found;
  const quest = QUESTS[entry.quest_id];
  const bonus = Number(entry.embers ?? EMBERS.base) * (EMBERS.postMultiplier - 1);
  const post = entry.post;
  const collab = brand?.brand_instagram ? `@${HANDLE} and @${brand.brand_instagram}` : `@${HANDLE}`;

  return (
    <>
      <Reveal />
      <p style={{ margin: "var(--space-2) 0 0" }}>
        <Link href="/quests" className="muted small" transitionTypes={["nav-back"]}>
          ← My quests
        </Link>
      </p>

      {entry.status !== "verified" ? (
        <>
          <h1 className="ltitle">{brand ? brand.title : quest.label}</h1>
          <p className="muted">
            {entry.status === "waiting" ? "This quest is waiting for its check. Once it's done, you can post it here." : "This activity didn't count, so there's nothing to post."}
          </p>
        </>
      ) : (
        <>
          {done === "1" && (
            <section className="done-hero rv" aria-label="Quest done">
              <span className="done-tick" aria-hidden="true">
                ✓
              </span>
              <p className="eyebrow">Quest done</p>
              <p className="done-embers">
                +{entry.embers} <span>embers</span>
              </p>
              <p className="muted">
                {brand ? `${brand.brand} · ${brand.title}` : quest.label}
                {entry.value !== null ? ` · ${formatValue(entry.quest_id, Number(entry.value))}` : ""}
              </p>
            </section>
          )}

          <h1 className="ltitle">
            {post?.status === "approved"
              ? "Posted"
              : post?.status === "waiting"
                ? "Post in review"
                : done === "1"
                  ? "Now post it"
                  : `Post it: ${brand ? brand.title : quest.label}`}
          </h1>

          {post?.status === "approved" ? (
            <p className="result-card" role="status">
              <span className="ok">✓</span> Posted and approved · +{post.embers} embers.{" "}
              <a href={post.url} target="_blank" rel="noreferrer">
                See the post
              </a>
            </p>
          ) : post?.status === "waiting" ? (
            <p className="result-card" role="status">
              {sent === "1" ? "Sent! " : ""}Your post is in review. You&apos;ll get +{bonus} embers when it&apos;s approved.{" "}
              <a href={post.url} target="_blank" rel="noreferrer">
                See the post
              </a>
            </p>
          ) : (
            <>
              <p className="post-offer">
                Post it on Instagram and your embers double: <strong className="ok">+{bonus} more</strong>.
              </p>
              {post?.status === "rejected" && (
                <p className="error" role="alert">
                  Your last post wasn&apos;t approved: {POST_REJECT_REASONS[post.reject_reason ?? "not_found"]}. Fix it and send the new link.
                </p>
              )}
              {brand && (
                <section className="brand-brief" aria-label={`${brand.brand} brief`}>
                  <p className="eyebrow">What {brand.brand} wants to see</p>
                  <p>{brand.brief}</p>
                  {brand.prize && (
                    <p className="muted small">
                      Prize: {brand.prize}. {brand.brand} picks the winners.
                    </p>
                  )}
                </section>
              )}
              <ol className="post-steps">
                <li>
                  <span>
                    <strong>Post a photo or Reel</strong> of this session from a public account.
                  </span>
                </li>
                <li>
                  <span>
                    <strong>Invite {collab}</strong> as {brand?.brand_instagram ? "collaborators" : "a collaborator"} (Tag people → Invite collaborator).
                  </span>
                </li>
                <li>
                  <span>
                    <strong>Add #ad</strong> to the caption: you&apos;re rewarded for posting, so it counts as an ad.
                  </span>
                </li>
                <li>
                  <span>
                    <strong>Paste the link</strong> here. The founder checks it and adds your embers.
                  </span>
                </li>
              </ol>
              <div className="post-share">
                <ShareButton entryId={entry.id} title="Quest done on LIMITLINE" label="Get a share image" />
                <span className="muted small">A story-sized image of your result, ready to post.</span>
              </div>
              <PostForm entryId={entry.id} again={post?.status === "rejected"} />
            </>
          )}
        </>
      )}
    </>
  );
}
