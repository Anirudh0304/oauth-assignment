// Breaks the HubSpot guide in known ways. Rules must catch each one, and repair must always give a guide that passes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { problems, repair } from "../lib/guide-rules.mjs";

const base = readFileSync(new URL("../guides/hubspot.json", import.meta.url), "utf8");
const fresh = () => JSON.parse(base);
const ev = (g, id) => g.evidence.find((e) => e.id === id);
const weak = (source = "community") => ({ id: "forum", status: "sourced", claim: "x", url: "https://e.com", section: "s", source, check: { link: "ok", relevant: "yes", supports: "yes", by: "agent" }, checkedAt: "2026-12-22" });

// [how to break it, 1 if the rules must object]
const CASES = {
"unchanged guide":[g=>{},0],
"forum backs reported time":[g=>{g.evidence.push(weak());g.verdict.wait.reported={text:"x",evidence:["forum"]}},0],
"company guide backs a blocker":[g=>{g.evidence.push(weak("company_guide"));g.blockers[0].evidence.push("forum")},0],
"merged waiting time":[g=>{g.verdict.wait={text:"x",basis:"provider_stated",evidence:[]}},1],
"official source as reported":[g=>{g.approval.reviewTime.reported={text:"x",evidence:["review-time"]}},1],
"forum as official time":[g=>{g.evidence.push(weak());g.verdict.wait.official.evidence.push("forum")},1],
"forum backs a step":[g=>{g.evidence.push(weak());g.steps[0].evidence.push("forum")},1],
"forum hidden behind inference":[g=>{g.evidence.push(weak());ev(g,"agent-is-connector").basedOn.push("forum")},1],
"mcp without registration":[g=>{delete g.alternatives[1].registration},1],
"registration without evidence":[g=>{g.alternatives[1].evidence=[];ev(g,"agent-is-connector").basedOn.push("mcp-app","mcp-no-auto")},1],
"no claim check":[g=>{delete ev(g,"cap-25").check},1],
"dead link":[g=>{ev(g,"cap-25").check.link="failed"},1],
"irrelevant page":[g=>{ev(g,"cap-25").check.relevant="no"},1],
"partly supported":[g=>{ev(g,"cap-25").check.supports="partly"},1],
"missing evidence":[g=>{g.steps[0].evidence.push("nope")},1],
"unproven measured time":[g=>{g.verdict.handsOn.basis="measured"},1],
"human step without reason":[g=>{delete g.steps[0].humanReason},1],
"source without url":[g=>{delete ev(g,"aup").url},1],
"bad step order":[g=>{g.steps.reverse()},1],
"invented rule, no evidence":[g=>{g.readiness[0].evidence=[]},1],
"step with no evidence":[g=>{g.steps[1].evidence=[]},1],
"headline with no evidence":[g=>{g.verdict.evidence=[]},1],
"unknown but cites evidence":[g=>{g.blockers[0].unknown=true},1],
"partial with nothing listed":[g=>{g.completeness.status="partial"},1],
"complete but lists missing":[g=>{g.completeness.missing=["x"]},1],
"no website found":[g=>{g.app.website=null},0],
"unused evidence":[g=>{g.evidence.push(weak("official"))},1],
"conclusion based on nothing":[g=>{ev(g,"agent-is-connector").basedOn=[]},1],
"conclusions that only cite each other":[g=>{ev(g,"agent-is-connector").basedOn=["own-app-warning"];ev(g,"own-app-warning").basedOn=["agent-is-connector"]},1],
"changed use case without evidence":[g=>{g.useCase.changesIf[0].evidence=[]},1],
"review needed but self-serve":[g=>{g.outcome="self_serve"},1],
"blocker without evidence":[g=>{g.blockers[0].evidence=[]},1],
"duplicate step":[g=>{g.steps.push(g.steps[0])},1],
};

for (const [name, [breakIt, bad]] of Object.entries(CASES)) {
  test(`rules: ${name}`, () => {
    const g = fresh();
    breakIt(g);
    assert.equal(problems(g).length > 0, !!bad, problems(g).join("; "));
  });
}

test("repair leaves a good guide alone", () => assert.deepEqual(repair(fresh()), fresh()));

// Structural mistakes (a missing field) are refused, not repaired. Everything about evidence must be repairable.
const STRUCTURAL = ["merged waiting time", "mcp without registration", "no claim check", "human step without reason", "source without url"];
for (const [name, [breakIt]] of Object.entries(CASES).filter(([n]) => !STRUCTURAL.includes(n))) {
  test(`repair: ${name}`, () => {
    const g = fresh();
    breakIt(g);
    assert.deepEqual(problems(repair(g)), []);
  });
}

test("repair: any mix of failed facts gives a valid, partial guide without them", () => {
  const ids = fresh().evidence.filter((e) => e.status === "sourced").map((e) => e.id);
  const mixes = [ids, ...ids.map((id) => [id]), ...ids.map((id, i) => [id, ids[(i * 7 + 3) % ids.length], ids[(i * 11 + 5) % ids.length]])];
  for (const mix of mixes) for (const change of [{ supports: "partly" }, { link: "failed" }]) {
    const g = fresh();
    for (const id of mix) Object.assign(ev(g, id).check, change);
    const fixed = repair(g);
    assert.deepEqual(problems(fixed), [], mix.join());
    assert.equal(fixed.completeness.status, "partial");
    assert.ok(!fixed.evidence.some((e) => mix.includes(e.id)));
  }
});

test("repair: every piece of text can be rejected", () => {
  const g = fresh();
  const paths = ["/verdict", "/verdict/biggestBlocker", "/verdict/wait/official", "/approval/ifRejected", ...["steps", "decisions", "blockers", "alternatives", "readiness"].flatMap((k) => g[k].map((_, i) => `/${k}/${i}`)), "/useCase/changesIf/0", "/approval/requirements/0"];
  for (const path of paths) {
    const fixed = repair(g, { rejected: new Set([path]) });
    assert.deepEqual(problems(fixed), [], path);
    assert.equal(fixed.completeness.missing.length, 1, path);
  }
  assert.deepEqual(problems(repair(g, { rejected: new Set(paths) })), []);
});

test("a repaired step doesn't keep its old finish line", () => {
  const g = fresh();
  ev(g, "aup").check.supports = "no";
  assert.doesNotMatch(repair(g).steps.find((s) => s.id === "aup").doneWhen, /Distribution tab/);
});

test("losing the last stage also takes back the promise that anyone can connect", () => {
  const notion = JSON.parse(readFileSync(new URL("../guides/notion.json", import.meta.url), "utf8"));
  const fixed = repair(notion, { rejected: new Set(["/readiness/2"]) });
  assert.match(fixed.verdict.headline, /^You can connect your first customers to Notion\. We couldn't confirm/);
  assert.equal(fixed.outcome, "unresolved");
  assert.equal(fixed.approval.requiredFor, "unknown");
  assert.deepEqual(problems(fixed), []);
  notion.readiness[2] = { ...notion.readiness[2], possible: "unknown", evidence: [] };
  assert.ok(problems(notion).some((p) => /self_serve/.test(p)));
});
