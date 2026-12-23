# What a guide contains

A guide answers one question: **what stands between this app working on my account and any customer being able to connect it?**

It is stored as JSON ([schema](schema/guide.schema.json)). The page, the live agent and the accuracy checks all use the same file. [HubSpot](guides/hubspot.json) is the first worked example.

## Sections, in reading order

| # | Section | Question it answers |
|---|---|---|
| 1 | Verdict | How hard is it, how long will it take, and what should I start today? |
| 2 | Alternatives | Do I need my own OAuth app at all? |
| 3 | Readiness | What can I do now, with my first customers, and with anyone? |
| 4 | Decisions | What must I choose before creating the app, and can I undo it? |
| 5 | Steps | What do I do next, who does it, and how do I know it worked? |
| 6 | Approval | What will be checked, how long does it take, and what if I'm rejected? |
| 7 | Blockers | I'm stuck. What does this symptom mean? |
| 8 | Contact | Who do I ask, and what do I send? |
| 9 | Unknowns | What couldn't we confirm, and how can I find out? |
| 10 | Evidence | Where did each fact come from? |

Sections 1 to 4 should let someone decide without scrolling through the steps.

## Rules

**The verdict belongs to a use case.** Each guide states what it assumes is being built, which scopes it needs, and what would change the answer.

**Working time and waiting time stay separate.** Working time says whether it was measured, stated by the provider, estimated or unknown.

**Waiting time has two answers.** One is what the provider says, and the other is what developers report. They are never merged, and either can be unknown.

**MCP servers are checked for both registration methods.** Client ID Metadata Documents are the current method. Dynamic Client Registration is deprecated but still in use. If a server advertises neither, the guide says setup is still needed.

**Difficulty has fixed meanings.**

| Value | Meaning |
|---|---|
| Easy | Self-serve, with no review before anyone can connect |
| Moderate | First customers can connect before review, but wider use needs approval |
| Hard | Review, a paid assessment or proof of a business is needed before real customers can connect, or limits before approval make the app impractical |
| Closed | Partners only, or not accepting new apps |
| Unknown | Not enough evidence to say |

**Steps say how, not just what.** Build steps include `details`: request examples, sample settings, token handling and limits. This is free text, but every fact in it needs evidence on the step.

**Effort is always answered.** If nobody has timed the setup, give an estimate and label it as one.

**Choices state their cost.** A recommendation says what the developer gives up, especially if it can't be undone. The steps assume the recommendation, so each choice also says what to change if the developer picks the other option.

**What would change the answer needs evidence too.**

**Every step has an owner.**

| Owner | Use when |
|---|---|
| Agent | It can be done with files, commands or public pages |
| Agent prepares, you finish | The agent drafts it, and a person approves or submits |
| Only you | It involves signing in, secrets, legal agreements, payment or identity |

**Every fact has a status.**

| Status | Needs |
|---|---|
| Tested | A note of what was tried and what happened |
| Sourced | A link, the section heading, the date checked, the type of source and a passed claim check |
| Inferred | The facts it was worked out from, leading back to a test or a source |
| Unknown | It must be marked unknown. A fact with no evidence and no label fails the checks |

**Sources are ranked.**

| Rank | Source | Can support |
|---|---|---|
| 1 | Official: the company the fact is about | Anything |
| 2 | Another company's guide | Reported times and blockers |
| 3 | Forums and personal posts | Reported times and blockers |

**Every sourced fact passes three checks.** The link works, the page is relevant, and the page supports every part of the claim. A claim that is only partly supported fails until it is rewritten.

## Outcomes the live agent can return

`self_serve`, `review_required`, `partner_only`, `no_oauth` and `unresolved`. The last three are valid results. They still give the verdict, alternatives, contact and unknowns, but may have no steps.

Use `review_required` if any readiness level needs a review, even when first customers can connect without one.

## When some facts fail

Facts that fail a check are removed, along with anything that relied on them. The guide is then marked `partial` and lists what is missing. If the facts behind the verdict fail, the outcome becomes `unresolved`.

## Checking a guide

```bash
npm run validate
```

This confirms that the structure is right, every cited fact exists, no fact is unused, steps are in a workable order, every fact has evidence or is marked unknown, "measured" times cite a test, weaker sources stay in their place, and every sourced fact has a passed claim check.

It reads the recorded result of the claim check. It can't open the page and repeat it. How that check is done is in the [agent plan](AGENT_PLAN.md).
