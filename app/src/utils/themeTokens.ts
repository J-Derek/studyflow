/**
 * The colour tokens of every look, as hex. Light and Dark mirror the variables in the :root block of index.css (a test keeps them in
 * step). Paper and Dusk are the planned warm light and blue-slate dark looks (docs/THEMES-AND-PREFERENCES.md); their values are checked
 * for contrast here before they are switched on. Text steps follow the roles the app uses: light looks use 900, 700 and 600 for text and
 * 50, 100 and 200 for fills; dark looks use 100, 300 and 400 for text and 900, 850, 800 and 700 for fills.
 */
export type LookName = 'light' | 'paper' | 'dark' | 'dusk';

export interface Look {
  base: 'light' | 'dark';
  canvas: string;
  surface: string;
  elevated: string;
  /** The zinc scale this look puts behind every `zinc-*` class. */
  zinc: Record<number, string>;
  /** Status and accent colours as used for text on the surfaces above (light looks use the dark shades, dark looks the light ones). */
  status: Record<'blue' | 'rose' | 'amber' | 'emerald' | 'red', string[]>;
}

const lightStatus: Look['status'] = {
  blue: ['#2563eb', '#1d4ed8'], rose: ['#be123c'], amber: ['#92400e'], emerald: ['#047857'], red: ['#b91c1c'],
};
const darkStatus: Look['status'] = {
  blue: ['#60a5fa', '#93c5fd'], rose: ['#fda4af'], amber: ['#fcd34d'], emerald: ['#34d399'], red: ['#f87171', '#fca5a5'],
};

export const LOOKS: Record<LookName, Look> = {
  light: {
    base: 'light', canvas: '#F8F9FA', surface: '#FBFCFE', elevated: '#F1F3F5',
    zinc: { 50: '#fafafa', 100: '#f4f4f5', 200: '#e4e4e7', 300: '#d4d4d8', 400: '#a1a1aa', 500: '#71717a', 600: '#52525b', 700: '#3f3f46', 750: '#27282f', 800: '#27272a', 850: '#14151a', 900: '#18181b', 950: '#09090b' },
    status: lightStatus,
  },
  dark: {
    base: 'dark', canvas: '#090A0C', surface: '#111215', elevated: '#18191E',
    zinc: { 50: '#fafafa', 100: '#f4f4f5', 200: '#e4e4e7', 300: '#d4d4d8', 400: '#a1a1aa', 500: '#71717a', 600: '#52525b', 700: '#3f3f46', 750: '#27282f', 800: '#27272a', 850: '#14151a', 900: '#18181b', 950: '#09090b' },
    status: darkStatus,
  },
  paper: {
    base: 'light', canvas: '#F4EEE1', surface: '#FBF7EE', elevated: '#F1EBDD',
    zinc: { 50: '#FBF8F0', 100: '#F3ECDD', 200: '#E5DBC6', 300: '#D0C4AB', 400: '#9C8F7A', 500: '#75695A', 600: '#5A5043', 700: '#453D32', 750: '#3A3329', 800: '#302A22', 850: '#2A251D', 900: '#1F1B15', 950: '#14110D' },
    // blue-600 is too light on Paper's elevated surface (4.35), so Paper uses only the next shade for blue text.
    status: { ...lightStatus, blue: ['#1d4ed8'] },
  },
  dusk: {
    base: 'dark', canvas: '#0E1420', surface: '#151C2B', elevated: '#1C2538',
    zinc: { 50: '#F1F4F9', 100: '#E3E8F1', 200: '#C9D1DF', 300: '#AAB5C8', 400: '#8B97AD', 500: '#6B7890', 600: '#4B566B', 700: '#354057', 750: '#2D364B', 800: '#252E42', 850: '#1B2335', 900: '#151C2B', 950: '#0A0F18' },
    status: darkStatus,
  },
};

/** The text steps each base uses, and the fills they may sit on (text step, fill step). */
export const TEXT_STEPS = { light: [900, 700, 600], dark: [100, 300, 400] } as const;
export const TEXT_ON_FILL = {
  light: [[600, 100], [600, 200], [700, 200], [900, 100]],
  dark: [[400, 800], [400, 850], [300, 800], [300, 700], [100, 800]],
} as const;
