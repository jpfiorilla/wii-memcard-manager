import { TextField } from "@mui/material";

type NumberFieldProps = {
  value: string;
  min: number;
  max: number;
  step?: number;
  onChange: (value: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  error?: boolean;
};

export function NumberField({ value, min, max, step = 1, onChange, onBlur, disabled, error }: NumberFieldProps) {
  return (
    <TextField
      type="number"
      disabled={disabled}
      error={error}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      inputProps={{ min, max, step }}
      sx={{ width: 84, flexShrink: 0 }}
    />
  );
}
