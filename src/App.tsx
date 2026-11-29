import { useEffect, useRef, useState } from 'react';
import { LayoutDashboard, Megaphone, Scale, ListChecks, Database, Loader2, Moon, Sun, Play, Pause } from 'lucide-react';
import { initConfig, db, importWorkbook } from './lib/api';
import { dmy, addDays } from './lib/format';
import { AppProvider, useApp } from './state';
import { Button, Chip, Chips, ErrorBox, cx } from './components/ui';
import { DetailHost } from './components/DetailCard';
import DateField from './components/DateField';
import Chat from './components/Chat';
import Overview from './pages/Overview';
import Campaigns from './pages/Campaigns';
import Decide from './pages/Decide';
import Tasks from './pages/Tasks';
import DataSettings from './pages/DataSettings';

const PAGES = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard }, { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
  { id: 'decide', label: 'Decide', icon: Scale }, { id: 'tasks', label: 'Tasks', icon: ListChecks }, { id: 'data', label: 'Data & settings', icon: Database },
];

export default function App() { return <AppProvider><Shell /></AppProvider>; }

function Shell() {
  const { toasts, theme, toggleTheme, closeDetail } = useApp();
  const [status, setStatus] = useState<'checking' | 'empty' | 'ready' | 'error' | 'unconfigured'>('checking');
  const [event, setEvent] = useState<any>(null);
  const [err, setErr] = useState('');
  const [page, setPage] = useState(() => location.hash.slice(1) || 'overview');
  const header = useRef<HTMLElement>(null);
  useEffect(() => { if (location.hash.slice(1) !== page) location.hash = page; closeDetail(); }, [page]);
  useEffect(() => { const h = () => setPage(location.hash.slice(1) || 'overview'); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h); }, []);
  useEffect(() => {
    const el = header.current; if (!el) return;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`));
    ro.observe(el); return () => ro.disconnect();
  }, [status]);
  const check = async () => {
    try { const e = await db.event(); setEvent(e); setStatus(e ? 'ready' : 'empty'); } catch (e: any) { setErr(e.message); setStatus('error'); }
  };
  useEffect(() => { initConfig().then((ok) => (ok ? check() : setStatus('unconfigured'))); }, []);
  const toggle = <button onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title="Toggle dark mode"
                         className="grid min-h-11 min-w-11 place-items-center rounded-lg ring-1 ring-line-strong hover:bg-hover">{theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}</button>;

  if (status === 'unconfigured') return <Center>Set <code>SUPABASE_URL</code> and <code>SUPABASE_PUBLISHABLE_KEY</code> in Vercel (or <code>VITE_SUPABASE_URL</code> / <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env.local</code>), then redeploy or reload.</Center>;
  if (status === 'checking') return <Center><Loader2 className="inline h-4 w-4 animate-spin motion-reduce:animate-none" /> Connecting…</Center>;
  if (status === 'error') return <Center><ErrorBox error={`Could not reach the database: ${err}. Did you run supabase/schema.sql?`} /></Center>;
  if (status === 'empty') return <FirstRun onDone={check} />;

  const Page = ({ overview: Overview, campaigns: Campaigns, decide: Decide, tasks: Tasks, data: DataSettings } as Record<string, any>)[page] ?? Overview;
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:p-3">Skip to content</a>
      <header ref={header} className="sticky top-0 z-30 border-b-4 border-brand bg-surface">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-2 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand font-bold text-on-brand">CF</div>
            <div className="min-w-0"><p className="font-bold uppercase leading-tight tracking-wide">CampusFest <span className="text-brand-text">Growth Center</span></p>
              <p className="hidden text-xs text-muted sm:block">Attendee growth · {event?.event_name} · {dmy(String(event?.event_starts_at).slice(0, 10))}</p></div>
          </div>
          <nav aria-label="Sections" className="flex flex-wrap gap-1">
            {PAGES.map((p) => (
              <button key={p.id} aria-current={page === p.id ? 'page' : undefined} onClick={() => setPage(p.id)}
                      className={cx('inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold', page === p.id ? 'bg-brand text-on-brand' : 'text-ink-2 hover:bg-hover')}>
                <p.icon className="h-4 w-4" aria-hidden />{p.label}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex flex-wrap items-center gap-2"><AsOf start={event?.history_start} end={event?.history_end} />{toggle}</div>
        </div>
      </header>
      <div className="mx-auto flex max-w-[1600px]">
        <main id="main" className="min-w-0 flex-1 px-4 py-5 pb-24 sm:px-5"><Page go={setPage} /></main>
        <DetailHost />
      </div>
      <Chat />
      <div className="fixed bottom-5 left-5 right-5 z-50 space-y-2 sm:right-auto" aria-live="polite">
        {toasts.map((t) => <div key={t.id} role="status" className={cx('max-w-sm rounded-lg px-4 py-2.5 text-sm shadow-lg', t.kind === 'error' ? 'bg-bad text-on-brand' : 'bg-inverse text-on-inverse')}>{t.kind === 'error' ? '✕ ' : '✓ '}{t.msg}</div>)}
      </div>
    </div>
  );
}

function AsOf({ start, end }: { start?: string; end?: string }) {
  const { asOf, setAsOf } = useApp();
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing || !end || !start) return;
    const id = setInterval(() => {
      setAsOf((d: string) => { const n = addDays(d, 7); if (n >= end) { setPlaying(false); return end; } return n; });
    }, 2200);
    return () => clearInterval(id);
  }, [playing, end, start]);
  const toggle = () => { if (!playing && end && start && asOf >= end) setAsOf(addDays(start, 14)); setPlaying(!playing); };
  const presets = [['2025-02-15', 'Mid Feb'], ['2025-03-15', 'Mid Mar'], ['2025-04-11', 'Event eve'], [end ?? '2025-04-20', 'Final']];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold text-ink-2" title="Every number shows the state at the end of this day (IST)">As of</span>
      <DateField label="As-of date" value={asOf} min={start} max={end} onChange={(v) => { setPlaying(false); setAsOf(v); }} align="right" />
      <button onClick={toggle} aria-pressed={playing} aria-label={playing ? 'Pause replay' : 'Replay the campaign week by week'} title="Replay the campaign week by week"
              className={cx('inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ring-1', playing ? 'bg-callout text-on-callout ring-callout' : 'bg-surface text-ink ring-line-strong hover:bg-hover')}>
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{playing ? 'Pause' : 'Replay'}</button>
      <div className="hidden sm:block"><Chips label="Date presets">{presets.map(([d, l]) => <Chip key={l} active={asOf === d} onClick={() => setAsOf(d)}>{l}</Chip>)}</Chips></div>
    </div>
  );
}

function Center({ children }: { children: React.ReactNode }) { return <div className="mx-auto max-w-xl p-10 text-sm text-ink-2">{children}</div>; }

function FirstRun({ onDone }: { onDone: () => void }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = async () => {
    setErr(null);
    try { const buf = await (await fetch('/data/Attendee_Dataset.xlsx')).arrayBuffer(); await importWorkbook(buf, 'Attendee_Dataset.xlsx', 'original', setMsg); onDone(); }
    catch (e: any) { setErr(e.message); setMsg(null); }
  };
  return (
    <div className="mx-auto max-w-xl p-6 sm:p-10">
      <h1 className="text-xl font-bold">CampusFest Growth Center: first-time setup</h1>
      <p className="mt-2 text-sm text-ink-2">The database is connected but empty. Load the RISA attendee workbook: it is cleaned (deduplicated by stable IDs), stored, and saved as the original for "Reset".</p>
      <div className="mt-5"><Button variant="primary" onClick={load} disabled={!!msg}>{msg ? <><Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />{msg}</> : 'Load the original dataset'}</Button></div>
      {err && <div className="mt-4"><ErrorBox error={err} /></div>}
    </div>
  );
}
