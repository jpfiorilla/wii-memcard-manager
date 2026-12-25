import { Box, Tooltip } from "@mui/material";

/** Melee external character IDs (CKIND order, MexTK fighter.h) → icon file + label. */
const CHARACTERS: ReadonlyArray<readonly [slug: string, label: string]> = [
  ["captain-falcon", "Captain Falcon"],
  ["donkey-kong", "DK"],
  ["fox", "Fox"],
  ["game-and-watch", "Game & Watch"],
  ["kirby", "Kirby"],
  ["bowser", "Bowser"],
  ["link", "Link"],
  ["luigi", "Luigi"],
  ["mario", "Mario"],
  ["marth", "Marth"],
  ["mewtwo", "Mewtwo"],
  ["ness", "Ness"],
  ["peach", "Peach"],
  ["pikachu", "Pikachu"],
  ["ice-climbers", "Ice Climbers"],
  ["jigglypuff", "Jigglypuff"],
  ["samus", "Samus"],
  ["yoshi", "Yoshi"],
  ["zelda", "Zelda"],
  ["sheik", "Sheik"],
  ["falco", "Falco"],
  ["young-link", "Young Link"],
  ["dr-mario", "Dr. Mario"],
  ["roy", "Roy"],
  ["pichu", "Pichu"],
  ["ganondorf", "Ganondorf"],
];

export function characterLabel(ckind: number): string | null {
  return CHARACTERS[ckind]?.[1] ?? null;
}

/** How many colors each one has, by character ID: the icons in public/charactericons. */
const COSTUMES = [6, 5, 4, 4, 6, 4, 5, 4, 5, 5, 4, 4, 5, 4, 4, 5, 5, 6, 5, 5, 4, 5, 5, 5, 4, 5];

export const costumeCount = (ckind: number) => COSTUMES[ckind] ?? 1;

/** Per-costume stock icons live in public/charactericons/<slug>/<costume>.png (0 = default). */
export function characterIconUrl(ckind: number, costume: number): string | null {
  const slug = CHARACTERS[ckind]?.[0];
  return slug ? `${import.meta.env.BASE_URL}charactericons/${slug}/${costume}.png` : null;
}

export function CharacterIcon({
  ckind,
  costume = 0,
  size = 20,
  isNamed = false,
}: {
  ckind: number;
  costume?: number;
  size?: number;
  /** Its name is already next to it, so screen readers don't say it twice. */
  isNamed?: boolean;
}) {
  const entry = CHARACTERS[ckind];
  if (!entry) return null;
  const [, label] = entry;
  return (
    <Box
      component="img"
      src={characterIconUrl(ckind, costume)!}
      onError={(e) => {
        const img = e.currentTarget as HTMLImageElement;
        if (!img.src.endsWith("/0.png")) img.src = characterIconUrl(ckind, 0)!;
      }}
      alt={isNamed ? "" : label}
      draggable={false}
      sx={{ width: size, height: size, imageRendering: "pixelated", display: "block", flexShrink: 0 }}
    />
  );
}

/** "Marth vs Falco" pair: you on the left, the CPU on the right. */
export function MatchupIcons({
  hmn,
  hmnCostume = 0,
  cpu,
  cpuCostume = 0,
  name,
  size = 20,
}: {
  hmn: number;
  hmnCostume?: number;
  cpu: number;
  cpuCostume?: number;
  name?: string;
  size?: number;
}) {
  const a = characterLabel(hmn);
  const b = characterLabel(cpu);
  if (!a || !b) return null;
  const title = `${a} (you) vs ${b} (CPU)${name ? ` — “${name}”` : ""}`;
  return (
    <Tooltip title={title}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.25 }} aria-label={title}>
        <CharacterIcon ckind={hmn} costume={hmnCostume} size={size} />
        <Box component="span" sx={{ fontSize: 10, color: "text.secondary", px: 0.25 }}>
          vs
        </Box>
        <CharacterIcon ckind={cpu} costume={cpuCostume} size={size} />
      </Box>
    </Tooltip>
  );
}
