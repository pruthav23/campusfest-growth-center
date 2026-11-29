// WCAG 2.x contrast check for every token pair, both themes. Exits 1 on any failure.
import { TOKENS, CONTRAST_PAIRS, type Theme } from '../src/theme/tokens';
const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
let fails = 0, n = 0;
for (const t of ['light', 'dark'] as Theme[]) for (const [f, b, min] of CONTRAST_PAIRS) {
  const r = ratio(TOKENS[t][f], TOKENS[t][b]); n++;
  if (r < min) { fails++; console.log(`FAIL ${t.padEnd(5)} ${f} on ${b}: ${r.toFixed(2)} < ${min}`); }
}
console.log(fails ? `\n${fails} of ${n} contrast pairs fail` : `All ${n} contrast pairs pass (text ≥ 4.5:1, marks ≥ 3:1) in both themes`);
process.exit(fails ? 1 : 0);
