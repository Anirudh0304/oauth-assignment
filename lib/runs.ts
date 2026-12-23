// Live guide runs. Kept in memory because the site is one always-on server. A restart loses only unfinished runs.
import { randomUUID } from "node:crypto";
import { AgentError, connectGemini, dailyLimit, explain, limitBehind, USED_UP } from "./agent/gemini.ts";
import { generateGuide, slugify, type Progress } from "./agent/run.ts";
import { connectTavily } from "./agent/web.ts";
import { getGuide, listGuides, saveGuide } from "./guides.ts";

export type Run = Progress & { id: string; input: string; status: "running" | "done" | "not_found" | "failed"; slug?: string; message?: string; /** When the limit that stopped it resets. */ resetsAt?: number };

const AT_ONCE = 2;
const DAY = 86_400_000;
const PER_DAY = Number(process.env.GUIDES_PER_DAY ?? 20);
// Counts names we couldn't find too, so nobody can use up the site's limit with made-up ones.
const PER_VISITOR = Number(process.env.GUIDES_PER_VISITOR ?? 5);

// On globalThis so that pages, actions and routes share it, also after a reload in development.
type Store = { runs: Map<string, Run>; started: number[]; visitors: Map<string, number[]> };
const store: Store = ((globalThis as { guideRuns?: Store }).guideRuns ??= { runs: new Map(), started: [], visitors: new Map() });

export const getRun = (id: string): Run | null => store.runs.get(id) ?? null;

const host = (value: string) => {
  const address = value.includes("://") ? value : `https://${value}`;
  return value.includes(".") && URL.canParse(address) ? new URL(address).hostname.replace(/^www\./, "") : null;
};

/** Opens the guide we have, joins a run in progress, or starts a new one. `visitor` is a network address, kept in memory for a day at most. */
export async function requestGuide(raw: string, visitor?: string): Promise<{ slug: string } | { run: string } | { error: string; resetsAt?: number }> {
  const input = raw.replace(/\s+/g, " ").trim();
  if (!input) return { error: "Enter an app's name or website." };
  if (input.length > 200) return { error: "That's too long. Enter just the app's name or website." };

  const site = host(input);
  const known = (await getGuide(slugify(input))) ?? (site && (await listGuides()).find((g) => g.app.website && host(g.app.website) === site));
  if (known) return { slug: known.slug };

  const running = [...store.runs.values()].filter((r) => r.status === "running");
  const same = running.find((r) => r.input.toLowerCase() === input.toLowerCase());
  if (same) return { run: same.id };
  if (running.length >= AT_ONCE) return { error: "Two guides are being written right now. Try again in a few minutes." };
  const limit = dailyLimit();
  if (limit.left === "none") return { error: USED_UP, resetsAt: limit.resetsAt };
  const now = Date.now();
  store.started = store.started.filter((t) => t > now - DAY);
  for (const [who, times] of store.visitors) if (times.at(-1)! <= now - DAY) store.visitors.delete(who);
  const mine = (visitor && store.visitors.get(visitor)?.filter((t) => t > now - DAY)) || [];
  if (mine.length >= PER_VISITOR) return { error: "You've asked for as many new guides as one visitor can in a day.", resetsAt: mine[0] + DAY };
  if (store.started.length >= PER_DAY) return { error: "This site has reached its limit for new guides today.", resetsAt: store.started[0] + DAY };
  store.started.push(now);
  if (visitor) store.visitors.set(visitor, [...mine, now]);

  const run: Run = { id: randomUUID(), input, status: "running", stage: "identify", searches: 0, pages: 0, facts: 0, confirmed: 0 };
  store.runs.set(run.id, run);
  for (const id of [...store.runs.keys()].slice(0, -100)) if (store.runs.get(id)?.status !== "running") store.runs.delete(id);
  void work(run, now);
  return { run: run.id };
}

function connect() {
  const { GEMINI_API_KEY, TAVILY_API_KEY, GEMINI_BASE_URL, TAVILY_BASE_URL } = process.env;
  if (!GEMINI_API_KEY || !TAVILY_API_KEY) throw new AgentError("New guides are switched off here because this server has no Gemini or Tavily key.");
  return { client: connectGemini(GEMINI_API_KEY, GEMINI_BASE_URL), web: connectTavily(TAVILY_API_KEY, TAVILY_BASE_URL) };
}

async function work(run: Run, started: number) {
  try {
    const result = await generateGuide(run.input, {
      ...connect(),
      onProgress: (progress) => Object.assign(run, progress),
      exists: async (slug) => (await getGuide(slug)) !== null,
    });
    if (result.status === "not_found") {
      const counted = store.started.indexOf(started);
      if (counted >= 0) store.started.splice(counted, 1); // no guide was written, so it doesn't count
      return void Object.assign(run, { status: "not_found" });
    }
    if (result.status === "done") await saveGuide(result.guide, result.log);
    Object.assign(run, { status: "done", slug: result.status === "done" ? result.guide.slug : result.slug });
  } catch (error) {
    console.error(`Guide run for "${run.input}" failed:`, error);
    Object.assign(run, { status: "failed", message: explain(error), ...(limitBehind(error) && { resetsAt: dailyLimit().resetsAt }) });
  }
}
