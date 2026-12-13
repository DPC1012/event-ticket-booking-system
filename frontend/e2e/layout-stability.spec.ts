import { expect, test, type Page } from '@playwright/test'

// Playwright hides scrollbars by default, which makes them zero-width and
// masks horizontal layout shifts. This spec needs real scrollbar geometry.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

interface LayoutMetrics {
  clientWidth: number
  headerLeft: number
  scrolls: boolean
}

async function measureLayout(page: Page): Promise<LayoutMetrics> {
  return page.evaluate(() => {
    const headerContent = document.querySelector('header > div')

    if (!(headerContent instanceof HTMLElement)) {
      throw new Error('Header content not found')
    }

    return {
      clientWidth: document.documentElement.clientWidth,
      headerLeft: Math.round(headerContent.getBoundingClientRect().left * 10) / 10,
      scrolls: document.documentElement.scrollHeight > window.innerHeight,
    }
  })
}

test('the layout does not shift when one page scrolls and the other does not', async ({ page }) => {
  const suffix = Date.now()

  // Narrow enough that the events page is taller than the viewport, but the
  // empty tickets page is not.
  await page.setViewportSize({ width: 900, height: 700 })

  await page.goto('/register')
  await page.getByLabel('Name', { exact: true }).fill('Layout User')
  await page.getByLabel('Email', { exact: true }).fill(`layout-${suffix}@test.dev`)
  await page.getByLabel('Password', { exact: true }).fill('Password123!')
  await page.getByRole('button', { name: 'Create account' }).click()

  await expect(page.getByRole('heading', { name: "What's on" })).toBeVisible()

  await page.getByRole('link', { name: 'Your tickets' }).click()
  await expect(page.getByRole('heading', { name: 'Your tickets' })).toBeVisible()
  await expect(page.getByText("You haven't booked anything yet.")).toBeVisible()

  const tickets = await measureLayout(page)

  await page.getByRole('link', { name: "What's on" }).click()
  await expect(page.getByRole('heading', { name: 'E2E Summer Night' })).toBeVisible()

  const events = await measureLayout(page)

  expect(tickets.scrolls, 'the empty tickets page should not scroll').toBe(false)
  expect(events.scrolls, 'the events page should scroll at this viewport size').toBe(true)

  expect(tickets.clientWidth, 'the viewport width should not change between pages').toBe(
    events.clientWidth,
  )
  expect(tickets.headerLeft, 'the header should stay in the same horizontal position').toBe(
    events.headerLeft,
  )
})
