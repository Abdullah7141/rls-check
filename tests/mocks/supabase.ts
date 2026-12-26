import { vi } from "vitest";

// Mock the transport so the real SDK handles auth headers and PostgREST counts.
export function mockSupabase(mode = "normal") {
  const rows = new Map<string, any>();
  for (const [name, value] of Object.entries({
    SUPABASE_URL: "https://test.invalid",
    SUPABASE_ANON_KEY: "sb_publishable_mock",
    SUPABASE_FIXTURE_KEY: "sb_secret_mock",
    ALICE_EMAIL: "alice",
    BOB_EMAIL: "bob",
    ALICE_PASSWORD: "mock",
    BOB_PASSWORD: "mock",
  }))
    vi.stubEnv(name, value);
  const fetch = vi.fn(async (input: string, init: RequestInit) => {
    const url = new URL(input);
    const body = JSON.parse(String(init.body ?? "{}"));
    if (url.pathname.includes("/auth/")) {
      if (mode === "auth")
        return Response.json({ message: "mock" }, { status: 400 });
      return Response.json({
        user: { id: body.email },
        access_token: body.email,
        refresh_token: "mock",
        expires_in: 3600,
        token_type: "bearer",
      });
    }
    const headers = new Headers(init.headers);
    const admin = headers.get("apikey") === "sb_secret_mock";
    const owner = headers.get("authorization") === "Bearer alice";
    const allowed = admin || owner || mode === "leak";
    const id = body.id ?? url.searchParams.get("id")?.slice(3);
    const method = init.method;
    if (!id) throw Error("Unscoped query");
    if (admin && method === "DELETE" && mode === "cleanup")
      return Response.json({ code: "42501" }, { status: 403 });
    if (!admin && mode === "error")
      return Response.json({ code: "23505", message: "mock" }, { status: 409 });
    if (method === "POST" && !allowed)
      return Response.json({ code: "42501" }, { status: 403 });
    const count = allowed && (rows.has(id) || method === "POST") ? 1 : 0;
    if (count) {
      if (method === "POST") rows.set(id, body);
      if (method === "PATCH") Object.assign(rows.get(id), body);
      if (method === "DELETE") rows.delete(id);
    }
    return new Response(
      method === "GET" ? JSON.stringify(count ? [rows.get(id)] : []) : null,
      {
        status: method === "GET" ? 200 : 204,
        headers: { "Content-Range": "*/" + count },
      },
    );
  });
  vi.stubGlobal("fetch", fetch);
  return { rows, fetch };
}
