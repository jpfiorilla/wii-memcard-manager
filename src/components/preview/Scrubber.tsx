import { Box } from "@mui/material";
import { PINK } from "@/theme/tokens";
import { useScrub, type ScrubProps } from "./useScrub";

/** How far through the clip it is. */
export function Progress({ done }: { done: number }) {
  return (
    <Box sx={{ width: "100%", height: 3, borderRadius: 2, overflow: "hidden", bgcolor: "rgba(255, 255, 255, 0.18)" }}>
      <Box sx={{ height: "100%", borderRadius: 2, bgcolor: "text.secondary" }} style={{ width: `${done * 100}%` }} />
    </Box>
  );
}

/** What it goes by at the ends while trimming. */
const GRIP = { content: '""', position: "absolute", top: "50%", width: 2, height: 10, mt: "-5px", borderRadius: 1, bgcolor: "#0b0716" };

/** The timeline: click or drag to go anywhere in the clip. */
export function Scrubber({ at, count, part, ...on }: ScrubProps) {
  const isTrimming = Boolean(on.onEnd);
  const scrubProps = useScrub({ at, count, part, ...on }, "points");
  const pct = (frame: number) => `${(frame / (count - 1)) * 100}%`;
  return (
    <Box
      aria-label="Timeline"
      data-track="Scrub preview"
      {...scrubProps}
      sx={{
        position: "relative",
        flex: 1,
        minWidth: 0,
        height: 40,
        display: "flex",
        alignItems: "center",
        cursor: "pointer",
        touchAction: "none",
        "&:hover .knob, &:active .knob": { opacity: 1 },
      }}
    >
      <Progress done={at / (count - 1)} />
      {part && (
        <Box
          data-testid="part"
          sx={
            isTrimming
              ? // Around the part, so what's kept is between the handles and none of it is under them.
                { position: "absolute", top: 3, height: 28, mx: "-12px", boxSizing: "content-box", borderRadius: "7px", border: `solid ${PINK}`, borderWidth: "3px 12px", "&::before": { ...GRIP, left: -7 }, "&::after": { ...GRIP, right: -7 } }
              : { position: "absolute", top: 9, height: 22, minWidth: 12, boxSizing: "border-box", borderRadius: "5px", border: `2px solid ${PINK}`, borderInlineWidth: 5, bgcolor: "rgba(255, 61, 154, 0.2)", cursor: "grab", "&:active": { cursor: "grabbing" } }
          }
          style={{ left: pct(part.from), width: `${((part.to - 1 - part.from) / (count - 1)) * 100}%` }}
        />
      )}
      <Box
        className="knob"
        sx={{ position: "absolute", width: part ? 2 : 14, height: 14, ml: part ? "-1px" : "-7px", borderRadius: part ? 0 : "50%", bgcolor: "text.primary", opacity: part ? 1 : 0, pointerEvents: "none", transition: "opacity 120ms" }}
        style={{ left: pct(at) }}
      />
    </Box>
  );
}
