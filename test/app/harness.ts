import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { _electron, type ElectronApplication, type Locator, type Page } from 'playwright'

const ROOT = path.resolve(__dirname, '../..')
const GCI = path.join(ROOT, 'test/fixtures/golden/dk-high-upB.gci')
/** Where a .gci keeps the save's own file name. */
const FILENAME_AT = 8

export type App = {
  electron: ElectronApplication
  page: Page
  dir: string
  /** The scenarios in the list or grid. */
  rows: Locator
  /** Fails if the page itself scrolls, in any window size. */
  pageScrolls: () => Promise<boolean>
  resize: (width: number, height: number) => Promise<void>
  /** What the "choose a folder" window answers from now on. */
  answerFolder: (folder: string) => Promise<void>
  errors: string[]
  close: () => Promise<void>
  /** Quits the way they would, and opens it again. */
  reopen: () => Promise<App>
}

/** Starts the built app in its own empty home, with `count` scenarios in its folder. */
export async function startApp({ count = 25, settings = {} }: { count?: number; settings?: object } = {}): Promise<App> {
  const dir = makeHome(count, settings)
  return launch(dir, count)
}

function makeHome(count: number, settings: object): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wmm-app-'))
  const scenarios = path.join(dir, 'scenarios')
  const userData = path.join(dir, 'user-data')
  for (const d of [scenarios, userData, path.join(dir, 'home')]) fs.mkdirSync(d)
  for (let i = 0; i < count; i++) {
    const gci = fs.readFileSync(GCI)
    // Each one a save of its own, not a copy of the first.
    gci.write(String(i).padStart(4, '0'), FILENAME_AT + 20, 'latin1')
    const file = path.join(scenarios, `scenario ${i}.gci`)
    fs.writeFileSync(file, gci)
    const made = new Date(Date.UTC(2026, 0, 1) - i * 60_000)
    fs.utimesSync(file, made, made)
  }
  fs.writeFileSync(
    path.join(userData, 'memcard-user-settings.json'),
    JSON.stringify({ gciFolder: scenarios, stagingDir: path.join(dir, 'staging'), wiiSyncEnabled: false, autoCopyToSd: false, ...settings }),
  )

  return dir
}

async function launch(dir: string, count: number): Promise<App> {
  const userData = path.join(dir, 'user-data')
  const electron = await _electron.launch({
    args: [ROOT, `--user-data-dir=${userData}`, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])],
    env: { ...(process.env as Record<string, string>), NODE_ENV: 'production', HOME: path.join(dir, 'home') },
  })
  const page = await electron.firstWindow()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const rows = page.locator('aside [aria-pressed][data-track^="Pick savestate"]')
  if (count) await rows.first().waitFor()

  return {
    electron,
    page,
    dir,
    rows,
    errors,
    pageScrolls: () => page.evaluate(() => document.scrollingElement!.scrollHeight > document.scrollingElement!.clientHeight),
    resize: async (width, height) => {
      await electron.evaluate(({ BrowserWindow }, [w, h]) => {
        const win = BrowserWindow.getAllWindows()[0]
        win.unmaximize()
        win.setContentSize(w, h)
      }, [width, height])
      await page.waitForFunction((w) => innerWidth === w, width)
    },
    answerFolder: (folder) =>
      electron.evaluate(({ dialog }, f) => {
        dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: [f] })) as typeof dialog.showOpenDialog
      }, folder),
    reopen: async () => {
      const gone = new Promise((resolve) => electron.process().once('exit', resolve))
      await electron.evaluate(({ app }) => app.quit()).catch(() => {})
      await gone
      return launch(dir, count)
    },
    close: async () => {
      const gone = new Promise((resolve) => electron.process().once('exit', resolve))
      await electron.evaluate(({ app }) => app.exit(0)).catch(() => {})
      await gone
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
    },
  }
}
