# Turning Kai on

Kai v1 reads a class timetable from one photo or PDF. It ships switched off. Plan and limits: `KAI-DISCUSSION.md`.

## What it does
- `POST /kai/timetable` on the Cloudflare Worker (`app/worker/kai.ts`), Google sign-in only.
- 5 scans per student and 50 for everyone per day (Kenyan time), counted as empty objects under `_system/kai-usage/` in the uploads bucket. A failed read still counts.
- One model call per tap, never retried. Model: `gemini-3.5-flash-lite`.

## Go live (the owner does these, in order)
1. Create a **paid** Gemini key and set a budget alert in Google Cloud.
2. In `app/`: `npx wrangler secret put GEMINI_API_KEY`
3. Build and deploy the Worker as in `CLOUDFLARE.md`.
4. In Vercel add `VITE_KAI_ENABLED` = `1`, then redeploy.
5. Scan a few real timetables and compare every class before telling students.

## Turning it off
Set `KAI_DISABLED` = `1` on the Worker (or delete the key). The button stays but says Kai is off; remove `VITE_KAI_ENABLED` to hide it.

## Local testing
Key goes in `app/.dev.vars` (ignored by git). Run `npx wrangler dev`, then the app with `VITE_FILES_API_URL=http://localhost:8787` and `VITE_KAI_ENABLED=1`, without the emulators (the Worker checks real sign-ins). With a free key use made-up timetables only.
