import { useState } from 'react';
import { Plus, Sparkles, Trash2, CalendarClock } from 'lucide-react';
import { db, type Task } from '../lib/api';
import { dmy, dmyTime } from '../lib/format';
import { useApp, useLoad } from '../state';
import { Button, Card, Chip, Chips, ErrorBox, Field, Input, Loading, Modal, Select, Textarea, cx, navKeys, itemProps } from '../components/ui';
import DateField from '../components/DateField';
import { Facts, Section, Sources } from '../components/DetailCard';

const STATUSES: Task['status'][] = ['todo', 'in_progress', 'blocked', 'done'];
const LABEL: Record<string, string> = { todo: 'To do', in_progress: 'In progress', blocked: 'Blocked', done: 'Done' };

export default function Tasks() {
  const app = useApp();
  const { asOf, refresh, toast, openChat } = app;
  const tasks = useLoad(() => db.tasks(), []);
  const campaigns = useLoad(() => db.campaigns(), []);
  const [filter, setFilter] = useState({ owner: '', campaign: '', overdue: false, ai: false });
  const [creating, setCreating] = useState(false);
  if (tasks.error) return <ErrorBox error={tasks.error} />;
  if (!tasks.data) return <Loading />;
  const cname = (id: string | null) => campaigns.data?.find((c) => c.campaign_id === id)?.campaign_name ?? (id ?? 'Event-wide');
  const isOverdue = (t: Task) => t.status !== 'done' && !!t.due_date && t.due_date < asOf;
  const owners = [...new Set(tasks.data.map((t) => t.owner_name).filter(Boolean))] as string[];
  const shown = tasks.data.filter((t) => (!filter.owner || t.owner_name === filter.owner) && (!filter.campaign || (t.campaign_id ?? '') === filter.campaign) && (!filter.overdue || isOverdue(t)) && (!filter.ai || t.created_by === 'ai'));
  const overdue = tasks.data.filter(isOverdue).length;
  const move = async (t: Task, status: Task['status']) => { try { await db.updateTask(t.task_id, { status }); refresh(); } catch (e: any) { toast(e.message, 'error'); } };
  const remove = async (t: Task) => { if (!confirm(`Delete "${t.title}"?`)) return; try { await db.deleteTask(t.task_id); app.closeDetail(); toast('Task deleted.'); refresh(); } catch (e: any) { toast(e.message, 'error'); } };
  const open = (t: Task) => app.openDetail({ key: `t-${t.task_id}`, title: t.title, subtitle: `Task #${t.task_id} · ${LABEL[t.status]} · ${t.priority} priority`,
    body: <>
      <Facts items={[['Owner', t.owner_name ?? 'Unassigned'], ['Due', `${dmy(t.due_date)}${isOverdue(t) ? ' ▼ overdue' : ''}`], ['Campaign', cname(t.campaign_id)], ['Created by', t.created_by === 'ai' ? 'AI (confirmed by user)' : t.created_by]]} />
      {t.description && <Section title="Description"><p className="text-sm text-ink-2">{t.description}</p></Section>}
      {t.source_insight && <Section title="Why (data behind it)"><p className="border-l-4 border-brand pl-3 text-sm text-ink-2">{t.source_insight}</p></Section>}
      <Section title="Edit"><TaskForm initial={t} onDone={() => app.closeDetail()} /></Section>
      <Section title="Sources"><Sources items={[`tasks row #${t.task_id}`, `created ${dmyTime(t.created_at)}, updated ${dmyTime(t.updated_at)}`, 'Change log: Data & settings → Change log']} /></Section>
      <Button variant="danger" onClick={() => remove(t)}><Trash2 className="h-4 w-4" />Delete task</Button>
    </> });

  return (
    <div className="space-y-5">
      <Card title="Execution board" subtitle={`"Today" is the selected date (${dmy(asOf)}): ${overdue} open task${overdue === 1 ? ' is' : 's are'} overdue.`}
            action={<><Button size="sm" variant="ghost" onClick={() => openChat('Review our open and overdue tasks against current campaign performance. What is missing or should be re-prioritised?')}><Sparkles className="h-4 w-4" />Review with AI</Button>
                      <Button size="sm" variant="primary" onClick={() => setCreating(true)}><Plus className="h-4 w-4" />New task</Button></>}>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Owner"><Select className="!w-auto" value={filter.owner} onChange={(e) => setFilter({ ...filter, owner: e.target.value })}><option value="">All owners</option>{owners.map((o) => <option key={o}>{o}</option>)}</Select></Field>
          <Field label="Campaign"><Select className="!w-auto max-w-full" value={filter.campaign} onChange={(e) => setFilter({ ...filter, campaign: e.target.value })}><option value="">All campaigns</option>{(campaigns.data ?? []).map((c) => <option key={c.campaign_id} value={c.campaign_id}>{c.campaign_name}</option>)}</Select></Field>
          <Chips label="Quick filters">
            <Chip active={filter.overdue} onClick={() => setFilter({ ...filter, overdue: !filter.overdue })}>▼ Overdue only</Chip>
            <Chip active={filter.ai} onClick={() => setFilter({ ...filter, ai: !filter.ai })}>✦ Created by AI</Chip>
          </Chips>
        </div>
      </Card>
      <div className="@container"><div className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-4">
        {STATUSES.map((s) => {
          const col = shown.filter((t) => t.status === s);
          return (
            <section key={s} aria-label={LABEL[s]} className="min-w-0 rounded-xl bg-surface-2 p-3 ring-1 ring-line">
              <h2 className="mb-2 flex items-center justify-between px-1 text-sm font-bold uppercase tracking-wide text-ink-2">{LABEL[s]}<span className="num font-normal text-muted">{col.length}</span></h2>
              <ul className="space-y-2" onKeyDown={navKeys}>
                {col.map((t) => (
                  <li key={t.task_id} className="rounded-lg bg-surface p-3 ring-1 ring-line">
                    <div {...itemProps(() => open(t), `${t.title}. ${LABEL[t.status]}, due ${dmy(t.due_date)}${isOverdue(t) ? ', overdue' : ''}. Open details`)} className="cursor-pointer rounded">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold leading-snug">{t.title}</p>
                        <span className={cx('shrink-0 rounded px-1.5 py-0.5 text-xs font-bold uppercase', t.priority === 'high' ? 'bg-bad-soft text-bad-text' : 'bg-surface-2 text-muted')}>{t.priority === 'high' ? '! ' : ''}{t.priority}</span>
                      </div>
                      {t.description && <p className="mt-1 line-clamp-2 text-xs text-muted">{t.description}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                        <span>{t.owner_name ?? 'Unassigned'}</span><span aria-hidden>·</span><span>{cname(t.campaign_id)}</span>
                        <span className={cx('inline-flex items-center gap-0.5', isOverdue(t) && 'font-bold text-bad-text')}><CalendarClock className="h-3 w-3" aria-hidden />{dmy(t.due_date)}{isOverdue(t) ? ' ▼ overdue' : ''}</span>
                        {t.created_by === 'ai' && <span className="rounded bg-brand-soft px-1 text-brand-text">✦ AI</span>}
                      </div>
                    </div>
                    <Select aria-label={`Status of ${t.title}`} className="mt-2 !w-full !text-xs" value={t.status} onChange={(e) => move(t, e.target.value as Task['status'])}>{STATUSES.map((x) => <option key={x} value={x}>{LABEL[x]}</option>)}</Select>
                  </li>
                ))}
                {col.length === 0 && <li className="px-1 py-3 text-xs text-muted">Nothing here.</li>}
              </ul>
            </section>
          );
        })}
      </div></div>
      <Modal open={creating} onClose={() => setCreating(false)} title="New task"><TaskForm initial={{}} onDone={() => setCreating(false)} /></Modal>
    </div>
  );
}

export function TaskForm({ initial, onDone }: { initial: Partial<Task>; onDone: () => void }) {
  const { refresh, toast, asOf } = useApp();
  const campaigns = useLoad(() => db.campaigns(), []);
  const team = useLoad(() => db.team(), []);
  const [f, setF] = useState({ title: initial.title ?? '', description: initial.description ?? '', campaign_id: initial.campaign_id ?? '', owner_name: initial.owner_name ?? '',
    due_date: initial.due_date ?? asOf, status: initial.status ?? 'todo', priority: initial.priority ?? 'medium' });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const row = { ...f, campaign_id: f.campaign_id || null, owner_name: f.owner_name || null, due_date: f.due_date || null, description: f.description || null };
    try {
      if (initial.task_id) await db.updateTask(initial.task_id, row as Partial<Task>); else await db.createTask({ ...(row as Partial<Task>), created_by: 'user' });
      toast(initial.task_id ? 'Task updated.' : 'Task created.'); refresh(); onDone();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const owners = [...new Set([...(team.data ?? []).map((t) => t.owner_name), f.owner_name].filter(Boolean))];
  return (
    <div className="space-y-3">
      <Field label="Title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="What needs to happen" /></Field>
      <Field label="Description / success criterion"><Textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Campaign"><Select value={f.campaign_id} onChange={(e) => setF({ ...f, campaign_id: e.target.value })}><option value="">Event-wide</option>{(campaigns.data ?? []).map((c) => <option key={c.campaign_id} value={c.campaign_id}>{c.campaign_name}</option>)}</Select></Field>
        <Field label="Owner"><Select value={f.owner_name} onChange={(e) => setF({ ...f, owner_name: e.target.value })}><option value="">Unassigned</option>{owners.map((o) => <option key={o}>{o}</option>)}</Select></Field>
        <Field label="Due date"><DateField label="Due date" value={f.due_date ?? asOf} onChange={(v) => setF({ ...f, due_date: v })} /></Field>
        <Field label="Priority"><Select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as Task['priority'] })}>{['high', 'medium', 'low'].map((p) => <option key={p}>{p}</option>)}</Select></Field>
        <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Task['status'] })}>{STATUSES.map((s) => <option key={s} value={s}>{LABEL[s]}</option>)}</Select></Field>
      </div>
      <div className="flex flex-wrap justify-end gap-2 pt-1"><Button onClick={onDone}>Cancel</Button><Button variant="primary" disabled={busy || !f.title.trim()} onClick={save}>{initial.task_id ? 'Save' : 'Create task'}</Button></div>
    </div>
  );
}
