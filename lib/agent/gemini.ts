// The only place that calls Gemini.
import { GoogleGenAI, type Interactions } from "@google/genai";

// Best first. Each has its own free daily limit, so when one is used up or busy the next takes over.
const names = (value: string) => value.split(",").map((m) => m.trim());
const MODELS = names(process.env.GEMINI_MODELS ?? "gemini-helium,gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite");
// Low-effort requests, such as matching a claim to its page, start with a lighter model and leave the best one for the rest.
const LIGHT = names(process.env.GEMINI_LIGHT_MODELS ?? process.env.GEMINI_MODELS ?? "gemini-3.6-flash,gemini-3.8-flash,gemini-helium,gemini-3.5-flash-lite");
const resting = new Map<string, number>();
const usedUpToday = (model: string) => (resting.get(model) ?? 0) > Date.now() + 120_000;

/** Google's daily limits reset at midnight in California. An hour out on the two days the clocks change. */
export function nextReset(now = Date.now()): number {
  const clock = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hourCycle: "h23", hour: "numeric", minute: "numeric", second: "numeric" });
  const [hours, minutes, seconds] = clock.formatToParts(now).filter((p) => p.type !== "literal").map((p) => Number(p.value));
  return Math.floor((now - ((hours * 60 + minutes) * 60 + seconds) * 1000) / 1000) * 1000 + 86_400_000;
}

/** How much of today's free limit is gone, as far as this server has seen. */
export function dailyLimit(): { left: "all" | "some" | "most" | "none"; resetsAt: number } {
  const models = [...new Set([...MODELS, ...LIGHT])];
  const gone = models.filter(usedUpToday).length;
  return { left: gone === 0 ? "all" : gone === models.length ? "none" : gone * 2 >= models.length ? "most" : "some", resetsAt: nextReset() };
}

// Models that recently gave no answer. They go last for a while, but are still tried if the others are busy.
const stuckUntil = new Map<string, number>();

/** A failure whose message is safe to show to the visitor. */
export class AgentError extends Error {}

export type Usage = { requests: number; input: number; cached: number; output: number; searches: number; pages: number; models: Record<string, number> };
export const noUsage = (): Usage => ({ models: {}, requests: 0, input: 0, cached: 0, output: 0, searches: 0, pages: 0 });

/** Why a request got no answer at all, or null if it got one. The production build shortens class names, so this can't rely on the error's name alone. */
export function noAnswer(error: unknown): "timeout" | "connection" | null {
  const { status, name, message } = error as { status?: number; name?: string; message?: string };
  if (status || error instanceof AgentError) return null;
  if (/Timeout|Abort/.test(name ?? "") || /timed out|request (was )?aborted/i.test(message ?? "")) return "timeout";
  return /Connection/.test(name ?? "") || /connection error|unable to make request|fetch failed/i.test(message ?? "") ? "connection" : null;
}

type Ask = {
  system: string;
  prompt: string;
  effort: "low" | "medium" | "high";
  signal: AbortSignal;
  usage: Usage;
  /** Ask for JSON in this shape. */
  schema?: Record<string, unknown>;
  maxTokens?: number;
};

export const connectGemini = (apiKey: string, baseUrl?: string) => new GoogleGenAI({ apiKey, ...(baseUrl && { httpOptions: { baseUrl } }) });

/** Sends one request and returns its text. */
async function ask(client: GoogleGenAI, { system, prompt, effort, signal, usage, schema, maxTokens = 16000 }: Ask): Promise<string> {
  signal.throwIfAborted();
  const reply: Interactions.Interaction = await withFallback(effort === "low" ? LIGHT : MODELS, signal, usage, (model) => client.interactions.create({
    model,
    system_instruction: system,
    input: prompt,
    store: false,
    ...(schema && { response_format: { type: "text" as const, mime_type: "application/json" as const, schema } }),
    generation_config: { thinking_level: effort, max_output_tokens: maxTokens },
  }, { timeout_ms: PATIENCE[effort], retries: { strategy: "none" } }));
  usage.requests++;
  usage.input += reply.usage?.total_input_tokens ?? 0;
  usage.cached += reply.usage?.total_cached_tokens ?? 0;
  usage.output += (reply.usage?.total_output_tokens ?? 0) + (reply.usage?.total_thought_tokens ?? 0);
  if (reply.status !== "completed") throw new AgentError("Gemini stopped before finishing. Try again.");
  return reply.output_text ?? "";
}

/** Same as ask, for a JSON answer. */
export async function askJson<T>(client: GoogleGenAI, options: Ask & { schema: Record<string, unknown> }): Promise<T> {
  const text = await ask(client, options);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AgentError("Gemini's answer was cut short. Try again.");
  }
}

// How long one model gets to answer before the next one takes over.
const PATIENCE = { low: Number(process.env.GEMINI_TIMEOUT_MS ?? 30_000), medium: Number(process.env.GEMINI_TIMEOUT_MS ?? 120_000), high: 150_000 };
// Seconds to wait before each new round when every model is busy.
const WAITS = [0, 5, 15, 30, 60, 60, 60];

/** Tries each model in turn. If all are busy, waits longer each time and goes round again. */
async function withFallback<T>(models: string[], signal: AbortSignal, usage: Usage, send: (model: string) => Promise<T>): Promise<T> {
  let failure: unknown;
  for (const wait of WAITS) {
    // Nothing to wait for once every model has used up its limit.
    if (wait && models.every(usedUpToday)) break;
    if (wait) await untilAborted(signal, new Promise((r) => setTimeout(r, wait * 1000)));
    const isStuck = (m: string) => Number((stuckUntil.get(m) ?? 0) > Date.now());
    for (const model of [...models].sort((a, b) => isStuck(a) - isStuck(b))) {
      if ((resting.get(model) ?? 0) > Date.now()) continue;
      try {
        const reply = await untilAborted(signal, send(model));
        usage.models[model] = (usage.models[model] ?? 0) + 1;
        return reply;
      } catch (error) {
        const { status, message } = error as { status?: number; message?: string };
        const stuck = noAnswer(error) !== null;
        if (signal.aborted || !(stuck || status === 429 || (status && status >= 500))) throw error;
        failure = error;
        console.error(`Gemini ${model}: ${stuck ? "no answer in time" : `status ${status}`}`);
        if (stuck) stuckUntil.set(model, Date.now() + 300_000);
        if (status === 429) resting.set(model, /per day/i.test(message ?? "") ? nextReset() : Date.now() + 60_000);
      }
    }
  }
  throw failure ?? Object.assign(new Error("Every model is resting"), { status: 429 });
}

function untilAborted<T>(signal: AbortSignal, work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = () => reject(signal.reason);
    signal.addEventListener("abort", stop, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", stop));
  });
}

export const USED_UP = "This site has used up its free Gemini requests for today, so it can't write new guides.";

/** How much of the daily limit is gone, if that's why this failed. A model that never answers counts too, once most others are used up. */
export function limitBehind(error: unknown): "most" | "none" | null {
  const { status } = error as { status?: number };
  const { left } = dailyLimit();
  return (left === "most" || left === "none") && (status === 429 || (status && status >= 500) || noAnswer(error)) ? left : null;
}

/** Turns any failure into one plain sentence. Details go to the server log, never to the visitor. */
export function explain(error: unknown): string {
  if (error instanceof AgentError) return error.message;
  const { status, message } = error as { status?: number; message?: string };
  // Gemini answers 400 to a key it doesn't know.
  if (status === 401 || status === 403 || (status === 400 && /api key/i.test(message ?? ""))) return "New guides are switched off here because this server's Gemini key doesn't work.";
  const limit = limitBehind(error);
  if (limit === "none") return USED_UP;
  if (limit === "most") return "This site has used up most of its free Gemini requests for today, and the models that are left are too busy.";
  if (status === 429 || (status && status >= 500)) return "Gemini is busy right now. Try again in a few minutes.";
  if (noAnswer(error) === "timeout") return "This took too long, so we stopped. Try again.";
  if (noAnswer(error) === "connection") return "We couldn't reach Gemini. Try again.";
  return "Something went wrong while writing this guide. Try again.";
}
