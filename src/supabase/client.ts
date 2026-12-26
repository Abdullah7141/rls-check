import { createClient } from "@supabase/supabase-js";
import { env } from "../config/load.js";
import type { Config } from "../config/validate.js";

// Reject swapped keys before making requests. Supabase verifies the signature.
function key(value: string, role: "anon" | "service_role") {
  if (value.startsWith(role === "anon" ? "sb_publishable_" : "sb_secret_"))
    return value;
  const payload = JSON.parse(
    Buffer.from(value.split(".")[1], "base64url").toString(),
  );
  if (payload.role !== role) throw Error("Wrong API key role");
  return value;
}

export async function connect(c: Config) {
  const url = new URL(env(c.urlEnv));
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
    url.href !== url.origin + "/"
  )
    throw Error("Invalid project URL");
  const anon = key(env(c.anonKeyEnv), "anon");
  const make = (apiKey: string) =>
    createClient(url.origin, apiKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: async (input, init) => {
          try {
            return await fetch(input, {
              ...init,
              redirect: "error",
              signal: AbortSignal.timeout(15000),
            });
          } catch {
            return new Response("Unavailable", { status: 503 });
          }
        },
      },
    });
  const admin = make(key(env(c.fixtureKeyEnv), "service_role"));
  const actors = [{ name: "anonymous", client: make(anon), id: "" }];
  for (const user of c.users) {
    const client = make(anon);
    const { data, error } = await client.auth.signInWithPassword({
      email: env(user.emailEnv),
      password: env(user.passwordEnv),
    });
    if (
      error ||
      !data.user ||
      !data.session ||
      actors.some((a) => a.id === data.user.id)
    )
      throw Error("Invalid test account");
    actors.push({ name: user.name, client, id: data.user.id });
  }
  return { admin, actors };
}
