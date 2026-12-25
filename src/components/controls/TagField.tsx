import { useEffect, useState } from "react";
import { Autocomplete, Box, IconButton, TextField, Tooltip } from "@mui/material";
import CreateNewFolderOutlinedIcon from "@mui/icons-material/CreateNewFolderOutlined";
import { QUIET } from "@/theme/tokens";

const MAX_SHOWN = 6;

type TagFieldProps = {
  value: string;
  onChange: (tag: string) => void;
  label: string;
  /** Left out of the suggestions. */
  except?: string;
  autoFocus?: boolean;
  /** Has a button to look for tags in one more folder of replays. */
  canAddFolder?: boolean;
};

/** A player's tag, suggesting the ones the app has come across. Any other can be typed too. */
export function TagField({ value, onChange, label, except, autoFocus, canAddFolder }: TagFieldProps) {
  const [tags, setTags] = useState<string[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [lookedIn, setLookedIn] = useState(0);
  useEffect(() => {
    let isAlive = true;
    void window.savestates.knownTags().then(async (t) => {
      const from = await window.savestates.tagFolders();
      if (!isAlive) return;
      setTags(t);
      setFolders(from);
    });
    return () => {
      isAlive = false;
    };
  }, [lookedIn]);
  const addFolder = async () => {
    const picked = await window.memcard.pickDirectory(folders.at(-1));
    if (!picked) return;
    await window.savestates.learnTags(picked);
    setLookedIn((n) => n + 1);
  };
  const typed = value.trim().toLowerCase();
  const startsFirst = (a: string, b: string) => Number(b.toLowerCase().startsWith(typed)) - Number(a.toLowerCase().startsWith(typed));

  const options = tags.filter((t) => t.toLowerCase() !== except?.trim().toLowerCase());
  const matches = (typed ? options.filter((t) => t.toLowerCase().includes(typed) && t !== value).sort(startsFirst) : options).slice(0, MAX_SHOWN);

  const field = (
    <Autocomplete
      freeSolo
      fullWidth
      disableClearable
      autoHighlight={typed.length > 0}
      options={matches}
      filterOptions={(all) => all}
      // Without matches it would still open, as an empty line under the field.
      slotProps={{ popper: { sx: { display: matches.length ? undefined : "none" } } }}
      inputValue={value}
      value={value}
      onInputChange={(_, v) => onChange(v)}
      renderInput={(params) => (
        <TextField {...params} autoFocus={autoFocus} inputProps={{ ...params.inputProps, maxLength: 60, "aria-label": label, spellCheck: false }} />
      )}
    />
  );

  if (!canAddFolder) return field;
  return (
    <Box sx={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: "4px" }}>
      {field}
      <Tooltip
        describeChild
        title={
          <>
            Add a folder of replays to get tags from
            {folders.map((f) => (
              <Box key={f} component="span" sx={{ display: "block", color: QUIET, overflowWrap: "anywhere" }}>
                {f}
              </Box>
            ))}
          </>
        }
      >
        <IconButton aria-label="Add a folder of replays to get tags from" onClick={() => void addFolder()}>
          <CreateNewFolderOutlinedIcon sx={{ fontSize: 20 }} />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
