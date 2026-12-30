import { DurableObject } from "cloudflare:workers";
export class Learner extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS sessions (key TEXT PRIMARY KEY, expires INTEGER)",
    );
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS progress (id TEXT PRIMARY KEY, language TEXT, value TEXT, updated INTEGER)",
    );
  }
  login(key) {
    this.sql.exec("DELETE FROM sessions WHERE expires<=?", Date.now());
    this.sql.exec(
      "INSERT INTO sessions VALUES (?,?)",
      key,
      Date.now() + 604800000,
    );
  }
  logout(key) {
    this.sql.exec("DELETE FROM sessions WHERE key=?", key);
  }
  valid(key) {
    return (
      this.sql
        .exec(
          "SELECT 1 FROM sessions WHERE key=? AND expires>?",
          key,
          Date.now(),
        )
        .toArray().length === 1
    );
  }
  sync(key, lang, patch) {
    if (!this.valid(key)) return null;
    this.ctx.storage.transactionSync(() => {
      for (const [id, r] of Object.entries(patch))
        this.sql.exec(
          "INSERT INTO progress VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value,updated=excluded.updated WHERE excluded.updated>progress.updated",
          id,
          lang,
          JSON.stringify(r),
          Date.parse(r.updatedAt),
        );
    });
    return Object.fromEntries(
      this.sql
        .exec("SELECT id,value FROM progress WHERE language=?", lang)
        .toArray()
        .map((r) => [r.id, JSON.parse(r.value)]),
    );
  }
}
const digest = async (s) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
const cookie = (value, ttl = 604800) =>
  `__Host-study=${value}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${ttl}`;
const home = (p) => (p.startsWith("/korean") ? "/korean/" : "/dutch/");
const redirect = (location, extra = {}) =>
  new Response(null, { status: 303, headers: { location, ...extra } });
const fail = (status) => new Response(null, { status });
async function handle(req, env) {
  const url = new URL(req.url),
    p = url.pathname;
  const post = req.method === "POST";
  if (post && req.headers.get("Origin") !== url.origin) return fail(403);
  if (!post && req.method !== "GET") return fail(405);
  if (!env.ACCOUNTS) return fail(503);
  const accounts = JSON.parse(env.ACCOUNTS);
  const target = home(url.searchParams.get("next") || p);
  if (p === "/login") {
    if (!post) return env.ASSETS.fetch(new URL("/signin/", url));
    if (Number(req.headers.get("content-length")) > 2048) return fail(413);
    const form = new URLSearchParams(await req.text());
    const email = (form.get("email") || "").trim().toLowerCase();
    const id = await digest(email);
    const hash = await digest(email + "\n" + form.get("password"));
    if (
      !accounts[id] ||
      !crypto.subtle.timingSafeEqual(
        new TextEncoder().encode(hash),
        new TextEncoder().encode(accounts[id]),
      )
    )
      return redirect("/login?error=1&next=" + target);
    const token = crypto.randomUUID() + crypto.randomUUID();
    await env.USERS.getByName(id).login(await digest(token));
    return redirect(target, { "Set-Cookie": cookie(id + "." + token) });
  }
  const [, id, token] =
    req.headers
      .get("Cookie")
      ?.match(/(?:^|; *)__Host-study=([a-f0-9]{64})\.([a-f0-9-]{72})(?:;|$)/) ||
    [];
  const user = id && accounts[id] && env.USERS.getByName(id);
  const key = token && (await digest(token));
  if (post && p === "/logout") {
    if (user) await user.logout(key);
    return redirect("/login?next=" + target, { "Set-Cookie": cookie("", 0) });
  }
  if (!user || !(await user.valid(key)))
    return p.startsWith("/api/")
      ? fail(401)
      : redirect("/login?next=" + target);
  const scope = await digest("study:" + id);
  if (p === "/api/user") return Response.json({ scope });
  if (p === "/api/korean" || p === "/api/dutch") {
    if (!post || req.headers.get("X-Study") !== scope) return fail(401);
    if (Number(req.headers.get("content-length")) > 2000000) return fail(413);
    const patch = await req.json().catch(() => null);
    const lang = p.slice(5);
    const pattern =
      lang === "dutch" ? /^NL-[0-9a-f]{16}$/ : /^NIKL2003-[0-9a-f]{16}$/;
    if (
      !patch ||
      typeof patch !== "object" ||
      Array.isArray(patch) ||
      Object.keys(patch).length > 6000
    )
      return fail(400);
    for (const [word, r] of Object.entries(patch))
      if (
        !pattern.test(word) ||
        !r ||
        Object.keys(r).length !== 3 ||
        typeof r.favorite !== "boolean" ||
        !["new", "learning", "mastered"].includes(r.status) ||
        typeof r.updatedAt !== "string" ||
        r.updatedAt.length > 32 ||
        !Number.isFinite(Date.parse(r.updatedAt)) ||
        Date.parse(r.updatedAt) > Date.now() + 300000
      )
        return fail(400);
    const records = await user.sync(key, lang, patch);
    return records ? Response.json({ schemaVersion: 1, records }) : fail(401);
  }
  if (post) return fail(405);
  if (p === "/") return redirect(target);
  url.search = "?release=study1";
  return env.ASSETS.fetch(url);
}
export default {
  async fetch(req, env) {
    const res = await handle(req, env);
    const headers = new Headers(res.headers);
    headers.set("Cache-Control", "private, no-store");
    headers.set("X-Frame-Options", "DENY");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "same-origin");
    return new Response(res.body, { status: res.status, headers });
  },
};
