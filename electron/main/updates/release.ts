/** Finds what to download in GitHub's answer about the latest release. */

export type Release = { version: string; notes: string; url: string; sha256: string; size: number }

type GithubRelease = {
  tag_name?: string
  body?: string | null
  assets?: { name: string; browser_download_url: string; digest?: string | null; size: number }[]
}

/** Whether `a` is a later version than `b`. */
export function isNewer(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number))
  if ([...x, ...y].some(Number.isNaN)) return false
  const at = [0, 1, 2].find((i) => (x[i] ?? 0) !== (y[i] ?? 0))
  return at !== undefined && (x[at] ?? 0) > (y[at] ?? 0)
}

/** The newer release for this computer, or null when there isn't one that can be checked after downloading. */
export function newerRelease(reply: GithubRelease, current: string, platform: NodeJS.Platform): Release | null {
  const version = reply.tag_name?.replace(/^v/, '') ?? ''
  if (!isNewer(version, current)) return null
  const ending = platform === 'darwin' ? `_${version}.zip` : platform === 'win32' ? `_${version}.exe` : null
  const file = ending && reply.assets?.find((a) => a.name.endsWith(ending))
  const sha256 = file ? file.digest?.match(/^sha256:([0-9a-f]{64})$/)?.[1] : undefined
  if (!file || !sha256 || !file.browser_download_url.startsWith('https://github.com/')) return null
  return { version, notes: (reply.body ?? '').trim(), url: file.browser_download_url, sha256, size: file.size }
}
