// In a file of its own, because it sets the limits for the whole process.
import assert from "node:assert/strict";
import { test } from "node:test";
import { startFakeServices } from "./fake-services.mjs";

test("names we can't find don't use up the site's limit, but do count for the visitor", async () => {
  const fake = await startFakeServices();
  Object.assign(process.env, { GEMINI_API_KEY: "k", TAVILY_API_KEY: "k", GEMINI_BASE_URL: fake.url, TAVILY_BASE_URL: fake.url, GUIDES_PER_DAY: "1", GUIDES_PER_VISITOR: "2" });
  const { getRun, requestGuide } = await import("../lib/runs.ts");
  const ask = async (name: string, visitor?: string) => {
    const r = await requestGuide(name, visitor);
    if (!("run" in r)) return r;
    while (getRun(r.run)!.status === "running") await new Promise((done) => setTimeout(done, 10));
    return getRun(r.run)!;
  };
  assert.equal(((await ask("nosuchapp 1", "a")) as any).status, "not_found");
  assert.equal(((await ask("nosuchapp 2", "a")) as any).status, "not_found");
  assert.match(((await ask("nosuchapp 3", "a")) as any).error, /one visitor/);
  assert.deepEqual(await ask("Notion", "a"), { slug: "notion" });
  assert.equal(((await ask("refuse", "b")) as any).status, "failed"); // a failed run still used requests, so it counts
  assert.match(((await ask("nosuchapp 4", "c")) as any).error, /limit for new guides today/);
  fake.close();
});
