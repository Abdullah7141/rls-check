import type { Operation } from "./config/validate.js";
export type Access = "allow" | "deny";
export interface Result {
  user: string;
  table: string;
  owner: string;
  operation: Operation;
  expected: Access;
  actual: Access | "error";
  result: "PASS" | "FAIL";
  cleanupFailed: boolean;
}
