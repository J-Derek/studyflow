import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { type Env } from './index';
import { KAI_GLOBAL_DAILY, KAI_USER_DAILY, cleanClasses } from './kai';
import { certPem, makeToken } from './testdata/tokens';

const PHOTO = '/9j/AAAA';
const model = { candidates: [{ content: { parts: [{ text: JSON.stringify({ classes: [{ title: 'HCI', course: 'ACS 441', day: 'Monday', start: '08:00', end: '10:00', room: 'LH 2' }] }) }] } }] };

function setup(extra: Partial<Env> = {}, answer: () => Response = () => new Response(JSON.stringify(model))) {
  const store = new Set<string>();
  const env = {
    GEMINI_API_KEY: 'test-key',
    FILES: {
      put: async (k: string) => void store.add(k),
      delete: async (k: string) => void store.delete(k),
      list: async ({ prefix }: { prefix: string }) => ({ objects: [...store].filter((k) => k.startsWith(prefix)).map((key) => ({ key, size: 0 })), truncated: false })
    },
    ...extra
  } as unknown as Env;
  const modelCalls = vi.fn(answer);
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    url.includes('generativelanguage') ? modelCalls() : new Response(JSON.stringify({ k1: certPem }), { headers: { 'Cache-Control': 'max-age=3600' } })
  ));
  return { env, store, modelCalls };
}

const scan = (env: Env, uid = 'u1', body = PHOTO, claims: Record<string, unknown> = {}) => {
  const now = Math.floor(Date.now() / 1000);
  return worker.fetch(
    new Request('https://w.example/kai/timetable', { method: 'POST', headers: { Authorization: `Bearer ${makeToken({ sub: uid, iat: now - 10, exp: now + 3600, ...claims })}` }, body }),
    env
  );
};

afterEach(() => vi.unstubAllGlobals());

describe('Kai timetable scan', () => {
  it('returns cleaned classes to a signed-in student', async () => {
    const { env } = setup();
    const res = await scan(env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ classes: [{ title: 'HCI', course: 'ACS 441', day: 1, start: '08:00', end: '10:00', location: 'LH 2' }] });
  });

  it('refuses guests, the kill switch, a missing key and non-image files without calling the model', async () => {
    for (const [extra, body, claims, status] of [
      [{}, PHOTO, { firebase: { sign_in_provider: 'anonymous' } }, 401],
      [{ KAI_DISABLED: '1' }, PHOTO, {}, 503],
      [{ GEMINI_API_KEY: undefined }, PHOTO, {}, 503],
      [{}, 'TVqQAAMAAAA=', {}, 415]
    ] as const) {
      const { env, modelCalls, store } = setup(extra);
      expect((await scan(env, 'u1', body, claims)).status).toBe(status);
      expect(modelCalls).not.toHaveBeenCalled();
      expect(store.size).toBe(0);
    }
  });

  it('holds each student and everyone together to the daily caps', async () => {
    const { env, modelCalls } = setup();
    for (let i = 0; i < KAI_USER_DAILY; i++) expect((await scan(env)).status).toBe(200);
    expect((await scan(env)).status).toBe(429);
    let n = 0;
    for (let i = KAI_USER_DAILY; i < KAI_GLOBAL_DAILY; i++) expect((await scan(env, `s${n++}`)).status).toBe(200);
    expect((await scan(env, 'late')).status).toBe(429);
    expect(modelCalls).toHaveBeenCalledTimes(KAI_GLOBAL_DAILY);
  });

  it('gives a calm error and does not retry when the model fails', async () => {
    const { env, modelCalls } = setup({}, () => new Response('nope', { status: 500 }));
    expect((await scan(env)).status).toBe(502);
    expect(modelCalls).toHaveBeenCalledTimes(1);
  });

  it('drops anything the model was not asked for and blanks unsure values', () => {
    expect(cleanClasses({ classes: [{ title: 'X', day: 'Funday', start: '8am', end: '25:00', extra: 1 }] })).toEqual([
      { title: 'X', course: '', day: null, start: '', end: '', location: '' }
    ]);
    expect(cleanClasses('junk')).toEqual([]);
  });
});
