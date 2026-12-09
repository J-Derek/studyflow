/** The StudyFlow mark: warm off-white tile, ascending indigo bars, and an emerald accent dot. */
export function BrandMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <rect x="0.5" y="0.5" width="23" height="23" rx="5" fill="#FAF9F6" stroke="#E4E4E7" strokeWidth="1" />
      <rect x="5" y="6" width="7" height="2.75" rx="1.375" fill="#1E1B4B" />
      <circle cx="17.5" cy="7.375" r="1.65" fill="#059669" />
      <rect x="5" y="10.625" width="10.5" height="2.75" rx="1.375" fill="#1E1B4B" />
      <rect x="5" y="15.25" width="14" height="2.75" rx="1.375" fill="#1E1B4B" />
    </svg>
  );
}
