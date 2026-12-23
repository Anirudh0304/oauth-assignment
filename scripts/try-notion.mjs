// Follows our Notion guide with a real connection. Start it, then open http://localhost:4331 and approve access.
// It never prints or saves the client secret or any token.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const id = process.env.NOTION_CLIENT_ID, secret = process.env.NOTION_CLIENT_SECRET;
if (!id || !secret) {
  console.error("Add NOTION_CLIENT_ID and NOTION_CLIENT_SECRET to .env.local first.");
  process.exit(1);
}
const REDIRECT = "http://localhost:4331/callback";
const API = process.env.NOTION_API ?? "https://api.notion.com";
const state = randomUUID();
const started = Date.now();
const say = (ok, what) => console.log(`${Math.round((Date.now() - started) / 1000)}s ${ok ? "PASS" : "FAIL"} ${what}`);

const token = async (body) => {
  const res = await fetch(`${API}/v1/oauth/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
};
const me = async (access) => (await fetch(`${API}/v1/users/me`, { headers: { Authorization: `Bearer ${access}`, "Notion-Version": "2026-12-01" } })).status;

async function check(code) {
  const first = await token({ grant_type: "authorization_code", code, redirect_uri: REDIRECT });
  const got = first.data;
  say(first.status === 200, `exchange the code (status ${first.status}${got.error ? `, ${got.error}` : ""})`);
  if (first.status !== 200) return false;
  say(!!got.refresh_token, "a refresh token came back");
  const call = await me(got.access_token);
  say(call === 200, `call the API with the access token (status ${call})`);
  if (!got.refresh_token) return false;
  const next = await token({ grant_type: "refresh_token", refresh_token: got.refresh_token });
  say(next.status === 200, `refresh the token (status ${next.status}${next.data.error ? `, ${next.data.error}` : ""})`);
  if (next.status !== 200) return false;
  say(next.data.access_token !== got.access_token && next.data.refresh_token !== got.refresh_token, "both tokens are new after a refresh");
  const again = await me(next.data.access_token);
  say(again === 200, `call the API with the new token (status ${again})`);
  console.log(`INFO the old access token now returns status ${await me(got.access_token)}`);
  return call === 200 && again === 200;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, REDIRECT);
  if (url.pathname === "/") {
    const to = `${API}/v1/oauth/authorize?${new URLSearchParams({ client_id: id, redirect_uri: REDIRECT, response_type: "code", owner: "user", state })}`;
    return res.writeHead(302, { Location: to }).end();
  }
  if (url.pathname !== "/callback") return res.writeHead(404).end();
  const done = (text) => res.writeHead(200, { "Content-Type": "text/plain" }).end(text);
  if (url.searchParams.get("state") !== state) { say(false, "state matches"); return done("This sign-in didn't start here. Open http://localhost:4331 again."); }
  if (url.searchParams.has("error")) { console.log(`INFO Notion returned error=${url.searchParams.get("error")}`); return done("Access wasn't approved. Open http://localhost:4331 to try again."); }
  say(true, "Notion sent the user back with a code");
  const ok = await check(url.searchParams.get("code")).catch((e) => (say(false, e.message), false));
  done(ok ? "It worked. You can close this tab." : "Something failed. The details are in the terminal.");
  server.close(() => process.exit(ok ? 0 : 1));
  server.closeIdleConnections();
});
server.listen(4331, "127.0.0.1", () => console.log("Open http://localhost:4331"));
