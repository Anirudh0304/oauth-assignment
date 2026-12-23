import { randomUUID } from "node:crypto";
import { link, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

type Ids = { evidence: string[]; unknown?: true };
export type Claim = Ids & { text: string };
export type Wait = { official: Claim; reported: Claim };

export type Evidence = {
  id: string;
  status: "tested" | "sourced" | "inferred";
  claim: string;
  url?: string;
  section?: string;
  source?: "official" | "company_guide" | "community";
  attempt?: string;
  basedOn?: string[];
  checkedAt: string;
};

export type Readiness = Ids & {
  level: "me" | "first_customers" | "anyone";
  possible: "yes" | "after_review" | "no" | "unknown";
  needs: string;
  limits: string[];
};

export type Step = Ids & {
  id: string;
  phase: "create" | "connect" | "first_customers" | "approval";
  title: string;
  owner: "agent" | "agent_prepares" | "human";
  humanReason?: string;
  instruction: string;
  /** Markdown. May come from a generated guide, so never render it as raw HTML. */
  details?: string;
  doneWhen: string;
  needs: string[];
};

/** The parts of a guide the site uses so far. The full shape is in schema/guide.schema.json. */
export type Guide = {
  slug: string;
  app: { name: string; website: string | null };
  useCase: { summary: string; scopes: string[]; changesIf: Claim[] };
  outcome: "self_serve" | "review_required" | "partner_only" | "no_oauth" | "unresolved";
  completeness: { status: "complete" | "partial"; missing: string[] };
  checkedAt: string;
  verdict: Ids & {
    headline: string;
    difficulty: "easy" | "moderate" | "hard" | "closed" | "unknown";
    difficultyReason: string;
    handsOn: { text: string; basis: "measured" | "provider_stated" | "estimated" | "unknown"; evidence: string[] };
    wait: Wait;
    biggestBlocker: Claim;
    startToday: string;
  };
  alternatives: (Ids & { kind: "composio_managed" | "mcp" | "api_key" | "other"; available: "yes" | "no" | "unknown"; text: string })[];
  readiness: Readiness[];
  decisions: (Ids & { question: string; recommend: string; why: string; otherwise: string; reversible: "yes" | "no" | "unknown" })[];
  steps: Step[];
  approval: { requiredFor: "nothing" | "first_customers" | "anyone" | "unknown"; requirements: Claim[]; reviewTime: Wait; ifRejected: Claim };
  blockers: (Ids & { symptom: string; cause: string; fix: string })[];
  /** Any part can be empty when we found no source for it. */
  contact: { where: string; when: string; draft: string };
  unknowns: { question: string; whyItMatters: string; howToResolve: string }[];
  /** Confirmed facts that no other part of the guide uses. */
  notes?: (Claim & { page: "decide" | "set_up" | "approval" })[];
  evidence: Evidence[];
};

/** Guides that got a second check and ship with the code, and guides the live agent wrote on this server. */
const OURS = path.join(process.cwd(), "guides");
const DATA = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const GENERATED = path.join(DATA, "guides");
const RUNS = path.join(DATA, "runs");

const isSlug = (slug: string) => /^[a-z0-9-]+$/.test(slug);
const slugsIn = async (dir: string) => (await readdir(dir).catch(() => [])).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));

export async function getGuide(slug: string): Promise<(Guide & { live: boolean }) | null> {
  if (!isSlug(slug)) return null;
  for (const dir of [OURS, GENERATED]) {
    const text = await readFile(path.join(dir, `${slug}.json`), "utf8").catch(() => null);
    if (text) return { ...JSON.parse(text), live: dir === GENERATED };
  }
  return null;
}

export async function listGuides() {
  const slugs = new Set([...(await slugsIn(OURS)), ...(await slugsIn(GENERATED))]);
  const guides = await Promise.all([...slugs].map(getGuide));
  return guides.filter((g) => g !== null).sort((a, b) => a.app.name.localeCompare(b.app.name));
}

/**
 * Saves a new guide and the record of how it was made. Two runs can write the same app at once, so the first to finish
 * is kept and this returns false for the other. `replace` is for rewriting a guide on purpose. Linking a finished file means nobody can open a half-written one.
 */
export async function saveGuide(guide: Guide, log: unknown, replace = false): Promise<boolean> {
  if (!isSlug(guide.slug)) throw new Error("bad slug");
  for (const [dir, value] of [[GENERATED, guide], [RUNS, log]] as const) {
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, `${guide.slug}.json`);
    const temporary = `${file}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`);
      if (dir === RUNS || replace) await rm(file, { force: true });
      await link(temporary, file);
    } catch (error) {
      if (dir === GENERATED && (error as NodeJS.ErrnoException).code === "EEXIST") return false;
      throw error;
    } finally {
      await rm(temporary, { force: true });
    }
  }
  return true;
}
