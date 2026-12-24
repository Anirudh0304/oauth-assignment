# OAuth app guides

Before customers can connect an app to your AI agent, you may need your own OAuth app with that provider, and sometimes the provider's approval. This site tells you how far you can get today, how long it will take, what your agent can do, and what might stop you.

**Live site: https://oauth-guides-zdmf.onrender.com**

Six guides are ready: Notion, HubSpot, HiBob, Xero, Slack and SendGrid. Enter any other app's name or website, and an agent researches it and writes a guide while you watch. Every guide has a link to share.

**Before you try it:**

- The site sleeps when nobody uses it, so the first page can take a minute.
- A live guide takes several minutes. The free Gemini and Tavily plans cover about two good ones a day. If the limit is gone, the site says when it resets.
- Guides written live are lost when the site sleeps, so save them as PDFs. The six included guides stay.

## Set it up

You need Node 22.18 or later.

```bash
npm install
npm run dev
```

Open http://localhost:4330. The included guides work without any keys. To write new ones, run `cp .env.example .env.local`, add free keys from [Google AI Studio](https://aistudio.google.com/api-keys) and [Tavily](https://app.tavily.com), and restart.

| Command | What it does |
|---|---|
| `npm test` | Runs the tests with stand-ins for Gemini and Tavily, so it needs no keys |
| `npm run generate -- Attio` | Writes a guide from the command line |
| `npm run validate` | Checks the included guides against our rules |

To put it online, create a Blueprint from this repository in [Render](https://render.com/docs/free) and enter both keys. To keep live guides, use a host with a disk, set `DATA_DIR` to a folder on it, and remove `GUIDES_ARE_TEMPORARY`.

## How the agent works

1. **Find the app** and the domains its company owns.
2. **Read the documentation.** Our code searches and opens pages. Gemini takes facts from them for 16 set questions.
3. **Check each fact** against the page it came from.
4. **Write the guide** from confirmed facts only.
5. **Check the finished text** against the facts. Anything that still fails is removed, and the guide says what is missing.

## Key decisions

- **We ask "who can connect today?" before "is it approved?"** HubSpot lets you connect 25 accounts before any review, so you could launch long before approval. Guides answer for you, your first customers and anyone.
- **Every fact shows where it came from.** It's marked as tested by us, stated by a source, or our conclusion. Anything we couldn't confirm says so.
- **Our code runs the process, and the model reads and writes.** Our code adds the links, dates and test results, so the model can't invent a source or a test.
- **Every step says who does it:** your agent, your agent and then you, or only you.
- **Working time and waiting time stay separate.** So do the provider's review times and what developers report.
- **An incomplete guide is better than a wrong one.** One bad fact removes only what relied on it.

## What we checked and learned

- **Notion, with a real account:** a person signed in and approved access, and the agent did the rest. Every request worked. It also showed things the guide had missed, such as a refresh stopping the old access token straight away.
- **HubSpot, against its live pages:** 4 of the first 25 facts weren't fully supported, so every fact now has to pass that check. Later, every fact was right but a step left out two required values, so we check the finished text too.
- **Xero, an app the agent had never tried:** it said any customer could connect, but Xero limits you to 50 organisations until it certifies your app. The agent now looks up limits every time and can't treat silence as a yes. We corrected this guide by hand.
- **Attio, written live with the current version:** it took 6 minutes. The main answer was right: 25 workspaces before a review, which takes up to a week. But the steps left out turning on OAuth, adding the redirect address and submitting the app, so someone following them would get stuck. We haven't fixed this yet.
- **Slack and SendGrid:** a second agent checked all 65 sourced facts. It found one outdated fact and some misleading advice, and we corrected both guides.
- **Couldn't confirm:** how long reviews really take for HubSpot and Notion. We found no developer reports that we could open and check.

## Limitations

- **Only Notion's setup has been tried for real**, in one workspace and without submitting a listing. The other guides come from documentation, and work times are rough estimates.
- **The live agent isn't fully dependable.** Twelve of its first 19 real runs finished. Both Xero guides it wrote had mistakes, and we fixed the causes we found. One full run, for Attio, has finished with all the fixes. Its steps had gaps, as described above.
- **Live guides are thinner than the included ones.** The agent wrote the first versions of Notion, HiBob and Xero, and a second check filled the gaps. The other three were written with AI agents in coding sessions. No person has verified everything in the six.
- **It only reads public pages**, and nothing rechecks a guide after its date.
- **There are six guides, and the goal is 100.** We chose six different cases: an optional review (Notion), a review after 25 accounts (HubSpot), partners only (HiBob), certification on a paid plan (Xero), a long review that needs users first (Slack), and no OAuth that we could find (SendGrid).

More detail: [change log](CHANGELOG.md) with the reason for every change, [agent plan](AGENT_PLAN.md) and [guide format](GUIDE_SPEC.md).
