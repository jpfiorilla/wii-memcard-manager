import { useEffect, useState } from "react";
import { CircularProgress, Fade, Tooltip } from "@mui/material";

const FADE_MS = 200;

/** Spins while the app is doing anything, in the window or behind it. Hover for what. */
export function BusySpinner() {
  const [activity, setActivity] = useState<string | null>(null);
  /** Kept while fading out, so the words don't vanish first. */
  const [words, setWords] = useState("");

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
    <Tooltip title={words} placement="right">
      <Fade in={activity !== null} timeout={FADE_MS} easing="linear" unmountOnExit>
        <CircularProgress aria-label={words} disableShrink size={16} thickness={5} sx={{ flex: "none", color: "text.secondary" }} />
      </Fade>
    </Tooltip>
  );
}
