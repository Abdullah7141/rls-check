import type { Access, Result } from "../types.js";

// A successful HTTP response can still represent zero accessible rows.
export function classify(response: {
  error: { code: string } | null;
  count: number | null;
  status: number;
}): Result["actual"] {
  if (response.error)
    return response.error.code === "42501" &&
      [401, 403].includes(response.status)
      ? "deny"
      : "error";
  if (response.status < 200 || response.status >= 300) return "error";
  return response.count === 1
    ? "allow"
    : response.count === 0
      ? "deny"
      : "error";
}
export function compare(
  expected: Access,
  actual: Result["actual"],
  cleanupFailed = false,
) {
  return expected === actual && !cleanupFailed ? "PASS" : "FAIL";
}
export function exitCode(rows: Result[]) {
  if (!rows.length || rows.some((r) => r.actual === "error" || r.cleanupFailed))
    return 2;
  return rows.some((r) => r.result === "FAIL") ? 1 : 0;
}
