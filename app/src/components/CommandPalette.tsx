import { useDialog } from '../lib/useDialog';
import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  LayoutDashboard,
  CheckSquare,
  Calendar,
  Timer,
  Award,
  NotebookPen,
  Sun,
  Moon,
  Plus,
  Download,
  Database,
  ArrowRight,
  Sparkles,
  FileText
} from 'lucide-react';
import { useStudyFlowStore } from '../store/studyFlowStore';
import { exportTimetable } from '../lib/exportTimetable';
import { filterCommands } from '../lib/commandSearch';
import { localDateISO } from '../utils/limits';
import { LEGAL_LINKS } from './LegalFooter';
import { THEME_CHOICES } from './ThemePicker';

interface CommandItem {
  id: string;
  label: string;
  category: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  /** What the query is matched against. Defaults to the label and category. */
  text?: string;
  action: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAddModal: () => void;
  onOpenBackupModal?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onOpenAddModal,
  onOpenBackupModal
}) => {
  const {
    assignments,
    sessions,
    grades,
    notes,
    setActiveTab,
    requestOpen,
    setThemeMode,
    setTimerMode,
    startTimer
  } = useStudyFlowStore();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Global keydown handler for ESC and keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Build command items
  const navigationItems: CommandItem[] = [
    { id: 'nav-dash', label: 'Go to Today', category: 'Navigation', icon: LayoutDashboard, text: 'Go to Today', action: () => { setActiveTab('dashboard'); onClose(); } },
    { id: 'nav-asg', label: 'Go to Tasks', category: 'Navigation', icon: CheckSquare, text: 'Go to Tasks Assignments', action: () => { setActiveTab('assignments'); onClose(); } },
    { id: 'nav-cal', label: 'Go to Timetable', category: 'Navigation', icon: Calendar, action: () => { setActiveTab('calendar'); onClose(); } },
    { id: 'nav-timer', label: 'Go to Focus timer', category: 'Navigation', icon: Timer, action: () => { setActiveTab('timer'); onClose(); } },
    { id: 'nav-courses', label: 'Go to Courses', category: 'Navigation', icon: Award, action: () => { setActiveTab('courses'); onClose(); } },
    { id: 'nav-notes', label: 'Go to Notes', category: 'Navigation', icon: NotebookPen, action: () => { setActiveTab('notes'); onClose(); } }
  ];

  const actionItems: CommandItem[] = [
    { id: 'act-new', label: 'Add a task', category: 'Actions', icon: Plus, text: 'Add a task assignment deadline', action: () => { onClose(); onOpenAddModal(); } },
    { id: 'act-focus', label: 'Start a focus session', category: 'Actions', icon: Sparkles, action: () => { setActiveTab('timer'); setTimerMode('focus'); startTimer(); onClose(); } },
    ...THEME_CHOICES.map(({ mode, name }): CommandItem => ({
      id: `act-theme-${mode}`,
      label: mode === 'system' ? 'Theme: match my device' : `Theme: ${name}`,
      category: 'Actions',
      icon: mode === 'dark' || mode === 'dusk' ? Moon : Sun,
      action: () => { setThemeMode(mode); onClose(); }
    })),
    { id: 'act-ics', label: 'Download timetable for your calendar (.ics)', category: 'Actions', icon: Download, action: () => { exportTimetable(); onClose(); } },
    {
      id: 'act-backup',
      label: 'Sign in, or download all my data',
      category: 'Actions',
      icon: Database,
      action: () => {
        if (onOpenBackupModal) {
          onClose();
          onOpenBackupModal();
        } else {
          // Direct JSON download
          const backupData = {
            version: 'StudyFlow-v1.2',
            exportedAt: new Date().toISOString(),
            assignments,
            sessions,
            grades
          };
          const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `studyflow-data-${localDateISO()}.json`;
          a.click();
          URL.revokeObjectURL(url);
          onClose();
        }
      }
    }
  ];

  // Only while open: this component is always mounted, so one bad saved record must not take the whole app down.
  const assignmentItems: CommandItem[] = (isOpen ? assignments : []).map((a) => ({
    id: `asg-${a.id}`,
    label: `${a.title} (${a.course.split('—')[0].trim()})`,
    category: 'Tasks',
    icon: CheckSquare,
    badge: a.priority.toUpperCase(),
    action: () => {
      setActiveTab('assignments');
      onClose();
    }
  }));

  const noteItems: CommandItem[] = (isOpen ? notes : []).map((n) => ({
    id: `note-${n.id}`,
    label: n.title || 'Untitled note',
    category: 'Notes',
    icon: NotebookPen,
    badge: n.course || undefined,
    text: `${n.title} ${n.course} ${n.body}`,
    action: () => {
      setActiveTab('notes');
      requestOpen({ kind: 'note', id: n.id });
      onClose();
    }
  }));

  const courseItems: CommandItem[] = (isOpen ? grades : []).map((c) => ({
    id: `course-${c.id}`,
    label: `${c.courseCode} ${c.courseName}`.trim(),
    category: 'Courses',
    icon: Award,
    action: () => {
      setActiveTab('courses');
      requestOpen({ kind: 'course', id: c.id });
      onClose();
    }
  }));

  const classItems: CommandItem[] = (isOpen ? sessions : []).map((s) => ({
    id: `class-${s.id}`,
    label: s.title,
    category: 'Timetable',
    icon: Calendar,
    badge: s.course || undefined,
    text: `${s.title} ${s.course}`,
    action: () => {
      setActiveTab('calendar');
      requestOpen({ kind: 'class', id: s.id });
      onClose();
    }
  }));

  const legalItems: CommandItem[] = LEGAL_LINKS.map((l) => ({
    id: `legal-${l.tab}`,
    label: l.label,
    category: 'Legal',
    icon: FileText,
    action: () => {
      setActiveTab(l.tab);
      onClose();
    }
  }));

  const allItems = [

    ...navigationItems,
    ...actionItems,
    ...assignmentItems,
    ...noteItems,
    ...courseItems,
    ...classItems,
    ...legalItems
  ].map((item) => ({ ...item, text: item.text ?? `${item.label} ${item.category}` }));

  const filteredItems = filterCommands(allItems, query);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const current = filteredItems[selectedIndex];
      if (current) current.action();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const dialogRef = useDialog(isOpen, onClose);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-start justify-center pt-[15vh] px-4 animate-in fade-in-0 duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-surface-light dark:bg-surface-dark border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Search and commands"
      >
        {/* Search Input Bay */}
        <div className="flex items-center px-3.5 py-3 border-b border-zinc-200/80 dark:border-zinc-800/80 gap-3">
          <Search className="h-4 w-4 text-zinc-600 dark:text-zinc-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            aria-label="Search and commands"
            placeholder="Search notes, courses, classes or a command..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            className="w-full bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-xs tabular-nums rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700">
            ESC
          </kbd>
        </div>

        {/* Command Results List */}
        <div className="max-h-80 overflow-y-auto p-1.5 space-y-0.5">
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
              Nothing matches. Try a note, course, class or page name.

            </div>
          ) : (
            filteredItems.map((item, index) => {
              const Icon = item.icon;
              const isSelected = index === selectedIndex;
              return (
                <button
                  key={item.id}
                  onClick={item.action}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50'
                      : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-600 dark:text-zinc-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.badge && (
                      <span className="tabular-nums text-xs px-1.5 py-0.5 rounded bg-zinc-200/60 dark:bg-zinc-700/60 text-zinc-600 dark:text-zinc-300">
                        {item.badge}
                      </span>
                    )}
                    <span className="tabular-nums text-xs text-zinc-600 dark:text-zinc-400">
                      {item.category}
                    </span>
                    {isSelected && <ArrowRight className="h-3 w-3 text-zinc-600 dark:text-zinc-400" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer info bar */}
        <div className="px-3.5 py-2 border-t border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/60 dark:bg-zinc-850/60 hidden sm:flex items-center justify-between text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
          <span>Navigate with <kbd className="px-1 py-0.5 rounded bg-zinc-200/50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">↑</kbd> <kbd className="px-1 py-0.5 rounded bg-zinc-200/50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">↓</kbd></span>
          <span>Select with <kbd className="px-1 py-0.5 rounded bg-zinc-200/50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">↵</kbd></span>
        </div>
      </div>
    </div>
  );
};
