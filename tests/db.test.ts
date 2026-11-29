// Loads the real workbook into an in-process Postgres (PGlite), runs schema.sql,
// and checks every metric function against independently computed (Python) numbers.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { parseWorkbook, LOAD_ORDER, SPECS } from '../src/lib/importer';

const db = new PGlite();
let failures = 0;
const eq = (label: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: got ${JSON.stringify(got)}${ok ? '' : ` want ${JSON.stringify(want)}`}`);
};
const one = async (sql: string, params: unknown[] = []) => (await db.query<any>(sql, params)).rows[0];
const fn = async (call: string, params: unknown[] = []) => Object.values(await one(`select ${call} as r`, params))[0] as any;

async function main() {
  await db.exec(`create role anon; create role authenticated;`);
  await db.exec(readFileSync('supabase/schema.sql', 'utf8'));
  const parsed = parseWorkbook(readFileSync('public/data/Attendee_Dataset.xlsx'));
  console.log('warnings:', parsed.warnings);
  for (const t of LOAD_ORDER) {
    const rows = parsed.tables[t];
    if (!rows.length) continue;
    const cols = Object.keys(SPECS.find((s) => s.table === t)!.cols);
    await db.query(`insert into public.${t} (${cols.join(',')}) select ${cols.join(',')} from json_populate_recordset(null::public.${t}, $1::json)`, [JSON.stringify(rows)]);
  }
  const statsSummary = Object.fromEntries(Object.entries(parsed.stats).map(([k, v]) => [k, `${v.loaded_rows} (dups ${v.exact_duplicates_removed})`]));
  console.log(statsSummary);
  await db.query(`select public.finish_import('original','Attendee_Dataset.xlsx',$1::jsonb)`, [JSON.stringify(parsed.stats)]);
  await db.query(`select public.snapshot_as_seed()`);

  // ---- final state ----
  const ov = await fn(`public.get_overview('2025-04-20')`);
  eq('phase', ov.phase, 'post_event');
  eq('identified', ov.actuals.identified_external_people, 3625);
  eq('registered', ov.actuals.registered_people, 2800);
  eq('confirmed', ov.actuals.confirmed, 2500);
  eq('cancelled', ov.actuals.cancelled, 183);
  eq('waitlisted', ov.actuals.waitlisted, 88);
  eq('interested', ov.actuals.interested, 29);
  eq('visitors', ov.actuals.verified_external_visitors, 2050);
  eq('walk-ins', ov.actuals.walk_in_visitors, 125);
  eq('spend', Number(ov.actuals.marketing_spend_inr), 274000);
  eq('target version', ov.targets.target_version, 'Attendee revised plan');
  eq('largest leak', [ov.largest_leak?.from, ov.largest_leak?.lost], ['Identified people', 700]);
  console.log('projection', ov.projection, 'leak', ov.largest_leak, 'target cpv', ov.target_cost_per_visitor);

  const cm = await fn(`public.get_campaign_metrics('2025-04-20')`);
  const want: Record<string, number[]> = { // spend, identified, registered, confirmed, visitors
    'Paid Social': [93000, 960, 680, 580, 340], 'Creator Partners': [59000, 490, 350, 290, 175],
    'Campus Ambassadors': [42000, 600, 520, 480, 390], 'College Partnerships': [31000, 500, 450, 420, 385],
    'Student Referrals': [19000, 410, 350, 320, 275], 'Community Groups': [16000, 250, 200, 185, 165],
    'Organic Search': [14000, 290, 250, 225, 195] };
  for (const c of cm.campaigns) {
    eq(`${c.campaign_name} numbers`, [Number(c.spend), c.identified, c.registered, c.confirmed, c.visitors], want[c.campaign_name]);
    console.log(`   ${c.campaign_name}: signal=${c.signal} cpv=${c.cost_per_visitor} show=${c.show_up_rate} gate=${c.gate_failures} budget=${c.budget_inr} issues=${JSON.stringify(c.issues)}`);
  }

  // ---- mid-campaign snapshot (no leakage) ----
  const mid = await fn(`public.get_overview('2025-03-15')`);
  eq('3/15 identified', mid.actuals.identified_external_people, 2393);
  eq('3/15 registered', mid.actuals.registered_people, 1562);
  eq('3/15 spend', Number(mid.actuals.marketing_spend_inr), 189575);
  eq('3/15 visitors (no leakage)', mid.actuals.verified_external_visitors, 0);
  eq('3/15 targets revised (effective 09:00)', mid.targets.target_version, 'Attendee revised plan');
  const early = await fn(`public.get_overview('2025-03-14')`);
  eq('3/14 targets launch', early.targets.target_version, 'Attendee launch plan');
  console.log('3/15 phase', mid.phase, 'days', mid.days_to_event, 'pace', mid.pace, 'projection', mid.projection);
  const cmMid = await fn(`public.get_campaign_metrics('2025-03-15')`);
  for (const c of cmMid.campaigns) console.log(`   3/15 ${c.campaign_name}: signal=${c.signal} cpv=${c.cost_per_visitor} (${c.cpv_basis}) intent=${c.intent_rate} cancel=${c.cancel_rate} sat=${c.saturation_index} issues=${JSON.stringify(c.issues)}`);

  // ---- series, check-ins, engagement ----
  const series = await fn(`public.get_daily_series('2025-04-20')`);
  const last = series[series.length - 1];
  eq('series days', series.length, 96);
  eq('series cum regs', Number(last.cum_registrations), 2800);
  eq('series cum visitors', Number(last.cum_visitors), 2050);
  eq('series cum spend', Number(last.cum_spend), 274000);
  eq('series cum confirmed', Number(last.cum_confirmed), 2500);
  const ck = await fn(`public.get_checkin_summary('2025-04-20')`);
  eq('checkin unique', Number(ck.unique_verified_external_visitors), 2050);
  eq('both days', Number(ck.visited_both_days), 725);
  console.log('checkins', JSON.stringify(ck));
  const eng = await fn(`public.get_engagement_summary('2025-04-20')`);
  console.log('engagement totals', eng.totals_by_type);

  // ---- simulator ----
  const sim = await fn(`public.simulate_reallocation('2025-04-20','C02','C05',30000)`);
  console.log('sim', JSON.stringify(sim));

  // ---- read-only query guard ----
  const q = await fn(`public.run_readonly_query($1)`, ['select status, count(*) n from registration_history group by 1 order by 2 desc']);
  console.log('query ok', JSON.stringify(q));
  for (const bad of ['delete from tasks', 'select 1; delete from tasks', 'with x as (delete from tasks returning *) select * from x', 'select * from (select 1) s; drop table tasks']) {
    try { await fn(`public.run_readonly_query($1)`, [bad]); eq(`blocked: ${bad}`, 'allowed', 'blocked'); }
    catch (e: any) { eq(`blocked: ${bad}`, 'blocked', 'blocked'); }
  }
  // STABLE guard even if keyword filter is bypassed via function call
  await db.exec(`create or replace function public.evil() returns int language plpgsql volatile as $$ begin delete from public.tasks; return 1; end $$;`);
  try { await fn(`public.run_readonly_query($1)`, ['select public.evil()']); eq('stable guard', 'allowed', 'blocked'); }
  catch (e: any) { eq('stable guard', 'blocked', 'blocked'); console.log('   ', e.message); }
  eq('tasks intact', Number((await one('select count(*) n from tasks')).n), 10);

  // ---- edits flow into analytics + audit log ----
  await db.query(`update campaigns set status='stopped', updated_by='user' where campaign_id='C02'`);
  await db.query(`insert into daily_marketing (activity_id, campaign_id, activity_date, marketing_spend_inr, source) values ('APP-1','C05','2025-04-01',5000,'app')`);
  const ov2 = await fn(`public.get_overview('2025-04-20')`);
  eq('spend after edit', Number(ov2.actuals.marketing_spend_inr), 279000);
  const cm2 = await fn(`public.get_campaign_metrics('2025-04-20')`);
  eq('stopped signal', cm2.campaigns.find((c: any) => c.campaign_id === 'C02').signal, 'stopped');
  const log = (await db.query<any>(`select table_name, op, row_id, actor, changes from activity_log order by log_id`)).rows;
  console.log('log', JSON.stringify(log));
  eq('log entries', log.length, 2);
  await db.query(`select public.reset_demo()`);
  const ov3 = await fn(`public.get_overview('2025-04-20')`);
  eq('spend after reset', Number(ov3.actuals.marketing_spend_inr), 274000);
  eq('log cleared', Number((await one('select count(*) n from activity_log')).n), 0);
  eq('tasks after reset', Number((await one('select count(*) n from tasks')).n), 10);
  const dq = await fn(`public.get_data_quality()`);
  console.log('dq', JSON.stringify(dq));

  console.log(failures ? `\n${failures} FAILURES` : '\nALL CHECKS PASSED');
  process.exit(failures ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
