import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SWAP, appFrom, download, unpack } from '../electron/main/updates/install'
import { isNewer, newestRelease } from '../electron/main/updates/release'

let dir: string
beforeEach(() => void (dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wmm-update-'))))
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

describe('finding an update', () => {
  const digest = `sha256:${'a'.repeat(64)}`
  const asset = (name: string, more = {}) => ({ name, browser_download_url: `https://github.com/x/${name}`, digest, size: 9, ...more })
  const reply = (more = {}) => ({ tag_name: 'v1.10.0', body: 'Chat\n', assets: [asset('tm-sync-1.10.0.zip'), asset('App_1.10.0.zip'), asset('App_1.10.0.exe')], ...more })

  it('compares versions as numbers', () => {
    expect([isNewer('1.10.0', '1.9.9'), isNewer('1.9.0', '1.9.0'), isNewer('1.8.12', '1.9.0'), isNewer('nightly', '1.0.0')]).toEqual([true, false, false, false])
  })
  it("picks this computer's file, never the Wii's", () => {
    expect(newestRelease([reply()], '1.9.0', 'darwin')).toMatchObject({ version: '1.10.0', notes: 'Chat', url: 'https://github.com/x/App_1.10.0.zip' })
    expect(newestRelease([reply()], '1.9.0', 'win32')?.url).toMatch(/exe$/)
    expect(newestRelease([reply()], '1.10.0', 'darwin')).toBeNull()
  })
  it('goes by version, not by which was published last', () => {
    const release = (v: string, more = {}) => reply({ tag_name: `v${v}`, assets: [asset(`App_${v}.zip`)], ...more })
    // Three merged in a row, whose builds finished out of order.
    const out = [release('1.26.1'), release('1.26.3'), release('1.26.2'), release('1.27.0', { draft: true }), release('1.28.0', { prerelease: true })]
    expect(newestRelease(out, '1.26.0', 'darwin')?.version).toBe('1.26.3')
    // One that has nothing for this computer isn't it.
    expect(newestRelease([release('1.26.4', { assets: [] }), ...out], '1.26.0', 'darwin')?.version).toBe('1.26.3')
    expect(newestRelease(out, '1.26.3', 'darwin')).toBeNull()
  })
  it("leaves out what couldn't be checked", () => {
    expect(newestRelease([reply({ assets: [asset('App_1.10.0.zip', { digest: null })] })], '1.9.0', 'darwin')).toBeNull()
    expect(newestRelease([reply({ assets: [asset('App_1.10.0.zip', { browser_download_url: 'https://example.com/a.zip' })] })], '1.9.0', 'darwin')).toBeNull()
  })
})

it('keeps a download only when it is what was published', async () => {
  const server = http.createServer((_q, r) => r.end('the app'))
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  const release = { version: '2', notes: '', url, size: 7, sha256: crypto.createHash('sha256').update('the app').digest('hex') }
  const file = path.join(dir, 'a.zip')
  await download(release, file)
  expect(fs.readFileSync(file, 'utf8')).toBe('the app')
  await expect(download({ ...release, sha256: 'b'.repeat(64) }, file)).rejects.toThrow(/isn't what was published/)
  expect(fs.existsSync(file)).toBe(false)
  server.close()
})

describe.skipIf(process.platform === 'win32')('swapping the app', () => {
  const at = (name: string) => path.join(dir, name)
  const makeApp = (name: string, version: string) => {
    fs.mkdirSync(at(name))
    fs.writeFileSync(path.join(at(name), 'version'), version)
  }
  const swap = (pid: number) => execFileSync('/bin/sh', ['-c', SWAP, 'swap', String(pid), at('new.app'), at('My App.app'), at('old.app')], { env: { ...process.env, WMM_OPEN: 'cat' }, stdio: 'ignore' })
  const versionOf = (name: string) => fs.readFileSync(path.join(at(name), 'version'), 'utf8')

  it('waits for the app to quit, then puts the new one there and keeps the old one', () => {
    makeApp('My App.app', '1')
    makeApp('new.app', '2')
    // Not a child of this one, like the app isn't.
    const pid = Number(execFileSync('/bin/sh', ['-c', 'sleep 0.6 >/dev/null 2>&1 & echo $!'], { encoding: 'utf8' }))
    const from = Date.now()
    try {
      swap(pid)
    } catch {
      /* `cat` can't open a folder */
    }
    expect(Date.now() - from).toBeGreaterThan(400)
    expect([versionOf('My App.app'), versionOf('old.app')]).toEqual(['2', '1'])
  })
  it("puts the old one back when the new one isn't there", () => {
    makeApp('My App.app', '1')
    try {
      swap(999_999)
    } catch {
      /* same */
    }
    expect(versionOf('My App.app')).toBe('1')
  })
  it('knows where the app is', () => {
    expect(appFrom('/Applications/My App.app/Contents/MacOS/My App')).toBe('/Applications/My App.app')
  })
})

describe.runIf(process.platform === 'darwin')('unpacking on a Mac', () => {
  const zipped = (version: string) => {
    const app = path.join(dir, 'made', 'My App.app')
    fs.mkdirSync(path.join(app, 'Contents/MacOS'), { recursive: true })
    fs.copyFileSync('/usr/bin/true', path.join(app, 'Contents/MacOS/My App'))
    const plist = { CFBundleShortVersionString: version, CFBundleExecutable: 'My App', CFBundleIdentifier: 'com.example.app', CFBundlePackageType: 'APPL' }
    const keys = Object.entries(plist).map(([k, v]) => `<key>${k}</key><string>${v}</string>`).join('')
    fs.writeFileSync(path.join(app, 'Contents/Info.plist'), `<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict>${keys}</dict></plist>`)
    execFileSync('/usr/bin/codesign', ['--sign', '-', '--force', '--deep', app], { stdio: 'ignore' })
    const zip = path.join(dir, 'app.zip')
    execFileSync('/usr/bin/ditto', ['-c', '-k', '--keepParent', app, zip])
    return zip
  }
  it('gives back the app when it is whole and the right version', async () => {
    expect(await unpack(zipped('2.0.0'), path.join(dir, 'new'), '2.0.0')).toBe(path.join(dir, 'new', 'My App.app'))
  })
  it('refuses another version', async () => {
    await expect(unpack(zipped('1.0.0'), path.join(dir, 'new'), '2.0.0')).rejects.toThrow(/is 1\.0\.0, not 2\.0\.0/)
  })
})

describe.skipIf(process.platform === 'win32')('inside Electron', () => {
  it('clears out an app from an earlier update', async () => {
    const { build } = await import('esbuild')
    const { createPackage } = await import('@electron/asar')
    const app = path.join(dir, 'updates/new/My App.app/Contents/Resources')
    fs.mkdirSync(path.join(dir, 'src'))
    fs.writeFileSync(path.join(dir, 'src/a.js'), '1')
    fs.mkdirSync(app, { recursive: true })
    await createPackage(path.join(dir, 'src'), path.join(app, 'app.asar'))
    await build({ entryPoints: ['electron/main/updates/install.ts'], bundle: true, platform: 'node', format: 'cjs', outfile: path.join(dir, 'install.cjs'), logLevel: 'error' })
    fs.writeFileSync(path.join(dir, 'run.cjs'), `require('./install.cjs').removeAll(${JSON.stringify(path.join(dir, 'updates'))}).catch((e) => { console.error(e); process.exit(1) })`)
    const electron = createRequire(import.meta.url)('electron') as unknown as string
    execFileSync(electron, [path.join(dir, 'run.cjs')], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } })
    expect(fs.existsSync(path.join(dir, 'updates'))).toBe(false)
  })
})
