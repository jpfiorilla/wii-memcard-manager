import fs from 'node:fs/promises'
import path from 'node:path'
import { app } from 'electron'
import { takingTurns, writeWhole } from './wholeFile'

const FILE_NAME = 'pending-sd-queue.json'

export type PendingSdItem = {
  localPath: string
  /** Basename on SD, e.g. GTME.raw */
  fileName: string
}

type StoreShape = {
  items: PendingSdItem[]
}

function storePath(): string {
  return path.join(app.getPath('userData'), FILE_NAME)
}

async function readStore(): Promise<StoreShape> {
  try {
    const raw = await fs.readFile(storePath(), 'utf-8')
    const parsed = JSON.parse(raw) as Partial<StoreShape>
    if (Array.isArray(parsed.items)) {
      return { items: parsed.items.filter((i) => i && typeof i.localPath === 'string' && typeof i.fileName === 'string') }
    }
  } catch {
    /* empty */
  }
  return { items: [] }
}

async function writeStore(s: StoreShape): Promise<void> {
  await writeWhole(storePath(), JSON.stringify(s, null, 2))
}

const inTurn = takingTurns()

const change = (edit: (items: PendingSdItem[]) => PendingSdItem[]) => inTurn(async () => writeStore({ items: edit((await readStore()).items) }))

export const enqueuePendingSd = (item: PendingSdItem): Promise<void> => change((items) => [...items.filter((i) => i.fileName !== item.fileName), item])

export async function peekPendingSdAll(): Promise<PendingSdItem[]> {
  const s = await readStore()
  return [...s.items]
}

export const removePendingByLocalPath = (localPath: string): Promise<void> => change((items) => items.filter((i) => i.localPath !== localPath))
