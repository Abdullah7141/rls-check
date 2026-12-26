import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Operation, Target } from "../config/validate.js";
import type { Result } from "../types.js";
import { probe } from "./operations.js";

export async function check(
  admin: SupabaseClient,
  client: SupabaseClient,
  t: Target,
  op: Operation,
  owner: string,
) {
  const id = randomUUID();
  const row = {
    ...t.values,
    id,
    [t.ownerColumn]: owner,
    [t.textColumn]: "rls-check",
  };
  const table = admin.from(t.name);
  async function read() {
    const { error, data } = await table
      .select(`id,${t.ownerColumn},${t.textColumn}`)
      .eq("id", id)
      .maybeSingle();
    if (error) throw Error("Fixture read failed");
    return data as Record<string, unknown> | null;
  }
  let actual: Result["actual"] = "error";
  let cleanupFailed = false;
  let attempted = false;
  try {
    if (await read()) throw Error("Fixture collision");
    attempted = true;
    if (op !== "insert") {
      const setup = await table.insert(row);
      if (setup.error) throw Error("Fixture setup failed");
      const before = await read();
      if (
        before?.[t.ownerColumn] !== owner ||
        before[t.textColumn] !== "rls-check"
      )
        throw Error("Fixture missing");
    }
    const access = await probe(client, t, op, row);
    // Confirm the observed count matches the resulting state.
    const after = await read();
    const absent =
      (op === "delete" && access === "allow") ||
      (op === "insert" && access === "deny");
    const body =
      op === "update" && access === "allow" ? "rls-check-updated" : "rls-check";
    if (
      absent
        ? !after
        : after?.[t.ownerColumn] === owner && after[t.textColumn] === body
    )
      actual = access;
  } catch {
    // Never propagate raw database messages or row data to output.
    actual = "error";
  } finally {
    if (attempted) {
      try {
        const cleanup = await table
          .delete()
          .eq("id", id)
          .eq(t.ownerColumn, owner);
        if (cleanup.error || (await read())) cleanupFailed = true;
      } catch {
        cleanupFailed = true;
      }
    }
  }
  return { actual, cleanupFailed };
}
