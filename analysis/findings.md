# CampusFest 2025 — data findings and metric definitions

Source: `Attendee Dataset.xlsx` (RISA, synthetic). Event 12–13 Apr 2025, records 15 Jan–20 Apr 2025.

## Data hygiene applied
| Table | Rows | Exact import duplicates removed | Notes |
|---|---|---|---|
| Daily Marketing | 483 | 2 (4 rows) | 4 negative spend rows = vendor credits (net ₹-6,500), kept |
| People | 3,685 | 0 | 3,625 external, 40 internal, 10 staff, 10 test |
| Interest and Engagement | 11,650 | 0 | all external |
| Registrations | 2,840 | 0 | 2,800 external, 40 internal |
| Registration History | 5,911 | 4 (8 rows) | full-state versions |
| Check-ins | 3,390 | 20 (40 rows) | 170 rows have no registration (walk-ins, staff, test) |

Person ID prefixes: E = registered (2,800), L = identified but never registered (700), W = walk-in (125), N = internal, S = staff, X = test.

## Metric definitions (as-of date D = end of day D, Asia/Kolkata)
1. **Identified external people** = distinct external `person_id` with `first_seen_at ≤ D`. Final 3,625 (goal 3,600).
2. **Registered people** = distinct external `person_id` with a registration `registered_at ≤ D`. Final 2,800 (goal 3,200).
3. **Registration status at D** = latest history version with `effective_at ≤ D` per `registration_id`.
4. **Verified external visitors** = distinct external `person_id` with a check-in `result = admitted` AND `verification = verified` AND `occurred_at ≤ D`. Final **2,050** (goal 2,200). Counting check-in rows instead would give 3,390.
5. **Marketing spend** = net `marketing_spend_inr` with `activity_date ≤ D` (credits included). Final ₹2,74,000 (budget ₹3,00,000).
6. **Targets at D** = latest target version with `effective_at ≤ D` (launch plan before 15 Mar 09:00, revised plan after).
7. **Attribution** = the registration's `campaign_id`. Verified identical to `People.first_campaign_id` and check-in `campaign_id` for 100% of records. Walk-ins are unattributed.
8. **Show-up rate** = verified visitors ÷ registrants confirmed at event start.
9. **Cost per verified visitor** = campaign net spend ÷ campaign verified visitors.

## Campaign results (final)
| Campaign | Spend ₹ | Identified | Registered | Confirmed | Visitors | Show-up | ₹/registration | ₹/visitor |
|---|---|---|---|---|---|---|---|---|
| Paid Social | 93,000 | 960 | 680 | 580 | 340 | 59% | 137 | 274 |
| Creator Partners | 59,000 | 490 | 350 | 290 | 175 | 60% | 169 | 337 |
| Campus Ambassadors | 42,000 | 600 | 520 | 480 | 390 | 81% | 81 | 108 |
| College Partnerships | 31,000 | 500 | 450 | 420 | 385 | 92% | 69 | 81 |
| Student Referrals | 19,000 | 410 | 350 | 320 | 275 | 86% | 54 | 69 |
| Community Groups | 16,000 | 250 | 200 | 185 | 165 | 89% | 80 | 97 |
| Organic Search | 14,000 | 290 | 250 | 225 | 195 | 87% | 56 | 72 |
| Walk-ins | – | 125 | – | – | 125 | – | – | – |
| **Total** | **274,000** | **3,625** | **2,800** | **2,500** | **2,050** | **77%** | 98 | 134 |

## Findings
1. **Show-up is the main bottleneck.** 2,500 people were confirmed at event start but only 1,925 came (77%). Cancelled (183), waitlisted (88) and still-interested (29) registrants never attended.
2. **Paid Social and Creators are the most expensive channels per visitor.** They took 55% of spend for 25% of visitors, and 40% of the people they confirmed did not come.
3. **Paid Social saturated in March.** Feb (through 2 Mar): ₹52.8k → 479 registrations (₹110 each). From 3 Mar: ₹40.2k → 201 registrations (₹200 each). Spend continued after weekly registrations fell from 105 to 35.
4. **Group channels accelerate late.** College Partnerships went from 0–28 registrations per week in Feb to 64–97 per week in the last four weeks. Referrals went from 11–28 to 59–68 per week.
5. **Gate failure at Campus Ambassadors.** All 60 confirmed people who were denied or stuck as pending at check-in, and never admitted, came through Campus Ambassadors. That is 12.5% of its confirmed people. Ambassadors' underlying intent may be about 94%, with the loss happening at the gate.
6. **Email engagement does not predict attendance.** Confirmed registrants who opened nurture emails showed up at 77%, the same as those who didn't. Brochure download is a weak positive (82% vs 71%), mostly a channel-mix effect.
7. **Registrations 30–60 days out show up least (72%)**, compared with 80–84% for registrations in the final two weeks. Early sign-ups need a re-commitment touch.
8. **The mid-March slump preceded the target revision.** As of 15 Mar: 2,393 identified, 1,562 registered, ₹1,89,575 spent (79% of the ₹2.4L launch budget). The budget was raised to ₹3L and goals were raised on the same day.
9. **Post-event spend is credits only.** ₹-2,500 of credits were posted after the event (Creators, Referrals). No spend was posted on event days.
10. **The data cannot answer:** college, city, age or demographics of people; ticket price or revenue; venue capacity (the 88 waitlisted people suggest a cap, but no number is given); incremental lift from any channel; why people cancelled.
