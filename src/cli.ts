#!/usr/bin/env node
import { json } from "./output/json.js";
import { Command } from "commander";
import { load } from "./config/load.js";
import { run } from "./runner/run.js";
import { exitCode } from "./runner/compare.js";
import { render } from "./output/table.js";

const program = new Command()
  .name("rls-check")
  .option("--json", "emit a JSON report")
  .description("Check row access in an isolated Supabase test project")
  .option("-c, --config <path>", "config file", "rls-check.config.json")
  .configureOutput({ writeErr: () => {} })
  .exitOverride();
let stage = "arguments";
try {
  program.parse();
  const options = program.opts();
  stage = "configuration";
  const config = load(options.config);
  stage = "connection or authentication";
  const rows = await run(config);
  console.log(options.json ? json(rows) : render(rows));
  process.exitCode = exitCode(rows);
} catch (error) {
  // Commander uses an exception to finish --help.
  if (!(
    error instanceof Error &&
    "code" in error &&
    error.code === "commander.helpDisplayed"
  )) {
    const message = "Check " + stage;
    if (process.argv.includes("--json")) console.log(json([], message));
    else console.error(message);
    process.exitCode = 2;
  }
}
