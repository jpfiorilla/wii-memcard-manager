import { expect, it } from 'vitest'
import { partBetween } from '../src/components/preview/part'
import { NO_EDITS, addNote, changeOf, isEdited, moveNote, notesFrom, toggleNote, withEdits } from '../src/components/preview/rhythm'
import type { ControllerInput } from '../src/vite-env'

const X = 0x10, L = 0x04, Z = 0x01
const idle: ControllerInput = [0, 0, 0, 0, 0, 0]
const clip = (length: number, at: Record<number, ControllerInput>) => Array.from({ length }, (_, i) => at[i] ?? idle)
const hold = (from: number, to: number, input: ControllerInput) => Object.fromEntries(Array.from({ length: to - from }, (_, i) => [from + i, input]))
const short = (notes: ReturnType<typeof notesFrom>) => notes.map((n) => `${n.at}${n.glyph}`).join(' ')

it('reads a wavedash as X, the stick and L', () => {
  const wavedash = clip(40, { ...hold(10, 15, [X, 70, -35, 0, 0, 0]), ...hold(15, 20, [L, 70, -35, 0, 0, 140]) })
  expect(short(notesFrom(wavedash))).toBe('10X 10↘ 15L')
})

it('skips directions the stick only passes through', () => {
  const roll = clip(20, { 5: [0, 0, -80, 0, 0, 0], ...hold(6, 12, [0, 55, -55, 0, 0, 0]) })
  expect(short(notesFrom(roll))).toBe('6↘')
})

it('counts a light press, but not the one Z does by itself', () => {
  expect(short(notesFrom(clip(9, hold(2, 6, [0, 0, 0, 0, 0, 60]))))).toBe('2L')
  expect(short(notesFrom(clip(9, hold(2, 6, [Z, 0, 0, 0, 0, 60]))))).toBe('2Z')
})

it('moves, leaves out, adds and puts back', () => {
  const own = notesFrom(clip(40, { ...hold(10, 12, [X, 0, 0, 0, 0, 0]), ...hold(15, 20, [L, 0, 0, 0, 0, 140]) }))
  let edits = moveNote(NO_EDITS, own[1], 14)
  let notes = withEdits(own, edits)
  expect([short(notes), changeOf(notes[1])]).toEqual(['10X 14L', '1 frame earlier'])
  edits = addNote(toggleNote(edits, notes[0]), 'press', 'A', 30)
  notes = withEdits(own, edits)
  expect([notes[0].isOut, short(notes)]).toEqual([true, '10X 14L 30A'])
  edits = moveNote(edits, notes[2], 28)
  expect(short(withEdits(own, edits))).toBe('10X 14L 28A')
  edits = toggleNote(moveNote(toggleNote(edits, withEdits(own, edits)[2]), notes[1], 15), notes[0])
  expect(isEdited(edits)).toBe(false)
})

it('takes a part whichever way it was dragged, and ignores a slip', () => {
  expect(partBetween(50, 20, 100)).toEqual({ from: 20, to: 51 })
  expect(partBetween(80, 140, 100)).toEqual({ from: 80, to: 100 })
  expect(partBetween(20, 24, 100)).toBeNull()
})
