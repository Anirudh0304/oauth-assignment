import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { RunProgress } from "@/components/run-progress";
import { listGuides } from "@/lib/guides";
import { getRun } from "@/lib/runs";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Writing a guide", robots: { index: false } };

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const run = getRun((await params).id);
  if (!run) notFound();
  if (run.status === "done") redirect(`/guides/${run.slug}`);
  const guides = (await listGuides()).map((g) => ({ slug: g.slug, name: g.app.name }));
  return (
    <main>
      <header className="sign">
        <div className="sheet">
          <div className="sign-top"><p><Link href="/">All guides</Link></p></div>
          <RunProgress first={run} guides={guides} temporary={!!process.env.GUIDES_ARE_TEMPORARY} />
        </div>
      </header>
    </main>
  );
}
