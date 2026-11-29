"""
CampusFest 2026 (Bengaluru) attendee target model.

Every conversion rate and unit cost is OBSERVED in the 2025 RISA dataset (per channel).
Only the levers marked ASSUMPTION are judgement calls; each one has a sensitivity range below.
Run:  python3 analysis/model.py public/data/Attendee_Dataset.xlsx
"""
import sys, json
import pandas as pd

X = pd.read_excel(sys.argv[1] if len(sys.argv) > 1 else 'public/data/Attendee_Dataset.xlsx', sheet_name=None)
dm = X['Daily Marketing'].drop_duplicates('activity_id')
ppl = X['People']
reg = X['Registrations']
rh = X['Registration History'].drop_duplicates('history_id')
ck = X['Check-ins'].drop_duplicates('event_id')
ext = set(ppl[ppl.person_type == 'external'].person_id)
EVENT_START = pd.Timestamp('2025-04-12 10:00')

# ---------------- 2025 baseline per channel (sourced from the dataset) ----------------
st_ev = rh[rh.effective_at < EVENT_START].sort_values(['effective_at', 'history_id']).groupby('registration_id').tail(1)
r = reg[reg.person_id.isin(ext)].merge(st_ev[['registration_id', 'status']], on='registration_id', how='left')
adm = ck[(ck.result == 'admitted') & (ck.verification == 'verified') & ck.person_id.isin(ext)]
gate = ck[ck.result.isin(['denied', 'pending']) & ~ck.person_id.isin(adm.person_id)]
base = pd.DataFrame({
    'spend': dm.groupby('campaign_name').marketing_spend_inr.sum(),
    'identified': ppl[ppl.person_type == 'external'].groupby('first_campaign_name').person_id.nunique(),
    'registered': r.groupby('campaign_name').person_id.nunique(),
    'confirmed': r[r.status == 'confirmed'].groupby('campaign_name').person_id.nunique(),
    'visitors': adm.dropna(subset=['campaign_name']).groupby('campaign_name').person_id.nunique(),
    'gate_failures': gate.groupby('campaign_name').person_id.nunique(),
}).fillna(0)
base['show_up'] = base.visitors / base.confirmed
base['cost_per_confirmed'] = base.spend / base.confirmed
base['cpv'] = base.spend / base.visitors
WALK_INS_2025 = adm[adm.campaign_name.isna()].person_id.nunique()
TOTAL_2025 = adm.person_id.nunique()

# ---------------- 2026 plan: same ₹3,00,000 budget, reallocated ----------------
BUDGET = {   # ASSUMPTION: our allocation (Slide 2 explains each bet)
    'College Partnerships': 75000, 'Student Referrals': 45000, 'Campus Ambassadors': 45000,
    'Community Groups': 30000, 'Organic Search': 15000, 'Paid Social': 35000, 'Creator Partners': 20000,
}
SHOWUP_PROGRAM = 25000   # reconfirmation + WhatsApp reminders + gate fixes (new line item)
RESERVE = 10000          # held back for in-flight reallocation
assert sum(BUDGET.values()) + SHOWUP_PROGRAM + RESERVE == 300000

SCENARIOS = {
    # sat = marginal cost multiple for each extra rupee in a scaled channel (diminishing returns)
    # noshow_cut = relative reduction in no-shows from the show-up programme
    'base':    dict(sat=1.5,  noshow_cut=0.20, gate_recovery=0.75, walk_ins=WALK_INS_2025, reserve_to=None),
    'stretch': dict(sat=1.25, noshow_cut=0.35, gate_recovery=1.00, walk_ins=175, reserve_to='College Partnerships'),
}

def run(sat, noshow_cut, gate_recovery, walk_ins, reserve_to):
    rows = []
    for ch, b in base.iterrows():
        B = BUDGET[ch] + (RESERVE if ch == reserve_to else 0)
        d = B - b.spend
        # extra budget buys confirmed registrants at sat x the 2025 cost per confirmed; cuts lose them at the average
        conf = b.confirmed + d / (b.cost_per_confirmed * sat) if d > 0 else b.confirmed * B / b.spend
        k = conf / b.confirmed
        show = 1 - (1 - b.show_up) * (1 - noshow_cut)
        vis = conf * show + b.gate_failures * k * gate_recovery * (1 - noshow_cut * 0)  # recovered gate failures
        rows.append(dict(channel=ch, budget=B, identified=b.identified * k, registered=b.registered * k,
                         confirmed=conf, show_up=show, visitors=vis, cpv=B / vis))
    df = pd.DataFrame(rows).set_index('channel')
    tot_vis = df.visitors.sum() + walk_ins
    return df, dict(identified=df.identified.sum() + walk_ins, registered=df.registered.sum(), confirmed=df.confirmed.sum(),
                    campaign_visitors=df.visitors.sum(), walk_ins=walk_ins, visitors=tot_vis,
                    cost_per_visitor=300000 / tot_vis, show_up=df.visitors.sum() / df.confirmed.sum())

out = {}
for name, p in SCENARIOS.items():
    df, tot = run(**p)
    out[name] = {k: round(v, 3) if isinstance(v, float) else v for k, v in tot.items()}
    print(f'\n=== {name.upper()} ===')
    print(df.round(1).to_string())
    print({k: round(v, 1) for k, v in tot.items()})

# Bridge from 2025 to base (attribute the uplift to each lever, in order)
def bridge():
    p = SCENARIOS['base']
    steps = []
    _, t0 = run(sat=p['sat'], noshow_cut=0, gate_recovery=0, walk_ins=WALK_INS_2025, reserve_to=None)
    steps.append(('Reallocate budget to group + referral channels', t0['visitors'] - TOTAL_2025))
    _, t1 = run(sat=p['sat'], noshow_cut=p['noshow_cut'], gate_recovery=0, walk_ins=WALK_INS_2025, reserve_to=None)
    steps.append(('Show-up programme (no-shows −20%)', t1['visitors'] - t0['visitors']))
    _, t2 = run(**p)
    steps.append(('Fix ambassador gate failures (75% recovered)', t2['visitors'] - t1['visitors']))
    return steps
print('\n2025 actual visitors', TOTAL_2025, '| walk-ins', WALK_INS_2025)
for s, v in bridge(): print(f'  + {v:6.0f}  {s}')

# Sensitivity of the base case to each assumption
print('\nSensitivity (base case visitors):')
b = SCENARIOS['base']
for key, lo, hi in [('sat', 2.0, 1.2), ('noshow_cut', 0.0, 0.35), ('gate_recovery', 0.0, 1.0), ('walk_ins', 80, 175)]:
    vlo = run(**{**b, key: lo})[1]['visitors']; vhi = run(**{**b, key: hi})[1]['visitors']
    print(f'  {key:14s} {lo} -> {vlo:5.0f} | {hi} -> {vhi:5.0f}')

# 2025 funnel rates (sourced)
print('\n2025 rates: reg/ident', round(base.registered.sum() / base.identified.sum(), 3),
      'conf/reg', round(base.confirmed.sum() / base.registered.sum(), 3),
      'visit/conf', round(base.visitors.sum() / base.confirmed.sum(), 3))
print(base[['spend', 'identified', 'registered', 'confirmed', 'visitors', 'show_up', 'cost_per_confirmed', 'cpv', 'gate_failures']].round(2).to_string())
json.dump(out, open('analysis/model_output.json', 'w'), indent=2)

# ---------------- Contribution of each Slide-2 bet (base case) ----------------
p = SCENARIOS['base']
realloc_only, _ = run(sat=p['sat'], noshow_cut=0, gate_recovery=0, walk_ins=WALK_INS_2025, reserve_to=None)
_, t0 = run(sat=p['sat'], noshow_cut=0, gate_recovery=0, walk_ins=WALK_INS_2025, reserve_to=None)
_, t1 = run(sat=p['sat'], noshow_cut=p['noshow_cut'], gate_recovery=0, walk_ins=WALK_INS_2025, reserve_to=None)
_, t2 = run(**p)
d = (realloc_only.visitors - base.visitors)
bets = [
    ('1 College-society squad passes', d['College Partnerships'], BUDGET['College Partnerships'] - base.spend['College Partnerships']),
    ('2 Show-up programme + gate fix', (t1['visitors'] - t0['visitors']) + (t2['visitors'] - t1['visitors']), SHOWUP_PROGRAM),
    ('3 Attendance-linked referrals', d['Student Referrals'], BUDGET['Student Referrals'] - base.spend['Student Referrals']),
    ('4 Hostel & community group passes', d['Community Groups'], BUDGET['Community Groups'] - base.spend['Community Groups']),
    ('5 Paid social + creators -> retargeting only', d['Paid Social'] + d['Creator Partners'],
        BUDGET['Paid Social'] + BUDGET['Creator Partners'] - base.spend['Paid Social'] - base.spend['Creator Partners']),
    ('  (keep) Ambassadors + organic', d['Campus Ambassadors'] + d['Organic Search'],
        BUDGET['Campus Ambassadors'] + BUDGET['Organic Search'] - base.spend['Campus Ambassadors'] - base.spend['Organic Search']),
    ('  reserve', 0, RESERVE),
]
print('\nBet contributions (base):')
tot_v = 0; tot_c = 0
for name, v, c in bets:
    tot_v += v; tot_c += c
    print(f'  {name:48s} {v:+6.0f} visitors   Δbudget ₹{c:+8,.0f}   {"" if c <= 0 else f"{v / c * 1000:.1f} visitors per ₹1k"}')
print(f'  total {tot_v:+.0f} visitors (2,050 -> {2050 + tot_v:.0f}), Δbudget ₹{tot_c:+,.0f} (2025 spend ₹2,74,000 -> ₹3,00,000)')
