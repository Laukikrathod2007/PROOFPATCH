export const PROOFPATCH_COLORS = {
  ground: '#F7F7F4',
  surface: '#FFFFFF',
  mutedSurface: '#EFEEE9',
  primaryInk: '#171B22',
  secondaryInk: '#515966',
  primaryAccent: '#3159C9',
  primaryAccentHover: '#2647A8',
  secondaryAccent: '#327B68',
  border: '#DFE1DC',
  borderStrong: '#C5C9C1',
} as const;

export const PROOFPATCH_STATUS = {
  success: {
    ink: '#166534',
    bg: '#ECFDF3',
    border: '#BBF7D0',
  },
  warning: {
    ink: '#92400E',
    bg: '#FFFBEB',
    border: '#FDE68A',
  },
  error: {
    ink: '#991B1B',
    bg: '#FEF2F2',
    border: '#FECACA',
  },
  neutral: {
    ink: '#515966',
    bg: '#EFEEE9',
    border: '#DFE1DC',
  },
} as const;

export const PROOFPATCH_TYPOGRAPHY = {
  sans: '"IBM Plex Sans", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  baseBodySizePx: 16,
} as const;

export const PROOFPATCH_LAYOUT = {
  sidebarWidthPx: 232,
  maxContentWidthPx: 1280,
} as const;
