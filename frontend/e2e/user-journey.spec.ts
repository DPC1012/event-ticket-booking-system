import { expect, test } from '@playwright/test';

test('user journey: register, search, book, cancel, seats restored', async ({ page }) => {
  const suffix = Date.now();
  const email = `e2e-user-${suffix}@test.dev`;

  await page.goto('/register');
  await page.getByLabel('Name', { exact: true }).fill('E2E User');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('Password123!');
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: "What's on" })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'E2E Summer Night' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'E2E Sold Out Show' })).toBeVisible();

  await page.getByLabel('Name', { exact: true }).fill('E2E Summer');
  await expect(page.getByRole('heading', { name: 'E2E Summer Night' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'E2E Sold Out Show' })).toHaveCount(0);

  const card = page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name: 'E2E Summer Night' }) });
  await card.getByRole('button', { name: 'Book seats' }).click();

  await expect(page.getByRole('heading', { name: /Book seats/ })).toBeVisible();
  await page.getByLabel('Number of seats').fill('2');
  await expect(page.getByText('Total $51.00')).toBeVisible();
  await page.getByRole('button', { name: 'Book 2 seats' }).click();

  await expect(page.getByText('Booked 2 seats for E2E Summer Night.')).toBeVisible();
  await expect(card.getByText('38 seats left')).toBeVisible();

  await page.getByRole('link', { name: 'Your tickets' }).click();
  await expect(page.getByRole('heading', { name: 'Your tickets' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'E2E Summer Night' })).toBeVisible();
  await expect(page.getByText('Confirmed')).toBeVisible();
  await expect(page.getByText('2 tickets')).toBeVisible();

  await page.getByRole('button', { name: 'Cancel booking' }).click();
  await expect(page.getByRole('heading', { name: 'Cancel this booking?' })).toBeVisible();
  await page.getByRole('button', { name: 'Yes, cancel booking' }).click();

  await expect(page.getByText('Booking cancelled.')).toBeVisible();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(page.getByText('Seats returned to the pool.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel booking' })).toHaveCount(0);

  await page.getByRole('link', { name: "What's on" }).click();
  await page.getByLabel('Name', { exact: true }).fill('E2E Summer');
  const restoredCard = page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name: 'E2E Summer Night' }) });
  await expect(restoredCard.getByText('40 seats left')).toBeVisible();
});

test('a refresh during a temporary API failure keeps the session', async ({ page }) => {
  const suffix = Date.now();
  const email = `e2e-refresh-${suffix}@test.dev`;

  await page.goto('/register');
  await page.getByLabel('Name', { exact: true }).fill('Refresh User');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('Password123!');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: "What's on" })).toBeVisible();

  // Simulate the transient Neon 500 that used to wipe the stored token.
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({
        error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
      }),
    }),
  );

  await page.reload();

  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await expect(page.getByRole('heading', { name: "What's on" })).toBeVisible();
  expect(
    await page.evaluate(() => Boolean(localStorage.getItem('turnstile.token'))),
  ).toBe(true);
});
