import React, { useEffect, useId, useRef, useState } from 'react';
import { LegalLinks } from './LegalFooter';
import { confirmAction } from '../lib/confirm';
import { Cloud, Download, HelpCircle, LogOut, Monitor, Moon, Sun, UserRound } from 'lucide-react';
import { useStudyFlowStore } from '../store/studyFlowStore';
import { useAccountView } from '../store/useAccountView';
import { signOutUser } from '../lib/authActions';
import { cn } from '../utils/formatters';
import { Avatar } from './Avatar';
import { useInstallPrompt } from '../lib/installPrompt';
import { isPlaceholderDetail } from '../utils/placeholderProfile';
import { DANGER_TEXT } from '../utils/dangerStyles';

interface AccountMenuProps {
  onOpenProfile?: () => void;
  onOpenBackup?: () => void;
  onOpenHelp?: () => void;
  /** Where the panel opens relative to the picture. The sidebar sits at the bottom, the header at the top. */
  placement: 'up' | 'down';
  className?: string;
}

const itemClass =
  'group w-full flex items-center gap-3 px-2 min-h-[44px] rounded-lg text-sm font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors cursor-pointer text-left disabled:opacity-50';
const tileBtn =
  'flex flex-col items-start gap-2 p-3 min-h-[44px] rounded-2xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/70 text-sm font-medium text-zinc-900 dark:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors cursor-pointer text-left';
/** The small rounded tile behind every row icon, so the icons line up and weigh the same. */
const tileClass = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 dark:bg-zinc-800 group-hover:bg-white dark:group-hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition-colors';

/**
 * The signed-in student's picture. Clicking it opens a small panel with their details and quick
 * settings (profile, account and backup, theme, help, sign out). Guests do not see this; they keep the
 * sign-in button.
 */
export const AccountMenu: React.FC<AccountMenuProps> = ({ onOpenProfile, onOpenBackup, onOpenHelp, placement, className }) => {
  const { user, customPhotoUrl, themeMode, setThemeMode } = useStudyFlowStore();
  const { email: userEmail, photoUrl: userPhotoUrl } = useAccountView();
  const [open, setOpen] = useState(false);
  const { canInstall, install } = useInstallPrompt();
  const [signingOut, setSigningOut] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  const close = (returnFocus = true) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    // Move focus into the panel so keyboard and screen-reader users land on its first control.
    panelRef.current?.querySelector<HTMLElement>('button')?.focus();

    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const run = (action?: () => void) => () => {
    setOpen(false);
    action?.();
  };

  const handleSignOut = async () => {
    if (!(await confirmAction({ title: 'Sign out?', body: 'Your work stays saved in your account. This device is cleared until you sign in again.', confirmLabel: 'Sign out' }))) return;
    try {
      setSigningOut(true);
      if (!(await signOutUser())) setSigningOut(false); // they kept their unsent work
    } catch (err) {
      console.error('Sign out error:', err);
      setSigningOut(false);
    }
  };

  const name = user.name || 'Student';
  // Only what the student actually typed; default wording is left out.
  const details = [user.program, user.university].filter((t) => !isPlaceholderDetail(t)).join(', ');

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Account menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        title={`${name}${userEmail ? ` (${userEmail})` : ''}`}
        className="flex items-center justify-center min-h-[44px] min-w-[44px] rounded-full hover:opacity-80 transition-opacity cursor-pointer"
      >
        <Avatar name={name} photoUrl={customPhotoUrl || userPhotoUrl} isGuest={false} className="h-8 w-8" />
      </button>

      {open && (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-label="Account"
          className={cn(
            'sf-menu absolute z-50 w-72 max-w-[calc(100vw-1rem)] overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-surface-light dark:bg-surface-dark shadow-2xl shadow-zinc-900/10 dark:shadow-black/50',
            placement === 'up' ? 'bottom-full left-0 mb-2 origin-bottom-left' : 'top-full right-0 mt-2 origin-top-right'
          )}
        >
          <div className="flex items-center gap-3 p-4 bg-zinc-50 dark:bg-zinc-900/60 border-b border-zinc-200/80 dark:border-zinc-800">
            <Avatar name={name} photoUrl={customPhotoUrl || userPhotoUrl} isGuest={false} className="h-[52px] w-[52px] ring-2 ring-white dark:ring-zinc-800" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">{name}</p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">{userEmail || 'Signed in'}</p>
              {details && (
                <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">{details}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 p-3">
            <button type="button" aria-label="Edit profile" className={tileBtn} onClick={run(onOpenProfile)}>
              <UserRound className="h-4 w-4 text-zinc-600 dark:text-zinc-300" aria-hidden="true" />
              Profile
            </button>
            <button type="button" aria-label="Your account" className={tileBtn} onClick={run(onOpenBackup)}>
              <Cloud className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              Account
            </button>
          </div>

          {/* SLOT: ThemePicker. The themes session replaces this Light/Dark/Device switch with the five-choice ThemePicker, and adds a "Settings" row as the first row of the group below. */}
          <div className="px-3 pb-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/90 border border-zinc-200/80 dark:border-zinc-700/80" role="group" aria-label="Theme">
              {(['light', 'dark', 'system'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={themeMode === t}
                  title={t === 'system' ? "Match this device's light or dark setting" : undefined}
                  onClick={() => setThemeMode(t)}
                  className={cn(
                    'flex-1 flex items-center justify-center gap-1.5 min-h-[36px] rounded-lg text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors cursor-pointer',
                    themeMode === t
                      ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 shadow-sm border border-zinc-200/60 dark:border-zinc-700/80'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
                  )}
                >
                  {t === 'light' ? <Sun className="h-3.5 w-3.5" /> : t === 'dark' ? <Moon className="h-3.5 w-3.5" /> : <Monitor className="h-3.5 w-3.5" />}
                  {t === 'light' ? 'Light' : t === 'dark' ? 'Dark' : 'Device'}
                </button>
              ))}
            </div>
          </div>

          <div className="p-2 border-t border-zinc-200/80 dark:border-zinc-800">
            {canInstall && (
              <button type="button" className={itemClass} onClick={() => { setOpen(false); void install(); }}>
                <span className={tileClass}><Download className="h-4 w-4" /></span>
                Install app
              </button>
            )}
            {onOpenHelp && (
              <button type="button" className={itemClass} onClick={run(onOpenHelp)}>
                <span className={tileClass}><HelpCircle className="h-4 w-4" /></span>
                Help
              </button>
            )}
            <button
              type="button"
              className={cn(itemClass, DANGER_TEXT)}
              onClick={handleSignOut}
              disabled={signingOut}
            >
              <span className={cn(tileClass, DANGER_TEXT)}><LogOut className="h-4 w-4" /></span>
              Sign out
            </button>
          </div>

          <div className="px-4 py-3 bg-zinc-50 dark:bg-zinc-900/60 border-t border-zinc-200/80 dark:border-zinc-800">
            <p className="mb-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">Legal</p>
            <LegalLinks variant="chips" onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
};
