import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import { CopyButton } from "./copy-button";

function textOf(node: ReactNode): string {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node && typeof node === "object" && "props" in node) return textOf((node.props as { children?: ReactNode }).children);
  return "";
}

/** Build details. react-markdown ignores raw HTML and unsafe links, which matters for generated guides. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        components={{
          pre: ({ children }) => (
            <div className="code">
              <pre tabIndex={0}>{children}</pre>
              <CopyButton label="Copy code" text={textOf(children).trimEnd()} />
            </div>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
