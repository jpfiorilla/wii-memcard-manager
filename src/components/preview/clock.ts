/** Whole games are in minutes and seconds, since nobody thinks of one as 11680 frames. */
export const clock = (frame: number) => `${Math.floor(frame / 3600)}:${String(Math.floor(frame / 60) % 60).padStart(2, "0")}`;
