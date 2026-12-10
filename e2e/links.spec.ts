import { test, expect, type Page } from '@playwright/test';

// Links found broken in the December site check (B1, B2).

async function signInAs(page: Page, persona: string) {
  await page.goto('/sign-in');
  await page.locator('label', { hasText: persona }).click();
  await page.getByRole('button', { name: /sign in with github/i }).click();
  await page.waitForURL('**/dashboard');
}

test.describe('Links lead somewhere real', () => {
  test('a ?ticket= link opens the board with that ticket\'s detail panel (B2)', async ({ page }) => {
    await signInAs(page, 'Nithin R V');
    await page.goto('/projects/wrkld-core/pods/pod-fe?ticket=WRK-104');

    // Lands on the Board, not the Members tab.
    await expect(page.getByRole('button', { name: 'Kanban' })).toBeVisible();
    // And the ticket's detail panel is open.
    const panel = page.getByRole('dialog');
    await expect(panel).toBeVisible();
    await expect(panel).toContainText('WRK-104');
    // The title is an editable field in the panel, so check its value.
    await expect(panel.getByLabel('Title')).toHaveValue('Implement login authentication');
  });

  test('the detail panel shows an assignee who is not in the pod', async ({ page }) => {
    await signInAs(page, 'Nithin R V');
    await page.goto('/projects/wrkld/pods/pod-be?ticket=WRK-131');
    const assignee = page.getByRole('dialog').getByLabel('Assignee');
    await expect(assignee.locator('option:checked')).toHaveText('Nithin R V (not in this pod)');
  });

  test('a pod link without ?ticket= still opens on Members', async ({ page }) => {
    await signInAs(page, 'Nithin R V');
    await page.goto('/projects/wrkld-core/pods/pod-fe');
    await expect(page.getByText(/Pod members/i)).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('a project without pods links to no pod pages (B1)', async ({ page }) => {
    await signInAs(page, 'Nithin R V');
    await page.goto('/projects/kanban-sync');
    await expect(page.getByRole('heading', { name: 'Real-time Kanban Sync' })).toBeVisible();
    await expect(page.getByText('This project has no pods yet.')).toBeVisible();
    await expect(page.locator('main a[href*="/pods/"]')).toHaveCount(0);
  });
});
