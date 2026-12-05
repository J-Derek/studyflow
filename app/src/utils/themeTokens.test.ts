import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { contrastRatio } from './contrast';
import { LOOKS, TEXT_ON_FILL, TEXT_STEPS, type LookName } from './themeTokens';

const AA = 4.5;
const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');
const names = Object.keys(LOOKS) as LookName[];
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

describe('contrastRatio', () => {
  it('matches known values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#52525b', '#FBFCFE')).toBeCloseTo(7.53, 1);
  });
});

describe('Light and Dark tokens match index.css', () => {
  const root = css.match(/:root\s*{([^}]*)}/)?.[1] ?? '';
  const value = (name: string) => root.match(new RegExp(`--${name}:\\s*([0-9 ]+);`))?.[1].trim();
  it('canvas, surfaces and the zinc scale are the same as the variables', () => {
    expect(value('canvas-l')).toBe(channels(LOOKS.light.canvas));
    expect(value('surface-l')).toBe(channels(LOOKS.light.surface));
    expect(value('elev-l')).toBe(channels(LOOKS.light.elevated));
    expect(value('canvas-d')).toBe(channels(LOOKS.dark.canvas));
    expect(value('surface-d')).toBe(channels(LOOKS.dark.surface));
    expect(value('elev-d')).toBe(channels(LOOKS.dark.elevated));
    for (const [step, hex] of Object.entries(LOOKS.light.zinc)) expect(value(`z${step}`), `zinc-${step}`).toBe(channels(hex));
  });
});

describe.each(names)('%s meets AA for text', (name) => {
  const look = LOOKS[name];
  const surfaces = { canvas: look.canvas, surface: look.surface, elevated: look.elevated };

  it('text steps on canvas, surface and elevated', () => {
    for (const step of TEXT_STEPS[look.base]) {
      for (const [sName, bg] of Object.entries(surfaces)) {
        expect(contrastRatio(look.zinc[step], bg), `zinc-${step} on ${sName}`).toBeGreaterThanOrEqual(AA);
      }
    }
  });

  it('status and accent colours on canvas, surface and elevated', () => {
    for (const [colour, shades] of Object.entries(look.status)) {
      for (const fg of shades) {
        for (const [sName, bg] of Object.entries(surfaces)) {
          expect(contrastRatio(fg, bg), `${colour} ${fg} on ${sName}`).toBeGreaterThanOrEqual(AA);
        }
      }
    }
  });

  it('text on the filled steps', () => {
    for (const [t, f] of TEXT_ON_FILL[look.base]) {
      expect(contrastRatio(look.zinc[t], look.zinc[f]), `zinc-${t} on zinc-${f}`).toBeGreaterThanOrEqual(AA);
    }
  });
});
