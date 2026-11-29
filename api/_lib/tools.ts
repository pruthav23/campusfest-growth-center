// Tool declarations (what the model sees) and executors (what actually runs).
// Read tools call the same SQL functions as the dashboard. Write tools never write:
// they return a proposal the user must confirm in the UI.
import type { Db } from './db.js';
import { evaluate } from './calc.js';

export type Json = Record<string, unknown>;
export interface ToolDecl { name: string; description: string; parameters: Json }
export interface Proposal {
  id: string;
  type: 'create_task' | 'update_task' | 'update_campaign' | 'budget_shift';
  title: string;
  rationale: string;
  payload: Json;         // what the client will write on confirm
  before?: Json;         // current values, for the confirmation card
}
export interface ToolContext { db: Db; asOf: string; proposals: Proposal[] }

const S = (description: string, extra: Json = {}) => ({ type: 'STRING', description, ...extra });
const N = (description: string) => ({ type: 'NUMBER', description });
const OBJ = (properties: Json, required: string[] = []) => ({ type: 'OBJECT', properties, required });
const AS_OF = S('Snapshot date YYYY-MM-DD (end of that day, IST). Omit to use the date selected in the app.');
const CAMPAIGN = S('Campaign id (e.g. C02) or campaign name (e.g. "Paid Social").');

export const TOOL_DECLS: ToolDecl[] = [
  { name: 'get_overview', description: 'Event-level totals vs targets as of a date: identified people, registrations, confirmed/cancelled/waitlisted, verified visitors, walk-ins, spend vs budget, pace, projection, person-level funnel and the largest leak.',
    parameters: OBJ({ as_of: AS_OF }) },
  { name: 'get_campaign_metrics', description: 'Per-campaign funnel and unit economics as of a date: spend, budget, impressions, clicks, identified, registered, confirmed, cancelled, waitlisted, visitors, show-up rate, cancel rate, intent rate, gate failures, cost per registration/visitor vs target, recent run-rate, saturation index, projections, and the decision signal (scale/keep/fix/stop/learning) with reasons. Omit campaign for all campaigns.',
    parameters: OBJ({ as_of: AS_OF, campaign: CAMPAIGN }) },
  { name: 'get_trend', description: 'Time series (daily or weekly) of spend, impressions, clicks, identified people, registrations, cancellations, new visitors and cumulative totals, overall or for one campaign.',
    parameters: OBJ({ as_of: AS_OF, campaign: CAMPAIGN, granularity: S('day or week (default week)', { enum: ['day', 'week'] }),
                      start_date: S('Optional first date YYYY-MM-DD'), end_date: S('Optional last date YYYY-MM-DD (cannot exceed as_of)') }) },
  { name: 'get_checkin_summary', description: 'Event-day operations: unique verified external visitors by day, scanner vs manual, walk-ins, peak hour, people who visited both days, denied/pending check-ins and which campaigns their people came from.',
    parameters: OBJ({ as_of: AS_OF }) },
  { name: 'get_engagement_summary', description: 'Identified engagement actions (page_visit, brochure_download, registration_start, event_question_submitted, nurture_email_sent/opened/clicked, opted_out) by campaign: event counts and distinct people.',
    parameters: OBJ({ as_of: AS_OF, campaign: CAMPAIGN }) },
  { name: 'simulate_reallocation', description: 'Estimate the visitor impact of moving budget from one campaign to another, using cost per visitor and a diminishing-returns multiplier. Returns visitors lost, gained, net, and the assumptions used.',
    parameters: OBJ({ from_campaign: CAMPAIGN, to_campaign: CAMPAIGN, amount_inr: N('Amount of budget to move, in INR'), as_of: AS_OF }, ['from_campaign', 'to_campaign', 'amount_inr']) },
  { name: 'list_tasks', description: 'List execution tasks with owner, due date, status, priority, linked campaign and whether the AI created them. overdue_only uses the selected as-of date as "today".',
    parameters: OBJ({ status: S('todo | in_progress | blocked | done'), owner: S('Owner name'), campaign: CAMPAIGN, overdue_only: { type: 'BOOLEAN', description: 'Only open tasks past their due date' } }) },
  { name: 'get_plan', description: 'Current plan and configuration: all target versions (goals and budget), every campaign (status, planned budget, owner, planned dates, notes), team members, and all assumptions and decision thresholds with descriptions.',
    parameters: OBJ({}) },
  { name: 'get_recent_changes', description: 'Audit log of edits made in the app (campaign/task/target/setting/spend changes) with before/after values and who made them (user or AI).',
    parameters: OBJ({ limit: N('Max entries (default 20)') }) },
  { name: 'get_data_quality', description: 'Data quality facts: last import (rows loaded, duplicates removed), people by type, negative spend credits, unattributed and non-admitted check-ins, unknown campaign ids.',
    parameters: OBJ({}) },
  { name: 'run_sql', description: 'Run ONE read-only SELECT/WITH query on the database for questions the other tools cannot answer. Max 100 rows returned. Follow the SQL rules in the system prompt (external people only, latest status per registration, as-of cutoff via public.fn_cutoff(date)).',
    parameters: OBJ({ query: S('A single PostgreSQL SELECT or WITH statement'), purpose: S('One line: what this query answers') }, ['query', 'purpose']) },
  { name: 'calculate', description: 'Evaluate an arithmetic expression exactly (use for any math on numbers from tools: ratios, differences, scenarios). Supports + - * / ^ ( ) and min max round abs sqrt floor ceil sum avg; "77%" means 0.77. No thousands separators.',
    parameters: OBJ({ expression: S('e.g. (2200-2050)/0.77'), label: S('What the number means') }, ['expression']) },
  { name: 'propose_create_task', description: 'Propose a new task in the management tool. Nothing is created until the user clicks Confirm in the chat.',
    parameters: OBJ({ title: S('Short imperative title'), description: S('What to do and the success criterion'), campaign: CAMPAIGN,
                      owner_name: S('Owner (prefer the campaign owner)'), due_date: S('YYYY-MM-DD'), priority: S('high | medium | low', { enum: ['high', 'medium', 'low'] }),
                      rationale: S('The data-backed reason, with the key numbers') }, ['title', 'rationale']) },
  { name: 'propose_update_task', description: 'Propose changes to an existing task (status, owner, due date, priority, title, description). Requires user confirmation.',
    parameters: OBJ({ task_id: N('Task id'), status: S('todo | in_progress | blocked | done'), owner_name: S('New owner'), due_date: S('YYYY-MM-DD'),
                      priority: S('high | medium | low'), title: S('New title'), description: S('New description'), rationale: S('Why') }, ['task_id', 'rationale']) },
  { name: 'propose_update_campaign', description: 'Propose changing a campaign: status (planned/active/paused/stopped), planned budget, owner or notes. Requires user confirmation.',
    parameters: OBJ({ campaign: CAMPAIGN, status: S('planned | active | paused | stopped'), budget_inr: N('New planned budget in INR'),
                      owner_name: S('New owner'), notes: S('Notes to save on the campaign'), rationale: S('Data-backed reason') }, ['campaign', 'rationale']) },
  { name: 'propose_budget_shift', description: 'Propose moving planned budget from one campaign to another (both budgets change together). Run simulate_reallocation first and cite it. Requires user confirmation.',
    parameters: OBJ({ from_campaign: CAMPAIGN, to_campaign: CAMPAIGN, amount_inr: N('INR to move'), rationale: S('Data-backed reason incl. simulated impact') }, ['from_campaign', 'to_campaign', 'amount_inr', 'rationale']) },
];

// ---------------------------------------------------------------------------
const isDate = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const pickDate = (v: unknown, fallback: string) => (isDate(v) ? (v as string) : fallback);
let seq = 0;
const newId = () => `p${Date.now().toString(36)}${(seq++).toString(36)}`;

async function resolveCampaign(db: Db, ref: unknown): Promise<Json | null> {
  if (ref === undefined || ref === null || ref === '') return null;
  const r = String(ref).trim().toLowerCase();
  const all = await db.select('campaigns');
  return all.find((c) => c.campaign_id.toLowerCase() === r)
      ?? all.find((c) => c.campaign_name.toLowerCase() === r)
      ?? all.find((c) => c.campaign_name.toLowerCase().includes(r) || r.includes(c.campaign_name.toLowerCase()))
      ?? null;
}
async function mustCampaign(db: Db, ref: unknown) {
  const c = await resolveCampaign(db, ref);
  if (!c) {
    const names = (await db.select('campaigns')).map((x) => `${x.campaign_id} ${x.campaign_name}`).join(', ');
    throw new Error(`Unknown campaign "${ref}". Known campaigns: ${names}`);
  }
  return c;
}

function weekly(rows: Json[]) {
  const out = new Map<string, Json>();
  for (const r of rows) {
    const d = new Date(`${r.day}T00:00:00Z`);
    const dow = (d.getUTCDay() + 6) % 7;                // Monday = 0
    const wk = new Date(d.getTime() - dow * 86400000).toISOString().slice(0, 10);
    const o = out.get(wk) ?? { week_starting: wk, spend: 0, impressions: 0, clicks: 0, identified: 0, registrations: 0, cancellations: 0, new_visitors: 0 };
    for (const k of ['spend', 'impressions', 'clicks', 'identified', 'registrations', 'cancellations', 'new_visitors'])
      (o as any)[k] += Number(r[k] ?? 0);
    Object.assign(o, { cum_spend: r.cum_spend, cum_registrations: r.cum_registrations, cum_confirmed: r.cum_confirmed, cum_visitors: r.cum_visitors });
    out.set(wk, o);
  }
  return [...out.values()];
}

export async function executeTool(name: string, args: Json, ctx: ToolContext): Promise<unknown> {
  const { db } = ctx;
  const asOf = pickDate(args.as_of, ctx.asOf);
  switch (name) {
    case 'get_overview':
      return db.rpc('get_overview', { p_as_of: asOf });

    case 'get_campaign_metrics': {
      const res = await db.rpc('get_campaign_metrics', { p_as_of: asOf });
      if (args.campaign) {
        const c = await mustCampaign(db, args.campaign);
        res.campaigns = res.campaigns.filter((x: Json) => x.campaign_id === c.campaign_id);
      }
      return res;
    }

    case 'get_trend': {
      const c = args.campaign ? await mustCampaign(db, args.campaign) : null;
      let rows: Json[] = await db.rpc('get_daily_series', { p_as_of: asOf, p_campaign_id: c?.campaign_id ?? null });
      if (isDate(args.start_date)) rows = rows.filter((r) => String(r.day) >= String(args.start_date));
      if (isDate(args.end_date)) rows = rows.filter((r) => String(r.day) <= String(args.end_date));
      const gran = args.granularity === 'day' ? 'day' : 'week';
      const data = gran === 'week' ? weekly(rows) : rows;
      return { as_of: asOf, campaign: c?.campaign_name ?? 'all campaigns (incl. walk-ins for visitors)', granularity: gran,
               note: 'Spend is net posted ledger amount (credits negative). Visitors = first verified admission per external person.',
               rows: data.slice(-120) };
    }

    case 'get_checkin_summary':
      return db.rpc('get_checkin_summary', { p_as_of: asOf });

    case 'get_engagement_summary': {
      const c = args.campaign ? await mustCampaign(db, args.campaign) : null;
      return db.rpc('get_engagement_summary', { p_as_of: asOf, p_campaign_id: c?.campaign_id ?? null });
    }

    case 'simulate_reallocation': {
      const a = await mustCampaign(db, args.from_campaign);
      const b = await mustCampaign(db, args.to_campaign);
      return db.rpc('simulate_reallocation', { p_as_of: asOf, p_from_campaign: a.campaign_id, p_to_campaign: b.campaign_id, p_amount: Number(args.amount_inr) });
    }

    case 'list_tasks': {
      const eq: Json = {};
      if (args.status) eq.status = args.status;
      if (args.campaign) eq.campaign_id = (await mustCampaign(db, args.campaign)).campaign_id;
      let rows = await db.select('tasks', { eq, order: { col: 'due_date', asc: true } });
      if (args.owner) rows = rows.filter((t) => String(t.owner_name ?? '').toLowerCase().includes(String(args.owner).toLowerCase()));
      const today = ctx.asOf;
      rows = rows.map((t) => ({ ...t, overdue: t.status !== 'done' && t.due_date && t.due_date < today }));
      if (args.overdue_only) rows = rows.filter((t) => t.overdue);
      return { today_in_app: today, count: rows.length,
               tasks: rows.map(({ task_id, title, description, campaign_id, owner_name, due_date, status, priority, created_by, overdue, source_insight }) =>
                 ({ task_id, title, description, campaign_id, owner_name, due_date, status, priority, created_by, overdue, source_insight })) };
    }

    case 'get_plan': {
      const [targets, campaigns, settings, team] = await Promise.all([
        db.select('targets', { order: { col: 'effective_at', asc: true } }), db.select('campaigns', { order: { col: 'campaign_id' } }),
        db.select('settings', { order: { col: 'key' } }), db.select('team')]);
      return {
        target_versions: targets.map(({ effective_at, target_version, identified_external_people_goal, registration_goal, unique_external_visitors_goal, marketing_budget_inr, source }) =>
          ({ effective_at, target_version, identified_external_people_goal, registration_goal, unique_external_visitors_goal, marketing_budget_inr, source })),
        campaigns: campaigns.map(({ campaign_id, campaign_name, channel, target_audience, objective, owner_name, status, budget_inr, planned_start_at, planned_end_at, notes, source }) =>
          ({ campaign_id, campaign_name, channel, target_audience, objective, owner_name, status, planned_budget_inr: budget_inr, planned_start_at, planned_end_at, notes, source })),
        team,
        settings: settings.map(({ key, value, label, kind, description }) => ({ key, value, label, kind, description })),
        note: 'Per-campaign planned budgets are a simulated allocation (the source data only has a total budget). target_audience and objective are plan text, not observed results.',
      };
    }

    case 'get_recent_changes': {
      const rows = await db.select('activity_log', { order: { col: 'at', asc: false }, limit: Math.min(Number(args.limit ?? 20) || 20, 100) });
      return { count: rows.length, changes: rows };
    }

    case 'get_data_quality':
      return db.rpc('get_data_quality');

    case 'run_sql': {
      const res = await db.rpc('run_readonly_query', { q: String(args.query ?? ''), max_rows: 100 });
      return { purpose: args.purpose, ...res };
    }

    case 'calculate': {
      const v = evaluate(String(args.expression ?? ''));
      return { expression: args.expression, label: args.label ?? null, result: Math.round(v * 1e6) / 1e6 };
    }

    // ----------------------------- proposals (no writes) ------------------------------
    case 'propose_create_task': {
      const c = args.campaign ? await mustCampaign(db, args.campaign) : null;
      if (args.due_date && !isDate(args.due_date)) throw new Error('due_date must be YYYY-MM-DD');
      const prio = ['high', 'medium', 'low'].includes(String(args.priority)) ? args.priority : 'medium';
      const payload = { title: String(args.title).slice(0, 200), description: args.description ?? null, campaign_id: c?.campaign_id ?? null,
                        owner_name: args.owner_name ?? c?.owner_name ?? null, due_date: args.due_date ?? null, priority: prio,
                        status: 'todo', created_by: 'ai', updated_by: 'ai', source_insight: String(args.rationale ?? '') };
      return addProposal(ctx, { type: 'create_task', title: `Create task: ${payload.title}`, rationale: String(args.rationale ?? ''), payload });
    }
    case 'propose_update_task': {
      const id = Number(args.task_id);
      const [task] = await db.select('tasks', { eq: { task_id: id } });
      if (!task) throw new Error(`Task ${args.task_id} not found`);
      const changes: Json = {};
      for (const k of ['status', 'owner_name', 'due_date', 'priority', 'title', 'description']) if (args[k] !== undefined && args[k] !== null && args[k] !== '') changes[k] = args[k];
      if (changes.status && !['todo', 'in_progress', 'blocked', 'done'].includes(String(changes.status))) throw new Error('Invalid status');
      if (changes.priority && !['high', 'medium', 'low'].includes(String(changes.priority))) throw new Error('Invalid priority');
      if (changes.due_date && !isDate(changes.due_date)) throw new Error('due_date must be YYYY-MM-DD');
      if (!Object.keys(changes).length) throw new Error('No changes given');
      const before = Object.fromEntries(Object.keys(changes).map((k) => [k, task[k]]));
      return addProposal(ctx, { type: 'update_task', title: `Update task #${id}: ${task.title}`, rationale: String(args.rationale ?? ''),
                                payload: { task_id: id, changes: { ...changes, updated_by: 'ai' } }, before });
    }
    case 'propose_update_campaign': {
      const c = await mustCampaign(db, args.campaign);
      const changes: Json = {};
      if (args.status) { if (!['planned', 'active', 'paused', 'stopped'].includes(String(args.status))) throw new Error('Invalid status'); changes.status = args.status; }
      if (args.budget_inr !== undefined && args.budget_inr !== null) { const b = Math.round(Number(args.budget_inr)); if (!(b >= 0)) throw new Error('Budget must be ≥ 0'); changes.budget_inr = b; }
      if (args.owner_name) changes.owner_name = args.owner_name;
      if (args.notes) changes.notes = args.notes;
      if (!Object.keys(changes).length) throw new Error('No changes given');
      const before = Object.fromEntries(Object.keys(changes).map((k) => [k, c[k]]));
      return addProposal(ctx, { type: 'update_campaign', title: `Update ${c.campaign_name}`, rationale: String(args.rationale ?? ''),
                                payload: { campaign_id: c.campaign_id, changes: { ...changes, updated_by: 'ai' } }, before });
    }
    case 'propose_budget_shift': {
      const a = await mustCampaign(db, args.from_campaign);
      const b = await mustCampaign(db, args.to_campaign);
      const amt = Math.round(Number(args.amount_inr));
      if (!(amt > 0)) throw new Error('amount_inr must be positive');
      const aBudget = Number(a.budget_inr ?? 0), bBudget = Number(b.budget_inr ?? 0);
      if (amt > aBudget) throw new Error(`${a.campaign_name} only has ₹${aBudget} planned budget`);
      return addProposal(ctx, { type: 'budget_shift', title: `Move ₹${amt.toLocaleString('en-IN')} from ${a.campaign_name} to ${b.campaign_name}`,
        rationale: String(args.rationale ?? ''),
        payload: { from: { campaign_id: a.campaign_id, budget_inr: aBudget - amt }, to: { campaign_id: b.campaign_id, budget_inr: bBudget + amt }, amount_inr: amt },
        before: { [`${a.campaign_name} budget`]: aBudget, [`${b.campaign_name} budget`]: bBudget } });
    }
    default:
      throw new Error(`Unknown tool ${name}`);
  }
}

function addProposal(ctx: ToolContext, p: Omit<Proposal, 'id'>) {
  const proposal = { id: newId(), ...p };
  ctx.proposals.push(proposal);
  return { status: 'pending_user_confirmation', proposal_id: proposal.id, summary: proposal.title,
           instruction: 'Tell the user a confirmation card is shown below your reply. Do not say the change is done.' };
}
