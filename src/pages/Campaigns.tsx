import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Plus, Sparkles, Trash2, Save } from 'lucide-react';
import { db, metrics, type CampaignMetric, type CampaignMetrics, type DailyRow } from '../lib/api';
import { campaignColor, inr, lakh, num, pct, dmy, niceTicks } from '../lib/format';
import { useApp, useLoad } from '../state';
import { reducedMotion } from '../theme/theme';
import { Button, Card, Dot, ErrorBox, Field, Input, Loading, Modal, Note, Select, SignalBadge, Td, Textarea, Th, cx, navKeys, itemProps } from '../components/ui';
import ChartFrame from '../components/ChartFrame';
import DateField from '../components/DateField';
import { Facts, Formulas, Section, Sources } from '../components/DetailCard';
import { TaskForm } from './Tasks';

type App = ReturnType<typeof useApp>;
export function openCampaign(app: App, c: CampaignMetric, cm: CampaignMetrics) {
  app.openDetail({ key: `c-${c.campaign_id}`, title: c.campaign_name, badge: <SignalBadge signal={c.signal} />,
    subtitle: `${c.channel ?? '–'} · owner ${c.owner_name ?? '–'} · ${c.status} · as of ${dmy(cm.as_of)}`, body: <CampaignDetail id={c.campaign_id} /> });
}

export default function Campaigns() {
  const app = useApp();
  const cm = useLoad(() => metrics.campaigns(app.asOf), [app.asOf]);
  const [creating, setCreating] = useState(false);
  if (cm.error) return <ErrorBox error={cm.error} />;
  if (!cm.data) return <Loading />;
  const d = cm.data, ids = d.campaigns.map((c) => c.campaign_id), pre = d.phase === 'pre_event';
  const total = d.campaigns.reduce((a, c) => a + Number(c.spend), 0) || 1;
  const col = (c: CampaignMetric) => campaignColor(c.campaign_id, ids, app.colors.series, app.colors.other);
  const open = (c: CampaignMetric) => openCampaign(app, c, d);
  const cpvCls = (c: CampaignMetric) => cx((c.cpv_vs_target ?? 0) > 2 && 'text-bad-text font-semibold', (c.cpv_vs_target ?? 9) <= 0.75 && 'text-good-text font-semibold');
  const arrow = (c: CampaignMetric) => (c.cpv_vs_target === null ? '' : c.cpv_vs_target > 1 ? '▲ ' : '▼ ');

  return (
    <div className="space-y-5">
      <Card title="Campaign performance" subtitle={`As of ${dmy(app.asOf)} · target ${inr(d.target_cost_per_visitor)} per visitor · select a campaign for its card`}
            action={<Button size="sm" onClick={() => setCreating(true)}><Plus className="h-4 w-4" />New campaign</Button>}>
        {pre && <div className="mb-3"><Note>Before the event, visitors and cost per visitor are <b>expected</b> (confirmed × {pct(d.assumed_show_up_rate)} assumed show-up).</Note></div>}
        {/* < 640px: rows of campaign, share of spend, cost per visitor */}
        <ul className="divide-y divide-line sm:hidden" onKeyDown={navKeys} aria-label="Campaigns">
          {d.campaigns.map((c) => (
            <li key={c.campaign_id} {...itemProps(() => open(c), `${c.campaign_name}: ${pct(c.spend / total)} of spend, ${inr(c.cost_per_visitor)} per visitor, ${c.signal}. Open details`)}
                className="grid min-h-11 cursor-pointer grid-cols-[1fr_auto_auto] items-center gap-3 py-3 hover:bg-hover">
              <div className="min-w-0"><div className="flex items-center gap-2"><Dot color={col(c)} /><span className="truncate text-sm font-semibold">{c.campaign_name}</span></div><div className="mt-1"><SignalBadge signal={c.signal} small /></div></div>
              <div className="text-right"><p className="num text-sm">{pct(c.spend / total)}</p><p className="text-xs text-muted">of spend</p></div>
              <div className="text-right"><p className={cx('num text-sm', cpvCls(c))}>{arrow(c)}{inr(c.cost_per_visitor)}</p><p className="text-xs text-muted">per visitor</p></div>
            </li>
          ))}
        </ul>
        <table className="hidden w-full sm:table" onKeyDown={navKeys}>
          <thead className="border-y border-line bg-surface-2">
            <tr><Th>Campaign</Th><Th>Signal</Th><Th right>Share of spend</Th><Th right className="hidden @4xl:table-cell">Spend</Th>
                <Th right className="hidden @6xl:table-cell">Identified</Th><Th right className="hidden @2xl:table-cell">Registered</Th><Th right className="hidden @5xl:table-cell">Confirmed</Th>
                <Th right>{pre ? 'Exp. visitors' : 'Visitors'}</Th><Th right className="hidden @xl:table-cell">Show-up</Th><Th right className="hidden @3xl:table-cell">₹ / reg.</Th>
                <Th right>₹ / visitor</Th><Th right className="hidden @5xl:table-cell">Intent</Th><Th right className="hidden @5xl:table-cell">Cancel</Th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {d.campaigns.map((c) => (
              <tr key={c.campaign_id} {...itemProps(() => open(c), `${c.campaign_name}, ${c.signal}. Open details`)} className="cursor-pointer hover:bg-hover">
                <Td><div className="flex items-center gap-2"><Dot color={col(c)} /><div className="min-w-0"><p className="font-semibold">{c.campaign_name}</p><p className="text-xs text-muted">{c.owner_name ?? '–'} · {c.status}</p></div></div></Td>
                <Td><SignalBadge signal={c.signal} small /></Td>
                <Td right>{pct(c.spend / total)}</Td>
                <Td right className="hidden @4xl:table-cell">{lakh(c.spend)}</Td>
                <Td right className="hidden @6xl:table-cell">{num(c.identified)}</Td>
                <Td right className="hidden @2xl:table-cell">{num(c.registered)}</Td>
                <Td right className="hidden @5xl:table-cell">{num(c.confirmed)}</Td>
                <Td right>{num(c.expected_visitors)}</Td>
                <Td right className={cx('hidden @xl:table-cell', c.show_up_rate !== null && c.show_up_rate < 0.7 && 'font-semibold text-bad-text')}>{c.show_up_rate !== null && c.show_up_rate < 0.7 ? '▼ ' : ''}{pct(c.show_up_rate)}</Td>
                <Td right className="hidden @3xl:table-cell">{inr(c.cost_per_registration)}</Td>
                <Td right className={cpvCls(c)}>{arrow(c)}{inr(c.cost_per_visitor)}<span className="block text-xs font-normal text-muted">{c.cpv_vs_target !== null ? `${c.cpv_vs_target}× target` : ''}</span></Td>
                <Td right className={cx('hidden @5xl:table-cell', c.intent_rate !== null && c.intent_rate < 0.45 && 'text-bad-text')}>{pct(c.intent_rate)}</Td>
                <Td right className={cx('hidden @5xl:table-cell', c.cancel_rate !== null && c.cancel_rate > 0.08 && 'text-bad-text')}>{pct(c.cancel_rate, 1)}</Td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted">▲ above / ▼ below the target cost per visitor. Columns that don't fit move into each campaign's card.</p>
      </Card>
      <div className="grid gap-5 xl:grid-cols-2">
        <Card title={`Cost per ${pre ? 'expected ' : ''}visitor`} subtitle="Lower is better. Dashed line = target (budget ÷ visitor goal)."><CpvChart cm={d} ids={ids} /></Card>
        <Card title="Where the funnel leaks" subtitle="People lost at each step, by campaign"><LeakTable cm={d} ids={ids} /></Card>
      </div>
      <NewCampaign open={creating} onClose={() => setCreating(false)} existing={ids} />
    </div>
  );
}

function CpvChart({ cm, ids }: { cm: CampaignMetrics; ids: string[] }) {
  const { colors: c } = useApp();
  const data = cm.campaigns.filter((x) => x.cost_per_visitor !== null).map((x) => ({ name: x.campaign_name, id: x.campaign_id, cpv: Number(x.cost_per_visitor) })).sort((a, b) => b.cpv - a.cpv);
  if (!data.length) return <p className="py-8 text-sm text-muted">No campaign has measurable visitors yet on this date.</p>;
  const ticks = niceTicks(Math.max(cm.target_cost_per_visitor, ...data.map((d) => d.cpv)) * 1.05, 4);
  return (
    <ChartFrame summary={`Cost per visitor by campaign, target ${inr(cm.target_cost_per_visitor)}: ${data.map((d) => `${d.name} ${inr(d.cpv)}`).join(', ')}.`}
                columns={['Campaign', 'Cost per visitor']} rows={data.map((d) => [d.name, inr(d.cpv)])}>
      <div className="h-72">
        <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ top: 22, right: 16, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={c.grid} horizontal={false} />
            <XAxis type="number" tick={{ fontSize: 11, fill: c.axis }} tickFormatter={(v) => inr(v)} stroke={c.axis} domain={[0, ticks[ticks.length - 1]]} ticks={ticks} />
            <YAxis type="category" dataKey="name" width={132} tick={{ fontSize: 11, fill: c.ink }} stroke={c.axis} />
            <Tooltip contentStyle={{ background: c.surface, borderColor: c.grid, color: c.ink }} formatter={(v: any) => [inr(v), 'Cost per visitor']} cursor={{ fill: c.grid }} />
            <ReferenceLine x={cm.target_cost_per_visitor} stroke={c.ref} strokeDasharray="6 4" label={{ value: `Target ${inr(cm.target_cost_per_visitor)}`, position: 'top', fontSize: 11, fill: c.axis }} />
            <Bar isAnimationActive={!reducedMotion()} dataKey="cpv" radius={[0, 4, 4, 0]} barSize={18}>{data.map((d) => <Cell key={d.id} fill={campaignColor(d.id, ids, c.series, c.other)} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}

function LeakTable({ cm, ids }: { cm: CampaignMetrics; ids: string[] }) {
  const { colors } = useApp();
  const post = cm.phase === 'post_event';
  return (
    <>
      <table className="w-full">
        <thead className="border-y border-line bg-surface-2"><tr><Th>Campaign</Th><Th right className="hidden @md:table-cell">Ident. → reg.</Th><Th right className="hidden @lg:table-cell">Reg. → conf.</Th><Th right>Conf. → visit</Th><Th right>Gate</Th></tr></thead>
        <tbody className="divide-y divide-line">
          {cm.campaigns.map((c) => (
            <tr key={c.campaign_id}>
              <Td><div className="flex items-center gap-2"><Dot color={campaignColor(c.campaign_id, ids, colors.series, colors.other)} />{c.campaign_name}</div></Td>
              <Td right className="hidden @md:table-cell">−{num(c.identified - c.registered)}</Td>
              <Td right className="hidden @lg:table-cell">−{num(c.registered - c.confirmed)}</Td>
              <Td right>{post ? `−${num(c.confirmed_at_event_start - c.visitors)}` : '–'}</Td>
              <Td right className={cx(c.gate_failures > 0 && 'font-semibold text-bad-text')}>{c.gate_failures ? `−${num(c.gate_failures)}` : '–'}</Td>
            </tr>
          ))}
        </tbody>
      </table>
      {!post && <p className="pt-2 text-xs text-muted">Show-up losses appear after the event.</p>}
    </>
  );
}

// ---------------------------------------------------------------- campaign card body (live)
function CampaignDetail({ id }: { id: string }) {
  const app = useApp();
  const cm = useLoad(() => metrics.campaigns(app.asOf), [app.asOf]);
  const series = useLoad(() => metrics.series(app.asOf, id), [app.asOf, id]);
  const [tab, setTab] = useState<'trend' | 'edit' | 'spend' | 'tasks'>('trend');
  const weekly = useMemo(() => {
    const m = new Map<string, { week: string; Registrations: number; Spend: number }>();
    for (const r of series.data ?? []) {
      const d = new Date(`${r.day}T00:00:00Z`); const wk = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10);
      const o = m.get(wk) ?? { week: wk, Registrations: 0, Spend: 0 }; o.Registrations += Number(r.registrations); o.Spend += Number(r.spend); m.set(wk, o);
    }
    return [...m.values()].filter((w) => w.Registrations || w.Spend);
  }, [series.data]);
  const c = cm.data?.campaigns.find((x) => x.campaign_id === id);
  if (!cm.data || !c) return <Loading />;
  const pre = cm.data.phase === 'pre_event';
  const color = campaignColor(id, cm.data.campaigns.map((x) => x.campaign_id), app.colors.series, app.colors.other);
  return (
    <div className="@container space-y-4">
      {c.issues.map((i) => <p key={i} className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn-text">◆ {i}</p>)}
      {c.strengths.map((i) => <p key={i} className="rounded-lg bg-good-soft px-3 py-2 text-sm text-good-text">▲ {i}</p>)}
      <Facts items={[['Spend', lakh(c.spend)], ['Planned budget', lakh(c.budget_inr)], ['Identified', num(c.identified)], ['Registered', num(c.registered)], ['Confirmed', num(c.confirmed)],
        ['Cancelled', num(c.cancelled)], [pre ? 'Expected visitors' : 'Visitors', num(c.expected_visitors)], ['Show-up', pct(c.show_up_rate)], ['₹ / registration', inr(c.cost_per_registration)],
        ['₹ / visitor', inr(c.cost_per_visitor)], ['Intent rate', pct(c.intent_rate)], ['Cancel rate', pct(c.cancel_rate, 1)], ['Gate failures', num(c.gate_failures)],
        ['Regs / day (recent)', num(c.regs_per_day_recent, 1)], ['Impressions', num(c.impressions)], ['CTR', pct(c.ctr, 2)], ['Projected visitors', num(c.projected_visitors)], ['Projected spend', lakh(c.projected_spend)]]} />
      <Section title="Formulas">
        <Formulas items={[
          { name: 'Cost per visitor', formula: `spend ${inr(c.spend)} ÷ ${pre ? 'expected' : 'verified'} visitors ${num(c.expected_visitors)}${pre ? ` (confirmed ${num(c.confirmed)} × ${pct(cm.data.assumed_show_up_rate)})` : ''}`, result: inr(c.cost_per_visitor) },
          { name: 'vs target', formula: `${inr(c.cost_per_visitor)} ÷ target ${inr(cm.data.target_cost_per_visitor)} (budget ÷ visitor goal)`, result: `${c.cpv_vs_target ?? '–'}×` },
          { name: 'Show-up', formula: `visitors ${num(c.visitors)} ÷ confirmed at event start ${num(c.confirmed_at_event_start)}`, result: pct(c.show_up_rate) },
          { name: 'Intent rate', formula: `registrants with a brochure download or question ${num(c.intent_people)} ÷ registered ${num(c.registered)}`, result: pct(c.intent_rate) },
          { name: 'Saturation', formula: `recent ₹/registration ${inr(c.recent_cost_per_registration)} ÷ lifetime ${inr(c.cost_per_registration)}`, result: `${c.saturation_index ?? '–'}×` },
        ]} />
      </Section>
      <Section title="Sources"><Sources items={['daily_marketing (spend, impressions, clicks)', 'people.first_campaign_id (identified)', 'registrations + registration_history (status at the date)',
        'checkins (admitted AND verified, distinct people)', 'interactions (brochure_download, event_question_submitted)', 'settings (thresholds, assumptions)']} /></Section>
      <Button size="sm" variant="ghost" onClick={() => app.openChat(`Diagnose ${c.campaign_name}: what is driving its performance, and should we scale, fix or stop it? Quantify the options.`)}><Sparkles className="h-4 w-4" />Ask the analyst</Button>
      <div role="tablist" aria-label="Campaign sections" className="flex flex-wrap gap-1 rounded-lg bg-surface-2 p-1">
        {(['trend', 'edit', 'spend', 'tasks'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cx('min-h-11 flex-1 rounded-md px-3 text-sm font-semibold', tab === t ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>
            {{ trend: 'Weekly trend', edit: 'Edit', spend: 'Spend log', tasks: 'Tasks' }[t]}
          </button>
        ))}
      </div>
      <div role="tabpanel">
        {tab === 'trend' && (series.data ? <div className="space-y-4"><MiniBars data={weekly} k="Registrations" color={color} fmt={num} /><MiniBars data={weekly} k="Spend" color={app.colors.series[0]} fmt={(v) => lakh(v)} /></div> : <Loading />)}
        {tab === 'edit' && <EditCampaign c={c} />}
        {tab === 'spend' && <SpendLog campaignId={id} />}
        {tab === 'tasks' && <CampaignTasks c={c} />}
      </div>
    </div>
  );
}

function MiniBars({ data, k, color, fmt }: { data: any[]; k: string; color: string; fmt: (v: number) => string }) {
  const { colors: c } = useApp();
  const title = k === 'Spend' ? 'Net spend per week' : 'Registrations per week';
  return (
    <ChartFrame summary={`${title}: ${data.map((d) => `week of ${dmy(d.week)} ${fmt(d[k])}`).join(', ')}.`} columns={['Week of', k]} rows={data.map((d) => [dmy(d.week), fmt(d[k])])}
                className="rounded-lg bg-surface p-3 ring-1 ring-line">
      <p className="mb-2 text-sm font-semibold">{title}</p>
      <div className="h-40">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={c.grid} vertical={false} />
            <XAxis dataKey="week" tickFormatter={dmy} tick={{ fontSize: 10, fill: c.axis }} stroke={c.axis} minTickGap={50} />
            <YAxis tick={{ fontSize: 10, fill: c.axis }} tickFormatter={fmt} width={64} stroke={c.axis} />
            <Tooltip contentStyle={{ background: c.surface, borderColor: c.grid, color: c.ink }} labelFormatter={(d) => `Week of ${dmy(String(d))}`} formatter={(v: any) => [fmt(v), k]} cursor={{ fill: c.grid }} />
            <Bar isAnimationActive={!reducedMotion()} dataKey={k} fill={color} radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}

function EditCampaign({ c }: { c: CampaignMetric }) {
  const { refresh, toast } = useApp();
  const team = useLoad(() => db.team(), []);
  const [f, setF] = useState({ status: c.status, budget_inr: String(c.budget_inr ?? ''), owner_name: c.owner_name ?? '', campaign_name: c.campaign_name });
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await db.updateCampaign(c.campaign_id, { status: f.status, budget_inr: f.budget_inr === '' ? null : Math.round(Number(f.budget_inr)), owner_name: f.owner_name || null, campaign_name: f.campaign_name, ...(notes ? { notes } : {}) });
      toast('Campaign saved. Analytics updated.'); refresh();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-3 rounded-lg bg-surface p-4 ring-1 ring-line">
      <div className="grid gap-3 @md:grid-cols-2">
        <Field label="Name"><Input value={f.campaign_name} onChange={(e) => setF({ ...f, campaign_name: e.target.value })} /></Field>
        <Field label="Status" hint="Paused or stopped campaigns get no projected future registrations or spend."><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{['planned', 'active', 'paused', 'stopped'].map((s) => <option key={s}>{s}</option>)}</Select></Field>
        <Field label="Planned budget (₹)" hint="Simulated allocation; the source data has only a total budget."><Input type="number" min={0} step={1000} value={f.budget_inr} onChange={(e) => setF({ ...f, budget_inr: e.target.value })} /></Field>
        <Field label="Owner"><Select value={f.owner_name} onChange={(e) => setF({ ...f, owner_name: e.target.value })}><option value="">–</option>{[...new Set([...(team.data ?? []).map((t) => t.owner_name), f.owner_name].filter(Boolean))].map((o) => <option key={o}>{o}</option>)}</Select></Field>
      </div>
      <Field label="Notes"><Textarea rows={2} placeholder="Add a note (replaces the current note)" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <div className="flex justify-end"><Button variant="primary" disabled={busy} onClick={save}><Save className="h-4 w-4" />Save changes</Button></div>
    </div>
  );
}

function SpendLog({ campaignId }: { campaignId: string }) {
  const { asOf, refresh, toast } = useApp();
  const rows = useLoad(() => db.daily(campaignId), [campaignId]);
  const [f, setF] = useState({ activity_date: asOf, marketing_spend_inr: '', impressions: '', clicks: '', registration_starts: '' });
  const [edit, setEdit] = useState<Record<string, string>>({});
  const add = async () => {
    try {
      await db.addDaily({ activity_id: `APP-${campaignId}-${Date.now().toString(36)}`, campaign_id: campaignId, activity_date: f.activity_date, marketing_spend_inr: Math.round(Number(f.marketing_spend_inr || 0)),
        impressions: Number(f.impressions || 0), clicks: Number(f.clicks || 0), landing_page_sessions: 0, registration_starts: Number(f.registration_starts || 0), platform: 'manual entry' });
      toast('Activity added. Analytics updated.'); refresh(); setF({ ...f, marketing_spend_inr: '', impressions: '', clicks: '', registration_starts: '' });
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const saveRow = async (r: DailyRow) => {
    try { await db.updateDaily(r.activity_id, { marketing_spend_inr: Math.round(Number(edit[r.activity_id])) }); setEdit((e) => { const n = { ...e }; delete n[r.activity_id]; return n; }); toast('Spend updated.'); refresh(); }
    catch (e: any) { toast(e.message, 'error'); }
  };
  const del = async (r: DailyRow) => { if (!confirm(`Delete the ${dmy(r.activity_date)} row?`)) return; try { await db.deleteDaily(r.activity_id); toast('Row deleted.'); refresh(); } catch (e: any) { toast(e.message, 'error'); } };
  return (
    <div className="space-y-3">
      <div className="rounded-lg bg-surface p-4 ring-1 ring-line">
        <p className="mb-2 text-sm font-semibold">Log daily activity</p>
        <div className="grid grid-cols-1 gap-2 @sm:grid-cols-2">
          <Field label="Date"><DateField label="Activity date" value={f.activity_date} onChange={(v) => setF({ ...f, activity_date: v })} /></Field>
          <Field label="Net spend ₹"><Input type="number" value={f.marketing_spend_inr} onChange={(e) => setF({ ...f, marketing_spend_inr: e.target.value })} placeholder="negative = credit" /></Field>
          <Field label="Impressions"><Input type="number" value={f.impressions} onChange={(e) => setF({ ...f, impressions: e.target.value })} /></Field>
          <Field label="Clicks"><Input type="number" value={f.clicks} onChange={(e) => setF({ ...f, clicks: e.target.value })} /></Field>
          <Field label="Registration starts"><Input type="number" value={f.registration_starts} onChange={(e) => setF({ ...f, registration_starts: e.target.value })} /></Field>
        </div>
        <div className="mt-3 flex justify-end"><Button variant="primary" onClick={add} disabled={!f.activity_date}><Plus className="h-4 w-4" />Add row</Button></div>
      </div>
      {rows.data ? (
        <div className="max-h-96 overflow-y-auto rounded-lg bg-surface ring-1 ring-line">
          <table className="w-full">
            <thead className="sticky top-0 bg-surface-2"><tr><Th>Date</Th><Th right>Spend</Th><Th right className="hidden @sm:table-cell">Reg. starts</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody className="divide-y divide-line">
              {rows.data.map((r) => (
                <tr key={r.activity_id} className={r.activity_date > asOf ? 'text-muted' : ''}>
                  <Td><span className="num">{dmy(r.activity_date)}</span>{r.source === 'app' && <span className="block text-xs text-muted">manual</span>}</Td>
                  <Td right>{edit[r.activity_id] !== undefined
                    ? <span className="inline-flex flex-wrap justify-end gap-1"><Input aria-label="Spend" className="!w-24" type="number" value={edit[r.activity_id]} onChange={(e) => setEdit({ ...edit, [r.activity_id]: e.target.value })} /><Button size="sm" onClick={() => saveRow(r)}>Save</Button></span>
                    : <button className="min-h-11 underline decoration-dotted underline-offset-4" aria-label={`Edit spend for ${dmy(r.activity_date)}`} onClick={() => setEdit({ ...edit, [r.activity_id]: String(r.marketing_spend_inr) })}>{inr(r.marketing_spend_inr)}</button>}</Td>
                  <Td right className="hidden @sm:table-cell">{num(r.registration_starts)}</Td>
                  <Td><button aria-label={`Delete the ${dmy(r.activity_date)} row`} onClick={() => del(r)} className="grid min-h-11 min-w-11 place-items-center rounded-lg text-muted hover:bg-hover hover:text-bad-text"><Trash2 className="h-4 w-4" /></button></Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>) : <Loading />}
      <p className="text-xs text-muted">Greyed rows are after the selected date and not counted in this snapshot.</p>
    </div>
  );
}

function CampaignTasks({ c }: { c: CampaignMetric }) {
  const tasks = useLoad(() => db.tasks().then((t) => t.filter((x) => x.campaign_id === c.campaign_id)), [c.campaign_id]);
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-2">
      <div className="flex justify-end"><Button size="sm" onClick={() => setAdding(true)}><Plus className="h-4 w-4" />Add task</Button></div>
      {(tasks.data ?? []).length === 0 && <p className="text-sm text-muted">No tasks linked to this campaign.</p>}
      {(tasks.data ?? []).map((t) => (
        <div key={t.task_id} className="rounded-lg bg-surface p-3 ring-1 ring-line">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{t.title}</p><span className="text-xs text-muted">{t.status.replace('_', ' ')}</span></div>
          <p className="text-xs text-muted">{t.owner_name ?? 'Unassigned'} · due {dmy(t.due_date)}{t.created_by === 'ai' ? ' · created by AI' : ''}</p>
        </div>
      ))}
      <Modal open={adding} onClose={() => setAdding(false)} title={`New task for ${c.campaign_name}`}><TaskForm initial={{ campaign_id: c.campaign_id, owner_name: c.owner_name }} onDone={() => setAdding(false)} /></Modal>
    </div>
  );
}

function NewCampaign({ open, onClose, existing }: { open: boolean; onClose: () => void; existing: string[] }) {
  const { refresh, toast, asOf } = useApp();
  const team = useLoad(() => db.team(), []);
  const nextId = () => { let n = existing.length + 1; while (existing.includes(`C${String(n).padStart(2, '0')}`)) n++; return `C${String(n).padStart(2, '0')}`; };
  const [f, setF] = useState({ campaign_name: '', channel: '', owner_name: '', budget_inr: '', target_audience: '', objective: '', planned_start_at: asOf, planned_end_at: '2025-04-13', status: 'planned' });
  const save = async () => {
    try {
      const owner = (team.data ?? []).find((t) => t.owner_name === f.owner_name);
      await db.createCampaign({ campaign_id: nextId(), campaign_name: f.campaign_name, channel: f.channel || null, owner_name: f.owner_name || null, owner_id: owner?.owner_id ?? null,
        budget_inr: f.budget_inr ? Math.round(Number(f.budget_inr)) : null, target_audience: f.target_audience || null, objective: f.objective || null,
        planned_start_at: `${f.planned_start_at}T09:00:00+05:30`, planned_end_at: `${f.planned_end_at}T20:00:00+05:30`, status: f.status });
      toast('Campaign created.'); refresh(); onClose();
    } catch (e: any) { toast(e.message, 'error'); }
  };
  return (
    <Modal open={open} onClose={onClose} title="New campaign" wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><Input value={f.campaign_name} onChange={(e) => setF({ ...f, campaign_name: e.target.value })} placeholder="e.g. Hostel Group Passes" /></Field>
        <Field label="Channel"><Input value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value })} placeholder="e.g. community" /></Field>
        <Field label="Owner"><Select value={f.owner_name} onChange={(e) => setF({ ...f, owner_name: e.target.value })}><option value="">–</option>{(team.data ?? []).map((t) => <option key={t.owner_id}>{t.owner_name}</option>)}</Select></Field>
        <Field label="Planned budget (₹)"><Input type="number" value={f.budget_inr} onChange={(e) => setF({ ...f, budget_inr: e.target.value })} /></Field>
        <Field label="Planned start"><DateField label="Planned start" value={f.planned_start_at} onChange={(v) => setF({ ...f, planned_start_at: v })} /></Field>
        <Field label="Planned end"><DateField label="Planned end" value={f.planned_end_at} onChange={(v) => setF({ ...f, planned_end_at: v })} /></Field>
        <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{['planned', 'active', 'paused'].map((s) => <option key={s}>{s}</option>)}</Select></Field>
        <div className="hidden sm:block" />
        <Field label="Target audience"><Textarea rows={2} value={f.target_audience} onChange={(e) => setF({ ...f, target_audience: e.target.value })} /></Field>
        <Field label="Objective"><Textarea rows={2} value={f.objective} onChange={(e) => setF({ ...f, objective: e.target.value })} /></Field>
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-2"><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!f.campaign_name.trim()} onClick={save}>Create campaign</Button></div>
    </Modal>
  );
}
