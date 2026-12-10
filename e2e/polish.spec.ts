import { test, expect, type Page } from '@playwright/test';

// Remaining fixes from the December site check (B5, B7, P1, P2, P5).

async function signInAs(page: Page, persona: string) {
  await page.goto('/sign-in');
  await page.locator('label', { hasText: persona }).click();
  await page.getByRole('button', { name: /sign in with github/i }).click();
  await page.waitForURL('**/dashboard');
}

test.describe('Site check polish', () => {
  test('sprint badge only inside a project, with that project\'s sprint (B5)', async ({ page }) => {
    await signInAs(page, 'Nithin R V');
    await expect(page.locator('header').getByText(/\(Current\)/)).toHaveCount(0);
    await page.goto('/projects/wrkld-core');
    await expect(page.locator('header').getByText('Sprint 2 (Current)')).toBeVisible();
  });

  test('breadcrumbs use the real project and pod names (P2)', async ({ page }) => {
    await signInAs(page, 'Nithin R V');
    await page.goto('/projects/wrkld-core/pods/pod-fe');
    const crumbs = page.locator('nav[aria-label="Breadcrumbs"]');
    await expect(crumbs).toContainText('Wrkld Core Platform');
    await expect(crumbs).toContainText('Frontend Pod');
  });

  test('project search shows the full total (P1)', async ({ page }) => {
    await signInAs(page, 'Nithin R V');
    await page.goto('/projects');
    await expect(page.getByText(/Showing 6 of 6/)).toBeVisible();
    await page.getByPlaceholder('Search projects by name, slug or lead...').fill('kanban');
    await expect(page.getByText(/Showing 1 of 6/)).toBeVisible();
  });

  test('the Board tab survives a reload (P5)', async ({ page }) => {
    await signInAs(page, 'Nithin R V');
    await page.goto('/projects/wrkld-core/pods/pod-fe');
    await page.getByRole('button', { name: 'Board' }).click();
    await expect(page).toHaveURL(/tab=board/);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Kanban' })).toBeVisible();
  });

  test('board filters fit inside the card on a phone (P4)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await signInAs(page, 'Nithin R V');
    await page.goto('/projects/wrkld-core/pods/pod-fe');
    await page.getByRole('button', { name: 'Board' }).click();
    const group = page.getByRole('group', { name: 'Board view and filters' });
    await expect(group).toBeVisible();
    const overflow = await group.evaluate((g) => {
      const card = g.parentElement!.getBoundingClientRect();
      return [...g.querySelectorAll('select')].map((s) => Math.round(s.getBoundingClientRect().right - card.right));
    });
    for (const px of overflow) expect(px).toBeLessThanOrEqual(0);
  });

  test('removing a pod member survives a reload (B7)', async ({ page }) => {
    await signInAs(page, 'Nithin R V');
    await page.goto('/projects/wrkld-core/pods/pod-fe');
    await page.getByRole('button', { name: 'Remove Manya from pod' }).click();
    const confirm = page.getByRole('dialog').getByRole('button', { name: /remove/i });
    if (await confirm.count()) await confirm.first().click();
    await expect(page.getByRole('button', { name: 'Remove Manya from pod' })).toHaveCount(0);
    await page.reload();
    await expect(page.getByText(/Pod members/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove Manya from pod' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Remove Megha I from pod' })).toBeVisible();
  });
});
