import { test, expect } from './fixtures';

// Projects section: core fields, statuses, tools and optional fields.

test('create a project with team, tools and an optional field', async ({ page }) => {
  await page.goto('/sign-in');
  await page.locator('label', { hasText: 'Nithin R V' }).click();
  await page.getByRole('button', { name: /sign in with github/i }).click();
  await page.waitForURL('**/dashboard');

  await page.goto('/projects');
  await page.getByRole('button', { name: 'New Project' }).click();
  const dialog = page.getByRole('dialog');

  await dialog.getByLabel(/Project Name/).fill('Campus Documentary');
  await dialog.getByLabel('Start Date *').fill('2027-01-05');
  await dialog.getByLabel('End Date *').fill('2027-02-20');
  await dialog.getByLabel('Status').selectOption('active');

  await expect(dialog.getByLabel('Department')).toHaveCount(0);
  await dialog.getByLabel(/Team Members/).selectOption('megha@gsx.org');
  await dialog.getByRole('button', { name: /Show all tools/ }).click();
  await dialog.getByRole('button', { name: /DaVinci Resolve/ }).click();
  await dialog.getByLabel('Add another tool').fill('Frame.io Pro');
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await dialog.locator('summary', { hasText: 'More details' }).click();
  await dialog.getByLabel('Publishing platform').fill('YouTube');

  await dialog.getByRole('button', { name: 'Create Project' }).click();
  await page.waitForURL('**/projects/campus-documentary');

  const main = page.locator('main');
  await expect(main.getByRole('heading', { name: 'Campus Documentary' }).first()).toBeVisible();
  await expect(main).toContainText('Jan 5 – Feb 20, 2027');
  await expect(main.getByRole('heading', { name: /Team \(2\)/ })).toBeVisible();
  await expect(main).toContainText('Megha I');
  await expect(main).toContainText('DaVinci Resolve');
  await expect(main).toContainText('Frame.io Pro');
  await expect(main).toContainText('YouTube');
});

test('project list has the five status filters and no department filter', async ({ page }) => {
  await page.goto('/sign-in');
  await page.locator('label', { hasText: 'Nithin R V' }).click();
  await page.getByRole('button', { name: /sign in with github/i }).click();
  await page.waitForURL('**/dashboard');
  await page.goto('/projects');

  for (const s of ['Planning', 'Active', 'On Hold', 'Completed', 'Cancelled']) {
    await expect(page.getByRole('button', { name: s, exact: true })).toBeVisible();
  }
  await expect(page.getByLabel('Department')).toHaveCount(0);
  await page.getByRole('button', { name: 'Active', exact: true }).click();
  await expect(page.getByText(/Showing \d+ of 6/)).toBeVisible();
});

test.describe('a brand-new workspace', () => {
  test.use({ sampleData: false });

  test('starts with no sample data', async ({ page }) => {
    await page.goto('/sign-in');
    await page.locator('label', { hasText: 'Nithin R V' }).click();
    await page.getByRole('button', { name: /sign in with github/i }).click();
    await page.waitForURL('**/dashboard');
    await expect(page.getByText('Your workspace is empty')).toBeVisible();

    await page.goto('/projects');
    await expect(page.getByText('No projects yet')).toBeVisible();
  });
});
