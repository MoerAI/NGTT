import { type Page, expect } from '@playwright/test';

export async function login(page: Page) {
  const email = process.env.E2E_TEST_EMAIL;
  const password = process.env.E2E_TEST_PASSWORD;

  if (!email || !password) {
    throw new Error(
      'E2E_TEST_EMAIL and E2E_TEST_PASSWORD must be set.\n' +
      'Example: E2E_TEST_EMAIL=test@example.com E2E_TEST_PASSWORD=xxx npx playwright test'
    );
  }

  await page.goto('/login');
  await expect(page.locator('text=NLP GT Tool')).toBeVisible();
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(password);
  await page.getByRole('button', { name: '이메일로 로그인' }).click();
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 30_000 });
}
