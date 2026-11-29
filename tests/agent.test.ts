// Tests the AI analyst without network: every tool against the real data, the agent loop
// with a scripted model, and the Gemini/OpenAI wire formats with a mocked fetch.
import { loadedDb } from './pgdb';
import { executeTool, TOOL_DECLS } from '../api/_lib/tools.js';
import { runAgent } from '../api/_lib/agent.js';
import type { LlmSession, ToolCall } from '../api/_lib/llm.js';

let failures = 0;
const check = (label: string, cond: boolean, detail?: unknown) => {
  if (!cond) failures++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${!cond && detail !== undefined ? ' :: ' + JSON.stringify(detail).slice(0, 400) : ''}`);
};

async function main() {
  const { db } = await loadedDb();
  const ctx = { db, asOf: '2025-04-20', proposals: [] as any[] };

  // ---------- every read tool ----------
  const ov: any = await executeTool('get_overview', {}, ctx);
  check('overview visitors', ov.actuals.verified_external_visitors === 2050, ov.actuals);
  const cmOne: any = await executeTool('get_campaign_metrics', { campaign: 'paid social' }, ctx);
  check('campaign filter by name', cmOne.campaigns.length === 1 && cmOne.campaigns[0].campaign_id === 'C02');
  const cmMid: any = await executeTool('get_campaign_metrics', { as_of: '2025-03-15', campaign: 'C03' }, ctx);
  check('campaign as_of override', cmMid.as_of === '2025-03-15' && cmMid.phase === 'pre_event');
  const trend: any = await executeTool('get_trend', { campaign: 'Paid Social' }, ctx);
  check('weekly trend', trend.granularity === 'week' && trend.rows.length >= 11, trend.rows.length);
  const regsSum = trend.rows.reduce((a: number, r: any) => a + r.registrations, 0);
  check('weekly trend regs sum = 680', regsSum === 680, regsSum);
  const trendDay: any = await executeTool('get_trend', { granularity: 'day', start_date: '2025-04-12', end_date: '2025-04-13' }, ctx);
  check('daily trend slice', trendDay.rows.length === 2 && trendDay.rows.reduce((a: number, r: any) => a + Number(r.new_visitors), 0) === 2050, trendDay.rows);
  const ck: any = await executeTool('get_checkin_summary', {}, ctx);
  check('checkins', Number(ck.unique_verified_external_visitors) === 2050);
  const eng: any = await executeTool('get_engagement_summary', { campaign: 'C05' }, ctx);
  check('engagement filtered', eng.by_campaign_and_type.every((r: any) => r.campaign_id === 'C05'));
  const sim: any = await executeTool('simulate_reallocation', { from_campaign: 'Creator Partners', to_campaign: 'College Partnerships', amount_inr: 20000 }, ctx);
  check('simulation', sim.net_visitors > 0 && sim.from.visitors_lost === 59, sim);
  const tasks: any = await executeTool('list_tasks', { overdue_only: true }, { ...ctx, asOf: '2025-04-08' });
  check('overdue tasks as of 8 Apr', tasks.count === 4 && tasks.tasks.every((t: any) => t.overdue), tasks.tasks.map((t: any) => [t.title, t.due_date, t.status]));
  const plan: any = await executeTool('get_plan', {}, ctx);
  check('plan', plan.target_versions.length === 2 && plan.campaigns.length === 7 && plan.settings.length >= 10);
  const dq: any = await executeTool('get_data_quality', {}, ctx);
  check('data quality', dq.negative_spend_rows === 4);
  const sql: any = await executeTool('run_sql', { purpose: 'brochure show-up', query: `
    with ext as (select person_id from people where person_type='external'),
    vis as (select distinct person_id from checkins where result='admitted' and verification='verified')
    select (i.person_id is not null) downloaded, count(distinct r.person_id) regs, count(distinct v.person_id) visitors
    from registrations r join ext using (person_id)
    left join (select distinct person_id from interactions where event_type='brochure_download') i using (person_id)
    left join vis v using (person_id) group by 1 order by 1` }, ctx);
  check('run_sql works', sql.row_count === 2, sql);
  let blocked = false;
  try { await executeTool('run_sql', { query: 'update campaigns set status = \'stopped\'', purpose: 'x' }, ctx); } catch { blocked = true; }
  check('run_sql blocks writes', blocked);
  const calc: any = await executeTool('calculate', { expression: '(2200-2050)/77%' }, ctx);
  check('calculate', Math.abs(calc.result - 194.805195) < 1e-3, calc);
  let unknown = '';
  try { await executeTool('get_campaign_metrics', { campaign: 'TikTok' }, ctx); } catch (e: any) { unknown = e.message; }
  check('unknown campaign explains options', unknown.includes('Known campaigns') && unknown.includes('Paid Social'), unknown);

  // ---------- proposals never write ----------
  const before = (await db.select('tasks')).length;
  const p1: any = await executeTool('propose_create_task', { title: 'Re-confirm Paid Social registrants', campaign: 'Paid Social', due_date: '2025-04-05', priority: 'high', rationale: 'show-up 59%' }, ctx);
  const p2: any = await executeTool('propose_budget_shift', { from_campaign: 'C02', to_campaign: 'C05', amount_inr: 30000, rationale: 'test' }, ctx);
  const p3: any = await executeTool('propose_update_campaign', { campaign: 'Creator Partners', status: 'paused', rationale: 'test' }, ctx);
  const p4: any = await executeTool('propose_update_task', { task_id: 8, status: 'in_progress', rationale: 'test' }, ctx);
  check('proposals pending', [p1, p2, p3, p4].every((p) => p.status === 'pending_user_confirmation'));
  check('no task written', (await db.select('tasks')).length === before);
  check('budget shift payload', ctx.proposals[1].payload.from.budget_inr === 71000 && ctx.proposals[1].payload.to.budget_inr === 51000, ctx.proposals[1]);
  check('task owner defaults to campaign owner', ctx.proposals[0].payload.owner_name === 'Arjun Verma');
  let overspend = '';
  try { await executeTool('propose_budget_shift', { from_campaign: 'C06', to_campaign: 'C05', amount_inr: 999999, rationale: 'x' }, ctx); } catch (e: any) { overspend = e.message; }
  check('budget shift validated', overspend.includes('only has'), overspend);

  // ---------- agent loop with a scripted model ----------
  const script: { text?: string; calls?: Omit<ToolCall, 'id'>[] }[] = [
    { calls: [{ name: 'get_overview', args: {} }, { name: 'get_campaign_metrics', args: {} }] },
    { calls: [{ name: 'simulate_reallocation', args: { from_campaign: 'Paid Social', to_campaign: 'Student Referrals', amount_inr: 30000 } }, { name: 'get_campaign_metrics', args: { campaign: 'Nonexistent' } }] },
    { calls: [{ name: 'propose_budget_shift', args: { from_campaign: 'Paid Social', to_campaign: 'Student Referrals', amount_inr: 30000, rationale: 'sim +180 visitors' } }] },
    { text: 'Paid Social is the weakest channel. I have prepared a confirmation card.' },
  ];
  const seen: unknown[] = [];
  const factory = (): LlmSession => {
    let i = 0;
    return { model: 'scripted', async send() { const s = script[i++]; return { text: s.text ?? '', calls: (s.calls ?? []).map((c, j) => ({ ...c, id: `${i}-${j}` })) }; },
             addToolResults(r) { seen.push(...r.map((x) => x.result)); } };
  };
  const out = await runAgent({ messages: [{ role: 'user', content: 'What should we cut?' }], asOf: '2025-04-20', db, env: {}, sessionFactory: factory });
  check('agent reply', out.reply.startsWith('Paid Social'));
  check('agent trace', out.trace.length === 5 && out.trace.filter((t) => !t.ok).length === 1, out.trace.map((t) => [t.tool, t.ok, t.error]));
  check('agent proposals', out.proposals.length === 1 && out.proposals[0].type === 'budget_shift');
  check('tool error returned to model', seen.some((r: any) => r?.error?.includes('Unknown campaign')));

  // ---------- Gemini wire format (mocked fetch) ----------
  const calls: any[] = [];
  const replies = [
    { status: 404, body: { error: { message: 'This model models/gemini-x is no longer available to new users. Please update your code to use models/gemini-9-test for the latest features.' } } },
    { status: 200, body: { candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'get_overview', args: { as_of: '2025-03-15' } }, thoughtSignature: 'sig123' }] }, finishReason: 'STOP' }] } },
    { status: 200, body: { candidates: [{ content: { role: 'model', parts: [{ text: 'As of 15 Mar, 1,562 people registered.' }] }, finishReason: 'STOP' }] } },
  ];
  (globalThis as any).fetch = async (url: string, init: any) => {
    calls.push({ url, body: JSON.parse(init.body), headers: init.headers });
    const r = replies.shift()!;
    return { ok: r.status === 200, status: r.status, statusText: '', json: async () => r.body } as any;
  };
  const g = await runAgent({ messages: [{ role: 'user', content: 'How many registered by 15 March?' }], asOf: '2025-04-20', db,
                             env: { provider: 'gemini', geminiKey: 'k', geminiModel: 'gemini-x' } });
  check('gemini follows the suggested replacement model', calls[0].url.includes('gemini-x') && calls[1].url.includes('gemini-9-test:'), calls.map((c) => c.url));
  check('gemini request shape', calls[1].body.systemInstruction.parts[0].text.includes('Growth Analyst') && calls[1].body.tools[0].functionDeclarations.length === TOOL_DECLS.length && calls[1].headers['x-goog-api-key'] === 'k');
  const fr = calls[2].body.contents.at(-1).parts[0].functionResponse;
  check('gemini function response', fr.name === 'get_overview' && fr.response.result.actuals.registered_people === 1562, fr?.response?.result?.actuals);
  check('gemini keeps thought signature', calls[2].body.contents.at(-2).parts[0].thoughtSignature === 'sig123');
  check('gemini final text', g.reply.includes('1,562') && g.model === 'gemini-9-test', g);

  // ---------- OpenAI-compatible wire format ----------
  const oCalls: any[] = [];
  const oReplies = [
    { choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'calculate', arguments: '{"expression":"274000/2050"}' } }] } }] },
    { choices: [{ message: { role: 'assistant', content: 'About ₹134 per visitor.' } }] },
  ];
  (globalThis as any).fetch = async (url: string, init: any) => { oCalls.push({ url, body: JSON.parse(init.body) }); return { ok: true, status: 200, json: async () => oReplies.shift() } as any; };
  const o = await runAgent({ messages: [{ role: 'user', content: 'cost per visitor?' }], asOf: '2025-04-20', db,
                             env: { provider: 'openai', openaiKey: 'k', openaiBaseUrl: 'https://api.groq.com/openai/v1', openaiModel: 'llama' } });
  check('openai tool schema lowercased', oCalls[0].body.tools[0].function.parameters.type === 'object');
  const toolMsg = oCalls[1].body.messages.at(-1);
  check('openai tool result', toolMsg.role === 'tool' && toolMsg.tool_call_id === 'c1' && JSON.parse(toolMsg.content).result > 133, toolMsg);
  check('openai reply', o.reply.includes('₹134'));

  console.log(failures ? `\n${failures} FAILURES` : '\nALL AGENT CHECKS PASSED');
  process.exit(failures ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
