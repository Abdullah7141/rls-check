import { writeFileSync } from "node:fs";
import { z } from "zod";
import { schema } from "../src/config/validate.js";
writeFileSync(
  "rls-check.schema.json",
  JSON.stringify(z.toJSONSchema(schema), null, 2) + "\n",
);
