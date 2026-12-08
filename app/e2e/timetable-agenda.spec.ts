import { expect, test } from '@playwright/test';

type W = { __store: { getState: () => Record<string, any> & { userId: string | null } } };

/** On a phone the Timetable opens on Agenda: today's items first, no day strip until Week is picked. */
test('a phone opens the Timetable on Agenda, with today first and no day strip', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto('/calendar');
  await page.waitForFunction(() => !!(window as unknown as Partial<W>).__store?.getState().userId);
  await page.evaluate(() => {
    const s = (window as unknown as W).__store.getState();
    s.addSession({ title: 'Today lecture', course: 'X 1', dayOfWeek: new Date().getDay(), startTime: '09:00', endTime: '10:00', type: 'lecture' });
  });
  const agenda = page.getByTestId('agenda');
  await expect(agenda).toBeVisible();
  // a weekly class is listed on today and again on the same weekday next week, both inside the 14 days
  await expect(agenda.getByText('Today lecture')).toHaveCount(2);
  await expect(agenda.getByTestId('agenda-day').first().getByText('Today lecture')).toBeVisible();
  await expect(agenda.getByText('Today', { exact: true })).toBeVisible();
  await expect(page.getByTestId('day-strip')).toHaveCount(0);

  await page.getByRole('group', { name: 'Calendar view' }).getByRole('button', { name: 'week' }).click();
  await expect(page.getByTestId('week-days')).toBeVisible();
  await context.close();
});
