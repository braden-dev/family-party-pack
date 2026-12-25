import { chromium, webkit } from 'playwright'

export const useWebKit = process.env.BROWSER_ENGINE === 'webkit'
export function launchBrowser() {
  return useWebKit
    ? webkit.launch()
    : chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
}
