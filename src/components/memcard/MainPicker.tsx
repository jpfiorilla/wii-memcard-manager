import { useRef } from "react";
import { Box, ButtonBase, Collapse, MenuItem, TextField, Tooltip } from "@mui/material";
import { CONTROL, FIELD, FOCUS, LINE, RADIUS, TEXT, picked } from "@/theme/tokens";
import { CharacterIcon, characterLabel, costumeCount } from "./CharacterIcon";

const CHARACTER_IDS = Array.from({ length: 26 }, (_, i) => i).sort((a, b) =>
  (characterLabel(a) ?? "").localeCompare(characterLabel(b) ?? ""),
);

/** Same in the dropdown and the alts under it. */
const ICON = 18;
const CELL = 28;
/** Where the dropdown's icon starts, so the first alt sits right under it. */
const ICON_LEFT = 12;
/** Fits "no alt" and the six of whoever has the most. */
const WIDTH = 212;
const UNFOLD_MS = 200;

/** The character greyed out and struck through. Full strength, since it's a choice and not a disabled one. */
const NoAlt = ({ ckind }: { ckind: number }) => (
  <Box component="span" sx={{ position: "relative", "& img": { filter: "grayscale(1) contrast(0.45) brightness(1.15)" } }}>
    <CharacterIcon ckind={ckind} size={ICON} isNamed />
    <Box component="svg" viewBox="0 0 18 18" aria-hidden sx={{ position: "absolute", inset: 0, width: ICON, height: ICON, overflow: "visible", strokeLinecap: "round" }}>
      <path d="M1 17 17 1" stroke={FIELD} strokeWidth={5} />
      <path d="M1 17 17 1" stroke={TEXT} strokeWidth={2} />
    </Box>
  </Box>
);

type MainPickerProps = {
  /** null when you haven't picked a main. */
  ckind: number | null;
  /** null when you don't stick to one. */
  alt: number | null;
  onChange: (main: { mainCharacter?: number | null; mainCostume: number | null }) => void;
};

/** Your main and its alt: one box, the character on top and its alts underneath once there is one. */
export function MainPicker({ ckind, alt, onChange }: MainPickerProps) {
  const hasMain = ckind !== null;
  // Folding shut still shows the last one's alts.
  const lastMain = useRef(ckind ?? 0);
  if (hasMain) lastMain.current = ckind;
  const shown = lastMain.current;
  const count = costumeCount(shown);

  return (
    <Box sx={{ my: "4px", display: "flex", justifyContent: "space-between", gap: "16px" }}>
      <Box>
        <Box sx={{ height: CONTROL, display: "flex", alignItems: "center" }}>Main</Box>
        <Collapse in={hasMain} timeout={UNFOLD_MS} unmountOnExit>
          <Box sx={{ height: CELL, display: "flex", alignItems: "center", color: "text.secondary" }}>
            <Tooltip describeChild placement="top-start" title="Optional. If you always use the same one, it tells you apart in offline dittos.">
              <span>Alt</span>
            </Tooltip>
          </Box>
        </Collapse>
      </Box>
      <Box sx={{ width: WIDTH, boxSizing: "border-box", border: `1px solid ${LINE}`, borderRadius: RADIUS.control, bgcolor: FIELD }}>
        <TextField
          select
          fullWidth
          value={ckind ?? ""}
          onChange={(e) => onChange({ mainCharacter: e.target.value === "" ? null : Number(e.target.value), mainCostume: null })}
          SelectProps={{ displayEmpty: true, SelectDisplayProps: { "aria-label": "Main" }, MenuProps: { slotProps: { paper: { sx: { maxHeight: 320 } } } } }}
          // The box around both is its outline, until it has the focus.
          sx={{
            "& .MuiOutlinedInput-root": { height: CONTROL - 2, bgcolor: "transparent" },
            "& .MuiOutlinedInput-root:not(.Mui-focused) .MuiOutlinedInput-notchedOutline": { border: 0 },
          }}
        >
          <MenuItem value="" data-track="Settings > Main: pick none">
            <Box component="span" sx={{ color: "text.secondary" }}>
              None
            </Box>
          </MenuItem>
          {CHARACTER_IDS.map((id) => (
            <MenuItem key={id} value={id} data-track="Settings > Main: pick character" data-track-detail={characterLabel(id) ?? String(id)}>
              <Box sx={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <CharacterIcon ckind={id} costume={id === ckind ? (alt ?? 0) : 0} size={ICON} isNamed />
                {characterLabel(id)}
              </Box>
            </MenuItem>
          ))}
        </TextField>
        <Collapse in={hasMain} timeout={UNFOLD_MS} unmountOnExit>
          <Box role="group" aria-label="Alt" sx={{ display: "flex", pl: `${ICON_LEFT - (CELL - ICON) / 2}px`, pt: "1px", pb: "7px" }}>
            {[null, ...Array.from({ length: count }, (_, c) => c)].map((c) => (
              <Tooltip key={c} title={c === null ? "No alt in particular" : ""}>
                <ButtonBase
                  aria-label={c === null ? "No alt in particular" : `Alt ${c + 1} of ${count}`}
                  aria-pressed={c === alt}
                  data-track="Settings > Alt: pick"
                  data-track-detail={`${characterLabel(shown)} ${c ?? "none"}`}
                  onClick={() => onChange({ mainCostume: c })}
                  sx={{ width: CELL, height: CELL, borderRadius: RADIUS.small, ...picked(c === alt), ...FOCUS }}
                >
                  {c === null ? <NoAlt ckind={shown} /> : <CharacterIcon ckind={shown} costume={c} size={ICON} isNamed />}
                </ButtonBase>
              </Tooltip>
            ))}
          </Box>
        </Collapse>
      </Box>
    </Box>
  );
}
