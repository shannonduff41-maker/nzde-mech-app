import { expect } from '@playwright/test';

import type { Page } from '@playwright/test';

export async function allowStudyAhead(page: Page) {
  await page.goto('/settings');
  const control = page.getByRole('checkbox', { name: 'Allow study ahead' });
  await control.press('Space');
  await expect(control).toBeChecked();
  await expect(page.getByText('Study settings saved.')).toBeVisible();
}
