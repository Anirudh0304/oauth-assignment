/** Says who wrote the guide. Guides from a live run have had no second look at all. */
export function ByLine({ live }: { live: boolean }) {
  return (
    <p className="by-agent">
      {live
        ? "Our agent wrote this guide and checked each fact against its page. No person has reviewed it."
        : "AI agents wrote this guide, and its facts were checked against their pages a second time. No person has verified all of it."}
      {live && process.env.GUIDES_ARE_TEMPORARY && " This site doesn't keep new guides for long, so if you need it later, save all three pages as PDFs: Decide, Set up, and Approval and help."}
    </p>
  );
}
