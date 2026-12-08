# A second copy of StudyFlow on Cloudflare (beginner guide)

This guide puts a **second copy** of StudyFlow on Cloudflare's free `workers.dev` address. It is for learning how Cloudflare deploys a site. **Vercel stays the real site.** Nothing here changes the Vercel site.

You will do three things:

1. Deploy the copy once from your computer.
2. Tell Firebase and Google that the new address is allowed to sign people in.
3. Test it, then optionally connect GitHub so it updates by itself.

Every command below is for **Windows PowerShell**. Run each one on its own line. Replace the placeholders in `<angle brackets>` with your own values.

## Before you start

- You need Node.js installed (the same version the project already uses).
- You need a Cloudflare account (free). Sign up at `dash.cloudflare.com`.
- Nothing needs to be installed globally. The commands below use `npx`, which downloads the Cloudflare tool (called Wrangler) only when it is needed. The version is pinned to `4.169.1` so the commands keep working. Wrangler is not added to the project.

## Step 1: open the app folder

Open PowerShell and go to the `app` folder of your StudyFlow copy:

```powershell
cd "<path to your studyflow folder>\app"
```

## Step 2: install the project's packages

```powershell
npm ci
```

## Step 3: log in to Cloudflare

This opens a browser window. Log in and click **Allow**. Only you do this step; the login stays on your computer.

```powershell
npx wrangler@4.169.1 login
```

## Step 4: find your workers.dev address

Your address has this shape: `studyflow.<your-subdomain>.workers.dev`.

To find `<your-subdomain>`, open `dash.cloudflare.com`, then **Workers & Pages**. Look for the text `workers.dev` on that page; it shows your subdomain. (The layout changes from time to time, so if you cannot see it, search the page for `workers.dev`.) If you have never used Workers, Cloudflare asks you to choose one the first time you deploy; pick something short and write it down.

Write the full address down. The rest of this guide calls it `studyflow.<your-subdomain>.workers.dev`.

## Step 5: tell the build to use the new address for sign-in

Sign-in on the copy has to go through the new address, so the build needs it. This line only lasts for this PowerShell window:

```powershell
$env:VITE_FIREBASE_AUTH_DOMAIN = "studyflow.<your-subdomain>.workers.dev"
```

Use the exact address with no `https://` and no slash at the end.

## Step 6: build the app

```powershell
npm run build
```

It should finish with a line that starts with `built in`. The result goes in the `dist` folder.

## Step 7: deploy

```powershell
npx wrangler@4.169.1 deploy
```

When it finishes, it prints the address of your copy. It should match the address from Step 4. Keep this PowerShell window open for the next step, or repeat Step 5 before any later deploy. Vercel is not affected, because Vercel builds without this setting.

## Step 8: allow the new address in Firebase

1. Open the Firebase console at `console.firebase.google.com` and choose the project **studyflow-app-8f038**.
2. In the left menu, click **Build**, then **Authentication**.
3. Click the **Settings** tab, then **Authorized domains**.
4. Click **Add domain**, type `studyflow.<your-subdomain>.workers.dev`, and click **Add**.

## Step 9: allow the new address in Google sign-in

Firebase creates a Google sign-in client for you. You add the new address to it.

1. Open the Google Cloud console at `console.cloud.google.com`. Choose the project **studyflow-app-8f038**.
2. In the left menu, go to **APIs & Services**, then **Credentials**.
3. Under **OAuth 2.0 Client IDs**, click the **Web client** that Firebase created (its name usually says it was created automatically).
4. Under **Authorized JavaScript origins**, click **Add URI** and type `https://studyflow.<your-subdomain>.workers.dev`.
5. Under **Authorized redirect URIs**, click **Add URI** and type `https://studyflow.<your-subdomain>.workers.dev/__/auth/handler`.
6. Click **Save**.

Google can take a few minutes to apply the change. If sign-in fails at first, wait five minutes and try again.

## Step 10: limit the Firebase API key to known websites

The Firebase key is public (it is in the app's code), so Google lets you limit which websites may use it. Do this carefully, because a wrong list stops sign-in on every site.

1. In the Google Cloud console, go to **APIs & Services**, then **Credentials**.
2. Click the **API key** named **Browser key (auto created by Firebase)**. If you cannot find that name, use the key whose value starts with `AIzaSyCXhl`.
3. Under **Application restrictions**, choose **Websites**. If it is already set to **Websites**, keep the existing entries.
4. Make sure the list contains all of these. Add any that are missing:
   - `https://studyflow.<your-subdomain>.workers.dev/*`
   - your Vercel address, with `/*` at the end (for example `https://<your-vercel-app>.vercel.app/*`)
   - `http://localhost:5173/*` (only if you run the app on your computer)
5. Click **Save**.

Do not remove the Vercel entry. If you do, the real site stops working.

## Step 11: test the copy

Check these five things in a normal browser window. Ideally, first try them on Vercel to confirm they work there.

1. Open `https://studyflow.<your-subdomain>.workers.dev`. The StudyFlow start page loads with no blank screen.
2. Refresh the page while on a deeper page such as `/calendar` (or any page you can reach from the menu). It still loads, not a Cloudflare error page.
3. Click the Google sign-in button. You can choose an account, you come back to StudyFlow, and you are signed in.
4. Sign out, then sign in again. Your data comes back.
5. Open the browser developer tools (press `F12`), then the **Console** tab. There should be no red errors about the auth domain, a blocked redirect, or an API key. Also open `https://studyflow.<your-subdomain>.workers.dev/__/auth/handler` in a new tab. It should show a page, not a "not found" message.

Your data is kept separately for each address. A guest account or offline data on the copy will not appear on Vercel, and the other way round.

## Optional: deploy automatically from GitHub

Once the copy works, Cloudflare can redeploy it every time the code changes on GitHub. This uses **Workers Builds**.

1. In the Cloudflare dashboard, open **Workers & Pages**, then choose the **studyflow** worker.
2. Open **Settings**, then **Builds**, then **Connect**. Choose the GitHub repository `J-Derek/studyflow`.
3. Set **Root directory** to `app`.
4. Set **Build command** to `npm run build`.
5. Set **Deploy command** to `npx wrangler@4.169.1 deploy`.
6. Under **Environment variables** for builds, add `VITE_FIREBASE_AUTH_DOMAIN` with the value `studyflow.<your-subdomain>.workers.dev`.
7. Save. The next push to `main` deploys the copy.

Vercel also deploys every push to `main`, so both copies update together.

## How to delete the copy

Deleting the copy does not touch Vercel.

1. Run this in PowerShell, from the `app` folder, and confirm when Wrangler asks:

   ```powershell
   npx wrangler@4.169.1 delete --name studyflow
   ```

2. In the Firebase console (Authentication, Settings, Authorized domains), remove `studyflow.<your-subdomain>.workers.dev`.
3. In the Google Cloud console, remove that address from the OAuth client's JavaScript origins and redirect URIs, and from the API key's website list.

## How much it costs

Cloudflare's free plan lets a Worker run 100,000 times a day. Loading the app's files from the copy does not count as a Worker run. Only the sign-in helper paths (`/__/auth/...` and `/__/firebase/...`) run the Worker.
