import fs from 'node:fs'
import { expect, it } from 'vitest'

it('the window is the color of the page, so nothing flashes when the page comes or goes', () => {
  const color = (file: string, name: string) => new RegExp(`${name} = ['"](#\\w+)['"]`).exec(fs.readFileSync(file, 'utf8'))?.[1]
  expect(color('electron/main/index.ts', 'BACKGROUND')).toBe(color('src/theme/tokens.ts', 'VOID'))
})
