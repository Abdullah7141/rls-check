import { it, expect } from "vitest";
import { load } from "../src/config/load.js";
import { validate } from "../src/config/validate.js";

const example = () => load("examples/rls-check.config.json");
it("rejects inline credentials and disabled safeguards", () => {
  expect(() => validate({ ...example(), anonKey: "literal" })).toThrow();
  expect(() => validate({ ...example(), isTestProject: false })).toThrow();
});
it("requires every expectation, including anonymous", () => {
  const c = example();
  delete c.tables[0].expect.anonymous.update;
  expect(() => validate(c)).toThrow();
});
it("prevents fixture fields from overriding the generated ID", () => {
  const c = example();
  c.tables[0].values = { id: "existing" };
  expect(() => validate(c)).toThrow();
});
