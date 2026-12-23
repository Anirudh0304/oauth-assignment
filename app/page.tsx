import Link from "next/link";
import { AskForm } from "@/components/ask-form";
import { MiniRoute } from "@/components/mini-route";
import { formatDate } from "@/lib/format";
import { listGuides } from "@/lib/guides";
import { byDifficulty, DIFFICULTY, reach, stepCount, waiting } from "@/lib/summary";

// Guides can be added while the server runs.
export const dynamic = "force-dynamic";

export default async function Home() {
  const guides = (await listGuides()).sort(byDifficulty);
  return (
    <main>
      <header className="sign sign-home">
        <div className="sheet">
          <h1>What it takes to get an OAuth app approved</h1>
          <p className="lead">Enter an app to see how far you can get before a review, how long it takes, and what to do first.</p>
          <AskForm />
        </div>
      </header>
      <div className="sheet body">
        <section>
          <h2 id="compare">Compare the guides</h2>
          <div className="compare">
            {/* The roles keep this a table for screen readers when it stacks on a phone. */}
            <table role="table" aria-labelledby="compare">
              <thead role="rowgroup">
                <tr role="row">
                  {["App", "Who can connect today", "Difficulty", "Wait for approval", "Setup steps"].map((c) => <th key={c} role="columnheader" scope="col">{c}</th>)}
                </tr>
              </thead>
              <tbody role="rowgroup">
                {guides.map((g) => {
                  const { open, text } = reach(g);
                  return (
                    <tr key={g.slug} role="row">
                      <th role="rowheader" scope="row">
                        <Link href={`/guides/${g.slug}`}>{g.app.name}</Link>
                        <span className="meta">{g.live ? "Written live, not reviewed" : `Checked ${formatDate(g.checkedAt)}`}</span>
                      </th>
                      <td role="cell" data-label="Who can connect today"><span className="reach"><MiniRoute open={open} />{text}</span></td>
                      <td role="cell" data-label="Difficulty">{DIFFICULTY[g.verdict.difficulty]}</td>
                      <td role="cell" data-label="Wait for approval">{waiting(g)}</td>
                      <td role="cell" data-label="Setup steps">{stepCount(g)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
