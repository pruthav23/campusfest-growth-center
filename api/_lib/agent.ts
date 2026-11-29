// The analyst loop: model -> tool calls -> results -> model, until it answers.
import { TOOL_DECLS, executeTool, type Proposal } from './tools.js';
import { systemPrompt } from './prompt.js';
import { createSession, type ChatMsg, type LlmEnv, type LlmSession } from './llm.js';
import type { Db } from './db.js';

export interface TraceItem { tool: string; args: Record<string, unknown>; ok: boolean; ms: number; error?: string; preview?: string }
export interface AgentResult { reply: string; trace: TraceItem[]; proposals: Proposal[]; model: string }

const MAX_STEPS = 8;
const MAX_RESULT_CHARS = 24000;

function shrink(result: unknown): unknown {
  const s = JSON.stringify(result);
  if (s && s.length > MAX_RESULT_CHARS) return { truncated: true, note: `Result too large (${s.length} chars); narrow the request.`, head: s.slice(0, MAX_RESULT_CHARS) };
  return result;
}

export async function runAgent(opts: {
  messages: ChatMsg[]; asOf: string; db: Db; env: LlmEnv;
  sessionFactory?: (system: string, history: ChatMsg[]) => LlmSession;      // injectable for tests
}): Promise<AgentResult> {
  const history = opts.messages.slice(-16).filter((m) => m.content?.trim());
  const system = systemPrompt(opts.asOf);
  const session = opts.sessionFactory ? opts.sessionFactory(system, history) : createSession(opts.env, system, history, TOOL_DECLS);
  const trace: TraceItem[] = [];
  const ctx = { db: opts.db, asOf: opts.asOf, proposals: [] as Proposal[] };

  for (let step = 0; step < MAX_STEPS; step++) {
    const turn = await session.send();
    if (!turn.calls.length) return { reply: turn.text || 'I could not produce an answer. Please rephrase the question.', trace, proposals: ctx.proposals, model: session.model };
    const results = await Promise.all(turn.calls.map(async (call) => {
      const t0 = Date.now();
      try {
        const result = shrink(await executeTool(call.name, call.args ?? {}, ctx));
        trace.push({ tool: call.name, args: call.args, ok: true, ms: Date.now() - t0, preview: JSON.stringify(result).slice(0, 300) });
        return { call, result };
      } catch (e: any) {
        const error = e?.message ?? String(e);
        trace.push({ tool: call.name, args: call.args, ok: false, ms: Date.now() - t0, error });
        return { call, result: { error } };
      }
    }));
    session.addToolResults(results);
  }
  const final = await session.send({ noTools: true });
  return { reply: final.text || 'I ran out of analysis steps. Try a narrower question.', trace, proposals: ctx.proposals, model: session.model };
}
