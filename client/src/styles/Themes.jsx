/**
 * @file Themes.jsx
 * @module styles/Themes
 * @description "Evergreen" palette taken from the Elevra logo: emerald green, star
 * cream and bright gold, with sage, teal, plum and coral as companions. `tones` gives
 * each screen its own mix of these, so the app is not one color from top to bottom.
 */

const baseColors = {
  // Brand: emerald with star gold
  primary: '#014E31',
  primaryLight: '#02733F',
  primaryDark: '#013F29',
  secondary: '#F9C034',
  secondaryLight: '#FDEF94',
  tertiary: '#016339',
  tertiaryDark: '#00301F',

  // Companions
  gold: '#F9C034',
  goldDeep: '#F8B320',
  goldInk: '#8F5F00', // gold that stays readable on light screens
  cream: '#FDEF94',
  star: '#FEE97B',
  emerald: '#018348',
  sage: '#86C7A0',
  teal: '#127F7A',
  plum: '#7E5AA0',
  coral: '#B5533A',

  // Lighter companions that stay readable on the deep green screens
  lavender: '#B79BDA',
  tealLight: '#4FC3B8',
  coralLight: '#E9825F',

  // Backgrounds & Surfaces
  dark: '#00301F',
  background: '#FBFAF0',
  surface: '#FFFEF8',
  surfaceAlt: '#F5F2DC',
  border: '#E6E2C3',

  // Neutrals & Typography Ink
  white: '#FFFFFF',
  black: '#000000',
  gray: '#47594F',
  ink: '#0A2619',
  textPrimary: '#0A2619',
  textMuted: '#5F7368',

  // Semantic States
  success: '#018348',
  warning: '#F8B320',
  error: '#C8443C',
  warningTint: 'rgba(248, 179, 32, 0.16)',
  warningBorder: 'rgba(248, 179, 32, 0.42)',
  errorTint: 'rgba(200, 68, 60, 0.10)',
  primaryTint: 'rgba(1, 78, 49, 0.10)',

  // Overlays & Shadows
  overlay: 'rgba(10, 38, 25, 0.45)',
  scrim: 'rgba(10, 38, 25, 0.35)',
  shadow: '#0A2619',

  // Splash Gradient (deep green)
  splashTop: '#02733F',
  splashMid: '#014E31',
  splashBottom: '#00301F',

  // Drawer Gradient (deep green)
  drawerTop: '#016339',
  drawerMid: '#014730',
  drawerBottom: '#00301F',

  // Feature Accents
  featureAccents: [
    '#018348', // Emerald
    '#F9C034', // Gold
    '#127F7A', // Teal
    '#7E5AA0', // Plum
    '#B5533A', // Coral
  ],

  // Borders & Text Opacities
  hairline: 'rgba(10, 38, 25, 0.08)',
  ring: 'rgba(249, 192, 52, 0.40)',
  textFaint: 'rgba(10, 38, 25, 0.40)',
  textSoft: 'rgba(10, 38, 25, 0.85)',
  creamMuted: 'rgba(251, 250, 240, 0.64)',
  creamFaint: 'rgba(251, 250, 240, 0.10)',
  whiteSoft: 'rgba(255, 255, 255, 0.22)',

  // Frosted Glass
  glassFill: 'rgba(255, 255, 255, 0.72)',
  glassBorder: 'rgba(255, 255, 255, 0.90)',
  glassSheen: 'rgba(255, 255, 255, 0.50)',
};

// Default Light Theme
export const lightColors = {
  ...baseColors,
};

// Compatibility export.
// The application currently uses one palette only.
export const darkColors = lightColors;

const shared = {
  typography: {
    black: 'Poppins-Black',
    bold: 'Poppins-Bold',
    light: 'Poppins-Light',
    medium: 'Poppins-Medium',
    regular: 'Poppins-Regular',
    semiBold: 'Poppins-SemiBold',

    fontSize: {
      micro: 10,
      caption: 12,
      label: 14,
      xs: 16,
      sm: 18,
      md: 22,
      lg: 26,
      title: 20,
      xl: 28,
      display: 34,
      xxl: 40,
    },

    lineHeight: {
      xs: 16,
      sm: 20,
      md: 24,
      lg: 28,
      xl: 32,
      xxl: 40,
    },
  },

  spacing: factor => factor * 8,

  gap: factor => factor * 8,

  borderRadius: {
    small: 4,
    medium: 8,
    regular: 12,
    large: 16,
    xlarge: 24,
    circle: 9999,
  },

  elevation: {
    glass: {
      boxShadow: '0px 8px 24px rgba(10, 38, 25, 0.10)',
    },

    depth1: {
      shadowColor: baseColors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 2,
      elevation: 2,
    },

    depth2: {
      shadowColor: baseColors.shadow,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.08,
      shadowRadius: 5,
      elevation: 4,
    },

    depth3: {
      shadowColor: baseColors.shadow,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.1,
      shadowRadius: 10,
      elevation: 7,
    },
  },
};

// Application uses one palette.
export const colors = lightColors;

export const { typography, spacing, gap, borderRadius, elevation } = shared;

// The light shade of the brand green, easy on the eyes behind a whole page.
const MINT = '#E9F5EB';

/** A light screen: its own background, glows and accent over the shared ink. */
const lightTone = (background, accent, glows, onAccent = colors.white) => ({
  background,
  glows,
  ink: colors.ink,
  muted: colors.textMuted,
  accent,
  onAccent,
  field: colors.white,
  fieldBorder: accent,
  fieldText: colors.ink,
  fieldMuted: colors.textMuted,
  statusBar: 'dark-content',
});

/**
 * Colors a screen paints itself with. `field` is the search bar and menu
 * button, `accent` the heading count, tabs and highlights, and `onAccent` what
 * is drawn on top of the accent.
 */
export const tones = {
  // Deep green with gold, like the logo
  home: {
    background: colors.primary,
    glows: [
      [colors.emerald, '80'],
      [colors.gold, '33'],
      [colors.tertiaryDark, 'CC'],
    ],
    ink: colors.background,
    muted: colors.creamMuted,
    accent: colors.cream,
    onAccent: colors.ink,
    field: colors.background,
    fieldBorder: colors.background,
    fieldText: colors.ink,
    fieldMuted: colors.textMuted,
    statusBar: 'light-content',
  },

  goals: lightTone(colors.background, colors.primaryLight, [
    [colors.sage, '40'],
    [colors.gold, '33'],
    [colors.teal, '26'],
  ]),

  habits: lightTone(MINT, colors.teal, [
    [colors.sage, '66'],
    [colors.teal, '33'],
    [colors.cream, '66'],
  ]),

  todos: lightTone('#FFF7DC', colors.goldInk, [
    [colors.gold, '4D'],
    [colors.cream, '80'],
    [colors.coral, '26'],
  ]),

  journals: lightTone('#F4EEF8', colors.plum, [
    [colors.plum, '33'],
    [colors.coral, '26'],
    [colors.cream, '66'],
  ]),

  analytics: lightTone('#FCEDE8', colors.coral, [
    [colors.coral, '40'],
    [colors.gold, '33'],
    [colors.plum, '26'],
  ]),

  // A soft morning: lavender sky, sage hills and a mint page with gold actions
  auth: {
    sky: [colors.lavender, colors.sage, MINT],
    haze: ['rgba(254, 238, 123, 0)', 'rgba(254, 238, 123, 0.45)'],
    ridges: [colors.sage, colors.tealLight, MINT],
    ground: MINT,
    field: colors.white,
    fieldBorder: colors.primaryTint,
    ink: colors.ink,
    muted: colors.textMuted,
    faint: colors.textFaint,
    glass: colors.white,
    glassBorder: colors.primaryTint,
    accent: colors.goldInk,
    accentSoft: colors.ring,
    success: colors.success,
    error: colors.error,
    statusBar: 'dark-content',
  },
};

export const theme = {
  ...shared,
  colors,
  tones,
  palettes: {
    light: lightColors,
    dark: darkColors,
  },
};

export default theme;
