// Test helper: a fully loaded PGlite database + a Db adapter matching api/_lib/db.ts
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { parseWorkbook, LOAD_ORDER, SPECS } from '../src/lib/importer';
import type { Db } from '../api/_lib/db.js';

export async function loadedDb(file = 'public/data/Attendee_Dataset.xlsx') {
  const pg = new PGlite();
  await pg.exec(`create role anon; create role authenticated;`);
  await pg.exec(readFileSync('supabase/schema.sql', 'utf8'));
  const parsed = parseWorkbook(readFileSync(file));
  for (const t of LOAD_ORDER) {
    const rows = parsed.tables[t]; if (!rows.length) continue;
    const cols = Object.keys(SPECS.find((s) => s.table === t)!.cols);
    await pg.query(`insert into public.${t} (${cols.join(',')}) select ${cols.join(',')} from json_populate_recordset(null::public.${t}, $1::json)`, [JSON.stringify(rows)]);
  }
  await pg.query(`select public.finish_import('original','Attendee_Dataset.xlsx',$1::jsonb)`, [JSON.stringify(parsed.stats)]);
  await pg.query(`select public.snapshot_as_seed()`);
  const db: Db = {
    async rpc(fn, args = {}) {
      const keys = Object.keys(args);
      const sql = `select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`;
      const res = await pg.query<any>(sql, keys.map((k) => (args as any)[k]));
      return res.rows[0].r;
    },
    async select(table, opts = {}) {
      const where: string[] = []; const params: unknown[] = [];
      for (const [k, v] of Object.entries(opts.eq ?? {})) { if (v === null) where.push(`${k} is null`); else { params.push(v); where.push(`${k} = $${params.length}`); } }
      const sql = `select * from public.${table}${where.length ? ' where ' + where.join(' and ') : ''}${opts.order ? ` order by ${opts.order.col} ${opts.order.asc === false ? 'desc' : 'asc'}` : ''}${opts.limit ? ` limit ${opts.limit}` : ''}`;
      return (await pg.query<any>(sql, params)).rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Date ? (/(_date|^due_date)$/.test(k) ? v.toISOString().slice(0, 10) : v.toISOString()) : v])));
    },
  };
  return { pg, db, parsed };
}
