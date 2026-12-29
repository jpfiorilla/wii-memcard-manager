import { SHOWS_FRAME_DATA, SHOWS_HITBOXES, SHOWS_INPUTS, SHOWS_PLUS, useDiMode, useDriftMode, useFrameDataMode, useSavedToggle } from "./useSavedToggle";

export type Overlays = ReturnType<typeof useOverlays>;

/** What's on over the stage, the same in every scenario, clip and game. */
export function useOverlays() {
  const [showsHitboxes, toggleHitboxes] = useSavedToggle(SHOWS_HITBOXES);
  const [diMode, turnDi] = useDiMode();
  const [showsInputs, toggleInputs] = useSavedToggle(SHOWS_INPUTS);
  const [driftMode, turnDrift] = useDriftMode();
  const [showsPlus, togglePlus] = useSavedToggle(SHOWS_PLUS);
  const [showsFrameData, toggleFrameData] = useSavedToggle(SHOWS_FRAME_DATA);
  const [frameDataMode, setFrameDataMode] = useFrameDataMode();
  return {
    showsHitboxes,
    toggleHitboxes,
    diMode,
    turnDi,
    showsDi: diMode !== "off",
    showsDiStick: diMode === "stick",
    showsInputs,
    toggleInputs,
    driftMode,
    turnDrift,
    showsDrift: driftMode !== "off",
    showsJumps: driftMode === "jumps",
    showsPlus,
    togglePlus,
    showsFrameData,
    toggleFrameData,
    frameDataMode,
    /** Turns it on too. */
    pickFrameData: (mode: typeof frameDataMode) => {
      setFrameDataMode(mode);
      if (!showsFrameData) toggleFrameData();
    },
  };
}
