"use client";
import { useRef, useState } from "react";

/** Copies `text`, or the address of the current page when no text is given. */
export function CopyButton({ label, text }: { label: string; text?: string }) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text ?? window.location.origin + window.location.pathname);
      setMessage("Copied");
    } catch {
      setMessage(text ? "Couldn't copy. Select the text instead." : "Couldn't copy. Use the address bar instead.");
    }
    timer.current = setTimeout(() => setMessage(""), 4000);
  }

  return (
    <span className="copy">
      <button type="button" onClick={copy}>{label}</button>
      <span role="status">{message}</span>
    </span>
  );
}
