/**
 * How to coach, for Claude to read when a question calls for it. One file each, in our own words. They draw on Kodorin's
 * "Melee Fundamentals For Improvement v2" and lloD's "Guide to Improvement". To add one, add a file: a title, then "Use for:".
 */
const files = import.meta.glob<string>('./*.md', { query: '?raw', import: 'default', eager: true })

export type Skill = { name: string; title: string; useFor: string; text: string }

export const SKILLS: Skill[] = Object.entries(files).map(([file, raw]) => {
  // Git on Windows can check them out with its own line endings.
  const text = raw.replace(/\r\n/g, '\n')
  const [, title, useFor] = /^# (.+)\nUse for: (.+)\n/.exec(text) ?? []
  if (!title) throw new Error(`${file} needs a title, then "Use for:".`)
  return { name: file.replace(/^\.\/|\.md$/g, ''), title, useFor, text }
})

export const skillNamed = (name: string) => SKILLS.find((s) => s.name === name)

/** What there is, for the prompt. */
export const skillList = () => SKILLS.map((s) => `  - ${s.name}: ${s.useFor}`).join('\n')
