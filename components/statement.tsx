import { NOT_CONFIRMED } from "@/lib/guide-rules.mjs";
import type { Claim, Evidence } from "@/lib/guides";
import { Sources } from "./sources";
import { Text } from "./text";

/** One statement with its sources. Says so when we couldn't confirm it. */
export function Statement({ claim, evidence }: { claim: Claim; evidence: Evidence[] }) {
  return (
    <>
      {claim.unknown && !claim.text.startsWith(NOT_CONFIRMED) && <strong>{NOT_CONFIRMED}. </strong>}
      <Text>{claim.text}</Text>
      <Sources ids={claim.evidence} all={evidence} />
    </>
  );
}
