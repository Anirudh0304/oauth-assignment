import Link from "next/link";

export default function NotFound() {
  return (
    <main className="sheet empty">
      <h1>There&apos;s nothing at this address</h1>
      <p>Check the link, or <Link href="/">find a guide or ask for a new one</Link>. Guides our agent wrote on request can be cleared when the site restarts.</p>
    </main>
  );
}
