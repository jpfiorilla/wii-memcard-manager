import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { loadConfig } from '../electron/main/clipper/config'

let dir: string
let file: string
const write = (data: unknown) => fs.writeFileSync(file, JSON.stringify(data))
const read = () => JSON.parse(fs.readFileSync(file, 'utf8'))

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wmm-clipper-'))
  file = path.join(dir, 'clipper.json')
})
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

const savestates = (frames: number) => ({ enabled: false, button: 'dpad-left', frames, slots: 3 })

describe('Auto-Improover length', () => {
  it('is 7 seconds for a new settings file', () => {
    expect(loadConfig(file).savestates.frames).toBe(420)
  })

  it('moves the old 6 second default to 7 and keeps everything else', () => {
    write({ mirror: { ip: '10.0.0.5' }, savestates: savestates(360) })
    expect(loadConfig(file).savestates).toEqual(savestates(420))
    expect(read().mirror).toEqual({ ip: '10.0.0.5' })
  })

  it('leaves a length someone picked alone', () => {
    write({ savestates: savestates(600) })
    expect(loadConfig(file).savestates.frames).toBe(600)
  })

  it('lets you go back to 6 afterwards', () => {
    write({ savestates: savestates(360) })
    loadConfig(file)
    write({ ...read(), savestates: savestates(360) })
    expect(loadConfig(file).savestates.frames).toBe(360)
  })
})
