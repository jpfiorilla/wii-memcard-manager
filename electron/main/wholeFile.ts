import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'

/** Written beside it and swapped in, so whoever reads it gets all of the old one or all of the new one, even if the app is cut off. */
export async function writeWhole(file: string, data: string | Uint8Array) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  const writing = `${file}.${randomUUID().slice(0, 8)}.tmp`
  try {
    await fs.writeFile(writing, data)
    await fs.rename(writing, file)
  } catch (e) {
    await fs.rm(writing, { force: true })
    throw e
  }
}

/** Runs one at a time, in the order they came, for reading a file and writing it back changed. */
export function takingTurns() {
  let last: Promise<unknown> = Promise.resolve()
  return <T>(work: () => Promise<T>): Promise<T> => {
    const mine = last.then(work)
    last = mine.catch(() => null)
    return mine
  }
}
