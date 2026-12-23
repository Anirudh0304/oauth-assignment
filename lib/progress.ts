import { useSyncExternalStore } from "react";

// Finished steps, kept only in this browser.
const EMPTY: string[] = [];
const cache = new Map<string, { raw: string | null; done: string[] }>();
const listeners = new Set<() => void>();
const keyFor = (slug: string) => `setup:${slug}`;

function parse(raw: string | null): string[] {
  try {
    const value = JSON.parse(raw ?? "[]");
    return Array.isArray(value) ? value.filter((v) => typeof v === "string") : EMPTY;
  } catch {
    return EMPTY;
  }
}

function read(slug: string): string[] {
  const saved = cache.get(slug);
  let raw: string | null;
  try {
    raw = localStorage.getItem(keyFor(slug));
  } catch {
    return saved?.done ?? EMPTY; // storage is blocked, so progress lasts until the page closes
  }
  if (saved && saved.raw === raw) return saved.done;
  const done = parse(raw);
  cache.set(slug, { raw, done });
  return done;
}

export function setDone(slug: string, id: string, isDone: boolean) {
  const done = read(slug).filter((d) => d !== id);
  if (isDone) done.push(id);
  const raw = JSON.stringify(done);
  try {
    localStorage.setItem(keyFor(slug), raw);
    cache.set(slug, { raw, done });
  } catch {
    cache.set(slug, { raw: cache.get(slug)?.raw ?? null, done });
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useDone(slug: string): string[] {
  return useSyncExternalStore(subscribe, () => read(slug), () => EMPTY);
}
