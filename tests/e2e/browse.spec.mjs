import { test, expect } from '@playwright/test'
import fs from 'node:fs'

const recipeCount = fs.readdirSync(new URL('../../_recipes/', import.meta.url)).filter((f) => f.endsWith('.md')).length

test('home page shows today’s picks and recent recipes that open', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1, name: 'Batchelder Recipes' })).toBeAttached()
  await expect(page.getByRole('heading', { name: 'Today’s picks' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Recently added' })).toBeVisible()

  const card = page.locator('.card').first()
  const title = (await card.locator('.card-title').textContent()).trim()
  await card.click()
  await expect(page.locator('h1')).toHaveText(title)
})

test('home search box opens search results', async ({ page }) => {
  await page.goto('./')
  const box = page.getByRole('searchbox', { name: 'Search recipes' })
  await box.fill('gumbo')
  await box.press('Enter')
  await expect(page).toHaveURL(/search\/\?q=gumbo$/)
  await expect(page.locator('[data-results] .card:visible .card-title').first()).toHaveText('Gumbo')
})

test('a category chip on the home page shows that category', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('navigation', { name: 'Categories' }).getByRole('link', { name: 'Soups' }).click()
  await expect(page).toHaveURL(/search\/\?tag=soup$/)
  const shown = page.locator('[data-results] .card:visible')
  await expect(shown.first()).toBeVisible()
  for (const tags of await shown.evaluateAll((cards) => cards.map((card) => card.dataset.tags))) {
    expect(tags.split(' ')).toContain('soup')
  }
})

test('A–Z page lists every recipe', async ({ page }) => {
  await page.goto('list/')
  await expect(page.locator('.index li')).toHaveCount(recipeCount)
  await page.getByRole('link', { name: /^Gumbo/ }).click()
  await expect(page).toHaveURL(/recipes\/gumbo\/$/)
})

test('Browse page has a section per tag, and its chips jump to them', async ({ page }) => {
  await page.goto('tags/')
  await expect(page.locator('h2#soup')).toBeVisible()
  await expect(page.locator('h2#dessert')).toBeVisible()
  await page.getByRole('navigation', { name: 'Jump to a tag' }).getByRole('link', { name: 'dessert', exact: true }).click()
  await expect(page).toHaveURL(/tags\/#dessert$/)
})

test('phones get tabs along the bottom; desktops get links in the top bar', async ({ page, isMobile }) => {
  await page.goto('./')
  const tabbar = page.locator('.tabbar')
  const topnav = page.locator('.topnav')
  if (isMobile) {
    await expect(tabbar).toBeVisible()
    await expect(topnav).toBeHidden()
  } else {
    await expect(topnav).toBeVisible()
    await expect(tabbar).toBeHidden()
  }

  const nav = isMobile ? tabbar : topnav
  await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
  await nav.getByRole('link', { name: 'Browse' }).click()
  await expect(page).toHaveURL(/tags\/$/)
  await expect(nav.getByRole('link', { name: 'Browse' })).toHaveAttribute('aria-current', 'page')
})

test('unknown address shows the 404 page', async ({ page }) => {
  const response = await page.goto('recipes/not-a-real-recipe/')
  expect(response.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Error 404' })).toBeVisible()
})

test('less common categories are folded under More categories', async ({ page }) => {
  await page.goto('./')
  const nav = page.getByRole('navigation', { name: 'Categories' })
  await expect(nav.getByRole('link', { name: 'Appetizers' })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Meat' })).toBeHidden()
  await nav.getByText('More categories').click()
  await nav.getByRole('link', { name: 'Meat' }).click()
  await expect(page).toHaveURL(/search\/\?tag=meat$/)
  await expect(page.getByRole('navigation', { name: 'Categories' }).getByRole('link', { name: 'Meat' })).toBeVisible()
})

test('today’s picks are four recipes that stay the same all day and change on another day', async ({ page }) => {
  const picks = () => page.locator('[data-picks] .card .card-title').allTextContents()

  await page.clock.install({ time: new Date('2026-03-10T09:00:00') })
  await page.goto('./')
  const monday = await picks()
  expect(monday).toHaveLength(4)
  expect(new Set(monday).size).toBe(4)

  await page.clock.setSystemTime(new Date('2026-03-10T21:30:00'))
  await page.reload()
  expect(await picks()).toEqual(monday)

  await page.clock.setSystemTime(new Date('2026-03-11T09:00:00'))
  await page.reload()
  expect(await picks()).not.toEqual(monday)
})

test('home and search tab have the search bar in the same place', async ({ page }) => {
  const box = () => page.getByRole('searchbox').boundingBox()
  await page.goto('./')
  const home = await box()
  await page.goto('search/')
  expect(await box()).toEqual(home)
})
