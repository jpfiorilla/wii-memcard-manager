import { useState } from "react";
import { Box, Button, CircularProgress, Tooltip, Typography } from "@mui/material";
import { CONTROL, FOCUS, LINE, QUIET, RADIUS, SIZE, TEXT, VOID } from "@/theme/tokens";

/** Shown until there's an API key. Checks it with Claude before keeping it. */
export function KeySetup({ onDone, onUseApp }: { onDone: () => void; onUseApp: () => void }) {
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [isChecking, setIsChecking] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim() || isChecking) return;
    setIsChecking(true);
    setError("");
    const r = await window.chat.setKey(key).catch(() => ({ ok: false as const, error: "Something went wrong. Try again." }));
    setIsChecking(false);
    if (r.ok) onDone();
    else setError(r.error);
  };

  return (
    <Box component="form" onSubmit={(e) => void save(e)} sx={{ m: "auto 0", display: "flex", flexDirection: "column", gap: "12px" }}>
      <Typography sx={{ fontSize: SIZE.title, fontWeight: 700, lineHeight: "24px", textWrap: "balance" }}>Ask Claude about your clips</Typography>
      <Typography sx={{ fontSize: SIZE.aside, lineHeight: "23px", color: QUIET, textWrap: "pretty" }}>
        Answers show up here with a Claude API key. You pay Anthropic for each question, apart from any Claude plan.
      </Typography>
      <Tooltip describeChild placement="top" title="Kept in this computer's keychain, and only sent to Anthropic.">
        <Box
          component="input"
          type="password"
          aria-label="Claude API key"
          aria-invalid={Boolean(error)}
          placeholder="sk-ant-…"
          autoComplete="off"
          spellCheck={false}
          value={key}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setKey(e.target.value)}
          sx={{ width: "100%", height: CONTROL, boxSizing: "border-box", px: "12px", border: `1px solid ${LINE}`, borderRadius: RADIUS.control, bgcolor: VOID, color: TEXT, font: "inherit", ...FOCUS }}
        />
      </Tooltip>
      {error && (
        <Typography role="alert" sx={{ fontSize: SIZE.aside, lineHeight: "23px", color: "error.light" }}>
          {error}
        </Typography>
      )}
      <Box sx={{ display: "flex", gap: "8px" }}>
        <Button type="submit" variant="contained" data-track="Chat: save API key" disabled={!key.trim() || isChecking} startIcon={isChecking ? <CircularProgress size={16} color="inherit" /> : undefined}>
          Save key
        </Button>
        <Button data-track="Chat: get an API key" onClick={() => void window.chat.openKeysPage()}>
          Get a key
        </Button>
      </Box>
      <Tooltip describeChild placement="bottom-start" title="Your questions open in the Claude app and use your Claude plan.">
        <Button size="small" data-track="Chat: use the Claude app instead" onClick={onUseApp} sx={{ alignSelf: "flex-start", ml: "-10px", px: "10px", minWidth: 0, color: QUIET, fontWeight: 500 }}>
          Use the Claude app instead
        </Button>
      </Tooltip>
    </Box>
  );
}
