import { expect, test, type Page } from '@playwright/test';

/** The what-if calculator says what its number covers, can try a failing score, and a score above 100 is explained. */
type S = { userId: string | null; addCourseGrade: (c: unknown) => void };
type W = { __store: { getState: () => S } };

async function setup(page: Page): Promise<void> {
  await page.goto('/grades');
  await page.waitForFunction(() => !!(window as unknown as Partial<W>).__store?.getState().userId);
  await page.evaluate(() =>
    (window as unknown as W).__store.getState().addCourseGrade({
      courseCode: 'LAW 101', courseName: 'Intro to Law', credits: 3, targetLetter: 'A', color: '#4F46E5',
      assessments: [
        { id: 'a1', name: 'Midterm exam', weight: 30 },
        { id: 'a2', name: 'Coursework', weight: 30 },
        { id: 'a3', name: 'Final exam', weight: 40 }
      ]
    })
  );
  await page.locator('[data-course="LAW 101"]').click();
  await page.getByRole('button', { name: /^Grades/ }).click();
}

test('with no scores yet, the projection says how much of the course it covers', async ({ page }) => {
  await setup(page);
  await expect(page.getByTestId('what-if-basis')).toBeHidden(); // closed until asked for
  await page.getByTestId('what-if').locator('summary').click();
  const basis = page.getByTestId('what-if-basis');
  await expect(basis).toContainText('Counts the 30% of the course');
  await expect(basis).toContainText('The other 70% has no score yet and is not in this number.');
  await expect(page.getByText('Projected Course Grade')).toHaveCount(0);
});

test('the slider can try a failing score', async ({ page }) => {
  await setup(page);
  await page.getByTestId('what-if').locator('summary').click();
  const slider = page.getByRole('slider', { name: /Marks on the next assessment, out of 30/ });
  await expect(slider).toHaveAttribute('min', '0');
  await slider.fill('0');
  await expect(page.getByText('If you score 0 out of 30')).toBeVisible();
  await expect(page.getByText('0.0%', { exact: true }).first()).toBeVisible();
});

test('a score above 100 is held at 100 and the student is told', async ({ page }) => {
  await setup(page);
  const box = page.getByLabel('Marks for Midterm exam, out of 30');
  await box.fill('150');
  await expect(page.getByTestId('score-range-note')).toHaveText('Midterm exam is marked out of 30, so it was set to 30.');
  await expect(box).toHaveValue('30');
  await box.fill('24');
  await expect(page.getByTestId('score-range-note')).toHaveCount(0);
});
