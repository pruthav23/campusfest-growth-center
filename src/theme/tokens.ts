// Single source of truth for colour. index.html/main.tsx turn these into CSS variables;
// scripts/check-contrast.ts verifies every pair below against WCAG AA in both themes.
export type Theme = 'light' | 'dark';
type Tokens = Record<string, string>;

export const TOKENS: Record<Theme, Tokens> = {
  light: {
    canvas: '#f4f5f8', surface: '#ffffff', 'surface-2': '#eef0f5', hover: '#e6e9f0', line: '#d5d9e2', 'line-strong': '#7a8296',
    ink: '#0b0f19', 'ink-2': '#2b3242', muted: '#566072',
    brand: '#2a45e6', 'brand-hover': '#2238c4', 'on-brand': '#ffffff', 'brand-soft': '#e8ecff', 'brand-text': '#2238c4',
    hero: '#0b0f19', 'on-hero': '#ffffff', 'on-hero-2': '#c3c9d6',
    inverse: '#0b0f19', 'on-inverse': '#ffffff',
    good: '#14803c', 'good-soft': '#e3f5e8', 'good-text': '#0f6b31',
    warn: '#b26b00', 'warn-soft': '#fff1d6', 'warn-text': '#7d4a00',
    bad: '#cf2b3c', 'bad-soft': '#fde7e9', 'bad-text': '#a51d2d',
    focus: '#2a45e6', scrim: 'rgba(11,15,25,0.45)', callout: '#ffd43b', 'on-callout': '#0b0f19',
    'chart-grid': '#e3e6ee', 'chart-axis': '#566072', 'chart-ref': '#0b0f19',
    'chart-1': '#2a45e6', 'chart-2': '#e5550f', 'chart-3': '#00856f', 'chart-4': '#a77700',
    'chart-5': '#c4237a', 'chart-6': '#2f8a2f', 'chart-7': '#7340e8', 'chart-8': '#d42f3f', 'chart-9': '#6b7385',
  },
  dark: {
    canvas: '#07090f', surface: '#11151f', 'surface-2': '#191e2b', hover: '#222838', line: '#2c3344', 'line-strong': '#6d7790',
    ink: '#f2f4f8', 'ink-2': '#d0d5e0', muted: '#9aa3b5',
    brand: '#7d8fff', 'brand-hover': '#97a6ff', 'on-brand': '#07090f', 'brand-soft': '#1c2350', 'brand-text': '#9fadff',
    hero: '#161c33', 'on-hero': '#ffffff', 'on-hero-2': '#c3c9d6',
    inverse: '#f2f4f8', 'on-inverse': '#07090f',
    good: '#3ecf72', 'good-soft': '#0f2a1a', 'good-text': '#5fdc8c',
    warn: '#f2b13d', 'warn-soft': '#2e2109', 'warn-text': '#f5c46a',
    bad: '#ff6b78', 'bad-soft': '#33121a', 'bad-text': '#ff8a94',
    focus: '#9fadff', scrim: 'rgba(0,0,0,0.6)', callout: '#ffd43b', 'on-callout': '#0b0f19',
    'chart-grid': '#252b3a', 'chart-axis': '#9aa3b5', 'chart-ref': '#f2f4f8',
    'chart-1': '#7d8fff', 'chart-2': '#ff8a4c', 'chart-3': '#2fd1b4', 'chart-4': '#f2c230',
    'chart-5': '#ff6fb5', 'chart-6': '#6fdc6f', 'chart-7': '#b394ff', 'chart-8': '#ff6b78', 'chart-9': '#9aa3b5',
  },
};

export const cssVars = () =>
  (['light', 'dark'] as Theme[]).map((t) =>
    `:root[data-theme="${t}"]{color-scheme:${t};${Object.entries(TOKENS[t]).map(([k, v]) => `--${k}:${v}`).join(';')}}`).join('\n');

// Pairs that must pass (fg, bg, minimum ratio)
const BG = ['surface', 'canvas', 'surface-2', 'hover'];
export const CONTRAST_PAIRS: [string, string, number][] = [
  ...['ink', 'ink-2', 'muted', 'brand-text', 'good-text', 'warn-text', 'bad-text'].flatMap((f) => BG.map((b) => [f, b, 4.5] as [string, string, number])),
  ['brand-text', 'brand-soft', 4.5], ['ink', 'brand-soft', 4.5], ['muted', 'brand-soft', 4.5],
  ['good-text', 'good-soft', 4.5], ['warn-text', 'warn-soft', 4.5], ['bad-text', 'bad-soft', 4.5], ['ink', 'warn-soft', 4.5],
  ['on-brand', 'brand', 4.5], ['on-brand', 'bad', 4.5], ['on-callout', 'callout', 4.5], ['on-brand', 'brand-hover', 4.5], ['on-inverse', 'inverse', 4.5],
  ['on-hero', 'hero', 4.5], ['on-hero-2', 'hero', 4.5],
  // non-text: chart marks, status marks, focus ring, control borders >= 3:1
  ...['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'chart-6', 'chart-7', 'chart-8', 'chart-9', 'chart-ref', 'chart-axis', 'good', 'warn', 'bad', 'brand', 'focus', 'line-strong']
    .flatMap((f) => ['surface', 'canvas'].map((b) => [f, b, 3] as [string, string, number])),
];
