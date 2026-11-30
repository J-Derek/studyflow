// Passes the Firebase sign-in helper paths on to Firebase, the same job the rewrites do in app/vercel.json.
// Only the paths listed in run_worker_first in wrangler.jsonc reach this code.
const FIREBASE_ORIGIN = 'https://studyflow-app-8f038.firebaseapp.com';

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const headers = new Headers(request.headers);
    headers.delete('host');
    // Redirects go back to the browser unchanged, so the sign-in page sees the redirect it expects.
    const upstream = await fetch(FIREBASE_ORIGIN + url.pathname + url.search, {
      method: request.method,
      headers,
      body: request.body,
      redirect: 'manual'
    });
    const response = new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: upstream.headers
    });
    // Same as the /__/auth/(.*) header in app/vercel.json: sign-in may be framed by this app only.
    if (url.pathname.startsWith('/__/auth/')) response.headers.set('X-Frame-Options', 'SAMEORIGIN');
    return response;
  }
};
