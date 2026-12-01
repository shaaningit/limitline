import { requireFounder } from "@/lib/data/session";
import { POST_REJECT_REASONS } from "@/lib/posts";
import { PILOT_TIME_ZONE, QUESTS, type QuestId } from "@/lib/rules/config";
import { reviewPost } from "./actions";

interface PostRow {
  id: string;
  url: string;
  status: "waiting" | "approved" | "rejected";
  reject_reason: keyof typeof POST_REJECT_REASONS | null;
  embers: number | null;
  submitted_at: string;
  profiles: { display_name: string } | null;
  entries: { quest_id: QuestId; embers: number | null; brand_quests: { brand: string; title: string; brand_instagram: string | null } | null } | null;
}

const HANDLE = process.env.NEXT_PUBLIC_INSTAGRAM_HANDLE ?? "limitline";
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: PILOT_TIME_ZONE, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// Posts to check (Nov 30): open the post, check it's public, theirs, shows the quest, and has
// LIMITLINE (and the brand) as collaborators, then approve or reject.
export default async function AdminPostsPage() {
  const { supabase } = await requireFounder();
  const select = "id, url, status, reject_reason, embers, submitted_at, profiles(display_name), entries(quest_id, embers, brand_quests(brand, title, brand_instagram))";
  const [waitingRes, doneRes] = await Promise.all([
    supabase.from("posts").select(select).eq("status", "waiting").order("submitted_at"),
    supabase.from("posts").select(select).neq("status", "waiting").order("reviewed_at", { ascending: false }).limit(20),
  ]);
  const waiting = (waitingRes.data ?? []) as unknown as PostRow[];
  const done = (doneRes.data ?? []) as unknown as PostRow[];

  return (
    <div className="admin-panes">
      <section aria-labelledby="posts-waiting">
        <h1 id="posts-waiting">Posts to check ({waiting.length})</h1>
        <p className="muted small">
          Check each one is public, from their account, shows the quest, and has @{HANDLE} (and the brand) as a collaborator. Accept the
          Collab invite on Instagram too.
        </p>
        {waiting.length === 0 ? (
          <p className="muted">Nothing waiting.</p>
        ) : (
          <ul className="rows">
            {waiting.map((p) => {
              const bq = p.entries?.brand_quests;
              const quest = p.entries ? QUESTS[p.entries.quest_id].label : "Quest";
              return (
                <li key={p.id} style={{ flexDirection: "column", alignItems: "stretch", gap: "var(--space-1)" }}>
                  <span>
                    <strong>{p.profiles?.display_name}</strong> · {bq ? `${bq.brand} · ${bq.title}` : quest}{" "}
                    <span className="muted small">· {when(p.submitted_at)}</span>
                  </span>
                  <a href={p.url} target="_blank" rel="noreferrer">
                    {p.url}
                  </a>
                  {bq?.brand_instagram && <span className="muted small">Needs @{bq.brand_instagram} as a collaborator too.</span>}
                  <span style={{ display: "flex", gap: "var(--space-1)", flexWrap: "wrap" }}>
                    <form action={reviewPost}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="decision" value="approve" />
                      <button className="button button-primary" type="submit">
                        Approve (+{Number(p.entries?.embers ?? 0)})
                      </button>
                    </form>
                    <form action={reviewPost} style={{ display: "flex", gap: "var(--space-1)" }}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="decision" value="reject" />
                      <select name="reason" aria-label="Reason" defaultValue="no_collab" style={{ minHeight: 44 }}>
                        {Object.entries(POST_REJECT_REASONS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                      <button className="button" type="submit">
                        Reject
                      </button>
                    </form>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="posts-done">
        <h2 id="posts-done" style={{ marginTop: 0 }}>
          Recently checked
        </h2>
        {done.length === 0 ? (
          <p className="muted">None yet.</p>
        ) : (
          <ul className="rows">
            {done.map((p) => (
              <li key={p.id}>
                <span>
                  {p.profiles?.display_name} ·{" "}
                  <a href={p.url} target="_blank" rel="noreferrer">
                    post
                  </a>
                </span>
                <span className="muted small">
                  {p.status === "approved" ? `Approved · +${p.embers}` : `Rejected · ${POST_REJECT_REASONS[p.reject_reason ?? "not_found"]}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
