import { useRef, useState } from "react";
import { Box, Menu, MenuItem } from "@mui/material";
import { RADIUS, picked } from "@/theme/tokens";
import { StageButton } from "./StageButton";
import type { FrameDataMode } from "./useSavedToggle";

const MODES: { mode: FrameDataMode; label: string }[] = [
  { mode: "move", label: "Current move" },
  { mode: "clip", label: "Whole clip" },
];

function ModeIcon({ mode }: { mode: FrameDataMode }) {
  if (mode === "clip") {
    return (
      <svg width={22} height={22} viewBox="0 0 22 22" fill="currentColor" aria-hidden>
        <rect x={3} y={5} width={9} height={5} rx={1.2} />
        <rect x={14} y={5} width={5} height={5} rx={1.2} fillOpacity={0.5} />
        <rect x={3} y={12} width={4} height={5} rx={1.2} fillOpacity={0.5} />
        <rect x={9} y={12} width={10} height={5} rx={1.2} />
      </svg>
    );
  }
  return (
    <svg width={22} height={22} viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
      <path d="M3 14h9M16 14h3" strokeOpacity={0.55} />
      <path d="M14 6v11" />
    </svg>
  );
}

type FrameDataButtonProps = {
  mode: FrameDataMode;
  /** Off for a whole game, where all of it at once is too fine to read. */
  canPick: boolean;
  isOn: boolean;
  isUnavailable: boolean;
  onToggle: () => void;
  onPick: (mode: FrameDataMode) => void;
};

/** Turns frame data on and off. A right-click, or its hotkey, picks how it's shown. */
export function FrameDataButton({ mode, canPick, isOn, isUnavailable, onToggle, onPick }: FrameDataButtonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const open = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isUnavailable && canPick) setIsOpen(true);
  };
  return (
    <Box ref={ref} sx={{ position: "relative", flex: "none" }}>
      <StageButton
        label="Show frame data"
        does={isUnavailable ? "No frame data without its replay" : isOn ? "Hide frame data" : "Show frame data"}
        hotkey="frameData"
        also={canPick ? { label: mode === "move" ? "Show whole clip" : "Show current move", hotkeys: ["frameDataMode"] } : undefined}
        track="Toggle frame data"
        isOn={isOn && !isUnavailable}
        isUnavailable={isUnavailable}
        onClick={onToggle}
        onContextMenu={open}
      >
        <ModeIcon mode={mode} />
      </StageButton>
      <Menu
        open={isOpen}
        onClose={() => setIsOpen(false)}
        anchorEl={() => ref.current}
        anchorOrigin={{ vertical: 48, horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ list: { "aria-label": "Frame data" } }}
      >
        {MODES.map((m) => (
          <MenuItem
            key={m.mode}
            role="menuitemradio"
            aria-checked={m.mode === mode}
            data-track={`Frame data: ${m.label}`}
            onClick={() => {
              setIsOpen(false);
              onPick(m.mode);
            }}
            sx={{ gap: "10px", mx: "6px", px: "10px", borderRadius: RADIUS.small, ...picked(m.mode === mode) }}
          >
            <ModeIcon mode={m.mode} />
            {m.label}
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
}
