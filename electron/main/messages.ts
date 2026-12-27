/**
 * Says what came of something: in the window when you're looking at it, as a Mac notification when you're not, and never
 * both. Only results. What it's busy with is what the spinner is for.
 */
import { BrowserWindow, ipcMain, Notification } from 'electron'
import { wordsFor, type News, type Words } from '../../src/components/messages/words'
import { readUserSettings } from './userSettings'

let openWindow: () => void = () => {}
/** How a notification gets to the window when it's clicked. */
export const setOpenWindow = (open: () => void) => void (openWindow = open)

const firstWindow = () => BrowserWindow.getAllWindows()[0]

/** Without a reference they're cleaned up, and then clicking one does nothing. */
const shown = new Set<Notification>()
const MOST_SHOWN = 20

/** False when there can't be any. Never plays a sound. */
async function notify({ title, body }: Words, onClick: () => void): Promise<boolean> {
  if (!(await readUserSettings()).notificationsEnabled || !Notification.isSupported()) return false
  const n = new Notification({ title, body, silent: true })
  shown.add(n)
  if (shown.size > MOST_SHOWN) shown.delete(shown.values().next().value!)
  n.on('close', () => shown.delete(n))
  n.on('click', () => {
    shown.delete(n)
    openWindow()
    onClick()
  })
  n.show()
  return true
}

export async function say(news: News): Promise<void> {
  if (BrowserWindow.getFocusedWindow() || !(await notify(wordsFor(news), () => firstWindow()?.webContents.send('messages:show', news)))) firstWindow()?.webContents.send('messages:say', news)
}

export const sayProblem = (title: string, body?: string) => say({ about: 'other', title, body, isProblem: true })

export function registerMessagesIpc() {
  // For what the window finds out by itself, such as an export that's done. It keeps what clicking it does.
  ipcMain.handle('messages:notify', (e, id: number, title: string, body?: string) => notify({ title, body }, () => e.sender.send('messages:clicked', id)))
}
