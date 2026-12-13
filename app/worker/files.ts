// Pure helpers for the file upload API: limits, quota, and Firebase ID token checks. File types live in fileTypes.ts.

// All upload limits in one place. Free R2 storage is shared by every student (10 GB-month, see docs/R2-UPLOADS.md).
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_FILES_PER_USER = 40;
export const MAX_TOTAL_BYTES_PER_USER = 100 * 1024 * 1024;
export const MAX_ZIP_ENTRIES = 2000; // Word, PowerPoint and Excel files are ZIPs; this caps the index we read.
export const MAX_ZIP_UNCOMPRESSED = 200 * 1024 * 1024; // Declared unpacked total we accept, against zip bombs.
export const PROJECT_ID = 'studyflow-app-8f038';
export const FIREBASE_CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const CLOCK_SKEW_SECONDS = 300;

export function checkQuota(used: { count: number; bytes: number }, newSize: number): string | null {
  if (newSize > MAX_FILE_BYTES) return `Each file can be up to ${MAX_FILE_BYTES / 1024 / 1024} MB.`;
  if (used.count >= MAX_FILES_PER_USER) return `You can keep up to ${MAX_FILES_PER_USER} files. Remove one first.`;
  if (used.bytes + newSize > MAX_TOTAL_BYTES_PER_USER) {
    return `Your files can take up to ${MAX_TOTAL_BYTES_PER_USER / 1024 / 1024} MB in total. Remove some first.`;
  }
  return null;
}

export class AuthError extends Error {}

const b64urlToBytes = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

// Reads the DER-encoded public key out of a PEM X.509 certificate (no X.509 library in Workers).
export function spkiFromCertPem(pem: string): ArrayBuffer {
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), (c) => c.charCodeAt(0));
  const tlv = (off: number) => {
    let len = der[off + 1];
    let hdr = 2;
    if (len & 0x80) {
      const n = len & 0x7f;
      len = 0;
      for (let i = 0; i < n; i++) len = len * 256 + der[off + 2 + i];
      hdr = 2 + n;
    }
    return { start: off, body: off + hdr, end: off + hdr + len };
  };
  const cert = tlv(0);
  const tbs = tlv(cert.body);
  let p = tbs.body;
  if (der[p] === 0xa0) p = tlv(p).end; // optional [0] version
  for (let i = 0; i < 5; i++) p = tlv(p).end; // serial, sig alg, issuer, validity, subject
  const spki = tlv(p);
  return der.slice(spki.start, spki.end).buffer;
}

let certCache: { until: number; keys: Record<string, CryptoKey> } | null = null;

// Google's public keys for Firebase ID tokens, cached for the max-age Google sends.
export async function firebaseKeys(fetchFn: typeof fetch = fetch, now = Date.now()): Promise<Record<string, CryptoKey>> {
  if (certCache && certCache.until > now) return certCache.keys;
  const res = await fetchFn(FIREBASE_CERTS_URL);
  if (!res.ok) throw new AuthError('Could not load sign-in keys. Try again.');
  const pems = (await res.json()) as Record<string, string>;
  const keys: Record<string, CryptoKey> = {};
  for (const [kid, pem] of Object.entries(pems)) {
    keys[kid] = await crypto.subtle.importKey('spki', spkiFromCertPem(pem), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  }
  const maxAge = /max-age=(\d+)/.exec(res.headers.get('Cache-Control') ?? '');
  certCache = { until: now + (maxAge ? Number(maxAge[1]) : 300) * 1000, keys };
  return keys;
}

// Checks a Firebase ID token and returns the user's uid. Never trusts a uid sent by the client.
export async function verifyIdToken(
  token: string,
  keys: Record<string, CryptoKey>,
  nowSec = Math.floor(Date.now() / 1000),
  projectId = PROJECT_ID
): Promise<string> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new AuthError('Sign in again to use files.');
  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0]))) as { alg?: string; kid?: string };
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1]))) as Record<string, unknown> & {
    firebase?: { sign_in_provider?: string };
  };
  const key = header.kid ? keys[header.kid] : undefined;
  if (header.alg !== 'RS256' || !key) throw new AuthError('Sign in again to use files.');
  const ok = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    b64urlToBytes(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
  );
  if (!ok) throw new AuthError('Sign in again to use files.');
  const sub = payload.sub;
  if (payload.aud !== projectId || payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new AuthError('Sign in again to use files.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) throw new AuthError('Sign in again to use files.');
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + CLOCK_SKEW_SECONDS) throw new AuthError('Sign in again to use files.');
  if (typeof sub !== 'string' || sub.length === 0 || sub.length > 128) throw new AuthError('Sign in again to use files.');
  // Guest accounts can be created without limit, so files are for signed-in students only.
  if (payload.firebase?.sign_in_provider === 'anonymous') throw new AuthError('Sign in with Google to use files.');
  return sub;
}

export const objectKey = (uid: string, id: string) => `users/${uid}/${id}`;

// Reads the body but stops as soon as it passes the size limit, so a huge upload is never fully buffered.
export async function readLimited(stream: ReadableStream | null, max: number): Promise<Uint8Array | null> {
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
