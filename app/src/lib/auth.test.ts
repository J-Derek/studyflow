import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  signOut: vi.fn(async () => undefined),
  reauth: vi.fn(async () => undefined),
  pending: vi.fn(async () => undefined),
  confirm: vi.fn(async () => false),
  deleteData: vi.fn(async () => undefined),
  auth: { currentUser: { uid: 'u', isAnonymous: false } }
}));

vi.mock('firebase/auth', () => ({ signOut: m.signOut, reauthenticateWithPopup: m.reauth, deleteUser: vi.fn(), browserPopupRedirectResolver: {}, GoogleAuthProvider: class {} }));
vi.mock('firebase/firestore', () => ({ waitForPendingWrites: m.pending, terminate: vi.fn(), clearIndexedDbPersistence: vi.fn() }));
vi.mock('./firebase', () => ({ auth: m.auth, db: {}, googleProvider: {} }));
vi.mock('./confirm', () => ({ confirmAction: m.confirm }));
vi.mock('../services/firestoreSync', () => ({}));
vi.mock('../services/accountDeletion', () => ({ deleteAllUserData: m.deleteData }));
vi.mock('../store/studyFlowStore', () => ({ useStudyFlowStore: { getState: () => ({}) } }));
vi.mock('../utils/popupSupport', () => ({ windowOpenIsReplaced: () => false }));

import { deleteMyAccount, signOutUser } from './auth';

beforeEach(() => vi.clearAllMocks());

describe('signing out with unsent work', () => {
  it('asks first when the writes have not reached the account, and stays signed in on Cancel', async () => {
    vi.useFakeTimers();
    m.pending.mockImplementationOnce(() => new Promise<undefined>(() => undefined)); // offline: never resolves
    const result = signOutUser();
    await vi.advanceTimersByTimeAsync(5000);
    await expect(result).resolves.toBe(false);
    expect(m.confirm).toHaveBeenCalledTimes(1);
    expect(m.signOut).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});

describe('deleting the account when the Google window is blocked', () => {
  it('says how to allow it and deletes nothing', async () => {
    m.reauth.mockRejectedValueOnce(Object.assign(new Error('blocked'), { code: 'auth/popup-blocked' }));
    await expect(deleteMyAccount()).rejects.toMatchObject({ code: 'auth/delete-popup-blocked' });
    expect(m.deleteData).not.toHaveBeenCalled();
    const { friendlyAuthMessage } = await import('./authActions');
    expect(friendlyAuthMessage({ code: 'auth/delete-popup-blocked' })).toContain('Allow pop-ups');
  });
});
