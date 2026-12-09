import { readFile } from 'node:fs/promises';
import { strFromU8, unzipSync } from 'fflate';
import { expect, test, type Page } from '@playwright/test';

/** Notes have the same writing tools as assignments: the formatting buttons, formatted reading, and export to Word and PDF. */
type S = { userId: string | null; notes: { title: string; body: string }[]; addNote: (n: object) => string };
type W = { __store: { getState: () => S } };

async function ready(page: Page): Promise<void> {
  await page.goto('/notes');
  await page.waitForFunction(() => !!(window as unknown as Partial<W>).__store?.getState().userId);
}

test('the note editor has the formatting buttons, and a saved note reads formatted, with its line breaks and links kept', async ({ page }) => {
  await ready(page);
  await page.getByRole('button', { name: 'Add your first note' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill('Week 3');
  const body = dialog.getByLabel('Note');
  await body.click();
  await dialog.getByRole('button', { name: 'Heading' }).click();
  await dialog.getByRole('button', { name: 'Bold' }).click();
  await page.keyboard.type('Offer');
  await dialog.getByRole('button', { name: 'Bold' }).click();
  await page.keyboard.type(' and acceptance');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Slides: https://example.com/w3');
  await expect(body.locator('h2 strong')).toHaveText('Offer');
  for (const name of ['Italic', 'Bulleted list', 'Numbered list', 'Checklist']) await expect(dialog.getByRole('button', { name, exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Done', exact: true }).click();

  // the card shows the words without the marks
  const card = page.getByRole('button', { name: /Week 3/ }).first();
  await expect(card).toContainText('Offer and acceptance');
  await expect(card).not.toContainText('**');

  // reading it: a heading with bold in it, and the bare address is still a safe link
  await card.click();
  await expect(dialog.getByRole('heading', { name: 'Offer and acceptance' })).toBeVisible();
  await expect(dialog.locator('strong')).toHaveText('Offer');
  const link = dialog.getByRole('link', { name: 'https://example.com/w3' });
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noopener/);
});

test('a note keeps a line break as a line break when read', async ({ page }) => {
  await ready(page);
  await page.evaluate(() => (window as unknown as W).__store.getState().addNote({ title: 'Lines', body: 'first line\nsecond line', course: '' }));
  await page.getByRole('button', { name: /Lines/ }).first().click();
  const text = await page.getByRole('dialog').getByText('first line').innerText();
  expect(text).toBe('first line\nsecond line');
});

test('a note exports to Word and to PDF, including checklists', async ({ page }) => {
  await ready(page);
  await page.evaluate(() => (window as unknown as W).__store.getState().addNote({ title: 'Exam tips', body: '## Revise\n\nPast papers are **useful**.\n\n- [ ] open task\n- [x] done task', course: 'LAW 101' }));
  await page.getByRole('button', { name: /Exam tips/ }).first().click();
  const dialog = page.getByRole('dialog');

  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();
  await dialog.getByRole('menuitem', { name: 'Word' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('Exam-tips.docx');
  const xml = strFromU8(unzipSync(new Uint8Array(await readFile((await file.path())!)))['word/document.xml']!);
  for (const needle of ['Exam tips', 'Revise', 'useful', '☐ ', 'open task', '☑ ', 'done task', '<w:b/>']) expect(xml, needle).toContain(needle);

  // PDF uses the print copy: only the note, with its title and checklist symbols
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();
  await expect(dialog.getByRole('menuitem', { name: 'PDF' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();
  await page.emulateMedia({ media: 'print' });
  const printRoot = page.getByTestId('print-root');
  await expect(printRoot).toBeVisible();
  await expect(printRoot).toContainText('Exam tips');
  await expect(printRoot).toContainText('Past papers are useful.');
  await expect(printRoot).toContainText('☐');
  await expect(printRoot).toContainText('☑');
  await expect(printRoot.locator('strong')).toHaveText('useful');
  await expect(page.locator('#root')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
});

test('ticking a checklist item in View mode saves through autosave, and Enter continues checklists in WYSIWYG', async ({ page }) => {
  await ready(page);
  await page.getByRole('button', { name: 'Add your first note' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill('Checklist note');
  const body = dialog.getByLabel('Note');
  await body.click();
  await dialog.getByRole('button', { name: 'Checklist' }).click();
  await page.keyboard.type('first item');
  await page.keyboard.press('Enter');
  await page.keyboard.type('second item');
  await expect(body.locator('ul[data-type="taskList"] > li')).toHaveCount(2);
  await dialog.getByRole('button', { name: 'Done', exact: true }).click();

  // Reopen in View mode and tick the checkbox; wait for autosave and verify after reload.
  await page.getByRole('button', { name: /Checklist note/ }).first().click();
  const box = dialog.getByRole('checkbox').first();
  await box.check();
  await expect.poll(async () => (await page.evaluate(() => (window as unknown as W).__store.getState().notes[0]?.body)) ?? '').toContain('- [x] first item');

  await page.reload();
  await ready(page);
  await page.getByRole('button', { name: /Checklist note/ }).first().click();
  await expect(page.getByRole('dialog').getByRole('checkbox').first()).toBeChecked();
});
