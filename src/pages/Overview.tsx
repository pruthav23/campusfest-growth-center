import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Sparkles, ListChecks } from 'lucide-react';
import type React from 'react';
import { metrics, type Overview as OV, type CampaignMetrics, type SeriesRow } from '../lib/api';
import { inr, lakh, num, pct, dmy, niceTicks, signed } from '../lib/format';
import { useApp, useLoad } from '../state';
import { reducedMotion } from '../theme/theme';
import { Card, ErrorBox, Loading, ProgressBar, Note, Button, Takeaway, navKeys, itemProps } from '../components/ui';
import * as I from '../lib/insights';
import { openBrief } from '../components/Brief';
import ChartFrame from '../components/ChartFrame';
import { Facts, Formulas, Section, Sources } from '../components/DetailCard';

const SRC = { people: 'people (person_type = external, first_seen_at)', reg: 'registrations + registration_history (latest status at the date)',
  chk: 'checkins (result = admitted AND verification = verified, distinct people)', dm: 'daily_marketing (net marketing_spend_inr, credits negative)',
  tgt: 'targets (version in effect at the date)' };

export default function Overview({ go }: { go: (page: string) => void }) {
  const { asOf, openChat } = useApp();
  const ov = useLoad(() => metrics.overview(asOf), [asOf]);
  const cm = useLoad(() => metrics.campaigns(asOf), [asOf]);
  const series = useLoad(() => metrics.series(asOf), [asOf]);
  if (ov.error) return <ErrorBox error={ov.error} />;
  if (!ov.data) return <Loading />;
  const o = ov.data, t = o.targets, pre = o.phase === 'pre_event';

  return (
    <div className="space-y-5">
      <Headline o={o} cm={cm.data} go={go} onAsk={() => openChat(pre ? 'Are we on track to hit the visitor goal? What is the biggest risk and what should we do this week?' : 'Why did we miss or hit the visitor goal, and what should we change next year?')} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" onKeyDown={navKeys}>
        <Kpi kind="visitors" o={o} label="Verified visitors" value={o.actuals.verified_external_visitors} goal={t.unique_external_visitors_goal} projected={o.projection.verified_visitors}
             formula="Distinct external people with an admitted AND verified check-in on or before the date" sources={[SRC.chk, SRC.people, SRC.tgt]}
             extra={<p className="text-sm text-ink-2">{pre ? `Projection assumes ${pct(o.assumptions.assumed_show_up_rate)} show-up + ${num(o.assumptions.expected_walk_ins)} walk-ins.` : `Includes ${num(o.actuals.walk_in_visitors)} walk-ins.`}</p>} />
        <Kpi kind="registered" o={o} label="Registered" value={o.actuals.registered_people} goal={t.registration_goal} projected={o.projection.registered_people}
             formula="Distinct external people with a registration created on or before the date" sources={[SRC.reg, SRC.tgt]}
             extra={<Facts items={[['Confirmed', num(o.actuals.confirmed)], ['Cancelled', num(o.actuals.cancelled)], ['Waitlisted', num(o.actuals.waitlisted)], ['Still interested', num(o.actuals.interested)]]} />} />
        <Kpi kind="identified" o={o} label="Identified people" value={o.actuals.identified_external_people} goal={t.identified_external_people_goal}
             formula="Distinct external people with first_seen_at on or before the date (walk-ins included)" sources={[SRC.people, SRC.tgt]} />
        <Kpi kind="spend" o={o} label="Marketing spend" value={o.actuals.marketing_spend_inr} goal={t.marketing_budget_inr} projected={o.projection.marketing_spend_inr} money invert
             formula="Sum of net daily spend with activity_date on or before the date" sources={[SRC.dm, SRC.tgt]}
             extra={series.data ? <Section title="Spend vs budget"><SpendChart rows={series.data} budget={t.marketing_budget_inr} /></Section> : undefined} />
      </div>
      <div className="grid gap-5 xl:grid-cols-5">
        <Card className="xl:col-span-2" title="Where people drop out" takeaway={I.funnel(o)} subtitle={`Distinct campaign-attributed people at each step, as of ${dmy(asOf)}. Walk-ins are excluded. Impressions, clicks and sessions are anonymous platform events, not people, so they are not shown here.`}><Funnel o={o} /></Card>
        <Card className="xl:col-span-3" title="Progress vs goals" takeaway={I.progress(o)} subtitle="Cumulative distinct people: registered (solid), confirmed (long dash), verified visitors (dotted). Horizontal dashed lines are the goals in effect on the selected date.">
          {series.data ? <ProgressChart rows={series.data} o={o} /> : <Loading />}
        </Card>
      </div>
    </div>
  );
}

function Headline({ o, cm, go, onAsk }: { o: OV; cm: CampaignMetrics | null; go: (p: string) => void; onAsk: () => void }) {
  const app = useApp();
  const goal = o.targets.unique_external_visitors_goal;
  const pre = o.phase === 'pre_event';
  const v = pre ? o.projection.verified_visitors : o.actuals.verified_external_visitors;
  const count = (k: string) => cm?.campaigns.filter((c) => c.signal === k).length ?? 0;
  const chips = [['stop', '■', 'Stop'], ['fix', '◆', 'Fix'], ['scale', '▲', 'Scale']].filter(([k]) => count(k) > 0);
  return (
    <div className="overflow-hidden rounded-xl bg-hero text-on-hero">
    <div className="flex flex-wrap items-end justify-between gap-4 p-5">
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-wider text-on-hero-2">{pre ? `Projected · ${o.days_to_event} days to go` : o.phase === 'live' ? 'Live' : 'Final'} · as of {dmy(o.as_of)}</p>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-3"><span className="num text-[2.75rem] font-semibold leading-none">{num(v)}</span>
          <span className="text-lg">of {num(goal)} verified visitors <span className="text-on-hero-2">· {pct(v / goal)}</span></span></p>
        {chips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map(([k, icon, label]) => (
              <button key={k} onClick={() => go('decide')} className="min-h-11 rounded-full px-4 text-sm font-semibold ring-1 ring-on-hero-2 hover:bg-white/10">
                <span aria-hidden>{icon}</span> {count(k)} {label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {cm && <Button variant="primary" onClick={() => openBrief(app, o, cm)}><ListChecks className="h-4 w-4" />Brief me</Button>}
        <Button onClick={onAsk} className="!bg-transparent !text-on-hero ring-1 !ring-on-hero-2"><Sparkles className="h-4 w-4" />Ask the analyst</Button>
      </div>
    </div>
    <Takeaway className="text-base">{I.hero(o, cm)}</Takeaway>
    </div>
  );
}

function Kpi({ kind, o, label, value, goal, projected, money, invert, formula, sources, extra }:
  { kind: 'visitors' | 'registered' | 'identified' | 'spend'; o: OV; label: string; value: number; goal: number; projected?: number; money?: boolean; invert?: boolean; formula: string; sources: string[]; extra?: React.ReactNode }) {
  const { openDetail } = useApp();
  const f = (x: number) => (money ? lakh(x) : num(x));
  const ratio = goal ? value / goal : 0;
  const pRatio = goal && projected !== undefined ? projected / goal : undefined;
  const r = pRatio ?? ratio;
  const tone = invert ? (r > 1 ? 'bad' : 'brand') : r >= 1 ? 'good' : r >= 0.9 ? 'warn' : 'bad';
  const gap = projected !== undefined ? projected - goal : value - goal;
  const ok = invert ? gap <= 0 : gap >= 0;
  const pre = o.phase === 'pre_event';
  const open = () => openDetail({
    key: `kpi-${label}`, title: label, subtitle: `As of ${dmy(o.as_of)} · ${o.targets.target_version}`,
    body: <>
      <Facts items={[['Actual', f(value)], [invert ? 'Budget' : 'Goal', f(goal)], ['Progress', pct(ratio)], ...(projected !== undefined ? [[pre ? 'Projected' : 'Final', f(projected)] as [string, string], ['Gap to goal', `${ok ? '▲' : '▼'} ${signed(gap, money ? (x) => lakh(x) : num)}`] as [string, string]] : [])]} />
      {extra}
      <Section title="Formula"><Formulas items={[{ name: label, formula, result: f(value) }, { name: 'Progress', formula: `${f(value)} ÷ ${f(goal)}`, result: pct(ratio) },
        ...(projected !== undefined ? [{ name: pre ? 'Projection' : 'Final', formula: o.projection.basis, result: f(projected) }] : [])]} /></Section>
      <Section title="Sources"><Sources items={sources} /></Section>
      {pre && <Note>Before the event, projected visitors are <b>expected</b>, not actual (assumption: {pct(o.assumptions.assumed_show_up_rate)} show-up).</Note>}
    </> });
  return (
    <div {...itemProps(open, `${label}: ${f(value)} of ${f(goal)}. ${I.kpi(kind, o)}. Open details`)} className="flex cursor-pointer flex-col overflow-hidden rounded-xl bg-surface ring-1 ring-line hover:ring-brand">
      <div className="flex-1 p-4">
      <p className="text-sm font-semibold text-muted">{label}</p>
      <p className="num mt-1 text-[1.875rem] font-semibold leading-none text-ink">{f(value)}</p>
      <div className="mt-3"><ProgressBar value={ratio} marker={pRatio} tone={tone as any} label={`${label} progress`} /></div>
      <p className="mt-2 text-sm text-muted">{pct(ratio)} of {f(goal)} <span className={ok ? 'text-good-text' : 'text-bad-text'}>{ok ? '▲' : '▼'}</span></p>
      </div>
      <Takeaway className="!py-2 text-sm">{I.kpi(kind, o)}</Takeaway>
    </div>
  );
}

function Funnel({ o }: { o: OV }) {
  const people = o.funnel.filter((x) => x.kind === 'people');
  const max = Math.max(...people.map((x) => x.value), 1);
  const post = o.phase === 'post_event';
  return (
    <ChartFrame summary={`People funnel: ${people.map((x) => `${x.stage} ${num(x.value)}`).join(', ')}.`} columns={['Stage', 'People']} rows={people.map((x) => [x.stage, x.value])}>
      <ol className="space-y-3">
        {people.map((x, i) => {
          const prev = people[i - 1];
          const conv = prev ? x.value / Math.max(prev.value, 1) : null;
          const notYet = x.stage === 'Verified visitors' && !post && x.value === 0;
          return (
            <li key={x.stage}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-semibold text-ink">{x.stage}</span>
                <span><b className="num">{notYet ? '–' : num(x.value)}</b>{conv !== null && !notYet && <span className="text-muted"> · {pct(conv)}</span>}</span>
              </div>
              <div className="mt-1 h-5 rounded bg-surface-2"><div className="h-5 rounded bg-brand" style={{ width: `${(x.value / max) * 100}%`, opacity: 1 - i * 0.12 }} /></div>
            </li>
          );
        })}
      </ol>
    </ChartFrame>
  );
}

const axisTick = (fill: string) => ({ fontSize: 11, fill, fontFamily: 'Martian Mono Variable, monospace' });

function ProgressChart({ rows, o }: { rows: SeriesRow[]; o: OV }) {
  const { colors: c } = useApp();
  const data = rows.map((r) => ({ day: r.day, Registered: Number(r.cum_registrations), Confirmed: Number(r.cum_confirmed), Visitors: Number(r.cum_visitors) }));
  const ticks = niceTicks(Math.max(o.targets.registration_goal, o.targets.unique_external_visitors_goal, ...data.map((d) => d.Registered)) * 1.05);
  const last = data[data.length - 1];
  const weekly = data.filter((_, i) => i % 7 === 6 || i === data.length - 1);
  return (
    <ChartFrame summary={`Cumulative people to ${dmy(last?.day)}: ${num(last?.Registered)} registered (goal ${num(o.targets.registration_goal)}), ${num(last?.Confirmed)} confirmed, ${num(last?.Visitors)} verified visitors (goal ${num(o.targets.unique_external_visitors_goal)}).`}
                columns={['Date', 'Registered', 'Confirmed', 'Visitors']} rows={weekly.map((d) => [dmy(d.day), d.Registered, d.Confirmed, d.Visitors])}>
      <div className="h-72">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={c.grid} vertical={false} />
            <XAxis dataKey="day" tickFormatter={dmy} tick={axisTick(c.axis)} minTickGap={70} stroke={c.axis} />
            <YAxis tick={axisTick(c.axis)} tickFormatter={(v) => num(v)} stroke={c.axis} width={52} domain={[0, ticks[ticks.length - 1]]} ticks={ticks} />
            <Tooltip contentStyle={{ background: c.surface, borderColor: c.grid, color: c.ink }} labelFormatter={(d) => dmy(String(d))} formatter={(v: any, n: any) => [num(v), n]} />
            <Legend iconType="plainline" wrapperStyle={{ fontSize: 13, color: c.ink }} />
            <ReferenceLine y={o.targets.registration_goal} stroke={c.series[0]} strokeDasharray="6 4" label={{ value: `Registration goal ${num(o.targets.registration_goal)}`, position: 'insideTopLeft', fontSize: 11, fill: c.axis }} />
            <ReferenceLine y={o.targets.unique_external_visitors_goal} stroke={c.series[2]} strokeDasharray="6 4" label={{ value: `Visitor goal ${num(o.targets.unique_external_visitors_goal)}`, position: 'insideBottomLeft', fontSize: 11, fill: c.axis }} />
            <Line isAnimationActive={!reducedMotion()} type="monotone" dataKey="Registered" stroke={c.series[0]} strokeWidth={2.5} dot={false} />
            <Line isAnimationActive={!reducedMotion()} type="monotone" dataKey="Confirmed" stroke={c.series[1]} strokeWidth={2.5} strokeDasharray="8 3" dot={false} />
            <Line isAnimationActive={!reducedMotion()} type="stepAfter" dataKey="Visitors" stroke={c.series[2]} strokeWidth={2.5} strokeDasharray="2 3" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}

function SpendChart({ rows, budget }: { rows: SeriesRow[]; budget: number }) {
  const { colors: c } = useApp();
  const data = rows.map((r) => ({ day: r.day, Spend: Number(r.cum_spend) }));
  const ticks = niceTicks(Math.max(budget, ...data.map((d) => d.Spend)) * 1.05, 6);
  const last = data[data.length - 1];
  return (
    <ChartFrame summary={`Cumulative spend ${lakh(last?.Spend)} by ${dmy(last?.day)} against a ${lakh(budget)} budget.`} columns={['Date', 'Cumulative spend']}
                rows={data.filter((_, i) => i % 7 === 6 || i === data.length - 1).map((d) => [dmy(d.day), lakh(d.Spend)])}>
      <div className="h-60">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={c.grid} vertical={false} />
            <XAxis dataKey="day" tickFormatter={dmy} tick={axisTick(c.axis)} minTickGap={70} stroke={c.axis} />
            <YAxis tick={axisTick(c.axis)} tickFormatter={(v) => lakh(v)} stroke={c.axis} width={72} domain={[0, ticks[ticks.length - 1]]} ticks={ticks} />
            <Tooltip contentStyle={{ background: c.surface, borderColor: c.grid, color: c.ink }} labelFormatter={(d) => dmy(String(d))} formatter={(v: any) => [lakh(v), 'Cumulative spend']} />
            <ReferenceLine y={budget} stroke={c.bad} strokeDasharray="6 4" label={{ value: `Budget ${lakh(budget)}`, position: 'insideTopLeft', fontSize: 11, fill: c.axis }} />
            <Line isAnimationActive={!reducedMotion()} type="stepAfter" dataKey="Spend" stroke={c.series[0]} strokeWidth={2.5} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}
