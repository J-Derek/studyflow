import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './index';

const FIREBASE_ORIGIN = 'https://studyflow-app-8f038.firebaseapp.com';

afterEach(() => vi.unstubAllGlobals());

describe('sign-in helper proxy', () => {
  it('forwards the path and query to Firebase, does not follow redirects, and frames only for this app', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 302, headers: { Location: 'https://example.test/next' } }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await worker.fetch(new Request('https://studyflow.example.workers.dev/__/auth/handler?state=abc'));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [target, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(target).toBe(`${FIREBASE_ORIGIN}/__/auth/handler?state=abc`);
    expect(init.redirect).toBe('manual');
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe('https://example.test/next');
    expect(res.headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
  });
});
