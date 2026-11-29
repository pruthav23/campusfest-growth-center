// Model adapters. Gemini (default, free tier) or any OpenAI-compatible endpoint (e.g. Groq, OpenRouter).
import type { ToolDecl } from './tools.js';

export interface ChatMsg { role: 'user' | 'assistant'; content: string }
export interface ToolCall { id: string; name: string; args: Record<string, unknown> }
export interface LlmTurn { text: string; calls: ToolCall[] }
export interface LlmSession {
  send(opts?: { noTools?: boolean }): Promise<LlmTurn>;
  addToolResults(results: { call: ToolCall; result: unknown }[]): void;
  model: string;
}
export interface LlmEnv {
  provider?: string;                       // 'gemini' (default) | 'openai'
  geminiKey?: string; geminiModel?: string;
  openaiKey?: string; openaiBaseUrl?: string; openaiModel?: string;
}

export class LlmError extends Error { constructor(msg: string, public status = 500) { super(msg); } }

// ------------------------------------------------------------------ Gemini
function geminiSession(env: LlmEnv, system: string, history: ChatMsg[], tools: ToolDecl[]): LlmSession {
  if (!env.geminiKey) throw new LlmError('GEMINI_API_KEY is not set on the server.', 500);
  const candidates = [env.geminiModel, 'gemini-3.5-flash-lite', 'gemini-3.5-flash'].filter((m, i, a) => m && a.indexOf(m) === i) as string[];
  let modelIdx = 0;
  const contents: any[] = history.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  const session: LlmSession = {
    model: candidates[0],
    async send(opts = {}) {
      for (;;) {
        const model = candidates[modelIdx];
        session.model = model;
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': env.geminiKey! },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents,
            tools: [{ functionDeclarations: tools }],
            toolConfig: { functionCallingConfig: { mode: opts.noTools ? 'NONE' : 'AUTO' } },
            generationConfig: { temperature: 0.2, maxOutputTokens: 4096 },
          }),
        });
        const body: any = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = body?.error?.message ?? res.statusText;
          // model unavailable for this key -> try the next one
          // retired model: follow Google's suggested replacement if the error names one, else try the next candidate
          const suggested = msg.match(/use (?:models\/)?(gemini-[\w.-]+)/i)?.[1];
          if (suggested && !candidates.includes(suggested)) candidates.splice(modelIdx + 1, 0, suggested);
          if ((res.status === 404 || (res.status === 400 && /model/i.test(msg))) && modelIdx < candidates.length - 1) { modelIdx++; continue; }
          if (res.status === 429) throw new LlmError(`Gemini rate limit reached (${model}). Wait a minute and retry. ${msg}`, 429);
          throw new LlmError(`Gemini error ${res.status} (${model}): ${msg}`, res.status);
        }
        const cand = body.candidates?.[0];
        const content = cand?.content ?? { role: 'model', parts: [] };
        if (!content.role) content.role = 'model';
        contents.push(content);                                  // keep parts as-is (incl. thought signatures)
        const parts: any[] = content.parts ?? [];
        const text = parts.filter((p) => typeof p.text === 'string' && !p.thought).map((p) => p.text).join('').trim();
        const calls = parts.filter((p) => p.functionCall).map((p, i) => ({ id: `${p.functionCall.name}-${contents.length}-${i}`, name: p.functionCall.name, args: p.functionCall.args ?? {} }));
        if (!text && !calls.length && cand?.finishReason && cand.finishReason !== 'STOP')
          return { text: `The model stopped early (${cand.finishReason}). Please rephrase or ask a narrower question.`, calls: [] };
        return { text, calls };
      }
    },
    addToolResults(results) {
      contents.push({ role: 'user', parts: results.map(({ call, result }) => ({ functionResponse: { name: call.name, response: { result } } })) });
    },
  };
  return session;
}

// ------------------------------------------------------------------ OpenAI-compatible
function toJsonSchema(s: any): any {
  if (!s || typeof s !== 'object') return s;
  const out: any = {};
  for (const [k, v] of Object.entries(s)) {
    if (k === 'type' && typeof v === 'string') out.type = v.toLowerCase();
    else if (k === 'properties') out.properties = Object.fromEntries(Object.entries(v as any).map(([pk, pv]) => [pk, toJsonSchema(pv)]));
    else if (k === 'items') out.items = toJsonSchema(v);
    else out[k] = v;
  }
  return out;
}
function openaiSession(env: LlmEnv, system: string, history: ChatMsg[], tools: ToolDecl[]): LlmSession {
  if (!env.openaiKey) throw new LlmError('OPENAI_API_KEY is not set on the server.', 500);
  const base = (env.openaiBaseUrl ?? 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = env.openaiModel ?? 'gpt-4o-mini';
  const messages: any[] = [{ role: 'system', content: system }, ...history.map((m) => ({ role: m.role, content: m.content }))];
  const fns = tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: toJsonSchema(t.parameters) } }));
  return {
    model,
    async send(opts = {}) {
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.openaiKey}` },
        body: JSON.stringify({ model, messages, tools: opts.noTools ? undefined : fns, temperature: 0.2 }),
      });
      const body: any = await res.json().catch(() => ({}));
      if (!res.ok) throw new LlmError(`Model error ${res.status}: ${body?.error?.message ?? res.statusText}`, res.status);
      const msg = body.choices?.[0]?.message ?? { role: 'assistant', content: '' };
      messages.push(msg);
      const calls = (msg.tool_calls ?? []).map((c: any) => {
        let args = {}; try { args = JSON.parse(c.function.arguments || '{}'); } catch { /* keep empty */ }
        return { id: c.id, name: c.function.name, args };
      });
      return { text: (msg.content ?? '').trim(), calls };
    },
    addToolResults(results) {
      for (const { call, result } of results) messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
    },
  };
}

export function createSession(env: LlmEnv, system: string, history: ChatMsg[], tools: ToolDecl[]): LlmSession {
  return (env.provider ?? 'gemini') === 'openai' ? openaiSession(env, system, history, tools) : geminiSession(env, system, history, tools);
}
