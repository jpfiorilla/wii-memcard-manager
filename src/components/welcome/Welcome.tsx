import type { ReactNode } from "react";
import { Box, Button, Typography } from "@mui/material";
import FolderOutlinedIcon from "@mui/icons-material/FolderOutlined";
import { DpadDown, DpadDownIcon } from "@/components/controls/DpadDown";
import { SavestatePreview } from "@/components/preview/SavestatePreview";
import { LINE, RADIUS, SIZE } from "@/theme/tokens";
import type { ClipperState, Scene } from "@/vite-env";
import { example3 } from "./exampleScene";

function Picture({ scene, title, about, children }: { scene: Scene; title: ReactNode; about: string; children?: ReactNode }) {
  return (
    <Box component="li" sx={{ minWidth: 0, display: "flex", flexDirection: "column", gap: "14px" }}>
      {/* As big as three across allows, but never so tall that the page would scroll. */}
      <Box sx={{ height: "min(21vw, 100vh - 410px)", position: "relative", overflow: "hidden", borderRadius: RADIUS.panel, border: `1px solid ${LINE}` }}>
        <SavestatePreview scene={scene} size="still" />
        {children}
      </Box>
      <Box>
        <Typography variant="h6" component="h3">
          {title}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: "4px", textWrap: "pretty" }}>
          {about}
        </Typography>
      </Box>
    </Box>
  );
}

const WII: Record<ClipperState["mirror"], string> = {
  waiting: "Looking for your Wii",
  connected: "Your Wii is connected. Play a game!",
  recording: "Saving the game you're playing",
  "not set up": "To save games from your Wii, put its address in Edit Clip Settings in the menu bar",
  off: "To save games from your Wii, turn on Mirror the Wii and Clip Games in the menu bar",
};

type WelcomeProps = { clipper: ClipperState | null } & (
  | { step: "folder"; onChooseFolder: () => void }
  | { step: "first scenario"; onFromReplays: () => void; onAutoImproover: () => void }
);

/** What the app is for, shown until there is a scenario to look at. */
export function Welcome(props: WelcomeProps) {
  const { clipper, step } = props;
  const isFolderStep = step === "folder";
  return (
    <Box component="main" data-track-view={`Welcome: ${step}`} sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: "32px", pb: "16px" }}>
      <Box sx={{ maxWidth: 640 }}>
        <Typography component="h2" sx={{ fontSize: 36, lineHeight: 1.12, fontWeight: 700, letterSpacing: "-0.025em", textWrap: "balance" }}>
          {isFolderStep ? "Practice the moments that beat you" : "Now make your first scenario"}
        </Typography>
        <Typography color="text.secondary" sx={{ mt: "12px", fontSize: 16, lineHeight: 1.5, textWrap: "pretty" }}>
          {isFolderStep ? (
            "A scenario is a few seconds from one of your real games. On the Wii you play it again, and your opponent does exactly what they did."
          ) : (
            <>
              Play a game on the Wii and press <DpadDown />, or start with replays you already have.
            </>
          )}
        </Typography>
      </Box>

      <Box component="ol" sx={{ m: 0, p: 0, listStyle: "none", display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "24px" }}>
        <Picture scene={example3.game} title="Play" about="Play Slippi on your Wii. Every game is saved to this Mac." />
        <Picture
          scene={example3.press}
          title={
            <>
              Press <DpadDown />
            </>
          }
          about={`When a moment gets away from you, press it and play on. The ${clipper?.seconds ?? 7} seconds before become a scenario.`}
        >
          <Box sx={{ position: "absolute", right: 12, bottom: 12, display: "flex", p: "10px", borderRadius: RADIUS.control, bgcolor: "rgba(13, 2, 33, 0.72)", fontSize: 48, lineHeight: 0 }}>
            <DpadDownIcon />
          </Box>
        </Picture>
        <Picture scene={example3.again} title="Practice it" about="Start TM Sync on the Wii. Your scenarios are waiting in Training Mode." />
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", gap: "16px", fontSize: SIZE.body }}>
        {props.step === "folder" ? (
          <Button variant="contained" startIcon={<FolderOutlinedIcon />} onClick={props.onChooseFolder}>
            Choose a folder for your scenarios
          </Button>
        ) : (
          <>
            <Button variant="contained" startIcon={<FolderOutlinedIcon />} onClick={props.onFromReplays}>
              Make scenarios from replays
            </Button>
            {clipper && !clipper.savestates && (
              <Button variant="outlined" onClick={props.onAutoImproover}>
                Turn on Auto-Improover
              </Button>
            )}
            {clipper?.savestates && <Typography color="text.secondary">{WII[clipper.mirror]}</Typography>}
          </>
        )}
      </Box>
    </Box>
  );
}
