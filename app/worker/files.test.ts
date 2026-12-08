import { describe, expect, it } from 'vitest';
import { AuthError, MAX_FILE_BYTES, MAX_FILES_PER_USER, MAX_TOTAL_BYTES_PER_USER, checkQuota, objectKey, spkiFromCertPem, verifyIdToken } from './files';

import { PROJECT_ID } from './files';
import { certPem, makeToken, NOW, spki, testKeys } from './testdata/tokens';

const b64url = (s: string) => Buffer.from(s).toString('base64url');

describe('spkiFromCertPem', () => {
  it('reads the public key out of the certificate', () => {
    expect(Buffer.from(spkiFromCertPem(certPem))).toEqual(spki);
  });
});

describe('verifyIdToken', () => {
  it('accepts a valid token and returns its uid', async () => {
    expect(await verifyIdToken(makeToken({}), await testKeys(), NOW)).toBe('user-a');
  });

  it.each([
    ['wrong project (aud)', { aud: 'other-project' }],
    ['wrong issuer', { iss: 'https://securetoken.google.com/other' }],
    ['expired', { exp: NOW - 1 }],
    ['issued in the future', { iat: NOW + 3600 }],
    ['empty subject', { sub: '' }],
    ['anonymous (guest) account', { firebase: { sign_in_provider: 'anonymous' } }]
  ])('rejects %s', async (_, claims) => {
    await expect(verifyIdToken(makeToken(claims), await testKeys(), NOW)).rejects.toBeInstanceOf(AuthError);
  });

  it('rejects a token whose payload was changed after signing', async () => {
    const [h, , s] = makeToken({}).split('.');
    const forged = b64url(JSON.stringify({ aud: PROJECT_ID, iss: `https://securetoken.google.com/${PROJECT_ID}`, sub: 'user-b', exp: NOW + 3600, iat: NOW - 10 }));
    await expect(verifyIdToken(`${h}.${forged}.${s}`, await testKeys(), NOW)).rejects.toBeInstanceOf(AuthError);
  });

  it('rejects an unknown key id and a non-RS256 algorithm', async () => {
    const keys = await testKeys();
    await expect(verifyIdToken(makeToken({}, { kid: 'nope' }), keys, NOW)).rejects.toBeInstanceOf(AuthError);
    await expect(verifyIdToken(makeToken({}, { alg: 'none' }), keys, NOW)).rejects.toBeInstanceOf(AuthError);
  });
});

describe('checkQuota and object keys', () => {
  it('blocks files over the size limit, over the count, and over the total', () => {
    expect(checkQuota({ count: 0, bytes: 0 }, MAX_FILE_BYTES + 1)).toMatch(/up to 10 MB/);
    expect(checkQuota({ count: MAX_FILES_PER_USER, bytes: 0 }, 1)).toMatch(/Remove one first/);
    expect(checkQuota({ count: 1, bytes: MAX_TOTAL_BYTES_PER_USER - 10 }, 11)).toMatch(/in total/);
    expect(checkQuota({ count: 1, bytes: 10 }, MAX_FILE_BYTES)).toBeNull();
  });

  it('puts every file under the owner uid', () => {
    expect(objectKey('user-a', 'f1')).toBe('users/user-a/f1');
  });
});
