import { AuthError, MAX_FILE_BYTES, checkQuota, firebaseKeys, objectKey, verifyIdToken } from './files';
import { KINDS, detectKind, type Kind } from './fileTypes';

// Passes the Firebase sign-in helper paths on to Firebase, the same job the rewrites do in app/vercel.json.
const FIREBASE_ORIGIN = 'https://studyflow-app-8f038.firebaseapp.com';
// Only the app's own origins may call the file API from a browser.
const APP_ORIGINS = ['https://app-beta-lilac-23.vercel.app', 'http://localhost:5173'];

// Minimal shape of the bindings this Worker uses (the R2 bucket and the static assets).
interface R2ObjectLike {
  key: string;
  size: number;
  customMetadata?: Record<string, string>;
  httpMetadata?: { contentType?: string };
  body?: ReadableStream;
}
export interface Env {
  FILES: {
    put(key: string, value: ReadableStream | ArrayBuffer | ArrayBufferView, opts: object): Promise<R2ObjectLike>;
    get(key: string): Promise<R2ObjectLike | null>;
    head(key: string): Promise<R2ObjectLike | null>;
    delete(key: string): Promise<void>;
    list(opts: object): Promise<{ objects: R2ObjectLike[]; truncated: boolean; cursor?: string }>;
  };
  ASSETS: { fetch(request: Request): Promise<Response> };
}

const decodeName = (raw: string | null) => {
  try {
    return decodeURIComponent(raw ?? 'file');
  } catch {
    return 'file';
  }
};

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...extra } });

const corsFor = (request: Request): Record<string, string> => {
  const origin = request.headers.get('Origin') ?? '';
  return APP_ORIGINS.includes(origin)
    ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }
    : { Vary: 'Origin' };
};

// Reads the body but stops as soon as it passes the size limit, so a huge upload is never fully buffered.
async function readLimited(stream: ReadableStream | null, max: number): Promise<Uint8Array | null> {
  if (!stream) return new Uint8Array(0);
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}

async function listUserFiles(env: Env, uid: string): Promise<R2ObjectLike[]> {
  const prefix = `users/${uid}/`;
  const found: R2ObjectLike[] = [];
  let cursor: string | undefined;
  do {
    const page = await env.FILES.list({ prefix, include: ['customMetadata'], cursor, limit: 1000 });
    found.push(...page.objects);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return found;
}

const summary = (o: R2ObjectLike) => ({
  id: o.key.split('/').pop(),
  name: o.customMetadata?.name ?? 'file',
  size: o.size,
  type: KINDS[o.customMetadata?.kind as Kind]?.type ?? 'application/octet-stream',
  noteId: o.customMetadata?.noteId ?? ''
});

// Note ids come from the app: keep them to the characters Firestore ids use.
const NOTE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const FILE_ID = /^[0-9a-f-]{36}$/;

async function handleFiles(request: Request, env: Env): Promise<Response> {
  const cors = corsFor(request);
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { ...cors, 'Access-Control-Allow-Methods': 'GET, POST, DELETE', 'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-File-Name', 'Access-Control-Max-Age': '600' }
    });
  }
  const url = new URL(request.url);
  const fail = (message: string, status: number) => json({ error: message }, status, cors);

  const auth = request.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return fail('Sign in to use files.', 401);
  let uid: string;
  try {
    uid = await verifyIdToken(auth.slice(7), await firebaseKeys());
  } catch (err) {
    return fail(err instanceof AuthError ? err.message : 'Sign in again to use files.', 401);
  }

  const id = url.pathname === '/files' ? null : url.pathname.slice('/files/'.length);

  if (!id && request.method === 'GET') {
    const noteId = url.searchParams.get('noteId') ?? '';
    if (!NOTE_ID.test(noteId)) return fail('Pick a note first.', 400);
    const files = (await listUserFiles(env, uid)).filter((o) => o.customMetadata?.noteId === noteId);
    return json({ files: files.map(summary) }, 200, cors);
  }

  if (!id && request.method === 'POST') {
    const noteId = url.searchParams.get('noteId') ?? '';
    if (!NOTE_ID.test(noteId)) return fail('Pick a note first.', 400);
    const declared = Number(request.headers.get('Content-Length') ?? '0');
    if (declared > MAX_FILE_BYTES) return fail(`Each file can be up to ${MAX_FILE_BYTES / 1024 / 1024} MB.`, 413);
    const bytes = await readLimited(request.body, MAX_FILE_BYTES);
    if (bytes === null) return fail(`Each file can be up to ${MAX_FILE_BYTES / 1024 / 1024} MB.`, 413);
    const found = detectKind(bytes, decodeName(request.headers.get('X-File-Name')));
    if ('error' in found) return fail(found.error, 415);
    const kind: Kind = found.kind;
    const existing = await listUserFiles(env, uid);
    const used = { count: existing.length, bytes: existing.reduce((sum, o) => sum + o.size, 0) };
    const quotaError = checkQuota(used, bytes.byteLength);
    if (quotaError) return fail(quotaError, 413);
    // shortcut: check and write are not atomic, so two uploads at once can pass the quota together; fine for a student's own files, tighten with a Durable Object if abused.
    const fileId = crypto.randomUUID();
    const name = decodeName(request.headers.get('X-File-Name')).replace(/[\\/\r\n"]/g, '_').slice(0, 120) || 'file';
    await env.FILES.put(objectKey(uid, fileId), bytes, {
      httpMetadata: { contentType: KINDS[kind].type },
      customMetadata: { name, noteId, kind }
    });
    return json({ id: fileId, name, size: bytes.byteLength, type: KINDS[kind].type, noteId }, 201, cors);
  }

  if (id && !FILE_ID.test(id)) return fail('File not found.', 404);

  if (id && request.method === 'GET') {
    const obj = await env.FILES.get(objectKey(uid, id));
    if (!obj?.body) return fail('File not found.', 404);
    const headers = new Headers(cors);
    // Fixed type for the kind we detected at upload, never the type the client sent.
    headers.set('Content-Type', KINDS[obj.customMetadata?.kind as Kind]?.type ?? 'application/octet-stream');
    headers.set('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(obj.customMetadata?.name ?? 'file')}`);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Cache-Control', 'private, no-store');
    return new Response(obj.body, { headers });
  }

  if (id && request.method === 'DELETE') {
    const key = objectKey(uid, id);
    if (!(await env.FILES.head(key))) return fail('File not found.', 404);
    await env.FILES.delete(key);
    return new Response(null, { status: 204, headers: cors });
  }

  return fail('Not supported.', 405);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/files' || url.pathname.startsWith('/files/')) return handleFiles(request, env);
    if (!url.pathname.startsWith('/__/')) return env.ASSETS.fetch(request);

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
