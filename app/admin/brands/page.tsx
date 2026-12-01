import { connection } from "next/server";
import { requireFounder } from "@/lib/data/session";
import { PILOT_TIME_ZONE, QUESTS, QUEST_IDS, type QuestId } from "@/lib/rules/config";
import { createBrandQuest, setBrandQuestActive } from "./actions";

interface BrandQuestRow {
  id: string;
  brand: string;
  brand_instagram: string | null;
  title: string;
  quest_id: QuestId;
  prize: string | null;
  ends_at: string;
  active: boolean;
  entries: { count: number }[];
}

// Every brand quest, newest end date first, marked ended or not.
async function loadBrandQuests(supabase: Awaited<ReturnType<typeof requireFounder>>["supabase"]) {
  const { data } = await supabase
    .from("brand_quests")
    .select("id, brand, brand_instagram, title, quest_id, prize, ends_at, active, entries(count)")
    .order("ends_at", { ascending: false });
  await connection(); // live or ended depends on now
  const now = Date.now();
  return ((data ?? []) as unknown as BrandQuestRow[]).map((b) => ({ ...b, ended: new Date(b.ends_at).getTime() < now }));
}

// Brand quests (Nov 30): the founder lists a brand's quest once the brand agrees in writing.
export default async function AdminBrandsPage({ searchParams }: PageProps<"/admin/brands">) {
  const { supabase } = await requireFounder();
  const { error, saved } = await searchParams;
  const rows = await loadBrandQuests(supabase);

  return (
    <div className="admin-panes">
      <section aria-labelledby="brand-list">
        <h1 id="brand-list">Brand quests ({rows.length})</h1>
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
                      {QUESTS[b.quest_id].label} · ends{" "}
                      {new Date(b.ends_at).toLocaleDateString("en-GB", { timeZone: PILOT_TIME_ZONE, day: "numeric", month: "short" })} ·{" "}
                      {b.entries?.[0]?.count ?? 0} entries{b.prize ? ` · ${b.prize}` : ""}
                      {ended ? " · ended" : !b.active ? " · closed" : " · live"}
                    </span>
                  </span>
                  <form action={setBrandQuestActive}>
                    <input type="hidden" name="id" value={b.id} />
                    <input type="hidden" name="active" value={b.active ? "false" : "true"} />
                    <button className="button" type="submit">
                      {b.active ? "Close" : "Reopen"}
                    </button>
                  </form>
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
