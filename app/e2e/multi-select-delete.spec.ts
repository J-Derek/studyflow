import { expect, test, type Page } from '@playwright/test';

/** Select mode: tick 2 of 3 notes or assignments, confirm once, and only those go: here, after a reload, and in the cloud. */
type Item = { id: string; title: string };
type S = {
  userId: string | null;
  notes: Item[];
  assignments: Item[];
  addNote: (n: object) => string;
  addAssignment: (a: object) => void;
};
type W = { __store: { getState: () => S } };

const ready = async (page: Page, path: string) => {
  await page.goto(path);
  await page.waitForFunction(() => !!(window as unknown as Partial<W>).__store?.getState().userId);
};

/** The document's status in the Firestore emulator: 200 while it exists, 404 once deleted. */
const cloudStatus = (uid: string, col: string, id: string) =>
  fetch(`http://127.0.0.1:8080/v1/projects/studyflow-e2e/databases/(default)/documents/users/${uid}/${col}/${id}`, { headers: { Authorization: 'Bearer owner' } }).then((r) => r.status);

const idsOf = (page: Page, key: 'notes' | 'assignments') =>
  page.evaluate((k) => {
    const s = (window as unknown as W).__store.getState();
    return { uid: s.userId!, byTitle: Object.fromEntries(s[k].map((x) => [x.title, x.id])) as Record<string, string> };
  }, key);

const titles = (page: Page, key: 'notes' | 'assignments') =>
  page.evaluate((k) => (window as unknown as W).__store.getState()[k].map((x) => x.title).sort(), key);

test('notes: delete 2 of 3 at once, one Undo brings both back, and a reload and the cloud agree', async ({ page }) => {
  await ready(page, '/notes');
  await page.evaluate(() => {
    const s = (window as unknown as W).__store.getState();
    for (const t of ['Keep me', 'Bulk A', 'Bulk B']) s.addNote({ title: t, body: '', course: '' });
  });
  const { uid, byTitle } = await idsOf(page, 'notes');
  for (const id of Object.values(byTitle)) await expect.poll(() => cloudStatus(uid, 'notes', id), { timeout: 15_000 }).toBe(200);

  const select = async () => {
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    // while selecting, a tap ticks instead of opening the note
    await page.getByRole('checkbox', { name: 'Select note Bulk A' }).check();
    await page.getByText('Bulk B').click({ force: true }); // the tick box covers the card, so the tap lands on it
    await expect(page.getByRole('checkbox', { name: 'Select note Bulk B' })).toBeChecked();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Delete 2' }).click();
    const dialog = page.getByTestId('confirm-dialog');
    await expect(dialog).toContainText('Delete 2 notes?');
    await dialog.getByRole('button', { name: 'Delete 2 notes' }).click();
  };

  await select();
  await expect(page.getByRole('status')).toContainText('Deleted 2 notes');
  expect(await titles(page, 'notes')).toEqual(['Keep me']);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect(await titles(page, 'notes')).toEqual(['Bulk A', 'Bulk B', 'Keep me']);
  await expect.poll(() => cloudStatus(uid, 'notes', byTitle['Bulk A']!), { timeout: 15_000 }).toBe(200);
  await expect.poll(() => cloudStatus(uid, 'notes', byTitle['Bulk B']!), { timeout: 15_000 }).toBe(200);

  await select();
  await expect.poll(() => cloudStatus(uid, 'notes', byTitle['Bulk A']!), { timeout: 15_000 }).toBe(404);
  await expect.poll(() => cloudStatus(uid, 'notes', byTitle['Bulk B']!), { timeout: 15_000 }).toBe(404);
  expect(await cloudStatus(uid, 'notes', byTitle['Keep me']!)).toBe(200);
  await page.reload();
  await page.waitForFunction(() => !!(window as unknown as W).__store.getState().userId);
  await page.waitForTimeout(1500); // let the cloud snapshot arrive; nothing may come back
  expect(await titles(page, 'notes')).toEqual(['Keep me']);
});

test('assignments: delete 2 of 3 at once, Cancel keeps them, and a second tab and the cloud agree', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await ready(page, '/assignments');
  await page.evaluate(() => {
    const s = (window as unknown as W).__store.getState();
    for (const t of ['Keep this', 'Bulk one', 'Bulk two']) {
      s.addAssignment({ title: t, course: 'CS 101', dueDate: '2030-01-01', priority: 'medium', status: 'pending', progress: 0 });
    }
  });
  const { uid, byTitle } = await idsOf(page, 'assignments');
  for (const id of Object.values(byTitle)) await expect.poll(() => cloudStatus(uid, 'assignments', id), { timeout: 15_000 }).toBe(200);
  const other = await context.newPage();
  await ready(other, '/assignments');
  await expect.poll(() => titles(other, 'assignments'), { timeout: 15_000 }).toEqual(['Bulk one', 'Bulk two', 'Keep this']);

  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Delete \d/ })).toHaveCount(0); // nothing ticked yet
  await page.getByRole('checkbox', { name: 'Select assignment Bulk one' }).check();
  await page.getByRole('checkbox', { name: 'Select assignment Bulk two' }).check();
  expect(page.url()).toMatch(/\/assignments$/); // ticking never opened a card

  // Cancel in the dialog deletes nothing
  await page.getByRole('button', { name: 'Delete 2' }).click();
  await page.getByTestId('confirm-dialog').getByRole('button', { name: 'Cancel' }).click();
  expect(await titles(page, 'assignments')).toEqual(['Bulk one', 'Bulk two', 'Keep this']);

  await page.getByRole('button', { name: 'Delete 2' }).click();
  await expect(page.getByTestId('confirm-dialog')).toContainText('Delete 2 assignments?');
  await page.getByTestId('confirm-dialog').getByRole('button', { name: 'Delete 2 assignments' }).click();
  await expect(page.getByRole('status')).toContainText('Deleted 2 assignments');
  await expect(page.getByRole('toolbar', { name: 'Selection' })).toHaveCount(0);
  expect(await titles(page, 'assignments')).toEqual(['Keep this']);

  await expect.poll(() => cloudStatus(uid, 'assignments', byTitle['Bulk one']!), { timeout: 15_000 }).toBe(404);
  await expect.poll(() => cloudStatus(uid, 'assignments', byTitle['Bulk two']!), { timeout: 15_000 }).toBe(404);
  expect(await cloudStatus(uid, 'assignments', byTitle['Keep this']!)).toBe(200);
  await expect.poll(() => titles(other, 'assignments'), { timeout: 15_000 }).toEqual(['Keep this']);
  await context.close();
});

test('at 360px the selection bar sits under the header, covers no card and makes nothing scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const path of ['/notes', '/assignments'] as const) {
    await ready(page, path);
    if (path === '/notes') await page.evaluate(() => (window as unknown as W).__store.getState().addNote({ title: 'Phone note', body: '', course: '' }));
    else
      await page.evaluate(() =>
        (window as unknown as W).__store.getState().addAssignment({ title: 'Phone task', course: 'CS 101', dueDate: '2030-01-01', priority: 'medium', status: 'pending', progress: 0 })
      );
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.getByRole('checkbox').first().check();
    const bar = page.getByRole('toolbar', { name: 'Selection' });
    await expect(bar.getByRole('button', { name: 'Delete 1' })).toBeVisible();
    const barBox = (await bar.boundingBox())!;
    const headerBox = (await page.locator('header').first().boundingBox())!;
    const cardBox = (await page.getByRole('checkbox').first().locator('xpath=ancestor::label').boundingBox())!;
    expect(barBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 1);
    expect(barBox.y + barBox.height).toBeLessThanOrEqual(cardBox.y + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    for (const b of await bar.getByRole('button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test('assignments: mark 2 of 3 done at once, with no question, and one Undo puts both back', async ({ page }) => {
  await ready(page, '/assignments');
  await page.evaluate(() => {
    const s = (window as unknown as W).__store.getState();
    for (const t of ['Still to do', 'Essay', 'Lab report']) s.addAssignment({ title: t, course: 'CS 101', dueDate: '2030-01-15', priority: 'medium', status: 'pending', progress: 0 });
  });
  const statuses = () =>
    page.evaluate(() =>
      Object.fromEntries((window as unknown as { __store: { getState: () => { assignments: { title: string; status: string }[] } } }).__store.getState().assignments.map((a) => [a.title, a.status]))
    );
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Select assignment Essay' }).check();
  await page.getByRole('checkbox', { name: 'Select assignment Lab report' }).check();
  await page.getByRole('toolbar', { name: 'Selection' }).getByRole('button', { name: 'Mark done' }).click();
  await expect(page.getByTestId('confirm-dialog')).toHaveCount(0);
  expect(await statuses()).toEqual({ 'Still to do': 'pending', Essay: 'completed', 'Lab report': 'completed' });
  await expect(page.getByRole('status').filter({ hasText: 'Marked 2 assignments done' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  expect(await statuses()).toEqual({ 'Still to do': 'pending', Essay: 'pending', 'Lab report': 'pending' });
});
