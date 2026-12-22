/**
 * Local usage metrics, so features that never get used can be found and pruned.
 *
 * Nothing leaves the machine. Everything lives in <userData>/usage/ (on macOS
 * ~/Library/Application Support/Wii Memcard Manager/usage/):
 *   - events-YYYY-MM.jsonl  one line per use: {t, kind, id, detail?}
 *   - summary.json          running totals per feature, plus "seen" counts for things that were
 *                           on screen / in a menu, so a control that is shown but never used shows up
 *   - report.txt            human-readable report, rewritten whenever the summary is saved
 *
 * Kinds:
 *   click  a control in the window (captured automatically by src/usage.ts)
 *   view   a screen or dialog shown in the window
 *   menu   a menu bar (tray) item
 *   ipc    a window -> main call (what the UI actually asked the app to do)
 *   flow   background work that happened (games mirrored, clips, savestates, Wii syncs, SD copies)
 */
import fs from 'node:fs'
import path from 'node:path'
import { app, ipcMain, type MenuItemConstructorOptions } from 'electron'

export type UsageKind = 'click' | 'view' | 'menu' | 'ipc' | 'flow'

type Entry = { kind: UsageKind; id: string; count: number; seen: number; first: string | null; last: string | null }
type Summary = { version: 1; since: string; appVersions: string[]; items: Record<string, Entry> }

const KINDS: UsageKind[] = ['view', 'click', 'menu', 'flow', 'ipc']
const KIND_TITLES: Record<UsageKind, string> = {
  view: 'Screens and dialogs',
  click: 'Window controls',
  menu: 'Menu bar items',
  flow: 'Background flows',
  ipc: 'Window -> app calls',
}

let summary: Summary | null = null
let saveTimer: NodeJS.Timeout | null = null

export const usageDir = () => path.join(app.getPath('userData'), 'usage')
export const usageReportPath = () => path.join(usageDir(), 'report.txt')
const summaryPath = () => path.join(usageDir(), 'summary.json')

function load(): Summary {
  if (summary) return summary
  try {
    summary = JSON.parse(fs.readFileSync(summaryPath(), 'utf8')) as Summary
  } catch {
    summary = { version: 1, since: new Date().toISOString(), appVersions: [], items: {} }
  }
  const v = app.getVersion()
  if (!summary.appVersions.includes(v)) summary.appVersions.push(v)
  return summary
}

function entry(kind: UsageKind, id: string): Entry {
  const s = load()
  const key = `${kind}:${id}`
  return (s.items[key] ??= { kind, id, count: 0, seen: 0, first: null, last: null })
}

function scheduleSave() {
  if (saveTimer) return
  saveTimer = setTimeout(() => {
    saveTimer = null
    flush()
  }, 3000)
}

/** Write the summary and report now (also runs on quit). */
export function flush() {
  if (!summary) return
  try {
    fs.mkdirSync(usageDir(), { recursive: true })
    fs.writeFileSync(summaryPath(), JSON.stringify(summary, null, 1))
    fs.writeFileSync(usageReportPath(), buildReport(summary))
  } catch {
    /* metrics must never break the app */
  }
}

/** Ids are trimmed and capped so a stray long label can't bloat the files. */
const clean = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 80)

/** Record one use of a feature. */
export function track(kind: UsageKind, id: string, detail?: string) {
  id = clean(id)
  if (!id) return
  try {
    const e = entry(kind, id)
    const now = new Date().toISOString()
    e.count++
    e.first ??= now
    e.last = now
    const month = now.slice(0, 7)
    fs.mkdirSync(usageDir(), { recursive: true })
    const line: Record<string, string> = { t: now, kind, id }
    if (detail) line.detail = clean(detail)
    fs.appendFileSync(path.join(usageDir(), `events-${month}.jsonl`), JSON.stringify(line) + '\n')
    scheduleSave()
  } catch {
    /* metrics must never break the app */
  }
}

/** Record that features were available (on screen, in a menu) whether or not they were used. */
export function markSeen(kind: UsageKind, ids: string[]) {
  for (const raw of ids) {
    const id = clean(raw)
    if (id) entry(kind, id).seen++
  }
  if (ids.length) scheduleSave()
}

/** Channels the window polls on its own; counting them would drown out real use. */
const QUIET_IPC = /^(usage:|memcard:getUserSettings$|memcard:getWiiSyncStatus$|memcard:getPlaylistView$|clipper:getState$|preview:get$|check-update$)/

/**
 * Count every ipcMain.handle call from the window. Must run before any handler is registered.
 * New handlers are counted automatically, so new features are covered without extra work.
 */
export function instrumentIpc() {
  const original = ipcMain.handle.bind(ipcMain)
  ipcMain.handle = ((channel: string, listener: Parameters<typeof ipcMain.handle>[1]) => {
    if (!QUIET_IPC.test(channel)) markSeen('ipc', [channel])
    return original(channel, (event, ...args) => {
      if (!QUIET_IPC.test(channel)) track('ipc', channel)
      return listener(event, ...args)
    })
  }) as typeof ipcMain.handle

  ipcMain.on('usage:track', (_e, kind: UsageKind, id: string, detail?: string) => {
    if (KINDS.includes(kind)) track(kind, String(id), detail ? String(detail) : undefined)
  })
  ipcMain.on('usage:seen', (_e, kind: UsageKind, ids: string[]) => {
    if (KINDS.includes(kind) && Array.isArray(ids)) markSeen(kind, ids.map(String))
  })
  app.on('before-quit', flush)
}

/** Menu ids: explicit `id`, else the label without counts like "(3, 2026-12-13)". */
const menuId = (item: MenuItemConstructorOptions) =>
  item.id ?? (item.label ?? '').replace(/\s*\(.*\)\s*$/, '').replace(/…$/, '')

/** Wrap a tray/menu template so every clickable item is counted (and marked seen when the menu is built). */
export function instrumentMenu(items: MenuItemConstructorOptions[]): MenuItemConstructorOptions[] {
  const seen: string[] = []
  const wrap = (list: MenuItemConstructorOptions[]): MenuItemConstructorOptions[] =>
    list.map((item) => {
      const next = { ...item }
      if (item.submenu && Array.isArray(item.submenu)) next.submenu = wrap(item.submenu as MenuItemConstructorOptions[])
      if (item.click) {
        const id = menuId(item)
        seen.push(id)
        const click = item.click
        next.click = (menuItem, win, event) => {
          const state = item.type === 'checkbox' ? (menuItem.checked ? 'on' : 'off') : undefined
          track('menu', id, [state, item.id ? item.label : undefined].filter(Boolean).join(' '))
          return click(menuItem, win, event)
        }
      }
      return next
    })
  const out = wrap(items)
  // Menus are rebuilt often; count "seen" once per distinct item per build that changes the set.
  const sig = seen.join('|')
  if (sig !== lastMenuSig) {
    lastMenuSig = sig
    markSeen('menu', [...new Set(seen)])
  }
  return out
}
let lastMenuSig = ''

const day = (iso: string | null) => (iso ? iso.slice(0, 10) : '-')
const daysAgo = (iso: string | null) =>
  iso ? Math.floor((Date.now() - Date.parse(iso)) / 86_400_000) : Infinity

export function buildReport(s: Summary): string {
  const all = Object.values(s.items)
  const out: string[] = []
  out.push(`Wii Memcard Manager usage report`)
  out.push(`Generated ${new Date().toISOString()} - tracking since ${day(s.since)} (${daysAgo(s.since)} days)`)
  out.push(`App versions seen: ${s.appVersions.join(', ')}`)
  out.push('')

  const never = all.filter((e) => e.count === 0 && e.seen > 0 && e.kind !== 'ipc')
  const stale = all.filter((e) => e.count > 0 && daysAgo(e.last) >= 30 && e.kind !== 'ipc')
  out.push(`== Prune candidates ==`)
  out.push(`Never used (shown/available but 0 uses):`)
  if (!never.length) out.push('  (none yet)')
  for (const e of never.sort((a, b) => b.seen - a.seen)) out.push(`  [${e.kind}] ${e.id} - seen ${e.seen}x`)
  out.push(`Not used in 30+ days:`)
  if (!stale.length) out.push('  (none yet)')
  for (const e of stale.sort((a, b) => daysAgo(b.last) - daysAgo(a.last)))
    out.push(`  [${e.kind}] ${e.id} - ${e.count} uses, last ${day(e.last)}`)
  out.push('')

  for (const kind of KINDS) {
    const rows = all.filter((e) => e.kind === kind).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
    if (!rows.length) continue
    out.push(`== ${KIND_TITLES[kind]} ==`)
    for (const e of rows)
      out.push(`  ${String(e.count).padStart(6)}  ${e.id}${e.seen ? `  (seen ${e.seen})` : ''}  last ${day(e.last)}`)
    out.push('')
  }
  return out.join('\n')
}
