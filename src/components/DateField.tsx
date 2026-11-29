// dd/mm/yyyy date input with an accessible calendar popover. Value is ISO (yyyy-mm-dd).
import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { dmy, parseDmy } from '../lib/format';
import { cx } from './ui';

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (s: string) => new Date(`${s}T00:00:00Z`);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function DateField({ value, onChange, min, max, label, align = 'left', id }:
  { value: string; onChange: (v: string) => void; min?: string; max?: string; label: string; align?: 'left' | 'right'; id?: string }) {
  const [text, setText] = useState(dmy(value));
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');
  const [focusDay, setFocusDay] = useState(value);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => setText(dmy(value)), [value]);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h);
  }, [open]);
  useEffect(() => { if (open) wrap.current?.querySelector<HTMLButtonElement>(`[data-day="${focusDay}"]`)?.focus(); }, [open, focusDay]);

  const inRange = (d: string) => (!min || d >= min) && (!max || d <= max);
  const commit = (t: string) => {
    const v = parseDmy(t);
    if (!v) { setErr('Use dd/mm/yyyy'); return; }
    if (!inRange(v)) { setErr(`Between ${dmy(min ?? v)} and ${dmy(max ?? v)}`); return; }
    setErr(''); onChange(v);
  };
  const shift = (days: number) => { const d = utc(focusDay); d.setUTCDate(d.getUTCDate() + days); const n = iso(d); if (inRange(n)) setFocusDay(n); };
  const first = utc(focusDay.slice(0, 8) + '01');
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => iso(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), i + 1))))];
  const month = (n: number) => { const d = utc(focusDay); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); const c = iso(d); setFocusDay(min && c < min ? min : max && c > max ? max : c); };

  return (
    <div ref={wrap} className="relative">
      <div className="flex">
        <input id={id} aria-label={`${label} (dd/mm/yyyy)`} inputMode="numeric" placeholder="dd/mm/yyyy" value={text} aria-invalid={!!err}
               onChange={(e) => setText(e.target.value)} onBlur={(e) => commit(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && commit(text)}
               className="num min-h-11 w-[8.5rem] rounded-l-lg border border-line-strong bg-surface px-2.5 text-sm text-ink" />
        <button type="button" aria-label={`Open calendar for ${label}`} aria-expanded={open} onClick={() => { setFocusDay(value); setOpen(!open); }}
                className="grid min-h-11 min-w-11 place-items-center rounded-r-lg border border-l-0 border-line-strong bg-surface text-ink hover:bg-hover">
          <CalendarDays className="h-4 w-4" />
        </button>
      </div>
      {err && <p role="alert" className="mt-1 text-xs text-bad-text">{err}</p>}
      {open && (
        <div role="dialog" aria-label={`${label} calendar`} className={cx('absolute top-full z-50 mt-1 w-[19rem] max-w-[calc(100vw-1.5rem)] rounded-xl bg-surface p-3 shadow-xl ring-1 ring-line', align === 'right' ? 'right-0' : 'left-0')}
             onKeyDown={(e) => {
               const k: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
               if (k[e.key]) { e.preventDefault(); shift(k[e.key]); }
               if (e.key === 'PageUp') { e.preventDefault(); month(-1); } if (e.key === 'PageDown') { e.preventDefault(); month(1); }
               if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); }
             }}>
          <div className="mb-2 flex items-center justify-between">
            <button type="button" aria-label="Previous month" onClick={() => month(-1)} className="grid min-h-11 min-w-11 place-items-center rounded-lg hover:bg-hover"><ChevronLeft className="h-4 w-4" /></button>
            <p className="text-sm font-semibold" aria-live="polite">{MONTHS[first.getUTCMonth()]} <span className="num">{first.getUTCFullYear()}</span></p>
            <button type="button" aria-label="Next month" onClick={() => month(1)} className="grid min-h-11 min-w-11 place-items-center rounded-lg hover:bg-hover"><ChevronRight className="h-4 w-4" /></button>
          </div>
          <div role="grid" className="grid grid-cols-7 gap-0.5 text-center">
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => <span key={d} role="columnheader" className="py-1 text-xs text-muted">{d}</span>)}
            {cells.map((c, i) => c === null ? <span key={`e${i}`} /> : (
              <button key={c} type="button" data-day={c} role="gridcell" aria-selected={c === value} aria-label={dmy(c)} disabled={!inRange(c)} tabIndex={c === focusDay ? 0 : -1}
                      onClick={() => { onChange(c); setOpen(false); }}
                      className={cx('num min-h-10 rounded-md text-xs disabled:opacity-30', c === value ? 'bg-brand text-on-brand' : 'hover:bg-hover text-ink')}>
                {Number(c.slice(8))}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
