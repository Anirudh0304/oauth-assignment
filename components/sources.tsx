import type { Evidence } from "@/lib/guides";
import { sourceFacts } from "@/lib/agent-prompt";
import { formatDate } from "@/lib/format";
import { Text } from "./text";

const STATUS = {
  tested: "We tested this",
  sourced: "Stated by the source",
  inferred: "Our conclusion",
};
const FROM = { official: "Official page", company_guide: "Another company's guide", community: "Forum or personal post" };

function SourceLink({ fact }: { fact: Evidence }) {
  return <a href={fact.url} rel="noreferrer">{FROM[fact.source ?? "official"]}, “{fact.section}”</a>;
}

/** The facts behind a statement, opened in place so it works on a phone and in print. */
export function Sources({ ids, all }: { ids: string[]; all: Evidence[] }) {
  if (!ids.length) return null;
  const facts = ids.map((id) => all.find((e) => e.id === id)).filter((e) => e !== undefined);
  return (
    <details className="sources">
      <summary>{facts.every((e) => e.status === "tested") ? "We tested this" : facts.length === 1 ? "Source" : `${facts.length} sources`}</summary>
      <ul>
        {facts.map((e) => (
          <li key={e.id}>
            <p><Text>{e.claim}</Text></p>
            <p className="source-meta">
              <strong>{STATUS[e.status]}</strong>
              {e.url && <> <SourceLink fact={e} /></>}
              {e.attempt && <> <Text>{e.attempt}</Text></>}
              {" "}Checked {formatDate(e.checkedAt)}.
            </p>
            {e.basedOn && (
              <div className="based-on">
                <p>Worked out from:</p>
                <ul>{sourceFacts(e.basedOn, all).map((x) => <li key={x.id}><Text>{x.claim}</Text>{x.url && <> <SourceLink fact={x} /></>}{x.attempt && <> We tested this.</>}</li>)}</ul>
              </div>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
