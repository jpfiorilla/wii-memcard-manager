import fs from 'node:fs'
import path from 'node:path'
import { app } from 'electron'
import { filenameString } from '../gcmemcard/dentry'
import { parseGciFile } from '../gcmemcard/gci'
import { tagsInName } from './playerTags'
import { withKnownTag, type PlayerNames, type WhoPlayed } from './whoPlayed'

/** By the save's own id (`Recording.id`), so it survives renaming and filing. `replay` is missing for ones only named by hand. */
export type ScenarioPlayers = Record<string, WhoPlayed & { replay?: string }>
/** Tags given to connect codes by hand. */
export type CodeTags = Record<string, string>

const playersFile = () => path.join(app.getPath('userData'), 'scenario-players.json')
const codesFile = () => path.join(app.getPath('userData'), 'player-tags.json')

function read<T extends object>(file: string): T {
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as T) : ({} as T)
}

function write(file: string, data: unknown) {
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(data))
  fs.renameSync(`${file}.tmp`, file)
}

/** Remembers who played in the game these scenarios were made from. Never throws. */
export function rememberPlayers(gciPaths: string[], who: WhoPlayed | null, replay: string) {
  if (!who || !gciPaths.length) return
  try {
    const all = read<ScenarioPlayers>(playersFile())
    for (const gciPath of gciPaths) {
      const gci = parseGciFile(fs.readFileSync(gciPath))
      if (gci.ok) all[filenameString(gci.value.dentry)] = { ...who, replay: path.basename(replay) }
    }
    write(playersFile(), all)
  } catch (e) {
    console.warn(`[clipper] could not keep who played in ${path.basename(replay)}`, e)
  }
}

/** The file name of the replay a scenario was made from. Never throws. */
export function replayNameOf(id: string): string | undefined {
  try {
    return read<ScenarioPlayers>(playersFile())[id]?.replay
  } catch {
    return undefined
  }
}

/** Who each scenario is against, with the tags given to their codes. Never throws. */
export function readOpponents(): (id: string) => PlayerNames | undefined {
  try {
    const all = read<ScenarioPlayers>(playersFile())
    const codes = read<CodeTags>(codesFile())
    return (id) => all[id] && withKnownTag(all[id].opponent, codes)
  } catch (e) {
    console.warn('[clipper] could not read who scenarios are against', e)
    return () => undefined
  }
}

/** Says who a scenario is against: everyone with that connect code, or just this scenario when it has none. '' forgets it. */
export function setOpponentTag(id: string, tag: string) {
  const all = read<ScenarioPlayers>(playersFile())
  const code = all[id]?.opponent.code
  if (code) {
    const { [code]: _, ...others } = read<CodeTags>(codesFile())
    write(codesFile(), tag ? { ...others, [code]: tag } : others)
    return
  }
  const known = all[id] ?? { you: {}, opponent: {} }
  const { tag: _, ...names } = known.opponent
  write(playersFile(), { ...all, [id]: { ...known, opponent: tag ? { tag, ...names } : names } })
}

const MAX_DEPTH = 6
/** Folders looked through at once. Ones in Google Drive or Dropbox are slow one by one. */
const AT_ONCE = 24

async function tagsInContext(dir: string): Promise<string[]> {
  try {
    const context = JSON.parse(await fs.promises.readFile(path.join(dir, 'context.json'), 'utf8'))
    const slots: { displayNames?: string[] }[] = context.finalScore?.slots ?? context.scores?.[0]?.slots ?? []
    return slots.flatMap((s) => s.displayNames ?? [])
  } catch {
    return [] // not one of these files
  }
}

/** Everyone in the sets under a folder, going by the sets' context.json, folder names and file names. One mention per set. */
export async function tagsInSets(folder: string): Promise<string[]> {
  const tags: string[] = []
  const visit = async (dir: string, depth: number): Promise<string[]> => {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => [])
    const fromContext = entries.some((e) => e.name === 'context.json') ? await tagsInContext(dir) : []
    const fromNames = [path.basename(dir), ...entries.filter((e) => e.isFile()).map((e) => e.name)].flatMap(tagsInName)
    tags.push(...new Set(fromContext.length ? fromContext : fromNames))
    if (depth >= MAX_DEPTH) return []
    return entries.filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => path.join(dir, e.name))
  }
  let level = [folder]
  for (let depth = 0; level.length; depth++) {
    const next: string[] = []
    for (let i = 0; i < level.length; i += AT_ONCE) {
      next.push(...(await Promise.all(level.slice(i, i + AT_ONCE).map((dir) => visit(dir, depth)))).flat())
    }
    level = next
  }
  return tags
}

/** Every replays folder it has been pointed at, with the tags found there, so they're there at once next time. */
type TagFolders = Record<string, string[]>
const foldersFile = () => path.join(app.getPath('userData'), 'tag-folders.json')
const lookups = new Map<string, Promise<void>>()

/** Looks through a replays folder for tags, once per run. */
export function learnTagsFrom(folder: string): Promise<void> {
  const running = lookups.get(folder)
  if (running) return running
  const lookup = tagsInSets(folder)
    .then((tags) => {
      const all = read<TagFolders>(foldersFile())
      // Nothing found can mean the drive isn't there right now.
      if (tags.length || !all[folder]) write(foldersFile(), { ...all, [folder]: tags })
    })
    .catch((e) => console.warn(`[clipper] could not look for tags in ${folder}`, e))
  lookups.set(folder, lookup)
  return lookup
}

export const tagFolders = () => Object.keys(read<TagFolders>(foldersFile()))

/** Every tag the app has come across, the most common first. */
export async function knownTags(replaysFolder: string): Promise<string[]> {
  const before = tagFolders()
  // Ones already looked through answer right away and catch up in the background.
  const lookingUp = learnTagsFrom(replaysFolder)
  for (const folder of before) void learnTagsFrom(folder)
  if (!before.includes(replaysFolder)) await lookingUp
  const scenarios = Object.values(read<ScenarioPlayers>(playersFile())).flatMap((w) => [w.you.tag, w.opponent.tag])
  const all = [...scenarios, ...Object.values(read<CodeTags>(codesFile())), ...Object.values(read<TagFolders>(foldersFile())).flat()]
  const counts = new Map<string, { tag: string; count: number }>()
  for (const raw of all) {
    const tag = typeof raw === 'string' ? raw.trim() : ''
    if (!tag) continue
    const key = tag.toLowerCase()
    counts.set(key, { tag: counts.get(key)?.tag ?? tag, count: (counts.get(key)?.count ?? 0) + 1 })
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).map((c) => c.tag)
}
