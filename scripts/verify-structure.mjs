import { existsSync, readFileSync } from "node:fs";

const required = [
  "src/app/page.tsx",
  "src/app/explore/page.tsx",
  "src/app/new/page.tsx",
  "src/app/challenge/[id]/page.tsx",
  "src/app/finding/[id]/page.tsx",
  "src/app/u/[username]/page.tsx",
  "src/lib/github.ts",
  "supabase/migrations/0001_initial.sql",
];

for (const path of required) {
  if (!existsSync(path)) throw new Error(`Missing required MVP file: ${path}`);
}
const sql = readFileSync("supabase/migrations/0001_initial.sql", "utf8");
for (const invariant of ["submit_finding", "apply_finding_transition", "verification_events_no_update", "Self-review is not allowed", "visibility='public'"]) {
  if (!sql.includes(invariant)) throw new Error(`Missing SQL invariant: ${invariant}`);
}
console.log("Git4Vibes MVP structure check passed.");
