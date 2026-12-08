import React, { useEffect, useId, useRef, useState } from 'react';
import { LegalLinks } from './LegalFooter';
import { confirmAction } from '../lib/confirm';
import { Cloud, Download, HelpCircle, LogOut, Settings, UserRound } from 'lucide-react';
import { useStudyFlowStore } from '../store/studyFlowStore';
import { useAccountView } from '../store/useAccountView';
import { signOutUser } from '../lib/authActions';
import { cn } from '../utils/formatters';
import { Avatar } from './Avatar';
import { useInstallPrompt } from '../lib/installPrompt';
import { isPlaceholderDetail, isPlaceholderName } from '../utils/placeholderProfile';
import { DANGER_TEXT } from '../utils/dangerStyles';

interface AccountMenuProps {
  onOpenProfile?: () => void;
  onOpenBackup?: () => void;
  onOpenHelp?: () => void;
  /** Where the panel opens relative to the trigger. The sidebar sits at the bottom, the header at the top. */
  placement: 'up' | 'down';
  className?: string;
}

const itemClass =
  'group w-full flex items-center gap-3 px-2 min-h-[44px] rounded-lg text-sm font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors cursor-pointer text-left disabled:opacity-50';
/** The rounded tile behind every row icon, so the icons line up and weigh the same. */
const iconTile = 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 dark:bg-zinc-800 group-hover:bg-surface-light dark:group-hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition-colors';
const quickTile =
  'flex flex-col items-start gap-2 p-3 min-h-[44px] rounded-2xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/70 text-sm font-medium text-zinc-900 dark:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors cursor-pointer text-left';

/**
 * Opens the quick panel with profile, account/backup, settings, help, legal links, and (when signed in)
 * sign out. Signed-in students see their picture; guests on mobile see a clean person icon alongside Sign in.
 */
export const AccountMenu: React.FC<AccountMenuProps> = ({ onOpenProfile, onOpenBackup, onOpenHelp, placement, className }) => {
  const { user, customPhotoUrl, setActiveTab } = useStudyFlowStore();
  const { signedIn, email: userEmail, photoUrl: userPhotoUrl } = useAccountView();
  const isGuest = !signedIn;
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

  const name = isGuest && isPlaceholderName(user.name) ? 'Guest' : user.name || 'Student';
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
        title={isGuest ? 'Account menu' : `${name}${userEmail ? ` (${userEmail})` : ''}`}
        className={cn(
          'flex items-center justify-center min-h-[44px] min-w-[44px] transition-colors cursor-pointer',
          isGuest && !customPhotoUrl
            ? 'rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-700'
            : 'rounded-full hover:opacity-80 transition-opacity'
        )}
      >
        {isGuest && !customPhotoUrl ? (
          <UserRound className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Avatar name={name} photoUrl={customPhotoUrl || userPhotoUrl} isGuest={false} className="h-8 w-8" />
        )}
      </button>

      {open && (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-label="Account"
          className={cn(
            'sf-menu absolute z-50 w-72 max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-surface-light dark:bg-surface-dark shadow-2xl shadow-zinc-900/10 dark:shadow-black/50',
            placement === 'up'
              ? 'bottom-full left-0 mb-2 origin-bottom-left'
              : 'top-full right-0 mt-2 origin-top-right max-sm:fixed max-sm:inset-x-2 max-sm:top-14 max-sm:w-auto max-sm:max-w-none max-sm:max-h-[calc(100dvh-8.25rem)]'
          )}
        >
          <div className="flex items-center gap-3 p-4 bg-zinc-50 dark:bg-zinc-900/60 border-b border-zinc-200/80 dark:border-zinc-800">
            <Avatar name={name} photoUrl={customPhotoUrl || userPhotoUrl} isGuest={isGuest && !customPhotoUrl} className="h-[52px] w-[52px] ring-2 ring-surface-light dark:ring-zinc-800" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">{name}</p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">{isGuest ? 'Saved on this device' : userEmail || 'Signed in'}</p>
              {details && <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">{details}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 p-3">
            <button type="button" aria-label="Edit profile" className={quickTile} onClick={run(onOpenProfile)}>
              <UserRound className="h-4 w-4 text-zinc-600 dark:text-zinc-300" aria-hidden="true" />
              Profile
            </button>
            <button type="button" aria-label={isGuest ? 'Backup: sign in and back up' : 'Your account'} className={quickTile} onClick={run(onOpenBackup)}>
              <Cloud className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              {isGuest ? 'Backup' : 'Account'}
            </button>
          </div>

          <div className="p-2 border-t border-zinc-200/80 dark:border-zinc-800">
            <button type="button" className={itemClass} onClick={run(() => setActiveTab('settings'))}>
              <span className={iconTile}><Settings className="h-4 w-4" /></span>
              Settings
            </button>
            {canInstall && (
              <button type="button" className={itemClass} onClick={() => { setOpen(false); void install(); }}>
                <span className={iconTile}><Download className="h-4 w-4" /></span>
                Install app
              </button>
            )}
            {onOpenHelp && (
              <button type="button" className={itemClass} onClick={run(onOpenHelp)}>
                <span className={iconTile}><HelpCircle className="h-4 w-4" /></span>
                Help
              </button>
            )}
            {!isGuest && (
              <button type="button" className={cn(itemClass, DANGER_TEXT)} onClick={handleSignOut} disabled={signingOut}>
                <span className={cn(iconTile, DANGER_TEXT)}><LogOut className="h-4 w-4" /></span>
                Sign out
              </button>
            )}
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
