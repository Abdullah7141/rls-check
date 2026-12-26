import type { Config } from "../config/validate.js";
import type { Result } from "../types.js";
import { connect } from "../supabase/client.js";
import { check } from "../supabase/fixtures.js";
import { compare } from "./compare.js";

export async function run(config: Config) {
  if (config.isTestProject !== true) throw Error("Test project required");
  const { admin, actors } = await connect(config);
  const rows: Result[] = [];
  // Keep fixtures isolated and stop creating rows if cleanup breaks.
  for (const t of config.tables) {
    const owner = actors.find((a) => a.name === t.owner)!.id;
    for (const actor of actors) {
      for (const operation of t.operations) {
        const expected = t.expect[actor.name][operation]!;
        const { actual, cleanupFailed } = await check(
          admin,
          actor.client,
          t,
          operation,
          owner,
        );
        rows.push({
          user: actor.name,
          table: t.name,
          owner: t.owner,
          operation,
          expected,
          actual,
          result: compare(expected, actual, cleanupFailed),
          cleanupFailed,
        });
        if (cleanupFailed) return rows;
      }
    }
  }
  return rows;
}
