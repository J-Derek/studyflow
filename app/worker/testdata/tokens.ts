import { createSign, generateKeyPairSync } from 'node:crypto';
import { PROJECT_ID } from '../files';

// Test-only signing key, made fresh on each run and never saved. Tokens are signed with it.
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
export const NOW = 1_800_000_000;

const b64url = (input: string | Buffer) => Buffer.from(input).toString('base64url');

// Minimal DER encoding, enough to wrap the public key in a certificate shape the Worker reads.
const len = (n: number) => (n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 0xff]);
const tlv = (tag: number, body: Buffer) => Buffer.concat([Buffer.from([tag, ...len(body.length)]), body]);
const seq = (...parts: Buffer[]) => tlv(0x30, Buffer.concat(parts));

export const spki = publicKey.export({ type: 'spki', format: 'der' });
const tbs = seq(
  tlv(0xa0, tlv(0x02, Buffer.from([2]))), // version
  tlv(0x02, Buffer.from([1])), // serial
  seq(), // signature algorithm (not checked)
  seq(), // issuer
  seq(), // validity
  seq(), // subject
  spki
);
const cert = seq(tbs, seq(), tlv(0x03, Buffer.from([0, 0])));
export const certPem = `-----BEGIN CERTIFICATE-----
${cert.toString('base64')}
-----END CERTIFICATE-----`;

export function makeToken(claims: Record<string, unknown>, opts: { kid?: string; alg?: string } = {}) {
  const header = b64url(JSON.stringify({ alg: opts.alg ?? 'RS256', kid: opts.kid ?? 'k1' }));
  const payload = b64url(
    JSON.stringify({
      aud: PROJECT_ID,
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      sub: 'user-a',
      iat: NOW - 10,
      exp: NOW + 3600,
      auth_time: NOW - 10,
      firebase: { sign_in_provider: 'google.com' },
      ...claims
    })
  );
  const sig = createSign('RSA-SHA256').update(`${header}.${payload}`).sign(privateKey).toString('base64url');
  return `${header}.${payload}.${sig}`;
}

export async function testKeys(): Promise<Record<string, CryptoKey>> {
  return { k1: await crypto.subtle.importKey('spki', spki, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']) };
}
