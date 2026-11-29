// One card for every detail (campaign, task, signal, KPI, change). Right pane at >= 1024px,
// bottom sheet with a drag handle below that (swipe down or Esc to close).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../state';

function useWide() {
  const q = '(min-width: 1024px)';
  const [wide, setWide] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q); const h = () => setWide(m.matches); m.addEventListener('change', h); return () => m.removeEventListener('change', h); }, []);
  return wide;
}

export function DetailHost() {
  const { detail, closeDetail } = useApp();
  const wide = useWide();
  const ref = useRef<HTMLDivElement>(null);
  const returnTo = useRef<Element | null>(null);
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);

  useEffect(() => {
    if (!detail) return;
    returnTo.current = document.activeElement;
    requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); closeDetail(); }
      if (e.key === 'Tab' && !wide && ref.current) {           // trap focus inside the modal sheet
        const f = [...ref.current.querySelectorAll<HTMLElement>('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => !x.hasAttribute('disabled'));
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); (returnTo.current as HTMLElement | null)?.focus?.(); };
  }, [detail?.key, wide]);

  if (!detail) return null;
  const head = (
    <header className="flex items-start justify-between gap-3 border-b border-line bg-surface px-5 py-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold leading-tight text-ink">{detail.title}</h2>{detail.badge}</div>
        {detail.subtitle && <p className="mt-1 text-sm text-muted">{detail.subtitle}</p>}
      </div>
      <button data-autofocus aria-label="Close details" onClick={closeDetail} className="grid min-h-11 min-w-11 place-items-center rounded-lg hover:bg-hover"><X className="h-5 w-5" /></button>
    </header>
  );
  if (wide) return (
    <aside ref={ref} aria-label="Details" className="sticky top-[var(--header-h)] h-[calc(100dvh-var(--header-h))] w-[min(30rem,40vw)] shrink-0 overflow-y-auto border-l border-line bg-canvas">
      {head}<div className="space-y-4 p-5">{detail.body}</div>
    </aside>
  );
  const onDown = (e: React.PointerEvent) => { start.current = e.clientY; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); };
  const onMove = (e: React.PointerEvent) => { if (start.current !== null) setDrag(Math.max(0, e.clientY - start.current)); };
  const onUp = () => { if (drag > 90) closeDetail(); setDrag(0); start.current = null; };
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-scrim" onMouseDown={closeDetail}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Details" onMouseDown={(e) => e.stopPropagation()}
           style={{ transform: drag ? `translateY(${drag}px)` : undefined }}
           className="flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-canvas shadow-2xl transition-transform">
        <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
             className="flex min-h-11 cursor-grab touch-none items-center justify-center bg-surface" aria-hidden>
          <span className="h-1.5 w-12 rounded-full bg-line-strong" />
        </div>
        {head}
        <div className="space-y-4 overflow-y-auto p-5">{detail.body}</div>
      </div>
    </div>
  );
}

// Building blocks used inside every card
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section><h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-brand-text">{title}</h3>{children}</section>;
}
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-2">
      {items.map(([k, v]) => <div key={k} className="rounded-lg bg-surface p-2.5 ring-1 ring-line"><dt className="text-xs text-muted">{k}</dt><dd className="num text-sm font-semibold text-ink">{v}</dd></div>)}
    </dl>
  );
}
export function Formulas({ items }: { items: { name: string; formula: string; result: ReactNode }[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((f) => (
        <li key={f.name} className="rounded-lg bg-surface p-2.5 text-sm ring-1 ring-line">
          <p className="font-medium text-ink">{f.name} = <span className="font-semibold">{f.result}</span></p>
          <p className="text-muted">{f.formula}</p>
        </li>
      ))}
    </ul>
  );
}
export function Sources({ items }: { items: string[] }) {
  return <ul className="list-disc space-y-1 pl-5 text-sm text-muted">{items.map((s) => <li key={s}>{s}</li>)}</ul>;
}

export function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group rounded-lg ring-1 ring-line">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-sm font-bold uppercase tracking-wider text-brand-text [&::-webkit-details-marker]:hidden">
        {title}<span aria-hidden className="text-muted transition-transform group-open:rotate-90 motion-reduce:transition-none">›</span>
      </summary>
      <div className="px-3 pb-3">{children}</div>
    </details>
  );
}
