import Link from "next/link";
import { connection } from "next/server";
import { requireFounder } from "@/lib/data/session";
import { PILOT_TIME_ZONE, QUESTS, QUEST_IDS, WINNER_RULES, type QuestId, type WinnerRule } from "@/lib/rules/config";
import { createBrandQuest, reviewBrandRequest, setBrandQuestActive } from "./actions";

interface Private {
  contact_email: string;
  coupon_code: string | null;
}

interface BrandQuestRow {
  id: string;
  brand: string;
  brand_instagram: string | null;
  title: string;
  quest_id: QuestId | null; // null for post-only quests (Dec 15)
  brief: string;
  prize: string | null;
  winners_count: number | null;
  winner_rule: WinnerRule | null;
  coupon_offer: string | null;
  city: string | null;
  starts_at: string | null;
  ends_at: string;
  active: boolean;
  status: "pending" | "live" | "rejected";
  entries: { count: number }[];
  brand_quest_private: Private | Private[] | null; // founder-only contact and coupon code
}

// Every brand quest and brand request, newest end date first, marked ended or not.
async function loadBrandQuests(supabase: Awaited<ReturnType<typeof requireFounder>>["supabase"]) {
  const { data } = await supabase
    .from("brand_quests")
    .select(
      "id, brand, brand_instagram, title, quest_id, brief, prize, winners_count, winner_rule, coupon_offer, city, starts_at, ends_at, active, status, entries(count), brand_quest_private(contact_email, coupon_code)",
    )
    .order("ends_at", { ascending: false });
  await connection(); // live or ended depends on now
  const now = Date.now();
  return ((data ?? []) as unknown as BrandQuestRow[]).map((b) => {
    const priv = Array.isArray(b.brand_quest_private) ? (b.brand_quest_private[0] ?? null) : b.brand_quest_private;
    return { ...b, priv, ended: new Date(b.ends_at).getTime() < now };
  });
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: PILOT_TIME_ZONE, day: "numeric", month: "short" });

// What counts as proof, in a few words.
const kind = (b: BrandQuestRow) => (b.quest_id ? QUESTS[b.quest_id].label : "Post only (hidden from athletes until Milestone 2)");

// Brand quests (Nov 30): the founder lists a brand's quest once the brand agrees in writing.
export default async function AdminBrandsPage({ searchParams }: PageProps<"/admin/brands">) {
  const { supabase } = await requireFounder();
  const { error, saved } = await searchParams;
  const all = await loadBrandQuests(supabase);
  const pending = all.filter((b) => b.status === "pending");
  const rows = all.filter((b) => b.status !== "pending");

  return (
    <div className="admin-panes">
      <section aria-labelledby="brand-requests">
        <h1 id="brand-requests">Requests from brands ({pending.length})</h1>
        {pending.length === 0 ? (
          <p className="muted">
            None waiting. Brands send them from <Link href="/brands">/brands</Link>.
          </p>
        ) : (
          <ul className="rows">
            {pending.map((b) => (
              <li key={b.id} className="brand-request">
                <span>
                  <strong>{b.brand}</strong> · {b.title}
                  {b.brand_instagram ? ` · @${b.brand_instagram}` : ""}
                  <br />
                  <span className="muted small">
                    {kind(b)} · {b.starts_at ? `from ${day(b.starts_at)}` : "from approval"} to {day(b.ends_at)}
                    {b.city ? ` · ${b.city}` : ""}
                  </span>
                  <br />
                  <span className="small">
                    Prize: {b.prize ?? "none"} · {b.winners_count ?? 1} winner{(b.winners_count ?? 1) === 1 ? "" : "s"}
                    {b.winner_rule ? ` · ${WINNER_RULES[b.winner_rule]}` : ""}
                  </span>
                  <br />
                  <span className="small">Coupon: {b.coupon_offer ? `${b.priv?.coupon_code ?? "?"} (${b.coupon_offer})` : "none"}</span>
                  <br />
                  <span className="muted small">Brief: {b.brief}</span>
                  {b.priv && (
                    <>
                      <br />
                      <a className="small" href={`mailto:${b.priv.contact_email}?subject=${encodeURIComponent(`Your LIMITLINE quest: ${b.title}`)}`}>
                        {b.priv.contact_email}
                      </a>
                    </>
                  )}
                </span>
                <span className="brand-request-actions">
                  <form action={reviewBrandRequest}>
                    <input type="hidden" name="id" value={b.id} />
                    <input type="hidden" name="decision" value="approve" />
                    <button className="button button-primary" type="submit">
                      Approve
                    </button>
                  </form>
                  <form action={reviewBrandRequest}>
                    <input type="hidden" name="id" value={b.id} />
                    <input type="hidden" name="decision" value="reject" />
                    <button className="button" type="submit">
                      Reject
                    </button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="muted small">Approve only once the fee is agreed and paid. Approving puts it live for athletes.</p>

        <h2 id="brand-list">Brand quests ({rows.length})</h2>
        {rows.length === 0 ? (
          <p className="muted">None yet. Add the first one once a brand says yes in writing.</p>
        ) : (
          <ul className="rows">
            {rows.map((b) => {
              const ended = b.ended;
              return (
                <li key={b.id}>
                  <span>
                    <strong>{b.brand}</strong> · {b.title}
                    <br />
                    <span className="muted small">
                      {kind(b)} · ends {day(b.ends_at)} · {b.entries?.[0]?.count ?? 0} entries{b.prize ? ` · ${b.prize}` : ""}
                      {b.status === "rejected" ? " · rejected" : ended ? " · ended" : !b.active ? " · closed" : " · live"}
                    </span>
                  </span>
                  {b.status === "live" && (
                    <form action={setBrandQuestActive}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="active" value={b.active ? "false" : "true"} />
                      <button className="button" type="submit">
                        {b.active ? "Close" : "Reopen"}
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="brand-new">
        <h2 id="brand-new" style={{ marginTop: 0 }}>
          New brand quest
        </h2>
        {typeof error === "string" && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {saved === "1" && <p role="status">Saved. It&apos;s live on the Brands tab.</p>}
        {saved === "approved" && <p role="status">Approved. Athletes see it from its start date.</p>}
        {saved === "rejected" && <p role="status">Rejected. Let the brand know by email.</p>}
        <form action={createBrandQuest}>
          <div className="field">
            <label htmlFor="bq-brand">Brand</label>
            <input id="bq-brand" name="brand" required maxLength={60} />
          </div>
          <div className="field">
            <label htmlFor="bq-ig">Brand&apos;s Instagram (for the Collab invite)</label>
            <input id="bq-ig" name="brand_instagram" placeholder="@brand" />
          </div>
          <div className="field">
            <label htmlFor="bq-title">Quest title</label>
            <input id="bq-title" name="title" required maxLength={80} placeholder="Weekend 10K" />
          </div>
          <div className="field">
            <label htmlFor="bq-quest">Which activity counts</label>
            <select id="bq-quest" name="quest_id" required defaultValue="">
              <option value="" disabled>
                Pick a quest type
              </option>
              {QUEST_IDS.map((q) => (
                <option key={q} value={q}>
                  {QUESTS[q].label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="bq-brief">What to post</label>
            <textarea id="bq-brief" name="brief" required maxLength={500} rows={3} placeholder="A 15-second Reel of your finish, with the product in shot." />
          </div>
          <div className="field">
            <label htmlFor="bq-prize">Prize (optional)</label>
            <input id="bq-prize" name="prize" maxLength={160} placeholder="Trail shoes for the 3 best posts" />
          </div>
          <div className="field">
            <label htmlFor="bq-ends">Last day</label>
            <input id="bq-ends" name="ends_on" type="date" required />
          </div>
          <button className="button button-primary button-block" type="submit">
            Add brand quest
          </button>
        </form>
      </section>
    </div>
  );
}
