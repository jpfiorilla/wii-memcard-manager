import { ButtonBase } from "@mui/material";
import { Tip } from "@/components/controls/Tip";
import type { HotkeyId } from "@/hotkeys";
import { FOCUS, ON_STAGE_BACKGROUND, RADIUS, picked } from "@/theme/tokens";

/** Sits over any stage, whatever color it is there. */
export const ON_STAGE = { height: 40, borderRadius: RADIUS.control, bgcolor: ON_STAGE_BACKGROUND };

type StageButtonProps = {
  label: string;
  /** What the tooltip says it does, when that changes. */
  does?: string;
  hotkey: HotkeyId;
  /** Something else it does, on a line of its own. */
  also?: { label: string; hotkeys: HotkeyId[] };
  note?: string;
  track: string;
  isOn?: boolean;
  isUnavailable?: boolean;
  tipSide?: "top" | "bottom";
  onClick?: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  /** Called as the pointer goes down, for something that repeats while held. Give it with onStep. */
  onHold?: () => void;
  /** Once, from the keyboard. */
  onStep?: () => void;
  children: React.ReactNode;
};

/** A round-cornered button on top of the stage. */
export function StageButton({ label, does = label, hotkey, also, note, track, isOn, isUnavailable, tipSide = "top", onClick, onContextMenu, onHold, onStep, children }: StageButtonProps) {
  return (
    <Tip placement={tipSide} lines={[{ label: does, hotkeys: isUnavailable ? undefined : [hotkey] }, ...(also && !isUnavailable ? [also] : [])]} note={note}>
      <ButtonBase
        aria-label={label}
        aria-pressed={isOn}
        aria-disabled={isUnavailable}
        data-track={track}
        onContextMenu={onContextMenu}
        onPointerDown={(e) => e.button === 0 && onHold?.()}
        // With onHold, a click only counts from the keyboard: the pointer already did it going down.
        onClick={(e) => !isUnavailable && (onHold ? e.detail === 0 && onStep?.() : onClick?.())}
        sx={{ ...ON_STAGE, flex: "none", width: 40, "&:hover": { bgcolor: "rgba(48, 34, 80, 0.85)" }, ...(isOn && picked(true)), ...(isUnavailable && { color: "text.disabled", cursor: "default" }), ...FOCUS }}
      >
        {children}
      </ButtonBase>
    </Tip>
  );
}
