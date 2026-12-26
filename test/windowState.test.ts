import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { expect, it } from 'vitest'
import { readWindowState, writeWindowState } from '../electron/main/windowState'

const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'wmm-window-')), 'window-state.json')
const laptop = { x: 0, y: 25, width: 1512, height: 900 }
const desk = { x: 1512, y: 0, width: 2560, height: 1400 }
const state = { x: 1700, y: 100, width: 1200, height: 800, isMaximized: false, isFullScreen: true }

it('opens where it was, unless that screen is gone or the file is broken', () => {
  expect(readWindowState(file, [laptop])).toBeNull()
  writeWindowState(file, state)
  expect(readWindowState(file, [laptop, desk])).toEqual(state)
  expect(readWindowState(file, [laptop])).toBeNull()
  // The title bar above the screen can't be grabbed.
  writeWindowState(file, { ...state, x: 100, y: -400 })
  expect(readWindowState(file, [laptop])).toBeNull()
  fs.writeFileSync(file, '{oops')
  expect(readWindowState(file, [laptop])).toBeNull()
})
