import React, { useRef } from 'react';

interface SheetHandleProps {
  /** Sheet/dialog container to translate downward during drag. */
  containerRef?: React.RefObject<HTMLElement | null>;
  /** Called when dragged downward past threshold or clicked directly. */
  onDismiss: () => void;
  className?: string;
}

const DISMISS_PX = 80;

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Tactile top drag pill for full-screen sheets and modals.
 * Dragging downward past 80px (or tapping the pill) dismisses the sheet; releasing earlier snaps back cleanly.
 * Marked aria-hidden because every sheet already provides an explicit Back/Close button and Escape shortcut for keyboard/screen-reader users.
 */
export const SheetHandle: React.FC<SheetHandleProps> = ({ containerRef, onDismiss, className = '' }) => {
  const drag = useRef<{ id: number; startY: number; dy: number } | null>(null);

  const resetTransform = (animate: boolean) => {
    const el = containerRef?.current;
    if (!el) return;
    el.style.transition = animate && !reducedMotion() ? 'transform 160ms ease-out' : '';
    el.style.transform = '';
  };

  return (
    <div
      aria-hidden="true"
      data-testid="sheet-handle"
      title="Slide down or click to close"
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        drag.current = { id: e.pointerId, startY: e.clientY, dy: 0 };
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const el = containerRef?.current;
        if (el) el.style.transition = 'none';
      }}
      onPointerMove={(e) => {
        if (!drag.current || drag.current.id !== e.pointerId) return;
        const dy = Math.max(0, e.clientY - drag.current.startY);
        drag.current.dy = dy;
        const el = containerRef?.current;
        if (el && !reducedMotion()) {
          el.style.transform = dy > 0 ? `translateY(${Math.min(dy, 320)}px)` : '';
        }
      }}
      onPointerUp={(e) => {
        if (!drag.current || drag.current.id !== e.pointerId) return;
        const { dy } = drag.current;
        drag.current = null;
        if (dy > DISMISS_PX || dy < 5) {
          resetTransform(false);
          onDismiss();
        } else {
          resetTransform(true);
        }
      }}
      onPointerCancel={() => {
        drag.current = null;
        resetTransform(true);
      }}
      className={`group flex h-5 w-full shrink-0 items-center justify-center cursor-grab active:cursor-grabbing touch-none select-none ${className}`}
    >
      <span className="h-1.5 w-11 rounded-full bg-zinc-300 dark:bg-zinc-600 group-hover:bg-zinc-400 dark:group-hover:bg-zinc-500 transition-colors" />
    </div>
  );
};
