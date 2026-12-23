// Writes one guide from the command line, with progress: npm run generate -- Notion
// Add --replace to rewrite a guide the agent wrote earlier. The old one stays until the new one is finished.
// It refuses the guides in guides/, because the site would keep showing those.
import { AgentError, connectGemini, explain } from "../lib/agent/gemini.ts";
import { generateGuide, slugify } from "../lib/agent/run.ts";
import { connectTavily } from "../lib/agent/web.ts";
import { getGuide, saveGuide } from "../lib/guides.ts";

const words = process.argv.slice(2);
const replace = words.includes("--replace");
const input = words.filter((w) => w !== "--replace").join(" ");
const { GEMINI_API_KEY, TAVILY_API_KEY } = process.env;
if (!input || !GEMINI_API_KEY || !TAVILY_API_KEY) {
  console.error("Give an app name, and set GEMINI_API_KEY and TAVILY_API_KEY in .env.local.");
  process.exit(1);
}
const exists = async (slug: string) => {
  const have = await getGuide(slug);
  if (replace && have && !have.live) throw new AgentError(`${have.app.name} is one of the included guides, and the site always shows those first. Edit guides/${slug}.json instead.`);
  return !replace && have !== null;
};
const started = Date.now();
let last = "";
try {
  await exists(slugify(input)); // before spending any requests
  const result = await generateGuide(input, {
    client: connectGemini(GEMINI_API_KEY),
    web: connectTavily(TAVILY_API_KEY),
    exists,
    onProgress: (p) => {
      const line = `${p.stage}: ${p.searches} searches, ${p.pages} pages, ${p.facts} facts, ${p.confirmed} confirmed`;
      if (line !== last) console.log(`${Math.round((Date.now() - started) / 1000)}s ${(last = line)}`);
    },
  });
  if (result.status !== "done") console.log(result);
  else {
    const saved = await saveGuide(result.guide, result.log, replace);
    const { usage, corrected, dropped, rewritten, removed, seconds } = result.log;
    console.log(saved ? `Saved ${result.guide.slug} in ${seconds}s` : `Not saved. Another run finished ${result.guide.slug} first (${seconds}s)`, usage, { corrected: corrected.length, dropped: dropped.length, rewritten: rewritten.length, removed: removed.length });
  }
} catch (error) {
  const { status, name, message } = error as { status?: number; name?: string; message?: string };
  console.error(explain(error), { status, name, message: message?.slice(0, 600) });
  process.exit(1);
}
