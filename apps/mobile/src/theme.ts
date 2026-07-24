/**
 * Playful multi-color theme system — warm cream + candy accents.
 *
 * Every theme carries the full "fun palette" (primary yellow, mint, coral,
 * sky, lime, lavender) alongside the legacy tokens the screens already use,
 * so any surface can pick a personality color instead of one dominant hue.
 */
export interface NativeTheme {
  id: string;
  name: string;
  free: boolean;
  /** 'dark' → dark status-bar icons (light backgrounds). */
  statusBar: 'light' | 'dark';

  bg: string;
  surface: string;
  text: string;
  muted: string;
  gridLine: string;
  cell: string;
  accent: string;
  good: string;
  bad: string;
  clue: string;
  card: string;
  navBg: string;
  accentDeep: string;
  onAccent: string;
  gold: string;
  textHi: string;

  /* --- Fun palette --- */
  /** Warm golden yellow — hero surfaces & primary buttons. */
  primary: string;
  primaryDeep: string;
  primaryPale: string;
  /** Soft mint — secondary accents, success-ish surfaces. */
  mint: string;
  mintDeep: string;
  mintPale: string;
  /** Coral orange — energy, danger-lite, highlights. */
  coral: string;
  coralDeep: string;
  coralPale: string;
  /** Sky blue — info, zoom, calm accents. */
  sky: string;
  skyDeep: string;
  skyPale: string;
  /** Fresh lime — success, "free" badges. */
  lime: string;
  limeDeep: string;
  limePale: string;
  /** Lavender — rewards, premium sparkle. */
  lavender: string;
  lavenderDeep: string;
  lavenderPale: string;
  /** Warm near-black ink for headings on light surfaces. */
  ink: string;
  /** Ambient shadow color (warm, never harsh). */
  shadow: string;
}

/** Shared candy palette — identical across light themes, softened on dark. */
const FUN = {
  primary: '#FFC531',
  primaryDeep: '#E39B00',
  primaryPale: '#FFEDBC',
  mint: '#6FC7B4',
  mintDeep: '#43A18C',
  mintPale: '#DCF2EC',
  coral: '#F46543',
  coralDeep: '#D14424',
  coralPale: '#FDDFD5',
  sky: '#59B7E8',
  skyDeep: '#2E90C4',
  skyPale: '#DBF0FB',
  lime: '#93C940',
  limeDeep: '#6FA426',
  limePale: '#E8F5D2',
  lavender: '#A98CDB',
  lavenderDeep: '#8763C2',
  lavenderPale: '#EDE6F9',
} as const;

export const THEMES: NativeTheme[] = [
  {
    // Default look — warm cream + golden yellow (id kept as 'classic' so
    // existing profiles pick the redesign up automatically).
    id: 'classic',
    name: 'Sunny',
    free: true,
    statusBar: 'dark',
    bg: '#FAF3E3',
    surface: '#FFFBF2',
    text: '#6B6252',
    muted: '#A99F8C',
    gridLine: '#F0E5CE',
    cell: '#FFFDF7',
    accent: '#E8A200',
    good: '#6FA426',
    bad: '#E4502C',
    clue: '#39322A',
    card: '#FFFFFF',
    navBg: '#FFFFFF',
    accentDeep: '#E39B00',
    onAccent: '#4A3200',
    gold: '#FFAF1F',
    textHi: '#39322A',
    ink: '#39322A',
    shadow: '#C4A46A',
    ...FUN,
  },
  {
    id: 'mint-fizz',
    name: 'Mint Fizz',
    free: true,
    statusBar: 'dark',
    bg: '#E9F4F0',
    surface: '#F7FBF9',
    text: '#5B6E68',
    muted: '#93A8A1',
    gridLine: '#D9EAE4',
    cell: '#FCFEFD',
    accent: '#2E9B84',
    good: '#6FA426',
    bad: '#E4502C',
    clue: '#28403A',
    card: '#FFFFFF',
    navBg: '#FFFFFF',
    accentDeep: '#2E9B84',
    onAccent: '#0E332B',
    gold: '#FFAF1F',
    textHi: '#28403A',
    ink: '#28403A',
    shadow: '#6FA394',
    ...FUN,
    primary: '#6FC7B4',
    primaryDeep: '#43A18C',
    primaryPale: '#DCF2EC',
    mint: '#FFC531',
    mintDeep: '#E39B00',
    mintPale: '#FFEDBC',
  },
  {
    id: 'twilight',
    name: 'Twilight',
    free: false,
    statusBar: 'light',
    bg: '#28263A',
    surface: '#332F4A',
    text: '#C9C4E0',
    muted: '#8D87AC',
    gridLine: '#413C5E',
    cell: '#2F2B45',
    accent: '#FFC531',
    good: '#93C940',
    bad: '#F46543',
    clue: '#F3F0FF',
    card: '#383357',
    navBg: '#332F4A',
    accentDeep: '#E39B00',
    onAccent: '#4A3200',
    gold: '#FFC531',
    textHi: '#F3F0FF',
    ink: '#F3F0FF',
    shadow: '#12101E',
    ...FUN,
    primaryPale: '#4E4430',
    mintPale: '#2E4A44',
    coralPale: '#4E3230',
    skyPale: '#2D3F55',
    limePale: '#39472A',
    lavenderPale: '#3F3758',
  },
];

export const THEME_BY_ID: Record<string, NativeTheme> = Object.fromEntries(
  THEMES.map((t) => [t.id, t]),
);

/**
 * High-contrast variant of a theme: darkens (light themes) or lightens (dark
 * themes) the text inks and strengthens grid lines / muted copy so low-vision
 * players can read the board and labels more easily. Returns the theme unchanged
 * when the toggle is off.
 */
export function withHighContrast(theme: NativeTheme, on: boolean): NativeTheme {
  if (!on) return theme;
  const dark = theme.statusBar === 'light';
  return {
    ...theme,
    ink: dark ? '#FFFFFF' : '#1C1712',
    text: dark ? '#F2EEE6' : '#1C1712',
    textHi: dark ? '#FFFFFF' : '#1C1712',
    clue: dark ? '#FFFFFF' : '#1C1712',
    // Push muted copy well clear of the background, and darken/strengthen lines.
    muted: dark ? '#CFC7B8' : '#5A5142',
    gridLine: dark ? '#6B6480' : '#C9BC9C',
  };
}
