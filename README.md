# CampusFest Growth Center: RISA Labs Growth APM assignment (Challenge A: Attendee Growth)

Prutha Vinay

A working command center for growing **verified festival attendance**: an analytics dashboard, a campaign and task manager, and an embedded AI Growth Analyst. They all read the same live database through the same metric functions.

- **Strategy (3 slides):** `slides/strategy.pdf` (source: `slides/slides.html`)
- **Live app:** https://campusfest-growth-center.vercel.app
- **Target model:** `analysis/model.py` (reproduces every number on the slides from the RISA dataset)
- **Data findings:** `analysis/findings.md`

**Five-minute tour for reviewers** (on the live app; nothing to install):
1. **Overview → Brief me.** Four lines for the weekly meeting, each one click from becoming a task. Every card ends in a yellow line saying what it means.
2. **Replay** (next to the date). Watch the 2025 campaign unfold week by week, using only what was known at each date.
3. **Decide → When would we have known? → Run the back-test.** The Stop/Fix rules flagged Paid Social on 05/02/2025; ₹1.27 L still went to flagged campaigns after their warnings.
4. **Ask the analyst** any suggested question. It answers from the same database, shows the data calls it made, and turns a recommendation into a task or budget move you confirm.
5. **Data & settings → Reset to original** puts everything back after you've tried edits.

---

## 1. What the product does

| Need from the brief | Where it lives |
|---|---|
| **Measure:** full funnel, campaign KPIs, targets vs actuals, conversion rates, budgets, projections | **Overview** (KPI tiles vs goals with projections, people funnel, cumulative progress vs goals, spend vs budget) and **Campaigns** (per-campaign funnel and unit economics) |
| **Diagnose:** what works, what doesn't, bottlenecks, drivers | Campaign table (show-up, intent, cancellations, ₹/registration, ₹/visitor vs target), leaks by campaign, gate failures, weekly trend per campaign, "largest leak" callout |
| **Decide:** prioritise, allocate, scale / change / stop | **Decide** page: rules-based Scale / Keep / Fix / Stop board with reasons, budget allocation vs spend vs projection, reallocation simulator |
| **Execute:** campaigns, tasks, owners, deadlines; edits update analytics | **Tasks** board (owners, due dates, overdue against the selected date, AI-created badge). Campaign edits (status, budget, owner), daily spend log, new campaigns, target versions, editable thresholds, team. Every edit is audit-logged and recalculates everything. |
| **AI analyst and copilot** | **Ask the Growth Analyst** drawer on every page (details in section 4) |
| **Changed data and constraints** | **Data & settings**: import a changed workbook (same format), reset to the original data, edit targets, budget and thresholds |

**Time travel.** The *As of* date in the header (with presets: Mid Feb, Mid Mar, Event eve, Final) makes every view, and the AI, show the state at the end of that day in IST. Nothing that happened later is used. Before the event, visitors and cost per visitor are labelled **expected** (confirmed × assumed show-up); after it, they are actual.

**Plain-language takeaways.** Every card ends in one yellow line that says what it means and what to do, written for a student organiser rather than an analyst. Examples: "We fell 150 visitors short. The main reason: 575 people confirmed but never came." and "Paid Social and Creator Partners take 55% of the money but bring only 27% of visitors." The lines are worked out from the live data (`src/lib/insights.ts`) and change when the as-of date or the data changes.

**Three features for the people running the fest:**

| Feature | Where | What it does |
|---|---|---|
| **Brief me** | Overview, next to Ask the analyst | Four lines for the weekly meeting: where we stand, the biggest leak, the best money move (amount and expected visitors, from the same simulator as the Decide page) and what to do today. Each line has *Add as task*, which puts it on the Tasks board with an owner slot and a due date. |
| **Replay** | Header, next to the as-of date | Plays the campaign week by week, so you can watch the funnel, the signals and the takeaways change as the data arrived. |
| **When would we have known?** | Decide | A back-test: re-runs the Stop/Fix rules every week using only the data known that week, shows the first date each campaign was flagged, and adds up the money spent after the warning. With the 2025 data, Paid Social was flagged on 05/02/2025 and ₹1.27 L went to flagged campaigns after their warnings, or roughly +792 visitors net if that money had gone to Student Referrals (an estimate: ×1.5 cost for scaling, early weeks lean pessimistic). |

---

## 2. Research and data findings

### 2.1 Dataset hygiene (applied on import, shown in Data & settings)
- Removed exact import duplicates by stable ID: 2 daily-marketing rows, 4 registration-history versions and 20 check-ins.
- Only **external** people count toward goals (3,625 of 3,685). Internal (40), staff (10) and test (10) people are excluded.
- Registration status at date D = the latest history version at or before D, per registration.
- Attendance = distinct external people with a check-in that is **admitted AND verified**. Denied (50 records) and pending/unverified (30) check-ins never count. There are 3,370 unique check-in records but only **2,050 visitors**, because 725 people came on both days.
- Spend = net posted ledger. 4 vendor-credit rows (−₹6,500) are kept.
- Attribution = the campaign recorded on the registration. It is identical to the person's first campaign for 100% of records. Walk-ins (125) are unattributed.

### 2.2 What the 2025 data says (full table in `analysis/findings.md`)
| Campaign | Spend | Registered | Confirmed | Visitors | Show-up | ₹/visitor |
|---|---|---|---|---|---|---|
| Paid Social | ₹93,000 | 680 | 580 | 340 | 59% | ₹274 |
| Creator Partners | ₹59,000 | 350 | 290 | 175 | 60% | ₹337 |
| Campus Ambassadors | ₹42,000 | 520 | 480 | 390 | 81% | ₹108 |
| College Partnerships | ₹31,000 | 450 | 420 | 385 | 92% | ₹81 |
| Student Referrals | ₹19,000 | 350 | 320 | 275 | 86% | ₹69 |
| Community Groups | ₹16,000 | 200 | 185 | 165 | 89% | ₹97 |
| Organic Search | ₹14,000 | 250 | 225 | 195 | 87% | ₹72 |
| **Total** (+125 walk-ins) | **₹2,74,000** | **2,800** | **2,500** | **2,050** | **77%** | **₹134** |

Key findings:
1. **Two leaks of similar size:** 700 identified people never registered, and 575 confirmed people did not attend. Paid Social and Creators caused about 60% of each.
2. **Paid Social saturated in March.** Through 2 March, ₹52.8k bought 479 registrations (₹110 each). After that, ₹40.2k bought 201 (₹200 each).
3. **Group channels ramp late.** College Partnerships went from 0–28 registrations a week in February to 64–97 a week in the final 4 weeks.
4. **Gate failure.** All 60 confirmed people who were denied or stuck as pending, and never admitted, came through Campus Ambassadors.
5. **Email opens do not predict attendance.** Openers and non-openers both showed up at 77%. Channel-level intent (brochure download or question) does: 26% intent goes with 59% show-up, and 84% intent goes with 92%.
6. **Waitlisting is not a capacity signal.** It began on 31 Jan, when only 55 people were confirmed.
7. **Back-test.** As of 15 March, the app's rules flag Creators STOP and Paid Social FIX. ₹42,100 more was then spent on those two, producing 150 visitors (₹281 each).

### 2.3 City choice: Bengaluru (sourced facts)
- Bengaluru Urban has **1,106 colleges**, the most of any district in India (Jaipur 703, Hyderabad 491, Pune 475). Source: AISHE 2021-22 via [PTI / Careers360](https://news.careers360.com/up-has-highest-number-of-colleges-in-country-followed-maharashtra-karnataka-aishe-report).
- Karnataka has the highest college density in India: **69 colleges per lakh people aged 18–23** vs 32 nationally. Its colleges average **433 students** vs 670 nationally. Source: AISHE 2023-24 via [Deccan Herald](https://www.deccanherald.com/education/karnataka-continues-to-record-highest-college-density-in-india-past-5-years-aishe-report-4067791).
- Namma Metro carries roughly **9–10 lakh riders a day**, with a record above 10 lakh. Source: [NewsBytes](https://www.newsbytesapp.com/news/india/namma-metro-hits-new-high-over-10l-daily-riders/tldr).

Why this matters: students are spread across many small colleges, so **societies, peer groups and referrals reach them better than mass media**. That is exactly what the 2025 channel data rewards.

---

## 3. Target model and calculations (`analysis/model.py`)

**Goal metric:** distinct external people admitted and verified at the gate.

**Method.** Each channel keeps its own 2025 cost per confirmed registrant and show-up rate (sourced). For each channel:
- If the 2026 budget B is above 2025 spend S, then `confirmed = C₂₀₂₅ + (B − S) / (cost_per_confirmed × sat)`. Extra money buys people at `sat` times the 2025 cost, to allow for diminishing returns.
- If B < S, then `confirmed = C₂₀₂₅ × B / S`. Cuts lose people at the average cost, which is conservative because the cut removes the least efficient spend.
- Show-up with the show-up programme: `1 − (1 − r₂₀₂₅) × (1 − noshow_cut)`.
- Recovered gate failures: `60 × scale × gate_recovery`.
- Visitors = Σ(confirmed × show-up) + recovered gate failures + walk-ins.

**2026 allocation (₹3,00,000):**

| Channel | 2025 | 2026 |
|---|---|---|
| College societies | ₹31k | ₹75k |
| Referrals | ₹19k | ₹45k |
| Campus Ambassadors | ₹42k | ₹45k |
| Hostel and community | ₹16k | ₹30k |
| Organic | ₹14k | ₹15k |
| Paid social (retargeting only) | ₹93k | ₹35k |
| Creators (inside societies) | ₹59k | ₹20k |
| Show-up programme | – | ₹25k |
| Reserve | – | ₹10k |

| Assumption | Base | Stretch | Sensitivity (base visitors) |
|---|---|---|---|
| `sat`: marginal cost multiple when scaling | 1.5× | 1.25× | 2.0× → 2,407 · 1.2× → 2,787 |
| `noshow_cut`: relative cut in no-shows | 20% | 35% | 0% → 2,509 · 35% → 2,663 |
| `gate_recovery`: share of the 60 gate failures recovered | 75% | 100% | 0% → 2,550 · 100% → 2,613 |
| Walk-ins | 125 (2025 actual) | 175 | 80 → 2,552 · 175 → 2,647 |
| Reserve (₹10k) | held | to college societies | – |

**Results:**

| | 2025 actual | 2026 base | 2026 stretch |
|---|---|---|---|
| Identified | 3,625 | 3,738 | 4,124 |
| Registered | 2,800 | 3,043 | 3,339 |
| Confirmed | 2,500 | 2,777 | 3,052 |
| Show-up of confirmed | 77% | 89% | 92% |
| **Verified visitors** | **2,050** | **2,597** | **2,986** |
| Cost per visitor | ₹134 | ₹116 | ₹100 |

**Bridge to base:** 2,050, then +412 from reallocation (net of −328 from the paid and creator cuts), +88 from the show-up programme, +47 from the gate fix, giving 2,597.

**Capacity check:** 2025 peak gate load was 400 admissions in the 18:00 hour on Day 1. Scaled to the stretch case that is ~580 an hour, so we plan 6 scanner lanes plus a manual desk.

**Audience sizes (estimates, labelled on the slide):**
- Partner-college society members: 60 colleges × 433 ≈ 26,000.
- Referral network: 3,000 registrants × 3 friends ≈ 9,000.
- Hostel and community groups: 100 groups × 100 ≈ 10,000.
- Warm intent pool: 2025 had 24,645 landing sessions.
- The stretch case needs ~4,100 identified people, about 0.9% of ~4.8 lakh Bengaluru Urban students (1,106 × 433).

## 4. Prioritisation framework (Slide 2)

**Score = incremental visitors (model, base) × confidence.** Confidence reflects the strength of the 2025 evidence: High 0.9, Med-high 0.75, Medium 0.6. Ties are broken by visitors per ₹1,000, time to first signal and dependencies.

| # | Bet | +Visitors | per ₹1k | Confidence | Score |
|---|---|---|---|---|---|
| 1 | College-society squad passes | +364 | 8.3 | 0.9 | 328 |
| 2 | Attendance-linked referrals | +251 | 9.6 | 0.75 | 188 |
| 3 | Show-up programme and gate fix | +135 | 5.4 | 0.6 | 81 |
| 4 | Hostel and community group passes | +96 | 6.9 | 0.6 | 58 |
| 5 | Paid social to retargeting only; creators inside societies | −328 (frees ₹97k) | – | 0.9 that the cut is right | funding |

Deprioritised or rejected (reasons on the slide): ambassador expansion (held flat, paid per verified visitor), city-wide paid prospecting, macro-influencers, sign-up giveaways and discounts, billboards, and sponsor activations as an acquisition channel.

## 5. Experimentation and decision rules (Slide 3, built into the app)

- Target cost per visitor = budget ÷ visitor goal (₹136 in 2025).
- **STOP:** cost per visitor more than 2× target.
- **FIX:** intent below 45%, cancellations above 8%, gate failures above 5% of confirmed, recent ₹/registration more than 1.8× lifetime (saturation), or actual show-up below 70%.
- **SCALE:** at or below 0.75× target with no issues.
- **LEARNING:** fewer than 30 registrations.

All thresholds and assumptions are editable under Data & settings and recalculate instantly. Per-bet thresholds for scale, change and stop are on Slide 3.

---

## 6. The AI Growth Analyst

**Design: the model never does maths in its head.** It answers through tools that call the same Postgres functions as the dashboard, so the chat and the charts always agree, including after edits or a re-import.

| Tool | Purpose |
|---|---|
| `get_overview`, `get_campaign_metrics`, `get_trend`, `get_checkin_summary`, `get_engagement_summary` | Metrics at any as-of date |
| `simulate_reallocation` | Budget trade-offs, with the assumptions stated |
| `list_tasks`, `get_plan`, `get_recent_changes`, `get_data_quality` | Execution state, plan, audit log, data caveats |
| `run_sql` | One read-only SELECT for questions the other tools don't cover. Guarded three ways: the function is STABLE (cannot write); the transaction is forced read-only, which also blocks writes from nested function calls (tested); and a keyword filter. |
| `calculate` | Exact arithmetic with a safe parser (no `eval`) |
| `propose_create_task`, `propose_update_task`, `propose_update_campaign`, `propose_budget_shift` | **Never write.** They return a proposal card. Nothing changes until the user clicks **Confirm**, and the confirmation is fed back into the conversation. |

- **Honesty rules** in the system prompt: label expected vs actual; name assumptions; say plainly when the data can't answer (college, demographics, revenue, capacity, cancellation reasons, incremental lift) and what data would be needed; note small samples.
- **Evidence:** every answer shows an expandable list of the data calls it made.
- **Follow-ups:** conversation history is sent each turn, and confirmations are added to it.

**Model:** Gemini through the free API (`GEMINI_MODEL`, default `gemini-3.5-flash-lite`). If a model is retired or unavailable, it follows the replacement named in Google's error, then falls back to `gemini-3.5-flash`. Any OpenAI-compatible provider also works (`LLM_PROVIDER=openai`, for example Groq).

**Demo workflow (insight → action):**
1. "Why are we short of the visitor goal, and which campaigns are responsible?"
2. "If we move ₹30,000 from Creator Partners, where should it go and what would we gain?" The analyst simulates, then proposes a budget shift. **Confirm**: both budgets update, and the change log shows "AI (confirmed)".
3. "What went wrong at the event gate, and what task should we create?" It proposes a task. **Confirm**: the task appears on the board with an AI badge.
4. "Which college sent us the most visitors?" It explains that the data has no college field, offers the closest labelled proxy, and says what to collect.
5. Change the date to **Mid Mar** and ask "Are we on track?". It answers with expected values and the pace gap, using no future data.

---

## 7. Setup and deployment (about 15 minutes, all free tiers)

1. **Supabase.** Create a project at supabase.com. In the **SQL Editor**, paste all of `supabase/schema.sql` and click **Run**. Then go to **Project Settings → API** and copy the **Project URL** and the **anon / publishable key**.
2. **Gemini key.** Create one at https://aistudio.google.com/apikey.
3. **Run locally (optional).**
   ```bash
   npm install
   cp .env.example .env.local   # fill in VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, GEMINI_API_KEY
   npm run dev                  # http://localhost:5173, which also serves /api/chat
   ```
   On first open, click **Load the original dataset**. The workbook is bundled in `public/data/`. It is cleaned, loaded, and saved as the "Reset" original.
4. **Deploy on Vercel.** Push the repo to GitHub, then go to vercel.com → **Add New Project** → import the repo (framework: Vite). Do **not** add Vercel's Supabase integration. Add these environment variables:
   - `SUPABASE_URL` = `https://<project-id>.supabase.co` (a `/rest/v1` ending is stripped automatically)
   - `SUPABASE_PUBLISHABLE_KEY` = the `sb_publishable_…` key (never the secret key; `/api/config` refuses to serve one)
   - `GEMINI_API_KEY` and, optionally, `GEMINI_MODEL`

   Deploy, open the URL and load the dataset once. The browser gets the URL and publishable key from `/api/config` at runtime, so no `VITE_` variables are needed. The Gemini key stays on the server.
5. **Tests.** Run `npm test`. It loads the real workbook into an in-process Postgres (PGlite), runs the schema, and checks every metric against independently computed Python numbers. It covers as-of snapshots with no leakage, edits flowing through to metrics, the audit log, reset, and the SQL guard. It also tests every AI tool, the agent loop with a scripted model, and the Gemini and OpenAI request formats with a mocked network.

**First live check after deploying:** ask the five demo questions above. Confirm one task and one budget shift. Edit a campaign's spend in its Spend log and ask the analyst about it. Then use **Reset to original**.

---

## 8. Tools used
- **App:** React 18, TypeScript, Vite, Tailwind CSS, Recharts, lucide-react, react-markdown. **Data:** Supabase (Postgres, PostgREST). **Import:** SheetJS (`xlsx`). **AI:** Gemini API (function calling). **Hosting:** Vercel (static site plus a serverless function).
- **Analysis and testing:** Python (pandas) for independent checks and the target model; PGlite for SQL tests; Playwright and Chrome for UI walkthroughs and the slide PDF.
- **AI assistance:** built with Claude (Anthropic) as an AI collaborator for data analysis, code, slides and this README. All numbers were verified against the dataset by scripts in this repo.
- **Reused vs written:** no templates were used. Open-source libraries are as listed above. Every metric definition, SQL function and agent tool was written for this project.

## 9. Known limitations
- **No login.** Anyone with the link can read and edit (demo choice). **Reset to original** restores everything. Production would add Supabase Auth and role-based RLS.
- **Pre-event projections are simple.** They use a linear run-rate and one assumed show-up rate (75%). In 2025 they under-predicted, because group channels ramp late: as of 15 March the projection was 1,570 against an actual 2,050. A per-channel ramp curve is the next improvement.
- **Per-campaign budgets are simulated** (spend share × total), because the source data has only a total budget.
- **Thresholds were set with hindsight** on 2025 data. They are editable and should be re-validated in 2026.
- **Attribution is the recorded first source.** No incrementality or control groups exist in the data. Bets 2 and 3 include A/B tests or holdouts for that reason.
- **The AI runs on Gemini's free tier**, which has rate limits. The model can still misread a question; tools, the calculator and the evidence trace reduce that risk but do not remove it. Chat history is stored only in the browser.
- **I could not reach live Gemini or Supabase from the build environment.** The UI was tested end to end against a local PostgREST-compatible server backed by real Postgres (PGlite) and a scripted model. Run the live check in section 7 after deploying.
- **Importing a workbook replaces the source tables**, including campaigns and targets. Tasks, team and settings are kept.

## 10. Design system, accessibility and CI (visual redesign; data, models and ranking unchanged)
- **Brand:** see `docs/brand.md`. Anek Latin (Ek Type) for text, Martian Mono for numbers; a digits-only `Num` face renders figures inside sentences in the number font at the same size. One signature colour (RISA Signal Blue) plus a saturated 8-colour data palette. All colours are tokens in `src/theme/tokens.ts`, defined for light and dark.
- **Themes:** a header toggle. The default follows `prefers-color-scheme`, and the choice is saved in `localStorage` (inside try/catch). Charts read the same tokens.
- **Detail card:** every campaign, task, signal, KPI and change-log entry opens one card component with facts, formulas and sources. It docks in the right pane at 1024px and up, and becomes a bottom sheet below that (handle, swipe down or Esc).
- **Responsive:** below 640px the campaign table becomes rows of campaign · share of spend · cost per visitor; other columns drop by container width and appear in the card. Chips wrap.
- **Accessibility:** every chart has an `aria-label` summary plus a hidden data table. Status uses signs, arrows and dash patterns as well as colour. Lists support ↑/↓, Home/End and Enter. Controls are at least 44px with a visible focus ring. `prefers-reduced-motion` is respected. All sizes are in rem, so the layout survives 200% text.
- **Units:** every date is dd/mm/yyyy (custom picker, keyboard-operable). Totals, budgets and spend are in lakh; unit costs are in rupees.
- **CI** (`.github/workflows/ci.yml`):
  - `check:contrast`: every text pair ≥ 4.5:1 and every mark ≥ 3:1, in both themes.
  - `npm test`.
  - `check:overflow`: fails if `scrollWidth > clientWidth` at 360/390/768/1024/1440px, in both themes, on all tabs, with a card open, and at 200% text.
  - `check:interaction`: keyboard, swipe, theme persistence and date picker.
- **Screenshots:** `docs/shots/before-*` (original build) and `after-*`, for 5 tabs × 2 themes × 390/1440px, plus open cards.
