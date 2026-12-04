import { expect, test, type Page } from '@playwright/test';

type W = { __store: { getState: () => { userId: string | null; addSession: (s: unknown) => void } } };

async function boot(page: Page): Promise<void> {
  await page.goto('/calendar');
  await page.waitForFunction(() => {
    const w = window as unknown as Partial<W>;
    return !!w.__store && !!w.__store.getState().userId;
  });
  await page.evaluate(() => (window as unknown as W).__store.getState().addSession({ title: 'Algorithms', course: 'CS 301', dayOfWeek: 1, startTime: '09:00', endTime: '10:30', type: 'lecture' }));
}

test('the colour key starts open and stays folded once closed', async ({ page }) => {
  await boot(page);
  const key = page.getByTestId('legend');
  await expect(key).toHaveAttribute('open', '');
  await key.locator('summary').click();
  await expect(key).not.toHaveAttribute('open', '');
  await page.reload();
  await expect(page.getByTestId('legend')).not.toHaveAttribute('open', '');
});

test('the Google Calendar card shows once and a dismissal persists', async ({ page }) => {
  await boot(page);
  const card = page.getByTestId('gcal-prompt');
  await expect(card).toContainText('not a live sync');
  await card.getByRole('button', { name: 'Not now' }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('gcal-prompt')).toHaveCount(0);
});
