import { ckindName } from '../gcmemcard/tmceExportHeader'

/** How players write them, the same as in a scenario's name (native/slp-savestates/src/main.rs). */
const SHORT: Record<string, string> = {
  captainfalcon: 'falcon', jigglypuff: 'puff', drmario: 'doc', donkeykong: 'dk', ganondorf: 'ganon', iceclimbers: 'ics', popo: 'ics', nana: 'ics',
  younglink: 'ylink', pikachu: 'pika', mrgamewatch: 'gnw', mrgameandwatch: 'gnw', gamewatch: 'gnw', gameandwatch: 'gnw',
}

export function shortName(ckind: number): string {
  const plain = (ckindName(ckind) ?? 'unknown').toLowerCase().replace(/[^a-z]/g, '')
  return SHORT[plain] ?? plain
}
