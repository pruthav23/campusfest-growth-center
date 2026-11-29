// Minimal data-access interface used by the AI tools, so the same tool code runs
// against Supabase in production and against PGlite in tests.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface Db {
  rpc(fn: string, args?: Record<string, unknown>): Promise<any>;
  select(table: string, opts?: { eq?: Record<string, unknown>; order?: { col: string; asc?: boolean }; limit?: number }): Promise<any[]>;
}

export function supabaseDb(url: string, key: string): Db {
  const sb: SupabaseClient = createClient(url, key, { auth: { persistSession: false } });
  return {
    async rpc(fn, args = {}) {
      const { data, error } = await sb.rpc(fn, args);
      if (error) throw new Error(error.message);
      return data;
    },
    async select(table, opts = {}) {
      let q = sb.from(table).select('*');
      for (const [k, v] of Object.entries(opts.eq ?? {})) q = v === null ? q.is(k, null) : q.eq(k, v as string);
      if (opts.order) q = q.order(opts.order.col, { ascending: opts.order.asc ?? true });
      if (opts.limit) q = q.limit(opts.limit);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  };
}
