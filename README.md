# OAuth app guides

Before customers can connect an app to your AI agent, you may need your own OAuth app with that provider, and sometimes the provider's approval. This site tells you what that takes: how far you can get today, how long it will take, what your agent can do, and what might stop you.

Look up an app or enter its name or website. If there's no guide yet, an agent researches the app and writes one while you watch. Every guide has its own link to share.

Live site: https://oauth-guides-zdmf.onrender.com

**Before you try it:** the six finished guides always open: HubSpot, Notion, HiBob, Xero, Slack and SendGrid. Writing a new one uses free Gemini and Tavily plans, which only cover about two good guides a day. Each visitor can ask for five new guides a day. A live run can take several minutes, and it can fail when Gemini is busy or the day's limit is gone. The site then says so, shows when the limit resets (midnight in California), and lists the guides you can open. The site also sleeps when nobody uses it, so the first page can take a minute, and links to guides written live stop working after that. Links to the six finished guides keep working.

## Set it up

You need Node 22.18 or later.

```bash
npm install
npm run dev
```

Open http://localhost:4330. Saved guides work without any keys.

To write new guides, get a free key from [Google AI Studio](https://aistudio.google.com/api-keys) and one from [Tavily](https://app.tavily.com). Copy the settings file, fill in both keys, then restart the site:

```bash
cp .env.example .env.local
```

| Command | What it does |
|---|---|
| `npm run generate -- Attio` | Writes a guide from the command line. Add `--replace` to rewrite one the agent wrote earlier. It doesn't replace the six included guides |
| `npm test` | Runs the tests against stand-ins for Gemini and Tavily, so it needs no keys |
| `npm run validate` | Checks the guides in `guides/` against our rules |
| `npm run build`, then `npm start` | Runs the production version |

### Put it online

[render.yaml](render.yaml) has the settings for [Render's free plan](https://render.com/docs/free). In Render, create a Blueprint from this repository and enter the two keys when it asks. The free plan has two catches:

- The site sleeps after 15 minutes without visitors, and the next visit takes about a minute to load.
- New guides are saved as files in `data/`, and the free plan loses them when the site sleeps or restarts. The six included guides are part of the code, so they stay. To keep new guides, use a host with a disk, set `DATA_DIR` to a folder on it, and remove `GUIDES_ARE_TEMPORARY`.

## What's in a guide

- **Decide:** how far you can get with your own account, your first customers and anyone. It also covers time, choices you can't undo, and whether you could skip the OAuth app.
- **Set up:** a checklist that says who does each step: your agent, your agent and then you, or only you. Steps for an agent can be copied straight into one.
- **Approval and help:** what the review asks for, how long it takes, what happens after a rejection, and fixes for common problems.

## How the agent works

1. **Find the app** and the domains its company owns.
2. **Read the documentation.** Our code searches and opens the pages. Gemini takes facts from them for 16 set questions, and questions without a full answer get a second look.
3. **Check each fact** against the page it came from. The checker doesn't see how the fact will be used.
4. **Write the guide** from confirmed facts only.
5. **Check the finished text** against the facts. Anything that still fails is removed, and the guide lists the parts it lost.

More detail is in [AGENT_PLAN.md](AGENT_PLAN.md), and the guide format is in [GUIDE_SPEC.md](GUIDE_SPEC.md).

## Key decisions

- **"Is it approved?" is the wrong first question.** HubSpot lets you connect 25 accounts before any review, so you could launch long before approval. Guides answer for three stages: you, your first customers, and anyone.
- **Every fact shows where it came from.** It is marked as tested by us, stated by a source, or our conclusion. Anything we couldn't confirm says so.
- **Our code runs the process, and the model does the reading and writing.** Our code adds links, dates and test results, so the model can't invent a source or claim we tested something.
- **Working time and waiting time stay separate.** So do the provider's review times and what developers report.
- **An incomplete guide is better than a wrong one.** One bad fact removes only what relied on it.
- **Free services.** Gemini and Tavily both have free plans, so anyone can run this. The cost is a daily limit, so the site says when it's used up and doesn't start a run that can't finish.

## What we checked and learned

We compared every sourced fact in the HubSpot guide and an early Notion guide with its live page: 58 facts on 17 pages. We found no wrong facts in that round. Earlier rounds did find mistakes, and so did using the agent on real apps.

| What we found | What we changed |
|---|---|
| In the first HubSpot check, 4 of 25 facts weren't fully supported by their page | Corrected them, and made "does the page support all of it?" a check for every fact |
| Every fact was right, but the token refresh step left out two required values | The finished instructions are checked too, not only the facts |
| HubSpot's own pages disagree on who can install an app | The guide says so, and lists it as unconfirmed |
| The Notion guide missed what happens after a rejection, though its source page says it | Added a list of set questions, and a section for confirmed facts the guide would have left out |
| The agent made up a support contact for Notion | A contact now needs a source |
| Asked for Xero, an app it had never tried, the live agent said any customer could connect. Xero limits you to 50 organisations until it certifies your app | The agent now looks up limits and prices in every run, and can't treat silence as a yes. We corrected the Xero guide by hand |
| Blank table cells vanish when a page is turned into text, so the agent put Xero's certification under the wrong plan | Our code marks those rows, and the agent may not guess their columns |
| A second agent checked all 65 sourced facts in the new Slack and SendGrid guides against their pages. It found one outdated fact (SendGrid's free plan is now a 60-day trial, though one of its own pages still mentions a free account), and advice that would have misled, such as saying a Slack connection survives when the person who installed it leaves | Confirmed the main points on the pages and corrected both guides. We added the rules it said were missing, such as Slack's terms on customer data |
| Notion facts were right, but some cited the page for a different kind of app | Corrected in that guide. The live agent can still do this |

**Tried with a real Notion account:** a person signed in, accepted the terms, saved the client secret and approved access. The agent filled in the form, set the permissions and ran the sign-in test ([scripts/try-notion.mjs](scripts/try-notion.mjs)). Every request worked. It also showed things the guide had missed: new connections start with more permissions than most apps need, `http://localhost` works for testing, and a refresh stops the old access token straight away.

**Tested without signing in:** which automatic registration methods HubSpot's and Notion's MCP servers support, and which HubSpot API addresses respond.

**Couldn't confirm:** how long reviews really take. We found no developer reports for HubSpot or Notion that we could open and check.

The [change log](CHANGELOG.md) has every change, with the reason for it.

## Limitations

- **Only Notion's setup has been tried for real.** We tested it with one account and one workspace, and didn't submit a Marketplace listing. The steps for HubSpot, HiBob, Xero, Slack and SendGrid come from documentation, and all work times are rough estimates.
- **The live agent isn't fully dependable.** Eleven of its first 18 real runs finished, for Notion, HiBob or Xero. The first Xero guide got the main answer wrong and the second got a detail wrong. We fixed the causes we found, but no live run has finished with all of the fixes yet. The others hit a usage limit, a busy or silent model, or a problem we have since fixed.
- **Free limits are low.** Google allows 20 requests a day for each Gemini model, and a guide needs about 8. Requests that time out seem to count too, so expect about two good guides a day. When the best model runs out, weaker ones take over and guides get thinner.
- **It only reads public pages.** It can't see rules behind a login, and it may miss details on very long pages.
- **Guides go out of date.** Each one shows when it was checked, but nothing rechecks it automatically.
- **Six guides are included, and the goal is 100.** They cover different cases: an optional review (Notion), a review after 25 accounts (HubSpot), partners only (HiBob), a certification tied to a paid plan (Xero), a long review that needs users first (Slack), and no OAuth at all (SendGrid). AI agents wrote and checked all six, and no person has verified everything in them. The live agent wrote the first versions of Notion, HiBob and Xero. The Slack and SendGrid guides didn't use it: we wrote them from the providers' pages in a coding session. A second check then filled gaps from the providers' own pages, so guides written live are thinner than these.
