# CampusFest Growth Center: brand and style sheet

**Idea:** clinical clarity, as in RISA Labs' black, white and grey base, with one signature colour: **RISA Signal Blue** (`#2a45e6` light / `#7d8fff` dark). Everything else is ink, surfaces and a saturated data palette. All colour is a CSS variable generated from `src/theme/tokens.ts`; nothing in a component may use a raw hex value.

## Type
- **Text and headings:** Anek Latin (Ek Type, Indian foundry, open licence; variable `wght` 100–800, `wdth` 75–125). Section titles are bold, uppercase and +0.03em tracked.
- **Numbers:** Martian Mono. Use `.num` for every figure in tiles, tables, axes and inputs, so columns align without relying on tabular-figure support.
- **Numbers inside sentences:** the `Num` face maps only digits, `₹ % + − ×` to Martian Mono via `unicode-range`. Running text therefore renders figures in the number font at the **same size** with no extra markup. No serif anywhere.

| Role | Size (rem) | Weight |
|---|---|---|
| KPI figure | 1.875 | 600 mono |
| Hero sentence | 1.125 | 400 |
| Card title | 1.0, uppercase | 700 |
| Body / table cell | 0.875 | 400 |
| Caption, axis, hint | 0.75 | 400 |

All sizes are rem, so the layout follows the user's text size (checked at 200%).

## Colour tokens (WCAG AA verified by `npm run check:contrast`)
| Token | Light | Dark |
|---|---|---|
| `--canvas` | `#f4f5f8` | `#07090f` |
| `--surface` | `#ffffff` | `#11151f` |
| `--surface-2` | `#eef0f5` | `#191e2b` |
| `--line` | `#d5d9e2` | `#2c3344` |
| `--line-strong` | `#7a8296` | `#6d7790` |
| `--ink` | `#0b0f19` | `#f2f4f8` |
| `--ink-2` | `#2b3242` | `#d0d5e0` |
| `--muted` | `#566072` | `#9aa3b5` |
| `--brand` | `#2a45e6` | `#7d8fff` |
| `--brand-text` | `#2238c4` | `#9fadff` |
| `--brand-soft` | `#e8ecff` | `#1c2350` |
| `--on-brand` | `#ffffff` | `#07090f` |
| `--hero` | `#0b0f19` | `#161c33` |
| `--callout` (takeaway line) | `#ffd43b` | `#ffd43b` |
| `--on-callout` | `#0b0f19` | `#0b0f19` |
| `--good` | `#14803c` | `#3ecf72` |
| `--good-text` | `#0f6b31` | `#5fdc8c` |
| `--warn` | `#b26b00` | `#f2b13d` |
| `--warn-text` | `#7d4a00` | `#f5c46a` |
| `--bad` | `#cf2b3c` | `#ff6b78` |
| `--bad-text` | `#a51d2d` | `#ff8a94` |
| `--focus` | `#2a45e6` | `#9fadff` |

**Data series (fixed order, colour follows the campaign id, never its rank):** `#2a45e6`/`#7d8fff` · `#e5550f`/`#ff8a4c` · `#00856f`/`#2fd1b4` · `#a77700`/`#f2c230` · `#c4237a`/`#ff6fb5` · `#2f8a2f`/`#6fdc6f` · `#7340e8`/`#b394ff` · `#d42f3f`/`#ff6b78`. Extra series fold into neutral `chart-9`.

**Rules:**
- Every text pair is at least 4.5:1, and every chart mark, status mark, focus ring and control border is at least 3:1, in both themes. CI fails otherwise.
- Status is never colour alone: ▲ Scale / ● Keep / ◆ Fix / ■ Stop, ▲▼ for above or below target, signed numbers (+150, −328), and ✓/✕ on toasts.

## Spacing and shape
- 4px base grid. Card padding is 16px (20px from 640px). Gaps between cards are 20px.
- Radii: 8px on controls, 12px on cards, 16px on sheet tops.
- **Every control is at least 44×44px**, with a 3px focus ring in `--focus` and a 2px offset.
- Cards have a 3px brand rule under the title, like the section bars in the slides.

## Charts
- One y-axis per chart. Two measures means two charts.
- Colours are read from tokens at render time, so charts switch with the theme. The grid uses `chart-grid`, the axes `chart-axis`, and goal or target lines a dashed `chart-ref` or the series colour.
- Lines are told apart by **dash pattern as well as colour** (solid, long dash, dotted). Bars are labelled on the axis.
- Every chart sits in `ChartFrame`: an `aria-label` summary sentence plus a visually hidden data table.
- Tooltips use dd/mm/yyyy and the column's unit. Animations are off under `prefers-reduced-motion`.

## Units and dates
- **Dates are always dd/mm/yyyy** (inputs use the `DateField` picker; timestamps are shown in IST).
- **Money:** totals, budgets, spend and gaps are in lakh (`₹2.74 L`). Unit costs are whole rupees (`₹134`). One unit per column.

## Components
- **Detail card:** every selectable campaign, task, signal, KPI or change opens the same card (facts → formulas → sources → actions). It docks in the right pane at 1024px and up, and becomes a bottom sheet below that (handle, swipe down or Esc to close, focus trapped).
- **Chips** wrap and never scroll.
- **Narrow tables:** columns drop by container width and the rest move into the card. Below 640px the campaign table becomes rows of campaign · share of spend · cost per visitor.
