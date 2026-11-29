// Plain-language "so what" lines, computed from the same metrics the dashboard shows.
// Every sentence is derived from live data, so it changes with the as-of date and with edits.
import type { CampaignMetric, CampaignMetrics, Overview, Task } from './api';
import { inr, money, num, pct, dmy } from './format';

const names = (cs: CampaignMetric[]) => cs.map((c) => c.campaign_name).join(cs.length > 2 ? ', ' : ' and ');
const by = (cm: CampaignMetrics, s: string) => cm.campaigns.filter((c) => c.signal === s);
const noShows = (cm: CampaignMetrics) => cm.campaigns.reduce((a, c) => a + Math.max(0, c.confirmed_at_event_start - c.visitors), 0);

export function hero(o: Overview, cm: CampaignMetrics | null): string {
  const goal = o.targets.unique_external_visitors_goal;
  if (o.phase === 'post_event') {
    const gap = goal - o.actuals.verified_external_visitors;
    if (gap <= 0) return `Goal beaten by ${num(-gap)} visitors. Do more of what was cheapest per visitor next year.`;
    return cm ? `We fell ${num(gap)} visitors short. The main reason: ${num(noShows(cm))} people confirmed but never came.` : `We fell ${num(gap)} visitors short.`;
  }
  if (o.phase === 'live') return `The event is on: ${num(o.actuals.verified_external_visitors)} visitors so far. Watch the gate for failed check-ins.`;
  const gap = o.projection.visitor_gap_to_goal;
  return gap >= 0 ? `On track to beat the goal by ~${num(gap)} visitors. Keep the cheapest campaigns running.`
    : `At this pace we end ~${num(-gap)} visitors short. We need ${num(o.pace.required_registrations_per_day, 1)} sign-ups a day; we're getting ${num(o.pace.registrations_per_day, 1)}.`;
}

export function kpi(kind: 'visitors' | 'registered' | 'identified' | 'spend', o: Overview): string {
  const t = o.targets, a = o.actuals, pre = o.phase === 'pre_event';
  if (kind === 'spend') { const left = t.marketing_budget_inr - a.marketing_spend_inr; return left >= 0 ? `${money(left)} still unspent` : `Over budget by ${money(-left)}`; }
  const [v, g] = kind === 'visitors' ? [pre ? o.projection.verified_visitors : a.verified_external_visitors, t.unique_external_visitors_goal]
    : kind === 'registered' ? [a.registered_people, t.registration_goal] : [a.identified_external_people, t.identified_external_people_goal];
  if (v >= g) return 'Goal reached';
  return kind === 'visitors' && pre ? `Heading ${num(g - v)} short` : `${num(g - v)} short of the goal`;
}

export function funnel(o: Overview): string {
  const s = o.funnel.filter((x) => x.kind === 'people');
  const phrase: Record<string, string> = { Registered: 'showed interest but never registered', Confirmed: 'registered but didn’t confirm', 'Verified visitors': 'confirmed but never came' };
  let best = { lost: -1, to: '' };
  for (let i = 1; i < s.length; i++) {
    if (s[i].stage === 'Verified visitors' && o.phase !== 'post_event') continue;
    const lost = s[i - 1].value - s[i].value;
    if (lost > best.lost) best = { lost, to: s[i].stage };
  }
  return best.lost > 0 ? `Biggest drop: ${num(best.lost)} people ${phrase[best.to] ?? 'dropped out'}.` : 'No drop-off yet.';
}

export function progress(o: Overview): string {
  const reg = o.actuals.registered_people, goal = o.targets.registration_goal;
  if (o.phase === 'pre_event' && o.pace.required_registrations_per_day !== null)
    return `We need ${num(o.pace.required_registrations_per_day, 1)} sign-ups a day to hit ${num(goal)}. Right now it’s ${num(o.pace.registrations_per_day, 1)} a day.`;
  return reg >= goal ? `Sign-ups beat the goal (${num(reg)} of ${num(goal)}).` : `Sign-ups ended at ${num(reg)}, ${num(goal - reg)} short of ${num(goal)}.`;
}

export function table(cm: CampaignMetrics): string {
  const stops = by(cm, 'stop'), fixes = by(cm, 'fix');
  const spend = cm.campaigns.reduce((a, c) => a + Number(c.spend), 0) || 1;
  const vis = cm.campaigns.reduce((a, c) => a + Number(c.expected_visitors), 0) || 1;
  if (stops.length) {
    const sp = stops.reduce((a, c) => a + Number(c.spend), 0) / spend, v = stops.reduce((a, c) => a + Number(c.expected_visitors), 0) / vis;
    return `${names(stops)} take ${pct(sp)} of the money but bring only ${pct(v)} of visitors.`;
  }
  if (fixes.length) return `${names(fixes)} need fixing before getting more money.`;
  return 'Every campaign is close to or below the target cost per visitor.';
}

export function cpv(cm: CampaignMetrics): string {
  const r = cm.campaigns.filter((c) => c.cost_per_visitor !== null).sort((a, b) => Number(a.cost_per_visitor) - Number(b.cost_per_visitor));
  if (r.length < 2) return 'Not enough campaigns with visitors to compare yet.';
  const lo = r[0], hi = r[r.length - 1];
  return `Cheapest: ${lo.campaign_name} at ${inr(lo.cost_per_visitor)} a visitor, ${(Number(hi.cost_per_visitor) / Number(lo.cost_per_visitor)).toFixed(1)}× cheaper than ${hi.campaign_name} (${inr(hi.cost_per_visitor)}).`;
}

export function leaks(cm: CampaignMetrics): string {
  if (cm.phase === 'post_event') {
    const w = [...cm.campaigns].sort((a, b) => (b.confirmed_at_event_start - b.visitors) - (a.confirmed_at_event_start - a.visitors))[0];
    return `${w.campaign_name} lost the most: ${num(w.confirmed_at_event_start - w.visitors)} confirmed people never came.`;
  }
  const w = [...cm.campaigns].sort((a, b) => (b.identified - b.registered) - (a.identified - a.registered))[0];
  return `${w.campaign_name}: ${num(w.identified - w.registered)} interested people haven’t registered yet. Follow up with them.`;
}

export function signals(cm: CampaignMetrics): string {
  const stops = by(cm, 'stop'), scales = by(cm, 'scale'), fixes = by(cm, 'fix');
  if (stops.length && scales.length) return `Move money from ${names(stops)} to ${names(scales.slice(0, 2))}.`;
  if (stops.length) return `Cut ${names(stops)}: each visitor costs more than twice what we can afford.`;
  if (fixes.length) return `Fix ${names(fixes)} before adding money anywhere.`;
  return 'No campaign needs action right now.';
}

export function budget(cm: CampaignMetrics): string {
  const b = cm.campaigns.reduce((a, c) => a + Number(c.budget_inr ?? 0), 0), s = cm.campaigns.reduce((a, c) => a + Number(c.spend), 0);
  const stopLeft = by(cm, 'stop').reduce((a, c) => a + Math.max(0, Number(c.budget_inr ?? 0) - Number(c.spend)), 0);
  const base = `${money(Math.max(0, b - s))} of ${money(b)} is still unspent`;
  return stopLeft > 0 && cm.phase !== 'post_event' ? `${base}; ${money(stopLeft)} of it sits in Stop campaigns. Move it.` : `${base}.`;
}

export function campaign(c: CampaignMetric): string {
  switch (c.signal) {
    case 'stop': return `Stop: each visitor costs ${inr(c.cost_per_visitor)}, ${c.cpv_vs_target}× what we can afford.`;
    case 'fix': return `Fix first: ${c.issues[0] ?? 'a health check failed'}.`;
    case 'scale': return `Scale up: each visitor costs only ${inr(c.cost_per_visitor)} (${c.cpv_vs_target}× the target).`;
    case 'keep': return `Keep going: on target at ${inr(c.cost_per_visitor)} a visitor.`;
    case 'learning': return 'Too early to judge: fewer than 30 sign-ups so far.';
    default: return `This campaign is ${c.signal.replace('_', ' ')}.`;
  }
}

export function tasks(ts: Task[], asOf: string): string {
  const open = ts.filter((t) => t.status !== 'done');
  const late = open.filter((t) => t.due_date && t.due_date < asOf).sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)));
  if (late.length) return `${late.length} task${late.length > 1 ? 's are' : ' is'} overdue. Start with “${late[0].title}” (${late[0].owner_name ?? 'no owner'}, due ${dmy(late[0].due_date)}).`;
  const next = open.filter((t) => t.due_date).sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))[0];
  return next ? `Nothing overdue. Next up: “${next.title}”, due ${dmy(next.due_date)}.` : 'Nothing open. Add the next action from a campaign card or the brief.';
}
