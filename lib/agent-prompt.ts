import type { Evidence, Guide, Step } from "./guides";
import { thing } from "./summary.ts";

/** Every page behind these facts, including the ones a conclusion was worked out from. */
export function sourceFacts(ids: string[], all: Evidence[], seen = new Set<string>()): Evidence[] {
  return ids.flatMap((id) => {
    const fact = all.find((e) => e.id === id);
    if (!fact || seen.has(id)) return [];
    seen.add(id);
    return fact.basedOn ? sourceFacts(fact.basedOn, all, seen) : [fact];
  });
}

/** One step, written so it can be pasted into a coding agent. */
export function agentPrompt(guide: Guide, step: Step): string {
  const sources = [...new Set(sourceFacts(step.evidence, guide.evidence).flatMap((e) => e.url ?? []))];
  return [
    `${step.title}, for a ${guide.app.name} ${thing(guide)}.`,
    `What we're building: ${guide.useCase.summary}`,
    guide.decisions.length > 0 && `These instructions assume the choices below. If I chose differently, change the settings as described:\n${guide.decisions.map((d) => `- ${d.question} ${d.recommend} If not: ${d.otherwise}`).join("\n")}`,
    step.unknown && "The guide couldn't confirm this step. Find the provider's own instructions first and show me what you found.",
    step.instruction,
    step.details,
    step.humanReason && `Prepare everything you can, then stop and hand over to me. ${step.humanReason}`,
    `Done when: ${step.doneWhen}`,
    "Rules: never ask me to paste a password, client secret or token into this chat, and never print or log one. Read secrets from environment variables. Stop and ask me before signing in, accepting terms or paying for anything.",
    sources.length > 0 && `Sources, checked ${guide.checkedAt}. If a page now says something different, follow the page and tell me:\n${sources.map((u) => `- ${u}`).join("\n")}`,
  ].filter(Boolean).join("\n\n");
}
