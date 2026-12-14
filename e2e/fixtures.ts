// Every end-to-end test starts from the sample workspace (the projects, pods and
// tickets the app used to ship with), saved in browser storage before the first
// page loads. Changes a test makes then persist across its navigations.
// Use `test.use({ sampleData: false })` to start from an empty workspace.

import { test as base, expect } from '@playwright/test';
import sample from '../src/test/sample-data.json';

export const test = base.extend<{ sampleData: boolean }>({
  sampleData: [true, { option: true }],
  page: async ({ page, sampleData }, run) => {
    if (sampleData) {
      await page.addInitScript((data: Record<string, unknown>) => {
        if (window.localStorage.getItem('wrkld_sample_data_removed')) return; // already set up
        for (const [key, value] of Object.entries(data)) window.localStorage.setItem(key, JSON.stringify(value));
        window.localStorage.setItem('wrkld_sample_data_removed', '1');
      }, sample);
    }
    await run(page);
  },
});

export { expect };
export type { Page } from '@playwright/test';
