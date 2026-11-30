/**
 * The one destructive red, set by the note "Delete" button. Every delete, remove, reset, discard, stop-sharing and sign-out uses these.
 * Cancel and Close never use them.
 */
/** Red text only: menu items such as Sign out. */
export const DANGER_TEXT = 'text-rose-700 dark:text-rose-300';
/** Red text button with a tint on hover: Delete, Discard, Stop sharing. */
export const DANGER_BUTTON = `${DANGER_TEXT} hover:bg-rose-50 dark:hover:bg-rose-950/30`;
/** Outlined red button: sign out, delete account, remove sample data. */
export const DANGER_OUTLINE = `border border-rose-300 dark:border-rose-800 ${DANGER_BUTTON}`;
/** Solid red confirm button in the "Are you sure?" dialog and the final account delete. */
export const DANGER_SOLID = 'bg-rose-700 hover:bg-rose-800 text-white';
/** Icon-only remove/delete buttons: grey until hovered or focused, then red. */
export const DANGER_ICON = 'hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30';
