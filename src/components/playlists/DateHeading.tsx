import { Box } from "@mui/material";
import { FIELD, QUIET, SIZE, TEXT } from "@/theme/tokens";

/** How tall a date is, so what you go to doesn't end up behind one. */
export const HEADING = 34;

/** Stays at the top while what's under it scrolls by. */
export const headingSx = { gridColumn: "1 / -1", position: "sticky", top: 0, zIndex: 1, flex: "none", m: 0, height: HEADING, bgcolor: FIELD, display: "flex", alignItems: "flex-end", pb: "3px", fontSize: SIZE.body, lineHeight: "20px", fontWeight: 600, color: TEXT };

export const Count = ({ of }: { of: number }) => (
  <Box component="span" sx={{ fontWeight: 400, color: QUIET, fontVariantNumeric: "tabular-nums" }}>
    {of}
  </Box>
);

/** A page of a calendar with the day on it, or a whole month of them. */
export const CalendarPage = ({ day }: { day?: number }) => (
  <svg width={20} height={20} viewBox="0 0 20 20" fill="none" stroke={QUIET} strokeWidth={1.4} strokeLinecap="round" aria-hidden style={{ flex: "none" }}>
    <rect x={2} y={3.2} width={16} height={15} rx={3} />
    <path d="M6.5 1.5v3M13.5 1.5v3" />
    {day ? (
      <text x={10} y={15} textAnchor="middle" fill={TEXT} stroke="none" fontSize={10} fontWeight={700} style={{ fontVariantNumeric: "tabular-nums" }}>
        {day}
      </text>
    ) : (
      <path d="M6 9.5h.01M10 9.5h.01M14 9.5h.01M6 13.5h.01M10 13.5h.01M14 13.5h.01" strokeWidth={2} />
    )}
  </svg>
);
