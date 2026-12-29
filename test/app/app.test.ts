import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { startApp, type App } from './harness'

let app: App
beforeEach(async () => {
  app = await startApp()
})
afterEach(async () => {
  expect(app.errors).toEqual([])
  await app.close()
})

const chosen = () => app.page.locator('aside [aria-pressed=true]:not([aria-label])')
const settings = () => app.page.evaluate(() => window.memcard.getUserSettings())

it('a full card fits the window in both views, at every size', async () => {
  expect(await app.rows.count()).toBe(25)
  for (const [w, h] of [[960, 720], [1190, 720], [1700, 1000]]) {
    await app.resize(w, h)
    for (const view of ['List', 'Grid']) {
      await app.page.getByRole('button', { name: view, exact: true }).click()
      expect(await app.pageScrolls()).toBe(false)
      if (view === 'List') expect(await app.rows.first().evaluate((r) => r.parentElement!.scrollHeight - r.parentElement!.clientHeight)).toBe(0)
    }
  }
})

it('Shift and Command clicks select several, and deleting them can be undone', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
  await app.rows.nth(2).click()
  await app.rows.nth(5).click({ modifiers: ['Shift'] })
  expect(await chosen().count()).toBe(4)
  await app.rows.nth(3).click({ modifiers: [mod] })
  await app.rows.nth(9).click({ modifiers: [mod] })
  expect(await chosen().count()).toBe(4)
  await app.page.getByText('4 selected').waitFor()

  const folder = path.join(app.dir, 'scenarios')
  await app.page.keyboard.press('Delete')
  await vi.waitFor(() => expect(fs.readdirSync(folder).filter((f) => f.endsWith('.gci'))).toHaveLength(21), 10_000)
  await app.page.getByText('Deleted 4 scenarios').waitFor()
  await app.page.getByRole('button', { name: 'Undo' }).click()
  await vi.waitFor(() => expect(fs.readdirSync(folder).filter((f) => f.endsWith('.gci'))).toHaveLength(25), 10_000)
})

it('the Trash keeps what was deleted after the app was closed, and only deletes for good when you say so', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
  const gcis = () => fs.readdirSync(path.join(app.dir, 'scenarios')).filter((f) => f.endsWith('.gci')).length
  await app.rows.nth(0).click()
  await app.rows.nth(2).click({ modifiers: ['Shift'] })
  await app.page.keyboard.press('Delete')
  await app.page.getByText('Deleted 3 scenarios').waitFor()
  app = await app.reopen()
  await app.page.getByRole('button', { name: 'Trash, 3' }).click()
  await vi.waitFor(async () => expect(await app.rows.count()).toBe(3))
  expect(await app.pageScrolls()).toBe(false)

  await app.page.keyboard.press(`${mod}+Backspace`)
  await app.page.getByText('Restored ').waitFor()
  await vi.waitFor(async () => expect(await app.rows.count()).toBe(2))
  expect(gcis()).toBe(23)

  await app.page.keyboard.press('Delete')
  await app.page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
  expect(await app.rows.count()).toBe(2)
  await app.page.getByRole('dialog').waitFor({ state: 'detached' })
  await app.page.keyboard.press('Delete')
  await app.page.getByRole('dialog').getByRole('button', { name: 'Delete forever' }).click()
  await vi.waitFor(async () => expect(await app.rows.count()).toBe(1))
  await app.page.keyboard.press(`${mod}+1`)
  await vi.waitFor(async () => expect(await app.rows.count()).toBe(23))
})

it('Command Z brings it back without the message', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
  await app.rows.nth(4).click()
  await app.page.keyboard.press('Delete')
  await app.page.getByText('Deleted DK').waitFor()
  await app.page.getByRole('button', { name: 'Trash, 1' }).click()
  await app.page.keyboard.press(`${mod}+z`)
  await app.page.getByRole('button', { name: 'Trash, 0' }).waitFor()
  await vi.waitFor(async () => expect(await app.rows.count()).toBe(25))
  expect(await app.rows.nth(4).getAttribute('aria-current')).toBe('true')
})

it('Command, Shift and a number does nothing, since that takes a screenshot', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
  await app.rows.nth(4).click()
  for (const n of '0123456789') await app.page.keyboard.press(`${mod}+Shift+Digit${n}`)
  await app.page.waitForTimeout(500)
  expect(await app.rows.count()).toBe(25)
  expect(await app.rows.nth(4).getAttribute('aria-current')).toBe('true')
  expect(await app.page.getByRole('tab', { name: /^Scenarios/ }).getAttribute('aria-selected')).toBe('true')
})

it('Shift C converts, and C on its own does not', async () => {
  const said = app.page.getByText('Could not convert')
  await app.rows.nth(0).click()
  await app.page.keyboard.press('c')
  await app.page.waitForTimeout(500)
  expect(await said.count()).toBe(0)
  // These have no replay, so it can't, but it tried.
  await app.page.keyboard.press('Shift+C')
  await said.waitFor()
})

it('Command 3 opens Games, which says what goes there, and Command 4 the Trash', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
  const tab = app.page.getByRole('tab', { name: /^Games/ })
  await app.page.keyboard.press(`${mod}+3`)
  await app.page.getByText('Your games show up here').waitFor()
  expect(await tab.getAttribute('aria-selected')).toBe('true')
  await app.page.keyboard.press(`${mod}+4`)
  await app.page.getByText('Trash is empty').waitFor()
  await app.page.keyboard.press(`${mod}+1`)
  await app.rows.first().waitFor()
})

it('Command 2 opens Clips, which says how to make one and leaves the scenario in the player', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
  const name = await app.page.getByLabel('Name', { exact: true }).inputValue()
  await app.page.keyboard.press(`${mod}+2`)
  await app.page.getByText('Do something sick').waitFor()
  expect(await app.page.getByLabel('Name', { exact: true }).inputValue()).toBe(name)
  await app.page.keyboard.press(`${mod}+1`)
  await app.rows.first().waitFor()
})

it('Command L goes to Chat and back, and starts with connecting the Claude app', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
  const open = () => app.page.getByRole('tab', { selected: true }).textContent()
  await app.page.keyboard.press(`${mod}+l`)
  expect(await open()).toBe('Chat')
  await app.page.getByRole('button', { name: 'Connect Claude' }).waitFor()
  await app.page.getByText('Use an API key instead').click()
  await app.page.getByLabel('Claude API key').waitFor()
  expect(await app.pageScrolls()).toBe(false)
  await app.page.getByLabel('Claude API key').click()
  await app.page.keyboard.press(`${mod}+l`)
  expect(await open()).toMatch(/^Scenarios/)
  expect(await app.rows.count()).toBe(25)
})

it('selected scenarios go in a new playlist', async () => {
  await app.rows.nth(0).click()
  await app.rows.nth(2).click({ modifiers: ['Shift'] })
  await app.rows.nth(1).click({ button: 'right' })
  await app.page.getByText('New playlist…').click()
  await app.page.getByLabel('Name').last().fill('Edgeguards')
  await app.page.getByText('Save playlist').click()
  await vi.waitFor(async () => {
    const { playlists } = await app.page.evaluate(() => window.memcard.getPlaylistView())
    expect(playlists.find((p) => p.name === 'Edgeguards')?.scenarios).toHaveLength(3)
  }, 10_000)
})

it('a tag is suggested from set folders, and saved', async () => {
  const sets = path.join(app.dir, 'replays')
  fs.mkdirSync(path.join(sets, 'NYSE 47', 'LR2 - WRAP (Falco) vs a horse who can drive (Marth)'), { recursive: true })
  await app.answerFolder(sets)
  await app.rows.nth(0).click({ button: 'right' })
  await app.page.getByText('Who is this?').click()
  await app.page.getByLabel('Add a folder of replays to get tags from').click()
  const tag = app.page.getByRole('combobox', { name: 'Tag' })
  await vi.waitFor(async () => {
    await tag.fill('wra')
    expect(await app.page.getByRole('option').allInnerTexts()).toEqual(['WRAP'])
  }, 10_000)
  await tag.press('Enter')
  expect(await tag.inputValue()).toBe('WRAP')
  await app.page.getByRole('button', { name: 'Save' }).click()
  await vi.waitFor(async () => {
    const { card } = await app.page.evaluate(() => window.memcard.getPlaylistView())
    expect(card[0].against?.tag).toBe('WRAP')
  }, 10_000)
})

it('alts only show with a main, and are optional', async () => {
  await app.page.keyboard.press(process.platform === 'darwin' ? 'Meta+,' : 'Control+,')
  await app.page.getByRole('dialog').getByText(process.env.npm_package_version!, { exact: true }).waitFor()
  const main = app.page.getByRole('combobox', { name: 'Main' })
  const alts = app.page.getByRole('group', { name: 'Alt' })
  expect(await alts.count()).toBe(0)
  await main.click()
  await app.page.getByRole('option', { name: 'Marth' }).click()
  await alts.getByLabel('Alt 4 of 5').click()
  await vi.waitFor(async () => expect(await settings()).toMatchObject({ mainCharacter: 9, mainCostume: 3 }))
  await alts.getByLabel('Any').click()
  await vi.waitFor(async () => expect(await settings()).toMatchObject({ mainCharacter: 9, mainCostume: null }))
  expect(await alts.getByLabel('Any').getAttribute('aria-pressed')).toBe('true')
  await main.click()
  await app.page.getByRole('option', { name: 'None' }).click()
  await alts.waitFor({ state: 'detached' })
  // Hotkeys do nothing until the menu is all the way closed.
  await app.page.getByRole('listbox').waitFor({ state: 'detached' })
  expect(await settings()).toMatchObject({ mainCharacter: null, mainCostume: null })
})

it('a still has nothing to export, and says so', async () => {
  await app.page.keyboard.press(process.platform === 'darwin' ? 'Meta+e' : 'Control+e')
  await app.page.getByText('Nothing to export').waitFor()
})

it("restarting to update doesn't wait for itself", async () => {
  // Gets past the check for unfinished work, and only stops because there's nothing downloaded here.
  await vi.waitFor(async () => expect(await app.page.evaluate(() => window.updates.install())).toEqual({ ok: false, error: "There's no update ready" }))
})

it('Command U restarts to update, only once there is one', async () => {
  const press = () => app.page.keyboard.press(process.platform === 'darwin' ? 'Meta+u' : 'Control+u')
  const pretend = async (status: string) => {
    await app.electron.evaluate(({ ipcMain }, status) => {
      for (const c of ['updates:get', 'updates:install']) ipcMain.removeHandler(c)
      ipcMain.handle('updates:get', () => ({ status, version: '99.0.0', notes: 'One\nTwo', canUpdate: true }))
      ipcMain.handle('updates:install', () => ({ ok: false, error: 'Asked to restart' }))
    }, status)
    await app.page.reload()
    await app.rows.first().waitFor()
  }
  await pretend('downloading')
  await press()
  await pretend('ready')
  const button = app.page.getByRole('button', { name: 'Restart to update' })
  await button.waitFor()
  expect(await app.page.getByText('Asked to restart').count()).toBe(0)
  await button.hover()
  await app.page.getByRole('tooltip').getByText('99.0.0').waitFor()
  await app.page.screenshot({ path: process.env.UPDATE_PICTURE ?? `${app.dir}/update.png` })
  await press()
  await app.page.getByText('Asked to restart').waitFor()
})

it('an update you ask for shows how far along it is, and then restarts', async () => {
  await app.electron.evaluate(({ BrowserWindow, ipcMain }) => {
    let status = 'latest'
    const send = (progress: number) => BrowserWindow.getAllWindows()[0].webContents.send('updates:changed', { status, version: '99.0.0', progress })
    for (const c of ['updates:get', 'updates:check', 'updates:install']) ipcMain.removeHandler(c)
    ipcMain.handle('updates:get', () => ({ status, version: '99.0.0', canUpdate: true }))
    ipcMain.handle('updates:check', async () => {
      status = 'downloading'
      for (const progress of [0, 0.4]) send(progress)
      await new Promise((resolve) => setTimeout(resolve, 1500))
      status = 'ready'
      send(1)
    })
    ipcMain.handle('updates:install', () => ({ ok: false, error: 'Asked to restart' }))
  })
  await app.page.keyboard.press(process.platform === 'darwin' ? 'Meta+u' : 'Control+u')
  const bar = app.page.getByRole('progressbar', { name: 'Updating to 99.0.0' })
  await bar.waitFor()
  expect(await bar.getAttribute('aria-valuenow')).toBe('40')
  await app.page.waitForTimeout(600)
  await app.page.screenshot({ path: process.env.UPDATE_BAR_PICTURE ?? `${app.dir}/bar.png` })
  await app.page.getByText('Asked to restart').waitFor()
  await bar.waitFor({ state: 'detached' })
})

it('opens the way it was left', async () => {
  await app.resize(1040, 740)
  await app.rows.nth(3).click()
  await app.rows.nth(5).click({ modifiers: ['Shift'] })
  await app.page.getByRole('button', { name: 'Grid' }).click()
  const names = await chosen().count()
  const left = await app.page.evaluate(() => innerWidth)
  app = await app.reopen()
  await vi.waitFor(async () => expect(await chosen().count()).toBe(names))
  expect(names).toBe(3)
  expect(await app.rows.nth(5).getAttribute('aria-current')).toBe('true')
  expect(await app.page.evaluate(() => innerWidth)).toBe(left)
})

it('scenarios can be taken to a lesson, and the transcript added after', async () => {
  await app.rows.nth(1).click()
  await app.rows.nth(2).click({ modifiers: ['Shift'] })
  await app.rows.nth(2).click({ button: 'right' })
  await app.page.getByText('Take 2 to a lesson').click()
  await app.page.getByRole('button', { name: 'Add the transcript' }).click()
  await app.page.getByPlaceholder('Paste the transcript').fill('Kay: you roll a lot\nJon: I panic\nKay: shield instead\nJon: okay')
  await app.page.getByRole('button', { name: 'Add', exact: true }).click()
  // Nobody has let the app talk to Claude here, so it only keeps it.
  await app.page.getByText('Everything that was said').click()
  await app.page.getByText('shield instead').waitFor()
  expect(await app.pageScrolls()).toBe(false)

  await app.page.getByRole('tab', { name: /^Scenarios/ }).click()
  app = await app.reopen()
  await app.page.getByRole('tab', { name: /^Games/ }).click()
  await app.page.locator('[data-track="Open a lesson"]').click()
  expect(await app.page.locator('[data-track="Lesson: play one"]').count()).toBe(2)
})

it('Command C copies the frame, unless there is text selected', async () => {
  const mod = process.platform === 'darwin' ? 'Meta' : 'Control'
  await app.rows.first().click()
  await app.page.getByTestId('savestate-preview-large').waitFor()
  await app.page.keyboard.press(`${mod}+c`)
  await app.page.getByText('Frame copied').waitFor()
  expect(await app.page.evaluate(async () => (await navigator.clipboard.read()).flatMap((i) => i.types))).toContain('image/png')
  // The buttons come back.
  expect(await app.page.evaluate(() => 'copying' in document.documentElement.dataset)).toBe(false)
  await app.page.evaluate(() => getSelection()!.selectAllChildren(document.querySelector('h1, header')!))
  const selected = await app.page.evaluate(() => getSelection()!.toString())
  expect(selected).not.toBe('')
  await app.page.keyboard.press(`${mod}+c`)
  await vi.waitFor(async () => expect((await app.page.evaluate(() => navigator.clipboard.readText())).trim()).toBe(selected.trim()))
})
