// Web search and page reading, through Tavily. Tavily opens the pages, so our server never requests an address a model chose.
import { AgentError } from "./gemini.ts";

export type Web = {
  search: (query: string, signal: AbortSignal) => Promise<{ title: string; url: string; content: string }[]>;
  /** Page text by address. Pages that didn't open are missing. */
  read: (urls: string[], signal: AbortSignal) => Promise<Map<string, string>>;
};

/** One spelling for each page, so a saved fact finds the page it came from. */
export const pageKey = (url: string) => url.replace(/#.*$/, "").replace(/\/$/, "");

/**
 * The reader drops blank table cells, so in a row with some missing, nobody can tell which column a value belongs to.
 * Say so on the row, or the model guesses.
 */
export const markShortRows = (text: string) => text.replace(/(?:^[ \t]*\|.*\|[ \t]*(?:\n|$)){2,}/gm, (table) => {
  const cells = (row: string) => row.trim().slice(1, -1).split(/(?<!\\)\|/).length;
  const rows = table.split("\n");
  const width = Math.max(...rows.filter((r) => r.trim()).map(cells));
  return rows.map((r, i) => (i > 1 && r.trim() && cells(r) > 1 && cells(r) < width ? `${r} (${width - cells(r)} blank cells are missing here, so this row doesn't show which columns its values belong to)` : r)).join("\n");
});

const NOT_WORKING = "Web search isn't working right now. Try again in a few minutes.";
// Shorter than this is a page that only fills in after its scripts run.
const EMPTY_PAGE = 200;

export function connectTavily(apiKey: string, baseUrl = "https://api.tavily.com"): Web {
  async function post(path: string, body: object, signal: AbortSignal) {
    const response = await fetch(baseUrl + path, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]),
    }).catch((error) => {
      if (signal.aborted) throw error;
      console.error(`Tavily ${path} didn't answer:`, error);
      throw new AgentError(NOT_WORKING);
    });
    if (response.ok) return response.json();
    console.error(`Tavily ${path} answered ${response.status}`);
    if (response.status === 401 || response.status === 403) throw new AgentError("New guides are switched off here because this server's Tavily key doesn't work.");
    // 432 and 433 mean the plan's credit is used up.
    if ([429, 432, 433].includes(response.status)) throw new AgentError("This site has used up its web search limit for now. Try again later.");
    throw new AgentError(NOT_WORKING);
  }
  return {
    async search(query, signal) {
      const { results } = await post("/search", { query: query.slice(0, 380), max_results: 8 }, signal);
      return (results ?? []).map(({ title, url, content }: Record<string, string>) => ({ title, url, content }));
    },
    async read(urls, signal) {
      const pages = new Map<string, string>();
      const extract = async (wanted: string[], depth: "basic" | "advanced") => {
        const { results } = await post("/extract", { urls: wanted, extract_depth: depth, format: "markdown" }, signal);
        for (const r of (results ?? []) as Record<string, string>[]) if (r.raw_content?.trim()) pages.set(pageKey(r.url), markShortRows(r.raw_content));
      };
      await extract(urls, "basic");
      // The slower mode runs a page's scripts. It costs twice as much, so only nearly empty pages get it.
      const empty = urls.filter((u) => (pages.get(pageKey(u))?.length ?? EMPTY_PAGE) < EMPTY_PAGE);
      if (empty.length) await extract(empty, "advanced").catch((error) => console.error("Reading nearly empty pages again failed:", error));
      for (const [url, text] of pages) if (text.length < EMPTY_PAGE) pages.delete(url);
      return pages;
    },
  };
}
