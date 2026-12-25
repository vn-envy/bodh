"use client";

import { useSyncExternalStore } from "react";
import { NO_PROGRESS, STORAGE_KEY, parseProgress, type Progress } from "../../lib/progress";

const CHANGED = "bodh:progress-changed";
let memory: Progress | null = null;

/** Memory is the truth while the page is open, so a full or blocked store never loses an answer. */
function current(): Progress {
  if (memory) return memory;
  try {
    memory = parseProgress(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    memory = NO_PROGRESS;
  }
  return memory;
}

function subscribe(onChange: () => void) {
  const fromAnotherTab = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    memory = parseProgress(event.newValue);
    onChange();
  };
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", fromAnotherTab);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", fromAnotherTab);
  };
}

export function update(change: (progress: Progress) => Progress) {
  const next = change(current());
  memory = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Kept in memory for this visit.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function clearProgress() {
  memory = NO_PROGRESS;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was stored.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export const useProgress = () => useSyncExternalStore(subscribe, current, () => NO_PROGRESS);

const never = () => () => {};
/** False on the server and during the first paint, so saved progress never causes a mismatch. */
export const useReady = () => useSyncExternalStore(never, () => true, () => false);

let clock = 0;
function minute() {
  const now = Date.now();
  if (Math.abs(now - clock) >= 60_000) clock = now;
  return clock;
}
export function useNow() {
  return useSyncExternalStore((onChange) => {
    const timer = window.setInterval(onChange, 60_000);
    return () => window.clearInterval(timer);
  }, minute, () => 0);
}
