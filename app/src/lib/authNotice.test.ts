import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUTH_NOTICE_EVENT, postAuthNotice, takePendingAuthNotice } from './authNotice';

describe('auth notice', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('takePendingAuthNotice returns null when nothing was posted', () => {
    takePendingAuthNotice();
    expect(takePendingAuthNotice()).toBeNull();
  });

  it('returns the posted message once, then null', () => {
    takePendingAuthNotice();
    postAuthNotice('hello');
    expect(takePendingAuthNotice()).toBe('hello');
    expect(takePendingAuthNotice()).toBeNull();
  });

  it('a second post replaces an unshown first one', () => {
    takePendingAuthNotice();
    postAuthNotice('one');
    postAuthNotice('two');
    expect(takePendingAuthNotice()).toBe('two');
  });

  it('dispatches an auth-notice event when window exists', () => {
    takePendingAuthNotice();
    const dispatchEvent = vi.fn();
    vi.stubGlobal(
      'CustomEvent',
      class {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      }
    );
    vi.stubGlobal('window', { dispatchEvent });
    postAuthNotice('hi');
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    expect(dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: AUTH_NOTICE_EVENT, detail: 'hi' })
    );
  });

  it('does not throw and still remembers the message when there is no window', () => {
    takePendingAuthNotice();
    expect(typeof window).toBe('undefined');
    expect(() => postAuthNotice('x')).not.toThrow();
    expect(takePendingAuthNotice()).toBe('x');
  });
});
