#!/usr/bin/env bash
set -euo pipefail

CAPTURE_URL="${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
CAPTURE_DIR="${CAPTURE_DIR:?Set CAPTURE_DIR to an output directory outside the source tree}"
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
PLAYWRIGHT_HOME="${HOME}/.local/share/omgithub-playwright"
/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
/usr/bin/time -p bash -n "$PROJECT_DIR/capture.sh"

/usr/bin/time -p node --input-type=module - "$CAPTURE_URL" "$CAPTURE_DIR" "$PLAYWRIGHT_HOME" <<'NODE'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const [url, output, runtime] = process.argv.slice(2)
const require = createRequire(join(runtime, 'package.json'))
let chromium
try {
  ({ chromium } = require('playwright'))
} catch (error) {
  console.error(`Browser automation dependency unavailable: ${error.message}`)
  process.exit(75)
}

let browser
let status = 0
const temporary = error => {
  const message = String(error?.message || error)
  return /timeout|net::|target closed|browser.*closed|connection.*closed|crash|temporar|navigation.*interrupted/i.test(message)
}
try {
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
      headless: true,
      timeout: 30000,
      args: ['--no-sandbox', '--disable-dev-shm-usage']
    })
  } catch (error) {
    console.error(`Temporary browser launch failure: ${error.message}`)
    process.exitCode = 75
    throw error
  }

  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
    const pageErrors = []
    page.on('pageerror', error => pageErrors.push(error.message))
    let response
    try {
      response = await page.goto(url, { waitUntil: 'load', timeout: 45000 })
    } catch (error) {
      console.error(`Navigation failed for ${name}: ${error.message}`)
      if (!process.exitCode) process.exitCode = temporary(error) ? 75 : 1
      await page.close().catch(() => {})
      throw error
    }
    if (!response || !response.ok()) {
      const code = response?.status()
      console.error(`Preview returned HTTP ${code ?? 'no response'} for ${name}`)
      process.exitCode = !response || [408, 429, 500, 502, 503, 504].includes(code) ? 75 : 1
      await page.close()
      throw new Error(`Preview HTTP failure: ${code ?? 'no response'}`)
    }

    try {
      await page.locator('canvas#game').waitFor({ state: 'visible', timeout: 15000 })
      await page.locator('#menu h1').waitFor({ state: 'visible', timeout: 15000 })
      await page.waitForFunction(() => {
        const canvas = document.querySelector('canvas#game')
        return canvas && canvas.width > 0 && canvas.height > 0 && document.fonts.status === 'loaded'
      }, { timeout: 15000 })
      await page.waitForTimeout(300)
      if (pageErrors.length) throw new Error(`Page runtime error: ${pageErrors.join('; ')}`)
      const enter = page.locator('#start')
      if (await enter.isVisible()) await enter.click()
      await page.waitForFunction(() => document.querySelector('#menu')?.classList.contains('hide'), { timeout: 5000 })
      await page.waitForTimeout(500)
      await page.screenshot({ path: join(output, `final-${name}.png`), fullPage: false, timeout: 30000 })
      console.log(`Captured rendered ${name} view at ${width}x${height}: ${join(output, `final-${name}.png`)}`)
    } catch (error) {
      console.error(`Rendering or capture defect in ${name}: ${error.message}`)
      if (!process.exitCode) process.exitCode = temporary(error) ? 75 : 1
      await page.close().catch(() => {})
      throw error
    }
    await page.close()
  }
} catch (error) {
  if (!process.exitCode) process.exitCode = temporary(error) ? 75 : 1
} finally {
  if (browser) {
    try { await browser.close() }
    catch (error) {
      console.error(`Could not close capture browser: ${error.message}`)
      process.exitCode ||= 75
    }
  }
}
NODE
