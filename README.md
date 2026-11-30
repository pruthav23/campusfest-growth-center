# CampusFest Growth Center: RISA Labs Growth APM assignment (Challenge A: Attendee Growth)

Prutha Vinay

- **Live app:** https://campusfest-growth-center.vercel.app
- **Strategy (3 slides):** `slides/strategy.pdf` (source: `slides/slides.html`)
- **Target model:** `analysis/model.py` (reproduces every number on the slides from the RISA dataset)
- **Data findings:** `analysis/findings.md`

## In 30 seconds

In 2025 CampusFest wanted **2,200 people through the gate and got 2,050**, at ₹134 a visitor. Sign-ups were not the problem. Two things were:
- **575 people confirmed and never came.**
- **Most of the money went to paid ads and influencers**, where a visitor cost ₹274–337, against ₹69–97 through referrals, college societies and hostel groups.

**The 2026 plan** keeps the same ₹3 lakh. It moves money to the cheap channels, cuts no-shows and fixes the entry gate: **about 2,600 visitors** (up to 3,000 if things go well) at ₹116 each.

**This app** is how the team runs that plan every week. It shows where we stand, says which campaigns to do more of, change or stop, and turns that into tasks with owners and dates. An AI analyst answers questions from the same data.

**Five-minute tour for reviewers** (on the live app; nothing to install):
1. **Overview → Brief me.** Four lines for the weekly meeting, each one click from becoming a task. Every card ends in a yellow line saying what it means.
2. **Replay** (next to the date). Watch the 2025 campaign unfold week by week, using only what was known at each date.
3. **Decide → When would we have known? → Run the back-test.** The Stop/Fix rules flagged Paid Social on 05/02/2025; ₹1.27 L still went to flagged campaigns after their warnings.
4. **Ask the analyst** any suggested question. It answers from the same database, shows the data calls it made, and turns a recommendation into a task or budget move you confirm.
5. **Data & settings → Reset to original** puts everything back after you've tried edits.

**Words used here**
- **Verified visitor:** someone from outside who was let in and verified at the gate. This is the number we grow; a person who came on both days counts once.
- **Confirmed:** registered and confirmed their place. **Show-up** is the share of confirmed people who came; a **no-show** confirmed but didn't come.
- **Engaged** (called *intent* in the data and the app): downloaded the brochure or asked a question.
- **Stuck at the gate** (*gate failure*): a confirmed person who was denied or left pending at check-in and never admitted.
- **Cost per visitor:** money spent ÷ verified visitors. The most we can afford is budget ÷ goal = ₹136.
- **Sign-up cost rising** (*saturation*): a campaign's recent cost per sign-up ÷ its usual cost. Above 1.8× means the ads keep reaching the same people.
- **Expected vs actual:** before the event, visitors are estimated as confirmed people × the usual show-up rate.

---

**Where to find what the brief asks for**

| The brief asks for | Section |
|---|---|
| Research | [2. Research](#2-research) |
| Data sources | [3. Data sources](#3-data-sources) |
| Assumptions | [4. Assumptions](#4-assumptions) |
| Detailed calculations | [5. Detailed calculations](#5-detailed-calculations) |
| Prioritization framework | [6. Prioritization framework](#6-prioritization-framework) |
| Setup instructions | [9. Setup instructions](#9-setup-instructions) |
| Tools used | [10. Tools used](#10-tools-used) |
| Known limitations | [11. Known limitations](#11-known-limitations) |

---

## 1. What the product does

| Need from the brief | Where it lives |
|---|---|
| **Measure:** full funnel, campaign KPIs, targets vs actuals, conversion rates, budgets, projections | **Overview** (KPI tiles vs goals with projections, people funnel, cumulative progress vs goals, spend vs budget) and **Campaigns** (per-campaign funnel and unit economics) |
| **Diagnose:** what works, what doesn't, bottlenecks, drivers | Campaign table (show-up, engagement, cancellations, ₹ per sign-up, ₹ per visitor vs the limit), leaks by campaign, gate failures, weekly trend per campaign, "largest leak" callout |
| **Decide:** prioritise, allocate, scale / change / stop | **Decide** page: rules-based Scale / Keep / Fix / Stop board with reasons, budget allocation vs spend vs projection, reallocation simulator |
| **Execute:** campaigns, tasks, owners, deadlines; edits update analytics | **Tasks** board (owners, due dates, overdue against the selected date, AI-created badge). Campaign edits (status, budget, owner), daily spend log, new campaigns, target versions, editable thresholds, team. Every edit is audit-logged and recalculates everything. |
| **AI analyst and copilot** | **Ask the Growth Analyst** drawer on every page (details in section 8) |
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

## 2. Research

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
1. **Two leaks of similar size.** 700 people we could identify never signed up, and 575 people who confirmed never came. Paid Social and Creators account for about 60% of each.
2. **Paid ads ran out of new people in March.** Up to 2 March, ₹52.8k bought 479 sign-ups (₹110 each). After that, ₹40.2k bought only 201 (₹200 each).
3. **Group channels start slow.** College Partnerships brought 0–28 sign-ups a week in February and 64–97 a week in the last 4 weeks.
4. **Problems at the gate.** All 60 confirmed people who were turned away or left pending, and never let in, came through Campus Ambassadors.
5. **Opening an email doesn't predict who comes.** People who opened and people who didn't both turned up at 77%. Engagement does: channels where 26% engaged had 59% show-up; where 84% engaged, 92%.
6. **The waitlist did not mean the venue was full.** It started on 31 Jan, when only 55 people were confirmed.
7. **Back-test.** Had the app's rules been running, by 15 March they would have said *stop* Creators and *fix* Paid Social. ₹42,100 more was spent on those two after that, for 150 visitors (₹281 each).

### 2.3 City choice: Bengaluru (sourced facts)
- Bengaluru Urban has **1,106 colleges**, the most of any district in India (Jaipur 703, Hyderabad 491, Pune 475). Source: AISHE 2021-22 via [PTI / Careers360](https://news.careers360.com/up-has-highest-number-of-colleges-in-country-followed-maharashtra-karnataka-aishe-report).
- Karnataka has the highest college density in India: **69 colleges per lakh people aged 18–23** vs 32 nationally. Its colleges average **433 students** vs 670 nationally. Source: AISHE 2023-24 via [Deccan Herald](https://www.deccanherald.com/education/karnataka-continues-to-record-highest-college-density-in-india-past-5-years-aishe-report-4067791).
- Namma Metro carries roughly **9–10 lakh riders a day**, with a record above 10 lakh. Source: [NewsBytes](https://www.newsbytesapp.com/news/india/namma-metro-hits-new-high-over-10l-daily-riders/tldr).

Why this matters: students are spread across many small colleges, so **societies, peer groups and referrals reach them better than mass media**. That is exactly what the 2025 channel data rewards.

**Why not Delhi?** It is the strongest alternative, but it has about **8 colleges per lakh people aged 18–23** ([Higher Education Profile 2019-20](https://educationforallinindia.com/wp-content/uploads/2023/10/Higher-Education-Profile-2019-20-Ministry-of-Education.pdf), Ministry of Education), and its colleges are big: about **1,500 students each** in AISHE 2016-17 ([Frontline](https://www.pressreader.com/india/frontline/20180608/281565176429733)). Fewer, bigger colleges each run their own fest, which suits society squads less, and an event pulling from Noida, Gurugram and Ghaziabad risks more no-shows. A university-wide partnership in Delhi would change this call.

---

## 3. Data sources

**The RISA attendee dataset** (`public/data/Attendee_Dataset.xlsx`, provided with the assignment). It has these sheets: Event, Targets, Campaigns, Daily Marketing, People, Interest and Engagement, Registrations, Registration History and Check-ins, plus a Read me and a Field guide. Every rate, cost and show-up figure in the slides and the app comes from this file, cleaned as described in 2.1. No outside benchmarks are used for them. `analysis/model.py` reproduces every slide number from it, and `npm test` checks the app's numbers against independent Python calculations.

**Public sources, used only for the city choice:**
- AISHE 2021-22 (colleges per district), via [PTI / Careers360](https://news.careers360.com/up-has-highest-number-of-colleges-in-country-followed-maharashtra-karnataka-aishe-report).
- AISHE 2023-24 (college density, students per college), via [Deccan Herald](https://www.deccanherald.com/education/karnataka-continues-to-record-highest-college-density-in-india-past-5-years-aishe-report-4067791).
- Namma Metro ridership, via [NewsBytes](https://www.newsbytesapp.com/news/india/namma-metro-hits-new-high-over-10l-daily-riders/tldr).
- Delhi comparison: [Higher Education Profile 2019-20](https://educationforallinindia.com/wp-content/uploads/2023/10/Higher-Education-Profile-2019-20-Ministry-of-Education.pdf) (Ministry of Education) and AISHE 2016-17 via [Frontline](https://www.pressreader.com/india/frontline/20180608/281565176429733).

---

## 4. Assumptions

**About the data**
- Only people from outside count toward the goal (3,625 of 3,685). Internal people, staff and test entries are left out.
- A person who came on both days counts once.
- A sign-up's status on any date is its latest version on or before that date.
- Each person is credited to the campaign recorded on their sign-up. The 125 walk-ins are not credited to any campaign.
- Per-campaign budgets are simulated (share of spend × total budget), because the data has only a total budget.
- Before the event, expected visitors = confirmed people × 75% show-up.

**About 2026** (base case, with stretch in brackets; section 5 shows how much each one moves the result)
- Growing a channel costs 1.5× its 2025 rate per extra person (1.25×).
- Cutting a channel loses people at its average 2025 cost.
- The show-up programme prevents 20% of no-shows (35%).
- 3 in 4 of the 60 people stuck at the gate get in (all of them).
- 125 walk-ins, the same as 2025 (175).
- The ₹10,000 reserve is held back (it goes to college societies).
- Audience sizes are rough estimates (end of section 5).

**About the plan**
- The "how sure we are" weights (0.9, 0.75, 0.6) are judgement calls based on how strong the 2025 evidence is.
- The stop, fix and scale thresholds were set with hindsight on 2025 data. They are editable in the app and should be re-checked in 2026.

---

## 5. Detailed calculations

All of this is in `analysis/model.py`.

**Goal metric:** distinct external people admitted and verified at the gate.

**In short:** each channel keeps the cost and show-up rate it had in 2025. Extra money is assumed to buy people at 1.5× the 2025 cost, because growing a channel gets harder. Money taken away loses people at the average cost. Then we add the effect of fewer no-shows, the gate fix and walk-ins.

**The exact method,** for each channel:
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
| `sat`: how much more an extra visitor costs when a channel grows | 1.5× | 1.25× | 2.0× → 2,407 · 1.2× → 2,787 |
| `noshow_cut`: share of no-shows we prevent | 20% | 35% | 0% → 2,509 · 35% → 2,663 |
| `gate_recovery`: share of the 60 people stuck at the gate we get in | 75% | 100% | 0% → 2,550 · 100% → 2,613 |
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

**Bridge to base:** start at 2,050. Moving money adds +412 (cutting ads and influencers loses 328 visitors, but the money brings more through societies and referrals). The show-up programme adds +88 and the gate fix +47, giving 2,597.

**Capacity check:** 2025 peak gate load was 400 admissions in the 18:00 hour on Day 1. Scaled to the stretch case that is ~580 an hour, so we plan 6 scanner lanes plus a manual desk.

**Audience sizes (estimates, labelled on the slide):**
- Partner-college society members: 60 colleges × 433 ≈ 26,000.
- Referral network: 3,000 registrants × 3 friends ≈ 9,000.
- Hostel and community groups: 100 groups × 100 ≈ 10,000.
- People who already showed interest: 2025 had 24,645 visits to the landing page.
- The stretch case needs ~4,100 identified people, about 0.9% of ~4.8 lakh Bengaluru Urban students (1,106 × 433).

## 6. Prioritization framework

This is the ranking on slide 2.

**Score = extra visitors (from the model, base case) × how sure we are.** How sure we are depends on how strong the 2025 evidence is: high 0.9, medium-high 0.75, medium 0.6. Ties go to the bet with more visitors per ₹1,000, then the one that shows results sooner, then the one that depends on less.

| # | Bet | +Visitors | per ₹1k | Confidence | Score |
|---|---|---|---|---|---|
| 1 | College-society squad passes | +364 | 8.3 | 0.9 | 328 |
| 2 | Attendance-linked referrals | +251 | 9.6 | 0.75 | 188 |
| 3 | Show-up programme and gate fix | +135 | 5.4 | 0.6 | 81 |
| 4 | Hostel and community group passes | +96 | 6.9 | 0.6 | 58 |
| 5 | Paid social to retargeting only; creators inside societies | −328 (frees ₹97k) | – | 0.9 that the cut is right | funding |

Deprioritised or rejected (reasons on the slide): ambassador expansion (held flat, paid per verified visitor), city-wide paid prospecting, macro-influencers, sign-up giveaways and discounts, billboards, and sponsor activations as an acquisition channel.

## 7. Experimentation and decision rules

These are on slide 3 and built into the app.

- The most we can pay per visitor = budget ÷ visitor goal (₹136 in 2025).
- **STOP:** a visitor costs more than 2× that.
- **FIX:** under 45% engage, over 8% cancel, over 5% of confirmed get stuck at the gate, a sign-up now costs over 1.8× the campaign's usual, or under 70% of confirmed people actually came.
- **SCALE (do more):** a visitor costs 0.75× the limit or less, with no problems.
- **LEARNING:** fewer than 30 sign-ups, so too early to judge.

All thresholds and assumptions are editable under Data & settings and recalculate instantly. Per-bet thresholds for scale, change and stop are on Slide 3.

---

## 8. The AI Growth Analyst

**Design: the model never does maths in its head.** It answers through tools that call the same Postgres functions as the dashboard, so the chat and the charts always agree, including after edits or a re-import.

| Tool | Purpose |
|---|---|
| `get_overview`, `get_campaign_metrics`, `get_trend`, `get_checkin_summary`, `get_engagement_summary` | Metrics at any as-of date |
| `simulate_reallocation` | Budget trade-offs, with the assumptions stated |
| `list_tasks`, `get_plan`, `get_recent_changes`, `get_data_quality` | Execution state, plan, audit log, data caveats |
| `run_sql` | One read-only SELECT for questions the other tools don't cover. Guarded three ways: the function is STABLE (cannot write); the transaction is forced read-only, which also blocks writes from nested function calls (tested); and a keyword filter. |
| `calculate` | Exact arithmetic with a safe parser (no `eval`) |
| `propose_create_task`, `propose_update_task`, `propose_update_campaign`, `propose_budget_shift` | **Never write.** They return a proposal card. Nothing changes until the user clicks **Confirm**, and the confirmation is fed back into the conversation. |

- **Honesty rules** in the system prompt: label expected vs actual; name assumptions; say plainly when the data can't answer (college, demographics, revenue, capacity, cancellation reasons, how many visitors a campaign truly added) and what data would be needed; note small samples.
- **Readable answers:** a fixed short shape: the answer in one sentence (shown as the yellow line), up to 4 one-line points, a next step and the source. Rupees and percentages are rounded for display.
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

## 9. Setup instructions

About 15 minutes, all on free tiers.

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

## 10. Tools used
- **App:** React 18, TypeScript, Vite, Tailwind CSS, Recharts, lucide-react, react-markdown. **Data:** Supabase (Postgres, PostgREST). **Import:** SheetJS (`xlsx`). **AI:** Gemini API (function calling). **Hosting:** Vercel (static site plus a serverless function).
- **Analysis and testing:** Python (pandas) for independent checks and the target model; PGlite for SQL tests; Playwright and Chrome for UI walkthroughs and the slide PDF.
- **AI assistance:** built with Claude (Anthropic) as an AI collaborator for data analysis, code, slides and this README. All numbers were verified against the dataset by scripts in this repo.
- **Reused vs written:** no templates were used. Open-source libraries are as listed above. Every metric definition, SQL function and agent tool was written for this project.

## 11. Known limitations
- **No login.** Anyone with the link can read and edit (demo choice). **Reset to original** restores everything. Production would add Supabase Auth and role-based RLS.
- **Pre-event projections are simple.** They use a linear run-rate and one assumed show-up rate (75%). In 2025 they under-predicted, because group channels ramp late: as of 15 March the projection was 1,570 against an actual 2,050. A per-channel ramp curve is the next improvement.
- **Per-campaign budgets are simulated** (spend share × total), because the source data has only a total budget.
- **Thresholds were set with hindsight** on 2025 data. They are editable and should be re-validated in 2026.
- **Each person is credited to the campaign recorded on their sign-up.** The data can't show what would have happened without a campaign, so bets 2 and 3 build in a comparison: half the referrers get each reward version, and 1 in 10 people get no reminder.
- **The AI runs on Gemini's free tier**, which has rate limits. The model can still misread a question; tools, the calculator and the evidence trace reduce that risk but do not remove it. Chat history is stored only in the browser.
- **Automated tests use a local copy of the database and a scripted AI model** (a PostgREST-compatible server backed by real Postgres via PGlite). Live answers depend on Gemini's free tier; the live check in section 9 covers them.
- **Importing a workbook replaces the source tables**, including campaigns and targets. Tasks, team and settings are kept.

## 12. Design system, accessibility and CI

This was a visual redesign; the data, models and ranking did not change.
- **Brand:** see `docs/brand.md`. Anek Latin (Ek Type) for text, Martian Mono for numbers; a digits-only `Num` face renders figures inside sentences in the number font at the same size (chat answers use one typeface, for easier reading). Takeaway lines use a yellow callout token (`--callout`), checked for contrast like every other pair. One signature colour (RISA Signal Blue) plus a saturated 8-colour data palette. All colours are tokens in `src/theme/tokens.ts`, defined for light and dark.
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
