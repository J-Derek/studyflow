# Themes and a Preferences page: research and recommendation

Status: research document, no app code changed. Drafted 5 Dec 2026 against origin/main f2e9990.
Scope: Part 1 is colour themes (what to offer, exact tokens, contrast). Part 2 is one Settings page (what goes on it, what stays where it is, what is dropped). Format and honesty rules follow `docs/CALENDAR-UX-RESEARCH.md`.

## 1. Summary

- Offer four looks, not twenty: **Light** and **Dark** (both exist), plus **Paper** (warm cream light, for sun and long reading) and **Dusk** (blue-slate dark, low glare, for night study). Add **Device** as a mode that follows the phone, as today. Five choices in one picker: Device, Light, Paper, Dark, Dusk.
- The existing Dark already is a near-black theme (canvas `#090A0C`, relative luminance 0.003, about the same as true black), so a separate "OLED black" theme would be a duplicate. Cut it.
- High contrast is **not** a picker entry. Follow the device (`prefers-contrast: more`, `forced-colors`) automatically. Colour-blind safety is handled by never using colour alone, not by a theme. One accent colour (the brand blue); no accent picker.
- It can ship with **no edits to components**. The app hard-codes the Tailwind `zinc` scale in 1,729 `dark:` classes across 67 files. If `zinc`, `canvas` and `surface` become CSS-variable colours in `tailwind.config.js`, every theme is one block of variables. Light and Dark keep today's exact values.
- All text and surface pairs listed in section 4.4 pass WCAG AA (4.5:1). Four existing or inherited failures are called out in section 4.5.
- A Settings page with **three sections** (Appearance; Term and grades; Account and data). Theme is today in four places, semester dates in two, the profile form carries settings that are not profile. Each setting ends up in exactly one place (section 6).
- Dropped, not moved: the time zone field, the separate language setting (Kiswahili is switched off in code), and any notification settings (none exist).

## 2. How theming works today (from the code)

| Fact | Where |
|---|---|
| Tailwind 3.4, `darkMode: 'class'`. The `dark` class on `<html>` turns dark on. | `app/tailwind.config.js` |
| Colours: `canvas` light `#F8F9FA` / dark `#090A0C`; `surface` light `#FBFCFE`, dark `#111215`, elevated light `#F1F3F5`, elevated dark `#18191E`; custom `zinc-750 #27282f`, `zinc-850 #14151a`; brand blue `#2563EB`. | same |
| No CSS variables for colour. Components use Tailwind classes directly: `text-zinc-600 dark:text-zinc-400`, `bg-zinc-100 dark:bg-zinc-800`. Most used: `text-zinc-600` (318), `text-zinc-400` (317), `text-zinc-900` (231), `bg-zinc-800` (167), `bg-surface-light` (99), `bg-surface-dark` (59). | `app/src/**` (grep) |
| Status colours are fixed classes: blue 194 uses, amber 120, rose 103, emerald 87, red 59. Typical pairs: `text-rose-700 dark:text-rose-300`, `bg-amber-50` / `dark:bg-amber-950/30`. | same |
| Mode is `light`, `dark` or `system`. It is stored per device in `localStorage` key `studyflow_theme`, deliberately kept when signing out. New devices default to `light`. | `utils/themePreference.ts`, `store/studyFlowStore.ts:534` |
| An inline script in `index.html` sets the `dark` class and `theme-color` before first paint (no flash). `App.tsx` also sets `colorScheme` and `theme-color` (`#090A0C` dark, `#F8F9FA` light). | `app/index.html:53`, `App.tsx:118` |
| Hard-coded hex in CSS: focus ring `#1d4ed8` (light) and `#93c5fd` (dark); scrollbar thumbs use zinc classes. | `index.css:25,36` |
| The theme control is in **four** places: Account menu (Light / Dark / Device), header icon toggle for guests (`sm` to `md` widths only), Profile modal on phones ("Use dark theme", "Match my device"), command palette ("Switch to Dark Mode"). | `AccountMenu.tsx:136`, `Header.tsx:95`, `ProfileModal.tsx:165`, `CommandPalette.tsx:101` |

Consequence: a theme can be added without touching those 1,729 classes if the scales behind them become variables. The reverse (adding a `paper:` variant to every class) would be hundreds of edits and a permanent maintenance cost. This is the main design decision in Part 1.

## 3. Sources

I used the built-in browser. Pages were fetched with a character cap, so "read" below means the opening portion that the cap allowed; I say which where it matters. Nothing here is quoted at length.

### 3.1 Read (opening portion at least)

| # | Source | URL | What I took from it |
|---|---|---|---|
| 1 | W3C WCAG 2.2 Understanding 1.4.3 Contrast (Minimum) | https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html | AA: 4.5:1 for text, 3:1 for large text (18pt, or 14pt bold). Read the normative part in full. |
| 2 | W3C WCAG 2.2 Understanding 1.4.11 Non-text Contrast | https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html | 3:1 against adjacent colours for controls and meaningful graphics. Read the normative part in full. |
| 3 | NN/g, Dark Mode vs. Light Mode (Budiu, 2020) | https://www.nngroup.com/articles/dark-mode/ | For normal vision, light mode tended to give better acuity and proofreading in the studies cited; no fatigue difference found; dark mode may help some people with cataract-type conditions and in low light; NN/g did no research of its own. First 6,000 characters; I did not read the takeaways section. |
| 4 | Material Design 2, Dark theme | https://m2.material.io/design/color/dark-theme.html | Use dark grey (`#121212`) not pure black; limit colour accents; desaturate accents so they pass 4.5:1; OLED saves power by turning off black pixels; light text on dark grey is less harsh than on black; a toggle can sit in settings. First 4,500 characters. |
| 5 | Android Developers, Implement dark theme | https://developer.android.com/develop/ui/views/theming/darktheme | Dark theme reduces power "depending on the device's screen technology", helps low vision and bright-light sensitivity. In-app options Light / Dark / **System default (recommended default)**. First 4,500 characters. |
| 6 | Android Developers, Settings design pattern | https://developer.android.com/design/ui/mobile/guides/patterns/settings | Respect system settings; keep settings few and well organised; do not include frequent actions (keep them in context); avoid account management and app info in settings; polite defaults (neutral, low risk, less battery and data); do not call it "Options" or "Preferences". First 3,800 characters. |
| 7 | Android Developers, Settings (AndroidX Preference) | https://developer.android.com/develop/ui/views/components/settings | Settings are a hierarchy of preferences; points to the design guidelines (source 6). First 2,500 characters. |
| 8 | NN/g, Progressive Disclosure (Nielsen, 2006) | https://www.nngroup.com/articles/progressive-disclosure/ | Show the few most important options first; defer rarely used ones to a secondary place. First 2,500 characters (also read in full by the calendar research). |
| 9 | GitHub Docs, Managing your theme settings | https://docs.github.com/en/get-started/accessibility/managing-your-theme-settings | Themes: light, dark, follow system with a day and a night theme, plus high-contrast and colour-blind variants, framed as accessibility. Full page (short). |
| 10 | VS Code docs, Themes | https://code.visualstudio.com/docs/configure/themes | Separate preferred light, dark and high-contrast themes; `autoDetectColorScheme` and `autoDetectHighContrast` follow the OS. First 3,500 characters. |
| 11 | Linear docs, Preferences | https://linear.app/docs/account-preferences | Settings grouped as General, Interface and theme, Desktop, Automations. Presets, several light and dark themes, system option, custom themes via a separate community site. First 3,000 characters. |
| 12 | Obsidian Help, Themes | https://obsidian.md/help/themes | Themes are community-installed from Settings, Appearance; default theme can be restored. Opening portion (mostly navigation text). |
| 13 | Anki manual, Preferences | https://docs.ankiweb.net/manual/preferences | Appearance holds language, theme (including automatic day and night), interface size and a "reduce motion" option; Review options sit apart. First 3,500 characters. |
| 14 | Radix Colors, Understanding the scale | https://www.radix-ui.com/colors/docs/palette-composition/understanding-the-scale | A 12-step scale where each step has a job (1 to 2 backgrounds, 3 to 5 component backgrounds, 6 to 8 borders, 9 to 10 solid, 11 to 12 text); steps 11 and 12 are tuned for APCA Lc 60 and 90 on a step 2 background. First 3,500 characters. |
| 15 | MDN, `prefers-contrast` | https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-contrast | Values `more`, `less`, `custom`; the browser follows the OS setting; marked Baseline widely available. Full page (short). |
| 16 | National Eye Institute, Color blindness | https://www.nei.nih.gov/eye-health-information/eye-conditions-and-diseases/color-blindness | Red-green is the most common type; men are at much higher risk. First 2,000 characters. |
| 17 | Statcounter, mobile OS share in Kenya | https://gs.statcounter.com/os-market-share/mobile/kenya | Nov 2026: Android 94.64%, iOS 4.94%. |
| 18 | Notion Help, Account settings | https://www.notion.com/help/account-settings | Profile (photo, name, email, password) is its own area under Settings. The part I read had no theme information. First 3,500 characters. |

### 3.2 Opened, little or no usable content

- Tailwind dark mode docs (https://tailwindcss.com/docs/dark-mode): only the opening text arrived (navigation dominated). I rely on my own knowledge that Tailwind 3.4 supports colours of the form `rgb(var(--x) / <alpha-value>)`. **Not verified from the page; check against the installed 3.4.17 before building.**
- Apple HIG, Settings (https://developer.apple.com/design/human-interface-guidelines/settings): the page is script-rendered; only navigation text came back. Same failure as in the calendar research.

### 3.3 Not read at all

- Todoist themes (the help URL redirected to another article and the browser was not approved for that site), Things, Arc, Spotify, Forest, Notion's own theme options, Material 3 dynamic colour, NN/g material specifically on settings pages, Apple appearance guidance. Search snippets only mentioned some of them. **No claim in this document depends on these.** Where I use a general impression ("most apps offer a light, a dark and a follow-device choice"), it is supported only by sources 5, 9, 10, 11 and 13.

### 3.4 Not verified

- Whether students prefer a given theme. I found no study of student theme preferences; the case for Paper and Dusk rests on source 3 (polarity and light), source 4 (dark grey, limited colour) and the Kenya context, not on popularity.
- Screen types of Kenyan budget phones (LCD vs OLED). Source 5 says power saving depends on the screen technology, so the saving may be small on LCD. I did not find data.
- Mobile data cost impact: themes are CSS only and download nothing; this is by construction, not measured.

## 4. Part 1: Themes

### 4.1 What the sources agree on

1. Offer a small, named set plus "follow the device" (sources 5, 9, 10, 11). Android calls system default the recommended default.
2. Dark should be dark grey with limited colour and desaturated accents (source 4), but near-black is fine where the OLED saving matters. The existing Dark already is.
3. Light mode reads slightly better for normal vision; dark helps in the dark and for some low-vision users (source 3). So a student should be able to pick either without being told one is "better". Paper is a light theme, so it keeps the reading advantage while cutting glare.
4. Accessibility variants (high contrast, colour-blind) are real needs (sources 9, 10, 15, 16), but the big apps ship them as extra theme entries or follow the OS. A small app should follow the OS rather than add picker entries.
5. A scale with fixed jobs per step (source 14) is how to keep contrast guaranteed when swapping colours. This app already uses `zinc` steps by role, so each theme only needs to re-colour the same steps.

### 4.2 Candidates and verdict

| Candidate | Verdict | Why |
|---|---|---|
| Light (existing) | Keep | The default students know. |
| Dark (existing) | Keep | Near-black already (luminance 0.003); this is the OLED theme. |
| **Paper** (warm cream light) | **Add** | Daylight outdoors and long reading; a warm off-white is 1.16:1 from white, so less glare than the existing Light's 1.05:1 canvas; same polarity as Light. |
| **Dusk** (blue-slate dark) | **Add** | Calm, lower peak contrast (about 15:1 vs 18:1) and a lighter surface than Dark, for late-night study on phones where pure near-black feels harsh. |
| OLED true black | Cut | Dark's canvas is already `#090A0C`; the power difference to `#000000` is negligible; Material warns against pure black for depth and halation (source 4). |
| Warm dark ("Ember") | Cut | Third dark; Dusk and Dark already cover night. Revisit only if students ask. |
| Sepia (heavy) | Cut | Paper covers it; strong sepia lowers contrast. |
| Solarized, Nord, Dracula, other community themes | Cut | Several have text contrast under 4.5:1 and add nothing for studying. Linear and Obsidian offer dozens (sources 11, 12) because their users are builders; this app's users are not. |
| High-contrast theme as a picker entry | Cut, automatic instead | Follow `prefers-contrast: more` (source 15) and `forced-colors`: darker text step, 2px borders. No setting. |
| Colour-blind theme | Cut | Needs no new palette; needs "never colour alone" (section 4.6). |
| Accent colour picker | Cut | 194 uses of blue carry meaning (links, active, focus); a different accent would change the meaning of rose, amber and emerald in relation to it, and every accent would need re-checking in every theme. Revisit never. |
| "Study mode" low-glare theme | Dusk and Paper are the study themes | A separate "study mode" would be a third place to look. Name them for the situation: the picker shows a one-line hint under each (section 4.7). |

### 4.3 How a theme is built (mechanism, no component edits)

Each theme is two things: a **base** (`light` or `dark`, which decides whether `dark:` classes apply) and a **palette** (a `data-theme` value on `<html>` that re-colours the scales).

```
Device  -> resolves to Light or Dark (never Paper or Dusk)
Light   -> base light, palette default
Paper   -> base light, data-theme="paper"
Dark    -> base dark,  palette default
Dusk    -> base dark,  data-theme="dusk"
```

Store: `ThemeMode = 'light' | 'paper' | 'dark' | 'dusk' | 'system'`. `resolveTheme` returns the base for the existing `theme` field, and a new `palette` value. Everything that reads `theme === 'dark'` keeps working. The inline script in `index.html`, `themeColor.ts` and `App.tsx` also set `data-theme` and the `theme-color` meta. Old stored values (`light`, `dark`, `system`) stay valid, so no migration.

Tailwind (`app/tailwind.config.js`), replacing the literal hex values for `zinc`, `canvas` and `surface`:

```js
// proposal: each step reads a space-separated RGB variable so opacity modifiers (bg-zinc-800/90) still work
const v = (n) => `rgb(var(--${n}) / <alpha-value>)`;
colors: {
  canvas:  { light: v('canvas-l'), dark: v('canvas-d') },
  surface: { light: v('surface-l'), dark: v('surface-d'), elevatedLight: v('elev-l'), elevatedDark: v('elev-d') },
  zinc: { 50: v('z50'), 100: v('z100'), 200: v('z200'), 300: v('z300'), 400: v('z400'),
          500: v('z500'), 600: v('z600'), 700: v('z700'), 750: v('z750'), 800: v('z800'),
          850: v('z850'), 900: v('z900') },
  blue: { 600: v('blue600') }, // only Paper changes this one step (section 4.4)
}
```

`index.css` holds the variables. `:root` repeats today's exact values (so Light and Dark do not change by one pixel), and each theme overrides them:

```css
html[data-theme='paper'] { --z50:251 248 240; --z100:243 236 221; /* ...see table 4.4 */ }
html[data-theme='dusk']  { --z50:241 244 249; /* ... */ }
```

Things this touches besides the config: the two hex focus colours in `index.css:25,36`; `theme-color` meta; `selection:bg-blue-100` (fine, fixed blue on both light themes). The scrollbar and selection rules use zinc classes, so they follow automatically.

### 4.4 Tokens and contrast

Contrast is the WCAG 2.x relative-luminance ratio, computed with a short script over the exact hex values (not eyeballed). Existing Light and Dark are included so every row is comparable. "Text step" is the Tailwind class the app uses. Target: 4.5:1 for text, 3:1 for control edges.

**Surfaces (canvas / surface / elevated)**

| Theme | canvas | surface | elevated | base |
|---|---|---|---|---|
| Light (today) | `#F8F9FA` | `#FBFCFE` | `#F1F3F5` | light |
| Paper | `#F4EEE1` | `#FBF7EE` | `#F1EBDD` | light |
| Dark (today) | `#090A0C` | `#111215` | `#18191E` | dark |
| Dusk | `#0E1420` | `#151C2B` | `#1C2538` | dark |

**Scale (`zinc-*` re-pointed per theme).** Light and Dark keep Tailwind's zinc. Paper and Dusk values (steps 750 and 850 are interpolated, not checked; Paper uses no dark roles, so they only matter for Dusk):

| Step | Paper (warm) | Dusk (blue-slate) |
|---|---|---|
| 50 | `#FBF8F0` | `#F1F4F9` |
| 100 | `#F3ECDD` | `#E3E8F1` |
| 200 | `#E5DBC6` | `#C9D1DF` |
| 300 | `#D0C4AB` | `#AAB5C8` |
| 400 | `#9C8F7A` | `#8B97AD` |
| 500 | `#75695A` | `#6B7890` |
| 600 | `#5A5043` | `#4B566B` |
| 700 | `#453D32` | `#354057` |
| 750 | `#3A3329` | `#2D364B` |
| 800 | `#302A22` | `#252E42` |
| 850 | `#2A251D` | `#1B2335` |
| 900 | `#1F1B15` | `#151C2B` |

Roles in this app: in light themes text is 900, 700, 600 and fills are 50, 100, 200; in dark themes text is 100, 300, 400 and fills are 900, 850, 800, 700. Step 500 is never safe text (section 4.5).

**Text on surfaces (ratio)**

| Theme | Text | canvas | surface | elevated | AA text |
|---|---|---|---|---|---|
| Light | zinc-900 `#18181B` | 16.81 | 17.26 | 15.93 | pass |
| Light | zinc-700 `#3F3F46` | 9.91 | 10.17 | 9.39 | pass |
| Light | zinc-600 `#52525B` | 7.33 | 7.53 | 6.95 | pass |
| Paper | 900 `#1F1B15` | 14.82 | 16.02 | 14.41 | pass |
| Paper | 700 `#453D32` | 9.24 | 9.99 | 8.98 | pass |
| Paper | 600 `#5A5043` | 6.82 | 7.37 | 6.63 | pass |
| Dark | zinc-100 `#F4F4F5` | 18.02 | 17.04 | 15.97 | pass |
| Dark | zinc-300 `#D4D4D8` | 13.40 | 12.67 | 11.87 | pass |
| Dark | zinc-400 `#A1A1AA` | 7.73 | 7.31 | 6.85 | pass |
| Dusk | 100 `#E3E8F1` | 14.99 | 13.85 | 12.46 | pass |
| Dusk | 300 `#AAB5C8` | 8.91 | 8.24 | 7.40 | pass |
| Dusk | 400 `#8B97AD` | 6.25 | 5.78 | 5.20 | pass |

Text on filled steps (the `bg-zinc-100` / `bg-zinc-800` family):

| Pair | Ratio |
|---|---|
| Paper 600 on 100 / on 200 / on 50 | 6.70 / 5.74 / 7.43 |
| Paper 700 on 200; 900 on 100 | 7.77; 14.56 |
| Dusk 400 on 800 / on 850 | 4.60 / 5.33 |
| Dusk 300 on 800 / on 700 | 6.56 / 5.02 |
| Dusk 100 on 800 | 11.03 |
| Dusk 400 on 700 | **3.52 (fails)**, same class of failure as Dark 400 on 700 (4.07) |

Rule: step 400 text only on fills of 800 or darker; on 700 use 300.

**Accent and status text on those surfaces** (existing class pairs: light `text-X`, dark `dark:text-X`)

| Theme | Colour | canvas | surface | elevated |
|---|---|---|---|---|
| Light | blue-600 `#2563EB` | 4.90 | 5.03 | 4.65 |
| Light | rose-700 | 5.96 | 6.12 | 5.65 |
| Light | amber-800 | 6.73 | 6.91 | 6.37 |
| Light | emerald-700 | 5.20 | 5.34 | 4.93 |
| Paper | **blue-600 re-pointed to `#1D4ED8`** | 5.80 | 6.27 | 5.64 |
| Paper | rose-700 `#BE123C` | 5.44 | 5.88 | 5.29 |
| Paper | amber-800 `#92400E` | 6.13 | 6.63 | 5.96 |
| Paper | emerald-700 `#047857` | 4.74 | 5.13 | 4.61 |
| Dark | blue-400 `#60A5FA` | 7.79 | 7.37 | 6.90 |
| Dark | rose-300, amber-300, emerald-400 | 10.47, 13.74, 10.30 | 9.91, 12.99, 9.74 | 9.28, 12.17, 9.13 |
| Dusk | blue-400 | 7.25 | 6.70 | 6.02 |
| Dusk | rose-300, amber-300, emerald-400 | 9.75, 12.78, 9.59 | 9.01, 11.81, 8.86 | 8.10, 10.62, 7.97 |

Notes. Paper's plain `blue-600` (`#2563EB`) would be 4.47 on canvas and 4.35 on elevated, below 4.5, so Paper darkens that one step to `#1D4ED8`. White on the solid blue button: 5.17 with `blue-600`, 6.70 with the Paper shift. Status tints (`bg-rose-50` etc.) are fixed colours, so their contrast is the same in every light theme (rose-700 on rose-50 is 5.72, amber-800 on amber-50 6.84, blue-700 on blue-50 6.16). Focus ring: `#1D4ED8` on Paper canvas 5.80; `#93C5FD` on Dusk surface 9.45 (3:1 needed for source 2).

**Edges (WCAG 1.4.11, 3:1 for controls).** Hairline card borders are decorative, so they may be quiet: Paper 300 on surface is 1.61, Dusk 700 on surface 1.64, Light's zinc-300 on surface 1.44. Control edges that identify an input must reach 3:1: Paper 400 on surface is 2.97 (just under), Dusk 600 on surface 2.31, Dark's zinc-600 on surface 2.42. **I did not audit which inputs rely on border alone**; that is a build-time check (section 4.8). Raising Paper step 400 to `#948772` gives 3.29 on surface, which would pass. Dusk step 600 at `#5C677C` gives 2.99, still just short, so it needs a slightly lighter value. I have not recomputed the neighbouring pairs for either change.

### 4.5 Contrast problems that already exist (found by this check)

1. `text-zinc-500` (23 uses) on the light elevated surface is 4.34 and on the Dark surface 3.88, below AA. Step 500 should not be used as text in any theme; use 600 on light themes and 400 on dark themes. Not verified: which of the 23 are text and which are placeholders or icons.
2. `text-blue-600` on the light elevated surface is 4.65 (passes); on the Paper elevated surface it would be 4.35 (fixed by the shift above).
3. Dark 400 on 700 fills is 4.07 (rule in 4.4).
4. Classes without a `dark:` partner (for example a bare `text-zinc-600` in a dark theme) show the light-role colour on a dark fill. I did not count them. Dusk would expose them more than Dark does because its mid steps are lighter. Search for bare `text-zinc-[5-9]00`, `bg-zinc-[1-3]00` and `border-zinc-[1-3]00` without `dark:` before shipping Dusk.

### 4.6 Colour-blind and high-contrast handling

- Red-green is the common type (source 16). In Dark and Dusk, rose-300 and emerald-400 differ in luminance by under 2% (relative luminance 0.505 vs 0.496), so overdue (rose) and done (emerald) cannot be told apart by brightness. They must also differ by an icon or word. **Not verified**: whether every rose and emerald status in the app already carries text or an icon (a check of `AssignmentsPage`, `Dashboard`, `Legend` and `MonthGrid` is the work).
- Do not add a colour-blind palette. Add the "never colour alone" rule to the build checklist and check the Month grid dots first (they encode class types and deadline kinds by colour).
- High contrast: `@media (prefers-contrast: more)` swaps text to step 900 or 100 and borders to 2px at step 400; `forced-colors: active` needs no work on standard controls. No setting, no UI.
- The sources also say not to override OS accessibility settings (source 6: "personal accessibility needs").

### 4.7 Kenyan-student context and the picker

- 94.64% of mobile traffic is Android (source 17). `theme-color` already follows the theme (so the browser bar matches); Paper needs `#F4EEE1`, Dusk `#0E1420`.
- Bright sun: Paper is a light theme for outdoor reading without a glaring white page: its canvas is 1.16:1 from white, against 1.05:1 for Light, so Paper is the lower-glare of the two. Light stays for those who prefer it. Whether a cream page really reads better in direct sun is not something I tested.
- OLED: near-black Dark already covers it. Source 5 says savings depend on the screen; do not promise battery saving in the UI.
- Data: themes are variables; nothing to download. Do not add theme preview images (use CSS swatches).
- Default for new devices: **Device** (source 5 calls system default the recommended default). Today it is Light. A new student on a phone set to dark would then see Dark. Existing devices keep their saved value. This is a product call, flagged for Derek.

Picker design (inside the Settings page, section 6): five cards in a row on desktop, a 2 by 3 grid on phones, each a small CSS swatch (canvas, surface and a text line) with a name and a one-line hint:

| Name | Hint |
|---|---|
| Device | Matches your phone |
| Light | Clean and bright |
| Paper | Warm, easy in sunlight |
| Dark | Near black, saves power on OLED |
| Dusk | Soft blue, easy at night |

Names are in plain English, not themed ("Paper" and "Dusk", not "Sepia" or "Midnight Slate").

### 4.8 Rollout (small PRs)

1. Variables: move `zinc`, `canvas`, `surface` to variables with today's values; screenshots must be identical (a visual diff on the main pages in Light and Dark). No new theme yet.
2. Store, `index.html` script, `themeColor.ts`: `ThemeMode` gains `paper` and `dusk`; unit tests extended (`themePreference.test.ts` exists).
3. Paper and Dusk variable blocks; contrast unit test that reads the token table and asserts the ratios above (so an edit cannot break AA); bare-class sweep (4.5, item 4); `prefers-contrast` block.
4. The picker lives on the Settings page (Part 2). Until that page exists, the account menu row shows the five choices as a `<select>`-sized control, then it is removed when Settings lands (section 6.5).

## 5. Part 2: Inventory of settings today

Every setting the app has or implies, from `app/src/`. "Dup" marks a setting reachable from more than one place.

| Setting | Where it lives today | Scope and storage | Dup? |
|---|---|---|---|
| Theme (Light / Dark / Device) | Account menu row; header icon (guests, `sm` to `md`); Profile modal toggle on phones; command palette | Per device, `localStorage` `studyflow_theme` | **Yes, 4 places** |
| Language (English / Kiswahili) | `LanguageToggle` rendered in the Sidebar, Profile modal and first-deadline card | Per device, `studyflow-lang` | 3 places, but `SWAHILI_ENABLED = false` so it renders nothing anywhere today (`lib/i18n.ts:50`) |
| Calendar view (Week / Month / Agenda) | Timetable toolbar | Per device, `studyflow_calendar_view` | No |
| Courses view, Notes view | Their own page toolbars | Per device, `studyflow_courses_view`, `studyflow_notes_view` | No |
| Semester dates (start, end) | Profile modal "Calendar export" fieldset; `SemesterDatesDialog` (Timetable "Change"); `SemesterPrompt` card above the grid | Account (user doc) | **Yes, 2 editors plus a prompt** |
| Current semester name and what the school calls it (semester / term / trimester) | Profile modal | Account | No |
| Start a new semester, Past semesters | "Your account" dialog (`BackupModal`) | Account | No |
| Grading scale (how the university grades) | Profile modal ("How your university grades") | Account | No (the Grades page edits per-course marks, a different thing) |
| Time zone | Profile modal, under "Calendar export" | Account; used only for `.ics` export (`IcsOptions.timeZone`, defaults to the device zone) | No |
| Calendar export choices (Deadlines, Classes) | Timetable export disclosure and menu | Not saved (React state, `Calendar.tsx:58`) | No |
| Focus timer lengths and auto-start | Timer length dialog (tap the time on the ring) | Account | No |
| Soundscape, break soundscape, volume | Focus timer page | Account | No |
| End-of-block sounds muted | Focus timer page | Per device, `studyflow_timer_cues_muted` | No |
| Reminders and notifications | **None exist.** The only `Notification` use is a silent browser notice when a timer block ends, if permission was already granted (`lib/timerCues.ts:91`) | n/a | n/a |
| Profile: photo, name, university, programme | Account menu "Edit profile" opens `ProfileModal` (338 lines) | Account | No, but the same modal also carries theme (phones), language, grading, dates, time zone |
| Sign out | Account menu; also a button in "Your account" | n/a | **Yes, 2 places** |
| Backup (export and import), sync status, delete account | "Your account" dialog | Account | No |
| Install app | Account menu (when installable); `InstallCard` inside the Help dialog | n/a | Yes, 2 places |
| Help, legal links | Account menu; legal links also in the footer and elsewhere (`LegalLinks` is used in three surfaces) | n/a | Yes (legal) |
| Sidebar collapsed, "today stats" open, hints seen, prompts dismissed | `localStorage` keys, set by the UI itself | Per device | Not settings; leave alone |

What this shows:

1. The Profile modal is the clutter. It mixes identity (photo, name, university, programme) with settings (current semester, what it is called, grading, semester dates, time zone) and, on phones, theme and language.
2. Three things have more than one home: theme (4), semester dates (editor in two places, plus a nag card), sign out (2).
3. Several items never needed a home: language (off), notifications (do not exist), time zone (single zone for nearly all users).
4. Most of the rest are already in the right place (in context): calendar view, courses and notes view, timer lengths, sound, mute.
5. The account menu is being redesigned in PR #111 (open when this was written). The recommendations below describe the target contents; the menu's visuals are that PR's job. I did not read PR #111.

## 6. Part 2: The Settings page

### 6.1 Rules used

From sources 5, 6, 8, and Derek's rule:

- Respect the device: do not duplicate what the phone already sets (source 6). Hence no time zone, no reduce-motion (the app already honours `prefers-reduced-motion` in `index.css`), no font size (browser and OS text size apply; **not verified** that all sizes are in `rem`).
- Frequent actions live in context, not in settings (source 6): calendar view, timer length, sound, sign out.
- Keep settings few and grouped; show the most-used first and defer the rest (source 8). Three sections, one page, no sub-pages.
- Defaults are neutral, low-risk, and cheap on battery and data (source 6).
- Account management is not a settings topic (source 6), but this app already has it as one dialog; keep it as a short section at the bottom.
- One place per setting. A prompt that opens the one editor is not a second setting, but a second editor is.

Name: the Android guide says to call it "Settings", not "Options" or "Preferences" (source 6). The doc title keeps "Preferences" because that is what Derek asked for; in the UI use **Settings**. Derek's call.

### 6.2 What goes on the page

Three sections.

1. **Appearance**: Theme (Device, Light, Paper, Dark, Dusk). Per device. Default Device.
2. **Term and grades**: current term name; what your school calls it (semester, term, trimester); start and end dates; grading scale; "Start a new term" and "Past terms". Synced with the account. Defaults: dates blank, label "semester", scale as chosen at sign-up.
3. **Account and data**: signed-in email and sync status; Back up, Restore from a backup; Delete my account (a confirmed, two-step action, kept as in `BackupModal`). Guests see "Sign in to save across devices" and Backup only.

That is **seven** controls plus a few buttons in total: theme (1), term name, term word, start, end, grading scale (5), and three account actions. Nothing else.

### 6.3 What stays where it is (in context)

| Setting | Stays in | Why |
|---|---|---|
| Calendar view, Courses view, Notes view | Each page's toolbar | Frequent and local to the page (source 6, "context based settings"). |
| Timer length, auto-start | Timer length dialog on the focus page | Used right before a session. |
| Soundscape, volume, mute end sounds | Focus timer page | Same. |
| Calendar export choices (Deadlines, Classes) | The Timetable Export menu | A choice about one download, not a preference. |
| Sign out | Account menu | Frequent and expected there; remove the duplicate button from the account dialog. |
| Name, photo, university, programme | Edit profile (smaller than today) | Identity, not settings. The form loses grading, term, dates, time zone, language and theme and becomes four fields and a photo. |
| Help, Legal | Account menu | Not settings (source 6: avoid app information). |
| Install app | `InstallCard` in Help, and offered once on first run | Remove the account menu entry (duplicate). **Not verified**: where else `InstallCard` appears. |

### 6.4 What is dropped

| Item | Why |
|---|---|
| Time zone field | Used only by the `.ics` export, which already defaults to the device zone. Kenya is one zone (UTC+3, no daylight time; **from general knowledge, not a fetched source**). Keep `IcsOptions.timeZone` in code; delete the field. If a student exports from a laptop set to a wrong zone, that is a device fix. |
| Language toggle on the page | Switched off in code. When Kiswahili is turned on, it joins section 1 as a single row and the three current placements are removed. Until then nothing should appear. |
| Notification settings | There is nothing to configure. Do not add placeholders. |
| Accent colour, font choice, density | Not needed; see 4.2. |
| Calendar default view as a setting | Already remembered per device from the last choice (and the phone default is Agenda after PR #102). A second place to set the same thing would duplicate it. |
| Theme in the header icon, Profile modal and command palette | One place (this page). Keep one fast route: the command palette entry can navigate to Settings, Appearance, but must not hold a toggle. |
| "Hide semester prompt for this week" card above the grid | Replace with a single read-only line "Term: 12 Jan to 25 Apr" that links to the Settings section. One editor. (Interacts with Calendar research section 7, PR 4 in that plan.) |

### 6.5 Placement and navigation

- Reach: the account menu has **Settings**, listed after the profile row and before Help. Guests, who have no account menu, get the same item in the same header spot as their sign-in button. Today a guest on a phone has no theme control other than the Profile modal, which a guest may not reach; this fixes that.
- Settings is a page, not a dialog (a dialog nested in a dialog was part of the Profile problem). Route: `/settings`. Do not add a bottom-tab or sidebar item (source 6: settings is secondary navigation).
- Saving: every control saves on change with a small "Saved" mark, as the theme already does. No Save button, except Delete my account, which is confirmed. Term name and dates save when the field loses focus.

### 6.6 Defaults

| Setting | Default | Why |
|---|---|---|
| Theme | Device (new devices only) | Source 5. |
| Term word | semester | Existing default. |
| Term name, dates | Blank; set during first-run or the first Timetable visit | A wrong default date is worse than none. |
| Grading scale | The one chosen at sign-up; no silent change | Existing behaviour. |

### 6.7 Wireframes

Phone (360 px wide). Single column, 44 px rows.

```
+------------------------------------+
| <  Settings                        |
+------------------------------------+
| APPEARANCE                         |
| +--------+ +--------+ +--------+   |
| |  Aa    | |  Aa    | |  Aa    |   |
| | Device | | Light  | | Paper  |   |
| +--------+ +--------+ +--------+   |
| +--------+ +--------+              |
| |  Aa    | |  Aa    |   Warm,      |
| | Dark   | | Dusk   |   easy in    |
| +--------+ +--------+   sunlight   |
|                                    |
| TERM AND GRADES                    |
| Term name   [ Semester 1, 2026   ] |
| Your school calls it  [semester v] |
| Starts [ 12 Jan 2026 ]             |
| Ends   [ 25 Apr 2026 ]             |
| Grading scale  [ KE 7-point    v ] |
| Start a new term                > |
| Past terms                      > |
|                                    |
| ACCOUNT AND DATA                   |
| you@example.com    Synced just now |
| Back up my data                  > |
| Restore from a backup            > |
| Delete my account                > |
+------------------------------------+
```

Desktop (single column, centred, max 640 px, same order; the picker fits in one row).

```
+------------------------------------------------------------------+
| sidebar |   Settings                                             |
|         |   ---------------------------------------------------  |
|         |   APPEARANCE                                           |
|         |   [Device] [Light] [Paper] [ Dark ] [ Dusk ]           |
|         |    Matches   Clean   Warm,   Near    Soft blue,        |
|         |    your      and     easy in black   easy at           |
|         |    device    bright  sunlight        night             |
|         |                                                        |
|         |   TERM AND GRADES                                      |
|         |   Term name  [ Semester 1, 2026 ]  School calls it     |
|         |                                    [ semester v ]      |
|         |   Starts [ 12 Jan 2026 ]   Ends [ 25 Apr 2026 ]        |
|         |   Grading scale [ KE 7-point v ]                       |
|         |   [ Start a new term ]  [ Past terms ]                 |
|         |                                                        |
|         |   ACCOUNT AND DATA                                     |
|         |   you@example.com . Synced just now                    |
|         |   [ Back up ]  [ Restore ]       Delete my account     |
+------------------------------------------------------------------+
```

Account menu after the change (replaces today's 8 rows):

```
+---------------------------+
| (avatar) Name             |
|          email            |
+---------------------------+
| Edit profile              |
| Settings                  |
| Help                      |
| Sign out                  |
| Terms . Privacy . Cookies |
+---------------------------+
```

### 6.8 Rollout (small PRs, each shippable alone)

1. Theme variables PR(s) from section 4.8, steps 1 to 3.
2. `/settings` page with the Appearance section and the picker; remove the four old theme controls in the same PR (one place).
3. Term and grades section; move the fields out of `ProfileModal`; remove the third semester-dates editor and replace the prompt card with the read-only line. Time zone field removed here.
4. Account and data section: reuse the `BackupModal` content as a page; delete the duplicate Sign out button; remove Install from the menu.
5. Slim the account menu to the target above (coordinate with PR #111).

## 7. Not verified, and risks

- No code or screenshots were run. Contrast values come from a script over the hex values in this document, not from rendered pages.
- Tailwind 3.4.17 variable-colour syntax and whether opacity modifiers behave as intended: not verified from the Tailwind page.
- Which `text-zinc-500` uses are real text; which inputs rely on border-only edges; how many classes lack a `dark:` partner; whether every status colour has a non-colour cue; whether any component hard-codes hex outside `index.css`. All are listed as build-time checks.
- Student preference for any theme: no data found. Paper and Dusk are justified by contrast and light level, not popularity.
- Screen technology of target phones (LCD vs OLED): not known.
- The contents of PR #111 (account menu redesign), the Todoist, Things, Arc, Spotify, Forest, Notion theme and Apple HIG pages: not read.
- Changing the new-device default from Light to Device is a product decision, not a research finding.
