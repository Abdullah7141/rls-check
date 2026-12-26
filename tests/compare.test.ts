import { expect, it } from "vitest";
import { classify, compare } from "../src/runner/compare.js";

it.each([
  [200, 1, null, "allow"],
  [204, 0, null, "deny"],
  [200, null, null, "error"],
  [200, 2, null, "error"],
  [403, null, "42501", "deny"],
  [401, null, "42501", "deny"],
  [401, null, "PGRST301", "error"],
  [409, null, "23505", "error"],
  [503, null, null, "error"],
] as const)("interprets %i count=%s code=%s", (status, count, code, access) => {
  const actual = classify({ status, count, error: code ? { code } : null });
  expect(actual).toBe(access);
  for (const expected of ["allow", "deny"] as const) {
    expect(compare(expected, actual)).toBe(
      expected === access ? "PASS" : "FAIL",
    );
    expect(compare(expected, actual, true)).toBe("FAIL");
  }
});
