import { styled } from "@mui/material";
import { MaterialDesignContent } from "notistack";
import { LINE, RADIUS, RAISED, SIZE, TEXT } from "@/theme/tokens";

/** Messages in the corner, on the same surface as menus. Only the icon says how serious one is. */
export const Message = styled(MaterialDesignContent)(({ theme }) => ({
  "&&": {
    backgroundColor: RAISED,
    color: TEXT,
    fontFamily: "inherit",
    fontSize: SIZE.body,
    minHeight: 40,
    padding: "4px 16px",
    border: `1px solid ${LINE}`,
    borderRadius: RADIUS.control,
    boxShadow: "0 16px 40px #05010d",
  },
  "& #notistack-snackbar": { padding: 0 },
  "&.notistack-MuiContent-success svg": { color: theme.palette.success.main },
  "&.notistack-MuiContent-info svg": { color: theme.palette.info.main },
  "&.notistack-MuiContent-warning svg": { color: theme.palette.warning.main },
  "&.notistack-MuiContent-error svg": { color: theme.palette.error.main },
}));
