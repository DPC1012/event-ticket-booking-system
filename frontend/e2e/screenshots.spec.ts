import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const screenshotsDir = path.join(process.cwd(), '..', 'docs', 'screenshots');

async function shot(page: import('@playwright/test').Page, name: string) {
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(screenshotsDir, name) });
}

test.beforeAll(async () => {
  mkdirSync(screenshotsDir, { recursive: true });
});

test('capture the main screens for the README', async ({ page }) => {
  const suffix = Date.now();
  const email = `shots-user-${suffix}@test.dev`;

  await page.setViewportSize({ width: 1280, height: 800 });

  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await shot(page, '01-login.png');

  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page.getByRole('heading', { name: 'Create account' })).toBeVisible();
  await shot(page, '02-register.png');

  await page.getByLabel('Name', { exact: true }).fill('Screenshot User');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('Password123!');
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('heading', { name: 'E2E Summer Night' })).toBeVisible();
  await shot(page, '03-events-dashboard.png');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'E2E Summer Night' })).toBeVisible();
  await shot(page, '04-events-dashboard-mobile.png');

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const card = page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name: 'E2E Summer Night' }) });
  await card.getByRole('button', { name: 'Book seats' }).click();
  await expect(page.getByRole('heading', { name: /Book seats/ })).toBeVisible();
  await page.getByLabel('Number of seats').fill('2');
  await expect(page.getByText('Total $51.00')).toBeVisible();
  await shot(page, '05-book-dialog.png');

  await page.getByRole('button', { name: 'Book 2 seats' }).click();
  await expect(page.getByText('Booked 2 seats for E2E Summer Night.')).toBeVisible();

  await page.getByRole('link', { name: 'Your tickets' }).click();
  await expect(page.getByText('Confirmed', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel booking' }).click();
  await expect(page.getByRole('heading', { name: 'Cancel this booking?' })).toBeVisible();
  await page.getByRole('button', { name: 'Yes, cancel booking' }).click();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  await shot(page, '06-my-bookings-cancelled.png');

  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('admin@e2e.test');
  await page.getByLabel('Password', { exact: true }).fill('AdminPass123!');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('link', { name: 'Manage events' })).toBeVisible();

  await page.getByRole('link', { name: 'Manage events' }).click();
  await expect(page.getByRole('heading', { name: 'Manage events' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'E2E Winter Gala' })).toBeVisible();
  await shot(page, '07-admin-events.png');

  await page.getByRole('link', { name: 'Create event' }).click();
  await expect(page.getByRole('heading', { name: 'Create event' })).toBeVisible();
  await page.getByLabel('Event code').fill(`SHOT-${suffix}`);
  await page.getByLabel('Event name').fill('Screenshot Evening');
  await page.getByLabel('Venue').fill('The Warehouse');
  await page.getByLabel('Category').fill('concert');
  await page.getByLabel('Date and time').fill('2027-10-03T19:30');
  await page.getByLabel('Ticket price').fill('30');
  await page.getByLabel('Seats', { exact: true }).fill('80');
  await shot(page, '08-event-form.png');

  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { name: 'Manage events' })).toBeVisible();

  const summerRow = page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name: 'E2E Summer Night' }) });
  await summerRow.getByRole('button', { name: 'Add seats to E2E Summer Night' }).click();
  await expect(page.getByRole('heading', { name: 'Add seats' })).toBeVisible();
  await shot(page, '09-add-seats-dialog.png');
});
