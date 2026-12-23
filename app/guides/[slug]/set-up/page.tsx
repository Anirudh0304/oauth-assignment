import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ByLine } from "@/components/by-line";
import { NextSteps, OpenAll, StepItem } from "@/components/checklist";
import { CopyButton } from "@/components/copy-button";
import { GuideBar } from "@/components/guide-bar";
import { Markdown } from "@/components/markdown";
import { Notes } from "@/components/notes";
import { Sources } from "@/components/sources";
import { Text } from "@/components/text";
import { agentPrompt } from "@/lib/agent-prompt";
import { formatDate } from "@/lib/format";
import { getGuide, type Step } from "@/lib/guides";
import { thing } from "@/lib/summary";

type Props = { params: Promise<{ slug: string }> };

const PHASES = [
  { id: "create", title: "Create the app" },
  { id: "connect", title: "Connect a test account" },
  { id: "first_customers", title: "Open it to your first customers" },
  { id: "approval", title: "Apply for approval" },
] as const;
const OWNER = { agent: "Your agent", agent_prepares: "Your agent, then you", human: "You" };

// Guides can be added while the server runs.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = await getGuide((await params).slug);
  if (!guide) return { title: "Guide not found" };
  const title = `Set up a ${guide.app.name} ${thing(guide)}`;
  const description = `${guide.steps.length} steps, showing which ones your agent can do.`;
  return { title, description, openGraph: { title, description } };
}

function split(steps: Step[]) {
  const count = (owner: Step["owner"]) => steps.filter((s) => s.owner === owner).length;
  return [
    count("agent") && `${count("agent")} your agent can do`,
    count("agent_prepares") && `${count("agent_prepares")} it can prepare for you to finish`,
    count("human") && `${count("human")} only you can do`,
  ].filter(Boolean).join(", ");
}

export default async function SetUpPage({ params }: Props) {
  const guide = await getGuide((await params).slug);
  if (!guide) notFound();
  const { app, slug, steps, evidence } = guide;
  // No steps can mean none are needed, or that we failed to confirm them. Never confuse the two.
  const unconfirmed = guide.outcome === "unresolved";
  const byId = new Map(steps.map((s) => [s.id, s]));

  // Every step has to cite something we tried ourselves. The agent's own MCP check only reads a public settings file.
  const tested = new Set(guide.evidence.filter((e) => e.status === "tested" && e.id !== "mcp-test").map((e) => e.id));
  const followed = steps.every((step) => step.evidence.some((id) => tested.has(id)));
  return (
    <main>
      <header className="sign sign-steps">
        <div className="sheet">
          <GuideBar slug={slug} title={`${app.name} ${thing(guide)}`} current="set-up" />
          <h1>{steps.length > 0 ? `Set up your ${app.name} ${guide.outcome === "no_oauth" ? "connection" : "app"}` : unconfirmed ? `We couldn't confirm how to set up ${app.name}` : `There's nothing to set up for ${app.name}`}</h1>
          {steps.length > 0 ? (
            <>
              <p>{steps.length} steps: {split(steps)}.</p>
              <NextSteps slug={slug} steps={steps.map((s) => ({ id: s.id, title: s.title, needs: s.needs, who: OWNER[s.owner].toLowerCase() }))} />
            </>
          ) : (
            <p><Link href={`/guides/${slug}`}>See what we found</Link></p>
          )}
        </div>
      </header>

      <div className="sheet body">
        <ByLine live={guide.live} />
        {guide.completeness.status === "partial" && (
          <section className="notice">
            <h2>Some steps may be missing</h2>
            <p>We left these out because we couldn&apos;t confirm them:</p>
            <ul>{guide.completeness.missing.map((m) => <li key={m}>{m}</li>)}</ul>
          </section>
        )}

        {steps.length > 0 && guide.decisions.length > 0 && (
          <section>
            <details className="fold assume">
            <summary><h2>These steps follow our recommended choices</h2></summary>
            <p>If you chose differently, change these settings as you go.</p>
            <dl className="facts">
              {guide.decisions.map((d) => (
                <div key={d.question}>
                  <dt><Text>{d.question}</Text></dt>
                  <dd><strong><Text>{d.recommend}</Text></strong> <span>If you didn&apos;t: <Text>{d.otherwise}</Text></span></dd>
                </div>
              ))}
            </dl>
            </details>
          </section>
        )}

        {steps.length > 1 && <OpenAll />}

        {PHASES.map((phase) => {
          const inPhase = steps.filter((s) => s.phase === phase.id);
          return inPhase.length > 0 && (
            <section key={phase.id}>
              <h2>{phase.id === "create" && guide.outcome === "no_oauth" ? "Get your own API key" : phase.title}</h2>
              <ol className="steps" start={steps.indexOf(inPhase[0]) + 1}>
                {inPhase.map((s) => (
                  <StepItem
                    key={s.id} slug={slug} id={s.id} number={steps.indexOf(s) + 1} title={s.title}
                    owner={s.owner} ownerLabel={OWNER[s.owner]} order={steps.map(({ id, needs }) => ({ id, needs }))}
                    needs={s.needs.flatMap((n) => byId.get(n) ?? []).map(({ id, title }) => ({ id, title }))}
                    doneWhen={<Text>{s.doneWhen}</Text>}
                  >
                    {s.humanReason && <p className="reason">{s.humanReason}</p>}
                      {s.unknown && <p className="unconfirmed">We couldn&apos;t confirm this step.</p>}
                      <p><Text>{s.instruction}</Text></p>
                      {s.details && (
                        <details className="details">
                          <summary>Code and details</summary>
                          <Markdown>{s.details}</Markdown>
                        </details>
                      )}
                      {s.owner !== "human" && <p><CopyButton label="Copy for your agent" text={agentPrompt(guide, s)} /></p>}
                      <Sources ids={s.evidence} all={evidence} />
                  </StepItem>
                ))}
              </ol>
            </section>
          );
        })}

        <Notes guide={guide} page="set_up" />

        <footer>Checked {formatDate(guide.checkedAt)}.{steps.length > 0 && (followed ? ` We followed these steps with a real ${app.name} account.` : ` We haven't followed these steps with a real ${app.name} account yet.`)}</footer>
      </div>
    </main>
  );
}
