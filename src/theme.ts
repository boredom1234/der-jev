export const colors = {
  canvas: '#1A1A19',
  sheet: '#232321',
  raised: '#2D2D2A',
  ink: '#F3F0E8',
  body: '#D8D4CB',
  muted: '#A7A49B',
  faint: '#7E7B73',
  line: '#343430',
  lineStrong: '#45453F',
  accent: '#D97757',
  accentInk: '#F0B7A0',
  accentSoft: '#35241E',
  danger: '#E2907F',
  dangerSoft: '#35211F',
  white: '#FFFFFF',
} as const;

export const radii = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export const floatShadow = {
  shadowColor: '#000000',
  shadowOpacity: 0.4,
  shadowRadius: 22,
  shadowOffset: { width: 0, height: 10 },
  elevation: 10,
} as const;

export const fonts = {
  display: 'Newsreader_400Regular',
} as const;

export const plurals = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? '' : 's'}`;

export const formatDuration = (ms: number) => {
  if (ms < 1000) {
    return `${Math.max(1, Math.round(ms))}ms`;
  }

  return `${(ms / 1000).toFixed(1)}s`;
};
