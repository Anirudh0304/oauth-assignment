// In a file of its own, because a used-up limit is remembered for the rest of the process.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dailyLimit, explain, nextReset } from "../lib/agent/gemini.ts";
import { getRun, requestGuide } from "../lib/runs.ts";
import { startFakeServices } from "./fake-services.mjs";

test("the daily limit resets at midnight in California, in winter and summer", () => {
  assert.equal(nextReset(Date.parse("2026-12-23T18:30:15.250Z")), Date.parse("2026-12-24T08:00:00Z"));
  assert.equal(nextReset(Date.parse("2026-12-24T07:59:59Z")), Date.parse("2026-12-24T08:00:00Z"));
  assert.equal(nextReset(Date.parse("2026-12-24T08:00:00Z")), Date.parse("2026-12-25T08:00:00Z"));
  assert.equal(nextReset(Date.parse("2026-07-01T18:00:00Z")), Date.parse("2026-07-02T07:00:00Z"));
});

test("a used-up limit says when it resets, and the next request doesn't start a run", async () => {
  const empty = await startFakeServices({ usedUp: "all" });
  Object.assign(process.env, { GEMINI_API_KEY: "k", TAVILY_API_KEY: "k", GEMINI_BASE_URL: empty.url, TAVILY_BASE_URL: empty.url });
  assert.equal(dailyLimit().left, "all");
  const first = await requestGuide("Acme");
  assert.ok("run" in first);
  while (getRun(first.run)!.status === "running") await new Promise((r) => setTimeout(r, 20));
  const run = getRun(first.run)!;
  assert.equal(run.status, "failed");
  assert.match(run.message!, /used up its free Gemini requests for today/);
  assert.equal(run.resetsAt, nextReset());

  const asked = empty.requests.length;
  const second = await requestGuide("Another app");
  assert.ok("error" in second && second.resetsAt === nextReset() && /used up/.test(second.error));
  assert.equal(empty.requests.length, asked);
  assert.deepEqual(await requestGuide("Notion"), { slug: "notion" }); // finished guides still open
  empty.close();
  assert.match(explain({ status: 503 }), /used up/);
});
