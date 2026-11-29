// Money: full rupees for unit costs (₹/visitor); lakh for every total, budget and spend column.
export const inr = (v: number | null | undefined) => {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '–';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(v));
};
export const lakh = (v: number | null | undefined, signed = false) => {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '–';
  const n = Number(v) / 100000;
  const s = `₹${Math.abs(n).toFixed(2)} L`;
  return n < 0 ? `−${s}` : signed && n > 0 ? `+${s}` : s;
};
// In sentences: full rupees below a lakh (₹20,000), lakh above (₹1.27 L). Tables keep one unit per column.
export const money = (v: number | null | undefined) => (v !== null && v !== undefined && Math.abs(Number(v)) >= 100000 ? lakh(v) : inr(v));
export const num = (v: number | null | undefined, digits = 0) =>
  v === null || v === undefined || Number.isNaN(Number(v)) ? '–' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
export const signed = (v: number, f: (x: number) => string = num) => (v > 0 ? `+${f(v)}` : v < 0 ? `−${f(Math.abs(v))}` : f(0));
export const pct = (v: number | null | undefined, digits = 0) =>
  v === null || v === undefined || Number.isNaN(Number(v)) ? '–' : `${(Number(v) * 100).toFixed(digits)}%`;

// Dates: always dd/mm/yyyy on screen. Date-only strings are calendar dates; timestamps are shown in IST.
export const dmy = (d: string | null | undefined) => {
  if (!d) return '–';
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(d));
  return p;
};
export const dmyTime = (d: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(d));
export const parseDmy = (t: string): string | null => {
  const m = t.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [+m[1], +m[2], +m[3]];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCDate() !== d || dt.getUTCMonth() !== mo - 1) return null;
  return dt.toISOString().slice(0, 10);
};
export const shortDate = dmy;
export const longDate = dmy;
export const addDays = (d: string, n: number) => { const dt = new Date(`${d}T00:00:00Z`); dt.setUTCDate(dt.getUTCDate() + n); return dt.toISOString().slice(0, 10); };

// Round axis maximum and evenly spaced ticks (1, 2, 2.5, 5 × 10^n steps)
export function niceTicks(max: number, count = 5): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / count; const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => +(i * step).toFixed(6));
}

// Categorical colour follows the campaign (sorted id), never its rank. Index into the theme's chart series.
export function campaignColor(campaignId: string, allIds: string[], series: string[], other: string) {
  const i = [...allIds].sort().indexOf(campaignId);
  return i >= 0 && i < series.length ? series[i] : other;
}

export const SIGNAL_META: Record<string, { label: string; icon: string; cls: string; hint: string }> = {
  scale:       { label: 'Scale',       icon: '▲', cls: 'bg-good-soft text-good-text', hint: 'Efficient and healthy: add budget' },
  keep:        { label: 'Keep',        icon: '●', cls: 'bg-surface-2 text-ink-2', hint: 'On target: maintain' },
  fix:         { label: 'Fix',         icon: '◆', cls: 'bg-warn-soft text-warn-text', hint: 'A specific problem to solve before scaling' },
  stop:        { label: 'Stop',        icon: '■', cls: 'bg-bad-soft text-bad-text', hint: 'Too expensive per visitor: cut or rebuild' },
  learning:    { label: 'Learning',    icon: '○', cls: 'bg-brand-soft text-brand-text', hint: 'Too little data to judge' },
  not_started: { label: 'Not started', icon: '○', cls: 'bg-surface-2 text-muted', hint: 'No spend or registrations yet' },
  paused:      { label: 'Paused',      icon: 'Ⅱ', cls: 'bg-surface-2 text-muted', hint: 'Paused by the team' },
  stopped:     { label: 'Stopped',     icon: '✕', cls: 'bg-surface-2 text-muted', hint: 'Stopped by the team' },
};
