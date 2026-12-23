import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from "@mui/material";
import { NumberField } from "@/components/controls/NumberField";
import { Segmented } from "@/components/controls/Segmented";
import { FOCUS, LINE, RADIUS, picked } from "@/theme/tokens";
import type { CustomPlaylist, PlaylistView } from "./types";
import { CharacterIcon, characterLabel } from "@/components/memcard/CharacterIcon";

type PlaylistDialogProps = {
  open: boolean;
  /** Editing an existing playlist; null makes a new one. */
  editing: CustomPlaylist | null;
  view: PlaylistView;
  onClose: () => void;
  onSave: (p: Omit<CustomPlaylist, "id"> & { id?: string }) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "8px" }}>
      <Typography variant="subtitle2" component="h3">
        {label}
      </Typography>
      {children}
    </Box>
  );
}

export function PlaylistDialog({ open, editing, view, onClose, onSave, onDelete }: PlaylistDialogProps) {
  const [name, setName] = useState("");
  const [matchups, setMatchups] = useState<number[]>([]);
  const [order, setOrder] = useState<CustomPlaylist["order"]>("newest");
  const [count, setCount] = useState(String(view.cap));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? "");
    setMatchups(editing?.matchups ?? []);
    setOrder(editing?.order ?? "newest");
    setCount(String(editing?.count ?? view.cap));
  }, [open, editing, view.cap]);

  // Characters you have recordings against, most first; plus any already picked.
  const choices = useMemo(() => {
    const present = view.playlists.filter((p) => p.group === "matchup").map((p) => p.opponent!);
    return [...present, ...matchups.filter((m) => !present.includes(m))];
  }, [view.playlists, matchups]);

  const available = useMemo(() => {
    if (matchups.length === 0) return view.recordingCount;
    return view.playlists
      .filter((p) => p.group === "matchup" && matchups.includes(p.opponent!))
      .reduce((n, p) => n + p.available, 0);
  }, [view, matchups]);

  /** Hand-picked (by an AI app): only its name can change here, the scenarios stay as they are. */
  const handPicked = editing?.scenarios;
  const n = Number(count);
  const countValid = Number.isInteger(n) && n >= 1 && n <= view.cap;
  const onCard = Math.min(available, countValid ? n : view.cap);
  const canSave = name.trim().length > 0 && countValid && !saving;

  const toggle = (ckind: number) =>
    setMatchups((m) => (m.includes(ckind) ? m.filter((x) => x !== ckind) : [...m, ckind]));

  const save = async () => {
    setSaving(true);
    try {
      const ok = await onSave({ id: editing?.id, name: name.trim(), matchups, order, count: n, ...(handPicked && { scenarios: handPicked }) });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="playlist-dialog-title">
      <DialogTitle id="playlist-dialog-title">{editing ? "Edit playlist" : "New playlist"}</DialogTitle>
      <DialogContent dividers sx={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        <Field label="Name">
          <TextField fullWidth value={name} onChange={(e) => setName(e.target.value)} autoFocus inputProps={{ maxLength: 40, "aria-label": "Name" }} placeholder="Spacies" />
        </Field>

        {handPicked ? (
          <Typography color="text.secondary">
            {handPicked.length} hand-picked scenario{handPicked.length === 1 ? "" : "s"}
          </Typography>
        ) : (
          <>
            <Field label="Opponents">
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {choices.map((ckind) => {
                  const isOn = matchups.includes(ckind);
                  return (
                    <ButtonBase
                      key={ckind}
                      onClick={() => toggle(ckind)}
                      data-track="Toggle matchup"
                      data-track-detail={characterLabel(ckind) ?? String(ckind)}
                      aria-pressed={isOn}
                      sx={{ height: 36, px: "10px", gap: "8px", borderRadius: RADIUS.control, fontSize: "inherit", ...picked(isOn), ...(!isOn && { boxShadow: `inset 0 0 0 1px ${LINE}` }), ...FOCUS }}
                    >
                      <CharacterIcon ckind={ckind} size={18} />
                      {characterLabel(ckind) ?? ckind}
                    </ButtonBase>
                  );
                })}
                {choices.length === 0 && <Typography color="text.secondary">No scenarios with a readable matchup yet</Typography>}
              </Box>
            </Field>

            <Box sx={{ display: "flex", gap: "32px" }}>
              <Field label="Order">
                <Segmented
                  label="Order"
                  value={order}
                  onChange={setOrder}
                  options={[
                    { value: "newest", label: "Newest first" },
                    { value: "shuffle", label: "Shuffle each sync" },
                  ]}
                />
              </Field>
              <Field label={`How many (up to ${view.cap})`}>
                <Box component="label" aria-label="How many">
                  <NumberField value={count} min={1} max={view.cap} onChange={setCount} error={!countValid} />
                </Box>
              </Field>
            </Box>

            <Typography color="text.secondary">
              {matchups.length === 0 ? "Any opponent: " : ""}
              {available} scenario{available === 1 ? "" : "s"}
              {available > onCard ? `, ${order === "shuffle" ? "a random" : "the newest"} ${onCard} on the card` : available > 0 ? ", all on the card" : ""}
            </Typography>
          </>
        )}
      </DialogContent>
      <DialogActions>
        {editing && (
          <Button
            color="error"
            onClick={() => void onDelete(editing.id).then(onClose)}
            sx={{ mr: "auto" }}
          >
            Delete
          </Button>
        )}
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={() => void save()} disabled={!canSave}>
          Save playlist
        </Button>
      </DialogActions>
    </Dialog>
  );
}
