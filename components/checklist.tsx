"use client";
import { useState, type ReactNode } from "react";
import { setDone, useDone } from "@/lib/progress";

type Ref = { id: string; title: string };

/** What can be started now, given what is finished. */
export function NextSteps({ slug, steps }: { slug: string; steps: (Ref & { needs: string[]; who: string })[] }) {
  const done = useDone(slug);
  const finished = steps.filter((s) => done.includes(s.id)).length;
  const ready = steps.filter((s) => !done.includes(s.id) && s.needs.every((n) => done.includes(n)));
  const left = finished < steps.length;
  return (
    <div className="next">
      <h2>{!left ? "Every step is done" : ready.length > 1 ? "Do any of these next" : "Do this next"}</h2>
      {left && (
        <ul>
          {ready.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a> ({s.who})</li>)}
        </ul>
      )}
      <p className="progress">{finished} of {steps.length} steps done. Your progress is saved in this browser only.</p>
    </div>
  );
}

/** One step. The one to do now is open, and the rest open when asked. Closed steps can still be found with "Find in page". */
export function StepItem({ slug, id, number, title, owner, ownerLabel, order, needs, doneWhen, children }: Ref & {
  slug: string; number: number; owner: string; ownerLabel: string; order: { id: string; needs: string[] }[]; needs: Ref[]; doneWhen: ReactNode; children: ReactNode;
}) {
  const done = useDone(slug);
  const [chosen, setChosen] = useState<boolean | null>(null);
  const isDone = done.includes(id);
  const waitingFor = needs.filter((n) => !done.includes(n.id));
  const state = isDone ? "done" : waitingFor.length ? "waiting" : "ready";
  const current = order.find((s) => !done.includes(s.id) && s.needs.every((n) => done.includes(n)))?.id;
  const open = chosen ?? id === current;
  return (
    <li className="step" data-state={state}>
      <span className="step-mark" aria-hidden="true">{isDone ? "✓" : number}</span>
      {/* The browser may open a linked step before React starts, which is what we want. */}
      <details className="fold" suppressHydrationWarning open={open} onToggle={(e) => { if (e.currentTarget.open !== open) setChosen(e.currentTarget.open); }}>
        <summary>
          <h3>{title}{isDone && <span className="hidden"> (done)</span>}</h3>
          <span className="owner" data-owner={owner}>{ownerLabel}</span>
        </summary>
        {/* The id is inside, so a link to a closed step opens it. */}
        <div className="step-body" id={id}>
          {state === "waiting" && (
            <p className="waiting">First: {waitingFor.map((n, i) => <span key={n.id}>{i > 0 && ", "}<a href={`#${n.id}`}>{n.title}</a></span>)}</p>
          )}
          {children}
          <label className="check">
            {/* Stay open after ticking, so the page doesn't jump. */}
            <input type="checkbox" checked={isDone} onChange={(e) => { setChosen(true); setDone(slug, id, e.target.checked); }} />
            <span><strong>Done when:</strong> {doneWhen}</span>
          </label>
        </div>
      </details>
    </li>
  );
}

export function OpenAll() {
  const [all, setAll] = useState(false);
  const toggle = () => {
    document.querySelectorAll<HTMLDetailsElement>(".step > .fold").forEach((d) => { d.open = !all; });
    setAll(!all);
  };
  return <button type="button" className="quiet" onClick={toggle}>{all ? "Close all steps" : "Open all steps"}</button>;
}
