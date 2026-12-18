import type { Syntax } from "../lab/syntax";

/**
 * Remembers the visitor's code syntax (Python or TypeScript), read through useSyncExternalStore.
 * The value lives in memory first, so the choice still applies when localStorage is unavailable.
 */

const STORAGE_KEY = "gimmejob.playwright-lab.syntax";
const listeners = new Set<() => void>();
let cached: Syntax | null | undefined;

export function readSyntaxPreference(): Syntax | null {
  if (cached !== undefined) return cached;
  try {
    const value = globalThis.localStorage?.getItem(STORAGE_KEY);
    cached = value === "ts" || value === "python" ? value : null;
  } catch {
    cached = null;
  }
  return cached;
}

export function rememberSyntax(syntax: Syntax) {
  cached = syntax;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, syntax);
  } catch {
    // Private mode or a full quota: the in-memory value still applies.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeSyntax(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
