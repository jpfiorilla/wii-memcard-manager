import { useRef, useState } from "react";
import { Box, ButtonBase, Menu, MenuItem } from "@mui/material";
import { Tip } from "@/components/controls/Tip";
import { FOCUS, RADIUS, picked } from "@/theme/tokens";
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
  isOn: boolean;
  isUnavailable: boolean;
  onToggle: () => void;
  onPick: (mode: FrameDataMode) => void;
};

/** Turns frame data on and off. The corner, or a right-click, picks how it's shown. */
export function FrameDataButton({ mode, isOn, isUnavailable, onToggle, onPick }: FrameDataButtonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const open = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isUnavailable) setIsOpen(true);
  };
  return (
    <Box ref={ref} sx={{ position: "relative", flex: "none" }}>
      <StageButton
        label="Show frame data"
        does={isUnavailable ? "No frame data without its replay" : isOn ? "Hide frame data" : "Show frame data"}
        hotkey="frameData"
        track="Toggle frame data"
        isOn={isOn && !isUnavailable}
        isUnavailable={isUnavailable}
        onClick={onToggle}
        onContextMenu={open}
      >
        <ModeIcon mode={mode} />
      </StageButton>
      {!isUnavailable && (
        <Tip placement="top" lines={[{ label: "Current move or whole clip", hotkeys: ["frameDataMode"] }]}>
          <ButtonBase
            aria-label="Frame data modes"
            aria-haspopup="menu"
            aria-expanded={isOpen}
            data-track="Frame data modes"
            onClick={open}
            onContextMenu={open}
            sx={{ position: "absolute", right: 0, bottom: 0, width: 18, height: 18, borderRadius: "0 0 10px 0", opacity: 0.75, "&:hover": { opacity: 1 }, ...FOCUS }}
          >
            <svg width={18} height={18} viewBox="0 0 18 18" fill="currentColor" aria-hidden>
              <path d="M13.5 7.5v6h-6z" />
            </svg>
          </ButtonBase>
        </Tip>
      )}
      <Menu
        open={isOpen}
        onClose={() => setIsOpen(false)}
        anchorEl={() => ref.current}
        anchorOrigin={{ vertical: -8, horizontal: "right" }}
        transformOrigin={{ vertical: "bottom", horizontal: "right" }}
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
