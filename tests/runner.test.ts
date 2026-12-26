import { afterEach, it, expect, vi } from "vitest";
import { mockSupabase } from "./mocks/supabase.js";
import { run } from "../src/runner/run.js";
import { exitCode } from "../src/runner/compare.js";
import { load } from "../src/config/load.js";
import { json } from "../src/output/json.js";
import { render } from "../src/output/table.js";

const config = load("examples/rls-check.config.json");
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each([
  ["normal", 0],
  ["leak", 1],
  ["error", 2],
] as const)("runs the entire matrix: %s", async (mode, status) => {
  const db = mockSupabase(mode);
  const results = await run(config);
  expect(results).toHaveLength(12);
  expect(exitCode(results)).toBe(status);
  expect(db.rows.size).toBe(0);
  expect(JSON.parse(json(results)).results).toEqual(results);
  expect(render(results)).toContain(status ? "FAIL" : "12 passed");
  expect(json(results) + render(results)).not.toContain("mock");
});
it("stops on failed cleanup", async () => {
  mockSupabase("cleanup");
  const results = await run(config);
  expect(results).toHaveLength(1);
  expect(results[0].cleanupFailed).toBe(true);
  expect(exitCode(results)).toBe(2);
});
it("fails before fixture setup on auth errors", async () => {
  const db = mockSupabase("auth");
  await expect(run(config)).rejects.toThrow();
  expect(db.rows.size).toBe(0);
});
it("blocks non-test projects before connecting", async () => {
  const db = mockSupabase();
  await expect(
    run({ ...config, isTestProject: false } as any),
  ).rejects.toThrow();
  expect(db.fetch).not.toHaveBeenCalled();
});
