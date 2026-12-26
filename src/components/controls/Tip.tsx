import type { ReactElement } from "react";
import { Box, Tooltip, type TooltipProps } from "@mui/material";
import { HOTKEYS, type HotkeyId } from "@/hotkeys";
import { QUIET, TEXT } from "@/theme/tokens";

/** How a hotkey looks everywhere: one little key each. */
export function Keycaps({ hotkeys }: { hotkeys: HotkeyId[] }) {
  return (
    <Box component="span" sx={{ display: "inline-flex", gap: "4px", flex: "none" }}>
      {hotkeys.flatMap((id) => HOTKEYS[id].cap).map((cap) => (
        <Box
          key={cap}
          component="kbd"
          sx={{
            boxSizing: "border-box",
            minWidth: 20,
            height: 20,
            px: "5px",
            display: "grid",
            placeItems: "center",
            borderRadius: "5px",
            border: "1px solid rgba(255, 255, 255, 0.28)",
            borderBottomWidth: 2,
            bgcolor: "rgba(255, 255, 255, 0.08)",
            color: TEXT,
            font: '600 11px/1 "DM Sans", system-ui, sans-serif',
          }}
        >
          {cap}
        </Box>
      ))}
    </Box>
  );
}

type Line = { label: string; hotkeys?: HotkeyId[] };

type TipProps = {
  /** What it does, one line per thing. */
  lines: Line[];
  /** Anything worth explaining. Never the hotkey: that goes in `hotkeys`. */
  note?: string;
  placement?: TooltipProps["placement"];
  isHidden?: boolean;
  children: ReactElement;
};

/** A tooltip with hotkeys: words on the left, keys in their own column on the right. */
export function Tip({ lines, note, placement, isHidden, children }: TipProps) {
  const title = (
    <Box component="span" sx={{ display: "grid", gridTemplateColumns: "1fr auto", columnGap: "16px", rowGap: "6px", alignItems: "center" }}>
      {lines.map(({ label, hotkeys }) => (
        <Box key={label} component="span" sx={{ display: "contents" }}>
          <Box component="span" sx={{ gridColumn: hotkeys ? "auto" : "1 / -1" }}>
            {label}
          </Box>
          {hotkeys && (
            <Box component="span" sx={{ justifySelf: "end" }}>
              <Keycaps hotkeys={hotkeys} />
            </Box>
          )}
        </Box>
      ))}
      {note && (
        <Box component="span" sx={{ gridColumn: "1 / -1", color: QUIET, whiteSpace: "pre-line" }}>
          {note}
        </Box>
      )}
    </Box>
  );
  return (
    <Tooltip describeChild placement={placement} title={isHidden ? "" : title}>
      {children}
    </Tooltip>
  );
}
