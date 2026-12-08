import { expect, test } from '@playwright/test';

/** A note opens as its own full-screen page at /notes/<id> (New note at /notes/new). Back returns to the list, and a refresh keeps the note open. */
type W = { __store?: { getState: () => { userId: string | null } } };

test('a note opens full screen at its own address, and Back returns to the list', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/notes');
  await page.waitForFunction(() => !!(window as unknown as W).__store?.getState().userId);

  // New note is a page too
  await page.getByRole('button', { name: 'New note' }).first().click();
  await expect(page).toHaveURL(/\/notes\/new$/);
  const writing = page.getByRole('dialog');
  await writing.getByLabel('Title').fill('Route note');
  await writing.getByLabel('Note', { exact: true }).fill('Body text for the page');
  await writing.getByRole('button', { name: 'Done', exact: true }).click();

  // Saving goes back to the list
  await expect(page).toHaveURL(/\/notes$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Opening a note from the list gives it a full-screen page
  await page.getByTestId('notes-list').getByRole('button', { name: /Route note/ }).first().click();
  await expect(page).toHaveURL(/\/notes\/[^/]+$/);
  const reading = page.getByRole('dialog');
  await expect(reading).toHaveAttribute('data-fullpage', 'true');
  await expect(reading.getByRole('heading', { name: 'Route note' })).toBeVisible();
  const box = (await reading.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(790);

  // Back to notes returns to the list
  await reading.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/\/notes$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('notes-list')).toBeVisible();

  // The browser's Back from the note goes to the list too
  await page.getByTestId('notes-list').getByRole('button', { name: /Route note/ }).first().click();
  await expect(page).toHaveURL(/\/notes\/[^/]+$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/notes$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a note page survives a refresh', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/notes');
  await page.waitForFunction(() => !!(window as unknown as W).__store?.getState().userId);
  await page.getByRole('button', { name: 'New note' }).first().click();
  await page.getByRole('dialog').getByLabel('Title').fill('Refresh note');
  await page.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page).toHaveURL(/\/notes$/);

  await page.getByTestId('notes-list').getByRole('button', { name: /Refresh note/ }).first().click();
  await expect(page).toHaveURL(/\/notes\/[^/]+$/);
  const address = page.url();
  await page.reload();
  await page.waitForFunction(() => !!(window as unknown as W).__store?.getState().userId);
  await expect(page).toHaveURL(address);
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Refresh note' })).toBeVisible();
});
