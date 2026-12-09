import { useCallback, useEffect, useRef } from 'react';
import type React from 'react';

export const LONG_PRESS_MS = 480;
export const LONG_PRESS_MOVE_PX = 8;

/** Returns true if pointer movement exceeded the scroll-cancel threshold. */
export const exceededMoveThreshold = (dx: number, dy: number, threshold = LONG_PRESS_MOVE_PX): boolean =>
  Math.hypot(dx, dy) > threshold;

/**
 * Triggers `onLongPress` after holding a pointer without scrolling past `LONG_PRESS_MOVE_PX`.
 * Call `consumeLongPress()` inside `onClick` to suppress the trailing tap after a long-press.
 */
export function useLongPress(onLongPress: () => void, enabled = true, ignoreSelector?: string) {
  const timer = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const callbackRef = useRef(onLongPress);
  callbackRef.current = onLongPress;

  const clear = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    start.current = null;
  }, []);

  useEffect(() => clear, [clear]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!enabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (ignoreSelector) {
        const target = e.target as HTMLElement | null;
        if (target?.closest(ignoreSelector)) return;
      }
      clear();
      fired.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = window.setTimeout(() => {
        timer.current = null;
        start.current = null;
        fired.current = true;
        callbackRef.current();
      }, LONG_PRESS_MS);
    },
    [enabled, clear, ignoreSelector]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!start.current) return;
      if (exceededMoveThreshold(e.clientX - start.current.x, e.clientY - start.current.y)) clear();
    },
    [clear]
  );

  const consumeLongPress = useCallback(() => {
    if (!fired.current) return false;
    fired.current = false;
    return true;
  }, []);

  return {
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: clear,
      onPointerCancel: clear,
      onPointerLeave: clear
    },
    consumeLongPress
  };
}
