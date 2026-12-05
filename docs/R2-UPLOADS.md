# Student file uploads on Cloudflare R2 (phase 1)

What this is: students can attach PDF, PNG, JPG, WebP or text files to a saved note. The files are stored in a Cloudflare R2 bucket and served only through the Worker (`worker/index.ts`), after a check that the request comes from the file's owner.

Limits (constants in `app/worker/files.ts`, enforced on the server):

| Limit | Value |
|---|---|
| Size per file | 5 MB |
| Files per student | 25 |
| Total per student | 50 MB |
| Types | PDF, PNG, JPG, WebP, plain text (checked by the file's first bytes, not its name or type header) |
| Who | Signed-in Google students only. Guest accounts are refused. |

Nothing is public. Files are not in shared note links.

## Derek: what you do by hand

Run these in PowerShell, in the `app` folder of your copy (the same folder as in `docs/CLOUDFLARE.md`). Do not paste any keys or tokens into chat.

1. Log in to Cloudflare (once):

   ```powershell
   npx wrangler@4.169.1 login
   ```

2. Create the bucket. The name must match `bucket_name` in `app/wrangler.jsonc`:

   ```powershell
   npx wrangler@4.169.1 r2 bucket create studyflow-uploads
   ```

   Check it exists:

   ```powershell
   npx wrangler@4.169.1 r2 bucket list
   ```

   Or in the dashboard: **R2 object storage**, then **Create bucket**, name `studyflow-uploads`, location default.

3. Deploy the Worker (it reads the bucket binding `FILES` from `wrangler.jsonc`):

   ```powershell
   npx wrangler@4.169.1 deploy
   ```

   The output shows the Worker URL, for example `https://studyflow.<your-subdomain>.workers.dev`.

4. Tell the app where the Worker is. Add this variable to the **Vercel** project (Settings, Environment Variables) for the production build, and set it in your PowerShell before `npm run build` for the copy:

   ```powershell
   $env:VITE_FILES_API_URL = "https://studyflow.<your-subdomain>.workers.dev"
   ```

   Without this variable the attach control stays hidden, so nothing breaks.

5. Do **not** make the bucket public. Do not add a public access domain or `r2.dev` URL for it.

Nothing else needs a secret: the Worker checks sign-in with Google's public keys, so there is no password or key to store.

## Cost and abuse notes

Official pricing page, read 2026-12-05 (https://developers.cloudflare.com/r2/pricing/): free tier 10 GB-month storage (Standard), 1 million Class A and 10 million Class B operations per month, egress free. The same page does not state whether a card is needed for the free tier, so **card requirement: unverified**. Limits page, read 2026-12-05 (https://developers.cloudflare.com/r2/platform/limits/): single upload up to 5 GiB; this app caps files at 5 MB.

Per the same page: uploads and file lists are Class A operations, downloads and the existence check are Class B, and deletes are free. At 50 MB per student this stays far inside the free tier for a small class, but the number of students is the real limit.

Known gaps, in order of priority:

- **Deleted notes leave files behind.** Deleting a note in the app does not yet delete its attachments. Those files still count against the student's quota and stay in the bucket. Fix before wider use.
- **Quota check is not atomic.** Two uploads at the same moment can both pass the total. Acceptable for now; a Durable Object would close it.
- **Guest accounts are refused by the server**, but guest sign-up itself is still unlimited (see `docs/SECURITY-CHECK.md`, finding 1). Enabling App Check (PR #26) would cut off scripted sign-ups.
- **Abuse by a signed-in student** is capped by the quota and size limits, not by rate limits. Cloudflare's own rate limiting rules can be added later if needed.

## Legal pages

The privacy text must change before this ships. Files students upload are personal data that we store on Cloudflare. See the list in the PR body. This document does not rewrite the legal text.

## Deleting the bucket (if you stop using it)

The bucket must be empty first. Delete every file in it (in the dashboard, or with `wrangler r2 object delete`), then:

```powershell
npx wrangler@4.169.1 r2 bucket delete studyflow-uploads
```
