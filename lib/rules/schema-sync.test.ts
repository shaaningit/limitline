import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { POST_REJECT_REASONS } from "../posts";
import { QUEST_IDS, QUEST_TEMPLATES, REJECT_REASONS, TEMPLATE_IDS, WINNER_RULES } from "./config";

// The database lists quest ids and reject reasons too; fail if they drift from config.ts.
const migrationsDir = join(__dirname, "../../supabase/migrations");
const sql = readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .map((f) => readFileSync(join(migrationsDir, f), "utf8"))
  .join("\n");

const quoted = (text: string) => [...text.matchAll(/'([a-zA-Z0-9_]+)'/g)].map((m) => m[1]);

describe("database lists match lib/rules/config.ts", () => {
  it("quest ids", () => {
    // The first migration creates the list; later ones add to it.
    const enumBody = sql.match(/create type public\.quest_id as enum \(([^)]*)\)/)![1];
    const added = [...sql.matchAll(/alter type public\.quest_id add value (?:if not exists )?'([a-zA-Z0-9_]+)'/g)].map((m) => m[1]);
    expect([...quoted(enumBody), ...added].sort()).toEqual([...QUEST_IDS].sort());
  });

  // Each `reject_reason in (...)` list belongs to the nearest table named before it.
  const reasonLists = (table: string) =>
    [...sql.matchAll(/reject_reason in\s*\(([^)]*)\)/g)]
      .filter((m) => [...sql.slice(0, m.index).matchAll(/table public\.([a-z_]+)/g)].at(-1)?.[1] === table)
      .map((m) => quoted(m[1]).sort());

  it("reject reasons for activities", () => {
    // Later migrations redefine the list, so the last definition is the one in force.
    expect(reasonLists("entries").at(-1)).toEqual(Object.keys(REJECT_REASONS).sort());
  });

  it("reject reasons for posts", () => {
    expect(reasonLists("posts").at(-1)).toEqual(Object.keys(POST_REJECT_REASONS).sort());
  });

  it("quest templates: the check list and request_brand_quest()'s table", () => {
    const check = sql.match(/template_id text check \(template_id in \(([^)]*)\)\)/)![1];
    expect(quoted(check).sort()).toEqual([...TEMPLATE_IDS].sort());
    const rows = [...sql.matchAll(/\('([a-zA-Z0-9]+)', '([^']*)', '(post_only|activity_and_post)', (null|'[a-zA-Z0-9]+')\)/g)].map((m) => ({
      id: m[1],
      title: m[2],
      proof: m[3],
      questId: m[4] === "null" ? undefined : m[4].slice(1, -1),
    }));
    expect(rows).toEqual(
      TEMPLATE_IDS.map((id) => ({ id, title: QUEST_TEMPLATES[id].title, proof: QUEST_TEMPLATES[id].proof, questId: QUEST_TEMPLATES[id].questId })),
    );
  });

  it("winner rules", () => {
    const list = sql.match(/winner_rule text check \(winner_rule in \(([^)]*)\)\)/)![1];
    expect(quoted(list).sort()).toEqual(Object.keys(WINNER_RULES).sort());
  });
});
