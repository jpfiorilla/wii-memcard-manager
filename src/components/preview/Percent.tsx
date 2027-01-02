import type { ReactNode } from "react";
import { Box } from "@mui/material";
import { CharacterIcon } from "@/components/memcard/CharacterIcon";
import { SIZE } from "@/theme/tokens";
import { ON_STAGE } from "./StageButton";

/** Room for three digits whatever it shows, so nothing beside it moves. With the button next to it, as wide as a Controller. */
const PERCENT_WIDTH = 120;

type PercentProps = { ckind: number; costume: number; value: number; color: string; shake: [x: number, y: number]; children?: ReactNode };

export function Percent({ ckind, costume, value, color, shake, children }: PercentProps) {
  return (
    <Box
      data-testid="percent"
      sx={{ ...ON_STAGE, position: "relative", flex: "none", width: PERCENT_WIDTH, "@container (max-width: 640px)": { width: 92 }, pointerEvents: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", color, fontSize: SIZE.big, lineHeight: 1, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
    >
      <CharacterIcon ckind={ckind} costume={costume} size={26} />
      <span style={{ transform: `translate(${shake[0]}px, ${shake[1]}px)` }}>{value}%</span>
      {children}
    </Box>
  );
}
