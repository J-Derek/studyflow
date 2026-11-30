/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// public/_headers (Cloudflare) must send the same headers as vercel.json (Vercel) for the app's own pages.
// The sign-in helper paths (/__/auth/*, /__/firebase/*) are served by worker/index.ts, so they are not compared here.
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

// Vercel source pattern -> the _headers path it means (Cloudflare has no negative lookahead; the excluded paths are Worker-served).
const SAME_PATH: Record<string, string> = {
  '/(.*)': '/*',
  '/((?!__/).*)': '/*',
  '/((?!__/auth/).*)': '/*',
  '/s/(.*)': '/s/*',
  '/sw.js': '/sw.js'
};

const pairs = (entries: [string, string, string][]) => entries.map((e) => e.join('\t')).sort();

describe('Cloudflare _headers matches vercel.json', () => {
  it('sends the same header values for every app path', () => {
    const vercel = JSON.parse(read('vercel.json')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
    const fromVercel: [string, string, string][] = [];
    for (const entry of vercel.headers) {
      if (entry.source === '/__/auth/(.*)') continue; // Worker-served, see worker/index.ts
      const path = SAME_PATH[entry.source];
      if (!path) throw new Error(`Unmapped vercel.json source: ${entry.source}`);
      for (const h of entry.headers) fromVercel.push([path, h.key, h.value]);
    }

    const fromCloudflare: [string, string, string][] = [];
    let path = '';
    for (const line of read('public/_headers').split(/\r?\n/)) {
      if (!line.trim()) continue;
      if (!line.startsWith(' ')) path = line.trim();
      else {
        const i = line.indexOf(':');
        fromCloudflare.push([path, line.slice(0, i).trim(), line.slice(i + 1).trim()]);
      }
    }

    expect(pairs(fromCloudflare)).toEqual(pairs(fromVercel));
  });

  it('keeps the sign-in frame rule in the worker identical to vercel.json', () => {
    const vercel = JSON.parse(read('vercel.json')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
    const authFrame = vercel.headers.find((h) => h.source === '/__/auth/(.*)')?.headers.find((h) => h.key === 'X-Frame-Options')?.value;
    expect(authFrame).toBe('SAMEORIGIN');
    expect(read('worker/index.ts')).toContain(`'X-Frame-Options', '${authFrame}'`);
  });
});
