/** The Trash: everything you deleted in the last 30 days, here or on the Wii, scenarios and clips together. */
import { ipcMain } from 'electron'
import { changed as clipsChanged } from '../clips'
import { asRecording, clipIdOf } from '../clips/ids'
import { clipWith, dropClips, setDeleted, trashedClips } from '../clips/store'
import { playlistsChanged } from '../memcard/broadcast'
import { scheduleAutoBatch } from '../memcard/build'
import { track } from '../usage'
import { readUserSettings } from '../userSettings'
import { trashChanged } from './changed'
import { deleteScenarioForGood, expiredBefore, expireScenarios, putBackScenario, trashedScenarios } from './store'

/** Newest first. */
async function list() {
  const scenarios = (await trashedScenarios()).map(({ id, name, path, opponent, opponentCostume, mtimeMs, deletedAt, isFromWii }) => ({
    id, name, path, opponent, opponentCostume, mtimeMs, trashed: { at: deletedAt, from: isFromWii ? ('wii' as const) : ('scenarios' as const) },
  }))
  const clips = (await trashedClips()).map((clip) => ({ ...asRecording(clip), trashed: { at: clip.deletedAt!, from: 'clips' as const } }))
  return [...scenarios, ...clips].sort((a, b) => b.trashed.at - a.trashed.at)
}

type PutBack = { done: { path: string; to: 'scenarios' | 'clips' }[]; error?: string }

/** What isn't in it anymore is passed over: then it's back already. */
export async function putBack(paths: string[]): Promise<PutBack> {
  const done: PutBack['done'] = []
  let error: string | undefined
  for (const at of paths) {
    try {
      const clip = clipIdOf(at)
      if (clip) {
        await setDeleted([clip], false)
        if (await clipWith(clip)) done.push({ path: at, to: 'clips' })
      } else {
        const file = await putBackScenario(at)
        if (file) done.push({ path: file, to: 'scenarios' })
      }
    } catch (e) {
      console.warn(`[trash] could not put back ${at}`, e)
      error ??= e instanceof Error ? e.message : String(e)
    }
  }
  if (done.length) {
    track('flow', 'Put back from the Trash', `${done.length}`)
    const { gciFolder } = await readUserSettings()
    if (done.some((d) => d.to === 'clips')) clipsChanged()
    if (gciFolder && done.some((d) => d.to === 'scenarios')) {
      playlistsChanged()
      scheduleAutoBatch(gciFolder)
    }
  }
  trashChanged()
  return { done, ...(error && { error }) }
}

async function deleteForGood(paths: string[]) {
  await dropClips(paths.flatMap((p) => clipIdOf(p) ?? []))
  for (const at of paths) if (!clipIdOf(at)) await deleteScenarioForGood(at)
  trashChanged()
}

async function expire() {
  const before = await expiredBefore()
  if (!before) return
  const old = (await trashedClips()).filter((c) => c.deletedAt! < before)
  await dropClips(old.map((c) => c.id))
  const went = await expireScenarios(before)
  if (!old.length && !went) return
  console.log(`[trash] after 30 days: ${went} scenarios to the computer's Trash, ${old.length} clips gone`)
  trashChanged()
}

const LOOK_EVERY_MS = 6 * 60 * 60 * 1000

/** The app stays open for weeks, so it doesn't only look when it starts. */
export function startTrash() {
  const look = () => void expire().catch((e) => console.warn('[trash] could not look for old ones', e))
  look()
  setInterval(look, LOOK_EVERY_MS)
}

export function registerTrashIpc() {
  ipcMain.handle('trash:list', list)
  ipcMain.handle('trash:putBack', (_e, paths: string[]) => putBack(paths))
  ipcMain.handle('trash:delete', (_e, paths: string[]) => deleteForGood(paths))
}
