/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Every surface and grey is a CSS variable holding space-separated RGB channels (see :root in src/index.css), so a theme only
        // swaps the variables. The <alpha-value> form keeps opacity classes such as bg-zinc-800/80 working.
        canvas: {
          light: v('canvas-l'),
          dark: v('canvas-d'),
        },
        surface: {
          light: v('surface-l'),
          dark: v('surface-d'),
          elevatedLight: v('elev-l'),
          elevatedDark: v('elev-d'),
        },
        blue: { 600: v('blue600') }, // Paper darkens this one step
        zinc: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 750, 800, 850, 900, 950].map((n) => [n, v(`z${n}`)])),
        brand: {
          dark: '#1D4ED8',
          primary: '#2563EB',
          light: '#EFF6FF',
          accent: '#3B82F6',
          emerald: '#10B981',
          amber: '#F59E0B',
          rose: '#EF4444'
        }
      },
      // One step up from Tailwind's defaults so body text is no longer 12px everywhere.
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.25rem' }],
        sm: ['0.9375rem', { lineHeight: '1.5rem' }],
      },
      fontFamily: {
        display: ['"Bricolage Grotesque Variable"', '"Inter Variable"', 'sans-serif'],
        sans: ['"Inter Variable"', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      }
    },
  },
  plugins: [],
}
