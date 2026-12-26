import { expect, it } from 'vitest'
import { systemPrompt } from '../electron/main/chat/prompt'
import { SKILLS } from '../electron/main/chat/skills'
import { newTrail, runChatTool, type Reach } from '../electron/main/chat/tools'
import type { Scene } from '../electron/main/preview/scene'

it('every skill says what it is for, is short, and only points at skills there are', () => {
  expect(SKILLS.length).toBeGreaterThan(5)
  for (const s of SKILLS) {
    expect(systemPrompt('clip')).toContain(`- ${s.name}: ${s.useFor}`)
    expect(s.text.split(/\s+/).length).toBeLessThan(500)
    for (const [, other] of s.text.matchAll(/`([a-z-]+)`/g)) expect(SKILLS.map((x) => x.name)).toContain(other)
  }
})

it('reads one, says so in plain words, and its numbers count as looked up', async () => {
  const trail = newTrail()
  const at = { scene: {} as Scene, level: 'clip' as const, reach: {} as Reach, trail }
  expect(await runChatTool('read_skill', { name: 'reaction-points' }, at)).toMatch(/about 15 frames/)
  expect(trail.looked).toEqual(['how to think about reaction points'])
  expect(trail.shown.join()).toMatch(/15/)
  await expect(runChatTool('read_skill', { name: 'wobbling' }, at)).rejects.toThrow()
})
