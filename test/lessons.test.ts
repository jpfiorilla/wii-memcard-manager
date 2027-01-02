import { describe, expect, it } from 'vitest'
import { describeMoments } from '../electron/main/lessons/moments'
import { lessonPrompt, readAnswer } from '../electron/main/lessons/read'
import { readTranscript } from '../electron/main/lessons/transcript'
import { paragraphsOf } from '../src/components/lessons/paragraphs'
import { exchange } from './clip'

describe('reading a transcript', () => {
  it('takes what YouTube gives you when you copy it', () => {
    expect(readTranscript('Transcript\n0:00\nokay so here\n0:03\nyou dash back\n1:02:03\nand grab')).toEqual([
      { at: 0, text: 'okay so here' },
      { at: 3, text: 'you dash back' },
      { at: 3723, text: 'and grab' },
    ])
    expect(readTranscript('(0:05) wait\n[0:07] then grab')).toEqual([{ at: 5, text: 'wait' }, { at: 7, text: 'then grab' }])
  })
  it('takes caption files, without the numbers and repeats', () => {
    expect(readTranscript('WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.000\n<c>dash back</c>\n\n2\n00:00:03.000 --> 00:00:05.000\ndash back\nthen grab\n')).toEqual([
      { at: 1, text: 'dash back' },
      { at: 3, text: 'then grab' },
    ])
  })
  it('knows a name from a sentence with a colon in it', () => {
    expect(readTranscript('Kay: why did you roll\nJon: I panicked\nThe rule: never roll there\nKay: okay')).toEqual([
      { at: null, name: 'Kay', text: 'why did you roll' },
      { at: null, text: 'Jon: I panicked' },
      { at: null, text: 'The rule: never roll there' },
      { at: null, name: 'Kay', text: 'okay' },
    ])
  })
})

describe("Claude's answer", () => {
  const known = [{ in: 'game:1', moments: [{ id: 'A1', frame: 40 }, { id: 'A2', frame: 90 }] }]
  const answer = (more: object) => readAnswer(`Sure:\n${JSON.stringify({ title: 'Ledge', sure: true, turns: [[1, 'coach'], [2, 'coach'], [3, 'you']], ...more })}`, 4, known)
  it('only keeps lines and moments that exist', () => {
    const { takeaways, turns } = answer({ takeaways: [{ text: 'Down tilt at the ledge.', main: true, lines: [[2, 3], [9, 12]], places: [{ at: 'A2', said: 'dTilt here' }, { at: 'A2', said: 'again' }, { at: 'B7', said: 'made up' }] }] })
    expect(turns).toEqual([{ line: 0, who: 'coach' }, { line: 2, who: 'you' }])
    expect(takeaways).toEqual([{ text: 'dTilt at the ledge', isMain: true, lines: [[1, 2]], places: [{ in: 'game:1', frame: 90, said: 'dTilt here' }] }])
  })
  it('says so when it got cut off or found nothing', () => {
    expect(() => readAnswer('{"title": "Led', 4, known)).toThrow('cut off')
    expect(() => answer({ takeaways: [] })).toThrow("didn't find anything")
  })
})

it('numbers the lines, and says who you are once you did', () => {
  const lines = readTranscript('0:01\nwait here\n0:04\nI was scared')
  expect(lessonPrompt(lines, ['Game A'], 'I was scared')).toBe('Game A\n\nThe player is the one who says "I was scared". That\'s certain.\n\nThe transcript, with a number for every line and the time in the video:\n\n1 0:01 wait here\n2 0:04 I was scared')
})

it('lists what happened in a recording, with an id for each', async () => {
  const scene = await exchange()
  const { text, moments } = describeMoments(scene, 'A', 'a clip', false)
  const rows = text.split('\n').slice(1)
  expect(moments.length).toBeGreaterThan(2)
  expect(rows.map((r) => r.split(' ')[0])).toEqual(moments.map((m) => m.id))
  expect(moments.every((m, i) => m.frame < scene.frames.length && (!i || m.frame >= moments[i - 1].frame))).toBe(true)
  expect(text).toMatch(/upTilt.*hits/)
})

it('splits up someone talking for long, at the end of a sentence', () => {
  const lines = Array.from({ length: 14 }, (_, i) => ({ at: i, text: i === 6 ? 'and grab.' : 'so then' }))
  const pieces = (turns: Parameters<typeof paragraphsOf>[0]['turns']) => paragraphsOf({ lines, turns }).map((p) => [p.from, p.to, p.who])
  expect(pieces([{ line: 0, who: 'coach' }])).toEqual([[0, 6, 'coach'], [7, 13, 'coach']])
  expect(pieces([{ line: 0, who: 'coach' }, { line: 3, who: 'you' }])[0]).toEqual([0, 2, 'coach'])
  expect(pieces([]).at(-1)).toEqual([7, 13, null])
})
