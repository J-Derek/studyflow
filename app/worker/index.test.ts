import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { type Env } from './index';
import { MAX_FILE_BYTES, MAX_FILES_PER_USER } from './files';
import { certPem, makeToken } from './testdata/tokens';
import { EXE, PNG, makeZip } from './testdata/fixtures';

const FIREBASE_ORIGIN = 'https://studyflow-app-8f038.firebaseapp.com';

// Fake R2 bucket: enough of the binding API for the handler.
function fakeBucket() {
  const store = new Map<string, { bytes: Uint8Array; customMetadata: Record<string, string>; contentType?: string }>();
  const meta = (key: string, v: { bytes: Uint8Array; customMetadata: Record<string, string>; contentType?: string }) => ({
    key,
    size: v.bytes.byteLength,
    customMetadata: v.customMetadata,
    httpMetadata: { contentType: v.contentType }
  });
  return {
    store,
    async put(key: string, value: Uint8Array, opts: { customMetadata: Record<string, string>; httpMetadata: { contentType: string } }) {
      const v = { bytes: value, customMetadata: opts.customMetadata, contentType: opts.httpMetadata.contentType };
      store.set(key, v);
      return meta(key, v);
    },
    async get(key: string) {
      const v = store.get(key);
      return v ? { ...meta(key, v), body: new Response(v.bytes as BodyInit).body } : null;
    },
    async head(key: string) {
      const v = store.get(key);
      return v ? meta(key, v) : null;
    },
    async delete(key: string) {
      store.delete(key);
    },
    async list({ prefix }: { prefix: string }) {
      return { objects: [...store].filter(([k]) => k.startsWith(prefix)).map(([k, v]) => meta(k, v)), truncated: false };
    }
  };
}

const env = (FILES = fakeBucket()) => ({ FILES, ASSETS: { fetch: vi.fn(async () => new Response('app')) } }) as unknown as Env & { FILES: ReturnType<typeof fakeBucket> };

const tokenFor = (uid: string, claims: Record<string, unknown> = {}) => makeToken({ sub: uid, iat: Math.floor(Date.now() / 1000) - 10, exp: Math.floor(Date.now() / 1000) + 3600, ...claims });

function stubCerts() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ k1: certPem }), { headers: { 'Cache-Control': 'max-age=3600' } }))
  );
}

const call = (e: Env, method: string, path: string, token: string | null, body?: Uint8Array | string, headers: Record<string, string> = {}) =>
  worker.fetch(
    new Request(`https://studyflow.example.workers.dev${path}`, {
      method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
      body: body as BodyInit | undefined
    }),
    e
  );

afterEach(() => vi.unstubAllGlobals());

describe('sign-in helper proxy', () => {
  it('forwards the path and query to Firebase, does not follow redirects, and frames only for this app', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 302, headers: { Location: 'https://example.test/next' } }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await worker.fetch(new Request('https://studyflow.example.workers.dev/__/auth/handler?state=abc'), env());

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [target, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(target).toBe(`${FIREBASE_ORIGIN}/__/auth/handler?state=abc`);
    expect(init.redirect).toBe('manual');
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe('https://example.test/next');
    expect(res.headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
  });
});

describe('file API', () => {
  it('lets a student upload, list, download and delete only their own files', async () => {
    stubCerts();
    const e = env();
    const up = await call(e, 'POST', '/files?noteId=note1', tokenFor('user-a'), PNG, { 'X-File-Name': encodeURIComponent('my notes.png') });
    expect(up.status).toBe(201);
    const { id, size, type } = (await up.json()) as { id: string; size: number; type: string };
    expect([size, type]).toEqual([PNG.byteLength, 'image/png']);

    // Word files are served with their own fixed type, and as attachments.
    const word = makeZip([{ name: 'word/document.xml', data: '<d/>' }]);
    const docUp = (await call(e, 'POST', '/files?noteId=note2', tokenFor('user-a'), word, { 'X-File-Name': 'essay.docx' })).status;
    expect(docUp).toBe(201);

    const list = (await (await call(e, 'GET', '/files?noteId=note1', tokenFor('user-a'))).json()) as { files: { id: string }[] };
    expect(list.files.map((f) => f.id)).toEqual([id]);

    const got = await call(e, 'GET', `/files/${id}`, tokenFor('user-a'));
    expect(got.status).toBe(200);
    expect(got.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(got.headers.get('Content-Disposition')).toContain('attachment');
    expect(new Uint8Array(await got.arrayBuffer())).toEqual(PNG);

    // Another student cannot see, download or delete the file.
    expect((await call(e, 'GET', `/files/${id}`, tokenFor('user-b'))).status).toBe(404);
    expect((await call(e, 'DELETE', `/files/${id}`, tokenFor('user-b'))).status).toBe(404);
    expect((await call(e, 'GET', '/files?noteId=note1', tokenFor('user-b'))).status).toBe(200);

    expect((await call(e, 'DELETE', `/files/${id}`, tokenFor('user-a'))).status).toBe(204);
    expect((await call(e, 'GET', `/files/${id}`, tokenFor('user-a'))).status).toBe(404);
  });

  it('refuses requests without a valid signed-in token, including guests', async () => {
    stubCerts();
    expect((await call(env(), 'GET', '/files?noteId=note1', null)).status).toBe(401);
    expect((await call(env(), 'GET', '/files?noteId=note1', 'not.a.token')).status).toBe(401);
    expect((await call(env(), 'POST', '/files?noteId=note1', tokenFor('guest', { firebase: { sign_in_provider: 'anonymous' } }), PNG)).status).toBe(401);
  });

  it('rejects oversized files, disallowed types, and a full file count', async () => {
    stubCerts();
    const e = env();
    const big = new Uint8Array(MAX_FILE_BYTES + 1);
    big.set(PNG.subarray(0, 8));
    expect((await call(e, 'POST', '/files?noteId=note1', tokenFor('user-a'), big, { 'X-File-Name': 'big.png' })).status).toBe(413);

    const exe = Uint8Array.from([0x4d, 0x5a, 0x90, 0x00]); // MZ header: a program, not an allowed type
    const denied = await call(e, 'POST', '/files?noteId=note1', tokenFor('user-a'), EXE, { 'X-File-Name': 'essay.docx' });
    expect(denied.status).toBe(415);
    expect(((await denied.json()) as { error: string }).error).toMatch(/Programs cannot be attached/);

    for (let i = 0; i < MAX_FILES_PER_USER; i++) {
      expect((await call(e, 'POST', '/files?noteId=note1', tokenFor('user-a'), PNG, { 'X-File-Name': 'pic.png' })).status).toBe(201);
    }
    expect((await call(e, 'POST', '/files?noteId=note1', tokenFor('user-a'), PNG, { 'X-File-Name': 'pic.png' })).status).toBe(413);
  });
});
