import type { Evidence, Readiness } from "@/lib/guides";
import { Sources } from "./sources";
import { Text } from "./text";

const LEVEL = { me: "Your own account", first_customers: "Your first customers", anyone: "Any customer" };
const STATE = { yes: "Open now", after_review: "After review", no: "Not possible", unknown: "Not confirmed" };
const GATE = { after_review: "Review", no: "Closed", unknown: "Not confirmed", yes: "" };

/** How far a developer can get, with a barrier at the first place they are stopped. */
export function Route({ readiness, evidence }: { readiness: Readiness[]; evidence: Evidence[] }) {
  const gateAt = readiness.findIndex((r) => r.possible !== "yes");
  return (
    <ol className="route">
      {readiness.map((r, i) => (
        <li key={r.level} className="stop" data-state={r.possible} data-beyond={gateAt >= 0 && i >= gateAt ? "" : undefined}>
          {i === gateAt && <span className="gate"><span>{GATE[r.possible]}</span></span>}
          <span className="dot" aria-hidden="true" />
          <h2>{LEVEL[r.level]}</h2>
          <p className="stop-state">{STATE[r.possible]}</p>
          <p><Text>{r.needs}</Text></p>
          {r.limits.length > 0 && <ul>{r.limits.map((l) => <li key={l}><Text>{l}</Text></li>)}</ul>}
          <Sources ids={r.evidence} all={evidence} />
        </li>
      ))}
    </ol>
  );
}
