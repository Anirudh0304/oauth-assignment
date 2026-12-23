// The rules every guide must pass, and the repair that makes a guide with failed facts honest.
// Used by the build check, the live agent and the tests.
import Ajv from "ajv";
import schema from "../schema/guide.schema.json" with { type: "json" };

const check = new Ajv({ allErrors: true, strict: false }).compile(schema);

export const NOT_CONFIRMED = "Not confirmed";
const LEVELS = ["me", "first_customers", "anyone"];

export const checkPassed = (e) => e.status !== "sourced" || (e.check.link === "ok" && e.check.relevant === "yes" && e.check.supports === "yes");

// Weaker sources may only back reported experience, even through a conclusion.
export function weakIds(guide) {
  const evidence = new Map(guide.evidence.map((e) => [e.id, e]));
  const isWeak = (id, seen = new Set()) => {
    const e = evidence.get(id);
    if (!e || seen.has(id)) return false;
    seen.add(id);
    return e.status === "sourced" ? e.source !== "official" : (e.basedOn ?? []).some((b) => isWeak(b, seen));
  };
  return new Set([...evidence.keys()].filter((id) => isWeak(id)));
}
export const allowsWeak = (path) => path.endsWith("/reported") || path.startsWith("/blockers/") || path.startsWith("/evidence/");

// Facts that rest on a test or a source. A conclusion based on nothing, or only on other conclusions, never gets in.
export function groundedIds(evidence, accepts = () => true) {
  const good = new Set(evidence.filter((e) => e.status !== "inferred" && accepts(e)).map((e) => e.id));
  for (let size = -1; size !== good.size; ) {
    size = good.size;
    for (const e of evidence) if (e.status === "inferred" && e.basedOn.length && e.basedOn.every((id) => good.has(id))) good.add(e.id);
  }
  return good;
}

const admitsUnknown = (n) => n.unknown || n.basis === "unknown" || n.basis === "estimated" || n.available === "unknown" || n.possible === "unknown" || n.difficulty === "unknown";
const isOfficial = (e) => e?.status === "sourced" && e.source === "official";

/** Everything wrong with a guide, in plain words. Empty means it can be published. */
export function problems(guide) {
  if (!check(guide)) return check.errors.map((e) => `${e.instancePath || "/"} ${e.message}`);
  const out = [];
  const evidence = new Map(guide.evidence.map((e) => [e.id, e]));
  if (evidence.size !== guide.evidence.length) out.push("duplicate evidence id");

  const weak = weakIds(guide);
  const used = new Set();
  (function walk(node, path) {
    if (!node || typeof node !== "object") return;
    if (path !== "" && Array.isArray(node.evidence)) {
      if (!node.evidence.length && !admitsUnknown(node)) out.push(`${path}: has no evidence, so it must be marked unknown`);
      if (node.evidence.length && node.unknown) out.push(`${path}: is marked unknown but cites evidence`);
      if (node.unknown && node.details) out.push(`${path}: is marked unknown but still gives build details`);
    }
    for (const [key, value] of Object.entries(node)) {
      if ((key === "evidence" || key === "basedOn") && Array.isArray(value) && path !== "") {
        for (const id of value) {
          used.add(id);
          if (!evidence.has(id)) out.push(`${path}/${key}: no evidence called "${id}"`);
          if (weak.has(id) && !allowsWeak(path)) out.push(`${path}: "${id}" is not from an official source, so it can only support reported times or blockers`);
        }
      } else walk(value, `${path}/${key}`);
    }
  })(guide, "");
  for (const id of evidence.keys()) if (!used.has(id)) out.push(`evidence "${id}" is never used`);

  const grounded = groundedIds(guide.evidence);
  for (const id of evidence.keys()) if (!grounded.has(id)) out.push(`evidence "${id}" is a conclusion that doesn't lead back to a test or a source`);

  const levels = guide.readiness.map((r) => r.level).join();
  if (levels !== LEVELS.join()) out.push(`readiness must be ${LEVELS.join(", ")} (got ${levels})`);
  if (guide.outcome === "self_serve" && guide.readiness.some((r) => r.possible === "after_review")) out.push("a guide where any level needs a review must use review_required");

  if (guide.outcome === "self_serve" && guide.readiness[2].possible === "unknown") out.push("a self_serve guide must confirm that anyone can connect");

  const { status, missing } = guide.completeness;
  if ((status === "partial") !== missing.length > 0) out.push("a partial guide must list what is missing, and a complete one must not");

  const { handsOn } = guide.verdict;
  const has = (s) => handsOn.evidence.some((id) => evidence.get(id)?.status === s);
  if (handsOn.basis === "measured" && !has("tested")) out.push("verdict.handsOn says measured but cites no test");
  if (handsOn.basis === "provider_stated" && !has("sourced")) out.push("verdict.handsOn says provider_stated but cites no source");

  for (const [name, wait] of [["verdict.wait", guide.verdict.wait], ["approval.reviewTime", guide.approval.reviewTime]]) {
    for (const id of wait.reported.evidence) if (isOfficial(evidence.get(id))) out.push(`${name}.reported cites "${id}", which is the provider's own statement`);
  }

  for (const e of guide.evidence) {
    if (checkPassed(e)) continue;
    const { link, relevant, supports } = e.check;
    if (link !== "ok") out.push(`evidence "${e.id}": the link failed`);
    else if (relevant !== "yes") out.push(`evidence "${e.id}": the page is not about this`);
    else out.push(`evidence "${e.id}": the page ${supports === "partly" ? "only partly supports" : "does not support"} the claim`);
  }

  for (const a of guide.alternatives) {
    if (a.registration && !a.evidence.length && Object.values(a.registration).some((v) => v !== "unknown")) out.push("MCP registration is stated without evidence");
  }

  const seen = new Set();
  for (const step of guide.steps) {
    for (const need of step.needs) if (!seen.has(need)) out.push(`step "${step.id}" needs "${need}", which does not come before it`);
    if (seen.has(step.id)) out.push(`duplicate step id "${step.id}"`);
    seen.add(step.id);
  }
  if (["self_serve", "review_required"].includes(guide.outcome) && !guide.steps.length) out.push("a guide with a setup path needs steps");
  return out;
}

const ALTERNATIVE = { composio_managed: "using Composio's managed app", mcp: "using an MCP server", api_key: "using an API key", other: "another way to connect" };
const LEVEL = { me: "Whether you can connect your own account", first_customers: "Whether you can connect your first customers", anyone: "Whether anyone can connect" };

/**
 * Removes or marks unknown everything that relies on a failed fact, and lists what went missing.
 * Nothing is reworded to keep it. `rejected` holds paths, such as "/steps/2", whose text failed a check.
 */
export function repair(original, { rejected = new Set() } = {}) {
  const guide = structuredClone(original);
  const missing = [];

  guide.evidence = guide.evidence.filter((e, i, all) => all.findIndex((x) => x.id === e.id) === i);
  const byId = new Map(guide.evidence.map((e) => [e.id, e]));
  const good = groundedIds(guide.evidence, checkPassed);
  const weak = weakIds(guide);
  const broken = (item, path) =>
    rejected.has(path) ||
    (!item.evidence.length && !admitsUnknown(item)) ||
    item.evidence.some((id) => !good.has(id) || (weak.has(id) && !allowsWeak(path)) || (path.endsWith("/reported") && isOfficial(byId.get(id))));

  // An item can't be both unknown and proven. Believe the more cautious of the two.
  (function settle(node) {
    if (!node || typeof node !== "object") return;
    if (node.unknown && Array.isArray(node.evidence)) {
      node.evidence = [];
      delete node.details;
    }
    for (const [key, value] of Object.entries(node)) if (key !== "evidence") settle(value);
  })(guide);

  const filter = (list, path, name) => list.filter((item, i) => {
    if (!broken(item, `${path}/${i}`)) return true;
    missing.push(name(item));
    return false;
  });
  const claim = (parent, key, path, name) => {
    if (!broken(parent[key], path)) return;
    parent[key] = { text: NOT_CONFIRMED, unknown: true, evidence: [] };
    missing.push(name);
  };

  const { verdict, approval } = guide;
  if (broken(verdict, "/verdict")) {
    guide.outcome = "unresolved";
    Object.assign(verdict, {
      headline: "We couldn't confirm the main facts for this app.",
      difficulty: "unknown",
      difficultyReason: NOT_CONFIRMED,
      startToday: "Check the open questions with the provider before building.",
      evidence: [],
    });
    delete verdict.unknown;
    missing.push("The overall verdict");
  }

  const { handsOn } = verdict;
  if (handsOn.evidence.some((id) => !good.has(id) || weak.has(id))) {
    verdict.handsOn = { text: NOT_CONFIRMED, basis: "unknown", evidence: [] };
    missing.push("Hands-on time");
  } else {
    const proof = { measured: "tested", provider_stated: "sourced" }[handsOn.basis];
    if (proof && !handsOn.evidence.some((id) => byId.get(id).status === proof)) handsOn.basis = "estimated";
  }

  claim(verdict, "biggestBlocker", "/verdict/biggestBlocker", "The biggest blocker");
  claim(verdict.wait, "official", "/verdict/wait/official", "Official waiting time");
  claim(verdict.wait, "reported", "/verdict/wait/reported", "Reported waiting time");
  claim(approval.reviewTime, "official", "/approval/reviewTime/official", "Official review time");
  claim(approval.reviewTime, "reported", "/approval/reviewTime/reported", "Reported review time");
  claim(approval, "ifRejected", "/approval/ifRejected", "What happens after a rejection");

  guide.useCase.changesIf = filter(guide.useCase.changesIf, "/useCase/changesIf", () => "Something that would change the answer");
  guide.alternatives = filter(guide.alternatives, "/alternatives", (a) => `Alternative: ${ALTERNATIVE[a.kind]}`);
  guide.decisions = filter(guide.decisions, "/decisions", (d) => `Choice: ${d.question}`);
  guide.blockers = filter(guide.blockers, "/blockers", (b) => `Problem: ${b.symptom}`);
  if (guide.notes) guide.notes = filter(guide.notes, "/notes", () => "Something else we found");
  approval.requirements = filter(approval.requirements, "/approval/requirements", () => "An approval requirement");
  for (const a of guide.alternatives) if (a.registration && !a.evidence.length) a.registration = { clientIdDocument: "unknown", dynamic: "unknown" };

  const readiness = guide.readiness;
  guide.readiness = LEVELS.map((level) => {
    const i = readiness.findIndex((r) => r.level === level);
    if (i >= 0 && !broken(readiness[i], `/readiness/${i}`)) return readiness[i];
    missing.push(LEVEL[level]);
    return { level, possible: "unknown", needs: NOT_CONFIRMED, limits: [], evidence: [] };
  });

  guide.steps.forEach((s, i) => {
    if (!broken(s, `/steps/${i}`)) return;
    Object.assign(s, {
      unknown: true,
      instruction: "We couldn't confirm how to do this. Check the provider's documentation.",
      doneWhen: "You've found the provider's own instructions and followed them.",
      evidence: [],
    });
    delete s.details;
    missing.push(`Step: ${s.title}`);
  });
  guide.steps = guide.steps.filter((s, i, all) => all.findIndex((x) => x.id === s.id) === i);
  const seen = new Set();
  for (const s of guide.steps) {
    s.needs = s.needs.filter((n) => seen.has(n));
    seen.add(s.id);
  }

  if (guide.outcome === "self_serve" && guide.readiness.some((r) => r.possible === "after_review")) guide.outcome = "review_required";
  // Without that stage, nothing backs a headline that says any customer can connect.
  if (guide.outcome === "self_serve" && guide.readiness[2].possible === "unknown") {
    guide.outcome = "unresolved";
    approval.requiredFor = "unknown";
    const { name } = guide.app;
    verdict.headline = guide.readiness[1].possible === "yes"
      ? `You can connect your first customers to ${name}. We couldn't confirm whether everyone can connect.`
      : `We couldn't confirm which customers can connect to ${name}.`;
  }
  if (["self_serve", "review_required"].includes(guide.outcome) && !guide.steps.length) {
    guide.outcome = "unresolved";
    missing.push("The setup steps");
  }

  // Drop failed facts, then any good ones nothing uses any more.
  guide.evidence = guide.evidence.filter((e) => good.has(e.id));
  for (let size = -1; size !== guide.evidence.length; ) {
    size = guide.evidence.length;
    const { evidence, ...body } = guide;
    const used = new Set(evidence.flatMap((e) => e.basedOn ?? []));
    JSON.stringify(body, (key, value) => {
      if (key === "evidence") value.forEach((id) => used.add(id));
      return value;
    });
    guide.evidence = evidence.filter((e) => used.has(e.id));
  }

  const all = [...new Set([...guide.completeness.missing, ...missing])];
  guide.completeness = { status: all.length ? "partial" : "complete", missing: all };
  return guide;
}
