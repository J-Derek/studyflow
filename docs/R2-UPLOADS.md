# Student file uploads on Cloudflare R2 (phase 1)

What this is: students can attach PDF, PNG, JPG, WebP or text files to a saved note. The files are stored in a Cloudflare R2 bucket and served only through the Worker (`worker/index.ts`), after a check that the request comes from the file's owner.

Limits (constants in `app/worker/files.ts`, enforced on the server, all in one place):

| Limit | Value |
|---|---|
| Size per file | 10 MB |
| Files per student | 40 |
| Total per student | 100 MB |
| ZIP-based Office files: entries / declared unpacked total | 2,000 / 200 MB |

File types are found by reading the file's bytes, not its name or the browser's type. The name must still end with the type's usual extension.

| Kind | How it is checked | Served as |
|---|---|---|
| PDF | `%PDF-` header | application/pdf |
| Word .docx, PowerPoint .pptx, Excel .xlsx | ZIP index must contain `word/document.xml`, `ppt/presentation.xml` or `xl/workbook.xml` | the Office type |
| Word .doc, PowerPoint .ppt, Excel .xls (older) | OLE2 header and the stream name (WordDocument, PowerPoint Document, Workbook) | the Office type |
| OpenDocument .odt, .odp, .ods | ZIP with a stored `mimetype` file naming the type | the ODF type |
| Text .txt, .md, .csv | valid UTF-8, no NUL bytes, not starting with `<` | text/plain |
| RTF | `{tf` header | application/rtf |
| Images PNG, JPG, WebP, GIF | file signature | the image type |

**Refused, with the reason shown to the student:**
- Macro-enabled Office files (.docm, .pptm, .xlsm) and any file containing a macro project (`vbaProject.bin`, `_VBA_PROJECT`, ODF Basic/Scripts folders).
- Password-protected files (ZIP encryption flag, or encryption streams in an OLE file). Detection is best effort: an older .doc encrypted with its own flag is **not** detected.
- Plain ZIP, RAR, 7z and GZIP archives, including ZIPs renamed as Office files.
- Programs (Windows, Linux, macOS signatures), scripts (`#!`), HTML, SVG and XML (they can run scripts).
- Empty, truncated, or damaged files, text that is not UTF-8 (old Excel CSV), and a file whose content does not match its extension.
- HEIC (iPhone photos) is **not** accepted in this phase: it needs its own decoding and Safari-only support; students can export as JPG.

Files are never opened or rendered by us. They are always downloaded as attachments with `X-Content-Type-Options: nosniff`, and the type sent is the one we detected, never the one the browser sent.

Free storage (checked 2026-12-05 against https://developers.cloudflare.com/r2/pricing/ and https://developers.cloudflare.com/r2/platform/limits/): 10 GB-month of Standard storage free per month, shared by all students; no egress charges; 5 GiB single-upload maximum (this app caps at 10 MB). Students at the full 100 MB quota would fill the free 10 GB with about 100 students. Realistic use is far lower, but the quota is a ceiling, not an average. Card requirement: not stated on the pricing page, so **unverified**.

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

Official pricing page, read 2026-12-05 (https://developers.cloudflare.com/r2/pricing/): free tier 10 GB-month storage (Standard), 1 million Class A and 10 million Class B operations per month, egress free. The same page does not state whether a card is needed for the free tier, so **card requirement: unverified**. Limits page, read 2026-12-05 (https://developers.cloudflare.com/r2/platform/limits/): single upload up to 5 GiB; this app caps files at 10 MB.

Per the same page: uploads and file lists are Class A operations, downloads and the existence check are Class B, and deletes are free. At 100 MB per student the free tier covers about 100 students at full quota; see the storage note above.

Known gaps, in order of priority:

- **Deleted notes leave files behind.** Deleting a note in the app does not yet delete its attachments. Those files still count against the student's quota and stay in the bucket. Fix before wider use.
- **Quota check is not atomic.** Two uploads at the same moment can both pass the total. Acceptable for now; a Durable Object would close it.
- **Guest accounts are refused by the server**, but guest sign-up itself is still unlimited (see `docs/SECURITY-CHECK.md`, finding 1). Enabling App Check (PR #26) would cut off scripted sign-ups.
- **Abuse by a signed-in student** is capped by the quota and size limits, not by rate limits. Cloudflare's own rate limiting rules can be added later if needed.

## Worker CPU limit (not yet verified)

Checking a 10 MB file means reading its index and, for older Office files, scanning the whole file. The Workers Free plan allows 10 ms of CPU per request. That may not be enough for the largest files. Test an upload of a 10 MB legacy .doc on the deployed Worker; if it fails with a CPU error, move to the Workers Paid plan (official limits: https://developers.cloudflare.com/workers/platform/pricing/, read 2026-12-04) or lower the limit.

## Legal pages

The privacy text must change before this ships. Files students upload are personal data that we store on Cloudflare. See the list in the PR body. This document does not rewrite the legal text.

## Deleting the bucket (if you stop using it)

The bucket must be empty first. Delete every file in it (in the dashboard, or with `wrangler r2 object delete`), then:

```powershell
npx wrangler@4.169.1 r2 bucket delete studyflow-uploads
```
