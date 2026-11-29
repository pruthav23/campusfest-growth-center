// Local stand-in for Supabase's REST API (PostgREST subset used by the app), backed by PGlite.
// Lets the real frontend + supabase-js + /api/chat run end to end without network access.
// Usage: tsx tests/mock-postgrest.ts [--empty]   (listens on :54321)
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const pg = new PGlite();
await pg.exec(`create role anon; create role authenticated;`);
await pg.exec(readFileSync('supabase/schema.sql', 'utf8'));
console.log('schema loaded (empty database)');

const META = new Set(['select', 'order', 'limit', 'offset', 'columns', 'on_conflict']);
const ident = (s: string) => { if (!/^[a-z_][a-z0-9_]*$/i.test(s)) throw new Error(`bad identifier ${s}`); return `"${s}"`; };

function where(params: URLSearchParams, args: unknown[]) {
  const w: string[] = [];
  for (const [k, v] of params) {
    if (META.has(k)) continue;
    const m = v.match(/^(eq|neq|gt|gte|lt|lte|is)\.(.*)$/);
    if (!m) throw new Error(`unsupported filter ${k}=${v}`);
    if (m[1] === 'is') { w.push(`${ident(k)} is ${m[2] === 'null' ? 'null' : 'not null'}`); continue; }
    args.push(m[2]);
    w.push(`${ident(k)}::text ${{ eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' }[m[1]]} $${args.length}`);
  }
  return w.length ? ` where ${w.join(' and ')}` : '';
}
function order(params: URLSearchParams) {
  const o = params.get('order'); if (!o) return '';
  return ' order by ' + o.split(',').map((p) => { const [c, dir, nulls] = p.split('.'); return `${ident(c)} ${dir === 'desc' ? 'desc' : 'asc'}${nulls === 'nullsfirst' ? ' nulls first' : nulls === 'nullslast' ? ' nulls last' : ''}`; }).join(', ');
}

async function handle(req: http.IncomingMessage, body: string) {
  const url = new URL(req.url!, 'http://x');
  const path = url.pathname.replace(/^\/rest\/v1\//, '');
  const prefer = String(req.headers.prefer ?? '');
  if (path.startsWith('rpc/')) {
    const fn = path.slice(4); const a = JSON.parse(body || '{}'); const keys = Object.keys(a);
    const r = await pg.query<any>(`select public.${ident(fn)}(${keys.map((k, i) => `${ident(k)} => $${i + 1}`).join(', ')}) as r`, keys.map((k) => (a[k] === null ? null : typeof a[k] === 'object' ? JSON.stringify(a[k]) : a[k])));
    return { status: 200, json: r.rows[0]?.r ?? null };
  }
  const table = `public.${ident(path)}`;
  const args: unknown[] = [];
  if (req.method === 'GET') {
    const lim = url.searchParams.get('limit');
    const sql = `select coalesce(jsonb_agg(t), '[]'::jsonb) j from (select * from ${table}${where(url.searchParams, args)}${order(url.searchParams)}${lim ? ` limit ${Number(lim)}` : ''}) t`;
    return { status: 200, json: (await pg.query<any>(sql, args)).rows[0].j };
  }
  const ret = prefer.includes('return=representation');
  if (req.method === 'POST') {
    const rows = [].concat(JSON.parse(body));
    const cols = [...new Set(rows.flatMap((r: any) => Object.keys(r)))];
    const c = cols.map(ident).join(',');
    args.push(JSON.stringify(rows));
    const sql = `with ins as (insert into ${table} (${c}) select ${c} from json_populate_recordset(null::${table}, $1::json) returning *) select coalesce(jsonb_agg(ins), '[]'::jsonb) j from ins`;
    const j = (await pg.query<any>(sql, args)).rows[0].j;
    return { status: 201, json: ret ? j : null };
  }
  if (req.method === 'PATCH') {
    const obj = JSON.parse(body); const cols = Object.keys(obj);
    args.push(JSON.stringify(obj));
    const sql = `with u as (update ${table} set (${cols.map(ident).join(',')}) = (select ${cols.map(ident).join(',')} from json_populate_record(null::${table}, $1::json))${where(url.searchParams, args)} returning *) select coalesce(jsonb_agg(u), '[]'::jsonb) j from u`;
    const fixed = cols.length === 1 ? sql.replace(/set \(([^)]+)\) = \(select ([^ ]+) from/, 'set $1 = (select $2 from') : sql;
    const j = (await pg.query<any>(fixed, args)).rows[0].j;
    return { status: 200, json: ret ? j : null };
  }
  if (req.method === 'DELETE') {
    const sql = `with d as (delete from ${table}${where(url.searchParams, args)} returning *) select coalesce(jsonb_agg(d), '[]'::jsonb) j from d`;
    const j = (await pg.query<any>(sql, args)).rows[0].j;
    return { status: 200, json: ret ? j : null };
  }
  return { status: 405, json: { message: 'method not allowed' } };
}

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
               'access-control-allow-headers': 'apikey,authorization,content-type,prefer,x-client-info,accept-profile,content-profile,range,x-supabase-api-version',
               'access-control-expose-headers': 'content-range' };
let chain = Promise.resolve();
http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    chain = chain.then(async () => {
      try {
        const out = await handle(req, body);
        res.writeHead(out.status, { ...cors, 'content-type': 'application/json' });
        res.end(out.json === null ? '' : JSON.stringify(out.json));
      } catch (e: any) {
        console.error(req.method, req.url, e.message);
        res.writeHead(400, { ...cors, 'content-type': 'application/json' });
        res.end(JSON.stringify({ message: e.message, code: e.code ?? 'PGRST', details: null, hint: null }));
      }
    });
  });
}).listen(54321, () => console.log('mock PostgREST on :54321'));
