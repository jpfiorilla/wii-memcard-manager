import { PINK_TEXT } from "@/theme/tokens";
import { THEM } from "./colors";
import { PLUS_SIZE, type PlusTag } from "./plusMinus";
import { StageText } from "./StageText";

/** Who can act first, and by how much, over their heads. Exported videos draw the same thing on a canvas. */
export function PlusTags({ tags, scale }: { tags: PlusTag[]; scale: number }) {
  return tags.map(({ text, who, x, y }) => (
    <StageText key={who} testId="plus-minus" x={x} y={y} size={PLUS_SIZE} color={who === "you" ? PINK_TEXT : THEM} scale={scale}>
      {text}
    </StageText>
  ));
}
