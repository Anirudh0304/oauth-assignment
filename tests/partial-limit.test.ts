// In a file of its own, because a used-up limit is remembered for the rest of the process.
import assert from "node:assert/strict";
import { test } from "node:test";
import { askJson, connectGemini, dailyLimit, explain, limitBehind, noUsage } from "../lib/agent/gemini.ts";
import { startFakeServices } from "./fake-services.mjs";

test("the limit is only blamed when most models are used up, and then also when the last ones don't answer", async () => {
  const timeout = Object.assign(new Error("x"), { name: "RequestTimeoutError" });
  const useUp = async (...models: any) => {
    const fake = await startFakeServices({ usedUp: models });
    const ask = { system: "You write a guide", prompt: "x", effort: "medium" as const, signal: AbortSignal.timeout(5000), usage: noUsage(), schema: {} };
    await askJson(connectGemini("k", fake.url), ask);
    fake.close();
  };
  await useUp("gemini-helium");
  assert.equal(dailyLimit().left, "some");
  assert.match(explain({ status: 503 }), /^Gemini is busy/);
  assert.equal(limitBehind({ status: 503 }), null);
  assert.match(explain(timeout), /took too long/);
  await useUp("gemini-3.8-flash");
  assert.equal(dailyLimit().left, "most");
  assert.match(explain({ status: 503 }), /used up most/);
  assert.match(explain(timeout), /used up most/);
  assert.match(explain(new Error("x")), /^Something went wrong/);
});
