import type { Guide } from "@/lib/guides";
import { Statement } from "./statement";

/** Confirmed facts the rest of the guide doesn't mention. */
export function Notes({ guide, page }: { guide: Guide; page: NonNullable<Guide["notes"]>[number]["page"] }) {
  const notes = (guide.notes ?? []).filter((n) => n.page === page);
  return notes.length > 0 && (
    <section>
      <h2>Also worth knowing</h2>
      <ul className="rows">{notes.map((n) => <li key={n.text}><Statement claim={n} evidence={guide.evidence} /></li>)}</ul>
    </section>
  );
}
