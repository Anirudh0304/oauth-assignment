"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Run } from "@/lib/runs";
import { AskForm } from "./ask-form";
import { Resets } from "./resets";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const STAGES: { id: Run["stage"]; title: string; detail: (run: Run) => string | false }[] = [
  { id: "identify", title: "Find the app", detail: () => false },
  { id: "research", title: "Read the documentation", detail: (r) => (r.searches + r.pages + r.facts > 0) && `${count(r.searches, "search", "searches")}, ${count(r.pages, "page")} opened, ${count(r.facts, "fact")} saved` },
  { id: "check", title: "Check each fact against its page", detail: (r) => r.stage !== "research" && `${r.confirmed} of ${r.facts} confirmed` },
  { id: "write", title: "Write the guide from confirmed facts", detail: () => false },
  { id: "review", title: "Check the finished text", detail: () => false },
];

/** Follows a run until it ends, then opens the guide. */
export function RunProgress({ first, guides, temporary }: { first: Run; guides: { slug: string; name: string }[]; /** The host can clear runs and new guides. */ temporary: boolean }) {
  const [run, setRun] = useState<Run>(first);
  const [lost, setLost] = useState<"" | "offline" | "gone">("");
  const router = useRouter();
  const running = run.status === "running" && lost !== "gone";

  useEffect(() => {
    if (!running) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      try {
        const response = await fetch(`/api/runs/${first.id}`);
        if (stopped) return;
        if (response.status === 404) return setLost("gone");
        if (!response.ok) throw new Error();
        setRun(await response.json());
        setLost("");
      } catch {
        if (!stopped) setLost("offline");
      }
      if (!stopped) timer = setTimeout(check, 1500);
    };
    timer = setTimeout(check, 1500);
    return () => { stopped = true; clearTimeout(timer); };
  }, [running, first.id]);

  useEffect(() => {
    if (run.status === "done") router.replace(`/guides/${run.slug}`);
  }, [run.status, run.slug, router]);

  const now = STAGES.findIndex((s) => s.id === run.stage);
  if (run.status === "not_found" || run.status === "failed" || lost === "gone") {
    return (
      <>
        <h1>{run.status === "not_found" ? `We couldn't find an app called “${run.input}”` : `We couldn't write a guide for ${run.input}`}</h1>
        <p className="lead" role="alert">{lost === "gone" ? "The server restarted while it was being written. Start again." : run.status === "not_found" ? "Check the spelling, or enter the app's website instead." : run.message}{lost !== "gone" && run.resetsAt && <Resets at={run.resetsAt} />}</p>
        <AskForm app={run.input} />
        {guides.length > 0 && (
          <p className="ready">Guides you can open now: {guides.map((g, i) => <span key={g.slug}>{i > 0 && ", "}<Link href={`/guides/${g.slug}`}>{g.name}</Link></span>)}</p>
        )}
      </>
    );
  }
  return (
    <>
      <h1>{run.status === "done" ? "Your guide is ready" : `Writing a guide for ${run.input}`}</h1>
      {run.status === "done"
        ? <p className="lead"><Link href={`/guides/${run.slug}`}>Open the guide</Link></p>
        : <p className="lead">This can take several minutes. {temporary ? "Keep this page open. If nobody visits the site for 15 minutes, the guide can be lost." : "You can close this page and come back to this link."}</p>}
      <ol className="stages">
        {STAGES.map((s, i) => {
          const state = run.status === "done" || i < now ? "done" : i === now ? "now" : "later";
          const detail = state !== "later" && s.detail(run);
          return (
            <li key={s.id} data-state={state} aria-current={state === "now" ? "step" : undefined}>
              <strong>{s.title}</strong>
              {detail && <p>{detail}</p>}
            </li>
          );
        })}
      </ol>
      <p role="status">{lost === "offline" ? "We lost the connection. Trying again." : <span className="hidden">{run.status === "done" ? "Your guide is ready" : `Now: ${STAGES[now].title}`}</span>}</p>
    </>
  );
}
