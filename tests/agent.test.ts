import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
// Runs the whole agent against stand-ins for Gemini and Tavily that make mistakes on purpose.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { connectGemini, explain, noAnswer } from "../lib/agent/gemini.ts";
import { checkMcpServer, isPublicAddress, safeUrl, type GetJson } from "../lib/agent/mcp-check.ts";
import { estimate, generateGuide, pickPages, removeFields, reviewItems, slugify, tidyCode, type Progress, type Result } from "../lib/agent/run.ts";
import { connectTavily, markShortRows } from "../lib/agent/web.ts";
import { problems } from "../lib/guide-rules.mjs";
import { DRAFT, startFakeServices } from "./fake-services.mjs";

const mcp = async () => ({ server: "https://mcp.acme-crm.com/mcp", metadata: "https://mcp.acme-crm.com/.well-known/oauth-authorization-server", clientIdDocument: "yes", dynamic: "no" }) as const;
const connect = (url: string) => ({ client: connectGemini("test", url), web: connectTavily("test", url) });
let fake: Awaited<ReturnType<typeof startFakeServices>>;
let result: Extract<Result, { status: "done" }>;
let guide: any;
const stages: string[] = [];

before(async () => {
  fake = await startFakeServices();
  const onProgress = (p: Progress) => void (stages.at(-1) !== p.stage && stages.push(p.stage));
  result = (await generateGuide("Acme", { ...connect(fake.url), checkMcp: mcp, onProgress })) as typeof result;
  guide = result.guide;
});
after(() => fake.close());

const step = (id: string) => guide.steps.find((s: any) => s.id === id);

test("a run gives a guide that passes every rule, through all five stages", () => {
  assert.equal(result.status, "done");
  assert.deepEqual(problems(guide), []);
  assert.equal(guide.slug, "acme-crm");
  assert.deepEqual(stages, ["identify", "research", "check", "write", "review"]);
});

test("facts the page doesn't back never reach the writer", () => {
  const prompt = fake.requests.find((r: any) => r.body.system_instruction.startsWith("You write"))!.body.input;
  assert.doesNotMatch(prompt, /never expire|security assessment|\$100|No https/);
  assert.match(prompt, /Marketplace review takes 5 business days\./);
  assert.equal(result.log.dropped.length, 2);
  assert.ok(!fake.web.some((w: any) => JSON.stringify(w.body).includes("127.0.0.1")));
  assert.match(result.log.dropped.find((d) => d.url.endsWith("/gone"))!.why, /couldn't be opened/);
  assert.equal(result.log.corrected.length, 1);
});

test("a forum called official is treated as another site, and only backs reported times", () => {
  assert.equal(guide.evidence.find((e: any) => e.id === "f6").source, "company_guide");
  assert.equal(guide.verdict.wait.reported.text, "One developer waited three weeks.");
});

test("invented text is corrected once, then removed", () => {
  assert.equal(step("create-app").instruction, "Create the app in Acme's developer portal.");
  assert.doesNotMatch(JSON.stringify(guide), /Launch Rocket|99 years|\$999|evil/);
  assert.equal(step("submit").unknown, true);
  assert.deepEqual(guide.completeness.status, "partial");
  assert.ok(guide.completeness.missing.includes("Step: Submit for review"));
});

test("made-up evidence ids are ignored, and items left with none are removed", () => {
  assert.deepEqual(step("sign-in").evidence, ["f7"]); // also cited f404
  assert.match(step("sign-in").details, /oauth\/authorize/);
  assert.deepEqual(step("sign-in").needs, ["create-app"]);
  assert.ok(!guide.alternatives.some((a: any) => a.kind === "api_key"));
});

test("a contact with no source is left out", () => assert.equal(guide.contact.where, ""));

test("the first run to finish an app keeps its guide", async () => {
  const dir = await mkdtemp(join(tmpdir(), "guides-"));
  process.env.DATA_DIR = dir;
  const { getGuide, saveGuide } = await import("../lib/guides.ts");
  const save = (from: string) => saveGuide({ ...guide, slug: "race", app: { ...guide.app, name: from } }, { from });
  const saved = await Promise.all([save("one"), save("two")]);
  assert.deepEqual([...saved].sort(), [false, true]);
  const kept = saved[0] ? "one" : "two";
  assert.equal((await getGuide("race"))!.app.name, kept);
  assert.equal(JSON.parse(await readFile(join(dir, "runs", "race.json"), "utf8")).from, kept);
  assert.deepEqual(await readdir(join(dir, "guides")), ["race.json"]);
  assert.equal(await saveGuide({ ...guide, slug: "race", app: { ...guide.app, name: "better" } }, { from: "better" }, true), true);
  assert.equal((await getGuide("race"))!.app.name, "better");
  await rm(dir, { recursive: true });
});

test("a bad detail doesn't cost the whole step", () => {
  const g: any = { completeness: { missing: [] }, readiness: [{ limits: ["good", "bad"] }], steps: [{ title: "Create the app", details: "wrong", humanReason: "wrong" }, { title: "x", instruction: "wrong" }] };
  const rejected = removeFields(g, [{ at: "/steps/0/details", item: "/steps/0" }, { at: "/steps/0/humanReason", item: "/steps/0" }, { at: "/readiness/0/limits/1", item: "/readiness/0" }, { at: "/steps/1/instruction", item: "/steps/1" }]);
  assert.deepEqual([...rejected], ["/steps/1"]);
  assert.deepEqual(g.readiness[0].limits, ["good"]);
  assert.deepEqual(g.steps[0], { title: "Create the app", humanReason: "This needs a person." });
  assert.deepEqual(g.completeness.missing, ["Build details for: Create the app"]);
});

test("a bad headline doesn't cost the verdict, but a bad outcome does", () => {
  const make = (): any => ({ app: { name: "Acme" }, outcome: "partner_only", verdict: { headline: "wrong", difficulty: "closed" }, completeness: { missing: [] }, readiness: [], steps: [] });
  const headline = { at: "/verdict/headline", item: "/verdict" };
  const kept = make();
  assert.equal(removeFields(kept, [headline]).size, 0);
  assert.equal(kept.verdict.headline, "Acme only opens OAuth to approved partners.");
  assert.deepEqual([...removeFields(make(), [headline, { at: "/outcome", item: "/verdict" }])], ["/verdict"]);
});

test("every run looks for limits and prices, and the log lists the pages it read", () => {
  assert.ok(fake.web.some((w: any) => /connection limit app certification required/.test(w.body.query)));
  assert.ok(result.log.read.includes("https://docs.acme-crm.com/apps"));
});

test("a second look reads only the new pages, and a page that came back empty is read again", () => {
  const second = fake.requests.find((r: any) => /second look/.test(r.body.input))!.body.input;
  assert.match(second, /Text of https:\/\/docs\.acme-crm\.com\/rejected/);
  assert.doesNotMatch(second, /Text of https:\/\/docs\.acme-crm\.com\/apps/);
  const slow = fake.web.filter((w: any) => w.body.extract_depth === "advanced");
  assert.deepEqual(slow.map((w: any) => w.body.urls), [["https://docs.acme-crm.com/rejected"]]);
});

test("a table row with missing blank cells says so, and other rows stay as they are", () => {
  const table = "| Plan | Free | Core | Plus |\n| --- | --- | --- | --- |\n| Price | 0 | 35 | 245 |\n| Certification | required |\n| Section |\n";
  const lines = markShortRows(`Text\n${table}`).split("\n");
  assert.match(lines[4], /^\| Certification \| required \| \(2 blank cells are missing here/);
  assert.equal(lines.filter((l) => l.includes("missing here")).length, 1);
});

test("code samples written on one line get lines of their own, and good ones don't change", () => {
  assert.equal(tidyCode("Send: ```bash curl https://a.com -d 'x=1'``` It returns a token."), "Send:\n\n```bash\ncurl https://a.com -d 'x=1'\n```\n\nIt returns a token.");
  const good = "Send:\n\n```bash\ncurl https://a.com\n```\n\nThen:\n\n```\nGET /me\n```";
  assert.equal(tidyCode(good), good);
});

test("who needs a review always matches the route", () => assert.equal(guide.approval.requiredFor, "anyone"));

test("MCP support comes from our own test, not the model", () => {
  const alt = guide.alternatives.find((a: any) => a.kind === "mcp");
  assert.deepEqual(alt.registration, { clientIdDocument: "yes", dynamic: "no" });
  assert.equal(guide.evidence.find((e: any) => e.id === "mcp-test").status, "tested");
  assert.match(alt.text, /may be able to connect.*We haven't tried signing in/);
  assert.ok(!reviewItems(guide).some((i) => i.at.startsWith("/alternatives") && i.facts.includes("mcp-test"))); // our own words aren't reviewed
});

test("requests have the right form, and the checker sees only claims and pages", () => {
  for (const { url, body, key } of fake.requests as any[]) {
    assert.match(url, /\/interactions$/);
    assert.equal(body.model, body.generation_config.thinking_level === "low" ? "gemini-3.6-flash" : "gemini-helium");
    assert.equal(key, "test");
    assert.equal(body.store, false);
  }
  assert.ok(fake.web.every((w: any) => w.auth === "Bearer test"));
  const checks = (fake.requests as any[]).filter((r) => r.body.system_instruction.startsWith("You check whether web"));
  assert.equal(checks.length, 2); // five pages opened, four at most in each
  assert.match(checks[0].body.input, /Text of https:\/\/docs\.acme-crm\.com\/tokens/);
  assert.doesNotMatch(checks[0].body.input, /"(source|section)"/);
  assert.equal(result.log.usage.requests, fake.requests.length);
  assert.ok(fake.requests.length <= 10);
});

test("an unknown app gives no guide, and one we already have isn't written again", async () => {
  assert.deepEqual(await generateGuide("nosuchapp", { ...connect(fake.url) }), { status: "not_found" });
  assert.deepEqual(await generateGuide("Acme", { ...connect(fake.url), exists: async () => true }), { status: "exists", slug: "acme-crm" });
});

test("failures are explained without internal details", async () => {
  await assert.rejects(generateGuide("refuse", connect(fake.url)), (e) => /stopped before finishing/.test(explain(e)));
  for (const [options, said] of [[{ geminiStatus: 400 }, /Gemini key doesn't work/], [{ geminiStatus: 403 }, /Gemini key doesn't work/], [{ tavilyStatus: 401 }, /Tavily key doesn't work/], [{ tavilyStatus: 432 }, /web search limit/]] as const) {
    const broken = await startFakeServices(options);
    await assert.rejects(generateGuide("Acme", connect(broken.url)), (e) => said.test(explain(e)) && !/secret/.test(explain(e)), String(said));
    broken.close();
  }
  assert.match(explain({ status: 429 }), /^Gemini is busy/);
  assert.match(explain(new Error("path /etc/x")), /^Something went wrong/);
});

test("when a model's daily limit is used up, the next one takes over and the first is left alone", async () => {
  const tired = await startFakeServices({ usedUp: "gemini-helium" });
  const r = (await generateGuide("Acme", { ...connect(tired.url), checkMcp: mcp })) as typeof result;
  tired.close();
  assert.equal(tired.requests.filter((q: any) => q.body.model === "gemini-helium").length, 1);
  assert.deepEqual(Object.keys(r.log.usage.models).sort(), ["gemini-3.6-flash", "gemini-3.8-flash"]);
});

test("a model that never answers is replaced by the next one", async () => {
  const hung = await startFakeServices({ stuck: "gemini-3.6-flash" });
  const r = (await generateGuide("Acme", { ...connect(hung.url), checkMcp: mcp })) as typeof result;
  hung.close();
  assert.equal(r.status, "done");
  assert.equal(hung.requests.filter((q: any) => q.body.model === "gemini-3.6-flash").length, 1);
});

test("open questions get a second look, and a confirmed answer fills a field the writer left blank", () => {
  assert.equal(guide.approval.ifRejected.text, "A rejected listing can be changed and sent again.");
  const second = fake.requests.find((r: any) => /second look/.test(r.body.input))!.body.input;
  assert.match(second, /- rejection:/);
  assert.match(second, /- before_review:/); // it has a fact, but the model says the answer isn't complete
  assert.ok(fake.web.some((w: any) => w.body.query === "acme install limit by plan"));
  assert.doesNotMatch(second, /- offered:/);
  assert.ok(!JSON.stringify(fake.web).includes("evil.example.com"));
  assert.ok(!result.log.unanswered.includes("rejection") && result.log.unanswered.includes("tokens"));
});

test("an earlier stage can't be unknown when a later one is open, and descriptions aren't permissions", () => {
  assert.deepEqual(guide.readiness.map((r: any) => r.possible), ["yes", "yes", "after_review"]);
  assert.deepEqual(guide.useCase.scopes, ["contacts.write"]);
});

test("a confirmed fact the writer ignored is still shown, with its source", () => {
  assert.deepEqual(guide.notes, [
    { page: "set_up", text: "The authorization address is https://acme-crm.com/oauth/authorize.", evidence: ["f7"] }, // cited, but the reviewer says the text leaves it out
    { page: "set_up", text: "Each user has to connect separately.", evidence: ["f8"] },
  ]);
  assert.ok(guide.evidence.some((e: any) => e.id === "f8" && e.url));
});

test("work estimates don't depend on how the work is split into steps", () => {
  assert.equal(guide.verdict.handsOn.basis, "estimated");
  assert.match(guide.verdict.handsOn.text, /^About 1\.5 to 3\.5 hours: .* Applying for a review is extra\.$/);
  const steps = (...phases: string[]) => phases.map((phase) => ({ phase })) as any;
  assert.deepEqual(estimate(steps("create", "connect")), estimate(steps("create", "create", "connect", "connect", "connect")));
  assert.match(estimate(steps("create", "connect", "first_customers")).text, /^About 2 to 5 hours/);
  assert.equal(estimate([]).basis, "unknown");
});

test("the final check takes two requests, the second on a lighter model", () => {
  const reviews = (fake.requests as any[]).filter((r) => r.body.system_instruction.startsWith("You check a guide"));
  assert.deepEqual(reviews.map((r) => r.body.generation_config.thinking_level), ["medium", "low"]);
  assert.ok(reviews[1].body.input.length < reviews[0].body.input.length);
});

test("when research takes too long, there is no second look", async () => {
  const slow = await startFakeServices();
  const late = await generateGuide("Acme", { ...connect(slow.url), checkMcp: mcp, limits: { researchMs: 0 } });
  slow.close();
  assert.equal(late.status, "done");
  assert.ok(!slow.requests.some((r: any) => /second look/.test(r.body.input)));
});

test("every search gets a turn, and useful official pages come first", () => {
  const lists = [["https://a.com/blog", "https://a.com/docs/1"], ["https://b.com/x", "https://a.com/docs/2#top", "https://a.com/docs/1.md", "https://someone.vercel.app/guides/a"]].map((l) => l.map((url) => ({ url })));
  assert.deepEqual(pickPages(lists, (u) => u.includes("a.com")), { official: ["https://a.com/docs/1", "https://a.com/docs/2", "https://a.com/blog"], others: ["https://b.com/x"] });
});

test("only ordinary public addresses can be requested", async () => {
  for (const bad of ["http://a.com", "https://localhost", "https://127.0.0.1", "https://2130706433", "https://[::1]", "https://a.com:8443", "https://u:p@a.com", "x"]) assert.equal(safeUrl(bad), null, bad);
  for (const bad of ["127.0.0.1", "10.1.1.1", "169.254.169.254", "192.168.0.1", "172.20.0.1", "100.64.0.1", "0.0.0.0", "::1", "::ffff:10.0.0.1", "fe80::1", "fd00::1", "2002:a00:1::", "64:ff9b::a00:1"]) assert.equal(isPublicAddress(bad), false, bad);
  for (const ok of ["8.8.8.8", "2606:4700::1111"]) assert.equal(isPublicAddress(ok), true, ok);
});

test("reads MCP metadata from the authorization server it names", async () => {
  const pages: Record<string, Record<string, unknown>> = {
    "https://mcp.a.com/.well-known/oauth-protected-resource/mcp": { authorization_servers: ["https://auth.a.com"] },
    "https://auth.a.com/.well-known/oauth-authorization-server": { authorization_endpoint: "https://auth.a.com/x", registration_endpoint: "https://auth.a.com/r" },
  };
  const read: GetJson = async (url) => pages[url] ?? null;
  assert.deepEqual(await checkMcpServer("https://mcp.a.com/mcp", read), { server: "https://mcp.a.com/mcp", metadata: "https://auth.a.com/.well-known/oauth-authorization-server", clientIdDocument: "no", dynamic: "yes" });
  assert.equal(await checkMcpServer("https://mcp.b.com", read), null);
});

test("names become safe addresses", () => assert.deepEqual(["Gmail", "Monday.com", "../../etc", "Café & Co"].map(slugify), ["gmail", "monday-com", "etc", "cafe-co"]));

const runWith = async (options: object) => {
  const services = await startFakeServices(options);
  const r = (await generateGuide("Acme", { ...connect(services.url), checkMcp: mcp }).finally(services.close)) as typeof result;
  return r.guide as any;
};

test("two steps with one id are both kept, and later steps wait for both", async () => {
  const [create, signIn, submit] = DRAFT.steps;
  const steps = [create, { ...signIn, id: "connect", details: "" }, { ...signIn, id: "connect", title: "Exchange the code", details: "" }, { ...submit, instruction: "Send it.", needs: ["connect"] }];
  const g = await runWith({ draft: { ...DRAFT, steps } });
  assert.deepEqual(g.steps.map((s: any) => s.id), ["create-app", "connect", "connect-2", "submit"]);
  assert.deepEqual(g.steps[3].needs, ["connect", "connect-2"]);
});

test("a corrected headline that is too long is shortened instead of costing the guide", async () => {
  const g = await runWith({ corrected: { "/verdict/headline": "You can connect 50 accounts today, if each one agrees. ".repeat(6) } });
  assert.ok(g.verdict.headline.length <= 200 && g.verdict.headline.endsWith("…"));
});

test("a guide that is open to everyone never says approval is needed", async () => {
  const ready = { possible: "yes", needs: "An app.", limits: [], evidence: ["f1"] };
  const g = await runWith({ draft: { ...DRAFT, outcome: "self_serve", readiness: { me: ready, first_customers: ready, anyone: ready }, approval: { ...DRAFT.approval, requiredFor: "anyone" } } });
  assert.equal(g.approval.requiredFor, "nothing");
});

test("a page that can't be read later only costs its own facts", async () => {
  const g = await runWith({ noExtraPages: true });
  assert.ok(g.evidence.some((e: any) => e.id === "f1") && !g.evidence.some((e: any) => /security assessment/.test(e.claim)));
});

test("when a check fails for good, the run stops sending requests", async () => {
  const broken = await startFakeServices({ checksFail: 50 });
  try {
    await assert.rejects(generateGuide("Acme", { ...connect(broken.url), checkMcp: mcp, limits: { pagesPerCheck: 1, checksAtOnce: 2 } }));
    const sent = broken.requests.length;
    await new Promise((r) => setTimeout(r, 400));
    assert.equal(broken.requests.length, sent);
  } finally {
    broken.close();
  }
});

test("an MCP address we guessed only counts if a server answers there", async () => {
  const read: GetJson = async () => ({ authorization_endpoint: "https://mcp.a.com/x" });
  for (const status of [404, 200, 403, null]) assert.equal(await checkMcpServer("https://mcp.a.com/mcp", read, async () => status), null, String(status));
  assert.equal((await checkMcpServer("https://mcp.a.com/mcp", read, async () => 401))?.server, "https://mcp.a.com/mcp");
});

test("a timeout is recognised when the build has shortened the error's name", () => {
  const shortened = (message: string) => Object.assign(new Error(message), { name: "eS" });
  assert.equal(noAnswer(shortened("Request timed out: TimeoutError: The operation was aborted due to timeout")), "timeout");
  assert.equal(noAnswer(shortened("Unable to make request: TypeError: fetch failed")), "connection");
  assert.match(explain(shortened("Request timed out")), /took too long/);
  assert.equal(noAnswer(Object.assign(new Error("Request timed out"), { status: 504 })), null);
  assert.equal(noAnswer(new Error("path /etc/x")), null);
});
