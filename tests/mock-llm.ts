// Scripted OpenAI-compatible model for UI testing only (no real intelligence).
// It issues realistic tool calls so the chat UI, evidence trace and confirm flow can be exercised offline.
import http from 'node:http';

function reply(messages: any[]) {
  const last = messages[messages.length - 1];
  const user = [...messages].reverse().find((m) => m.role === 'user')?.content?.toLowerCase() ?? '';
  const call = (name: string, args: object, i = 0) => ({ id: `call_${name}_${i}_${Date.now()}`, type: 'function', function: { name, arguments: JSON.stringify(args) } });
  if (last.role === 'tool') {
    const results = messages.filter((m) => m.role === 'tool').map((m) => { try { return JSON.parse(m.content); } catch { return {}; } });
    const sim = results.find((r) => r.net_visitors !== undefined);
    const cm = results.find((r) => r.campaigns);
    const ck = results.find((r) => r.never_admitted_by_campaign);
    const proposed = results.some((r) => r.status === 'pending_user_confirmation');
    if (sim && !proposed) return { tool_calls: [call('propose_budget_shift', { from_campaign: sim.from.campaign, to_campaign: sim.to.campaign, amount_inr: sim.amount_inr, rationale: `Simulated net +${sim.net_visitors} visitors (${sim.from.campaign} ₹${sim.from.cost_per_visitor}/visitor vs ${sim.to.campaign} ₹${sim.to.marginal_cost_per_visitor} marginal).` })] };
    if (ck && !proposed) return { tool_calls: [call('propose_create_task', { title: 'Fix ambassador pass verification before gates open', campaign: 'Campus Ambassadors', due_date: '2025-04-10', priority: 'high', description: 'Test every ambassador-issued QR on scanners; set up a manual verification desk.', rationale: `${ck.never_admitted_by_campaign[0]?.people} confirmed Campus Ambassadors registrants were denied or left pending and never admitted.` })] };
    let text = '';
    if (sim) text = `Moving **₹${sim.amount_inr.toLocaleString('en-IN')}** from ${sim.from.campaign} to ${sim.to.campaign} nets about **+${sim.net_visitors} visitors** (lose ${sim.from.visitors_lost}, gain ${sim.to.visitors_gained}).\n\n- Assumes the destination costs ${sim.to.marginal_cost_per_visitor} per extra visitor (1.5× its average).\n\nI've prepared a confirmation card below.\n\n_Source: reallocation simulator as of ${sim.as_of}_`;
    else if (ck) text = `All **${ck.never_admitted_by_campaign[0]?.people}** people who reached the gate but were never admitted came through **${ck.never_admitted_by_campaign[0]?.campaign}**. I've prepared a task card below.\n\n_Source: check-in summary_`;
    else if (cm) text = `| Campaign | Signal | ₹/visitor |\n|---|---|---|\n${cm.campaigns.map((c: any) => `| ${c.campaign_name} | ${c.signal} | ₹${Math.round(c.cost_per_visitor ?? 0)} |`).join('\n')}\n\n_Source: campaign metrics as of ${cm.as_of} (scripted test model)_`;
    else text = 'Done. _(scripted test model)_';
    return { content: text };
  }
  if (user.includes('college')) return { content: 'The data **cannot answer** which college sent the most visitors: people records have no college, city or demographic field. The closest proxy is the **College Partnerships** campaign as a whole, but that is a channel, not a college. To answer this, registration forms would need a college field.' };
  if (user.includes('move') || user.includes('realloc')) return { tool_calls: [call('simulate_reallocation', { from_campaign: 'Creator Partners', to_campaign: 'College Partnerships', amount_inr: 30000 })] };
  if (user.includes('gate')) return { tool_calls: [call('get_checkin_summary', {})] };
  return { tool_calls: [call('get_overview', {}, 0), call('get_campaign_metrics', {}, 1)] };
}

http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const { messages } = JSON.parse(body || '{}');
    const msg = { role: 'assistant', content: null, ...reply(messages) };
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: msg, finish_reason: msg.tool_calls ? 'tool_calls' : 'stop' }] }));
  });
}).listen(54322, () => console.log('mock LLM on :54322'));
