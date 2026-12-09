import { expect, test, type Page } from '@playwright/test';

/** Score boxes take marks out of each assessment's weight; the course keeps a percentage. */
type S = { userId: string | null; addCourseGrade: (c: unknown) => void };
type W = { __store: { getState: () => S } };

async function openCourse(page: Page, courseCode: string, assessments: unknown[]): Promise<void> {
  await page.goto('/grades');
  await page.waitForFunction(() => !!(window as unknown as Partial<W>).__store?.getState().userId);
  await page.evaluate(
    ([code, list]) =>
      (window as unknown as W).__store.getState().addCourseGrade({
        courseCode: code, courseName: 'Test course', credits: 3, targetLetter: 'A', color: '#4F46E5', assessments: list
      }),
    [courseCode, assessments] as const
  );
  await page.locator(`[data-course="${courseCode}"]`).click();
  await page.getByRole('button', { name: /^Grades/ }).click();
}

test('a saved percentage shows as marks out of the weight, with the percentage beside it', async ({ page }) => {
  await openCourse(page, 'MTH 110', [{ id: 'm', name: 'Midterm exam', weight: 30, score: 80 }]);
  const box = page.getByLabel('Marks for Midterm exam, out of 30');
  await expect(box).toHaveValue('24');
  await expect(box.locator('xpath=..')).toContainText('= 80%');
});

test('typing a decimal is not rewritten mid-typing, and it is stored as a percentage', async ({ page }) => {
  await openCourse(page, 'MTH 111', [{ id: 'm', name: 'Midterm exam', weight: 30 }]);
  const box = page.getByLabel('Marks for Midterm exam, out of 30');
  await box.fill('2.5');
  await expect(box).toHaveValue('2.5');
  await expect(box.locator('xpath=..')).toContainText('= 8.3%');
});

test('a marks value above the weight is held at the weight and the student is told', async ({ page }) => {
  await openCourse(page, 'MTH 112', [{ id: 'm', name: 'Midterm exam', weight: 30 }]);
  const box = page.getByLabel('Marks for Midterm exam, out of 30');
  await box.fill('35');
  await expect(page.getByTestId('score-range-note')).toHaveText('Midterm exam is marked out of 30, so it was set to 30.');
  await expect(box).toHaveValue('30');
});

test('an assessment with 0% weight has its marks box disabled and says why', async ({ page }) => {
  await openCourse(page, 'MTH 113', [
    { id: 'z', name: 'Bonus', weight: 0 },
    { id: 'f', name: 'Final exam', weight: 100 }
  ]);
  const box = page.getByLabel('Marks for Bonus, out of 0');
  await expect(box).toBeDisabled();
  await expect(page.getByText('Bonus has 0% weight, so there are no marks to enter.')).toBeVisible();
});
