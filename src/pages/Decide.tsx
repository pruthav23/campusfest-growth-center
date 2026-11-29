import { useEffect, useState } from 'react';
import { ArrowRight, Sparkles, Shuffle } from 'lucide-react';
import { db, metrics, type CampaignMetric, type CampaignMetrics } from '../lib/api';
import { campaignColor, inr, lakh, money, num, pct, dmy, signed } from '../lib/format';
import { useApp, useLoad } from '../state';
import { Button, Card, Takeaway, Dot, ErrorBox, Field, Input, Loading, Note, Select, SignalBadge, Td, Th, cx, navKeys, itemProps } from '../components/ui';
import { openCampaign } from './Campaigns';
import * as I from '../lib/insights';
import Backtest from '../components/Backtest';

const COLUMNS = [
  { key: 'scale', blurb: 'Cheap per visitor and healthy. Add budget.' }, { key: 'keep', blurb: 'Near target. Maintain and watch.' },
  { key: 'fix', blurb: 'A specific problem to solve before scaling.' }, { key: 'stop', blurb: 'Too expensive per visitor. Cut or rebuild.' },
];

export default function Decide() {
  const app = useApp();
  const cm = useLoad(() => metrics.campaigns(app.asOf), [app.asOf]);
  if (cm.error) return <ErrorBox error={cm.error} />;
  if (!cm.data) return <Loading />;
  const d = cm.data, ids = d.campaigns.map((c) => c.campaign_id);
  const col = (c: CampaignMetric) => campaignColor(c.campaign_id, ids, app.colors.series, app.colors.other);
  const other = d.campaigns.filter((c) => !COLUMNS.some((k) => k.key === c.signal));
  const sum = (f: (c: CampaignMetric) => number) => d.campaigns.reduce((a, c) => a + f(c), 0);
  return (
    <div className="space-y-5">
      <Card title="Scale, keep, fix or stop" takeaway={I.signals(d)} subtitle={`As of ${dmy(app.asOf)}. Each card shows cost per visitor and its multiple of the target. ▲ Scale: cheap and healthy, add budget. ● Keep: near target. ◆ Fix: a specific problem (low intent, cancellations, gate failures or saturation). ■ Stop: more than 2× the target. Select a campaign for the reasons; thresholds are editable in Data & settings.`}
            action={<Button size="sm" variant="ghost" onClick={() => app.openChat('Given the current signals, how should we reallocate the remaining budget? Simulate the best option and propose it.')}><Sparkles className="h-4 w-4" />Ask for a plan</Button>}>
        <div className="grid gap-3 @2xl:grid-cols-2 @5xl:grid-cols-4">
          {COLUMNS.map((k) => {
            const list = d.campaigns.filter((c) => c.signal === k.key);
            return (
              <section key={k.key} aria-label={k.key} className="min-w-0 rounded-xl bg-surface-2 p-3 ring-1 ring-line">
                <div className="mb-2 flex items-center justify-between"><SignalBadge signal={k.key} /><span className="num text-xs text-muted">{list.length}</span></div>
                <ul className="space-y-2" onKeyDown={navKeys}>
                  {list.map((c) => (
                    <li key={c.campaign_id} {...itemProps(() => openCampaign(app, c, d), `${c.campaign_name}, ${k.key}. Open details`)} className="cursor-pointer rounded-lg bg-surface p-2.5 ring-1 ring-line hover:ring-brand">
                      <div className="flex items-center gap-2"><Dot color={col(c)} /><p className="text-sm font-semibold">{c.campaign_name}</p></div>
                      <p className="num mt-1 text-sm text-ink-2">{inr(c.cost_per_visitor)} · {c.cpv_vs_target ?? '–'}×</p>
                    </li>
                  ))}
                  {!list.length && <li className="text-xs text-muted">None</li>}
                </ul>
              </section>
            );
          })}
        </div>
        {other.length > 0 && <p className="mt-3 text-xs text-muted">Not judged: {other.map((c) => `${c.campaign_name} (${c.signal.replace('_', ' ')})`).join(', ')}</p>}
      </Card>
      <div className="grid gap-5 xl:grid-cols-5">
        <Card className="xl:col-span-3" title="Budget allocation" takeaway={I.budget(d)} subtitle="Planned budget vs spend so far, in lakh. Per-campaign budgets are a simulated allocation (the dataset has only a total). Select a campaign for projected spend, or change budgets with the simulator.">
          <table className="w-full" onKeyDown={navKeys}>
            <thead className="border-y border-line bg-surface-2"><tr><Th>Campaign</Th><Th right>Planned</Th><Th right>Spent</Th></tr></thead>
            <tbody className="divide-y divide-line">
              {d.campaigns.map((c) => (
                <tr key={c.campaign_id} {...itemProps(() => openCampaign(app, c, d), `${c.campaign_name} budget. Open details`)} className="cursor-pointer hover:bg-hover">
                  <Td><div className="flex items-center gap-2"><Dot color={col(c)} />{c.campaign_name}</div></Td>
                  <Td right>{lakh(c.budget_inr)}</Td><Td right>{lakh(c.spend)}</Td>
                </tr>
              ))}
              <tr className="bg-surface-2 font-semibold"><Td>Total</Td><Td right>{lakh(sum((c) => Number(c.budget_inr ?? 0)))}</Td><Td right>{lakh(sum((c) => Number(c.spend)))}</Td></tr>
            </tbody>
          </table>
        </Card>
        <Card className="xl:col-span-2" title="Reallocation simulator" subtitle="What happens to visitors if we move budget?"><Simulator campaigns={d.campaigns} cm={d} /></Card>
      </div>
      <Backtest />
    </div>
  );
}

function Simulator({ campaigns }: { campaigns: CampaignMetric[]; cm: CampaignMetrics }) {
  const { asOf, refresh, toast } = useApp();
  const ranked = [...campaigns].filter((c) => c.cost_per_visitor !== null).sort((a, b) => Number(b.cost_per_visitor) - Number(a.cost_per_visitor));
  const [from, setFrom] = useState(ranked[0]?.campaign_id ?? '');
  const [to, setTo] = useState(ranked[ranked.length - 1]?.campaign_id ?? '');
  const [amount, setAmount] = useState(20000);
  const [res, setRes] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!from || !to || from === to || !(amount > 0)) { setRes(null); return; }
    let alive = true;
    metrics.simulate(asOf, from, to, amount).then((r) => { if (alive) { setRes(r); setErr(r?.error ?? null); } }).catch((e) => alive && setErr(e.message));
    return () => { alive = false; };
  }, [asOf, from, to, amount]);
  const a = campaigns.find((c) => c.campaign_id === from), b = campaigns.find((c) => c.campaign_id === to);
  const apply = async () => {
    if (!a || !b) return;
    const ab = Number(a.budget_inr ?? 0);
    if (amount > ab) { toast(`${a.campaign_name} only has ${lakh(ab)} planned budget.`, 'error'); return; }
    try {
      await db.updateCampaign(a.campaign_id, { budget_inr: ab - amount });
      await db.updateCampaign(b.campaign_id, { budget_inr: Number(b.budget_inr ?? 0) + amount });
      await db.createTask({ title: `Shift ${lakh(amount)} from ${a.campaign_name} to ${b.campaign_name}`, campaign_id: b.campaign_id, owner_name: b.owner_name, due_date: asOf,
        priority: 'high', status: 'todo', created_by: 'user', source_insight: `Simulator (${dmy(asOf)}): net ${signed(res?.net_visitors ?? 0)} visitors.` });
      toast('Budgets updated and a task created.'); refresh();
    } catch (e: any) { toast(e.message, 'error'); }
  };
  if (!ranked.length) return <p className="text-sm text-muted">No campaign has a measurable cost per visitor on this date.</p>;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[9rem] flex-1"><Field label="Move from"><Select value={from} onChange={(e) => setFrom(e.target.value)}>{ranked.map((c) => <option key={c.campaign_id} value={c.campaign_id}>{c.campaign_name}</option>)}</Select></Field></div>
        <ArrowRight aria-hidden className="mb-3.5 h-4 w-4 text-muted" />
        <div className="min-w-[9rem] flex-1"><Field label="Move to"><Select value={to} onChange={(e) => setTo(e.target.value)}>{ranked.map((c) => <option key={c.campaign_id} value={c.campaign_id}>{c.campaign_name}</option>)}</Select></Field></div>
      </div>
      <Field label="Amount (₹)">
        <div className="flex items-center gap-2">
          <input aria-label="Amount slider" type="range" min={1000} max={Math.max(Number(a?.budget_inr ?? 0), 10000)} step={1000} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="min-h-11 w-full min-w-0 accent-brand" />
          <Input type="number" className="!w-28" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        </div>
      </Field>
      {from === to && <Note tone="warn">Pick two different campaigns.</Note>}
      {err && <Note tone="warn">{err}</Note>}
      {res && !res.error && (
        <div role="status" className="rounded-lg bg-brand-soft p-3 text-sm text-ink">
          <p className="num text-2xl font-semibold">{res.net_visitors >= 0 ? '▲' : '▼'} {signed(res.net_visitors)} visitors</p>
          <p className="mt-1 text-ink-2">Projected {num(res.projected_visitors_before)} → <b>{num(res.projected_visitors_after)}</b> (goal {num(res.visitor_goal)})</p>
          <details className="mt-2 text-xs text-muted"><summary className="min-h-11 cursor-pointer content-center font-semibold text-brand-text">How is this calculated?</summary>
            <p className="mb-1">−{num(res.from.visitors_lost)} from {res.from.campaign} ({inr(res.from.cost_per_visitor)} each), +{num(res.to.visitors_gained)} in {res.to.campaign} at {inr(res.to.marginal_cost_per_visitor)} each.</p>
            <ul className="list-disc space-y-0.5 pl-4">{res.assumptions.map((x: string) => <li key={x}>{x}</li>)}</ul></details>
        </div>
      )}
      <Button variant="primary" className="w-full" disabled={!res || !!res?.error || from === to} onClick={apply}><Shuffle className="h-4 w-4" />Apply budget shift + create task</Button>
      {res && !res.error && a && b && <Takeaway className="rounded-lg">{res.net_visitors > 0 ? `Worth it: moving ${money(amount)} from ${a.campaign_name} to ${b.campaign_name} brings about ${signed(res.net_visitors)} visitors.` : `Not worth it: this move loses about ${num(Math.abs(res.net_visitors))} visitors.`}</Takeaway>}
    </div>
  );
}
