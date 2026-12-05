# Backend options for StudyFlow: push, file storage, AI key

Research only. No app code, Firebase settings, billing or live services were changed. Every number below comes from the official page named in its row, read on **2026-12-04**. Anything not on those pages is marked **unverified**. Prices and limits change, so re-check the page before any decision.

## A. Scheduled push notifications (deadline buzz when the app is closed)

The job would run hourly, read due dates, and send web push through FCM.

| Option | Free? | Card needed? | What the official page says | Source |
|---|---|---|---|---|
| Cloudflare Worker cron trigger | Free plan: 100,000 requests/day, 10 ms CPU per run | unverified | Cron Triggers exist; free-plan availability and cron count limit are not on the page | developers.cloudflare.com/workers/platform/pricing/ and /workers/configuration/cron-triggers/ |
| Vercel cron | "Included" on Hobby | unverified | Cron Jobs are available on all plans; minimum or Hobby frequency not stated | vercel.com/docs/cron-jobs, vercel.com/pricing |
| GitHub Actions `schedule` | Standard runners free in public repos | unverified | Shortest scheduled interval is every 5 minutes; runs in UTC; can be delayed at busy times; free minute count not confirmed | docs.github.com/.../events-that-trigger-workflows#schedule, docs.github.com/.../github-actions billing page |
| Firebase scheduled Functions | No (needs Blaze) | Yes (Blaze) | Cloud Functions quotas are listed only under Blaze; scheduled functions not named on the page | firebase.google.com/pricing |

**Reading due dates.** Use a Firestore service account, kept only as a secret.
- Safe: store the service account JSON as a Wrangler secret or a GitHub Actions secret, read only the fields needed for due dates, and send only the notification text.
- Not safe: putting the key in `VITE_*` variables, in the app bundle, in `_headers`, or in the repository. Anything in the browser bundle is public.
- Note: a service account bypasses Firestore security rules, so its scope must be narrow. The exact role name is **unverified** here.

**FCM.** The Firebase pricing page lists Cloud Messaging as "No-cost" in the Spark column, with no Blaze requirement listed. Per-message limits are **unverified**. Web push also needs HTTPS, a `firebase-messaging-sw.js` at the site root, and a VAPID key (source: firebase.google.com/docs/cloud-messaging/js/client).

## B. Student file uploads

| Option | Free quota | Per-file limit | Egress | Card needed? | Source |
|---|---|---|---|---|---|
| Cloudflare R2 | 10 GB-month storage; 1M Class A and 10M Class B requests per month | 5 GiB single upload; 5 TiB object size | Free | unverified | developers.cloudflare.com/r2/pricing/ and /r2/platform/limits/ |
| Firebase Storage | None on Spark (not applicable) | unverified | Blaze: 100 GB/month downloads free in US regions | Yes (Blaze required) | firebase.google.com/docs/storage/web/start, firebase.google.com/pricing |
| Supabase Storage | 1 GB file storage; 5 GB egress | 50 MB per file | 5 GB free | unverified | supabase.com/pricing |
| Backblaze B2 | First 10 GB free; egress free up to 3x stored data | unverified | $0.01/GB over the free allowance | unverified | backblaze.com/cloud-storage/pricing |
| Student's own Google Drive (`drive.file` scope) | Student's own Drive quota | Drive limits | Not on our bill | No (student's account) | developers.google.com/drive/api/guides/api-specific-auth |

Notes:
- **Firebase Storage** is the one option that is not free to start: the official guide says the project must be on Blaze to use Cloud Storage.
- **`drive.file`** is listed as a non-sensitive scope, which "only require[s] basic OAuth App Verification". Whether an unverified test app needs verification is **unverified**. A public app must complete verification. A privacy policy and a verified domain are normally part of that, but that is **unverified** on these pages.
- **Abuse risk** applies to any option. Limit uploads to signed-in users, check size and type on the server (not only in the browser), and cap per-user totals. The App Check gap in `docs/SECURITY-CHECK.md` (finding 1: anyone can create guest accounts and write without limit) applies here too: an open upload endpoint lets anyone spend the quota.

## C. Server-side home for an AI key (Gemini)

- Gemini's official pricing page (aistudio.google.com/docs/pricing, read after a redirect from ai.google.dev) says the **free tier** content is "used to improve our products", and most free-tier models are marked "Yes". On the paid tier it is "No".
- The Gemini terms (aistudio.google.com/docs/terms, effective 23 March 2026) say unpaid services may be read by human reviewers.
- **Rule for testing:** use fake data only, never real students' notes, while on the free tier.
- Hosting: the key can live in a Cloudflare Worker secret (Worker runs count against the 100,000/day free limit) or in a Vercel function. Per-user daily limits and signed-in-only access must be enforced by the server, so the key never reaches the browser. The exact Vercel function limits are **unverified** here.

## Recommendation

1. **Push:** Cloudflare Worker cron. We already run a Worker, it stays off Firebase Blaze, and the Worker is in the repo. Confirm free cron availability on the Cloudflare pages above before building.
2. **Storage:** Cloudflare R2 if Derek accepts a third-party storage provider. It has the most generous free storage here and no egress charge. The card requirement is **unverified**.
3. **AI key:** the same Cloudflare Worker, with fake data only until the free tier's data use is settled.

## The one decision Derek must make

**Should student files be stored on a third-party service (Cloudflare R2), or should each student keep files in their own Google Drive (a Google verification step first)?**

Derek does the account sign-up and any card entry himself.
