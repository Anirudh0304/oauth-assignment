// Turns an app name or website into a checked guide. Our code decides the order of the stages, not the model.
import type { GoogleGenAI } from "@google/genai";
import type { Guide } from "../guides.ts";
import { NOT_CONFIRMED, problems, repair } from "../guide-rules.mjs";
import { AgentError, askJson, noUsage, type Usage } from "./gemini.ts";
import { checkMcpServer, getStatus, safeUrl, type McpResult } from "./mcp-check.ts";
import * as P from "./prompts.ts";
import { pageKey, type Web } from "./web.ts";

export type Stage = "identify" | "research" | "check" | "write" | "review";
export type Progress = { stage: Stage; searches: number; pages: number; facts: number; confirmed: number };

type Fact = { id: string; claim: string; url: string; section: string; source: "official" | "company_guide" | "community"; topic: P.Topic };
type FullGuide = Guide & Record<string, unknown>;

/** What happened on the way, kept beside the guide so a person can check a sample. */
export type RunLog = {
  input: string; app: string; startedAt: string; seconds: number; usage: Usage;
  read: string[];
  corrected: { url: string; from: string; to: string }[];
  dropped: { url: string; claim: string; why: string }[];
  rewritten: { at: string; problem: string }[];
  removed: { at: string; problem: string }[];
  /** Questions no confirmed fact answers. */
  unanswered: P.Topic[];
  mcp: McpResult | null;
};
export type Result = { status: "not_found" } | { status: "exists"; slug: string } | { status: "done"; guide: FullGuide; log: RunLog };

type Options = {
  client: GoogleGenAI;
  web: Web;
  onProgress?: (progress: Progress) => void;
  exists?: (slug: string) => Promise<boolean>;
  limits?: Partial<typeof LIMITS>;
  checkMcp?: typeof checkMcpServer;
};

// After researchMs there is no second look. Page length and count keep a guide inside the free plans. The checker gets the same cut of a page as the researcher.
export const LIMITS = { researchMs: 240_000, totalMs: 900_000, searches: 12, pages: 22, pageChars: 30_000, facts: 70, checksAtOnce: 3, pagesPerCheck: 4 };

export const slugify = (name: string) => name.normalize("NFKD").replace(/[^\w\s.-]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
const today = () => new Date().toISOString().slice(0, 10);
const data = (value: unknown) => JSON.stringify(value, null, 1);

const NOT_FOUND = "We didn't find an answer to this.";
// Anyone can publish here, so a page on these never counts as the company's own.
const SHARED_HOSTS = ["github.com", "github.io", "medium.com", "reddit.com", "stackoverflow.com", "substack.com", "youtube.com", "notion.site"];
// Personal projects, including other people's guides like ours. They aren't evidence of what a provider does.
const PERSONAL_HOSTS = ["vercel.app", "netlify.app", "github.io", "github.com", "pages.dev", "web.app", "onrender.com", "replit.app", "lovable.app", "claude.site", "tavily.com", "facebook.com"];
const under = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

/** Orders search results so that every search gets a turn, with pages about building apps first. */
export function pickPages(lists: { url: string }[][], isOfficial: (url: string) => boolean) {
  const turns = Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, i) => lists.flatMap((l) => l[i]?.url ?? [])).flat();
  // The same page often comes up both as HTML and as Markdown.
  const seen = new Set<string>();
  const urls = turns.filter((u) => safeUrl(u)).map(pageKey).filter((u) => {
    const same = u.replace(/[?&](utm_\w+|from|geocode|eu_nc)=[^&]*/g, "").replace(/(\/index)?\.(md|html)$/, "").replace("://www.", "://");
    return !seen.has(same) && seen.add(same);
  });
  const useful = (u: string) => /doc|dev|api|oauth|auth|app|integrat|marketplace|review|partner|mcp/i.test(u);
  const official = urls.filter(isOfficial);
  return { official: [...official.filter(useful), ...official.filter((u) => !useful(u))], others: urls.filter((u) => !isOfficial(u) && !PERSONAL_HOSTS.some((h) => under(new URL(u).hostname, h))) };
}

export async function generateGuide(input: string, { client, web, onProgress, exists, limits: given, checkMcp = checkMcpServer }: Options): Promise<Result> {
  const limits = { ...LIMITS, ...given };
  const started = Date.now();
  const stop = new AbortController();
  const signal = AbortSignal.any([AbortSignal.timeout(limits.totalMs), stop.signal]);
  const usage = noUsage();
  const progress: Progress = { stage: "identify", searches: 0, pages: 0, facts: 0, confirmed: 0 };
  const report = (change: Partial<Progress> = {}) => onProgress?.(Object.assign(progress, { searches: usage.searches, pages: usage.pages }, change));
  const call = { signal, usage };
  report();

  const search = async (query: string, until = signal) => {
    usage.searches++;
    report();
    return web.search(query, until);
  };
  const pages = new Map<string, string>();
  const readPages = async (urls: string[], until = signal) => {
    const wanted = [...new Set(urls.map(pageKey))].filter((u) => !pages.has(u));
    for (let i = 0; i < wanted.length; i += 20) for (const [url, text] of await web.read(wanted.slice(i, i + 20), until)) pages.set(url, text.slice(0, limits.pageChars));
    usage.pages = pages.size;
    report();
  };

  // 1. Identify
  const found = await Promise.all([search(`${input} official website`), search(`${input} developer documentation OAuth app`)]);
  const app = await askJson<P.Identified>(client, {
    ...call, system: P.IDENTIFY, prompt: `The input: ${data(input)}\n\nSearch results:\n${data(found.flat())}`, schema: P.IDENTIFY_SHAPE, effort: "low",
  });
  // Keep the portal address only if the search really returned it.
  if (!found.flat().some((r) => app.developerPortal && data(r).includes(pageKey(app.developerPortal)))) app.developerPortal = "";
  const slug = slugify(app.name);
  if (!app.found || !slug) return { status: "not_found" };
  if (await exists?.(slug)) return { status: "exists", slug };
  const domains = [app.website, ...app.officialDomains].flatMap((d) => {
    const address = d.includes("://") ? d : `https://${d}`;
    const host = safeUrl(address)?.hostname.replace(/^www\./, "");
    return host && !SHARED_HOSTS.some((s) => under(host, s)) ? [host] : [];
  });
  const isOfficial = (url: string) => {
    const host = new URL(url).hostname;
    return domains.some((d) => under(host, d)) || host === "docs.composio.dev";
  };

  // 2. Research. Our code searches and opens pages. The model only reads, so every fact comes from a page we hold.
  report({ stage: "research" });
  const researchStarted = Date.now();
  const facts: Fact[] = [];
  const composio = `https://docs.composio.dev/toolkits/${slug.replaceAll("-", "")}`;
  const save = (given: unknown) => {
    for (const f of Array.isArray(given) ? given : []) {
      const url = typeof f?.url === "string" && safeUrl(f.url);
      if (!url || typeof f.claim !== "string" || !f.claim.trim() || facts.length >= limits.facts) continue;
      url.hash = "";
      if (facts.some((x) => x.url === url.href && x.claim === f.claim.trim())) continue;
      const source = f.source === "official" && !isOfficial(url.href) ? "company_guide" : ["official", "company_guide"].includes(f.source) ? f.source : "community";
      facts.push({ id: `f${facts.length + 1}`, claim: f.claim.trim(), url: url.href, section: String(f.section || "Page"), source, topic: f.topic in P.TOPICS ? f.topic : "api" });
    }
    report({ facts: facts.length });
  };
  const extract = async (from: Iterable<[string, string]>, note = "") => {
    const { facts: given, next } = await askJson<P.Extracted>(client, {
      ...call, system: P.EXTRACT, schema: P.EXTRACT_SHAPE, effort: "medium", maxTokens: 32_000,
      prompt: `The app: ${data(app)}\n\n${note}Pages:\n${data([...from].map(([url, text]) => ({ url, text })))}`,
    });
    save(given);
    return next;
  };

  const [forum, ...searches] = await Promise.all([
    search(`${app.name} OAuth app approval took weeks developer forum`),
    search(`${app.name} ${P.TOPICS.limits.search}`),
    search(`${app.name} marketplace submit app for review requirements`),
    search(`${app.name} OAuth authorization URL access token refresh scopes`),
    search(`${app.name} official MCP server developers`),
  ]);
  const { official } = pickPages([...searches, ...found, forum], isOfficial);
  const { others } = pickPages([forum], isOfficial);
  await readPages([...official.slice(0, 11), ...others.slice(0, 2), composio]);
  if (!pages.size) throw new AgentError(`We couldn't find any developer documentation for ${app.name}.`);
  const next = await extract(pages);

  // A second look, for the questions that still have no fact, and the ones the model says are only partly answered.
  const unanswered = (from: Fact[]) => (Object.keys(P.TOPICS) as P.Topic[]).filter((t) => !from.some((f) => f.topic === t));
  const none = unanswered(facts);
  const open = (Object.keys(P.TOPICS) as P.Topic[]).filter((t) => none.includes(t) || next.some((n) => n.topic === t));
  if (open.length && Date.now() - researchStarted < limits.researchMs) {
    try {
      const hints = next.filter((n) => open.includes(n.topic));
      const queries = open.map((t) => hints.find((h) => h.topic === t)?.search.trim() || `${app.name} ${P.TOPICS[t].search}`);
      const more = pickPages(await Promise.all(queries.slice(0, limits.searches - usage.searches).map((q) => search(q))), isOfficial);
      const linked = hints.flatMap((h) => h.urls).flatMap((u) => safeUrl(u)?.href ?? []).filter(isOfficial);
      const fresh = [...new Set([...linked.slice(0, 4), ...more.official.slice(0, 5), ...more.others.slice(0, 1)].map(pageKey))].filter((u) => !pages.has(u));
      const before = new Set(pages.keys());
      await readPages(fresh.slice(0, Math.max(0, limits.pages - pages.size)));
      // Only the new pages. With the old ones added, the answer took minutes and said little about the new ones.
      const added = [...pages].filter(([url]) => !before.has(url));
      if (added.length) await extract(added, `This is a second look, at new pages. These questions have no full answer yet, so look for them first:\n${open.map((t) => `- ${t}: ${P.TOPICS[t].ask}`).join("\n")}\n\nAlready saved, so don't repeat them:\n${data(facts.map((f) => f.claim))}\n\n`);
    } catch (error) {
      if (signal.aborted || !facts.length) throw error;
      console.error(`Second look for ${slug} failed:`, error);
    }
  }
  if (!facts.length) throw new AgentError(`We opened ${app.name}'s pages but found nothing about OAuth apps on them.`);

  // Our own test of an MCP server, if the provider's docs give an address.
  let mcp: McpResult | null = null;
  const servers = new Set([...pages].flatMap(([url, text]) => (isOfficial(url) ? text.match(/https:\/\/(?:mcp\.[\w.-]+\w(?:\/[\w-]+)*|[\w.-]+\w\/mcp\b(?:\/[\w-]+)*)/g) ?? [] : [])).filter((u) => safeUrl(u) && isOfficial(u) && !u.includes("composio.dev")));
  // Providers usually put it here, even when the pages we opened don't mention it.
  const guesses = domains.slice(0, 2).map((d) => `https://mcp.${d}/mcp`).filter((g) => !servers.has(g));
  for (const server of [...servers, ...guesses].slice(0, 4)) if ((mcp = await (guesses.includes(server) ? checkMcp(server, undefined, getStatus) : checkMcp(server)))) break;

  // Composio's page says in one line whether it has a managed app, so read that ourselves.
  if (/Composio-managed OAuth available/i.test(pages.get(pageKey(composio)) ?? "")) {
    save([{ claim: `${MANAGED} for ${app.name}.`, url: composio, section: "Authentication Details", source: "official", topic: "alternatives" }]);
  }

  // 3. Check each fact against its page. The checker sees only the claim and the page.
  report({ stage: "check" });
  const log: RunLog = { input, app: app.name, startedAt: new Date(started).toISOString(), seconds: 0, usage, read: [], corrected: [], dropped: [], rewritten: [], removed: [], unanswered: [], mcp };
  await readPages(facts.map((f) => f.url)).catch((error) => {
    if (signal.aborted) throw error;
    console.error(`Reading more pages for ${slug} failed:`, error); // the facts from pages we hold can still be checked
  });
  const good: Fact[] = [];
  const drop = (f: Fact, why: string) => void log.dropped.push({ url: f.url, claim: f.claim, why });
  const byPage = [...Map.groupBy(facts, (f) => pageKey(f.url))].filter(([url, group]) => {
    if (!pages.has(url)) group.forEach((f) => drop(f, "The page couldn't be opened."));
    return pages.has(url);
  });
  const queue = Array.from({ length: Math.ceil(byPage.length / limits.pagesPerCheck) }, (_, i) => byPage.slice(i * limits.pagesPerCheck, (i + 1) * limits.pagesPerCheck));
  await Promise.all(Array.from({ length: limits.checksAtOnce }, async () => {
    for (let batch = queue.shift(); batch; batch = queue.shift()) {
      const checked = await askJson<P.Checked>(client, {
        ...call, system: P.CHECK, schema: P.CHECK_SHAPE, effort: "low",
        prompt: data(batch.map(([url, group]) => ({ page: url, text: pages.get(url), claims: group.map(({ id, claim }) => ({ id, claim })) }))),
      }).catch((error) => {
        if (signal.aborted || !(error instanceof AgentError)) throw error;
        return null;
      });
      for (const f of batch.flatMap(([, group]) => group)) {
        const result = checked?.results.find((r) => r.id === f.id);
        if (!result) drop(f, "The check didn't finish.");
        else if (!result.relevant) drop(f, "The page is about something else.");
        else if (result.supports === "no") drop(f, "The page doesn't say this.");
        else if (result.supports === "partly" && !result.corrected.trim()) drop(f, "The page only says part of this.");
        else {
          const claim = result.supports === "partly" ? result.corrected.trim() : f.claim;
          if (claim !== f.claim) log.corrected.push({ url: f.url, from: f.claim, to: claim });
          good.push({ ...f, claim, section: result.section.trim() || f.section });
        }
      }
      report({ confirmed: good.length });
    }
  })).catch((error) => {
    stop.abort(error); // or the other workers keep sending requests
    throw error;
  });
  good.sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
  if (!good.length) throw new AgentError(`We found pages about ${app.name}, but couldn't confirm any facts from them.`);

  // 4. Write, from confirmed facts only
  report({ stage: "write" });
  log.unanswered = unanswered(good);
  const known: { id: string; claim: string; source: string; topic: string }[] = good.map(({ id, claim, source, topic }) => ({ id, claim, source, topic }));
  if (mcp) known.push({ id: "mcp-test", claim: mcpClaim(app.name, mcp), source: "tested by us", topic: "alternatives" });
  const draft = await askJson<P.Draft>(client, {
    ...call, system: P.WRITE, prompt: `The app: ${data({ name: app.name, website: app.website, developerPortal: app.developerPortal })}\n\nFacts:\n${data(known)}\n\nQuestions with no confirmed answer:\n${log.unanswered.map((t) => `- ${P.TOPICS[t].ask}`).join("\n") || "None"}`,
    schema: P.WRITE_SHAPE, effort: "medium", maxTokens: 40_000,
  });
  const guide = assemble(app, slug, draft, good, mcp);

  // 5. Review the text against the facts. The reviewer corrects what it rejects, and a second look at only those fields decides if they stay.
  report({ stage: "review" });
  let unsaid = new Set<string>();
  const review = async (effort: "medium" | "low", only?: Set<string>) => {
    const items = reviewItems(guide).filter((i) => !only || only.has(i.at));
    const { problems, leftOut } = await askJson<P.Reviewed>(client, { ...call, system: P.REVIEW, prompt: `Facts:\n${data(known)}\n\nConclusions:\n${data(draft.conclusions)}\n\nItems:\n${data(items)}`, schema: P.REVIEW_SHAPE, effort });
    if (!only) unsaid = new Set(leftOut);
    return problems.flatMap((p) => {
      const item = items.find((i) => p.at in i.fields);
      return item ? [{ ...p, item: item.at }] : [];
    });
  };
  let bad = await review("medium");
  const fixed = bad.filter((p) => !isFixedValue(p.at) && p.corrected.trim());
  if (fixed.length) {
    for (const { at, corrected } of fixed) write(guide, at, at === "/verdict/headline" ? shorten(corrected.trim()) : corrected.trim());
    log.rewritten = fixed.map(({ at, problem }) => ({ at, problem }));
    bad = [...bad.filter((p) => !fixed.includes(p)), ...(await review("low", new Set(fixed.map((p) => p.item))))];
  }
  log.removed = bad.map(({ at, problem }) => ({ at, problem }));

  const rejected = removeFields(guide, bad);
  const finished = repair(dropExtras(guide, rejected), { rejected }) as FullGuide;
  // This follows from the route, so the two can never disagree.
  const reviewed = finished.readiness.find((r) => r.possible === "after_review");
  if (reviewed) finished.approval.requiredFor = reviewed.level === "anyone" ? "anyone" : "first_customers";
  else if (finished.readiness.every((r) => r.possible === "yes")) finished.approval.requiredFor = "nothing";
  if (finished.verdict.handsOn.basis === "unknown") finished.verdict.handsOn = estimate(finished.steps);
  for (const s of finished.steps as { details?: string }[]) if (s.details) s.details = tidyCode(s.details);
  addNotes(finished, good, guide.evidence, unsaid);
  const wrong = problems(finished);
  if (wrong.length) {
    console.error(`Guide for ${slug} failed our rules:`, wrong);
    throw new AgentError("The finished guide didn't pass our checks, so we didn't publish it. Try again.");
  }
  log.read = [...pages.keys()];
  log.seconds = Math.round((Date.now() - started) / 1000);
  return { status: "done", guide: finished, log };
}

const mcpClaim = (name: string, m: McpResult) => {
  const [doc, dynamic] = [m.clientIdDocument === "yes", m.dynamic === "yes"];
  const methods = doc && dynamic ? "both automatic registration methods: client ID metadata documents and the older dynamic registration" : doc ? "client ID metadata documents, but not dynamic registration" : dynamic ? "dynamic registration, but not client ID metadata documents" : "neither automatic registration method";
  return `${name}'s MCP server at ${m.server} advertises ${methods}.`;
};

/**
 * Working time until customers can connect, for one developer with a coding agent. A rough rule for the kind of work,
 * not the number of steps, because two runs for one app can split the same work into two steps or five.
 */
export function estimate(steps: Pick<Guide["steps"][number], "phase">[]): Guide["verdict"]["handsOn"] {
  const has = (phase: string) => steps.some((s) => s.phase === phase);
  if (!has("create") && !has("connect")) return { text: NOT_CONFIRMED, basis: "unknown", evidence: [] };
  const [range, opening] = has("first_customers") ? ["2 to 5 hours", ", and 30 to 60 minutes to open it to customers"] : ["1.5 to 3.5 hours", ""];
  const text = `About ${range}: 15 to 30 minutes to create the app${opening ? "," : " and"} 1 to 3 hours to build and test sign-in with a coding agent${opening}.${has("approval") ? " Applying for a review is extra." : ""}`;
  return { text, basis: "estimated", evidence: [] };
}

/** Adds every confirmed official fact the finished guide doesn't use, or cites without saying (`unsaid`), so nothing we found is lost. */
export function addNotes(guide: FullGuide, facts: Pick<Fact, "id" | "claim" | "source" | "topic">[], evidence: Guide["evidence"], unsaid = new Set<string>()) {
  const used = new Set(guide.evidence.map((e) => e.id));
  const left = facts.filter((f) => f.source === "official" && (!used.has(f.id) || unsaid.has(f.id)) && evidence.some((e) => e.id === f.id));
  if (!left.length) return;
  guide.notes = left.map((f) => ({ page: P.TOPICS[f.topic].page, text: f.claim, evidence: [f.id] }));
  guide.evidence.push(...left.filter((f) => !used.has(f.id)).map((f) => evidence.find((e) => e.id === f.id)!));
}

/** If customers can connect without a review, so can you. The writer sometimes leaves the earlier stage blank. */
function fillReadiness(given: P.Draft["readiness"]) {
  const levels = ["me", "first_customers", "anyone"] as const;
  return levels.map((level, i) => {
    const later = levels.slice(i + 1).find((l) => given[l].possible === "yes" && given[l].evidence.length);
    const blank = given[level].possible === "unknown" || !given[level].evidence.length;
    const { possible, needs, evidence } = given[blank && later ? later : level];
    return { level, possible, needs, limits: given[level].limits, evidence };
  });
}

/** Puts code samples on lines of their own. Some models write a whole sample on one line, which Markdown shows as running text. */
export const tidyCode = (text: string) => text.replace(/[ \t]*```(\w+)[ \t]+(\S[\s\S]*?)\s*```[ \t]*/g, "\n\n```$1\n$2\n```\n\n").replace(/\n{3,}/g, "\n\n").trim();

const MANAGED = "Composio-managed OAuth is available";

/** The two alternatives we check ourselves are always listed. Ones we know nothing about are left out. */
function alternatives(name: string, given: P.Draft["alternatives"], facts: Fact[], mcp: McpResult | null) {
  const out: object[] = given.filter((a) => a.evidence.length && a.kind !== "mcp" && a.kind !== "composio_managed");
  const managed = facts.find((f) => f.claim.startsWith(MANAGED));
  if (managed) out.unshift({ kind: "composio_managed", available: "yes", text: `Composio has a managed OAuth app for ${name}, so you can start without registering your own.`, evidence: [managed.id] });
  const written = given.find((a) => a.kind === "mcp" && a.evidence.length);
  if (mcp) {
    const automatic = mcp.clientIdDocument === "yes" || mcp.dynamic === "yes";
    const text = `${name} has an MCP server at \`${mcp.server}\`. ${automatic ? "It advertises automatic registration, so an agent may be able to connect without you registering an app. We haven't tried signing in." : "It doesn't offer automatic registration, so you still have to register with the provider."}`;
    out.push({ kind: "mcp", available: "yes", text, registration: { clientIdDocument: mcp.clientIdDocument, dynamic: mcp.dynamic }, evidence: ["mcp-test"] });
  } else if (written) out.push({ ...written, registration: { clientIdDocument: "unknown", dynamic: "unknown" } });
  return out;
}

/** Our format allows a headline 200 characters. */
const shorten = (text: string) => (text.length > 200 ? `${text.slice(0, 199).replace(/\s+\S*$/, "")}…` : text);

/** Builds a guide in our format. The model never supplies links, dates, check results or labels. */
export function assemble(app: P.Identified, slug: string, draft: P.Draft, facts: Fact[], mcp: McpResult | null): FullGuide {
  const checkedAt = today();
  const factIds = new Set([...facts.map((f) => f.id), ...(mcp ? ["mcp-test"] : [])]);
  const claim = ({ text, evidence }: { text: string; evidence: string[] }) => (evidence.length ? { text, evidence } : { text: NOT_FOUND, unknown: true, evidence: [] });
  const url = (value: string) => safeUrl(value)?.href ?? null;

  // One id for each step, in order. The writer sometimes gives two steps the same one.
  const ids: string[] = [];
  for (const s of draft.steps) {
    const base = slugify(s.id || s.title) || "step";
    let id = base;
    for (let n = 2; ids.includes(id); n++) id = `${base}-${n}`;
    ids.push(id);
  }
  const needed = (from: string) => draft.steps.flatMap((s, i) => (from && s.id === from ? ids[i] : []));
  // Ignore ids that don't exist. The review still compares the text with the facts that do.
  const real = new Set([...factIds, ...draft.conclusions.map((c) => c.id)]);
  draft = JSON.parse(JSON.stringify(draft), (key, value) => (key === "evidence" || key === "basedOn" ? value.filter((id: string) => real.has(id)) : value));
  const { verdict: v, approval: a } = draft;
  // If the writer left one of these blank although we have a confirmed fact for it, use the fact as it is.
  const fill = (given: { text: string; evidence: string[] }, topic: P.Topic) => {
    const answers = facts.filter((f) => f.topic === topic && f.source === "official").slice(0, 2);
    return claim(given.evidence.length || !answers.length ? given : { text: answers.map((f) => f.claim).join(" "), evidence: answers.map((f) => f.id) });
  };

  return {
    schemaVersion: 4,
    slug,
    app: { name: app.name, website: url(app.website), developerPortal: url(app.developerPortal) },
    // A real permission name never has a space in it. "Reading pages" is a description.
    useCase: { ...draft.useCase, scopes: draft.useCase.scopes.filter((s) => !/\s/.test(s.trim())) },
    outcome: draft.outcome,
    completeness: { status: "complete", missing: [] },
    checkedAt,
    verdict: {
      headline: shorten(v.headline),
      difficulty: v.difficulty, difficultyReason: v.difficultyReason,
      handsOn: v.handsOn.basis === "provider_stated" && v.handsOn.evidence.length ? v.handsOn : { text: NOT_CONFIRMED, basis: "unknown", evidence: [] },
      wait: { official: fill(v.waitOfficial, "review_time"), reported: claim(v.waitReported) },
      biggestBlocker: claim(v.biggestBlocker),
      startToday: v.startToday, evidence: v.evidence,
    },
    alternatives: alternatives(app.name, draft.alternatives, facts, mcp) as Guide["alternatives"],
    readiness: fillReadiness(draft.readiness),
    decisions: draft.decisions,
    steps: draft.steps.map(({ humanReason, details, ...s }, i) => ({
      ...s, id: ids[i], title: s.title.replaceAll("`", ""), needs: [...new Set(s.needs.flatMap(needed))],
      ...(s.owner !== "agent" && { humanReason: humanReason || "This needs a person." }),
      ...(details.trim() && { details }),
    })),
    approval: { requiredFor: a.requiredFor, requirements: a.requirements, reviewTime: { official: fill(a.reviewOfficial, "review_time"), reported: claim(a.reviewReported) }, ifRejected: fill(a.ifRejected, "rejection") },
    blockers: draft.blockers,
    contact: { where: draft.contact.evidence.length ? draft.contact.where : "", when: draft.contact.when, draft: draft.contact.draft },
    unknowns: draft.unknowns,
    evidence: [
      ...facts.map(({ topic, ...f }) => ({ ...f, status: "sourced", check: { link: "ok", relevant: "yes", supports: "yes", by: "agent" }, checkedAt })),
      ...(mcp ? [{ id: "mcp-test", status: "tested", claim: mcpClaim(app.name, mcp), attempt: `We requested ${mcp.metadata} without signing in.`, checkedAt }] : []),
      ...draft.conclusions.filter((c) => !factIds.has(c.id)).map((c) => ({ ...c, status: "inferred", checkedAt })),
    ],
  } as unknown as FullGuide;
}

const FIXED = /\/(outcome|difficulty|available|possible|reversible|requiredFor|scopes\/\d+)$/;
const isFixedValue = (at: string) => FIXED.test(at);

const parts = (at: string) => at.split("/").slice(1);
const read = (root: unknown, at: string) => parts(at).reduce<any>((node, key) => node?.[key], root);
function write(root: unknown, at: string, value: string) {
  const keys = parts(at);
  const last = keys.pop()!;
  const node = keys.reduce<any>((n, key) => n?.[key], root);
  if (typeof node?.[last] === "string") node[last] = value;
}

/** Every piece of text a reviewer should compare with the facts, with an address for each field. */
export function reviewItems(guide: FullGuide): { at: string; fields: Record<string, string>; facts: string[] }[] {
  const items: { at: string; fields: Record<string, string>; facts: string[] }[] = [];
  const skip = new Set(["evidence", "basedOn", "id", "kind", "level", "phase", "needs", "basis", "registration"]);
  const collect = (node: any, at: string, fields: Record<string, string>) => {
    for (const [key, value] of Object.entries(node)) {
      const here = `${at}/${key}`;
      if (typeof value === "string" && (!skip.has(key) || (key === "needs" && at.startsWith("/readiness")))) fields[here] = value;
      else if (Array.isArray(value) && value.every((v) => typeof v === "string") && !skip.has(key)) value.forEach((v, i) => (fields[`${here}/${i}`] = v));
    }
    return fields;
  };
  const add = (node: any, at: string) => {
    if (!node.unknown) items.push({ at, fields: collect(node, at, {}), facts: node.evidence ?? [] });
  };
  const g = guide as any;
  add(g.verdict, "/verdict");
  items[0].fields["/outcome"] = g.outcome;
  if (g.verdict.handsOn.basis === "provider_stated") add(g.verdict.handsOn, "/verdict/handsOn");
  for (const at of ["/verdict/biggestBlocker", "/verdict/wait/official", "/verdict/wait/reported", "/approval/reviewTime/official", "/approval/reviewTime/reported", "/approval/ifRejected", "/useCase", "/contact"]) add(read(g, at), at);
  for (const at of ["/readiness", "/decisions", "/steps", "/blockers", "/approval/requirements", "/useCase/changesIf", "/unknowns"]) read(g, at).forEach((n: unknown, i: number) => add(n, `${at}/${i}`));
  // Our code writes the text about its own MCP test, so there is nothing to review.
  g.alternatives.forEach((a: any, i: number) => a.evidence[0] !== "mcp-test" && add(a, `/alternatives/${i}`));
  items.push({ at: "/approval/requiredFor", fields: { "/approval/requiredFor": g.approval.requiredFor }, facts: [] });
  g.evidence.forEach((e: any, i: number) => {
    if (e.status === "inferred") items.push({ at: `/evidence/${i}`, fields: { [`/evidence/${i}/claim`]: e.claim }, facts: e.basedOn });
  });
  return items;
}

// Said in our own words when the outcome passed the review but the sentence around it didn't.
const PLAIN: Record<string, (name: string) => string> = {
  self_serve: (name) => `Anyone can connect to ${name} without a review.`,
  review_required: (name) => `${name} has to review your app before everyone can connect.`,
  partner_only: (name) => `${name} only opens OAuth to approved partners.`,
  no_oauth: (name) => `${name} doesn't offer OAuth to outside developers.`,
  unresolved: () => "We couldn't confirm the main facts for this app.",
};

/** Removes only the bad part where the rest still makes sense. Returns the items that have to go entirely. */
export function removeFields(guide: FullGuide, bad: { at: string; item: string }[]): Set<string> {
  const g = guide as any;
  const rejected = new Set<string>();
  const limits = new Set<string>();
  const outcomeStands = !bad.some((b) => b.at === "/outcome");
  for (const { at, item } of bad) {
    const field = parts(at).at(-1);
    if (outcomeStands && at === "/verdict/headline") write(g, at, PLAIN[g.outcome](g.app.name));
    else if (outcomeStands && at === "/verdict/difficultyReason") write(g, at, PLAIN[g.outcome](g.app.name));
    else if (outcomeStands && at === "/verdict/startToday") write(g, at, g.steps.length ? "Start with the first setup step." : "Read the approval page before you build anything.");
    else if (outcomeStands && at === "/verdict/difficulty") write(g, at, "unknown");
    else if (item.startsWith("/steps/") && field === "details") {
      const step = read(g, item);
      delete step.details;
      g.completeness.missing.push(`Build details for: ${step.title}`);
    } else if (item.startsWith("/steps/") && field === "humanReason") write(g, at, "This needs a person.");
    else if (/\/limits\/\d+$/.test(at)) limits.add(at);
    else rejected.add(item);
  }
  g.readiness.forEach((r: any, i: number) => (r.limits = r.limits.filter((_: string, n: number) => !limits.has(`/readiness/${i}/limits/${n}`))));
  return rejected;
}

/** Removes rejected text that has no evidence list of its own, and rejected conclusions. */
function dropExtras(original: FullGuide, rejected: Set<string>): FullGuide {
  const guide = structuredClone(original) as any;
  const missing: string[] = guide.completeness.missing;
  if (rejected.has("/useCase")) {
    guide.useCase.scopes = [];
    guide.useCase.summary = `An AI agent, sold to many companies, that works with their ${guide.app.name} data.`;
    missing.push("The permissions to ask for");
  }
  if (rejected.has("/contact")) {
    guide.contact = { where: "", when: "", draft: "" };
    missing.push("Where to ask for help");
  }
  if (rejected.has("/verdict/handsOn")) guide.verdict.handsOn = { text: NOT_CONFIRMED, basis: "unknown", evidence: [] };
  if (rejected.has("/approval/requiredFor")) guide.approval.requiredFor = "unknown";
  guide.unknowns = guide.unknowns.filter((_: unknown, i: number) => !rejected.has(`/unknowns/${i}`));
  guide.evidence = guide.evidence.filter((_: unknown, i: number) => !rejected.has(`/evidence/${i}`));
  return guide;
}
