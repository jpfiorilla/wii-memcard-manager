import fs from 'node:fs'
import path from 'node:path'
import { app } from 'electron'
import { filenameString } from '../gcmemcard/dentry'
import { parseGciFile } from '../gcmemcard/gci'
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

const MAX_DEPTH = 5
let fromSets: { folder: string; tags: string[] } | null = null

/** Everyone in the context.json files tournament sets come with, under the replays folder. Looked up once per run. */
async function tagsInSets(folder: string): Promise<string[]> {
  if (fromSets?.folder === folder) return fromSets.tags
  const tags: string[] = []
  const walk = async (dir: string, depth: number): Promise<void> => {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => [])
    if (entries.some((e) => e.name === 'context.json')) {
      try {
        const context = JSON.parse(await fs.promises.readFile(path.join(dir, 'context.json'), 'utf8'))
        for (const slot of context.finalScore?.slots ?? context.scores?.[0]?.slots ?? []) tags.push(...(slot.displayNames ?? []))
      } catch {
        /* not one of these files */
      }
    }
    if (depth < MAX_DEPTH) for (const e of entries) if (e.isDirectory() && !e.name.startsWith('.')) await walk(path.join(dir, e.name), depth + 1)
  }
  await walk(folder, 0)
  fromSets = { folder, tags }
  return tags
}

/** Every tag the app has come across, the most common first. */
export async function knownTags(replaysFolder: string): Promise<string[]> {
  const scenarios = Object.values(read<ScenarioPlayers>(playersFile())).flatMap((w) => [w.you.tag, w.opponent.tag])
  const all = [...scenarios, ...Object.values(read<CodeTags>(codesFile())), ...(await tagsInSets(replaysFolder))]
  const counts = new Map<string, { tag: string; count: number }>()
  for (const raw of all) {
    const tag = typeof raw === 'string' ? raw.trim() : ''
    if (!tag) continue
    const key = tag.toLowerCase()
    counts.set(key, { tag: counts.get(key)?.tag ?? tag, count: (counts.get(key)?.count ?? 0) + 1 })
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).map((c) => c.tag)
}
