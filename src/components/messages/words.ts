/**
 * What the app behind the window has to say. It goes in the window when you're looking at it and to the Mac when you're not,
 * with the same words. The main process reads this too.
 */
type Item = { path: string; name: string };

export type News =
  /** After a game. */
  | { about: "saved"; scenarios: Item[]; clips: Item[] }
  | { about: "deletedOnWii"; names: string[] }
  | { about: "other"; title: string; body?: string; isProblem?: true };

export type Words = { title: string; body?: string };

const counted = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export function wordsFor(news: News): Words {
  if (news.about === "saved") {
    const { scenarios, clips } = news;
    const what = [scenarios.length && counted(scenarios.length, "scenario"), clips.length && counted(clips.length, "clip")].filter(Boolean).join(" and ");
    return { title: `${what} saved`, body: [...scenarios, ...clips].map((i) => i.name).join(", ") };
  }
  if (news.about === "deletedOnWii") return { title: `${counted(news.names.length, "scenario")} deleted on the Wii`, body: news.names.join(", ") };
  return { title: news.title, body: news.body };
}

/** One more while the last is still up: they add up instead of taking its place. */
export const together = (a: News | undefined, b: News): News => {
  if (a?.about === "saved" && b.about === "saved") return { about: "saved", scenarios: [...a.scenarios, ...b.scenarios], clips: [...a.clips, ...b.clips] };
  if (a?.about === "deletedOnWii" && b.about === "deletedOnWii") return { about: "deletedOnWii", names: [...a.names, ...b.names] };
  return b;
};
