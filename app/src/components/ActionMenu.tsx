import React, { useEffect, useId, useRef, useState } from 'react';
import { MoreVertical } from 'lucide-react';
import { cn } from '../utils/formatters';
import { DANGER_TEXT } from '../utils/dangerStyles';

export interface ActionMenuItem {
  id: string;
  label: string;
  ariaLabel?: string;
  icon?: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  active?: boolean;
  disabled?: boolean;
}

interface ActionMenuProps {
  /** Accessible name for the trigger button (and tooltip when icon-only). */
  label: string;
  /** Optional visible label (e.g. "Export"). When omitted, renders an icon-only trigger with a tooltip. */
  text?: string;
  icon?: React.ReactNode;
  items: ActionMenuItem[];
  inert?: boolean;
  align?: 'left' | 'right';
  className?: string;
  buttonClassName?: string;
  menuLabel?: string;
}

/**
 * Reusable overflow/action menu matching AccountMenu's dismissal and keyboard focus rules.
 * Icon-only triggers carry both `aria-label` and `title`; labelled triggers omit `title` per tooltip rules.
 */
export const ActionMenu: React.FC<ActionMenuProps> = ({
  label,
  text,
  icon,
  items,
  inert,
  align = 'right',
  className,
  buttonClassName,
  menuLabel
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.stopImmediatePropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        ref={triggerRef}
        type="button"
        inert={inert}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={label}
        title={text ? undefined : label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] rounded-lg text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer',
          text && 'px-3',
          buttonClassName
        )}
      >
        {icon ?? <MoreVertical className="h-4 w-4" aria-hidden="true" />}
        {text && <span>{text}</span>}
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={menuLabel ?? label}
          className={cn(
            'sf-menu absolute top-full mt-1 z-30 min-w-[11.5rem] max-w-[calc(100vw-2rem)] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-surface-light dark:bg-surface-dark p-1.5 shadow-xl shadow-zinc-900/10 dark:shadow-black/50',
            align === 'left' ? 'left-0 origin-top-left' : 'right-0 origin-top-right'
          )}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              aria-label={item.ariaLabel}
              disabled={item.disabled}
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                item.onClick();
              }}
              className={cn(
                'w-full flex items-center gap-2.5 px-3 min-h-[44px] rounded-lg text-left text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
                item.danger
                  ? `${DANGER_TEXT} hover:bg-rose-50 dark:hover:bg-rose-950/30`
                  : item.active
                    ? 'text-blue-700 dark:text-blue-300 bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-100/70 dark:hover:bg-blue-950/50'
                    : 'text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              )}
            >
              {item.icon && <span className="shrink-0" aria-hidden="true">{item.icon}</span>}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
