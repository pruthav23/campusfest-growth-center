import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Sparkles, X, Send, Loader2, ChevronDown, ChevronRight, Check, Ban, RotateCcw, Wrench } from 'lucide-react';
import { executeProposal } from '../lib/api';
import { dmy } from '../lib/format';
import { useApp } from '../state';
import { cx } from './ui';

interface Proposal { id: string; type: string; title: string; rationale: string; payload: any; before?: Record<string, unknown>; state?: 'pending' | 'confirmed' | 'dismissed' | 'error'; result?: string }
interface Msg { role: 'user' | 'assistant'; content: string; trace?: any[]; proposals?: Proposal[]; model?: string; asOf?: string; error?: boolean; note?: boolean }

const STORE = 'cf-growth-chat-v1';
const SUGGESTIONS = [
  'Why are we short of the visitor goal, and which campaigns are responsible?',
  'Compare Paid Social and Student Referrals across the whole funnel.',
  'If we move ₹30,000 from Creator Partners, where should it go and what would we gain?',
  'What went wrong at the event gate, and what task should we create?',
  'Which college sent us the most visitors?',
  'What changed in the data recently?',
];

function load(): Msg[] { try { return JSON.parse(localStorage.getItem(STORE) ?? '[]'); } catch { return []; } }
function save(m: Msg[]) { try { localStorage.setItem(STORE, JSON.stringify(m.slice(-40))); } catch { /* storage unavailable */ } }

export default function Chat() {
  const { asOf, chatRequest, refresh, toast } = useApp();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>(load);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const lastReq = useRef(0);

  useEffect(() => save(msgs), [msgs]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy, open]);
  useEffect(() => {
    if (chatRequest.n === 0 || chatRequest.n === lastReq.current) return;
    lastReq.current = chatRequest.n;
    setOpen(true);
    if (chatRequest.prompt) send(chatRequest.prompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatRequest]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const next = [...msgs, { role: 'user' as const, content: q, asOf }];
    setMsgs(next); setInput(''); setBusy(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ asOf, messages: next.filter((m) => !m.error).map((m) => ({ role: m.role, content: m.content })) }),
      });
      const body = await res.json().catch(() => ({ error: `Server returned ${res.status}` }));
      if (!res.ok || body.error) throw new Error(body.error ?? `Server returned ${res.status}`);
      setMsgs((m) => [...m, { role: 'assistant', content: body.reply, trace: body.trace, model: body.model, asOf,
                                proposals: (body.proposals ?? []).map((p: Proposal) => ({ ...p, state: 'pending' })) }]);
    } catch (e: any) {
      setMsgs((m) => [...m, { role: 'assistant', content: `**The analyst could not answer.** ${e.message}`, error: true }]);
    } finally { setBusy(false); }
  }

  async function decide(mi: number, pid: string, ok: boolean) {
    const msg = msgs[mi]; const p = msg.proposals?.find((x) => x.id === pid); if (!p) return;
    const update = (patch: Partial<Proposal>, note?: string) => setMsgs((all) => {
      const copy = all.map((m, i) => (i === mi ? { ...m, proposals: m.proposals?.map((x) => (x.id === pid ? { ...x, ...patch } : x)) } : m));
      return note ? [...copy, { role: 'assistant' as const, content: note, note: true }] : copy;
    });
    if (!ok) { update({ state: 'dismissed' }, `(The user dismissed the proposal "${p.title}". Nothing was changed.)`); return; }
    try {
      const result = await executeProposal(p);
      update({ state: 'confirmed', result }, `(Confirmed by the user and saved: ${result}.)`);
      toast(result); refresh();
    } catch (e: any) { update({ state: 'error', result: e.message }); toast(e.message, 'error'); }
  }

  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} className="fixed bottom-5 right-5 z-30 inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-4 py-3 text-sm font-medium text-on-brand shadow-lg hover:bg-brand-hover">
          <Sparkles className="h-4 w-4" aria-hidden /><span className="sr-only sm:not-sr-only">Ask the Growth Analyst</span>
        </button>
      )}
      <aside className={cx('fixed right-0 top-0 z-40 flex h-full w-full max-w-[460px] flex-col border-l border-line bg-surface shadow-2xl transition-transform motion-reduce:transition-none', open ? 'translate-x-0' : 'translate-x-full')} aria-hidden={!open}>
        <header className="flex items-center justify-between border-b border-line px-4 py-3">
          <div>
            <p className="flex items-center gap-1.5 font-semibold"><Sparkles className="h-4 w-4 text-brand-text" />Growth Analyst</p>
            <p className="text-xs text-muted">Answers from live campaign data as of <b>{dmy(asOf)}</b>. Changes need your confirmation.</p>
          </div>
          <div className="flex items-center gap-1">
            <button title="New conversation" aria-label="New conversation" onClick={() => setMsgs([])} className="grid min-h-11 min-w-11 place-items-center rounded-lg text-muted hover:bg-hover"><RotateCcw className="h-4 w-4" /></button>
            <button aria-label="Close" onClick={() => setOpen(false)} className="grid min-h-11 min-w-11 place-items-center rounded-lg hover:bg-hover"><X className="h-5 w-5" /></button>
          </div>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {msgs.length === 0 && (
            <div>
              <p className="text-sm text-ink-2">Ask about performance, bottlenecks, budgets or tasks. I use the same numbers as the dashboard, show which data I used, and tell you when the data cannot answer.</p>
              <div className="mt-3 space-y-2">
                {SUGGESTIONS.map((s) => <button key={s} onClick={() => send(s)} className="block min-h-11 w-full rounded-lg bg-brand-soft px-3 py-2 text-left text-[0.875rem] text-brand-text hover:bg-hover">{s}</button>)}
              </div>
            </div>
          )}
          {msgs.map((m, i) => m.note ? (
            <p key={i} className="text-center text-[0.75rem] text-muted">{m.content}</p>
          ) : (
            <div key={i} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div className={cx(m.role === 'user' ? 'max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[0.95rem] leading-relaxed' : 'w-full overflow-hidden rounded-2xl', m.role === 'user' ? 'bg-brand text-on-brand' : m.error ? 'bg-bad-soft px-3.5 py-2.5 text-bad-text' : 'bg-surface-2 text-ink')}>
                {m.role === 'user' ? <p className="whitespace-pre-wrap">{m.content}</p> : (m.error ? <div className="md chat-md"><ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown></div> : <Answer text={m.content} />)}
                {m.proposals?.map((p) => <ProposalCard key={p.id} p={p} onDecide={(ok) => decide(i, p.id, ok)} />)}
                {m.trace && m.trace.length > 0 && <Trace trace={m.trace} model={m.model} asOf={m.asOf} />}
              </div>
            </div>
          ))}
          {busy && <div className="flex items-center gap-2 text-[0.875rem] text-muted"><Loader2 className="h-4 w-4 animate-spin" />Analysing the data…</div>}
          <div ref={endRef} />
        </div>

        <form className="border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
          <div className="flex items-end gap-2">
            <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={2} placeholder="Ask a question or request an action…"
                      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }}
                      className="min-h-[44px] flex-1 resize-none rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/30" />
            <button type="submit" disabled={busy || !input.trim()} aria-label="Send" className="grid min-h-11 min-w-11 place-items-center rounded-lg bg-brand text-on-brand disabled:opacity-40"><Send className="h-4 w-4" /></button>
          </div>
        </form>
      </aside>
    </>
  );
}

function ProposalCard({ p, onDecide }: { p: Proposal; onDecide: (ok: boolean) => void }) {
  const fmtV = (v: unknown) => (typeof v === 'number' ? v.toLocaleString('en-IN') : v === null || v === undefined ? '–' : String(v));
  const after: Record<string, unknown> = p.type === 'budget_shift'
    ? { [Object.keys(p.before ?? {})[0]]: p.payload.from.budget_inr, [Object.keys(p.before ?? {})[1]]: p.payload.to.budget_inr }
    : p.payload.changes ?? {};
  return (
    <div className="mt-3 rounded-xl border border-brand bg-surface p-3 text-[0.875rem] text-ink">
      <p className="text-[0.75rem] font-semibold uppercase tracking-wide text-brand-text">Proposed action · needs your confirmation</p>
      <p className="mt-1 font-medium">{p.title}</p>
      {p.type === 'create_task' && (
        <p className="mt-1 text-xs text-muted">Owner {p.payload.owner_name ?? 'unassigned'} · due {p.payload.due_date ?? '–'} · {p.payload.priority} priority{p.payload.campaign_id ? ` · ${p.payload.campaign_id}` : ''}{p.payload.description ? ` · ${p.payload.description}` : ''}</p>
      )}
      {p.before && (
        <ul className="mt-1 space-y-0.5 text-xs text-muted">
          {Object.keys(p.before).map((k) => <li key={k}>{k}: <s className="text-muted">{fmtV(p.before![k])}</s> → <b>{fmtV(after[k])}</b></li>)}
        </ul>
      )}
      {p.rationale && <p className="mt-1.5 border-l-2 border-brand pl-2 text-xs text-muted">{p.rationale}</p>}
      {p.state === 'pending' ? (
        <div className="mt-2 flex gap-2">
          <button onClick={() => onDecide(true)} className="inline-flex min-h-11 items-center gap-1 rounded-md bg-brand px-3 text-sm font-medium text-on-brand hover:bg-brand-hover"><Check className="h-3.5 w-3.5" />Confirm</button>
          <button onClick={() => onDecide(false)} className="inline-flex min-h-11 items-center gap-1 rounded-md px-3 text-sm font-medium text-ink-2 ring-1 ring-line hover:bg-hover"><Ban className="h-3.5 w-3.5" />Dismiss</button>
        </div>
      ) : (
        <p className={cx('mt-2 text-xs font-medium', p.state === 'confirmed' ? 'text-good-text' : p.state === 'error' ? 'text-bad-text' : 'text-muted')}>
          {p.state === 'confirmed' ? `✓ ${p.result}` : p.state === 'error' ? `Failed: ${p.result}` : 'Dismissed'}
        </p>
      )}
    </div>
  );
}

function Trace({ trace, model, asOf }: { trace: any[]; model?: string; asOf?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2 border-t border-line pt-1.5">
      <button onClick={() => setOpen(!open)} className="inline-flex items-center gap-1 text-[0.75rem] text-muted hover:text-ink">
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}<Wrench className="h-3 w-3" />Evidence: {trace.length} data call{trace.length === 1 ? '' : 's'}{asOf ? ` · as of ${dmy(asOf)}` : ''}
      </button>
      {open && (
        <ul className="mt-1 space-y-1">
          {trace.map((t, i) => (
            <li key={i} className="rounded bg-surface px-2 py-1 font-mono text-[0.6875rem] text-ink-2">
              <span className={t.ok ? 'text-good-text' : 'text-bad-text'}>{t.ok ? '✓' : '✗'}</span> {t.tool}({Object.entries(t.args ?? {}).map(([k, v]) => `${k}=${typeof v === 'string' ? v.slice(0, 120) : JSON.stringify(v)}`).join(', ')})
              {t.error && <span className="block text-bad-text">{t.error}</span>}
            </li>
          ))}
          {model && <li className="text-[0.6875rem] text-muted">Model: {model}</li>}
        </ul>
      )}
    </div>
  );
}

// Display tidy-up only: whole rupees, whole percentages from 10% up.
const tidy = (t: string) => t
  .replace(/₹(\d[\d,]*\.\d+)(?!\d|\s?(?:L\b|lakh|cr|k\b))/g, (_, a) => '₹' + Math.round(Number(a.replace(/,/g, ''))).toLocaleString('en-IN'))
  .replace(/(?<![\d.])(\d{2,}\.\d+)%/g, (_, a) => `${Math.round(Number(a))}%`)
  .replace(/^(?:\*\*)?Next step:(?:\*\*)?/gim, '**Next step:**');

// First plain paragraph = the answer, shown as the yellow takeaway; the rest is supporting detail.
function Answer({ text }: { text: string }) {
  const t = tidy(text);
  const [first, ...rest] = t.split(/\n\s*\n/);
  const lead = first && !/^\s*([|#>]|[-*+]\s|\d+\.\s)/.test(first) && first.length < 320;
  const body = lead ? rest.join('\n\n') : t;
  return (
    <>
      {lead && <div className="flex items-start gap-2 bg-callout px-3.5 py-2.5 font-semibold leading-snug text-on-callout chat-md"><span aria-hidden>→</span><div><span className="sr-only">Answer: </span>{first.replace(/\*\*/g, '')}</div></div>}
      {body.trim() && <div className="md chat-md px-3.5 py-3"><ReactMarkdown remarkPlugins={[remarkGfm]}>{body}</ReactMarkdown></div>}
    </>
  );
}
