import type { Guide } from "./guides";
import { NOT_CONFIRMED } from "./guide-rules.mjs";

export const DIFFICULTY = { easy: "Easy", moderate: "Moderate", hard: "Hard", closed: "Closed to most developers", unknown: NOT_CONFIRMED };
const ORDER = Object.keys(DIFFICULTY);

/** Easiest first, then by name. */
export const byDifficulty = (a: Guide, b: Guide) =>
  ORDER.indexOf(a.verdict.difficulty) - ORDER.indexOf(b.verdict.difficulty) || a.app.name.localeCompare(b.app.name);

/** What the developer sets up. Without OAuth there is no app to register. */
export const thing = ({ outcome }: Guide) => (outcome === "no_oauth" ? "connection" : "OAuth app");

/** How many of the three stops are open now, and that in words. */
export function reach({ readiness, outcome }: Guide) {
  const stopped = readiness.findIndex((r) => r.possible !== "yes");
  const open = stopped < 0 ? readiness.length : stopped;
  if (open > 0) return { open, text: ["Your own account", "Your first customers", "Any customer"][open - 1] + (outcome === "no_oauth" ? ", without OAuth" : "") };
  if (outcome === "no_oauth") return { open, text: "No OAuth" };
  return { open, text: { after_review: "Nobody until you're approved", no: "Nobody", unknown: NOT_CONFIRMED, yes: "" }[readiness[0].possible] };
}

/** The wait before any customer can connect. The provider's own time comes first. */
export function waiting({ approval, outcome, verdict: { wait } }: Guide) {
  if (outcome === "no_oauth") return "Nothing to approve";
  if (approval.requiredFor === "nothing") return "None. A review is optional.";
  if (!wait.official.unknown) return wait.official.text;
  return wait.reported.unknown ? NOT_CONFIRMED : wait.reported.text;
}

/** "About 2 hours: 1 to build..." becomes "About 2 hours". */
export function work({ verdict: { handsOn } }: Guide) {
  const [short, ...rest] = handsOn.text.split(": ");
  return rest.length && short.length <= 60 ? short : handsOn.text;
}

export function stepCount({ steps }: Guide) {
  if (!steps.length) return "None listed";
  const helped = steps.filter((s) => s.owner !== "human").length;
  return `${steps.length}${helped ? `, and your agent can help with ${helped}` : ""}`;
}
