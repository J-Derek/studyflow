import { expect, test, type Browser, type Page } from '@playwright/test';

/** A real Android phone has browser bars top and bottom, so the usable screen is about 360x640. Mobile user agent and touch. */
type W = { __store: { getState: () => Record<string, (...a: unknown[]) => unknown> & { userId: string | null } } };
const ready = (page: Page) => page.waitForFunction(() => !!(window as unknown as Partial<W>).__store?.getState().userId);
const UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

async function phone(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, userAgent: UA });
  return { context, page: await context.newPage() };
}

const scrollContainers = (page: Page, rootSelector: string) =>
  page.evaluate((sel) => {
    const root = document.querySelector(sel);
    if (!root) return -1;
    let n = 0;
    for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
      const cs = getComputedStyle(el);
      if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1) n += 1;
    }
    return n;
  }, rootSelector);

const longBody = Array.from({ length: 80 }, (_, i) => `Line ${i + 1} of the contract notes, long enough to need scrolling on a phone.`).join('\n');

test('notes at 360x640: the note page keeps its actions on top, Edit is inline, and Save goes back to reading', async ({ browser }) => {
  const { context, page } = await phone(browser);
  await page.goto('/notes');
  await ready(page);
  await page.evaluate((b) => (window as unknown as W).__store.getState().addNote({ title: 'Contracts', body: b, course: 'LAW 101', pinned: false }), longBody);
  await page.getByRole('button', { name: /Contracts/ }).first().click();

  // a very long note: Edit, Pin and Delete are on screen without scrolling
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Delete' })).toBeInViewport();

  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const save = page.getByRole('button', { name: 'Done', exact: true });
  await expect(save).toBeInViewport();
  await expect(page.getByRole('toolbar', { name: 'Formatting' })).toBeInViewport();
  await page.keyboard.type(' ADDED');
  await save.click();
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
  await context.close();
});

test('a new note at 360x640: Save is in the top bar, and the course is on the page', async ({ browser }) => {
  const { context, page } = await phone(browser);
  await page.goto('/notes');
  await ready(page);
  await page.getByRole('button', { name: 'New note' }).first().click();
  const save = page.getByRole('button', { name: 'Done', exact: true });
  expect((await save.boundingBox())!.y).toBeLessThan(80); // top bar, not the bottom
  await expect(page.getByLabel('Course (optional)')).toBeVisible();
  await context.close();
});

test('timer at 360x640: Start is above the bottom nav and the length dialog fits', async ({ browser }) => {
  const { context, page } = await phone(browser);
  await page.goto('/timer');
  await ready(page);
  const navTop = (await page.getByRole('navigation', { name: 'Mobile Navigation' }).boundingBox())!.y;
  const start = await page.getByRole('button', { name: 'Start', exact: true }).boundingBox();
  expect(start!.y + start!.height).toBeLessThanOrEqual(navTop);
  await page.getByTestId('change-length').click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toBeVisible();
  const d = await dlg.boundingBox();
  expect(d!.y).toBeGreaterThanOrEqual(0);
  expect(d!.y + d!.height).toBeLessThanOrEqual(640);
  await expect(dlg.getByRole('button', { name: 'Save' })).toBeInViewport();
  await context.close();
});

test('timetable at 360x640: the Agenda is in view and Add block sits above the bottom nav', async ({ browser }) => {
  const { context, page } = await phone(browser);
  await page.goto('/calendar');
  await ready(page);
  await page.evaluate(() => (window as unknown as W).__store.getState().addSession({ title: 'Class', course: 'X 1', dayOfWeek: 1, startTime: '09:00', endTime: '10:00', type: 'lecture' }));
  const navTop = (await page.getByRole('navigation', { name: 'Mobile Navigation' }).boundingBox())!.y;
  const add = await page.getByRole('button', { name: 'Add block' }).first().boundingBox();
  expect(add!.y + add!.height).toBeLessThanOrEqual(navTop);
  await expect(page.getByTestId('agenda')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await context.close();
});

test('assignment notes at 360x640: the notes box grows (the page is the only scroll), and full screen has one scroll area with Close in view', async ({ browser }) => {
  const { context, page } = await phone(browser);
  await page.goto('/assignments');
  await ready(page);
  await page.evaluate(() => (window as unknown as W).__store.getState().addAssignment({ title: 'Essay', course: 'X 1', dueDate: '2030-01-15', priority: 'low', status: 'pending', progress: 0 }));
  await page.getByRole('group', { name: /Essay/ }).getByText('X 1').click();
  const box = page.locator('textarea').first();
  await box.fill(longBody);
  const own = await box.evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(own).toBeLessThanOrEqual(2); // no scroll of its own

  await page.getByRole('button', { name: 'Full screen' }).click();
  const space = page.getByTestId('writing-space');
  await expect(space).toBeVisible();
  await expect(page.getByRole('button', { name: 'Close writing space' })).toBeInViewport();
  expect(await scrollContainers(page, '[data-testid="writing-space"]')).toBeLessThanOrEqual(1);
  await context.close();
});

test('while a text box has focus the bottom nav steps aside (the keyboard is up), and comes back after', async ({ browser }) => {
  const { context, page } = await phone(browser);
  await page.goto('/notes');
  await ready(page);
  await page.evaluate(() => (window as unknown as W).__store.getState().addNote({ title: 'A note', body: 'Body', course: '', pinned: false }));
  const nav = page.getByRole('navigation', { name: 'Mobile Navigation' });
  await expect(nav).toBeVisible();
  await page.getByPlaceholder('Search your notes').focus();
  await expect(nav).toBeHidden();
  await page.getByPlaceholder('Search your notes').blur();
  await expect(nav).toBeVisible();
  await context.close();
});
