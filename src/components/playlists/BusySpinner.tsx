import { useEffect, useState } from "react";
import { Box, CircularProgress, Fade, Tooltip, keyframes } from "@mui/material";
import { PINK, QUIET } from "@/theme/tokens";

const FADE_MS = 200;
const toPink = keyframes({ from: { color: QUIET }, to: { color: PINK } });

/** Spins while the app is doing anything, in the window or behind it. Its tooltip says what, right away. */
export function BusySpinner() {
  const [activity, setActivity] = useState<string | null>(null);
  /** Kept while fading out, so the words don't vanish first. */
  const [words, setWords] = useState("");
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    const show = (what: string | null) => {
      isCurrent = false;
      setActivity(what);
      if (what) setWords(what);
    };
    const off = window.activity.onChanged(show);
    void window.activity.get().then((what) => {
      if (isCurrent) show(what);
    });
    return () => {
      isCurrent = false;
      off();
    };
  }, []);

  return (
    <Tooltip
      title={words}
      placement="right"
      enterDelay={0}
      enterNextDelay={0}
      open={isHovered && activity !== null}
      onOpen={() => setIsHovered(true)}
      onClose={() => setIsHovered(false)}
    >
      <Fade in={activity !== null} timeout={FADE_MS} easing="linear" unmountOnExit>
        {/* The padding makes it easy to hover. */}
        <Box sx={{ flex: "none", display: "flex", p: "12px", animation: `${toPink} 1.2s ease-in-out infinite alternate` }}>
          <CircularProgress aria-label={words} color="inherit" disableShrink size={16} thickness={5} />
        </Box>
      </Fade>
    </Tooltip>
  );
}
