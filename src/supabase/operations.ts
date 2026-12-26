import type { SupabaseClient } from "@supabase/supabase-js";
import type { Operation, Target } from "../config/validate.js";
import { classify } from "../runner/compare.js";

// Exact counts avoid requiring SELECT RETURNING on write-only policies.
export async function probe(
  client: SupabaseClient,
  t: Target,
  op: Operation,
  row: { id: string },
) {
  const table = client.from(t.name);
  const options = { count: "exact" } as const;
  switch (op) {
    case "select":
      return classify(await table.select("id", options).eq("id", row.id));
    case "insert":
      return classify(await table.insert(row, options));
    case "update":
      return classify(
        await table
          .update({ [t.textColumn]: "rls-check-updated" }, options)
          .eq("id", row.id),
      );
    case "delete":
      return classify(await table.delete(options).eq("id", row.id));
  }
}
