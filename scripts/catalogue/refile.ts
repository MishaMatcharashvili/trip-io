import { parseArgs } from "node:util";
import { neon } from "@neondatabase/serverless";
import {
  REFILED_FROM,
  refiledCategory,
} from "../../src/domain/catalogue/refile.ts";

// Files the catalogue's places under what their names say they are
// (src/domain/catalogue/refile.ts): Gonio Fortress as a fort, the Dadiani
// Palaces as a historic site, a flat in Batumi as lodging, not heritage. New
// places are filed so as they load; this is for the ones already there. A
// curated place keeps its curator's category. Idempotent.
//
//   pnpm catalogue:refile           dry run: lists what would change
//   pnpm catalogue:refile --write   and changes it

const { values: args } = parseArgs({
  options: { write: { type: "boolean", default: false } },
});

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set (run with --env-file=.env)");
}
const sql = neon(process.env.DATABASE_URL);

const filed = (await sql.query(
  `SELECT id, name, category FROM place
   WHERE category = ANY($1) AND tier <> 'curated'`,
  [REFILED_FROM],
)) as { id: string; name: string; category: string }[];

const changes = filed.flatMap((p) => {
  const category = refiledCategory(p.name, p.category);
  return category === p.category ? [] : [{ id: p.id, name: p.name, category }];
});

for (const c of changes) console.log(`${c.category.padEnd(14)} ${c.name}`);

if (args.write && changes.length) {
  await sql.query(
    `UPDATE place SET category = c.category
     FROM json_to_recordset($1::json) AS c(id uuid, category text)
     WHERE place.id = c.id AND place.tier <> 'curated'`,
    [JSON.stringify(changes)],
  );
}
console.log(
  `${changes.length} of ${filed.length} museums and historic sites ${args.write ? "refiled" : "would be refiled (dry run; --write to change)"}`,
);
