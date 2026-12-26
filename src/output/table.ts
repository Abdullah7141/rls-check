import Table from "cli-table3";
import type { Result } from "../types.js";

export function render(rows: Result[]) {
  const table = new Table({
    head: [
      "User",
      "Table",
      "Owner",
      "Operation",
      "Expected",
      "Actual",
      "Result",
    ],
    style: { head: [], border: [], compact: true },
  });
  for (const r of rows)
    table.push([
      r.user,
      r.table,
      r.owner,
      r.operation,
      r.expected,
      r.actual,
      r.cleanupFailed ? "FAIL (cleanup)" : r.result,
    ]);
  const passed = rows.filter((r) => r.result === "PASS").length;
  return (
    table.toString() +
    `\n${rows.length} checks · ${passed} passed · ${rows.length - passed} failed`
  );
}
