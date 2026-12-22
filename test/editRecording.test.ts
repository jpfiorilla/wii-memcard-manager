import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { renamedStem, renameRecordingFile, restoreRecording, snapshotRecording } from '../electron/main/editRecording'
import {
  decodeMeleeSaveBlock,
  decodeTmceExportHeader,
  encodeMeleeSaveBlock,
  meleeChecksum,
  renameTmceRecording,
  sanitizeTmceName,
} from '../electron/main/gcmemcard/tmceExportHeader'
import { readExportBuffer, readSavestate } from '../electron/main/preview/readSavestate'
import { GOLDEN_DK_HIGH_UPB_GCI_PATH, GOLDEN_DK_LOW_UPB_GCI_PATH } from './golden-dk-gci.test'

const golden = fs.readFileSync(GOLDEN_DK_HIGH_UPB_GCI_PATH)

describe('renaming inside a savestate', () => {
  it("encodes blocks exactly like the Wii's own files", () => {
    for (const file of [GOLDEN_DK_HIGH_UPB_GCI_PATH, GOLDEN_DK_LOW_UPB_GCI_PATH]) {
      const original = fs.readFileSync(file).subarray(0x1eb0, 0x1eb0 + 400)
      const block = Uint8Array.from(original)
      expect(decodeMeleeSaveBlock(block)).toBe(true)
      encodeMeleeSaveBlock(block)
      expect(Buffer.from(block).equals(original)).toBe(true)
    }
  })

  it('gives back the original file, byte for byte, when renamed back', () => {
    const renamed = renameTmceRecording(golden, 'edgeguard, he goes high (1)')!
    expect(renamed.equals(golden)).toBe(false)
    expect(renameTmceRecording(renamed, 'DK high upB')!.equals(golden)).toBe(true)
  })

  it('changes both names and nothing else', () => {
    const renamed = renameTmceRecording(golden, 'recovers high')!
    expect(decodeTmceExportHeader(renamed)).toEqual({ ...decodeTmceExportHeader(golden)!, name: 'recovers high' })
    expect(renamed.subarray(0x60, 0x80).toString('latin1').replace(/\0+$/, '')).toBe('recovers high')
    expect(Buffer.from(meleeChecksum(renamed.subarray(0x40, 0x1e80))).equals(renamed.subarray(0x1e80, 0x1e90))).toBe(true)
    expect(readSavestate(renamed)).toEqual(readSavestate(golden))
    const [a, b] = [readExportBuffer(golden)!, readExportBuffer(renamed)!]
    a.fill(0, 23, 55)
    b.fill(0, 23, 55)
    expect(a.equals(b)).toBe(true)
    // The identity TM Sync matches deletions by.
    expect(renamed.subarray(0, 0x60).equals(golden.subarray(0, 0x60))).toBe(true)
  })

  it('only keeps what TM:CE can type, up to 31 characters', () => {
    expect(sanitizeTmceName("  he's: high/low? ")).toBe('hes highlow')
    expect(sanitizeTmceName('high / again')).toBe('high again')
    expect(sanitizeTmceName('x'.repeat(50))).toHaveLength(31)
    expect(sanitizeTmceName('日本')).toBeNull()
    expect(renameTmceRecording(golden, 'a/b')).toBeNull()
    expect(renameTmceRecording(Buffer.alloc(40_000), 'ok')).toBeNull()
  })
})

describe('recording files', () => {
  let dir: string
  const made = new Date('2026-12-20T12:00:00.250Z')
  beforeEach(() => (dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edit-rec-'))))
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))
  const put = (name: string) => {
    const file = path.join(dir, name)
    fs.writeFileSync(file, golden)
    fs.utimesSync(file, made, made)
    return file
  }

  it('renames the file too, keeping its date stamp and its place in Latest', async () => {
    const r = await renameRecordingFile(put('DK high upB - 2026.12.20.gci'), 'recovers high')
    expect(fs.readdirSync(dir)).toEqual(['recovers high - 2026.12.20.gci'])
    expect(decodeTmceExportHeader(fs.readFileSync(r.path))!.name).toBe('recovers high')
    expect(fs.statSync(r.path).mtimeMs).toBe(made.getTime())
  })

  it('never overwrites another recording', async () => {
    const other = put('same - 2026.12.20.gci')
    fs.writeFileSync(other, 'other')
    await renameRecordingFile(put('DK high upB - 2026.12.20.gci'), 'same')
    expect(fs.readFileSync(other, 'utf8')).toBe('other')
    expect(fs.readdirSync(dir).sort()).toEqual(['same - 2026.12.20 (2).gci', 'same - 2026.12.20.gci'])
  })

  it('leaves the file alone when the name is unusable', async () => {
    const file = put('DK high upB.gci')
    await expect(renameRecordingFile(file, '???')).rejects.toThrow()
    expect(fs.readFileSync(file).equals(golden)).toBe(true)
  })

  it('leaves unrelated file names alone, and never hides one behind a dot', () => {
    expect(renamedStem('my save', 'fox DL 1.14', 'new')).toBe('my save')
    expect(renamedStem('fox - 2026.12.20', 'fox', '.new')).toBe('fox - 2026.12.20')
  })

  it('puts back a deleted recording as it was', async () => {
    const file = put('a.gci')
    const snapshot = await snapshotRecording(file)
    fs.unlinkSync(file)
    expect(await restoreRecording(file, snapshot)).toBe(file)
    expect(fs.readFileSync(file).equals(golden)).toBe(true)
    expect(fs.statSync(file).mtimeMs).toBe(made.getTime())
  })
})
