import { z } from "zod";

const name = z.string().regex(/^[a-z][a-z0-9_]{0,62}$/);
const env = z.string().regex(/^[A-Z_][A-Z0-9_]*$/);
const operation = z.enum(["select", "insert", "update", "delete"]);
const user = z.strictObject({ name, emailEnv: env, passwordEnv: env });
const table = z.strictObject({
  name,
  owner: name,
  ownerColumn: name,
  textColumn: name,
  values: z
    .record(name, z.union([z.string(), z.number(), z.boolean(), z.null()]))
    .optional(),
  operations: z.array(operation).nonempty(),
  expect: z.record(name, z.partialRecord(operation, z.enum(["allow", "deny"]))),
});

// Only fresh fixtures are supported. Even a read check seeds and removes a row.
export const schema = z.strictObject({
  $schema: z.string().optional(),
  isTestProject: z.literal(true),
  urlEnv: env,
  anonKeyEnv: env,
  fixtureKeyEnv: env,
  users: z.array(user).nonempty(),
  tables: z.array(table).nonempty(),
});
export type Config = z.infer<typeof schema>;
export type Target = Config["tables"][number];
export type Operation = z.infer<typeof operation>;

function same(a: string[], b: string[]) {
  return (
    a.length === b.length &&
    new Set(a).size === a.length &&
    b.every((x) => a.includes(x))
  );
}

// JSON Schema handles field types. These checks connect different fields.
export function validate(input: unknown) {
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    throw Error("Invalid config or missing test project confirmation");
  const config = parsed.data;
  const actors = ["anonymous", ...config.users.map((u) => u.name)];
  if (new Set(actors).size !== actors.length) throw Error("Duplicate user");
  for (const t of config.tables) {
    const columns = [
      "id",
      t.ownerColumn,
      t.textColumn,
      ...Object.keys(t.values ?? {}),
    ];
    if (
      new Set(columns).size !== columns.length ||
      !actors.slice(1).includes(t.owner) ||
      !same(Object.keys(t.expect), actors) ||
      !same(t.operations, t.operations) ||
      Object.values(t.expect).some(
        (row) => !same(Object.keys(row), t.operations),
      )
    )
      throw Error("Check owner, columns and expectation matrix");
  }
  return config;
}
