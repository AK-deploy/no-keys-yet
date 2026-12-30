// The pictures for the write-up: one whole shift, its evals, the loop in the version before, and one eval's own results.
//   node observe/pictures.mjs OUT PROJECT GOOD_TRACE LOOP_TRACE TASK_NAME
import { readFileSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { createRequire } from 'node:module'
const { chromium } = createRequire(homedir() + '/pw/')('playwright')
const [out, project, good, loop, task] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2, colorScheme: 'light' })
await page.goto('http://localhost:3000/', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(6000)
if (await page.locator('input[type=password], input[name=email]').count()) {
  await page.locator('input[name=email], input[type=email]').first().fill('judge@no-keys-yet.test')
  await page.locator('input[type=password]').first().fill(readFileSync(homedir() + '/.pw', 'utf8').trim())
  await page.keyboard.press('Enter')
  await page.waitForTimeout(8000)
}
const shot = async (name, clip) => { await page.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg', clip }); console.log(name, page.url()) }
const open = async where => { await page.goto('http://localhost:3000' + where, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(10000) }
await open(`/dashboard/observe/${project}/trace/${good}`); await shot('trace')
await page.getByText('Evals', { exact: true }).last().click().catch(e => console.log('no evals tab', e.message.slice(0, 80)))
await page.waitForTimeout(4000); await shot('trace-evals')
await open(`/dashboard/observe/${project}/trace/${loop}`); await shot('loop-page')
await shot('loop', { x: 0, y: 516, width: 575, height: 344 })
await open('/dashboard/tasks'); await page.getByText(task).first().click(); await page.waitForTimeout(8000); await shot('task')
for (const tab of ['Usage', 'Logs', 'Results']) if (await page.getByText(tab, { exact: true }).count()) { await page.getByText(tab, { exact: true }).last().click(); await page.waitForTimeout(5000); await shot('task-' + tab.toLowerCase()) }
await browser.close()
