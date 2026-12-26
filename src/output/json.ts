import type { Result } from "../types.js";

// Share the exact result objects with the table renderer.
export function json(results: Result[], error?: string) {
  return JSON.stringify({ results, error });
}
