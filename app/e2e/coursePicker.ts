import type { Locator, Page } from '@playwright/test';

/**
 * Files the work in `scope` (a dialog or card) under `code` with the course picker's "Add a course": a course the student does not
 * have yet is added to their courses (or, with `addToCourses: false`, kept under Other); one they have is simply picked.
 */
export async function chooseNewCourse(page: Page, scope: Locator, code: string, { addToCourses = true } = {}): Promise<void> {
  await scope.getByLabel('Course (optional)').selectOption({ label: '+ Add a course…' });
  await scope.getByLabel('New course').fill(code);
  await scope.getByRole('button', { name: 'Add', exact: true }).click();
  const confirm = page.getByTestId('confirm-dialog');
  if (await confirm.waitFor({ timeout: 2000 }).then(() => true, () => false)) {
    await confirm.getByRole('button', { name: addToCourses ? 'Add course' : 'Cancel' }).click();
  }
}
