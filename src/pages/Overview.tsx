import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Sparkles, ArrowRight } from 'lucide-react';
import { metrics, type Overview as OV, type CampaignMetrics, type SeriesRow } from '../lib/api';
import { inr, lakh, num, pct, dmy, niceTicks, signed } from '../lib/format';
import { useApp, useLoad } from '../state';
import { reducedMotion } from '../theme/theme';
import { Card, ErrorBox, Loading, ProgressBar, SignalBadge, Note, Button, navKeys, itemProps } from '../components/ui';
import ChartFrame from '../components/ChartFrame';
import { Facts, Formulas, Section, Sources } from '../components/DetailCard';
import { openCampaign } from './Campaigns';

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
      <Headline o={o} cm={cm.data} onAsk={() => openChat(pre ? 'Are we on track to hit the visitor goal? What is the biggest risk and what should we do this week?' : 'Why did we miss or hit the visitor goal, and what should we change next year?')} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" onKeyDown={navKeys}>
        <Kpi o={o} label="Verified external visitors" value={o.actuals.verified_external_visitors} goal={t.unique_external_visitors_goal} projected={o.projection.verified_visitors}
             foot={pre ? `Projection assumes ${pct(o.assumptions.assumed_show_up_rate)} show-up + ${num(o.assumptions.expected_walk_ins)} walk-ins` : `incl. ${num(o.actuals.walk_in_visitors)} walk-ins`}
             formula="Distinct external people with an admitted AND verified check-in on or before the date" sources={[SRC.chk, SRC.people, SRC.tgt]} />
        <Kpi o={o} label="Registered people" value={o.actuals.registered_people} goal={t.registration_goal} projected={o.projection.registered_people}
             foot={`${num(o.actuals.confirmed)} confirmed · ${num(o.actuals.cancelled)} cancelled · ${num(o.actuals.waitlisted)} waitlisted`}
             formula="Distinct external people with a registration created on or before the date" sources={[SRC.reg, SRC.tgt]} />
        <Kpi o={o} label="Identified external people" value={o.actuals.identified_external_people} goal={t.identified_external_people_goal}
             foot="Distinct people known by name across all touchpoints" formula="Distinct external people with first_seen_at on or before the date (walk-ins included)" sources={[SRC.people, SRC.tgt]} />
        <Kpi o={o} label="Marketing spend" value={o.actuals.marketing_spend_inr} goal={t.marketing_budget_inr} projected={o.projection.marketing_spend_inr} money invert
             foot={`Target cost per visitor ${inr(o.target_cost_per_visitor)} (budget ÷ visitor goal)`} formula="Sum of net daily spend with activity_date on or before the date" sources={[SRC.dm, SRC.tgt]} />
      </div>
      <div className="grid gap-5 xl:grid-cols-5">
        <Card className="xl:col-span-2" title="Where people drop out" subtitle={`People funnel, as of ${dmy(asOf)}`}><Funnel o={o} /></Card>
        <Card className="xl:col-span-3" title="Progress vs goals" subtitle="Cumulative distinct people. Dashed horizontal lines are the goals in effect.">
          {series.data ? <ProgressChart rows={series.data} o={o} /> : <Loading />}
        </Card>
      </div>
      <div className="grid gap-5 xl:grid-cols-5">
        <Card className="xl:col-span-3" title="Spend vs budget" subtitle="Cumulative net marketing spend, in lakh">{series.data ? <SpendChart rows={series.data} budget={t.marketing_budget_inr} /> : <Loading />}</Card>
        <Card className="xl:col-span-2" title="Campaign signals" subtitle="Select a campaign for its full card" action={<Button size="sm" variant="ghost" onClick={() => go('decide')}>Decide <ArrowRight className="h-4 w-4" /></Button>}>
          {cm.data ? <SignalList cm={cm.data} /> : <Loading />}
        </Card>
      </div>
    </div>
  );
}

function Headline({ o, cm, onAsk }: { o: OV; cm: CampaignMetrics | null; onAsk: () => void }) {
  const goal = o.targets.unique_external_visitors_goal;
  const v = o.actuals.verified_external_visitors;
  const text = o.phase === 'post_event'
    ? `Event over. ${num(v)} verified external visitors: ${pct(v / goal)} of the ${num(goal)} goal, at ${inr(o.actuals.marketing_spend_inr / Math.max(v, 1))} per visitor against a ${inr(o.target_cost_per_visitor)} target.`
    : o.phase === 'live' ? `Event in progress. ${num(v)} verified visitors so far against a goal of ${num(goal)}.`
    : `${o.days_to_event} days to the event. Projected ${num(o.projection.verified_visitors)} visitors vs a ${num(goal)} goal (${signed(o.projection.visitor_gap_to_goal)}). Registrations run at ${num(o.pace.registrations_per_day, 1)} a day; ${num(o.pace.required_registrations_per_day, 1)} a day are needed.`;
  const stops = cm?.campaigns.filter((c) => c.signal === 'stop').map((c) => c.campaign_name) ?? [];
  const fixes = cm?.campaigns.filter((c) => c.signal === 'fix').map((c) => c.campaign_name) ?? [];
  return (
    <div className="rounded-xl bg-hero p-5 text-on-hero">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-4xl">
          <p className="text-xs font-bold uppercase tracking-wider text-on-hero-2">{o.phase === 'pre_event' ? 'Pre-event' : o.phase === 'live' ? 'Live' : 'Post-event'} · as of {dmy(o.as_of)} · {o.targets.target_version}</p>
          <p className="mt-1.5 text-lg leading-snug">{text}</p>
          {(stops.length > 0 || fixes.length > 0 || o.largest_leak) && (
            <p className="mt-2 text-sm text-on-hero-2">
              {o.largest_leak && (o.phase === 'post_event'
                ? <>Largest leak: <b className="text-on-hero">{o.largest_leak.from} → {o.largest_leak.to}</b> (−{num(o.largest_leak.lost)} people, {pct(1 - o.largest_leak.rate)} lost). </>
                : <>Biggest open gap: <b className="text-on-hero">{num(o.largest_leak.lost)}</b> {o.largest_leak.from.toLowerCase()} not yet {o.largest_leak.to.toLowerCase()}. </>)}
              {stops.length > 0 && <>■ Stop: <b className="text-on-hero">{stops.join(', ')}</b>. </>}
              {fixes.length > 0 && <>◆ Fix: <b className="text-on-hero">{fixes.join(', ')}</b>.</>}
            </p>
          )}
        </div>
        <Button onClick={onAsk} className="!bg-transparent !text-on-hero ring-1 !ring-on-hero-2"><Sparkles className="h-4 w-4" />Ask the analyst</Button>
      </div>
    </div>
  );
}

function Kpi({ o, label, value, goal, projected, foot, money, invert, formula, sources }:
  { o: OV; label: string; value: number; goal: number; projected?: number; foot?: string; money?: boolean; invert?: boolean; formula: string; sources: string[] }) {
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
      <Section title="Formula"><Formulas items={[{ name: label, formula, result: f(value) }, { name: 'Progress', formula: `${f(value)} ÷ ${f(goal)}`, result: pct(ratio) },
        ...(projected !== undefined ? [{ name: pre ? 'Projection' : 'Final', formula: o.projection.basis, result: f(projected) }] : [])]} /></Section>
      <Section title="Sources"><Sources items={sources} /></Section>
      {pre && <Note>Before the event, projected visitors are <b>expected</b>, not actual (assumption: {pct(o.assumptions.assumed_show_up_rate)} show-up).</Note>}
    </> });
  return (
    <div {...itemProps(open, `${label}: ${f(value)} of ${f(goal)}. Open details`)} className="cursor-pointer rounded-xl bg-surface p-4 ring-1 ring-line hover:ring-brand">
      <p className="text-sm font-semibold text-muted">{label}</p>
      <p className="num mt-1 text-[1.875rem] font-semibold leading-none text-ink">{f(value)}</p>
      <p className="mt-1.5 text-sm text-muted">of {f(goal)} {invert ? 'budget' : 'goal'} · <span className="font-semibold text-ink">{pct(ratio)}</span></p>
      <div className="mt-3"><ProgressBar value={ratio} marker={pRatio} tone={tone as any} label={`${label} progress`} /></div>
      {projected !== undefined && (
        <p className="mt-2 text-sm"><span className="text-muted">{pre ? 'Projected' : 'Final'}: </span><span className="font-semibold">{f(projected)}</span>
          <span className={ok ? 'text-good-text' : 'text-bad-text'}> {ok ? '▲' : '▼'} {signed(gap, money ? (x) => lakh(x) : num)}</span></p>
      )}
      {foot && <p className="mt-1 text-xs text-muted">{foot}</p>}
    </div>
  );
}

function Funnel({ o }: { o: OV }) {
  const people = o.funnel.filter((s) => s.kind === 'people');
  const platform = o.funnel.filter((s) => s.kind !== 'people');
  const max = Math.max(...people.map((s) => s.value), 1);
  const post = o.phase === 'post_event';
  return (
    <ChartFrame summary={`People funnel: ${people.map((s) => `${s.stage} ${num(s.value)}`).join(', ')}.`} columns={['Stage', 'People']} rows={people.map((s) => [s.stage, s.value])}>
      <ol className="space-y-3">
        {people.map((s, i) => {
          const prev = people[i - 1];
          const conv = prev ? s.value / Math.max(prev.value, 1) : null;
          const notYet = s.stage === 'Verified visitors' && !post && s.value === 0;
          return (
            <li key={s.stage}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
                <span className="font-semibold text-ink">{s.stage}</span>
                <span><b className="num">{num(s.value)}</b>{conv !== null && !notYet && <span className="text-muted"> · {pct(conv)} of previous · −{num(prev.value - s.value)}</span>}</span>
              </div>
              <div className="mt-1 h-6 rounded bg-surface-2"><div className="h-6 rounded bg-brand" style={{ width: `${(s.value / max) * 100}%`, opacity: 1 - i * 0.12 }} /></div>
              {notYet && <p className="mt-1 text-xs text-muted">The event has not started on this date: no visitors yet.</p>}
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-xs text-muted">Campaign-attributed people only (walk-ins excluded). Anonymous platform events, not people: {platform.map((p) => `${num(p.value)} ${p.stage.toLowerCase()}`).join(' → ')}.</p>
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

function SignalList({ cm }: { cm: CampaignMetrics }) {
  const app = useApp();
  const order = ['stop', 'fix', 'scale', 'keep', 'learning', 'paused', 'stopped', 'not_started'];
  const list = [...cm.campaigns].sort((a, b) => order.indexOf(a.signal) - order.indexOf(b.signal));
  return (
    <ul className="divide-y divide-line" onKeyDown={navKeys}>
      {list.map((c) => (
        <li key={c.campaign_id} {...itemProps(() => openCampaign(app, c, cm), `${c.campaign_name}, ${c.signal}. Open details`)} className="flex min-h-11 cursor-pointer items-start justify-between gap-3 rounded-lg px-1 py-2.5 hover:bg-hover">
          <div className="min-w-0">
            <p className="text-sm font-semibold">{c.campaign_name}</p>
            <p className="text-xs text-muted">{c.issues[0] ?? c.strengths[0] ?? `${inr(c.cost_per_visitor)} per visitor (${c.cpv_basis})`}</p>
          </div>
          <SignalBadge signal={c.signal} small />
        </li>
      ))}
      {cm.phase === 'pre_event' && <li className="pt-3"><Note>Before the event, cost per visitor is <b>expected</b>: confirmed × {pct(cm.assumed_show_up_rate)} assumed show-up.</Note></li>}
    </ul>
  );
}
