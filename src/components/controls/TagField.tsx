import { useEffect, useState } from "react";
import { Autocomplete, TextField } from "@mui/material";

const MAX_SHOWN = 6;

type TagFieldProps = {
  value: string;
  onChange: (tag: string) => void;
  label: string;
  /** Left out of the suggestions. */
  except?: string;
  autoFocus?: boolean;
};

/** A player's tag, suggesting the ones the app has come across. Any other can be typed too. */
export function TagField({ value, onChange, label, except, autoFocus }: TagFieldProps) {
  const [tags, setTags] = useState<string[]>([]);
  useEffect(() => {
    let isAlive = true;
    void window.savestates.knownTags().then((t) => isAlive && setTags(t));
    return () => {
      isAlive = false;
    };
  }, []);
  const typed = value.trim().toLowerCase();
  const startsFirst = (a: string, b: string) => Number(b.toLowerCase().startsWith(typed)) - Number(a.toLowerCase().startsWith(typed));

  return (
    <Autocomplete
      freeSolo
      fullWidth
      disableClearable
      autoHighlight={typed.length > 0}
      options={tags.filter((t) => t.toLowerCase() !== except?.trim().toLowerCase())}
      filterOptions={(all) => (typed ? all.filter((t) => t.toLowerCase().includes(typed) && t !== value).sort(startsFirst) : all).slice(0, MAX_SHOWN)}
      inputValue={value}
      value={value}
      onInputChange={(_, v) => onChange(v)}
      renderInput={(params) => (
        <TextField {...params} autoFocus={autoFocus} inputProps={{ ...params.inputProps, maxLength: 60, "aria-label": label, spellCheck: false }} />
      )}
    />
  );
}
