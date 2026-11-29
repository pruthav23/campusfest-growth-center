// Vercel serverless function: POST /api/chat  { messages: [{role, content}], asOf: 'YYYY-MM-DD' }
import { runAgent } from './_lib/agent.js';
import { supabaseDb } from './_lib/db.js';
import { LlmError } from './_lib/llm.js';

export function envFromProcess() {
  const e = process.env;
  return {
    supabaseUrl: (e.SUPABASE_URL ?? e.VITE_SUPABASE_URL ?? '').trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, ''),
    supabaseKey: (e.SUPABASE_PUBLISHABLE_KEY ?? e.SUPABASE_ANON_KEY ?? e.VITE_SUPABASE_ANON_KEY ?? '').trim(),
    llm: {
      provider: e.LLM_PROVIDER ?? 'gemini',
      geminiKey: e.GEMINI_API_KEY, geminiModel: e.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      openaiKey: e.OPENAI_API_KEY, openaiBaseUrl: e.OPENAI_BASE_URL, openaiModel: e.OPENAI_MODEL,
    },
  };
}

export async function handleChat(body: any) {
  const env = envFromProcess();
  if (!env.supabaseUrl || !env.supabaseKey) return { status: 500, json: { error: 'Supabase URL/key are not configured on the server.' } };
  const messages = Array.isArray(body?.messages) ? body.messages
    .filter((m: any) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m: any) => ({ role: m.role, content: m.content.slice(0, 8000) })) : [];
  // Gemini expects alternating turns starting with the user: merge consecutive same-role messages.
  const merged: { role: 'user' | 'assistant'; content: string }[] = [];
  for (const m of messages) {
    const last = merged[merged.length - 1];
    if (last && last.role === m.role) last.content += `\n\n${m.content}`; else merged.push({ ...m });
  }
  while (merged.length && merged[0].role !== 'user') merged.shift();
  if (!merged.length || merged[merged.length - 1].role !== 'user') return { status: 400, json: { error: 'Send messages ending with a user message.' } };
  const asOf = /^\d{4}-\d{2}-\d{2}$/.test(body?.asOf ?? '') ? body.asOf : '2025-04-20';
  try {
    const result = await runAgent({ messages: merged, asOf, db: supabaseDb(env.supabaseUrl, env.supabaseKey), env: env.llm });
    return { status: 200, json: result };
  } catch (e: any) {
    const status = e instanceof LlmError ? e.status : 500;
    return { status, json: { error: e?.message ?? String(e) } };
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') { res.status(405).json({ error: 'POST only' }); return; }
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body;
  const out = await handleChat(body);
  res.status(out.status).json(out.json);
}

export const config = { maxDuration: 60 };
