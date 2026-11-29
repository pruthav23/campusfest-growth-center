// Parses the RISA attendee workbook (xlsx or the CSV-style sheet names) into
// clean table rows for the database. Pure function: no network, no DOM.
import * as XLSX from 'xlsx';

export type TableName =
  | 'event_info' | 'targets' | 'campaigns' | 'daily_marketing' | 'people'
  | 'interactions' | 'registrations' | 'registration_history' | 'checkins';

type Kind = 'text' | 'int' | 'ts' | 'date' | 'bool';
interface TableSpec {
  table: TableName;
  sheets: string[];             // accepted sheet names (normalised)
  key: string | null;           // stable source ID used for de-duplication
  required: string[];
  cols: Record<string, Kind>;   // db column -> type (source header has the same name)
}

export const SPECS: TableSpec[] = [
  { table: 'event_info', sheets: ['event', 'event.csv'], key: 'event_name', required: ['event_name'],
    cols: { event_name: 'text', history_start: 'date', history_end: 'date', event_starts_at: 'ts',
            event_ends_at: 'ts', timezone: 'text', currency: 'text', fictional: 'bool' } },
  { table: 'targets', sheets: ['targets', 'targets.csv'], key: null, required: ['effective_at'],
    cols: { effective_at: 'ts', identified_external_people_goal: 'int', registration_goal: 'int',
            unique_external_visitors_goal: 'int', marketing_budget_inr: 'int', target_version: 'text' } },
  { table: 'campaigns', sheets: ['campaigns', 'campaigns.csv'], key: 'campaign_id', required: ['campaign_id', 'campaign_name'],
    cols: { campaign_id: 'text', campaign_name: 'text', channel: 'text', target_audience: 'text', objective: 'text',
            owner_id: 'text', owner_name: 'text', created_at: 'ts', planned_start_at: 'ts', planned_end_at: 'ts' } },
  { table: 'daily_marketing', sheets: ['daily marketing', 'campaign_daily', 'campaign_daily.csv'], key: 'activity_id',
    required: ['activity_id', 'campaign_id', 'activity_date'],
    cols: { activity_id: 'text', campaign_id: 'text', activity_date: 'date', impressions: 'int', clicks: 'int',
            reported_reach: 'int', landing_page_sessions: 'int', registration_starts: 'int',
            marketing_spend_inr: 'int', platform: 'text' } },
  { table: 'people', sheets: ['people', 'people.csv'], key: 'person_id', required: ['person_id'],
    cols: { person_id: 'text', person_name: 'text', person_type: 'text', first_seen_at: 'ts',
            first_touch_source: 'text', first_campaign_id: 'text' } },
  { table: 'interactions', sheets: ['interest and engagement', 'lead_interactions', 'lead_interactions.csv'],
    key: 'interaction_id', required: ['interaction_id', 'person_id'],
    cols: { interaction_id: 'text', person_id: 'text', campaign_id: 'text', occurred_at: 'ts', event_type: 'text', detail: 'text' } },
  { table: 'registrations', sheets: ['registrations', 'registrations.csv'], key: 'registration_id',
    required: ['registration_id', 'person_id'],
    cols: { registration_id: 'text', person_id: 'text', campaign_id: 'text', registered_at: 'ts' } },
  { table: 'registration_history', sheets: ['registration history', 'registration_history', 'registration_history.csv'],
    key: 'history_id', required: ['history_id', 'registration_id', 'status'],
    cols: { history_id: 'text', registration_id: 'text', person_id: 'text', campaign_id: 'text', effective_at: 'ts', status: 'text' } },
  { table: 'checkins', sheets: ['check-ins', 'checkins', 'checkins.csv'], key: 'event_id', required: ['event_id', 'person_id'],
    cols: { event_id: 'text', person_id: 'text', registration_id: 'text', campaign_id: 'text', occurred_at: 'ts',
            result: 'text', verification: 'text', source: 'text' } },
];

export interface SheetStats {
  sheet: string | null;
  source_rows: number;
  loaded_rows: number;
  exact_duplicates_removed: number;
  conflicting_duplicates_removed: number;   // same ID, different content: first row kept
  rows_missing_required: number;
}
export interface ParseResult {
  tables: Record<TableName, Record<string, unknown>[]>;
  stats: Record<TableName, SheetStats>;
  warnings: string[];
}

const pad = (n: number) => String(n).padStart(2, '0');

// Excel serial date -> wall-clock parts (independent of the browser's time zone)
function serialParts(v: number) {
  const ms = Math.round((v - 25569) * 86400) * 1000;
  const d = new Date(ms);
  return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds() };
}

export function toIstTimestamp(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') {
    const p = serialParts(v);
    return `${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}+05:30`;
  }
  if (v instanceof Date) {
    return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}T${pad(v.getHours())}:${pad(v.getMinutes())}:${pad(v.getSeconds())}+05:30`;
  }
  const s = String(v).trim();
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(s) && s.includes('T')) return s;          // already has an offset
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3]}T${pad(+(m[4] ?? 0))}:${m[5] ?? '00'}:${m[6] ?? '00'}+05:30`;
}

export function toDate(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') { const p = serialParts(v); return `${p.y}-${pad(p.mo)}-${pad(p.d)}`; }
  if (v instanceof Date) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  const m = String(v).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

function convert(v: unknown, k: Kind): unknown {
  if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) return null;
  switch (k) {
    case 'text': return String(v).trim();
    case 'int': { const n = Number(v); return Number.isFinite(n) ? Math.round(n) : null; }
    case 'ts': return toIstTimestamp(v);
    case 'date': return toDate(v);
    case 'bool': return typeof v === 'boolean' ? v : ['true', '1', 'yes'].includes(String(v).toLowerCase());
  }
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

export function parseWorkbook(data: ArrayBuffer | Uint8Array): ParseResult {
  const wb = XLSX.read(data, { type: 'array', cellDates: false });
  const sheetByNorm = new Map(wb.SheetNames.map((n) => [norm(n), n]));
  const tables = {} as ParseResult['tables'];
  const stats = {} as ParseResult['stats'];
  const warnings: string[] = [];

  for (const spec of SPECS) {
    const sheetName = spec.sheets.map((s) => sheetByNorm.get(s)).find(Boolean) ?? null;
    const st: SheetStats = { sheet: sheetName, source_rows: 0, loaded_rows: 0, exact_duplicates_removed: 0,
                             conflicting_duplicates_removed: 0, rows_missing_required: 0 };
    stats[spec.table] = st;
    tables[spec.table] = [];
    if (!sheetName) { warnings.push(`Sheet for "${spec.table}" not found; table left empty.`); continue; }

    const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], { defval: null, raw: true });
    st.source_rows = raw.length;
    const headers = new Set(Object.keys(raw[0] ?? {}).map((h) => h.trim()));
    for (const c of spec.required) if (!headers.has(c)) warnings.push(`Sheet "${sheetName}" is missing column "${c}".`);

    const seen = new Map<string, string>();
    for (const r of raw) {
      const clean: Record<string, unknown> = {};
      const trimmed: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(r)) trimmed[k.trim()] = v;
      for (const [col, kind] of Object.entries(spec.cols)) clean[col] = convert(trimmed[col], kind);
      if (spec.required.some((c) => clean[c] === null)) { st.rows_missing_required++; continue; }
      if (spec.key) {
        const id = String(clean[spec.key]);
        const sig = JSON.stringify(clean);
        const prev = seen.get(id);
        if (prev !== undefined) {
          if (prev === sig) st.exact_duplicates_removed++; else st.conflicting_duplicates_removed++;
          continue;
        }
        seen.set(id, sig);
      }
      tables[spec.table].push(clean);
    }
    st.loaded_rows = tables[spec.table].length;
    if (st.conflicting_duplicates_removed) warnings.push(`${sheetName}: ${st.conflicting_duplicates_removed} rows reused an existing ID with different values; the first was kept.`);
  }
  if (!tables.event_info.length) warnings.push('No event row found: phase and projections need event dates.');
  return { tables, stats, warnings };
}

export const LOAD_ORDER: TableName[] = ['event_info', 'targets', 'campaigns', 'daily_marketing', 'people',
  'interactions', 'registrations', 'registration_history', 'checkins'];
export const PRIMARY_KEY: Record<TableName, string | null> = Object.fromEntries(SPECS.map((s) => [s.table, s.key])) as Record<TableName, string | null>;
