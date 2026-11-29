import { useEffect, useState } from 'react';
import { TOKENS, type Theme } from './tokens';

const KEY = 'cf-theme';
export function initialTheme(): Theme {
  const a = document.documentElement.getAttribute('data-theme');
  return a === 'dark' ? 'dark' : 'light';
}
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);
  useEffect(() => {
    // follow the system until the user makes a choice
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch { /* storage unavailable */ }
    if (saved) return;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const h = (e: MediaQueryListEvent) => setTheme(e.matches ? 'dark' : 'light');
    mq.addEventListener('change', h); return () => mq.removeEventListener('change', h);
  }, []);
  const toggle = () => setTheme((t) => {
    const n: Theme = t === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, n); } catch { /* storage unavailable */ }
    return n;
  });
  return { theme, toggle };
}

// Chart colours come from the same tokens as the CSS
export function chartColors(theme: Theme) {
  const t = TOKENS[theme];
  return { grid: t['chart-grid'], axis: t['chart-axis'], ref: t['chart-ref'], ink: t.ink, surface: t.surface, bad: t.bad, good: t.good, warn: t.warn,
           series: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => t[`chart-${i}`]), other: t['chart-9'] };
}

export const reducedMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
