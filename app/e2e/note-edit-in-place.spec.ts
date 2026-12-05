import { expect, test, type Page } from '@playwright/test';

/** A note opens as its own page. Edit turns the same page into the editor; Save goes back to reading it. */
type W = { __store: { getState: () => Record<string, (...a: unknown[]) => unknown> & { userId: string | null } } };
const ready = (page: Page) => page.waitForFunction(() => !!(window as unknown as Partial<W>).__store?.getState().userId);

async function openNote(page: Page) {
  await page.goto('/notes');
  await ready(page);
  const body = Array.from({ length: 60 }, (_, i) => `Line ${i + 1} of the contract notes.`).join('\n');
  await page.evaluate((b) => (window as unknown as W).__store.getState().addNote({ title: 'Contracts', body: b, course: 'LAW 101', pinned: false }), body);
  await page.getByRole('button', { name: /Contracts/ }).first().click();
  await expect(page.getByRole('dialog', { name: 'Contracts' })).toBeVisible();
}

for (const [label, size] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 375, height: 812 }]] as const) {
  test(`${label}: Edit on a note page edits in place, and Save goes back to reading`, async ({ page }) => {
    await page.setViewportSize(size);
    await openNote(page);

    // the actions stay at the top of the page, so they are there without scrolling
    await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeInViewport();
    await page.getByRole('dialog').evaluate((el) => (el.parentElement!.scrollTop = 300));
    await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeInViewport();

    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    const area = page.getByLabel('Note', { exact: true });
    await expect(area).toBeVisible();
    await page.keyboard.type(' ADDED');
    await page.getByRole('button', { name: 'Save note' }).click();

    // back to reading the same note, showing the saved text
    await expect(page.getByRole('dialog', { name: 'Contracts' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
    await expect(page.getByText('ADDED').first()).toBeVisible();

    await page.reload();
    await ready(page);
    const kept = await page.evaluate(() => (window as unknown as { __store: { getState: () => { notes: { body: string }[] } } }).__store.getState().notes[0]?.body ?? '');
    expect(kept.endsWith('contract notes. ADDED')).toBe(true);
  });
}

test('Escape in the editor asks before throwing text away; Escape while reading leaves the note', async ({ page }) => {
  await openNote(page);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.keyboard.type(' unsaved');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alert')).toContainText('not saved');
  await page.getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible(); // back to reading
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const body = await page.evaluate(() => (window as unknown as { __store: { getState: () => { notes: { body: string }[] } } }).__store.getState().notes[0]?.body ?? '');
  expect(body).not.toContain('unsaved');
});

test('Escape in the editor with nothing changed goes straight back to reading', async ({ page }) => {
  await openNote(page);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
});
