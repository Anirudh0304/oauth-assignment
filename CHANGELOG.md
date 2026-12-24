# Change log

What changed in this project, from the first idea onwards, and why. Newest entries are at the bottom. Each entry says what prompted the change, because that is what we learned.

**Status:** Applied = in the files. Planned = agreed for a part that isn't built. Proposed = not decided yet.

## Ideation

| # | From | To | Why | Status |
|---|---|---|---|---|
| 1 | "Is the OAuth app approved?" as one question | Three levels: works for me, first customers, anyone | HubSpot allows 25 customer accounts before listing, so a developer can launch long before approval | Applied |
| 2 | Cover the whole journey equally | Go deep on deciding, setting up and live generation. Approval and blockers are sections in the guide | The budget is 6 to 8 hours, and the assignment asks for a focused slice | Planned |
| 3 | Assume an MCP server removes the setup | Check each server | HubSpot has an MCP server, but a custom product still needs its own connector and credentials | Applied |

## Defining the guide

| # | From | To | Why | Status |
|---|---|---|---|---|
| 4 | Free-form guide text | A fixed structure in JSON with 10 sections | The page, the agent and the checks can all use one file | Applied |
| 5 | Facts with links | Facts marked tested, sourced, inferred or unknown | Developers need to know what to rely on, and the assignment asks for this | Applied |
| 6 | Steps only | Steps marked agent, agent prepares, or only you | The assignment asks what an agent can do and where the developer takes over | Applied |
| 7 | HubSpot draft said only listing helps with the unverified warning | Added a step to verify your domain | Rereading HubSpot's page showed a missed option | Applied |
| 8 | Two wrong section headings in HubSpot sources | The real headings | A check of every cited heading found them | Applied |

## After researching how others do it

| # | From | To | Why | Status |
|---|---|---|---|---|
| 9 | One waiting time | Official and developer-reported times, kept separate | Nango reports 5 to 20 days for prepared customers, against the 4 to 6 weeks it says Google publishes | Applied |
| 10 | Look for one kind of automatic MCP registration | Look for both | The MCP specification has deprecated the one we were checking | Applied |
| 11 | A fact needed only a link | The link works, the page is relevant, and it supports the whole claim | A study found over 94% of the strongest models' links worked, but only 39 to 77% of cited facts were accurate | Applied |
| 12 | All sources treated alike | Official first. Forums and other companies' guides support only reported times and blockers | Anthropic's early research agents favoured poor sources | Applied |
| 13 | No way to measure the agent | 10 test cases covering every outcome | Without known answers we can't tell if a change helps | Applied, not run yet |
| 14 | Number of researchers undecided | One, with 8 searches and 15 pages to start | One app is a narrow question, and more agents cost more | Planned |

## Corrections from the independent claim check

A separate agent compared 25 HubSpot facts with their pages, without seeing how they were written. 21 passed.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 15 | "The app must use every scope it requests" | "The app must only request the scopes it needs" | The first rule is only for apps with app cards | Applied |
| 16 | A verified domain gives a "softer" warning | It adds your domain to a page that still says the app isn't reviewed | "Softer" was our word, not HubSpot's | Applied |
| 17 | MCP credentials come from a connector you create | They come from that or a built-in HubSpot connector | We left out half of the sentence | Applied |
| 18 | A broad claim about creating apps, under the wrong heading | A narrower claim under the right heading | The cited section didn't support it | Applied |
| 19 | Ask a Super Admin to install the app | Ask anyone whose permissions match the app's scopes | We recommend user-level access, but this advice was for account-level apps | Applied |

## Cross-checking the whole approach

An independent reviewer read the assignment and our files. Its verdict was "right, with changes". We confirmed 20 to 22 ourselves.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 20 | HubSpot guide recommends user-level access without its costs | Say it has no webhooks or agent tools and only partial API support | The choice can't be undone, so a developer could have to start again | Applied |
| 21 | HubSpot guide says AI connectors must use user-level access | Say user-level access, or build on HubSpot's MCP server | HubSpot allows both | Applied |
| 22 | A claim with no evidence passes the checks | It must be shown as unknown | We planted an invented rule and it was accepted | Applied |
| 23 | HubSpot's hands-on time is "Not measured yet" | A labelled estimate until we measure it | Effort is one of the assignment's main questions | Applied |
| 24 | Real setup attempts come last | Do them on two apps before polishing the site | The assignment asks agents to attempt setup, and we have barely done so | Planned |
| 25 | One failed check blocks the whole guide | Repair it or show a partial guide | A live demo shouldn't fail because of one bad fact | Applied |

### Trial: our process against one simple prompt

Both wrote a guide for Attio. A checker who didn't know which was which compared 15 claims from each with Attio's docs.

| | Our process | One simple prompt |
|---|---|---|
| Claims fully supported | 13 of 15 | 12 of 15 |
| Pages opened | 15 (our limit) | About 38 |
| Time | About 2.5 minutes, before any claim check | About 2.5 minutes |
| Better at | Choices you can't undo, who does what, open questions | Build details, deciding, effort estimates |
| Checker would follow | | This one |

This was one app and one run. One agent did all our writing stages, and the claim check wasn't included, so it doesn't prove which process is more accurate.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 26 | Up to 15 pages | About 40, with a time limit | Ours said token expiry was unknown, but Attio documents it on a page we didn't use | Planned |
| 27 | Short steps | Add build details: token handling, scopes, rate limits, webhooks and request examples | The checker said our build step was too thin to ship from | Applied |
| 28 | Every part of the guide in strict fields | Strict fields for the decision, owners and evidence. Free text for build instructions | The simple prompt explained the work better | Applied |

## Applying the cross-check fixes

Fixes 20 to 28 were approved and applied. 24 and 26 are in the [agent plan](AGENT_PLAN.md) because they affect parts that aren't built. These changes came up while applying them.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 29 | The headline and difficulty needed no source | The verdict must cite evidence too | It's the part people read first, and an invented headline would have passed | Applied |
| 30 | Every app must have a website in the guide | It can be empty | For an app that doesn't exist, the agent would have had to invent one | Applied |
| 31 | HubSpot steps went from saving the secret to testing | Added steps to create a test account and build the sign-in flow | The test couldn't work without them | Applied |
| 32 | HubSpot access choice was only about getting listed | It also covers data exposure | An account-level token can read every contact, whoever approved it | Applied |

### Second independent check

A new agent checked 19 new or corrected facts and the build instructions. All 19 facts were supported, but the instructions had mistakes.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 33 | Token refresh listed two values | It lists all four, including the client ID and secret | HubSpot requires them, so refreshing would have failed | Applied |
| 34 | A log was suggested for any failed request | Only for failures while connecting | The log doesn't cover later API requests | Applied |
| 35 | 110 requests per 10 seconds as a firm limit | A planning figure with its source versions named | HubSpot doesn't mention the version user-level apps need | Applied |
| 36 | "Anyone with matching permissions can install" (change 19) | Try that, then ask a Super Admin. Listed as unknown | HubSpot's own pages disagree, so change 19 was too confident | Applied |
| 37 | One API address, taken from an unrelated example | An address we tested | Both HubSpot addresses recognised the request | Applied |
| 38 | Checked facts only | Also check build instructions | All the facts passed while the instructions built from them were wrong | Applied to HubSpot, planned for the agent |

## Building flow 1: Decide

The first working page. It opens a guide and answers how far you can get, how long it takes and what to choose.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 39 | Build the live agent first, then the website | Build one flow at a time: Decide, Set up, Get approved, Generate live, Find | You asked for this. Decide is a developer's first question and needs no Claude API access | Applied |
| 40 | A written verdict with a difficulty label at the top | A route with three stops and a barrier where the provider stops you | How far you can get matters more than a rating, and it reads at a glance | Applied |
| 41 | First draft, before looking at references | Shorter headline, line stops at the barrier, recommended choice set on its own sign panel | Signage work on Dribbble keeps one clear message per panel. Pinterest needed a login, so it wasn't used | Applied |
| 42 | Sources listed at the end of the guide | Sources open beside each statement, showing whether we tested it, read it or concluded it | Readers can check a claim where they read it | Applied |
| 43 | Barrier placed outside the page margin for apps closed from the start | Space reserved for it | It would have been cut off on a tablet | Applied |

## Building flow 2: Set up

A page with every step, who does it and how you know it's done.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 44 | One long guide page | A page for each flow, with its own link | You can send someone the steps without the decision, and each page stays short | Applied |
| 45 | A numbered list of steps | A checklist that shows what you can start now | Some steps can run side by side, which a plain list hides | Applied |
| 46 | A label saying an agent can do a step | A "Copy for your agent" button with the instructions, sources and safety rules | The label alone didn't help anyone hand the step over | Applied |
| 47 | Progress stored on a server | Progress saved in the browser | It needs no accounts, and shared links don't show anyone else's progress | Applied |
| 48 | Build details shown as plain text | Formatted text with hidden code blocked | Generated guides will use text from other websites, so they mustn't be able to run code | Applied |
| 49 | A guide without steps said there was nothing to set up | It says we couldn't confirm the steps, if that's the reason | Removed steps would have looked like good news | Applied |
| 50 | Long code stretched the page on a phone | The code scrolls inside its own box | Text was cut off at the right edge | Applied |

## Fixing the code review

The review compared the build with the assignment.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 51 | Setup steps assumed one set of choices without saying so | Set up and the copied agent text name the assumed choices and say what to change for the others | Someone who chose differently would have built the wrong app | Applied |
| 52 | White source links on a pale panel | Normal link color. White only applies on green | They couldn't be read | Applied |
| 53 | Estimates and unconfirmed statements looked like facts | Each is labelled "Our estimate" or "Not confirmed" | The guide must be clear about what is uncertain | Applied |
| 54 | A conclusion could be based on nothing, or on another conclusion that pointed back to it | Every conclusion must lead back to a test or a source | Unsupported claims passed the checks | Applied |
| 55 | "What would change the answer" had no evidence (format version 3) | It needs evidence like everything else (version 4). HubSpot's two entries now cite its docs | One of them, about static tokens, had no source at all | Applied |
| 56 | A repaired step kept its old "done when" text | That text is replaced too | It could repeat the fact that had just failed | Applied |
| 57 | Repair missed statements with no evidence and official facts listed as developer reports | Repair fixes every evidence problem the rules can find | A repaired guide could still fail the rules | Applied |
| 58 | The check silently did nothing if the folder's path had a space | It always runs | A broken guide could have been published | Applied |
| 59 | A guide's file name could differ from its address | The check compares them | The page would have been missing or wrong | Applied |
| 60 | Any incomplete guide without steps said "We couldn't confirm" | Only a guide with an unresolved outcome says so | An app without OAuth really has nothing to set up. This corrects change 49 | Applied |
| 61 | Conclusions listed facts without links | The links behind them are shown, and included in the copied agent text | Readers couldn't check a conclusion | Applied |
| 62 | The production server always used port 4330 | It uses the port the host provides | Most hosts would have failed to start it | Applied |
| 63 | Rule tests kept outside the project | `npm test` runs them | Anyone reviewing the code can repeat them | Applied |

## Building live generation

Enter an app name or website and the agent writes a guide at its own link.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 64 | Get approved next, live generation later | Live generation first | Reviewers may enter an app of their own, so it matters more. You agreed to this order | Applied |
| 65 | Write the guide, then check its facts | Check facts first, and write only from those that passed | The writer never sees a wrong fact, so there is less to remove later | Applied |
| 66 | The model writes links and labels | Our code adds links, dates, check results and MCP results. The model can only cite facts by number | It can't invent a source or claim we tested something | Applied |
| 67 | Notes returned at the end of research | Facts saved as they're found | Running out of time keeps what was found | Applied |
| 68 | The model decides what counts as an official source | Our code also compares the address with the company's own domains | A forum post could have been labelled official | Applied |
| 69 | Trust the checker when it says a page supports a claim | Our code also confirms that the page really opened | A checker could answer from memory | Applied |
| 70 | The writer corrects a failed fact | The checker rewrites a partly supported fact to match the page. The writer corrects guide text once, then it's removed | The checker has the page open, and this avoids a second round of page checks | Applied |
| 71 | One database table | Guides saved as files, beside a record of what was corrected or removed | It does the same job with less to set up. The host needs a disk that persists | Applied |
| 72 | 5 minutes for the whole run | 3 minutes for research, and a stop at 12 minutes in total | Checking and writing need their own time. These limits haven't been timed with the real API | Applied |
| 73 | The address opened the HubSpot guide | A page to enter an app, and a list of guides | There was no way to ask for a guide | Applied |
| 74 | No limits on use | Two guides at once and 20 a day, set with `GUIDES_PER_DAY` | Each new guide costs money, and the page will be public | Applied |
| 75 | All guides look the same | Guides written live say that no person has reviewed them | Readers should know the difference | Applied |

## Switching to free services

| # | From | To | Why | Status |
|---|---|---|---|---|
| 76 | Claude Opus 5.6 through the Claude API | Gemini Helium on Google's free tier | You asked for a free option. Input and output are free, but Google may use the content to improve its products, so only app names and public pages are sent | Applied |
| 77 | Search and page reading built into the model | Tavily for both | Google Search isn't in Gemini's free tier. Tavily gives 1,000 free credits a month without a card | Applied |
| 78 | The checker opened each page again | Our code keeps each page's text and gives the checker the same text the researcher read | The checker can't answer from memory, and pages are read once | Applied |
| 79 | One check request per page | Up to four pages in each check | A guide needs fewer Gemini requests, estimated at 17 instead of 35. The free daily limit isn't published in the docs | Applied |
| 80 | Up to 15 searches and 40 pages, 3 minutes of research, 12 minutes in total | About 10 searches and 20 pages, 4 minutes of research, 15 minutes in total. Pages are cut at 30,000 characters | Stays inside the free plans. A long page may lose facts near its end | Applied |
| 81 | A Claude sign-in or key | `GEMINI_API_KEY` and `TAVILY_API_KEY` in `.env.local`, with `.env.example` as a template | Keys stay out of the code and the submission | Applied |

## After the first real run

Notion, 23 December 2026: 9 minutes, 10 Gemini requests, 8 searches and 12 pages. 22 of 23 facts were confirmed, and the outcome and both known answers were right.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 82 | One bad detail removed the whole step | Only the bad part is removed when the rest still makes sense | Notion lost "Create the public OAuth integration" over one missing condition in its code sample | Applied |
| 83 | The reviewer reported anything the cited facts didn't cover | It reports only what could mislead a developer, and accepts support from any confirmed fact | It rejected a correct button name because a different fact supported it | Applied |
| 84 | Text such as "The facts don't name a support email" | The writer is told never to mention its notes | Readers can't see them | Applied |
| 85 | The model supplied the developer portal address | It's kept only if the search returned it | Notion's address was a guess | Applied |
| 86 | Research began with nothing open | Likely official pages and Composio's page for the app are opened first | The run never looked at Composio, and each Gemini request took about a minute | Applied |
| 87 | Guides could only be written through the site | `npm run generate -- Notion` also works | It shows each stage, which helps when filling the library | Applied |
| 88 | One Gemini model, and the run failed when it was used up | The next free model takes over when one is used up or busy, and the record shows which were used | The second run stopped after 6 minutes. Google allows 20 free requests a day for each model, and a guide needs 10 to 15 | Applied |
| 89 | Running out of research time could leave opened pages unused | One last request takes the facts straight from the open pages | The third run opened 9 Notion pages, then stopped with nothing saved and wrongly said it found no documentation | Applied |
| 90 | The model decided whether to test an MCP server | Our code also tests any MCP address it finds in the provider's own docs | A run that is cut short shouldn't lose it | Applied |

## Building the approval page

The Notion guide now on the site came from a run started on the website. It took 9 minutes and 12 requests, using the backup models. The outcome and both known answers were right, but it is thinner than the first guide: 11 sourced facts instead of 21, and one known problem instead of five.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 91 | A finished run replaced any guide with the same name | The first run to finish is kept | A run from the website and one from the command line wrote Notion at the same time, and the second silently replaced the first | Applied |
| 92 | The model had to notice Composio's managed app | Our code reads that line on Composio's page and saves it as a fact, which is then checked like the others | Every finished Notion guide so far listed this option as missing, though Composio's page states it | Applied |
| 93 | With no known contact, the guide said "Notion's developer support" | A contact must cite a source, or it is left out | We made that name up | Applied |
| 94 | Approval details, problems and contacts were in the guide file but not on the site | A third page, "Approval and help" | The assignment asks for approval requirements and blockers. This closes a gap from the code review | Applied |
| 95 | Every stage used the best Gemini model first | Finding the app and checking facts start with a lighter model | You chose to stay on the free plan, where the best model allows only 20 requests a day | Applied, not yet tried with real Gemini |

## Validating what is built

23 December 2026. We compared every sourced fact with its live page: 47 for HubSpot and 11 for Notion. All 17 pages opened. We also repeated the tests that need no sign-in, and got the same results.

- **HubSpot:** no wrong facts found.
- **Notion:** no wrong facts found, but the guide misses things its own pages say. A rejected listing gets an email and can be resubmitted. Permissions are set as capabilities on the Configuration tab. Each user has to authorize separately. The token request needs `redirect_uri` only in some cases, and the guide doesn't say so.
- **What we learned:** our checks catch wrong facts, but not missing ones.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 96 | A guide the agent wrote could never be replaced | `npm run generate -- Notion --replace` rewrites it, and keeps the old one until the new one is finished | Entry 91 kept the first guide for good, even a weak one | Applied |
| 97 | Work estimates were left open | The estimate must count every step in the guide | Two Notion runs gave 2 to 4 hours and 30 to 60 minutes for the same job | Applied |

## Rebuilding research

| # | From | To | Why | Status |
|---|---|---|---|---|
| 98 | The model searched, opened and read pages in turns | Our code searches and opens the key pages at once, and the model reads them together | Research took 4 to 5 minutes, mostly waiting on Gemini. HiBob's research opened one page | Applied |
| 99 | Nothing tracked what was missing | Facts are filed under 14 questions. Unanswered ones get one second look | Notion's guide missed what happens after a rejection, though its own source page says it | Applied |
| 100 | The model could save facts from search results | It only gets pages we opened | HiBob facts were saved from pages nobody had opened yet | Applied |
| 101 | Any website could be opened | Personal project hosts and copies of the same page are skipped | Searches found other people's OAuth guides, which aren't evidence, and opened some pages twice | Applied |
| 102 | A blank review time or rejection answer stayed blank | If we have a confirmed official fact, our code uses it | The writer can overlook a fact | Applied |
| 103 | Retries stopped after 15 seconds when Gemini was busy | They go on for almost 2 minutes, unless every model is used up | A test run failed on a short spike in demand | Applied |
| 104 | A bad headline removed the whole verdict | Only the bad sentence goes, and a plain one based on the checked outcome replaces it | HiBob came out as "unresolved" over one sentence | Applied |
| 105 | Guides listed alternatives we knew nothing about | They're left out | "The facts do not state if API keys are available" helps nobody | Applied |

The page choice was tried on real pages for Notion, Slack and HiBob.

HiBob with the old and new research, on the same small backup model:

| | Old | New |
|---|---|---|
| Gemini requests | 14 | 8 |
| Pages opened during research | 1 | 15 |
| Facts confirmed | 9 | 12 |
| Time for research | 75 seconds | 57 seconds |
| Total time | 127 seconds | 226 seconds, mostly the final check |
| Outcome (should be partners only) | Right | Unresolved, because of the flaw fixed in entry 104 |

All 7 facts in the new guide matched their pages. The new guide still missed service users and the MCP server, which were on pages it had opened.

## Fixing missing details and uneven estimates

| # | From | To | Why | Status |
|---|---|---|---|---|
| 106 | Confirmed facts could be left out without anyone noticing | Official facts the guide doesn't use, or cites without saying, appear under "Also worth knowing" | Notion's guide cited the page saying each user authorizes separately, but never said it | Applied |
| 107 | What users see and do when connecting was part of another question | It has its own question, which makes 15 | Notion's separate authorization was missed | Applied |
| 108 | The model estimated the work | Our code does, from the kind of work | Two Notion runs gave 2 to 4 hours and 30 to 60 minutes. Counting steps was tried first, but the number of steps changes between runs | Applied |
| 109 | The final check took three requests: review, correct, review again | Two: the reviewer also corrects, and a lighter model rechecks only those fields | It was the slowest stage of the HiBob run | Applied |
| 110 | A review for an optional listing could count as required | The writer and reviewer are told it doesn't | A test run called Notion "review required" | Applied |
| 111 | The model wrote the Composio and MCP options | Our code writes them from Composio's page and our own test, and also tries the provider's usual MCP address | Both options kept being dropped or missed | Applied |
| 112 | Settings could be listed as permissions | The writer is told the difference | "Any workspace" was listed as one | Applied |

Tried on Notion with the small backup model:

| | Before | After |
|---|---|---|
| Total time | 526 seconds, on larger models | 82 and 133 seconds |
| What happens after a rejection | Missing | Included |
| Where permissions are set | Missing | Included |
| Each user authorizes separately | Missing | Included |
| Outcome | Right | Wrong in the first run, right after entry 110 |

## Writing the README

| # | From | To | Why | Status |
|---|---|---|---|---|
| 113 | No README | A short one with setup, key decisions, what we checked and limitations | The assignment asks for it. We followed its setup on a clean copy without keys: it installed, built and ran | Applied |
| 114 | The Node version wasn't stated | Node 22.18 or later, in the README and `package.json` | The tests and `npm run generate` run TypeScript directly, which older versions can't do | Applied |

## First runs on the main models with the new research

| # | From | To | Why | Status |
|---|---|---|---|---|
| 115 | Our code waited up to 280 seconds for a model, then the run failed | After 60 seconds for simple requests, or 150 for long ones, the next model takes over | Notion failed because its first request never got an answer | Applied |
| 116 | Your own account could be "not confirmed" while any customer could connect | An earlier stage takes the answer of a later one that is open | The new Notion guide contradicted itself | Applied |
| 117 | Descriptions such as "reading pages" could be listed as permissions | Our code drops any with a space in them | The written instruction (entry 112) wasn't enough | Applied |
| 118 | The agent's Notion guide stayed in `data/` | A completed version is in `guides/`. It adds where permissions are set, token refresh and when `redirect_uri` is allowed, each from Notion's pages | Guides in `data/` aren't part of the repository | Applied |
| 119 | Only guides from live runs said who wrote them | Every guide does | AI agents wrote the HubSpot guide too | Applied |
| 120 | Notion facts about apps for any workspace cited the page for apps limited to chosen workspaces. Others used addresses that have moved | They cite Notion's public integrations page and the current addresses | A second check of every fact against its page found it. The facts were right, but a reader following the link would have seen different instructions | Applied |
| 121 | The Notion guide didn't mention the security review | It's listed under what the review asks for | Notion requires it before a Marketplace listing | Applied |
| 122 | HiBob's guide had no setup steps, because our instructions let the agent skip them for partner-only apps | The agent must start with the partner application and cover building and submitting | A developer who gets accepted still needs the steps | Applied, not yet tried with real Gemini |
| 123 | The agent's HiBob guide was thin | A completed version is in `guides/`. It adds five steps, token rules, what each review checks, HiBob's support address and the end of service user access | These were on pages the agent had opened | Applied |

Notion took 253 seconds. The best model never answered, so two weaker ones wrote it. HiBob took 208 seconds and got the outcome right.

## Real Notion setup

23 December 2026, with one account and one workspace. The agent filled in the form and ran the test. A person signed in, accepted the terms, saved the secret and approved access. The code exchange, an API request and a token refresh all worked.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 124 | The guide said to choose the capabilities you need | It says what is on by default and to turn off the rest | A new connection can edit content and read users' email addresses | Applied |
| 125 | Nothing about terms, the default authentication method or local addresses | All three are covered | Creating a connection accepts the Developer Terms, the form starts on API token, and `http://localhost` works although the portal says HTTPS | Applied |
| 126 | "Save both new tokens" | It also says the old access token stops straight away | It returned 401 right after the refresh. The page we cite doesn't say this | Applied |
| 127 | The page always said the steps hadn't been tried | It says we followed them when every step cites a test of ours | Notion's have now been tried | Applied |

## Making the site quicker to use

You chose to improve the road-sign look, not replace it.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 128 | The home page listed each guide's headline | A table compares who can connect today, difficulty, waiting time and setup steps, easiest first | People had to open every guide to compare them | Applied |
| 129 | Difficulty and waiting time were below the first screen | They're at the top, with the work involved, above the route | They are the first questions in the assignment | Applied |
| 130 | Every setup step was open | Only the current step is open. Links, "Find in page" and "Open all steps" still reach the rest | HubSpot's page had about 2,000 words showing | Applied |
| 131 | Sources took their own line under almost every statement | They follow the sentence, and say "We tested this" when we did | They cluttered the pages | Applied |
| 132 | Choices that can't be undone had a colored side line | The words "You can't change this later" are highlighted | The words say more than a line | Applied |

## Testing an app we had never tried: Xero

23 December 2026. We typed "Xero" into the site, as a reviewer would, and compared the result with Xero's own pages.

**Run 1 got the main answer wrong.** The facts we compared with their pages were right, but the guide said any customer can connect at once and that certification is only for the App Store. Xero's pricing page allows 5 connections free and 50 for $35 AUD a month, and asks for certification above that. **Run 2** had the main answer right, but said certification starts at Core. It starts at Plus.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 133 | A question counted as answered as soon as one fact mentioned it | Questions the model calls only partly answered also get a second look | "Client Credentials apps connect to one organisation" closed the question about customer limits | Applied |
| 134 | No search for plans and prices | Limits and prices are a question of their own, searched for in every run | Two pages said the limit "depends on the plan", and nothing followed that up | Applied |
| 135 | The writer could conclude that anyone can connect because pages only mentioned a review for listings | "Anyone" needs a fact that says so. A limit that only a certification lifts counts as a required review | Silence isn't a yes | Applied |
| 136 | Table rows with blank cells reached the model with those cells missing | Our code marks each such row, and the model may not guess its columns | "App Certification" appeared three times for five plans, so the model guessed which | Applied |
| 137 | A page that came back nearly empty was used as it was | It's read again in a slower mode that runs scripts. If it's still empty, it's dropped | Xero's certification page came back as 39 characters. The slower mode opened its permissions page, but not that one | Applied |
| 138 | The second look sent every page again | It sends only the new pages | Five new pages, including the 10-customer rule, added almost no facts | Applied |
| 139 | The model said who needs a review, separately from the route | Our code takes it from the route | Run 2 ended with "unknown" beside "after review" | Applied |
| 140 | "An agent can connect without you registering an app" | "may be able to connect", and that we haven't tried signing in. The reviewer no longer rewrites this text | We only read the server's settings, and Xero's docs for its developer server say to create an app | Applied |
| 141 | "We removed these because we couldn't confirm them" | "We left these out" | Some were never written | Applied |
| 142 | Backticks showed in question titles | They're shown as code, and removed from step titles | One of Xero's questions had them | Applied |
| 143 | The run log didn't say which pages were read | It lists them | We couldn't tell a page that was missed from one that was misread | Applied |
| 144 | A model that didn't answer was tried again after 90 seconds, and quick requests waited up to 60 seconds | It goes last for 5 minutes, and quick requests wait 30 | Finding the app took 6 minutes in run 3 | Applied |
| 145 | When every model was busy, a run gave up after about 2 minutes | It keeps trying for about 4, and logs which model failed and why | Run 3 failed while writing, and the log didn't show the others | Applied |
| 146 | Some code samples ran together on one line | Our code puts them on their own lines | All the samples in runs 1 and 2 were like this | Applied |
| 147 | Three guides | A fourth, for Xero, built from run 2 and corrected from Xero's pages | It adds a new kind of case: paid plans, then a certification that needs 10 active customers | Applied |

**Runs 3 and 4 didn't produce a guide.** Two of the free Gemini models had used their 20 requests for the day, partly on requests that timed out, and the others were busy. So fixes 136 to 146 pass our tests, but no live run has finished with all of them.

Our corrected guide also dropped two claims that aren't on the pages now: the number of questions in a security form, and a description of bulk connections.

## Being clear about the free limit, and two more guides

23 December 2026. We're staying on the free plans, so a reviewer may well reach the limit. The site now explains that instead of looking broken, and has more finished guides to open. None of this used a Gemini request.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 148 | "This site has used up its Gemini limit for now. Try again later." | It says when the limit resets, in the visitor's own time | "Later" could mean a minute or a day | Applied |
| 149 | "Gemini is busy", even when most models were out of requests for the day | It says the daily requests are mostly gone, and when they reset | Runs 3 and 4 for Xero looked like a short delay, but waiting a few minutes couldn't have helped | Applied |
| 150 | A request started a run even with no Gemini requests left, and a used-up model was tried again every hour | The form says so straight away, and a used-up model rests until the reset | The run could only fail | Applied |
| 151 | A failed run only offered to try again | It also lists the finished guides, and the form says that only a few can be written a day | A visitor should have something useful to open | Applied |
| 152 | Four guides | Six. Slack has a long review that can't start until 10 workspaces use the app. SendGrid has no OAuth sign-in that we could find | They add two kinds of case we didn't have. Both were written from the providers' own pages in a coding session, not by the live agent | Applied |
| 153 | A guide for an app without OAuth still said "OAuth app" and "Create the app" | It says "connection" and "Get your own API key" | There is no app to create | Applied |
| 154 | Long error names made the approval page wider than a phone screen | They wrap | Slack has one with 36 characters | Applied |
| 155 | The README mentioned the free limit near the end | It's near the top, with what happens when a live run fails | Reviewers should know before they try one | Applied |
| 156 | First versions of the Slack and SendGrid guides | Corrected after a second agent checked all 65 sourced facts | One fact was outdated: SendGrid's free plan is now a 60-day trial. Some advice was wrong or incomplete, about Composio's Slack apps, what happens when an installer leaves, and customers who only allow Marketplace apps | Applied |

**Slack's own pages disagree in places.** Its distribution page describes unlisted apps as fine for early customers, but its API terms don't allow selling one without an agreement. A third page allows charging before approval if you plan to list the app. The guide combines all three. Its pages also disagree on whether an app stays installed when the person who installed it leaves, so the guide plans for both.

## Getting ready to publish

23 December 2026. Nothing is online yet.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 157 | A host with a disk, at about $5 to $7 a month | Render's free plan, set up in `render.yaml` | We're staying on free plans. The finished guides are part of the code, so they don't need a disk | Prepared |
| 158 | A guide written live had a link to share, with no warning | On the free plan, the guide says to save it as a PDF, and a missing page says why it may be gone | The free plan loses new files when the site sleeps or restarts | Applied |

## Fixes from the second code review

23 December 2026. A review of all the code found 15 problems that a visitor or developer could run into. We fixed them all, without using a Gemini request.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 159 | A saved PDF left out code samples and sources, and cut long lines of code | It includes them, and long lines wrap. The notice says to save all three pages | On the free host, a PDF is the only lasting copy of a live guide | Applied |
| 160 | The green header's links and route printed white on white | They print in dark ink | The next steps and the route couldn't be read | Applied |
| 161 | The progress page always said you could close it and come back | On the free host it says to keep the page open | The site sleeps after 15 minutes without visits, and the run is lost | Applied |
| 162 | A corrected headline over 200 characters failed the whole guide | It's shortened, like the first version of the headline | One long sentence cost a full run | Applied |
| 163 | When the "any customer" stage was removed, the headline could still promise it | The headline, outcome and approval page say it isn't confirmed, and our rules check for this | The guide contradicted itself | Applied |
| 164 | One used-up model out of four counted as "most" of the daily limit | At least half must be used up. Otherwise the site says Gemini is busy | Trying again soon would often have worked | Applied |
| 165 | If the last models didn't answer, the site said "This took too long" | It names the daily limit and the reset time when most models are used up | Trying again couldn't have helped | Applied |
| 166 | A failed run could keep sending Gemini requests in the background | It stops all of them | They used up the free limit for nothing | Applied |
| 167 | Names we couldn't find counted toward the site's 20 guides a day, with no limit for each visitor | They no longer count for the site. Each visitor can ask for five new guides a day, counted by network address, which is only kept in memory | One person could block new guides for everyone | Applied |
| 168 | If every stage was open, the approval page could still say approval is needed | It always follows the route | The writer sometimes mixed up an optional listing with a required review | Applied |
| 169 | Two steps with the same id became one, with no notice | Both stay, and later steps wait for both | A missing token step would break the setup | Applied |
| 170 | We guessed an MCP address and called it tested after only reading the sign-in settings | A guessed address must also answer like an MCP server | The address itself might not exist | Applied |
| 171 | The agent's own MCP check could count as "We followed these steps with a real account" | It doesn't count | Nobody had followed the steps | Applied |
| 172 | One failed page read near the end lost the whole run | Only the facts from that page are lost | The other facts could still be checked | Applied |
| 173 | `--replace` for an included guide said "Saved", but the site kept showing the old one | It refuses before using any requests, and says which file to edit | It wasted about half a day's free requests | Applied |

## Going live

23 December 2026. The code is on GitHub and the site runs on Render's free plan.

| # | From | To | Why | Status |
|---|---|---|---|---|
| 174 | On the live site, a Gemini model that didn't answer ended the run | The next model takes over, as intended | The production build shortens error names, and we recognised a timeout by its name. Our tests don't use that build, so they missed it. The first run on the live site showed it | Applied |
| 175 | The README said the site wasn't published | It has the live link | It's online | Applied |
| 176 | A README of about 1,700 words | About 900. It keeps the setup, key decisions, main findings and limitations | The assignment asks for a short one. The detail is in this log | Applied |

One finding from the Notion test was only in the README: new connections start with more permissions than most apps need, so the guide says to turn off the ones your app does not need.

## One live run with all the fixes: Attio

24 December 2026. We ran the agent once on Attio, an app it had never tried, using the current code. It finished in 6 minutes 18 seconds with 8 Gemini requests, 9 searches and 16 pages. Several models were busy or didn't answer, and the next one took over each time. Of 30 facts, 29 passed the check. We then compared the guide with Attio's own pages.

- **Right:** the main answer. Up to 25 workspaces can connect before a review, and Attio aims to finish reviews within a week. The sign-in addresses, the token request and most listing rules are right too.
- **Wrong or unsupported:** it says the agent can create the app and set its scopes alone, but a person has to sign in to the console. It says to resubmit after a rejection, which Attio's pages we read don't say. It calls screenshots in listing images the biggest blocker, instead of the 25-workspace limit.
- **Missing:** the steps to turn on OAuth, add the redirect address and submit the app for review. The token request also leaves out `redirect_uri`, which Attio's own example sends. It also leaves out the names of scopes, the limit of 25 writes a second, that tokens don't currently expire, and that every plan includes the API. The warning customers see before approval is only in the evidence.
- **Not checked:** how the guide looks on the site. The preview needed someone to approve it, and this was an automatic run.

No code changed. These fixes came out of it:

| # | From | To | Why | Status |
|---|---|---|---|---|
| 177 | Setup steps can leave out turning on OAuth, the redirect address and the submission | Our rules require a redirect address step for every OAuth guide, and a submission step when a review is needed | Someone following the Attio steps in order would get stuck at sign-in | Proposed |
| 178 | The writer can give a console step to the agent alone | A step in a provider's console needs a person to sign in first | The agent has no login | Proposed |
| 179 | "Resubmit" can cite a fact that only mentions rejection | If no fact covers trying again, the guide says we didn't find an answer | The text check let this one through | Proposed |
| 180 | The README said 11 of 18 live runs finished, and none with all the fixes | 12 of 19, including one with all the fixes, and what that guide got wrong | It changed with this run | Applied |

## Not done yet

- Only Notion's steps have been tried with a real account, in one workspace. No Marketplace listing was submitted.
- The live agent has been tried on Notion, HiBob, Xero and Attio, and finished 12 of 19 runs. Both finished Xero guides had a serious mistake. We corrected the shipped one by hand. Weaker Gemini models still do most of the work, because the best one often doesn't answer.
- The free tier limits how many guides the site can write in a day. The new version needs about 8 Gemini requests for each.
- The HubSpot guide was written and checked with AI agents. No person has verified all of it.
- Test answers were read by an agent and need a person to confirm them.
