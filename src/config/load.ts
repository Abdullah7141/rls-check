import { readFileSync } from "node:fs";
import { validate } from "./validate.js";

// Keep credentials out of config objects and error messages.
export function env(key: string) {
  const value = process.env[key];
  if (!value?.trim()) throw Error("Missing environment variable");
  return value;
}
export function load(path: string) {
  return validate(JSON.parse(readFileSync(path, "utf8")));
}
