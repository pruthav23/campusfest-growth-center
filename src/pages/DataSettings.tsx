import type React from 'react';
import { useRef, useState } from 'react';
import { Upload, RotateCcw, Download, Plus, Trash2, Check } from 'lucide-react';
import { db, importWorkbook, metrics, type Setting } from '../lib/api';
import { LOAD_ORDER } from '../lib/importer';
import { inr, lakh, num, dmy, dmyTime } from '../lib/format';
import DateField from '../components/DateField';
import { Section, Sources } from '../components/DetailCard';
import { useApp, useLoad } from '../state';
import { Button, Disclosure, Info, ErrorBox, Field, Input, Loading, Note, Td, Th, cx, navKeys, itemProps } from '../components/ui';

// Sections start collapsed; the short description shows once a section is opened.
function Card({ title, subtitle, children, takeaway }: { title: string; subtitle?: string; children: React.ReactNode; takeaway?: React.ReactNode }) {
  return <Disclosure title={title} takeaway={takeaway}>{subtitle && <p className="mb-3 text-sm text-muted">{subtitle}</p>}{children}</Disclosure>;
}

export default function DataSettings() {
  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-2"><Targets /><Settings /></div>
      <div className="grid gap-5 xl:grid-cols-2"><Dataset /><Activity /></div>
      <Team />
    </div>
  );
}

function Targets() {
  const { refresh, toast, asOf } = useApp();
  const t = useLoad(() => db.targets(), []);
  const cur = [...(t.data ?? [])].filter((x) => x.effective_at.slice(0, 10) <= asOf).pop() ?? t.data?.[0];
  const [f, setF] = useState({ effective: '2025-03-20', identified: '3600', regs: '3200', visitors: '2200', budget: '300000', label: 'Team revision' });
  const add = async () => {
    try {
      await db.addTarget({ effective_at: `${f.effective}T09:00:00+05:30`, identified_external_people_goal: Number(f.identified), registration_goal: Number(f.regs),
        unique_external_visitors_goal: Number(f.visitors), marketing_budget_inr: Number(f.budget), target_version: f.label });
      toast('Target version added. Every view uses the version in effect on the selected date.'); refresh();
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const del = async (id: number) => { if (!confirm('Delete this target version?')) return; try { await db.deleteTarget(id); refresh(); } catch (e: any) { toast(e.message, 'error'); } };
  return (
    <Card title="Targets and budget" subtitle="Versioned plan. A new version takes effect at 09:00 IST on its date; earlier snapshots keep the earlier version."
          takeaway={cur ? `To stay within ${lakh(cur.marketing_budget_inr)}, each visitor can cost at most ${inr(cur.marketing_budget_inr / cur.unique_external_visitors_goal)}.` : undefined}>
      {t.data ? (
        <div>
          <table className="w-full">
            <thead className="border-y border-line bg-surface-2"><tr><Th>Effective</Th><Th className="hidden @md:table-cell">Version</Th><Th right className="hidden @xl:table-cell">Identified</Th><Th right className="hidden @lg:table-cell">Registered</Th><Th right>Visitors</Th><Th right>Budget</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody className="divide-y divide-line">
              {t.data.map((x) => (
                <tr key={x.target_id}><Td><span className="num">{dmy(x.effective_at)}</span></Td><Td className="hidden @md:table-cell">{x.target_version}{x.source === 'app' && <span className="ml-1 text-xs text-muted">(app)</span>}</Td>
                  <Td right className="hidden @xl:table-cell">{num(x.identified_external_people_goal)}</Td><Td right className="hidden @lg:table-cell">{num(x.registration_goal)}</Td><Td right>{num(x.unique_external_visitors_goal)}</Td><Td right>{lakh(x.marketing_budget_inr)}</Td>
                  <Td>{x.source === 'app' && <button aria-label={`Delete target version ${x.target_version}`} onClick={() => del(x.target_id)} className="grid min-h-11 min-w-11 place-items-center rounded-lg text-muted hover:text-bad-text"><Trash2 className="h-4 w-4" /></button>}</Td></tr>
              ))}
            </tbody>
          </table>
        </div>) : <Loading />}
      <div className="mt-4 rounded-lg bg-surface-2 p-3">
        <p className="mb-2 text-[0.875rem] font-medium">Add a target version</p>
        <div className="grid grid-cols-1 gap-2 @md:grid-cols-2 @2xl:grid-cols-3">
          <Field label="Effective date"><DateField label="Effective date" value={f.effective} onChange={(v) => setF({ ...f, effective: v })} /></Field>
          <Field label="Label"><Input value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} /></Field>
          <Field label="Budget ₹"><Input type="number" value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} /></Field>
          <Field label="Identified goal"><Input type="number" value={f.identified} onChange={(e) => setF({ ...f, identified: e.target.value })} /></Field>
          <Field label="Registration goal"><Input type="number" value={f.regs} onChange={(e) => setF({ ...f, regs: e.target.value })} /></Field>
          <Field label="Visitor goal"><Input type="number" value={f.visitors} onChange={(e) => setF({ ...f, visitors: e.target.value })} /></Field>
        </div>
        <div className="mt-2 flex justify-end"><Button size="sm" variant="primary" onClick={add}><Plus className="h-4 w-4" />Add version</Button></div>
      </div>
    </Card>
  );
}

function Settings() {
  const { refresh, toast } = useApp();
  const s = useLoad(() => db.settings(), []);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const save = async (x: Setting) => {
    const v = Number(draft[x.key]);
    if (!Number.isFinite(v)) { toast('Enter a number', 'error'); return; }
    try { await db.updateSetting(x.key, v); setDraft((d) => { const n = { ...d }; delete n[x.key]; return n; }); toast(`${x.label} saved. Signals and projections recalculated.`); refresh(); }
    catch (e: any) { toast(e.message, 'error'); }
  };
  return (
    <Card takeaway={s.data ? (() => { const g = (k: string) => s.data!.find((x) => x.key === k)?.value; return `■ Stop when a visitor costs more than ${g('stop_cpv_ratio')}× the target; ▲ Scale at ${g('scale_cpv_ratio')}× or less. Change these to match your risk appetite.`; })() : undefined}
          title="Assumptions and decision thresholds" subtitle="Assumptions feed projections; thresholds decide scale / fix / stop. The dashboard and the AI analyst both read these.">
      {s.error && <ErrorBox error={s.error} />}
      {!s.data ? <Loading /> : (
        <div className="space-y-4">
          {(['assumption', 'threshold'] as const).map((kind) => (
            <div key={kind}>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{kind === 'assumption' ? 'Assumptions (not facts)' : 'Thresholds'}</p>
              <ul className="divide-y divide-line">
                {s.data!.filter((x) => x.kind === kind).map((x) => {
                  const dirty = draft[x.key] !== undefined;
                  return (
                    <li key={x.key} className="flex flex-wrap items-center justify-between gap-3 py-2">
                      <div className="flex min-w-0 items-center gap-1"><p className="text-[0.875rem] font-medium">{x.label}</p><Info label={`About ${x.label}`}>{x.description}</Info></div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Input className="!w-24 !py-1 text-right" value={dirty ? draft[x.key] : String(x.value)} onChange={(e) => setDraft({ ...draft, [x.key]: e.target.value })} />
                        <Button size="sm" variant={dirty ? 'primary' : 'ghost'} disabled={!dirty} onClick={() => save(x)} aria-label="Save"><Check className="h-3.5 w-3.5" /></Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>)}
    </Card>
  );
}

function Dataset() {
  const { refresh, toast } = useApp();
  const dq = useLoad(() => metrics.dataQuality(), []);
  const [busy, setBusy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const reset = async () => {
    if (!confirm('Restore the original RISA dataset, demo tasks and default settings? All edits (including AI-created tasks) will be lost.')) return;
    setBusy('Resetting…');
    try { await db.reset(); toast('Original data restored.'); refresh(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); }
  };
  const upload = async (file: File) => {
    if (!confirm(`Replace the source data with "${file.name}"? Source tables (incl. campaigns and targets) are replaced by the file; tasks, team and settings are kept. "Reset to original" still restores the RISA data.`)) return;
    try {
      const res = await importWorkbook(await file.arrayBuffer(), file.name, 'upload', setBusy);
      toast(`Imported ${file.name}. ${res.warnings.length ? res.warnings.join(' ') : ''}`); refresh();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); if (fileRef.current) fileRef.current.value = ''; }
  };
  const last = dq.data?.last_import;
  const tables = last?.stats?.tables as Record<string, any> | undefined;
  return (
    <Card title="Dataset" subtitle="Source data from the RISA attendee workbook, cleaned on import."
          takeaway={dq.data ? (() => { const p = dq.data.people_by_type ?? {}; const tot = Object.values(p).reduce((a: number, v) => a + Number(v), 0); return `Only ${num(p.external ?? 0)} of ${num(tot)} people count toward goals: staff, test and internal entries are left out.`; })() : undefined}>
      <div className="flex flex-wrap gap-2">
        <Button onClick={reset} disabled={!!busy}><RotateCcw className="h-4 w-4" />Reset to original</Button>
        <Button onClick={() => fileRef.current?.click()} disabled={!!busy}><Upload className="h-4 w-4" />Import a changed workbook</Button>
        <a href="/data/Attendee_Dataset.xlsx" download><Button><Download className="h-4 w-4" />Original workbook</Button></a>
        <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </div>
      {busy && <p className="mt-2 text-[0.875rem] text-brand-text">{busy}</p>}
      {dq.error && <ErrorBox error={dq.error} />}
      {dq.data && (
        <div className="mt-4 space-y-3">
          <p className="text-[0.875rem] text-muted">Last load: <b>{last?.kind ?? '–'}</b>{last?.file_name ? ` · ${last.file_name}` : ''} · {last ? dmyTime(last.at) : ''}</p>
          {tables && (
            <div>
              <table className="w-full">
                <thead className="border-y border-line bg-surface-2"><tr><Th>Table</Th><Th right className="hidden @md:table-cell">Source rows</Th><Th right>Loaded</Th><Th right>Duplicates removed</Th></tr></thead>
                <tbody className="divide-y divide-line">
                  {LOAD_ORDER.filter((k) => tables[k]).map((k) => [k, tables[k]] as const).map(([k, v]) => (
                    <tr key={k}><Td>{k.replace(/_/g, ' ')}</Td><Td right className="hidden @md:table-cell">{num(v.source_rows)}</Td><Td right>{num(v.loaded_rows)}</Td>
                      <Td right className={cx(v.exact_duplicates_removed + v.conflicting_duplicates_removed > 0 && 'font-medium')}>{num(v.exact_duplicates_removed + v.conflicting_duplicates_removed)}</Td></tr>
                  ))}
                </tbody>
              </table>
            </div>)}
          <ul className="space-y-1 text-[0.875rem] text-ink-2">
            <li>People by type: {Object.entries(dq.data.people_by_type ?? {}).map(([k, v]) => `${num(v as number)} ${k}`).join(' · ')}. Only <b>external</b> people count toward goals.</li>
            <li>{num(dq.data.non_admitted_checkins)} check-in records are denied or unverified and never count as attendance.</li>
            <li>{num(dq.data.checkins_without_campaign)} check-ins have no campaign (walk-ins, staff, test).</li>
            <li>{num(dq.data.negative_spend_rows)} vendor-credit rows reduce spend by {lakh(Math.abs(dq.data.negative_spend_total_inr))}.</li>
            {dq.data.campaign_ids_missing_from_campaigns?.length > 0 && <li className="text-bad-text">Unknown campaign ids in activity: {dq.data.campaign_ids_missing_from_campaigns.join(', ')}</li>}
          </ul>
          <Note>Not in the data: college, city or demographics of people, ticket revenue, venue capacity, cancellation reasons, incremental lift. The AI analyst says so when asked.</Note>
        </div>)}
    </Card>
  );
}

function Activity() {
  const app = useApp();
  const log = useLoad(() => db.activity(40), []);
  const open = (r: any) => app.openDetail({ key: `log-${r.log_id}`, title: `${r.op.toLowerCase()} · ${r.table_name.replace(/_/g, ' ')}`, subtitle: `${dmyTime(r.at)} · by ${r.actor === 'ai' ? 'AI (confirmed by user)' : r.actor}`,
    body: <>
      <Section title="Change">{r.op === 'UPDATE'
        ? <ul className="space-y-1 text-sm">{Object.entries(r.changes ?? {}).map(([k, v]: any) => <li key={k} className="break-words"><b>{k}</b>: <s className="text-muted">{fmt(v.from)}</s> → <b>{fmt(v.to)}</b></li>)}</ul>
        : <dl className="space-y-1 text-sm">{Object.entries(r.changes ?? {}).filter(([, v]) => v !== null).map(([k, v]) => <div key={k} className="flex flex-wrap gap-2"><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words">{fmt(v)}</dd></div>)}</dl>}</Section>
      <Section title="Sources"><Sources items={[`activity_log #${r.log_id}`, `${r.table_name} row ${r.row_id}`, 'Written by a database trigger on every insert, update or delete made in the app']} /></Section>
    </> });
  const describe = (r: any) => {
    const c = r.changes ?? {};
    if (r.op === 'UPDATE') return Object.entries(c).map(([k, v]: any) => `${k}: ${fmt(v.from)} → ${fmt(v.to)}`).join(', ');
    if (r.op === 'INSERT') return c.title ?? c.campaign_name ?? c.target_version ?? (c.marketing_spend_inr !== undefined ? `${dmy(c.activity_date)} spend ${inr(c.marketing_spend_inr)}` : r.row_id);
    return c.title ?? c.campaign_name ?? r.row_id;
  };
  return (
    <Card title="Change log" subtitle="Every edit made in the app, by people or by the AI (after confirmation)"
          takeaway={log.data ? (log.data[0] ? `Last change: ${log.data[0].op.toLowerCase()} ${log.data[0].table_name.replace(/_/g, ' ')} by ${log.data[0].actor === 'ai' ? 'the AI (confirmed)' : log.data[0].actor}, ${dmyTime(log.data[0].at)}.` : 'No edits yet: this is the original RISA data.') : undefined}>
      {log.error && <ErrorBox error={log.error} />}
      {!log.data ? <Loading /> : log.data.length === 0 ? <p className="text-sm text-muted">No changes since the last load or reset.</p> : (
        <ul className="max-h-[420px] divide-y divide-line overflow-y-auto" onKeyDown={navKeys}>
          {log.data.map((r) => (
            <li key={r.log_id} {...itemProps(() => open(r), `${r.op} ${r.table_name} ${r.row_id}. Open details`)} className="cursor-pointer rounded px-1 py-2 text-[0.875rem] hover:bg-hover">
              <div className="flex items-center justify-between gap-2">
                <span><b className="capitalize">{r.op.toLowerCase()}</b> {r.table_name.replace(/_/g, ' ')} <span className="text-muted">{r.row_id}</span></span>
                <span className={cx('rounded px-1.5 text-[0.75rem]', r.actor === 'ai' ? 'bg-brand-soft text-brand-text' : 'bg-surface-2 text-muted')}>{r.actor === 'ai' ? 'AI (confirmed)' : r.actor}</span>
              </div>
              <p className="truncate text-xs text-muted" title={describe(r)}>{describe(r)}</p>
              <p className="text-[0.75rem] text-muted">{dmyTime(r.at)}</p>
            </li>
          ))}
        </ul>)}
    </Card>
  );
}
const fmt = (v: unknown) => (v === null || v === undefined ? '–' : typeof v === 'object' ? JSON.stringify(v) : String(v));

function Team() {
  const { refresh, toast } = useApp();
  const team = useLoad(() => db.team(), []);
  const [f, setF] = useState({ name: '', role: '' });
  const add = async () => { try { await db.addTeam(f.name, f.role || 'Team member'); setF({ name: '', role: '' }); refresh(); } catch (e: any) { toast(e.message, 'error'); } };
  return (
    <Card title="Team" subtitle="Owners available for campaigns and tasks" takeaway={team.data ? `${team.data.length} people can own campaigns and tasks. Every task should have one owner.` : undefined}>
      <div className="flex flex-wrap gap-2">
        {(team.data ?? []).map((t) => <span key={t.owner_id} className="rounded-full bg-surface-2 px-3 py-1 text-[0.875rem]">{t.owner_name} <span className="text-muted">· {t.role}</span></span>)}
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Role"><Input value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} /></Field>
        <Button onClick={add} disabled={!f.name.trim()}><Plus className="h-4 w-4" />Add</Button>
      </div>
    </Card>
  );
}
