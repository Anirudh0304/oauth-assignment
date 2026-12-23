"use client";
import { useSyncExternalStore } from "react";

const never = () => () => {};

/** "The limit resets on Thursday at 1:30 PM.", in the visitor's own time zone. The server doesn't know it, so it says UTC. */
export function Resets({ at }: { at: number }) {
  const zone = useSyncExternalStore(never, () => undefined, () => "UTC");
  const show = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en", { ...options, timeZone: zone }).format(at);
  return <> The limit resets on <time dateTime={new Date(at).toISOString()}>{show({ weekday: "long" })} at {show({ hour: "numeric", minute: "2-digit" })}{zone ? " UTC" : " your time"}</time>.</>;
}
