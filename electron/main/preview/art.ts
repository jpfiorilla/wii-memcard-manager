/**
 * Character silhouettes from Slippi Lab (MIT, see SLIPPILAB-LICENSE): one SVG outline per animation
 * frame. The full cast is 88 MB, so each character is downloaded the first time a preview needs it
 * and kept in the app's data folder.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { strFromU8, unzip } from 'fflate'
import data from './characters.json'

type Character = {
  zip: string
  scale: number
  shieldOffset: number[]
  shieldSize: number
  animations: Record<string, string>
  specials: Record<string, string>
}
export const characters = data.characters as unknown as Character[]
const actions = data.actions as string[]

const urlFor = (zip: string) => `https://raw.githubusercontent.com/frankborden/slippilab/${data.commit}/public/zips/${zip}.zip`
const DOWNLOAD_TIMEOUT_MS = 60_000

const HELD = 'CaptureWaitHi'

export function animationName(ckind: number, action: number): string {
  const c = characters[ckind]
  const name = actions[action]
  // Nobody has drawings of being thrown or held by a special, so they stay the way they're held in a grab.
  if (c && c.animations[name] === '' && /^(Thrown|Capture)/.test(name)) return HELD
  return c?.animations[name] ?? c?.specials[action] ?? name ?? ''
}

export type FetchBytes = (url: string) => Promise<Uint8Array>

const fetchBytes: FetchBytes = async (url) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) })
  if (!res.ok) throw new Error(`${url} answered ${res.status}`)
  return new Uint8Array(await res.arrayBuffer())
}

export class ArtStore {
  private downloads = new Map<string, Promise<void>>()
  private outlines = new Map<string, string[]>()

  constructor(
    private dir: string,
    private download: FetchBytes = fetchBytes,
  ) {}

  private async zipBytes(zip: string): Promise<Uint8Array> {
    const file = path.join(this.dir, `${zip}.zip`)
    try {
      return await fs.readFile(file)
    } catch {
      /* not downloaded yet */
    }
    let job = this.downloads.get(zip)
    if (!job) {
      job = (async () => {
        const bytes = await this.download(urlFor(zip))
        await fs.mkdir(this.dir, { recursive: true })
        await fs.writeFile(`${file}.tmp`, bytes)
        await fs.rename(`${file}.tmp`, file)
      })().finally(() => this.downloads.delete(zip))
      this.downloads.set(zip, job)
    }
    await job
    return fs.readFile(file)
  }

  /** Loads these animations of one character. Ones with no art become empty lists. */
  async load(ckind: number, names: Set<string>): Promise<Map<string, string[]>> {
    const zip = characters[ckind].zip
    const missing = new Set([...names].filter((n) => !this.outlines.has(`${zip}/${n}`)))
    if (missing.size) {
      const bytes = await this.zipBytes(zip)
      const files = await new Promise<Record<string, Uint8Array>>((resolve, reject) =>
        unzip(bytes, { filter: (f) => missing.has(f.name.replace(/\.json$/, '')) }, (e, out) => (e ? reject(e) : resolve(out))),
      )
      for (const n of missing) {
        const raw = files[`${n}.json`]
        const frames = raw ? (JSON.parse(strFromU8(raw)) as string[]) : []
        // Repeated frames are stored as "frame12".
        this.outlines.set(`${zip}/${n}`, frames.map((f) => (f.startsWith('frame') ? (frames[Number(f.slice(5))] ?? '') : f)))
      }
    }
    return new Map([...names].map((n) => [n, this.outlines.get(`${zip}/${n}`) ?? []]))
  }
}
