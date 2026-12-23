import { Fragment } from "react";

/** Guide text is plain, except for `code` in backticks. */
export function Text({ children }: { children: string }) {
  return children.split("`").map((part, i) => (i % 2 ? <code key={i}>{part}</code> : <Fragment key={i}>{part}</Fragment>));
}
