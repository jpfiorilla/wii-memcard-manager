/** Clips by when they happened, for the headings in the Clips tab. The stories are in docs/stories/clips-by-date.md. */

/** Playing past midnight is still the same night, so the day turns over at 5 in the morning. */
const DAY_STARTS_AT = 5;

/** Midnight of the day it counts for. */
function dayOf(ms: number): Date {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < DAY_STARTS_AT ? 1 : 0));
}

const daysBetween = (from: Date, to: Date) => Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / 86_400_000);
const say = (day: Date, how: Intl.DateTimeFormatOptions) => day.toLocaleDateString("en-US", how);

/** The heading it goes under, and whether that's one day or many. */
export function headingFor(ms: number, now: number): { title: string; isOneDay: boolean } {
  const [day, today] = [dayOf(ms), dayOf(now)];
  const ago = daysBetween(day, today);
  if (ago <= 0) return { title: "Today", isOneDay: true };
  if (ago === 1) return { title: "Yesterday", isOneDay: true };
  if (ago < 7) return { title: say(day, { weekday: "long" }), isOneDay: true };
  const months = (today.getFullYear() - day.getFullYear()) * 12 + today.getMonth() - day.getMonth();
  if (months === 0) return { title: "Earlier this month", isOneDay: false };
  if (months === 1) return { title: "Last month", isOneDay: false };
  return { title: say(day, { month: "long", ...(day.getFullYear() !== today.getFullYear() && { year: "numeric" }) }), isOneDay: false };
}

export type DateGroup<T> = { title: string; isOneDay: boolean; items: T[] };

/** In the order they come, newest first. */
export function byDate<T extends { mtimeMs: number }>(items: T[], now: number): DateGroup<T>[] {
  const groups: DateGroup<T>[] = [];
  for (const item of items) {
    const heading = headingFor(item.mtimeMs, now);
    const last = groups[groups.length - 1];
    if (last?.title === heading.title) last.items.push(item);
    else groups.push({ ...heading, items: [item] });
  }
  return groups;
}

/** Such as Dec 12, for under a heading that's longer than a day. */
export const shortDate = (ms: number) => say(dayOf(ms), { month: "short", day: "numeric" });

/** The heading already says when. A name that's only a date stays. */
export const withoutDate = (name: string) => name.replace(/\s+\d{4}-\d{2}-\d{2}$/, "") || name;
