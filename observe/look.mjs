// Signs in to the copy on this machine with the password that never leaves it, and photographs pages.
//   node observe/look.mjs OUT /dashboard/observe=traces ...
import { readFileSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { createRequire } from 'node:module'
const { chromium } = createRequire(homedir() + '/pw/')('playwright')
const [out, ...pages] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1.5, colorScheme: 'light' })
await page.goto('http://localhost:3000/', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(6000)
if (await page.locator('input[type=password], input[name=email]').count()) {
  await page.locator('input[name=email], input[type=email]').first().fill('judge@no-keys-yet.test')
  await page.locator('input[type=password]').first().fill(readFileSync(homedir() + '/.pw', 'utf8').trim())
  await page.keyboard.press('Enter')
  await page.waitForTimeout(8000)
}
console.log('signed in at', page.url())
for (const p of pages) {
  const [where, name] = p.split('=')
  await page.goto('http://localhost:3000' + where, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(9000)
  await page.screenshot({ path: `${out}/${name}.jpg`, quality: 82, type: 'jpeg' })
  console.log(name, page.url())
}
await browser.close()
