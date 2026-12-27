/**
 * Recordings deleted on the Wii come out of the recordings folder too. Each card the Wii pulls is
 * remembered by its ETag (which saves it held). Before its next pull, TM Sync uploads the
 * directory of the card it has now plus that ETag; any recording the Mac sent that's gone is
 * moved into "Deleted on Wii/" in the recordings folder (never deleted outright), and the card is
 * rebuilt before the Wii asks for it, so it doesn't come back. The SD-card path does the same
 * when the Wii's card is read off the SD card.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { app } from 'electron'
import { findDeletedOnWii, savesInCardDirectory, type CardSave } from './cardDirectory'
import { DELETED_ON_WII_DIR, indexedSaves, scanLibrary } from './recordingLibrary'
import { readUserSettings } from './userSettings'
import { say } from './messages'
import { trashChanged } from './trash/changed'
import { track } from './usage'
import { writeWhole } from './wholeFile'

const MAX_SNAPSHOTS = 12
type Snapshot = { at: string; saves: CardSave[] }
const snapshotsFile = () => path.join(app.getPath('userData'), 'delivered-cards.json')
const cleanTag = (etag: string) => etag.trim().replace(/^W\//, '').replace(/^"|"$/g, '')

async function readSnapshots(): Promise<Record<string, Snapshot>> {
  try {
    return JSON.parse(await fs.readFile(snapshotsFile(), 'utf8')) as Record<string, Snapshot>
  } catch {
    return {}
  }
}

/** Remember which saves were on a card the Wii now has (pulled over Wi-Fi or copied to its SD card). */
export async function rememberDeliveredCard(etag: string, card: Buffer) {
  const saves = savesInCardDirectory(card)
  if (!saves) return
  await rememberSaves(etag, saves)
}

async function rememberSaves(etag: string, saves: CardSave[]) {
  const all = await readSnapshots()
  all[cleanTag(etag)] = { at: new Date().toISOString(), saves }
  const newest = Object.entries(all)
    .sort((a, b) => b[1].at.localeCompare(a[1].at))
    .slice(0, MAX_SNAPSHOTS)
  try {
    await writeWhole(snapshotsFile(), JSON.stringify(Object.fromEntries(newest)))
  } catch (e) {
    console.warn('[wii-deletions] could not save delivered-cards.json', e)
  }
}

async function uniqueDest(dir: string, base: string): Promise<string> {
  const ext = path.extname(base)
  const stem = base.slice(0, base.length - ext.length)
  for (let i = 1; ; i++) {
    const candidate = path.join(dir, i === 1 ? base : `${stem} (${i})${ext}`)
    try {
      await fs.access(candidate)
    } catch {
      return candidate
    }
  }
}

export type WiiCardCheck = { moved: string[] } | { skipped: string }

/**
 * Compares the Wii's card directory with the card it was sent under `etag`, and moves recordings
 * deleted on the Wii into "Deleted on Wii/". Resolves once the files are moved.
 */
export async function applyWiiCardDirectory(dir: Buffer, etag: string): Promise<WiiCardCheck> {
  const sent = (await readSnapshots())[cleanTag(etag)]
  if (!sent) return { skipped: `no record of the card with ETag ${etag}` }
  const onWii = savesInCardDirectory(dir)
  if (!onWii) return { skipped: "the Wii's card directory didn't pass its checksum" }
  const found = findDeletedOnWii(sent.saves, onWii)
  if ('refused' in found) {
    console.warn(`[wii-deletions] not moving anything: ${found.refused}`)
    track('flow', 'Deleted on Wii: refused', found.refused)
    return { skipped: found.refused }
  }
  if (!found.deleted.length) return { moved: [] }

  const s = await readUserSettings()
  if (!s.gciFolder) return { skipped: 'no recordings folder chosen' }
  await scanLibrary(s.gciFolder, { includeArchive: true, mainCharacter: s.mainCharacter, gameCode: 'GTME' })
  const files = await indexedSaves(s.gciFolder)
  const target = path.join(s.gciFolder, DELETED_ON_WII_DIR)
  const moved: string[] = []
  const at = new Date().toISOString()
  const logLines: string[] = []
  const done = new Set<string>()
  for (const save of found.deleted) {
    const matches = files.filter((f) => f.gameCode === save.gameCode && f.saveName === save.saveName)
    if (matches.length !== 1) {
      console.warn(`[wii-deletions] ${save.saveName}: ${matches.length} matching files in the recordings folder, leaving them`)
      continue
    }
    try {
      await fs.mkdir(target, { recursive: true })
      const dest = await uniqueDest(target, path.basename(matches[0].path))
      await fs.rename(matches[0].path, dest)
      moved.push(path.basename(matches[0].path, '.gci'))
      done.add(save.saveName)
      logLines.push(JSON.stringify({ at, from: matches[0].path, to: dest, saveName: save.saveName }))
      console.log(`[wii-deletions] deleted on the Wii: ${matches[0].path} -> ${dest}`)
    } catch (e) {
      console.error(`[wii-deletions] could not move ${matches[0].path}`, e)
    }
  }
  if (logLines.length) {
    // The Wii can say so again before it has the next card, and by then you could've put one back.
    await rememberSaves(etag, sent.saves.filter((s) => !done.has(s.saveName)))
    await fs.appendFile(path.join(target, '.deleted-on-wii-log.jsonl'), logLines.join('\n') + '\n').catch(() => null)
    track('flow', 'Deleted on Wii: moved', String(moved.length))
    trashChanged()
    await say({ about: 'deletedOnWii', names: moved })
  }
  return { moved }
}
