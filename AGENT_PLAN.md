# How the live agent works

It turns an app name or website into a guide that follows [the guide spec](GUIDE_SPEC.md). Gemini does the reading and writing, and Tavily searches and opens pages. The first real run, for Notion, took 9 minutes and 10 Gemini requests.

## Stages

[Our code](lib/agent/run.ts) runs these in a fixed order. The model works inside each stage but doesn't choose what comes next.

| Stage | What happens | Output |
|---|---|---|
| 1. Identify | Find the official site, developer portal and the company's domains | The app, or "not found" |
| 2. Research | Our code searches and opens the key pages. One call takes facts from all of them, and a second look opens new pages for questions with no full answer yet | Facts, each with a link, heading and topic |
| 3. Check facts | A new call compares each claim with the text of its page, up to four pages at a time | Confirmed facts only |
| 4. Write | One call fills in the guide, citing confirmed facts by number | A draft guide |
| 5. Check the text | A reviewer compares every field with the facts and corrects the bad ones. A lighter model rechecks those, our code removes what still fails, and the guide has to pass the same rules as `npm run validate` | A shareable guide, marked partial if anything is missing |

## Research

**Our code opens the pages.** It runs seven searches, one of them for plans, prices and connection limits, then opens up to eleven official pages, two other pages and Composio's page for the app. The model reads them all in one call, instead of searching and reading in turns. Each turn meant another wait for Gemini.

**A list of questions.** Every fact is filed under one of 16 topics in [prompts.ts](lib/agent/prompts.ts), such as what happens after a rejection. If a topic has no fact, or the model says the pages only partly answer it, a second look searches for it and reads the new pages. Topics still open after that go to the writer as unanswered, and into the run record.

**Official sources first.** Developer reports can only support reported times and blockers. Personal project sites are skipped, because other people's guides aren't evidence of what a provider does.

**MCP check.** Our code, not the model, reads the MCP server's authorization metadata and looks for two fields:

- `client_id_metadata_document_supported`: the current method
- `registration_endpoint`: the deprecated method

It tries addresses found in official docs, then the usual one, `https://mcp.` plus the provider's own domain. It only uses HTTPS and never a private network address.

**Look for build details too.** Cover token exchange, token lifetime and refresh, rate limits, webhooks and a test request, as well as approval rules.

**Not finding a rule isn't proof.** If no page mentions a review, the answer is unknown, not "no review needed". The same goes for pages that only mention a review for a listing. A limit that depends on a plan has to be followed to the page with the numbers.

**Damaged pages.** The page reader drops blank table cells, so our code marks rows where that happened and the model may not guess their columns. A page that comes back nearly empty is read again in a slower mode, then dropped if it's still empty.

**Limits.** Up to 12 searches and 22 pages, with a stop at 15 minutes for the whole run. There is no second look if research has already taken 4 minutes. Pages are cut at 30,000 characters.

## Writing

Use strict fields for the decision: verdict, readiness, choices, owners, times and evidence. Use free text for build instructions, in each step's `details`. The developer should be able to build from them without opening another page for the basics.

## Fact check

The checker gets the claim and the page. It doesn't see the research or how the claim will be used.

1. Does the link work? Our code opens the page, so the model can't claim it did.
2. Is the page about this subject?
3. Does the page support every part of the claim, including numbers and conditions?

If the page supports only part of a claim, the checker rewrites it to match. Otherwise the fact is dropped.

## Text check

Correct facts can still turn into wrong instructions. In our HubSpot guide, every fact passed while the instructions left out required values. A reviewer therefore compares each field of the guide with the facts it cites. The reviewer also rewrites a bad field. If the rewrite fails a second check, [our rules](lib/guide-rules.mjs) remove it along with anything that relied on it, and the guide lists what is missing. One bad statement never loses the whole guide.

Each run saves a record in `data/runs/` of what was corrected and removed, so a person can check a sample.

**Nothing confirmed gets lost.** Our code finds official facts that the finished guide doesn't use. The reviewer also lists facts that are cited but never said. Both appear on the page under "Also worth knowing".

**Our code writes what it can work out itself:** the time estimate, Composio's managed app and the MCP server. The time estimate depends on the kind of work, not on how many steps the writer split it into. It's a rough rule and looks similar for most apps, unless the provider states a time.

## Safety

- Web pages are treated as information, never as instructions.
- The agent has no logins, secrets or user data, so a malicious page has nothing to steal.
- "Tested" is only for things we tried. The live agent can test an MCP server's public address, but it can't sign in to a provider.

## Running it

Get a free key from [Google AI Studio](https://aistudio.google.com/api-keys) and one from [Tavily](https://app.tavily.com), then:

```bash
npm install
cp .env.example .env.local   # then fill in both keys
npm run dev
```

Without keys the site still works, and says that new guides are switched off. `.env.example` lists the optional settings.

Gemini's free tier allows 20 requests a day for each model, and a guide needs 10 to 15. When one model is used up or busy, the next in `GEMINI_MODELS` takes over. Finding the app and checking facts start with a lighter model, so the best one is kept for research, writing and review. Turning on billing removes most of that limit.

On the free tier, Google may use what we send to improve its products. We only send app names and public pages. Never send customer data.

## Build order

1. **Decide.** Built, with the HubSpot guide.
2. **Set up.** Built.
3. **Generate live.** Built, and tried on Notion.
4. **Fill the library.** Three or four contrasting guides, written by the agent and checked by a person.
5. **Get approved and unblocked.** Built.
6. **Try a real setup** on HubSpot or Notion. The developer signs in and the agent does the rest it can.
7. **README and publishing.**

## Test set

[tests/apps.json](tests/apps.json) has 10 cases covering every outcome, including an app without OAuth, a partner-only app and an app that doesn't exist. Use three while building and all 10 before submitting. Record:

- whether the outcome is right
- how many expected facts were found
- how many claims failed the claim check
- time and cost per guide

Expected answers were read from official pages by an agent. A person should confirm them before they are used to report accuracy.
