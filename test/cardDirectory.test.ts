import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { findDeletedOnWii, savesInCardDirectory } from '../electron/main/cardDirectory'

const golden = (n: string) => readFileSync(join(__dirname, 'fixtures/golden', n))

it('reads the saves from just the first 5 blocks', () => {
  const full = savesInCardDirectory(golden('GTME-with-two-DK-upB-gcis.raw'))
  const dirOnly = savesInCardDirectory(golden('GTME-with-two-DK-upB-gcis.raw').subarray(0, 5 * 8192))
  expect(dirOnly).toEqual(full)
  expect(full?.filter((s) => s.saveName.startsWith('TMREC')).length).toBe(2)
  expect(savesInCardDirectory(Buffer.alloc(5 * 8192))).toBeNull()
})

it('finds a recording deleted on the Wii', () => {
  const sent = savesInCardDirectory(golden('GTME-with-two-DK-upB-gcis.raw'))!
  const onWii = savesInCardDirectory(golden('GTME-with-dk-low-upB.raw'))!
  const r = findDeletedOnWii(sent, onWii)
  expect('deleted' in r && r.deleted.length).toBe(1)
})

it('refuses when the Wii card looks replaced or wiped', () => {
  const rec = (n: number) => ({ gameCode: 'GTME', saveName: `TMREC_${n}` })
  const sent = [{ gameCode: 'GTME', saveName: 'save' }, ...Array.from({ length: 10 }, (_, i) => rec(i))]
  expect(findDeletedOnWii(sent, [])).toHaveProperty('refused')
  expect(findDeletedOnWii(sent, [sent[0], rec(0), rec(1)])).toHaveProperty('refused')
  expect(findDeletedOnWii(sent, sent.filter((s) => s.saveName !== 'TMREC_3'))).toEqual({ deleted: [rec(3)] })
})
