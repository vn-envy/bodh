"use client";

import { useEffect, useRef, type MouseEvent } from "react";

const PAUSE = 400;

/**
 * Children often tap twice. The second tap would land on whatever has just
 * appeared, so a button ignores taps until its screen has been there a moment.
 */
export function useUnhurried(screen: unknown) {
  const since = useRef(0);
  useEffect(() => { since.current = performance.now(); }, [screen]);
  return (act: () => void) => (event: MouseEvent) => {
    if (event.timeStamp - since.current >= PAUSE) act();
  };
}
