import { Box, ButtonBase, MenuItem, TextField, Tooltip } from "@mui/material";
import { CONTROL, FIELD, FOCUS, LINE, RADIUS, picked } from "@/theme/tokens";
import { CharacterIcon, characterLabel, costumeCount } from "./CharacterIcon";

const CHARACTER_IDS = Array.from({ length: 26 }, (_, i) => i).sort((a, b) =>
  (characterLabel(a) ?? "").localeCompare(characterLabel(b) ?? ""),
);

/** Same in the dropdown and the costumes under it. */
const ICON = 18;
const CELL = 28;
/** Where the dropdown's icon starts, so the first costume sits right under it. */
const ICON_LEFT = 12;

const label = { display: "flex", alignItems: "center" };

type MainPickerProps = {
  ckind: number;
  /** null when none is picked yet. */
  costume: number | null;
  onChange: (main: { mainCharacter?: number; mainCostume: number | null }) => void;
};

/** Your main and its costume: one box, the character on top and its costumes underneath. */
export function MainPicker({ ckind, costume, onChange }: MainPickerProps) {
  const count = costumeCount(ckind);
  return (
    <Box sx={{ my: "4px", display: "flex", justifyContent: "space-between", gap: "16px" }}>
      <Box sx={{ display: "grid", gridTemplateRows: `${CONTROL}px ${CELL}px` }}>
        <Box sx={label}>Main</Box>
        <Box sx={label}>
          <Tooltip describeChild placement="top-start" title="Also tells you apart in dittos from replays without connect codes.">
            <span>Costume</span>
          </Tooltip>
        </Box>
      </Box>
      <Box sx={{ width: 184, boxSizing: "border-box", border: `1px solid ${LINE}`, borderRadius: RADIUS.control, bgcolor: FIELD }}>
        <TextField
          select
          fullWidth
          value={ckind}
          onChange={(e) => onChange({ mainCharacter: Number(e.target.value), mainCostume: null })}
          SelectProps={{ SelectDisplayProps: { "aria-label": "Main" }, MenuProps: { slotProps: { paper: { sx: { maxHeight: 320 } } } } }}
          // The box around both is its outline, until it has the focus.
          sx={{
            "& .MuiOutlinedInput-root": { height: CONTROL - 1, bgcolor: "transparent" },
            "& .MuiOutlinedInput-root:not(.Mui-focused) .MuiOutlinedInput-notchedOutline": { border: 0 },
          }}
        >
          {CHARACTER_IDS.map((id) => (
            <MenuItem key={id} value={id} data-track="Settings > Main: pick character" data-track-detail={characterLabel(id) ?? String(id)}>
              <Box sx={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <CharacterIcon ckind={id} costume={id === ckind ? (costume ?? 0) : 0} size={ICON} />
                {characterLabel(id)}
              </Box>
            </MenuItem>
          ))}
        </TextField>
        <Box role="group" aria-label="Costume" sx={{ display: "flex", pl: `${ICON_LEFT - (CELL - ICON) / 2}px`, pb: "7px" }}>
          {Array.from({ length: count }, (_, c) => (
            <ButtonBase
              key={c}
              aria-label={`Costume ${c + 1} of ${count}`}
              aria-pressed={c === costume}
              data-track="Settings > Costume: pick"
              data-track-detail={`${characterLabel(ckind)} ${c}`}
              onClick={() => onChange({ mainCostume: c })}
              sx={{ width: CELL, height: CELL, borderRadius: RADIUS.small, ...picked(c === costume), ...FOCUS }}
            >
              <CharacterIcon ckind={ckind} costume={c} size={ICON} />
            </ButtonBase>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
