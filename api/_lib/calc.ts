// Tiny safe arithmetic evaluator for the AI analyst (no eval).
// Supports + - * / ^, parentheses, unary minus, and min max round abs sqrt floor ceil sum avg.
type Tok = { t: 'num'; v: number } | { t: 'op'; v: string } | { t: 'id'; v: string };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  const s = src.replace(/₹/g, '');   // allow "₹274000" (no thousands separators: commas separate arguments)
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i; while (j < s.length && /[0-9.eE]/.test(s[j])) j++;
      const v = Number(s.slice(i, j)); if (!Number.isFinite(v)) throw new Error(`Bad number "${s.slice(i, j)}"`);
      out.push({ t: 'num', v }); i = j; continue;
    }
    if (/[a-z_]/i.test(c)) { let j = i; while (j < s.length && /[a-z_0-9]/i.test(s[j])) j++; out.push({ t: 'id', v: s.slice(i, j).toLowerCase() }); i = j; continue; }
    if ('+-*/^(),%'.includes(c)) { out.push({ t: 'op', v: c }); i++; continue; }
    throw new Error(`Unexpected character "${c}"`);
  }
  return out;
}

const FUNCS: Record<string, (a: number[]) => number> = {
  min: (a) => Math.min(...a), max: (a) => Math.max(...a), abs: (a) => Math.abs(a[0]), sqrt: (a) => Math.sqrt(a[0]),
  floor: (a) => Math.floor(a[0]), ceil: (a) => Math.ceil(a[0]), sum: (a) => a.reduce((x, y) => x + y, 0),
  avg: (a) => a.reduce((x, y) => x + y, 0) / a.length,
  round: (a) => { const p = 10 ** (a[1] ?? 0); return Math.round(a[0] * p) / p; },
};

export function evaluate(expr: string): number {
  const toks = tokenize(expr);
  let p = 0;
  const peek = () => toks[p];
  const eat = (v?: string) => { const t = toks[p++]; if (!t || (v && t.v !== v)) throw new Error(`Expected "${v}"`); return t; };
  const expr0 = (): number => { let v = term(); while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) { const o = eat().v; const r = term(); v = o === '+' ? v + r : v - r; } return v; };
  const term = (): number => { let v = power(); while (peek()?.t === 'op' && (peek().v === '*' || peek().v === '/')) { const o = eat().v; const r = power(); if (o === '/' && r === 0) throw new Error('Division by zero'); v = o === '*' ? v * r : v / r; } return v; };
  const power = (): number => { const b = unary(); if (peek()?.t === 'op' && peek().v === '^') { eat(); return b ** power(); } return b; };
  const unary = (): number => { if (peek()?.t === 'op' && peek().v === '-') { eat(); return -unary(); } if (peek()?.t === 'op' && peek().v === '+') { eat(); return unary(); } return atom(); };
  const atom = (): number => {
    const t = peek(); if (!t) throw new Error('Unexpected end of expression');
    const pct = (v: number) => { if (peek()?.t === 'op' && peek().v === '%') { p++; return v / 100; } return v; };
    if (t.t === 'num') { p++; return pct(t.v); }
    if (t.t === 'op' && t.v === '(') { eat('('); const v = expr0(); eat(')'); return pct(v); }
    if (t.t === 'id') {
      const f = FUNCS[t.v]; if (!f) throw new Error(`Unknown function "${t.v}"`);
      p++; eat('('); const args: number[] = [expr0()]; while (peek()?.v === ',') { eat(','); args.push(expr0()); } eat(')');
      return f(args);
    }
    throw new Error(`Unexpected "${t.v}"`);
  };
  const v = expr0();
  if (p !== toks.length) throw new Error(`Unexpected "${toks[p].v}"`);
  if (!Number.isFinite(v)) throw new Error('Result is not a finite number');
  return v;
}
