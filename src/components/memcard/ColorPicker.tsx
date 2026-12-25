import { Box, ButtonBase } from "@mui/material";
import { CONTROL, FOCUS, RADIUS, picked } from "@/theme/tokens";
import { CharacterIcon, characterLabel, costumeCount } from "./CharacterIcon";

type ColorPickerProps = {
  ckind: number;
  /** null when none is picked yet. */
  costume: number | null;
  onChange: (costume: number) => void;
};

/** A character's colors side by side. */
export function ColorPicker({ ckind, costume, onChange }: ColorPickerProps) {
  const count = costumeCount(ckind);
  return (
    <Box role="group" aria-label="Color" sx={{ display: "flex", gap: "4px" }}>
      {Array.from({ length: count }, (_, c) => (
        <ButtonBase
          key={c}
          aria-label={`Color ${c + 1} of ${count}`}
          aria-pressed={c === costume}
          data-track="Settings > Color: pick"
          data-track-detail={`${characterLabel(ckind)} ${c}`}
          onClick={() => onChange(c)}
          sx={{ width: CONTROL, height: CONTROL, borderRadius: RADIUS.control, ...picked(c === costume), ...FOCUS }}
        >
          <CharacterIcon ckind={ckind} costume={c} size={24} />
        </ButtonBase>
      ))}
    </Box>
  );
}
