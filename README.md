# rls-check

See who can read, create, change or delete a row in a Supabase test project. A mismatch fails CI. For example, if Bob can update Alice's note, the report identifies Bob, Alice, the table and the operation.

## Install from source

Use Node.js 20+ (Node 22.12+ recommended for development) and npm.

```sh
git clone https://github.com/Abdullah7141/rls-check.git
cd rls-check
npm ci
npm run build
npm test
node dist/cli.js --help
```

For a shell command, run `npm link` in the built checkout. Then run `rls-check` in a directory containing `rls-check.config.json`. No npm publication is required.

## Prepare a disposable project

1. Use a separate Supabase project with synthetic data and two distinct confirmed password users. Check the URL before running. The CLI requires `isTestProject: true` even for SELECT because it creates and removes a fixture. The flag is your declaration. It cannot detect production.
2. Apply the policies you want to test. The example assumes a public table called `notes` with a UUID primary key named `id`, a UUID `user_id` and writable text `body`. For a fresh disposable database you can try this example in the SQL editor.

```sql
create table public.notes (
  id uuid primary key,
  user_id uuid not null references auth.users(id),
  body text not null
);
alter table public.notes enable row level security;
grant select, insert, update, delete on public.notes to anon, authenticated, service_role;
create policy notes_owner on public.notes for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
```

3. Inject the variables listed in [.env.example](.env.example) into the process through a secret manager or CI. Use the project origin for `SUPABASE_URL`, a publishable or legacy anon key for `SUPABASE_ANON_KEY`, and a separate secret or legacy service_role key for `SUPABASE_FIXTURE_KEY`. Set both users' email and password variables. The CLI reads the environment directly. It does not load dotenv files.
4. Keep the fixture key in trusted server-side environments. It bypasses RLS for fixture setup, verification and cleanup. Only run reviewed code and configurations with these credentials. See [Supabase API keys](https://supabase.com/docs/guides/api/api-keys) and [RLS policies](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Configure access

Run the checked-in example directly or save this as `rls-check.config.json` at the repo root.

```json
{
  "$schema": "./rls-check.schema.json",
  "isTestProject": true,
  "urlEnv": "SUPABASE_URL",
  "anonKeyEnv": "SUPABASE_ANON_KEY",
  "fixtureKeyEnv": "SUPABASE_FIXTURE_KEY",
  "users": [
    {"name":"alice","emailEnv":"ALICE_EMAIL","passwordEnv":"ALICE_PASSWORD"},
    {"name":"bob","emailEnv":"BOB_EMAIL","passwordEnv":"BOB_PASSWORD"}
  ],
  "tables": [{
    "name": "notes",
    "owner": "alice",
    "ownerColumn": "user_id",
    "textColumn": "body",
    "operations": ["select","insert","update","delete"],
    "expect": {
      "anonymous": {"select":"deny","insert":"deny","update":"deny","delete":"deny"},
      "alice": {"select":"allow","insert":"allow","update":"allow","delete":"allow"},
      "bob": {"select":"deny","insert":"deny","update":"deny","delete":"deny"}
    }
  }]
}
```

Each table entry describes one owner's row. INSERT attempts to create a row for that owner, including when another user makes the request. UPDATE changes only the text column. Repeat the entry with another owner and adjust expectations to test both directions. Supply optional `"values": {"category": "demo"}` for additional required scalar fields. Use only synthetic data. Names must be lowercase identifiers beginning with a letter. Include exactly one expectation per actor and selected operation.

```sh
node dist/cli.js --config examples/rls-check.config.json
node dist/cli.js --json > report.json
```

The second command uses the root config. An illustrative excerpt from a run with an overly broad UPDATE policy follows.

```text
┌───────────┬───────┬───────┬───────────┬──────────┬────────┬────────┐
│ User      │ Table │ Owner │ Operation │ Expected │ Actual │ Result │
├───────────┼───────┼───────┼───────────┼──────────┼────────┼────────┤
│ anonymous │ notes │ alice │ select    │ deny     │ deny   │ PASS   │
│ alice     │ notes │ alice │ update    │ allow    │ allow  │ PASS   │
│ bob       │ notes │ alice │ update    │ deny     │ allow  │ FAIL   │
└───────────┴───────┴───────┴───────────┴──────────┴────────┴────────┘
```

JSON contains the same rows. Here is the failed row alone.

```json
{"results":[{"user":"bob","table":"notes","owner":"alice","operation":"update","expected":"deny","actual":"allow","result":"FAIL","cleanupFailed":false}]}
```

| Exit | Meaning |
| --- | --- |
| 0 | All expectations matched |
| 1 | At least one access mismatch |
| 2 | Invalid setup, authentication failure, ambiguous response, query error or cleanup failure |

Setup errors return an empty results array and a sanitized error in JSON mode. Exit 2 takes priority over mismatches.

## What a result means

Each probe gets a fresh random UUID. A separate client checks that it is unused and seeds a known row except for INSERT. The actor client requests an exact count. One affected row means allow. Zero rows or a PostgreSQL permission denial (42501 with HTTP 401/403) means deny, subject to verification of the resulting state. Missing counts, constraint errors and unexpected responses fail the run. This measures effective access, including grants and SELECT visibility. It cannot prove which policy caused the outcome or cover untested rows and columns.

Cleanup runs in a finally block, filters by generated ID and owner, and checks for remaining rows. A cleanup failure stops further probes. Process termination, network outages, or triggers can leave data behind. Use a resettable test database without external side effects, ID rewrites or cascading dependencies. Inspect and reset the test project after an interrupted run.

## GitHub Actions

In this checkout, save the following as `.github/workflows/rls.yml` and configure the seven repository secrets. Replace the example path with your reviewed config as needed. Keep privileged checks on trusted branches. Run only the mocked tests on untrusted pull requests.

```yaml
name: RLS checks
on:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  access:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run build
      - run: npm test
      - name: Check test database
        env:
          SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          SUPABASE_ANON_KEY: ${{ secrets.SUPABASE_ANON_KEY }}
          SUPABASE_FIXTURE_KEY: ${{ secrets.SUPABASE_FIXTURE_KEY }}
          ALICE_EMAIL: ${{ secrets.ALICE_EMAIL }}
          ALICE_PASSWORD: ${{ secrets.ALICE_PASSWORD }}
          BOB_EMAIL: ${{ secrets.BOB_EMAIL }}
          BOB_PASSWORD: ${{ secrets.BOB_PASSWORD }}
        run: node dist/cli.js -c examples/rls-check.config.json --json
```

## Contributing

Start with `src/config`, then follow `src/runner/run.ts` into `src/supabase`. Both renderers in `src/output` use the same result type. Run `npm run schema` after editing the Zod schema. Vitest uses mocked HTTP responses and needs no credentials.

[MIT](LICENSE)
