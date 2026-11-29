// "When would we have known?" Replays the same scale/fix/stop rules week by week on past data.
// For each campaign that ends flagged, finds the first week from which the warning never went away,
// and how much was spent after that point.
import { useState } from 'react';
import { History } from 'lucide-react';
import { db, metrics, type CampaignMetrics } from '../lib/api';
import { addDays, dmy, inr, lakh, money, num } from '../lib/format';
import { useApp } from '../state';
import { Button, Card, SignalBadge, Td, Th, Loading } from './ui';

type Row = { id: string; name: string; finalSignal: string; flagDate: string | null; flagSignal: string | null; spentAfter: number; ownCpv: number };

export default function Backtest() {
  const { asOf } = useApp();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [best, setBest] = useState<{ name: string; cpv: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const run = async () => {
    setBusy(true); setErr('');
    try {
      const ev = await db.event();
      const lastDay = [asOf, addDays(String(ev.event_starts_at).slice(0, 10), -1)].sort()[0];
      const dates: string[] = [];
      for (let d = addDays(ev.history_start, 14); d <= lastDay; d = addDays(d, 7)) dates.push(d);
      if (dates[dates.length - 1] !== lastDay) dates.push(lastDay);
      const weekly: CampaignMetrics[] = await Promise.all(dates.map((d) => metrics.campaigns(d)));
      const final = await metrics.campaigns(asOf);
      const flagged = (s: string) => s === 'stop' || s === 'fix';
      const out: Row[] = final.campaigns.map((c) => {
        let flagIdx = -1;
        if (flagged(c.signal)) for (let i = weekly.length - 1; i >= 0; i--) {
          const w = weekly[i].campaigns.find((x) => x.campaign_id === c.campaign_id);
          if (w && flagged(w.signal)) flagIdx = i; else break;      // walk back while the warning held
        }
        const w = flagIdx >= 0 ? weekly[flagIdx].campaigns.find((x) => x.campaign_id === c.campaign_id)! : null;
        return { id: c.campaign_id, name: c.campaign_name, finalSignal: c.signal, flagDate: flagIdx >= 0 ? dates[flagIdx] : null, flagSignal: w?.signal ?? null,
                 spentAfter: w ? Number(c.spend) - Number(w.spend) : 0, ownCpv: Number(c.cost_per_visitor ?? 0) };
      }).sort((a, b) => b.spentAfter - a.spentAfter);
      const b = final.campaigns.filter((c) => c.signal === 'scale' && c.cost_per_visitor).sort((x, y) => Number(x.cost_per_visitor) - Number(y.cost_per_visitor))[0];
      setBest(b ? { name: b.campaign_name, cpv: Number(b.cost_per_visitor) } : null);
      setRows(out);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  const flaggedRows = rows?.filter((r) => r.flagDate) ?? [];
  const saved = flaggedRows.reduce((a, r) => a + Math.max(0, r.spentAfter), 0);
  // net estimate: visitors the money could have bought at the cheapest campaign's cost (×1.5 for scaling)
  // minus the visitors it actually bought where it was spent
  const net = best ? Math.round(flaggedRows.reduce((a, r) => a + Math.max(0, r.spentAfter) / (best.cpv * 1.5) - (r.ownCpv ? Math.max(0, r.spentAfter) / r.ownCpv : 0), 0)) : 0;
  const first = [...flaggedRows].sort((a, b) => String(a.flagDate).localeCompare(String(b.flagDate)))[0];
  const takeaway = rows === null ? 'Run it to see how early these rules would have warned you, using only what was known each week.'
    : !flaggedRows.length ? 'No campaign ends with a warning, so no money was spent against one.'
    : `The rules warned from ${dmy(first.flagDate)}, yet ${money(saved)} more went to warned campaigns${best && net > 0 ? `. Spent on ${best.name} instead: roughly +${num(net)} visitors net (rough estimate).` : '.'}`;

  return (
    <Card title="When would we have known?" takeaway={takeaway}
          subtitle="Replays the same scale / fix / stop rules on each past week, using only what was known that week. For each campaign that ends with a warning, it finds the first week from which the warning never went away, and adds up the money spent after it. Net visitors = what that money could have bought at the cheapest campaign's cost (×1.5 for scaling) minus what it actually bought. Early weeks lean pessimistic, because confirmations lag behind spend.">
      {rows === null ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={run} disabled={busy}><History className="h-4 w-4" />{busy ? 'Replaying each week…' : 'Run the back-test'}</Button>
          {busy && <Loading label="Checking every week up to the selected date" />}
          {err && <p role="alert" className="text-sm text-bad-text">{err}</p>}
        </div>
      ) : (
        <table className="w-full">
          <thead className="border-y border-line bg-surface-2"><tr><Th>Campaign</Th><Th>Warned from</Th><Th right>Spent after warning</Th></tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id}>
                <Td><span className="font-semibold">{r.name}</span></Td>
                <Td>{r.flagDate ? <span className="inline-flex flex-wrap items-center gap-2"><SignalBadge signal={r.flagSignal ?? 'fix'} small /><span className="num">{dmy(r.flagDate)}</span></span> : <span className="text-muted">No warning at the end</span>}</Td>
                <Td right className={r.spentAfter > 0 && r.flagDate ? 'font-semibold text-bad-text' : ''}>{r.flagDate ? lakh(r.spentAfter) : '–'}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {rows !== null && best && <p className="mt-2 text-xs text-muted">Cheapest campaign now: {best.name} at {inr(best.cpv)} a visitor.</p>}
    </Card>
  );
}
