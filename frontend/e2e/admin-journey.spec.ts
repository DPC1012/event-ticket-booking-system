import { expect, type Page, test } from '@playwright/test';

function eventRow(page: Page, name: string) {
  return page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name, exact: true }) });
}

async function fillEventForm(
  page: Page,
  values: { code: string; name: string; seats: string },
) {
  await page.getByLabel('Event code').fill(values.code);
  await page.getByLabel('Event name').fill(values.name);
  await page.getByLabel('Venue').fill('The Warehouse');
  await page.getByLabel('Category').fill('concert');
  await page.getByLabel('Date and time').fill('2027-10-03T19:30');
  await page.getByLabel('Ticket price').fill('30');
  await page.getByLabel('Seats', { exact: true }).fill(values.seats);
}

test('admin journey: create, add seats, edit, guarded delete, delete', async ({ page }) => {
  const suffix = `${Date.now()}`.slice(-6);
  const createdName = `E2E Created ${suffix}`;
  const editedName = `E2E Edited ${suffix}`;
  const deletableName = `E2E Deletable ${suffix}`;

  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('admin@e2e.test');
  await page.getByLabel('Password', { exact: true }).fill('AdminPass123!');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByRole('heading', { name: "What's on" })).toBeVisible();

  await page.getByRole('link', { name: 'Manage events' }).click();
  await expect(page.getByRole('heading', { name: 'Manage events' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'E2E Winter Gala' })).toBeVisible();
  await expect(page.getByText('Past', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Create event' }).click();
  await expect(page.getByRole('heading', { name: 'Create event' })).toBeVisible();
  await fillEventForm(page, {
    code: `E2E-NEW-${suffix}`,
    name: createdName,
    seats: '80',
  });
  await page.getByRole('button', { name: 'Create event' }).click();

  await expect(page.getByRole('heading', { name: 'Manage events' })).toBeVisible();
  const createdRow = eventRow(page, createdName);
  await expect(createdRow.getByText('80 seats')).toBeVisible();

  await createdRow.getByRole('button', { name: `Add seats to ${createdName}` }).click();
  await expect(page.getByRole('heading', { name: 'Add seats' })).toBeVisible();
  await page.getByLabel('Seats to add').fill('10');
  await page.getByRole('button', { name: 'Add seats', exact: true }).click();
  await expect(eventRow(page, createdName).getByText('90 seats')).toBeVisible();

  await eventRow(page, createdName).getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByRole('heading', { name: 'Edit event' })).toBeVisible();
  await expect(page.getByLabel('Event name')).toHaveValue(createdName);
  await page.getByLabel('Event name').fill(editedName);
  await page.getByRole('button', { name: 'Save changes' }).click();

  await expect(page.getByRole('heading', { name: 'Manage events' })).toBeVisible();
  await expect(page.getByRole('heading', { name: editedName })).toBeVisible();

  await page.getByRole('link', { name: "What's on" }).click();
  await page.getByLabel('Name', { exact: true }).fill(editedName);
  const dashboardCard = page
    .locator('article')
    .filter({ has: page.getByRole('heading', { name: editedName, exact: true }) });
  await expect(dashboardCard.getByText('90 seats left')).toBeVisible();
  await dashboardCard.getByRole('button', { name: 'Book seats' }).click();
  await page.getByLabel('Number of seats').fill('1');
  await page.getByRole('button', { name: 'Book 1 seats' }).click();
  await expect(page.getByText(`Booked 1 seat for ${editedName}.`)).toBeVisible();

  await page.getByRole('link', { name: 'Manage events' }).click();
  const bookedRow = eventRow(page, editedName);
  await bookedRow.getByRole('button', { name: `Delete ${editedName}` }).click();
  await expect(page.getByRole('heading', { name: 'Delete event?' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete event' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Cannot delete an event that has bookings',
  );
  await expect(page.getByRole('heading', { name: 'Delete event?' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep event' }).click();

  await expect(page.getByRole('heading', { name: editedName })).toBeVisible();

  await page.getByRole('link', { name: 'Create event' }).click();
  await fillEventForm(page, {
    code: `E2E-DEL-${suffix}`,
    name: deletableName,
    seats: '10',
  });
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByRole('heading', { name: deletableName })).toBeVisible();

  await eventRow(page, deletableName)
    .getByRole('button', { name: `Delete ${deletableName}` })
    .click();
  await page.getByRole('button', { name: 'Delete event' }).click();
  await expect(page.getByRole('heading', { name: deletableName })).toHaveCount(0);
});
