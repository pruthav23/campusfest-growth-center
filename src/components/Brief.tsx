// "Brief me": the 4 things that matter right now, computed from live data (no AI needed),
// each with a one-click "Add as task" so insight becomes an owned action.
import { useEffect, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { db, metrics, type CampaignMetrics, type Overview } from '../lib/api';
import * as I from '../lib/insights';
import { addDays, dmy, money, signed } from '../lib/format';
import { useApp, useLoad } from '../state';
import { Button, Takeaway } from './ui';

type Item = { title: string; text: string; task?: { title: string; campaign_id: string | null; owner_name: string | null; priority: 'high' | 'medium' } };

export function openBrief(app: ReturnType<typeof useApp>, o: Overview, cm: CampaignMetrics) {
  app.openDetail({ key: `brief-${o.as_of}`, title: 'Your brief', subtitle: `What matters as of ${dmy(o.as_of)}, in plain words`, body: <BriefBody o={o} cm={cm} /> });
}

function BriefBody({ o, cm }: { o: Overview; cm: CampaignMetrics }) {
  const app = useApp();
  const tasks = useLoad(() => db.tasks(), []);
  const [sim, setSim] = useState<any>(null);
  const [added, setAdded] = useState<Record<number, boolean>>({});
  const worst = [...cm.campaigns].filter((c) => (c.signal === 'stop' || c.signal === 'fix') && c.cost_per_visitor !== null).sort((a, b) => Number(b.cost_per_visitor) - Number(a.cost_per_visitor))[0];
  const best = [...cm.campaigns].filter((c) => c.signal === 'scale').sort((a, b) => Number(a.cost_per_visitor) - Number(b.cost_per_visitor))[0];
  const amount = worst ? Math.max(5000, Math.min(30000, Math.round(Math.max(Number(worst.budget_inr ?? 0) - Number(worst.spend), Number(worst.budget_inr ?? 0) * 0.3) / 5000) * 5000)) : 0;
  useEffect(() => { if (worst && best) metrics.simulate(o.as_of, worst.campaign_id, best.campaign_id, amount).then(setSim).catch(() => setSim(null)); }, [o.as_of, worst?.campaign_id, best?.campaign_id, amount]);

  const stage = I.funnel(o);
  const leakTask = stage.includes('never registered') ? 'Follow up with interested people who haven’t registered'
    : stage.includes('didn’t confirm') ? 'Ask registered people to confirm their spot' : 'Send reconfirmation reminders 7 days and 1 day before the event';
  const items: Item[] = [
    { title: 'Where we stand', text: I.hero(o, cm) },
    { title: 'Biggest leak', text: stage, task: { title: leakTask, campaign_id: null, owner_name: null, priority: 'high' } },
    { title: 'Best money move', text: worst && best
        ? `Move ${money(amount)} from ${worst.campaign_name} to ${best.campaign_name}${sim && !sim.error ? `: about ${signed(sim.net_visitors)} visitors.` : '.'}`
        : I.signals(cm),
      task: worst && best ? { title: `Move ${money(amount)} from ${worst.campaign_name} to ${best.campaign_name}`, campaign_id: best.campaign_id, owner_name: best.owner_name, priority: 'high' } : undefined },
    { title: 'Do today', text: tasks.data ? I.tasks(tasks.data, o.as_of) : 'Loading tasks…' },
  ];
  const add = async (i: number, it: Item) => {
    if (!it.task) return;
    try {
      await db.createTask({ ...it.task, description: it.text, due_date: addDays(o.as_of, 2), status: 'todo', created_by: 'user', source_insight: `Brief (${dmy(o.as_of)}): ${it.text}` });
      setAdded((a) => ({ ...a, [i]: true })); app.toast('Task added to the board.'); app.refresh();
    } catch (e: any) { app.toast(e.message, 'error'); }
  };
  return (
    <ol className="space-y-3">
      {items.map((it, i) => (
        <li key={it.title} className="overflow-hidden rounded-xl bg-surface ring-1 ring-line">
          <div className="flex items-start gap-3 p-3">
            <span className="num grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand text-sm font-bold text-on-brand">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-text">{it.title}</p>
              <p className="mt-0.5 text-[0.95rem] text-ink">{it.text}</p>
            </div>
          </div>
          {it.task && <div className="flex justify-end border-t border-line px-3 py-1.5">
            <Button size="sm" variant={added[i] ? 'ghost' : 'secondary'} disabled={added[i]} onClick={() => add(i, it)}>{added[i] ? <><Check className="h-4 w-4" />Added</> : <><Plus className="h-4 w-4" />Add as task</>}</Button>
          </div>}
        </li>
      ))}
      <Takeaway className="rounded-xl">Read this every Monday. Each line is worked out from the live data and changes when the data does.</Takeaway>
    </ol>
  );
}
