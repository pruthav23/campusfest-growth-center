import { useEffect, useId, useRef, useState, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes, type KeyboardEvent } from 'react';
import { X, Loader2, AlertTriangle, Info as InfoIcon } from 'lucide-react';
import { SIGNAL_META } from '../lib/format';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// Explanations on demand: an ⓘ button that opens a short popover (click, Enter/Space; Esc or outside click closes)
export function Info({ children, label = 'More information' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  const id = useId(); const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <span ref={ref} className="relative inline-flex align-middle">
      <button type="button" aria-label={label} aria-expanded={open} aria-controls={id} onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
              className="grid min-h-11 min-w-11 place-items-center rounded-full text-muted hover:bg-hover hover:text-ink">
        <span aria-hidden className="grid h-5 w-5 place-items-center rounded-full ring-1 ring-current text-xs font-bold">i</span>
      </button>
      {open && <span id={id} role="note" className="absolute left-1/2 top-full z-40 mt-1 w-72 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-lg bg-inverse p-3 text-left text-sm font-normal normal-case tracking-normal text-on-inverse shadow-xl">{children}</span>}
    </span>
  );
}

// The one line a reader must not miss: high-contrast yellow strip, always the last thing in a card
export function Takeaway({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cx('flex items-start gap-2 bg-callout px-4 py-2.5 text-[0.95rem] font-semibold leading-snug text-on-callout sm:px-5', className)}>
      <span aria-hidden className="font-bold">→</span><span><span className="sr-only">Key takeaway: </span>{children}</span>
    </p>
  );
}

// Collapsible section: closed by default, so pages stay quiet until asked
export function Disclosure({ title, children, open, takeaway }: { title: ReactNode; children: ReactNode; open?: boolean; takeaway?: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl bg-surface ring-1 ring-line">
    <details open={open} className="group">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-base font-bold uppercase tracking-wide text-ink sm:px-5 [&::-webkit-details-marker]:hidden">
        {title}<span aria-hidden className="text-muted transition-transform group-open:rotate-90 motion-reduce:transition-none">›</span>
      </summary>
      <div className="@container border-t border-line px-4 pb-5 pt-3 sm:px-5">{children}</div>
    </details>
    {takeaway && <Takeaway>{takeaway}</Takeaway>}
    </div>
  );
}

export function Card({ title, subtitle, action, children, className, takeaway }: { title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; takeaway?: ReactNode }) {
  return (
    <section className={cx('@container flex min-w-0 flex-col overflow-hidden rounded-xl bg-surface ring-1 ring-line', className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-brand px-4 pt-2 pb-1 sm:px-5">
          <div className="flex min-w-0 items-center gap-1">
            {title && <h2 className="text-base font-bold uppercase tracking-wide text-ink">{title}</h2>}
            {subtitle && <Info label={`About: ${typeof title === 'string' ? title : 'this section'}`}>{subtitle}</Info>}
          </div>
          {action && <div className="flex flex-wrap gap-2">{action}</div>}
        </header>
      )}
      <div className="flex-1 px-4 pb-5 pt-3 sm:px-5">{children}</div>
      {takeaway && <Takeaway>{takeaway}</Takeaway>}
    </section>
  );
}

export function Button({ variant = 'secondary', size = 'md', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md' }) {
  return (
    <button {...p}
      className={cx('inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'px-3 text-sm' : 'px-4 text-[0.95rem]',
        variant === 'primary' && 'bg-brand text-on-brand hover:bg-brand-hover',
        variant === 'secondary' && 'bg-surface text-ink ring-1 ring-line-strong hover:bg-hover',
        variant === 'ghost' && 'text-ink-2 hover:bg-hover',
        variant === 'danger' && 'bg-surface text-bad-text ring-1 ring-bad hover:bg-bad-soft', className)} />
  );
}

// Chips wrap onto new lines; never scroll sideways
export function Chips({ children, label }: { children: ReactNode; label: string }) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-2">{children}</div>;
}
export function Chip({ active, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return <button {...p} aria-pressed={active} className={cx('min-h-11 rounded-full px-4 text-sm font-medium ring-1', active ? 'bg-inverse text-on-inverse ring-inverse' : 'bg-surface text-ink-2 ring-line-strong hover:bg-hover')}>{children}</button>;
}

export function SignalBadge({ signal, small }: { signal: string; small?: boolean }) {
  const m = SIGNAL_META[signal] ?? SIGNAL_META.keep;
  return (
    <span title={m.hint} className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full font-bold', small ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm', m.cls)}>
      <span aria-hidden>{m.icon}</span>{m.label}
    </span>
  );
}
export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium text-ink-2', className)}>{children}</span>;
}
export function Dot({ color }: { color: string }) { return <span aria-hidden className="inline-block h-3 w-3 shrink-0 rounded-sm" style={{ background: color }} />; }

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return <div role="status" className="flex items-center gap-2 py-8 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />{label}</div>;
}
export function ErrorBox({ error }: { error: string }) {
  return <div role="alert" className="flex items-start gap-2 rounded-lg bg-bad-soft p-3 text-sm text-bad-text"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span></div>;
}
export function Note({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  return (
    <div className={cx('flex items-start gap-2 rounded-lg p-3 text-sm', tone === 'info' ? 'bg-brand-soft text-ink' : 'bg-warn-soft text-warn-text')}>
      {tone === 'info' ? <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-text" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}<div>{children}</div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-scrim p-3 pt-10 sm:p-4 sm:pt-16" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cx('w-full rounded-xl bg-surface shadow-xl', wide ? 'max-w-3xl' : 'max-w-lg')} onMouseDown={(e) => e.stopPropagation()}>
        <header className="flex items-center justify-between border-b border-line px-5 py-2">
          <h3 className="font-bold">{title}</h3>
          <button aria-label="Close" onClick={onClose} className="grid min-h-11 min-w-11 place-items-center rounded-lg hover:bg-hover"><X className="h-4 w-4" /></button>
        </header>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-sm font-semibold text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}
const inputCls = 'min-h-11 w-full min-w-0 rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/30';
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={cx(inputCls, p.type === 'number' && 'num', p.className)} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx(inputCls, 'pr-8', p.className)} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx(inputCls, p.className)} />;

export function ProgressBar({ value, marker, tone = 'brand', label }: { value: number; marker?: number; tone?: 'brand' | 'good' | 'warn' | 'bad'; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} className="relative h-2.5 w-full rounded-full bg-surface-2 ring-1 ring-line">
      <div className={cx('h-full rounded-full', { brand: 'bg-brand', good: 'bg-good', warn: 'bg-warn', bad: 'bg-bad' }[tone])} style={{ width: `${Math.min(Math.max(value, 0), 1) * 100}%` }} />
      {marker !== undefined && marker > 0 && <div aria-hidden title="Projected" className="absolute -top-1.5 h-5 w-1 rounded bg-ink" style={{ left: `calc(${Math.min(marker, 1) * 100}% - 2px)` }} />}
    </div>
  );
}

export function Th({ children, right, className }: { children?: ReactNode; right?: boolean; className?: string }) {
  return <th scope="col" className={cx('px-2 py-2 text-xs font-bold uppercase tracking-wide text-muted', right ? 'text-right' : 'text-left', className)}>{children}</th>;
}
export function Td({ children, right, className }: { children?: ReactNode; right?: boolean; className?: string }) {
  return <td className={cx('px-2 py-2.5 align-top text-sm', right && 'num text-right', className)}>{children}</td>;
}

// Arrow-key navigation between items marked data-nav inside a list/table container
export function navKeys(e: KeyboardEvent<HTMLElement>) {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-nav]')];
  const i = items.indexOf(document.activeElement as HTMLElement);
  if (i < 0) return;
  e.preventDefault();
  const n = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : Math.min(items.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)));
  items[n]?.focus();
}
// Props that make any element a keyboard-operable item that opens a card
export const itemProps = (open: () => void, label: string) => ({
  'data-nav': true, tabIndex: 0, role: 'button', 'aria-label': label,
  onClick: open, onKeyDown: (e: KeyboardEvent<HTMLElement>) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } },
});
