import { test as setup, expect } from '@playwright/test';
import path from 'path';

const authFile = path.join(__dirname, '.auth/user.json');

setup('authenticate via login page', async ({ page }) => {
  const email = process.env.E2E_TEST_EMAIL;
  const password = process.env.E2E_TEST_PASSWORD;

  if (!email || !password) {
    throw new Error(
      'E2E_TEST_EMAIL and E2E_TEST_PASSWORD must be set.\n' +
      'Add them to gt_tool/.env.local or pass as env variables:\n' +
      '  E2E_TEST_EMAIL=test@example.com E2E_TEST_PASSWORD=xxx npx playwright test'
    );
  }

  // Navigate to login page
  await page.goto('/login');
  await expect(page.locator('text=NLP GT Tool')).toBeVisible();

  // Fill email and password
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(password);

  // Submit login
  await page.getByRole('button', { name: '이메일로 로그인' }).click();

  // Wait for redirect away from /login (auth complete)
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 30_000 });

  // Ensure we landed on an authenticated page
  await expect(page).not.toHaveURL(/\/login/);

  // Save auth state
  await page.context().storageState({ path: authFile });
});
