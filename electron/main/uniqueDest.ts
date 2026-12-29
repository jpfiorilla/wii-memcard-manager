import fs from 'node:fs/promises'
import path from 'node:path'

/** Where to put something in a folder without replacing what's there: `name (2).gci` when there's one already. */
export async function uniqueDest(dir: string, base: string): Promise<string> {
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
