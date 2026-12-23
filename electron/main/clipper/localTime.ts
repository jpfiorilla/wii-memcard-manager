/** A replay's start time (UTC) on this Mac's clock, as "2026-12-23T09:55:40"; null if it can't be read. */
export function localTime(startAt: string): string | null {
  const d = new Date(startAt)
  if (Number.isNaN(d.getTime())) return null
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`
}
