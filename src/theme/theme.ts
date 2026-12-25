import { createTheme } from "@mui/material/styles";
import { CONTROL, FIELD, FOCUS_BLUE, HOVER, LINE, PINK, PINK_TEXT, QUIET, RADIUS, RAISED, SIZE, SURFACE, TEXT, VOID } from "./tokens";

const SWITCH = { width: 34, height: 20, thumb: 14, inset: 3 };

/** Makes MUI's dialogs, menus, fields and tooltips match the main screen (tokens.ts). */
export const theme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: PINK, light: PINK_TEXT, contrastText: "#1a0310" },
    background: { default: VOID, paper: SURFACE },
    text: { primary: TEXT, secondary: QUIET },
    divider: LINE,
    success: { main: "#6ee7b3" },
    warning: { main: "#fbbf77" },
    error: { main: "#ff7d92" },
    info: { main: FOCUS_BLUE },
  },
  typography: {
    fontFamily: '"DM Sans", system-ui, sans-serif',
    fontSize: SIZE.body,
    h6: { fontSize: SIZE.title, fontWeight: 700, lineHeight: 1.3, letterSpacing: "-0.01em" },
    subtitle2: { fontSize: SIZE.body, fontWeight: 600, lineHeight: 1.45 },
    body1: { fontSize: SIZE.body, lineHeight: 1.45 },
    body2: { fontSize: SIZE.body, lineHeight: 1.45 },
    caption: { fontSize: SIZE.small, lineHeight: 1.45 },
    button: { fontSize: SIZE.body, fontWeight: 600, textTransform: "none" },
  },
  shape: { borderRadius: 10 },
  components: {
    MuiCssBaseline: {
      styleOverrides: { "*": { scrollbarWidth: "thin", scrollbarColor: "#4a3f63 transparent" } },
    },
    MuiButtonBase: { defaultProps: { disableRipple: true } },
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiDialog: {
      styleOverrides: { paper: { borderRadius: RADIUS.panel, border: `1px solid ${LINE}`, boxShadow: "0 24px 64px #05010d" } },
    },
    MuiBackdrop: { styleOverrides: { root: { "&:not(.MuiBackdrop-invisible)": { backgroundColor: "rgba(7, 1, 18, 0.72)" } } } },
    MuiDialogTitle: { styleOverrides: { root: { padding: "18px 24px 14px" } } },
    MuiDialogContent: { styleOverrides: { root: { padding: "16px 24px" }, dividers: { borderColor: LINE } } },
    MuiDialogActions: { styleOverrides: { root: { padding: "14px 24px" } } },
    MuiMenu: {
      styleOverrides: {
        paper: { backgroundColor: RAISED, borderRadius: RADIUS.control, boxShadow: "0 16px 40px #05010d" },
      },
    },
    MuiMenuItem: {
      styleOverrides: { root: { fontSize: SIZE.body, minHeight: 36, gap: 8, "&:hover": { backgroundColor: HOVER } } },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          height: CONTROL,
          padding: "0 16px",
          borderRadius: RADIUS.control,
          "&.Mui-focusVisible": { outline: `2px solid ${FOCUS_BLUE}`, outlineOffset: 1 },
        },
        containedPrimary: {
          "&:hover": { backgroundColor: PINK_TEXT },
          "&.Mui-disabled": { backgroundColor: RAISED, color: QUIET, opacity: 0.7 },
        },
        outlined: { borderColor: LINE, color: TEXT, "&:hover": { borderColor: LINE, backgroundColor: HOVER } },
        text: { "&:hover": { backgroundColor: HOVER } },
        textPrimary: { color: QUIET },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          height: CONTROL,
          backgroundColor: FIELD,
          "&:hover:not(.Mui-focused):not(.Mui-error) .MuiOutlinedInput-notchedOutline": { borderColor: "#5a4b80" },
          "&.Mui-focused:not(.Mui-error) .MuiOutlinedInput-notchedOutline": { borderColor: FOCUS_BLUE },
        },
        input: { padding: "0 12px" },
        notchedOutline: { borderColor: LINE },
      },
    },
    MuiSwitch: {
      defaultProps: { disableRipple: true },
      styleOverrides: {
        root: { width: SWITCH.width, height: SWITCH.height, padding: 0, flexShrink: 0 },
        switchBase: {
          padding: SWITCH.inset,
          "&.Mui-checked": { transform: `translateX(${SWITCH.width - SWITCH.thumb - SWITCH.inset * 2}px)`, color: "#fff" },
          "&.Mui-checked + .MuiSwitch-track": { backgroundColor: PINK, opacity: 1 },
          "&.Mui-focusVisible + .MuiSwitch-track": { outline: `2px solid ${FOCUS_BLUE}`, outlineOffset: 1 },
        },
        thumb: { width: SWITCH.thumb, height: SWITCH.thumb, boxShadow: "none", backgroundColor: "#fff" },
        track: { borderRadius: SWITCH.height / 2, backgroundColor: "#4a3f63", opacity: 1 },
      },
    },
    MuiTooltip: {
      defaultProps: { enterDelay: 500, enterNextDelay: 200 },
      styleOverrides: {
        tooltip: {
          backgroundColor: RAISED,
          color: TEXT,
          fontSize: SIZE.small,
          fontWeight: 400,
          lineHeight: 1.45,
          padding: "7px 10px",
          borderRadius: RADIUS.small,
          boxShadow: "0 8px 24px #05010d",
        },
      },
    },
    MuiAutocomplete: {
      styleOverrides: {
        paper: { marginTop: 6, backgroundColor: RAISED, backgroundImage: "none", borderRadius: RADIUS.control, boxShadow: `0 0 0 1px ${LINE}, 0 12px 32px #05010d` },
      },
    },
    MuiLinearProgress: { styleOverrides: { root: { borderRadius: 2, backgroundColor: LINE } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: RADIUS.control } } },
  },
});
