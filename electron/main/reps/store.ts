/**
 * Where reps are kept: a folder of their own, with one inside it per scenario. Nothing else reads or writes it, and nothing
 * in it goes on the card, in the Slippi folder or among the clips. Deleting it loses the reps and nothing else.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { gunzip, gzip } from 'node:zlib'
import { readRep, type Rep, type RepScenario } from './format'

const zip = promisify(gzip)
const unzip = promisify(gunzip)

/** Its date first, so the same name twice doesn't mix. */
export const folderFor = ({ name, made }: Pick<RepScenario, 'name' | 'made'>) => `${made} ${name}`.replaceAll(':', '-').replace(/[^A-Za-z0-9 ._-]/g, '_').trim()

const fileFor = ({ session, number }: Rep) => `${session.toString(16).padStart(8, '0')}-${String(number).padStart(5, '0')}.rep.gz`

/** False when it isn't a rep. The same one twice is only kept once, since the Wii sends it again when it didn't hear back. */
export async function keepRep(root: string, data: Uint8Array): Promise<Rep | false> {
  const rep = readRep(data)
  if (!rep) return false
  const dir = path.join(root, folderFor(rep.scenario))
  const file = path.join(dir, fileFor(rep))
  await fs.mkdir(dir, { recursive: true })
  const writing = `${file}.${process.pid}.tmp`
  await fs.writeFile(writing, await zip(data))
  await fs.rename(writing, file)
  return rep
}

/** Every rep of a scenario, in the order they were done. */
export async function repsOf(root: string, scenario: Pick<RepScenario, 'name' | 'made'>): Promise<{ at: number; rep: Rep }[]> {
  const dir = path.join(root, folderFor(scenario))
  const files = (await fs.readdir(dir).catch(() => [])).filter((f) => f.endsWith('.rep.gz'))
  const reps = await Promise.all(
    files.map(async (f) => {
      const file = path.join(dir, f)
      const rep = await unzip(await fs.readFile(file)).then(readRep, () => null)
      return rep ? [{ at: (await fs.stat(file)).mtimeMs, rep }] : []
    }),
  )
  return reps.flat().sort((a, b) => a.at - b.at || a.rep.number - b.rep.number)
}
