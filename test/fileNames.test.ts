import fs from 'node:fs'
import path from 'node:path'
import { expect, it } from 'vitest'

/** Macs and Windows take marks.ts and Marks.tsx for the same import, so it builds on Linux and then the release fails. */
it('no two modules differ only by capitals', () => {
  const clashes = ['src', 'electron'].flatMap((root) => {
    const seen = new Map<string, string>()
    return (fs.readdirSync(root, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !f.endsWith('.d.ts')).flatMap((f) => {
      const name = path.join(root, f).replace(/\.tsx?$/, '')
      const other = seen.get(name.toLowerCase())
      seen.set(name.toLowerCase(), name)
      return other && other !== name ? [`${other} and ${name}`] : []
    })
  })
  expect(clashes).toEqual([])
})
