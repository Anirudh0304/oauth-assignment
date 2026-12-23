import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ByLine } from "@/components/by-line";
import { CopyButton } from "@/components/copy-button";
import { GuideBar } from "@/components/guide-bar";
import { Notes } from "@/components/notes";
import { Sources } from "@/components/sources";
import { Statement } from "@/components/statement";
import { Text } from "@/components/text";
import { formatDate } from "@/lib/format";
import { NOT_CONFIRMED } from "@/lib/guide-rules.mjs";
import { getGuide, type Guide } from "@/lib/guides";
import { thing } from "@/lib/summary";

type Props = { params: Promise<{ slug: string }> };

// Guides can be added while the server runs.
export const dynamic = "force-dynamic";

function headline({ app: { name }, outcome, approval }: Guide) {
  if (outcome === "no_oauth") return `${name} has no OAuth app to approve`;
  if (outcome === "partner_only") return `${name} only opens OAuth to partners`;
  if (outcome === "unresolved") return `We couldn't confirm how ${name} approves apps`;
  return {
    nothing: `You can connect customers without ${name}'s approval`,
    first_customers: `${name} must approve your app before customers can connect`,
    anyone: `${name} must approve your app before you open it to everyone`,
    unknown: `We couldn't confirm whether ${name} must approve your app`,
  }[approval.requiredFor];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = await getGuide((await params).slug);
  if (!guide) return { title: "Guide not found" };
  const title = guide.outcome === "no_oauth" ? `${guide.app.name}: approval and help` : `Getting a ${guide.app.name} OAuth app approved`;
  return { title, description: headline(guide), openGraph: { title, description: headline(guide) } };
}

/** Makes the addresses in a line of text clickable. */
function Linked({ children }: { children: string }) {
  return children.split(/(https:\/\/[^\s<>"]*[^\s<>".,;:)])/).map((part, i) => (i % 2 ? <a key={i} href={part} rel="noreferrer">{part}</a> : <Text key={i}>{part}</Text>));
}

export default async function ApprovalPage({ params }: Props) {
  const guide = await getGuide((await params).slug);
  if (!guide) notFound();
  const { app, slug, approval, blockers, contact, evidence } = guide;
  const steps = guide.steps.filter((s) => s.phase === "approval");
  const optional = approval.requiredFor === "nothing";
  const { official, reported } = approval.reviewTime;
  const hasReview = guide.outcome !== "no_oauth" && (!optional || approval.requirements.length > 0 || !official.unknown || !reported.unknown);

  return (
    <main>
      <header className="sign sign-steps">
        <div className="sheet">
          <GuideBar slug={slug} title={`${app.name} ${thing(guide)}`} current="approval" />
          <h1>{headline(guide)}</h1>
          {optional && hasReview && <p>A review is optional. This page covers what it involves and what to do if you get stuck.</p>}
        </div>
      </header>

      <div className="sheet body">
        <ByLine live={guide.live} />

        {hasReview && (
          <section>
            <h2>What the review asks for</h2>
            {approval.requirements.length > 0
              ? <ul className="rows">{approval.requirements.map((r) => <li key={r.text}><Statement claim={r} evidence={evidence} /></li>)}</ul>
              : <p>We didn&apos;t find a list of requirements.</p>}
            {steps.length > 0 && (
              <p>In the setup steps: {steps.map((s, i) => <span key={s.id}>{i > 0 && ", "}<a href={`/guides/${slug}/set-up#${s.id}`}>{s.title}</a></span>)}</p>
            )}
          </section>
        )}

        {hasReview && (
          <section>
            <h2>How long it takes</h2>
            <dl className="facts">
              <div>
                <dt>According to {app.name}</dt>
                <dd><Statement claim={official} evidence={evidence} /></dd>
              </div>
              <div>
                <dt>According to developers</dt>
                <dd><Statement claim={reported} evidence={evidence} /></dd>
              </div>
              <div>
                <dt>If you&apos;re turned down</dt>
                <dd><Statement claim={approval.ifRejected} evidence={evidence} /></dd>
              </div>
            </dl>
          </section>
        )}

        <section>
          <h2>Problems and fixes</h2>
          {blockers.length > 0 ? (
            <div className="problems">
              {blockers.map((b) => (
                <article key={b.symptom}>
                  <h3><Text>{b.symptom}</Text></h3>
                  <p>{b.unknown && <strong>{NOT_CONFIRMED}. </strong>}<Text>{b.cause}</Text></p>
                  <p><strong>Fix:</strong> <Text>{b.fix}</Text></p>
                  <Sources ids={b.evidence} all={evidence} />
                </article>
              ))}
            </div>
          ) : <p>We didn&apos;t find any common problems.</p>}
        </section>

        <Notes guide={guide} page="approval" />

        {contact.draft && (
          <section id="ask">
            <h2>Ask {app.name}</h2>
            {contact.when && <p><Text>{contact.when}</Text></p>}
            <p>{contact.where ? <><strong>Where:</strong> <Linked>{contact.where}</Linked></> : "We didn't find an official place to ask."}</p>
            <blockquote>{contact.draft}</blockquote>
            <CopyButton label="Copy message" text={contact.draft} />
          </section>
        )}

        <footer>Checked {formatDate(guide.checkedAt)}. Rules change, so open the sources before you rely on a limit or a date.</footer>
      </div>
    </main>
  );
}
