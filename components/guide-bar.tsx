import Link from "next/link";
import { CopyButton } from "./copy-button";

const FLOWS = [
  { id: "decide", label: "Decide", path: "" },
  { id: "set-up", label: "Set up", path: "/set-up" },
  { id: "approval", label: "Approval and help", path: "/approval" },
] as const;

/** Names the guide and moves between its parts. */
export function GuideBar({ slug, title, current }: { slug: string; title: string; current: (typeof FLOWS)[number]["id"] }) {
  return (
    <div className="sign-top">
      <p><Link href="/">All guides</Link></p>
      <p className="guide-name">{title}</p>
      <nav className="flows" aria-label="Guide">
        {FLOWS.map((f) => (
          <Link key={f.id} href={`/guides/${slug}${f.path}`} aria-current={f.id === current ? "page" : undefined}>{f.label}</Link>
        ))}
      </nav>
      <CopyButton label="Copy link" />
    </div>
  );
}
