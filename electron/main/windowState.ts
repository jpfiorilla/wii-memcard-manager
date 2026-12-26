/** Where the window was, so it opens there again. */
import fs from 'node:fs'

type Box = { x: number; y: number; width: number; height: number }
export type WindowState = Box & { isMaximized: boolean; isFullScreen: boolean }

const isNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
/** Enough of the top of the window has to be on a screen to take hold of it. */
const GRABBABLE = 100

/** Null when there's nothing kept, or it's on a screen that isn't there anymore. */
export function readWindowState(file: string, screens: Box[]): WindowState | null {
  try {
    const s = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (![s.x, s.y, s.width, s.height].every(isNumber)) return null
    const isThere = screens.some((d) => Math.min(s.x + s.width, d.x + d.width) - Math.max(s.x, d.x) >= GRABBABLE && s.y >= d.y && s.y <= d.y + d.height - GRABBABLE)
    return isThere ? { x: s.x, y: s.y, width: s.width, height: s.height, isMaximized: s.isMaximized === true, isFullScreen: s.isFullScreen === true } : null
  } catch {
    return null
  }
}

export function writeWindowState(file: string, state: WindowState): void {
  try {
    fs.writeFileSync(file, JSON.stringify(state))
  } catch {
    /* it only opens where it used to */
  }
}
