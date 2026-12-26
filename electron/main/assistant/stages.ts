/** Melee's external stage ids for the stages people play on. */
const STAGES: Record<number, [name: string, short: string]> = {
  2: ['Fountain of Dreams', 'FoD'],
  3: ['Pokemon Stadium', 'PS'],
  8: ["Yoshi's Story", 'YS'],
  28: ['Dream Land', 'DL'],
  31: ['Battlefield', 'BF'],
  32: ['Final Destination', 'FD'],
}

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')

export const stageShort = (id: number) => STAGES[id]?.[1] ?? 'XX'
export const stageNames = (id: number) => STAGES[id]?.[0] ?? `Stage ${id}`

export function matchesStage(id: number, wanted: string): boolean {
  const w = plain(wanted)
  const s = STAGES[id]
  if (!s || !w) return false
  return plain(s[1]) === w || plain(s[0]).startsWith(w)
}
