"use client";
import { useActionState } from "react";
import { Resets } from "./resets";
import { askForGuide, type AskState } from "@/app/actions";

export function AskForm({ app = "" }: { app?: string }) {
  const [state, action, pending] = useActionState<AskState, FormData>(askForGuide, {});
  return (
    <form className="ask" action={action}>
      <label htmlFor="app">App name or website</label>
      <div className="ask-row">
        <input
          id="app" name="app" type="text" required maxLength={200} defaultValue={state.app ?? app} key={state.app}
          autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="go"
          aria-describedby="app-hint app-error" aria-invalid={state.error ? true : undefined}
        />
        <button type="submit" disabled={pending}>{pending ? "Opening" : "Get the guide"}</button>
      </div>
      <p className="hint" id="app-hint">For example, Notion or attio.com. If we don&apos;t have the guide yet, our agent writes it while you wait. That can take several minutes, and it can only write a few a day.</p>
      <p className="error" id="app-error" role="alert">{state.error}{state.resetsAt && <><Resets at={state.resetsAt} /> The guides we already have still open.</>}</p>
    </form>
  );
}
