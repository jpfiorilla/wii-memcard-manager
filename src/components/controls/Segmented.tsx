import type { ReactNode } from "react";
import { Box, ButtonBase, Tooltip } from "@mui/material";
import { FIELD, FOCUS, HOVER, LINE, RADIUS, RAISED_ON, SIZE } from "@/theme/tokens";

type Option<T extends string> = { value: T; label: string; icon?: ReactNode };

type SegmentedProps<T extends string> = {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

/** One choice out of a few, side by side. Options with an icon show only that, with the label as a tooltip. */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  return (
    <Box role="group" aria-label={label} sx={{ flex: "none", display: "flex", p: "2px", borderRadius: RADIUS.control, bgcolor: FIELD, border: `1px solid ${LINE}` }}>
      {options.map((o) => {
        const isOn = o.value === value;
        return (
          <Tooltip key={o.value} title={o.icon ? o.label : ""}>
            <ButtonBase
              aria-label={o.label}
              aria-pressed={isOn}
              onClick={() => onChange(o.value)}
              sx={{
                height: o.icon ? 28 : 34,
                minWidth: 36,
                px: o.icon ? 0 : "12px",
                borderRadius: "7px",
                fontSize: SIZE.body,
                fontWeight: 500,
                bgcolor: isOn ? RAISED_ON : "transparent",
                color: isOn ? "text.primary" : "text.secondary",
                "&:hover": { bgcolor: isOn ? RAISED_ON : HOVER },
                ...FOCUS,
              }}
            >
              {o.icon ?? o.label}
            </ButtonBase>
          </Tooltip>
        );
      })}
    </Box>
  );
}
