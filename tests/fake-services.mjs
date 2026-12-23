// Stands in for Gemini and Tavily, so the agent and the site can be tested without keys or cost.
// The real Gemini SDK is used. It makes the mistakes our checks must catch.
// Run it alone to try the site: node tests/fake-services.mjs 4399 1500
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

const D = "https://docs.acme-crm.com";
const FACTS = [
  { topic: "offered", claim: "Anyone with an Acme account can create an OAuth app.", url: `${D}/apps`, section: "Create an app", source: "official" },
  { topic: "before_review", claim: "An unlisted app can be installed by up to 50 accounts.", url: `${D}/apps`, section: "Limits", source: "official" },
  { topic: "review_time", claim: "Marketplace review takes 5 business days and costs $100.", url: `${D}/review`, section: "Review", source: "official" }, // only partly true
  { topic: "tokens", claim: "Access tokens never expire.", url: `${D}/tokens`, section: "Tokens", source: "official" }, // false
  { topic: "review", claim: "Acme needs a security assessment.", url: `${D}/gone`, section: "Security", source: "official" }, // dead page
  { topic: "reported", claim: "One developer waited three weeks for review.", url: "https://forum.example.com/t/1", section: "Reply 2", source: "official" }, // not official
  { topic: "sign_in", claim: "The authorization address is https://acme-crm.com/oauth/authorize.", url: `${D}/tokens`, section: "Sign in", source: "official" },
  { topic: "api", claim: "No https", url: "http://acme-crm.com", section: "x", source: "official" }, // refused
];
const c = (text, ...evidence) => ({ text, evidence });
const DRAFT = {
  conclusions: [{ id: "c1", claim: "You can sign up your first customers without a review.", basedOn: ["f1", "f2"] }],
  useCase: { summary: "An AI agent that updates Acme contacts.", scopes: ["contacts.write", "reading pages"], changesIf: [c("You only need your own account.", "f1")] },
  outcome: "review_required",
  verdict: {
    headline: "You can connect up to 50 accounts before Acme reviews anything.", difficulty: "moderate", difficultyReason: "Creating the app is self-serve.", startToday: "Create the app.", evidence: ["f1", "c1"],
    handsOn: { text: "", basis: "unknown", evidence: [] },
    waitOfficial: c("5 business days.", "f3"), waitReported: c("One developer waited three weeks.", "f6"), biggestBlocker: c("The 50-account limit.", "f2"),
  },
  alternatives: [{ kind: "mcp", available: "yes", text: "Acme has an MCP server.", evidence: ["mcp-test"] }, { kind: "api_key", available: "yes", text: "Acme has API keys.", evidence: [] }],
  readiness: {
    me: { possible: "unknown", needs: "", limits: [], evidence: [] },
    first_customers: { possible: "yes", needs: "An unlisted app.", limits: ["50 accounts"], evidence: ["f2"] },
    anyone: { possible: "after_review", needs: "A marketplace listing.", limits: [], evidence: ["f3"] },
  },
  decisions: [{ question: "Listed or unlisted?", recommend: "Unlisted", why: "It needs no review.", otherwise: "Submit it for review.", reversible: "unknown", evidence: ["f2"] }],
  steps: [
    { id: "Create App", phase: "create", title: "Create the app", owner: "human", humanReason: "", instruction: "Press the Launch Rocket button.", details: "", doneWhen: "You see a client ID.", needs: [], evidence: ["f1"] },
    { id: "sign-in", phase: "connect", title: "Build sign-in", owner: "agent", humanReason: "", instruction: "Send people to the authorization address.", details: "```\nGET https://acme-crm.com/oauth/authorize\n```\nTokens last 99 years.", doneWhen: "You get a code back.", needs: ["Create App", "ghost"], evidence: ["f7", "f404"] },
    { id: "submit", phase: "approval", title: "Submit for review", owner: "agent_prepares", humanReason: "You accept the terms.", instruction: "Pay the $999 fee.", details: "", doneWhen: "Acme confirms it.", needs: ["sign-in"], evidence: ["f3"] },
  ],
  approval: { requiredFor: "unknown", requirements: [c("A listing page.", "f3")], reviewOfficial: c("5 business days.", "f3"), reviewReported: c("Three weeks, once.", "f6"), ifRejected: c("") },
  blockers: [{ symptom: "Install fails", cause: "You passed 50 accounts.", fix: "Apply for a listing.", evidence: ["f2"] }],
  contact: { where: "Acme's secret hotline", when: "If you're unsure.", draft: "Hello", evidence: ["f404"] },
  unknowns: [{ question: "How long do tokens last?", whyItMatters: "You need to refresh them.", howToResolve: "Create a token and check." }],
};

const CORRECTED = {
  "/steps/0/instruction": "Create the app in Acme's developer portal.",
  "/steps/1/details": "```\nGET https://acme-crm.com/oauth/authorize\n```",
  "/steps/2/instruction": "Pay the $999 fee now.", // still wrong
};

// Gemini: [answer, status]
function reply(body, draft, corrected) {
  const prompt = body.input;
  const system = body.system_instruction;
  const json = (value) => [[{ type: "model_output", content: [{ type: "text", text: JSON.stringify(value) }] }], "completed"];
  if (system.startsWith("You find out which app")) {
    if (/refuse/i.test(prompt)) return [[], "failed"];
    if (/nosuchapp/i.test(prompt)) return json({ found: false, name: "", website: "", developerPortal: "", officialDomains: [] });
    return json({ found: true, name: "Acme CRM", website: "https://www.acme-crm.com", developerPortal: `${D}/portal`, officialDomains: ["acme-crm.com", "https://github.com"] });
  }
  if (system.startsWith("You take facts")) {
    if (!prompt.includes("second look")) return json({ facts: FACTS, next: [{ topic: "before_review", search: "acme install limit by plan", urls: [] }, { topic: "rejection", search: "acme rejected listing", urls: [`${D}/rejected`, "http://127.0.0.1/x", "https://evil.example.com/x"] }] });
    return json({ facts: [FACTS[0], { topic: "consent", claim: "Each user has to connect separately.", url: `${D}/apps`, section: "Note", source: "official" }, { topic: "rejection", claim: "A rejected listing can be changed and sent again.", url: `${D}/rejected`, section: "Questions", source: "official" }], next: [] });
  }
  if (system.startsWith("You check whether web pages")) {
    const claims = JSON.parse(prompt).flatMap((p) => p.claims);
    return json({ results: claims.map(({ id, claim }) => ({ id, relevant: true, section: "", corrected: "", supports: "yes", ...(/never expire/.test(claim) && { supports: "no" }), ...(/\$100/.test(claim) && { supports: "partly", corrected: "Marketplace review takes 5 business days.", section: "Review time" }) })) });
  }
  if (system.startsWith("You write a guide")) return json(draft);
  if (system.startsWith("You check a guide")) {
    const problems = [];
    for (const [, at, text] of prompt.matchAll(/"(\/steps\/\d+\/(?:instruction|details))": "((?:[^"\\]|\\.)*)"/g)) if (/Launch Rocket|99 years|\$999/.test(text)) problems.push({ at, problem: "Not in the facts.", corrected: CORRECTED[at] });
    for (const [at, text] of Object.entries(corrected)) if (prompt.includes(`"${at}"`) && !prompt.includes(text.slice(0, 40))) problems.push({ at, problem: "Not in the facts.", corrected: text });
    return json({ problems: [...problems, { at: "/slug", problem: "x", corrected: "../../evil" }], leftOut: ["f7", "f404"] });
  }
  throw new Error(`Unexpected request: ${system}`);
}

export { DRAFT };
export function startFakeServices({ port = 0, delay = 0, geminiStatus = 200, tavilyStatus = 200, usedUp = "", stuck = "", noExtraPages = false, checksFail = 0, draft = DRAFT, corrected = {} } = {}) {
  const requests = [];
  const web = [];
  let failed = false;
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw || "{}");
    const send = (status, value) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(value));
    if (req.url === "/search" || req.url === "/extract") {
      web.push({ path: req.url, body, auth: req.headers.authorization });
      if (tavilyStatus !== 200) return send(tavilyStatus, { detail: { error: "secret detail" } });
      if (req.url === "/search") return send(200, { results: [{ title: "Acme docs", url: `${D}/apps`, content: "Create an OAuth app" }] });
      if (noExtraPages && body.urls.some((u) => u.endsWith("/gone"))) return send(500, {});
      const [good, bad] = [body.urls.filter((u) => !u.endsWith("/gone")), body.urls.filter((u) => u.endsWith("/gone"))];
      return send(200, { results: good.map((url) => ({ url: `${url}/`, raw_content: url.endsWith("/rejected") && body.extract_depth === "basic" ? "Loading" : `Text of ${url}. This page is long enough to have something to read. ${"More of its text. ".repeat(12)} Our server is https://mcp.acme-crm.com/mcp.` })), failed_results: bad.map((url) => ({ url, error: "404" })) });
    }
    requests.push({ url: req.url, body, key: req.headers["x-goog-api-key"] });
    if (geminiStatus !== 200) return send(geminiStatus, { error: { code: geminiStatus, status: "X", message: geminiStatus === 400 ? "API key not valid. secret detail" : "secret detail" } });
    if (body.model === usedUp || usedUp === "all" || (Array.isArray(usedUp) && usedUp.includes(body.model))) return send(429, { error: { code: 429, message: "limit: 20 requests per day" } });
    // Only the first check fails. The others take longer and succeed.
    if (checksFail && body.system_instruction.startsWith("You check whether web")) {
      if (!failed) return (failed = true), setTimeout(() => send(400, { error: { code: 400, message: "bad request" } }), checksFail);
      await new Promise((r) => setTimeout(r, checksFail * 2));
    }
    if (body.model === stuck || stuck === "all") return; // never answers
    await new Promise((r) => setTimeout(r, delay));
    const [steps, status] = reply(body, draft, corrected);
    send(200, { id: "int_1", object: "interaction", model: body.model, status, steps, usage: { total_input_tokens: 10, total_output_tokens: 5, total_thought_tokens: 2 } });
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${server.address().port}`, requests, web, close: () => (server.close(), server.closeAllConnections()) })));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) console.log((await startFakeServices({ port: Number(process.argv[2]), delay: Number(process.argv[3]) })).url);
