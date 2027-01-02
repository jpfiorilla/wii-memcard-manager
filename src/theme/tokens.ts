/**
 * The app's look, in one place. The window itself stays quiet and violet so the stages carry the
 * color; pink means "you" in a preview, and "on" or "picked" everywhere else.
 */
export const VOID = "#0d0221";
export const FIELD = "#150c2b";
/** Dialogs. */
export const SURFACE = "#1b1130";
/** Things floating above everything: menus, tooltips, messages. */
export const RAISED = "#2a2142";
export const RAISED_ON = "#4b3a75";
export const LINE = "#3a2f55";
/** Behind a preview until its stage is known. */
export const STAGE = "#100c1c";

export const TEXT = "#faf8ff";
export const QUIET = "#c8b8e8";
export const PINK = "#ff3d9a";
/** Pink that's readable as text. */
export const PINK_TEXT = "#ff6eb5";
/** What a coach said. Nothing else is yellow except a frame with a hitbox out. */
export const LESSON = "#ffd84d";
export const FOCUS_BLUE = "#7dd3fc";
/** Sits over any stage, whatever color it is there. */
export const ON_STAGE_BACKGROUND = "rgba(13, 2, 33, 0.72)";

/** Type: 12 for counts, 14 for nearly everything, 18 for titles, 22 for the name and percents. Chat is read, not glanced at: 19, and 16 around it. */
export const SIZE = { small: 12, body: 14, aside: 16, reading: 19, title: 18, big: 22 };
/** Corners: rows and stills, then controls, then panels. */
export const RADIUS = { small: "6px", control: "10px", panel: "14px" };
/** Every control you press or type in. */
export const CONTROL = 40;

export const HOVER = "rgba(255, 255, 255, 0.07)";
export const FOCUS = { "&.Mui-focusVisible, &:focus-visible": { outline: `2px solid ${FOCUS_BLUE}`, outlineOffset: "1px" } };

const PICKED = "rgba(255, 61, 154, 0.2)";
/** The one way anything looks picked: a playlist, a savestate, a matchup, a folder. */
export const picked = (isPicked: boolean) => ({
  bgcolor: isPicked ? PICKED : "transparent",
  boxShadow: isPicked ? `inset 0 0 0 1.5px ${PINK}` : "none",
  "&:hover": { bgcolor: isPicked ? PICKED : HOVER },
});

/** One of several selected at once. Stronger than `picked`, and always with a check. */
export const chosenOfMany = { bgcolor: "#8a2a68", color: TEXT, boxShadow: "none", "&:hover": { bgcolor: "#9a3175" } };
/** The rest step back meanwhile. */
export const notChosen = { opacity: 0.45, "&:hover, &.Mui-focusVisible": { opacity: 1, bgcolor: HOVER } };
