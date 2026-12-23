import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ByLine } from "@/components/by-line";
import { GuideBar } from "@/components/guide-bar";
import { Notes } from "@/components/notes";
import { Route } from "@/components/route";
import { Sources } from "@/components/sources";
import { Statement } from "@/components/statement";
import { Text } from "@/components/text";
import { formatDate } from "@/lib/format";
import { NOT_CONFIRMED } from "@/lib/guide-rules.mjs";
import { getGuide } from "@/lib/guides";
import { DIFFICULTY, thing, waiting, work } from "@/lib/summary";

type Props = { params: Promise<{ slug: string }> };

const BASIS = { measured: "We timed this", provider_stated: "Stated by the provider", estimated: "Our estimate", unknown: "Not confirmed" };
const ALTERNATIVE = { composio_managed: "Composio's managed app", mcp: "MCP server", api_key: "API key", other: "Another way" };
const AVAILABLE = { yes: "Available", no: "Not available", unknown: "Not confirmed" };
const REVERSIBLE = { yes: "You can change this later", no: "You can't change this later", unknown: "We don't know if you can change this later" };

// Guides can be added while the server runs.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = await getGuide((await params).slug);
  if (!guide) return { title: "Guide not found" };
  const title = `${guide.app.name} ${thing(guide)}`;
  return { title, description: guide.verdict.headline, openGraph: { title, description: guide.verdict.headline } };
}

export default async function GuidePage({ params }: Props) {
  const guide = await getGuide((await params).slug);
  if (!guide) notFound();
  const { app, verdict, evidence } = guide;

  return (
    <main>
      <header className="sign">
        <div className="sheet">
          <GuideBar slug={guide.slug} title={`${app.name} ${thing(guide)}`} current="decide" />
          <h1>{verdict.headline}</h1>
          <dl className="answers">
            <div><dt>Difficulty</dt><dd>{DIFFICULTY[verdict.difficulty]}</dd></div>
            <div><dt>Your work</dt><dd>{work(guide)}{verdict.handsOn.basis === "estimated" && <span> Our estimate.</span>}</dd></div>
            <div><dt>Wait for approval</dt><dd>{waiting(guide)}</dd></div>
          </dl>
          <Route readiness={guide.readiness} evidence={evidence} />
        </div>
      </header>

      <div className="sheet body">
        <ByLine live={guide.live} />
        {guide.completeness.status === "partial" && (
          <section className="notice">
            <h2>This guide is incomplete</h2>
            <p>We left these out because we couldn&apos;t confirm them:</p>
            <ul>{guide.completeness.missing.map((m) => <li key={m}>{m}</li>)}</ul>
          </section>
        )}

        <section className="start">
          <h2>Start with this</h2>
          <p><Text>{verdict.startToday}</Text></p>
          <Sources ids={verdict.evidence} all={evidence} />
          {guide.steps.length > 0 && <Link className="button" href={`/guides/${guide.slug}/set-up`}>See the {guide.steps.length} setup steps</Link>}
        </section>

        <section>
          <h2>Time and effort</h2>
          <dl className="facts">
            <div>
              <dt>Difficulty</dt>
              <dd><strong>{DIFFICULTY[verdict.difficulty]}.</strong> {verdict.difficultyReason}</dd>
            </div>
            <div>
              <dt>Your work</dt>
              <dd>{verdict.handsOn.text !== NOT_CONFIRMED && `${verdict.handsOn.text} `}<strong>{BASIS[verdict.handsOn.basis]}.</strong><Sources ids={verdict.handsOn.evidence} all={evidence} /></dd>
            </div>
            <div>
              <dt>Waiting, according to {app.name}</dt>
              <dd><Statement claim={verdict.wait.official} evidence={evidence} /></dd>
            </div>
            <div>
              <dt>Waiting, according to developers</dt>
              <dd><Statement claim={verdict.wait.reported} evidence={evidence} /></dd>
            </div>
            <div>
              <dt>Most likely to hold you up</dt>
              <dd><Statement claim={verdict.biggestBlocker} evidence={evidence} /></dd>
            </div>
          </dl>
        </section>

        {guide.decisions.length > 0 && (
          <section>
            <h2>{guide.outcome === "no_oauth" ? "Choose before you build" : "Choose before you create the app"}</h2>
            <div className="choices">
              {guide.decisions.map((d) => (
                <article key={d.question} data-reversible={d.reversible}>
                  <h3><Text>{d.question}</Text></h3>
                  <p className="permanence">{REVERSIBLE[d.reversible]}</p>
                  <p className="recommend"><Text>{d.recommend}</Text></p>
                  <p>{d.unknown && <strong>{NOT_CONFIRMED}. </strong>}<Text>{d.why}</Text></p>
                  <p><strong>If you choose differently:</strong> <Text>{d.otherwise}</Text></p>
                  <Sources ids={d.evidence} all={evidence} />
                </article>
              ))}
            </div>
          </section>
        )}

        {guide.alternatives.length > 0 && (
          <section>
            <h2>Could you skip this?</h2>
            <dl className="facts">
              {guide.alternatives.map((a) => (
                <div key={a.kind + a.text}>
                  <dt>{ALTERNATIVE[a.kind]}</dt>
                  <dd><strong>{AVAILABLE[a.available]}.</strong> <Text>{a.text}</Text><Sources ids={a.evidence} all={evidence} /></dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <Notes guide={guide} page="decide" />

        <section>
          <h2>What this guide assumes</h2>
          <p>{guide.useCase.summary}</p>
          {guide.useCase.scopes.length > 0 && <p>Permissions: {guide.useCase.scopes.map((s, i) => <span key={s}>{i > 0 && ", "}<code>{s}</code></span>)}</p>}
          {guide.useCase.changesIf.length > 0 && (
            <>
              <p>The answer changes if:</p>
              <ul>{guide.useCase.changesIf.map((c) => <li key={c.text}><Statement claim={c} evidence={evidence} /></li>)}</ul>
            </>
          )}
        </section>

        {guide.unknowns.length > 0 && (
          <section>
            <h2>What we couldn&apos;t confirm</h2>
            <div className="unknowns">
              {guide.unknowns.map((u) => (
                <details key={u.question}>
                  <summary><Text>{u.question}</Text></summary>
                  <p>{u.whyItMatters}</p>
                  <p><strong>To find out:</strong> {u.howToResolve}</p>
                </details>
              ))}
            </div>
            {guide.contact.draft && <p><Link href={`/guides/${guide.slug}/approval#ask`}>See the message to send {app.name}</Link></p>}
          </section>
        )}

        <footer>Checked {formatDate(guide.checkedAt)}. Rules change, so open the sources before you rely on a limit or a date.</footer>
      </div>
    </main>
  );
}
