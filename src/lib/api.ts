// Browser data layer: Supabase RPCs (metrics) + table CRUD (execution) + dataset import/reset.
import { createClient } from '@supabase/supabase-js';
import { parseWorkbook, LOAD_ORDER, SPECS, type ParseResult } from './importer';

// Settings come from VITE_ build variables (local dev) or, on Vercel, from /api/config at runtime,
// so the deployed site needs no public-prefixed variables. URL is normalised (no /rest/v1, no trailing slash).
const clean = (u?: string) => (u ?? '').trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
export let sb = createClient('http://localhost', 'missing', { auth: { persistSession: false } });
export let configured = false;
export async function initConfig(): Promise<boolean> {
  let url = clean(import.meta.env.VITE_SUPABASE_URL as string | undefined);
  let key = ((import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '').trim();
  if (!url || !key) {
    try { const r = await fetch('/api/config'); if (r.ok) { const j = await r.json(); url = clean(j.url); key = (j.key ?? '').trim(); } } catch { /* no server config */ }
  }
  if (!url || !key) return false;
  sb = createClient(url, key, { auth: { persistSession: false } });
  configured = true;
  return true;
}

async function rpc<T = any>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data as T;
}
async function rows<T = any>(p: PromiseLike<{ data: any; error: any }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data as T;
}

// ------------------------------------------------------------------ types
export type Signal = 'scale' | 'keep' | 'fix' | 'stop' | 'learning' | 'not_started' | 'paused' | 'stopped';
export interface CampaignMetric {
  campaign_id: string; campaign_name: string; channel: string; owner_name: string; status: string; budget_inr: number | null;
  source: string; spend: number; spend_recent: number; impressions: number; clicks: number; landing_sessions: number;
  platform_reg_starts: number; reported_reach: number; identified: number; registered: number; regs_recent: number; regs_prior: number;
  confirmed: number; cancelled: number; waitlisted: number; interested: number; confirmed_at_event_start: number; visitors: number;
  gate_failures: number; intent_people: number; reg_rate: number | null; confirm_rate: number | null; cancel_rate: number | null;
  intent_rate: number | null; gate_failure_rate: number | null; show_up_rate: number | null; ctr: number | null;
  cost_per_registration: number | null; cost_per_confirmed: number | null; recent_cost_per_registration: number | null;
  regs_per_day_recent: number; expected_visitors: number; cpv_basis: 'actual' | 'expected'; budget_used_rate: number | null;
  cost_per_visitor: number | null; cpv_vs_target: number | null; saturation_index: number | null;
  projected_new_registrations: number; projected_spend: number; projected_visitors: number;
  issues: string[]; strengths: string[]; signal: Signal; last_activity_date: string | null;
  planned_start_at: string | null; planned_end_at: string | null;
}
export interface CampaignMetrics { as_of: string; phase: Phase; days_to_event: number; window_days: number; target_cost_per_visitor: number; assumed_show_up_rate: number; campaigns: CampaignMetric[] }
export type Phase = 'pre_event' | 'live' | 'post_event';
export interface Overview {
  as_of: string; phase: Phase; days_to_event: number;
  event: { event_name: string; history_start: string; history_end: string; event_starts_at: string; event_ends_at: string };
  targets: { target_version: string; effective_at: string; identified_external_people_goal: number; registration_goal: number; unique_external_visitors_goal: number; marketing_budget_inr: number; is_future_version: boolean };
  actuals: Record<string, number>;
  progress: Record<string, number | null>;
  pace: { window_days: number; registrations_per_day: number; required_registrations_per_day: number | null };
  projection: { basis: string; registered_people: number; verified_visitors: number; marketing_spend_inr: number; visitor_gap_to_goal: number; spend_vs_budget: number };
  funnel: { stage: string; value: number; kind: string }[];
  largest_leak: { from: string; to: string; lost: number; rate: number } | null;
  target_cost_per_visitor: number;
  assumptions: { assumed_show_up_rate: number; expected_walk_ins: number };
}
export interface SeriesRow { day: string; spend: number; impressions: number; clicks: number; identified: number; registrations: number; cancellations: number; new_visitors: number; cum_spend: number; cum_registrations: number; cum_confirmed: number; cum_visitors: number; cum_identified: number }
export interface Task { task_id: number; title: string; description: string | null; campaign_id: string | null; owner_name: string | null; due_date: string | null; status: 'todo' | 'in_progress' | 'blocked' | 'done'; priority: 'high' | 'medium' | 'low'; created_by: 'user' | 'ai' | 'seed'; source_insight: string | null; created_at: string; updated_at: string }
export interface Campaign { campaign_id: string; campaign_name: string; channel: string | null; target_audience: string | null; objective: string | null; owner_id: string | null; owner_name: string | null; planned_start_at: string | null; planned_end_at: string | null; status: string; budget_inr: number | null; notes: string | null; source: string }
export interface Setting { key: string; value: number; label: string; kind: 'assumption' | 'threshold'; description: string }
export interface Target { target_id: number; effective_at: string; identified_external_people_goal: number; registration_goal: number; unique_external_visitors_goal: number; marketing_budget_inr: number; target_version: string; source: string }
export interface DailyRow { activity_id: string; campaign_id: string; activity_date: string; impressions: number; clicks: number; reported_reach: number; landing_page_sessions: number; registration_starts: number; marketing_spend_inr: number; platform: string | null; source: string }

// ------------------------------------------------------------------ metrics (same functions the AI uses)
export const metrics = {
  overview: (asOf: string) => rpc<Overview>('get_overview', { p_as_of: asOf }),
  campaigns: (asOf: string) => rpc<CampaignMetrics>('get_campaign_metrics', { p_as_of: asOf }),
  series: (asOf: string, campaignId: string | null = null) => rpc<SeriesRow[]>('get_daily_series', { p_as_of: asOf, p_campaign_id: campaignId }),
  checkins: (asOf: string) => rpc<any>('get_checkin_summary', { p_as_of: asOf }),
  engagement: (asOf: string, campaignId: string | null = null) => rpc<any>('get_engagement_summary', { p_as_of: asOf, p_campaign_id: campaignId }),
  simulate: (asOf: string, from: string, to: string, amount: number) => rpc<any>('simulate_reallocation', { p_as_of: asOf, p_from_campaign: from, p_to_campaign: to, p_amount: amount }),
  dataQuality: () => rpc<any>('get_data_quality'),
};

// ------------------------------------------------------------------ CRUD
export const db = {
  event: () => rows<any[]>(sb.from('event_info').select('*').limit(1)).then((r) => r[0] ?? null),
  campaigns: () => rows<Campaign[]>(sb.from('campaigns').select('*').order('campaign_id')),
  updateCampaign: (id: string, changes: Partial<Campaign> & { updated_by?: string }) => rows(sb.from('campaigns').update({ updated_by: 'user', ...changes }).eq('campaign_id', id)),
  createCampaign: (c: Partial<Campaign>) => rows(sb.from('campaigns').insert({ ...c, source: 'app', updated_by: 'user' })),
  tasks: () => rows<Task[]>(sb.from('tasks').select('*').order('due_date', { ascending: true, nullsFirst: false })),
  createTask: (t: Partial<Task> & { updated_by?: string }) => rows<Task[]>(sb.from('tasks').insert({ updated_by: 'user', ...t }).select()),
  updateTask: (id: number, changes: Partial<Task> & { updated_by?: string }) => rows(sb.from('tasks').update({ updated_by: 'user', ...changes }).eq('task_id', id)),
  deleteTask: (id: number) => rows(sb.from('tasks').delete().eq('task_id', id)),
  settings: () => rows<Setting[]>(sb.from('settings').select('*').order('kind').order('key')),
  updateSetting: (k: string, value: number) => rows(sb.from('settings').update({ value, updated_by: 'user' }).eq('key', k)),
  targets: () => rows<Target[]>(sb.from('targets').select('*').order('effective_at')),
  addTarget: (t: Partial<Target>) => rows(sb.from('targets').insert({ ...t, source: 'app', updated_by: 'user' })),
  deleteTarget: (id: number) => rows(sb.from('targets').delete().eq('target_id', id)),
  daily: (campaignId: string) => rows<DailyRow[]>(sb.from('daily_marketing').select('*').eq('campaign_id', campaignId).order('activity_date', { ascending: false })),
  addDaily: (r: Partial<DailyRow>) => rows(sb.from('daily_marketing').insert({ ...r, source: 'app', updated_by: 'user' })),
  updateDaily: (id: string, changes: Partial<DailyRow>) => rows(sb.from('daily_marketing').update({ ...changes, updated_by: 'user' }).eq('activity_id', id)),
  deleteDaily: (id: string) => rows(sb.from('daily_marketing').delete().eq('activity_id', id)),
  team: () => rows<any[]>(sb.from('team').select('*').order('owner_name')),
  addTeam: (owner_name: string, role: string) => rows(sb.from('team').insert({ owner_id: `T${Date.now().toString().slice(-6)}`, owner_name, role })),
  activity: (limit = 50) => rows<any[]>(sb.from('activity_log').select('*').order('at', { ascending: false }).limit(limit)),
  hasSeed: () => rpc<boolean>('has_seed'),
  reset: () => rpc('reset_demo'),
};

// ------------------------------------------------------------------ dataset import
export async function importWorkbook(data: ArrayBuffer, fileName: string, kind: 'original' | 'upload', onProgress?: (msg: string) => void): Promise<ParseResult> {
  onProgress?.('Reading workbook…');
  const parsed = parseWorkbook(data);
  if (!parsed.tables.people.length || !parsed.tables.campaigns.length)
    throw new Error(`This file does not look like the attendee workbook. ${parsed.warnings.join(' ')}`);
  onProgress?.('Clearing current data…');
  await rpc('clear_working_data');
  for (const t of LOAD_ORDER) {
    const all = parsed.tables[t];
    const cols = Object.keys(SPECS.find((s) => s.table === t)!.cols);
    for (let i = 0; i < all.length; i += 1000) {
      onProgress?.(`Loading ${t.replace(/_/g, ' ')} ${Math.min(i + 1000, all.length).toLocaleString('en-IN')} / ${all.length.toLocaleString('en-IN')}`);
      const chunk = all.slice(i, i + 1000).map((r) => Object.fromEntries(cols.map((c) => [c, r[c] ?? null])));
      const { error } = await sb.from(t).insert(chunk);
      if (error) throw new Error(`${t}: ${error.message}`);
    }
  }
  onProgress?.('Finishing…');
  await rpc('finish_import', { p_kind: kind, p_file_name: fileName, p_stats: { tables: parsed.stats, warnings: parsed.warnings } });
  if (kind === 'original') await rpc('snapshot_as_seed');
  return parsed;
}

// ------------------------------------------------------------------ AI proposals -> writes (only after the user confirms)
export async function executeProposal(p: { type: string; payload: any }): Promise<string> {
  const x = p.payload;
  switch (p.type) {
    case 'create_task': {
      const [t] = await db.createTask(x);
      return `Created task #${t.task_id} "${t.title}"`;
    }
    case 'update_task':
      await db.updateTask(x.task_id, x.changes);
      return `Updated task #${x.task_id} (${Object.keys(x.changes).filter((k) => k !== 'updated_by').join(', ')})`;
    case 'update_campaign':
      await db.updateCampaign(x.campaign_id, x.changes);
      return `Updated campaign ${x.campaign_id} (${Object.keys(x.changes).filter((k) => k !== 'updated_by').join(', ')})`;
    case 'budget_shift':
      await db.updateCampaign(x.from.campaign_id, { budget_inr: x.from.budget_inr, updated_by: 'ai' });
      await db.updateCampaign(x.to.campaign_id, { budget_inr: x.to.budget_inr, updated_by: 'ai' });
      return `Moved ₹${Number(x.amount_inr).toLocaleString('en-IN')} of planned budget from ${x.from.campaign_id} to ${x.to.campaign_id}`;
    default:
      throw new Error(`Unknown proposal type ${p.type}`);
  }
}
