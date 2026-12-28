/** Going from what a coach said to where it happened. */
import type { Part } from "@/components/preview/part";
import type { Lesson, LessonPlace } from "@/vite-env";

const BEFORE = 90;
const AFTER = 75;
/** Closer together than this they'd be the same scenario twice, like in electron/main/lessons/index.ts. */
const SAME_MOMENT = 120;

/** What plays when you go to one. */
export const partAround = ({ frame }: LessonPlace): Part => ({ from: Math.max(0, frame - BEFORE), to: frame + AFTER });

/** The comment to show on a frame: the last one that's started, for as long as its part goes on. */
export const saidAt = (places: LessonPlace[], at: number) => places.filter((p) => p.said && at >= p.frame - BEFORE / 3 && at < p.frame + AFTER).sort((a, b) => b.frame - a.frame)[0] ?? null;

export const placesIn = (lesson: Lesson, path: string) => lesson.takeaways.flatMap((t) => t.places).filter((p) => p.in === path);

/** How many scenarios its games would make. */
export function scenarioCount(lesson: Lesson): number {
  const games = new Set(lesson.games.map((g) => g.path));
  const all = lesson.takeaways.flatMap((t) => t.places).filter((p) => games.has(p.in)).sort((a, b) => a.in.localeCompare(b.in) || a.frame - b.frame);
  return all.filter((p, i) => !i || all[i - 1].in !== p.in || p.frame - all[i - 1].frame > SAME_MOMENT).length;
}
