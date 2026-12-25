/**
 * Puts a downloaded release in place of the running app. macOS's own updater needs a paid Apple signature, which
 * this app doesn't have, so it's done the way scripts/install-release.sh does: everything is checked before the
 * installed app is touched, the old one is moved aside, and it goes back if the new one can't take its place.
 */
import { execFile, spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { promisify } from 'node:util'
import type { Release } from './release'

const run = promisify(execFile)

/**
 * Deletes a folder that can have an app in it. Electron's own `fs` takes the app.asar inside one for a folder, and
 * then can't delete what it's in.
 */
export async function removeAll(dir: string) {
  if (process.platform === 'win32') await fs.promises.rm(dir, { recursive: true, force: true })
  else await run('/bin/rm', ['-rf', '--', dir])
}

/** Saves it, and throws unless it's exactly what was published. */
export async function download({ url, sha256, size }: Release, file: string, onProgress: (done: number) => void = () => {}) {
  const reply = await fetch(url)
  if (!reply.ok || !reply.body) throw new Error(`GitHub answered ${reply.status}`)
  const hash = crypto.createHash('sha256')
  let got = 0
  await fs.promises.mkdir(path.dirname(file), { recursive: true })
  await pipeline(
    Readable.fromWeb(reply.body as import('node:stream/web').ReadableStream),
    async function* (chunks) {
      for await (const chunk of chunks as AsyncIterable<Buffer>) {
        hash.update(chunk)
        got += chunk.length
        onProgress(got / size)
        yield chunk
      }
    },
    fs.createWriteStream(file),
  )
  if (hash.digest('hex') !== sha256) {
    await fs.promises.rm(file, { force: true })
    throw new Error("The download isn't what was published")
  }
}

/** /Applications/X.app from /Applications/X.app/Contents/MacOS/X. */
export const appFrom = (exe: string) => path.resolve(exe, '../../..')

/** Unpacks the Mac app and checks it's whole and the right version. */
export async function unpack(zip: string, dir: string, version: string): Promise<string> {
  await removeAll(dir)
  await run('/usr/bin/ditto', ['-x', '-k', zip, dir])
  const app = await unpacked(dir, version)
  await run('/usr/bin/xattr', ['-cr', app])
  return app
}

/** The app in there, or throws unless it's whole and the right version. */
export async function unpacked(dir: string, version: string): Promise<string> {
  const name = (await fs.promises.readdir(dir)).find((f) => f.endsWith('.app'))
  if (!name) throw new Error('The download has no app in it')
  const app = path.join(dir, name)
  const { stdout } = await run('/usr/libexec/PlistBuddy', ['-c', 'Print :CFBundleShortVersionString', path.join(app, 'Contents/Info.plist')])
  if (stdout.trim() !== version) throw new Error(`The download is ${stdout.trim()}, not ${version}`)
  await run('/usr/bin/codesign', ['--verify', '--deep', app])
  return app
}

/** Waits for the app to quit, swaps the two, and opens whichever ends up there. */
export const SWAP = `
pid="$1"; new="$2"; app="$3"; old="$4"
n=0
while kill -0 "$pid" 2>/dev/null; do
  n=$((n + 1)); [ "$n" -gt 300 ] && exit 1
  sleep 0.2
done
rm -rf "$old"
if mv "$app" "$old"; then
  if ! mv "$new" "$app"; then
    rm -rf "$app"
    mv "$old" "$app"
  fi
fi
\${WMM_OPEN:-/usr/bin/open} "$app"
`

/** Starts what finishes the job after the app quits. The old app is kept beside the download until the next update. */
export function swapAfterQuit(newApp: string, app: string, old: string) {
  spawn('/bin/sh', ['-c', SWAP, 'swap', String(process.pid), newApp, app, old], { detached: true, stdio: 'ignore' }).unref()
}
