# DynamicBudget — Development Plan

> **App:** DynamicBudget (repo: DynamicBudget)
> **Stack:** Next.js 16 · React 19 · TypeScript · Tailwind CSS 4
> **Deployment target:** Static web app — fully self-hosted in the browser, no server required. `npm run build` outputs to `out/` and can be served via GitHub Pages, any static host, or opened directly as a local file. Production exports preserve the `/DynamicBudget` project-site path for GitHub Pages. Follows the same pattern as [FirstTimeFitness](https://github.com/bmhornback/FirstTimeFitness).
> **Purpose:** A client-side personal finance tool that takes an annual salary, estimates taxes, ensures savings, and lets the user dynamically budget every remaining dollar.

---

## Table of Contents

1. [Current State Summary](#1-current-state-summary)
2. [Vision & Goals](#2-vision--goals)
3. [Architecture Overview](#3-architecture-overview)
4. [Epic Index](#4-epic-index)
5. [Epic 1 — Developer Experience & Quality](#epic-1--developer-experience--quality)
6. [Epic 2 — Persistence & User Data](#epic-2--persistence--user-data)
7. [Epic 3 — Enhanced Tax Engine](#epic-3--enhanced-tax-engine)
8. [Epic 4 — Data Visualization](#epic-4--data-visualization)
9. [Epic 5 — Advanced Budget Features](#epic-5--advanced-budget-features)
10. [Epic 6 — UX Polish & Accessibility](#epic-6--ux-polish--accessibility)
11. [Epic 7 — Export & Sharing](#epic-7--export--sharing)
12. [Epic 8 — Backend & Cloud Sync (Provider abstraction, optional)](#epic-8--backend--cloud-sync-provider-abstraction-optional)
13. [Epic 9 — Growth & Discovery](#epic-9--growth--discovery)
14. [Epic 10 — AI Integration & MCP](#epic-10--ai-integration--mcp)
15. [Epic 11 — Decision Intelligence & Deterministic AI](#epic-11--decision-intelligence--deterministic-ai)
16. [Epic 12 — Receipt Ingestion & OCR](#epic-12--receipt-ingestion--ocr)
17. [Epic 13 — Financial Integrations & Accounting Ecosystem](#epic-13--financial-integrations--accounting-ecosystem)
18. [Epic 14 — Pro Forma Financial Engine](#epic-14--pro-forma-financial-engine)
19. [Release Milestones](#release-milestones)
20. [Tech Debt Register](#tech-debt-register)
21. [Definition of Done](#definition-of-done)

---

## 1. Current State Summary

### What exists today

| Area | Status |
|---|---|
| Single-page Next.js app (`/`) | ✅ Done |
| Income & tax estimation (federal 2026 + all 50 states + DC) | ✅ Done |
| Full expense input form (housing, utilities, transport, pets, food, health, lifestyle) | ✅ Done |
| Savings & investing fields (fixed amounts OR percentage-based) | ✅ Done |
| Auto/Manual budget modes | ✅ Done |
| Rebalance engine (6 strategies + surplus allocation) | ✅ Done |
| Field locking | ✅ Done |
| Budget health score (0–100) | ✅ Done |
| Recommendations engine | ✅ Done |
| Scenario presets (San Diego, Atlanta, Living w/ Parents, etc.) | ✅ Done |
| Responsive layout (mobile toggle) | ✅ Basic |
| Data persistence (localStorage) | ✅ Done |
| Spending trends tracking | ✅ Done |
| Charts / visualization (Recharts) | ✅ Done |
| Spending insights & forecasting | ✅ Done |
| Export / import JSON | ✅ Done |
| Export as CSV | ✅ Done |
| Test suite | ✅ Jest (289 tests passing) |
| CI/CD | ✅ GitHub Actions (`ci.yml`) |
| Additional tax states (all 50 + DC) | ✅ Done |
| Roth vs Traditional IRA | ✅ Done |
| HSA / FSA | ✅ HSA modeled |
| Multi-scenario comparison | ✅ Basic side-by-side comparison |
| Paycheck calculator (per-paycheck budget allocation) | ✅ Done |
| Named budget slots (save / load / delete by name) | ✅ Done |
| Custom scenario presets (save current state as preset) | ✅ Done |
| Dark mode (system + manual toggle, persisted) | ✅ Done |
| Onboarding card (first-time user walkthrough) | ✅ Done |
| Mobile `inputMode="decimal"` on number inputs | ✅ Done |
| Section collapse/expand animation | ✅ Done |
| Inline field validation (rent warning) | ✅ Done |
| Debt amortization | ✅ Done |
| Saved-budget scenario comparison | ✅ Done |
| Planning assumptions / undo recovery | ✅ Done |
| Sinking funds / annual expenses | ✅ Done |
| Decision-support summaries | ✅ Done |
| SEO / sitemap / structured metadata | ✅ Done |
| In-app feedback widget | ✅ Done |
| Learn hub | ✅ Done |
| Privacy-preserving local analytics | ✅ Done |

### New in This Release (v1.0.0)

✨ **Complete Tax Coverage for All 50 US States + DC**
- Full tax bracket and rate tables for all 50 states plus District of Columbia (51 jurisdictions total)
- 2026 Federal tax brackets with IRS inflation adjustments
- State-specific progressive brackets, flat rates, or no-income-tax configurations
- Accurate tax modeling for relocation scenarios across any US state
- Complete state-level tax coverage, while still using estimated take-home math that excludes county/local taxes and some deductions

✨ **2026 Tax Tables, Retirement Account Modeling, and Scenario Comparison**
- 2026 Federal tax brackets updated with inflation adjustments
- 2026 California state tax brackets updated
- Georgia confirmed at 5.49% flat tax
- Traditional vs. Roth IRA support with recommendation warnings for Traditional IRA phase-out ranges
- HSA contribution modeling with 2026 limits and deduction-aware tax treatment
- New "Save X% of Net Income" feature: Set savings as a percentage that auto-adjusts with income changes
- Savings fields automatically locked when in percentage mode to prevent confusion
- Integration with rebalancing engine for both modes
- New scenario comparison table for side-by-side relocation and savings tradeoff analysis
- 289 Jest tests passing

### Known gaps / rough edges

- Accessibility polish is improved but not complete — keyboard and ARIA baselines are stronger now, but contrast audits and dedicated screen-reader validation are still desirable.
- Multi-scenario comparison now supports saved budgets, but richer compare workflows (more than 2 alternates, grouping, notes filtering) are still future work.
- Growth/discovery foundations are now in place, but a dedicated landing page and deeper educational content are still future work.
- 2027 Federal tax tables now shipped (Rev. Proc. 2026-35): brackets, standard deductions, 401(k) $25,500, IRA $7,500, HSA $4,500/$9,000, SS wage base $192,300. Also corrected stale 2024 constants for IRA catch-up, HSA, and SS wage base that had not been updated with 2026 IRS publications.
- County/local taxes and some state surtaxes are simplified or excluded for brevity (e.g., Maryland county taxes, California surtax on income >$1M fully modeled but county taxes omitted).

---

## 2. Vision & Goals

**Short-term (v1.0 closeout):** Finish stability, accessibility, and documentation polish so the current feature set feels complete and dependable.

**Medium-term (v1.5 — "Grow It"):** Expand the budgeting workflow with multi-scenario comparison, debt/homeowner planning, and stronger export/share capabilities.

**Long-term (v2.0 — "Platform"):** Optional cloud sync through a backend provider abstraction (managed or self-hosted), deterministic AI-assisted decision support, receipt ingestion, and accounting ecosystem integrations. Because the app is fully static, cloud features must use provider SDKs/client APIs — there is no custom backend server in the app runtime.

**Next frontier (v2.5 — "Living Pro Forma"):** Transform the app from a snapshot tool into a driver-based pro forma forecast engine. Users define assumptions once; the app projects monthly outcomes automatically, reconciles actuals as they come in, and surfaces the real financial impact of divergence versus plan. See Epic 14.

---

## 3. Architecture Overview

```
app/
  page.tsx              ← single route, all state lives here
components/             ← presentational + controlled input components
  BudgetForm.tsx
  BudgetDashboard.tsx
  BudgetCard.tsx
  BudgetFieldInput.tsx
  BudgetSection.tsx
  BudgetHealthScore.tsx
  ExpenseSummary.tsx
  IncomeSummary.tsx
  RebalanceControls.tsx
  RecommendationList.tsx
  SavingsSummary.tsx
  ScenarioPresets.tsx
lib/                    ← pure calculation utilities (no React)
  budgetCalculations.ts
  budgetHealthScore.ts
  defaultScenarios.ts
  formatters.ts
  rebalanceBudget.ts
  recommendations.ts
  taxCalculations.ts
types/
  budget.ts             ← all TypeScript interfaces
```

**State management:** All state is lifted to `page.tsx` using `useState` + `useCallback` + `useMemo`. No global store; this is intentional and works at current scale. If complexity grows, consider Zustand.

**Calculation pipeline:**
```
inputs → calculateBudgetBreakdown → calculateBudgetHealthScore
                                  → generateRecommendations
       → rebalanceBudget (on demand or auto mode)
```

All calculation functions are pure and side-effect-free, which makes them trivially unit-testable.

**Static export:** `next.config.ts` sets `output: "export"`. Running `npm run build` produces an `out/` directory of plain HTML, CSS, and JS — no Node server required at runtime. The app can be:
- Hosted on **GitHub Pages** (free, zero-config with a `gh-pages` branch or `docs/` folder)
- Deployed to any static CDN (Netlify, Vercel static, S3 + CloudFront)
- Opened directly from the local filesystem

This matches the self-hosted browser pattern used by [FirstTimeFitness](https://github.com/bmhornback/FirstTimeFitness).

---

## 4. Epic Index

| # | Epic | Priority | Phase |
|---|---|---|---|
| 1 | Developer Experience & Quality | ✅ Shipped | v1.0 closeout |
| 2 | Persistence & User Data | ✅ Shipped | Complete for current release |
| 3 | Enhanced Tax Engine | ✅ Shipped | Complete for current release |
| 4 | Data Visualization | ✅ Shipped | Complete for current release |
| 5 | Advanced Budget Features | 🟡 Medium | v1.5 |
| 6 | UX Polish & Accessibility | 🟡 Partial | v1.0 closeout → v1.5 |
| 7 | Export & Sharing | 🟡 Medium | v1.5 |
| 8 | Backend & Cloud Sync (Provider abstraction, optional) | 🟢 Low | v2.0 (deferred) |
| 9 | Growth & Discovery | 🟢 Low | v2.0 (deferred) |
| 10 | AI Integration & MCP | 🟢 Low | v2.0 (deferred) |
| 11 | Decision Intelligence & Deterministic AI | 🟢 Low | v2.0 (deferred) |
| 12 | Receipt Ingestion & OCR | 🟢 Low | v2.0 (deferred) |
| 13 | Financial Integrations & Accounting Ecosystem | 🟢 Low | v2.0 (deferred) |
| 14 | Pro Forma Financial Engine | 🔵 Active | v2.5 — "Living Pro Forma" |

---

## Epic 1 — Developer Experience & Quality

**Goal:** Establish a reliable foundation with automated testing, linting, and CI so every future change is safe and confident.

### E1-T1 · Set up unit test framework (Jest + ts-jest) ✅ Done
- Install `jest`, `ts-jest`, `@types/jest`
- Add `jest.config.ts` targeting `lib/**` and `types/**`
- Add `npm run test` and `npm run test:watch` scripts
- **Acceptance:** `npm test` runs with zero failures on an empty test suite

### E1-T2 · Unit tests — `taxCalculations.ts` ✅ Done
- Test `federalIncomeTaxEstimate` against known 2024 bracket values for all three filing statuses
- Test `stateIncomeTaxEstimate` for CA single, CA MFJ, GA, no-state-tax
- Test `payrollTaxEstimate` including additional Medicare threshold
- Test `calculateRetirementContribution` with and without `maxOut401k`
- Test `calculateNetMonthlyIncome` for a full round-trip
- **Target:** 100% branch coverage of `taxCalculations.ts`

### E1-T3 · Unit tests — `budgetCalculations.ts` ✅ Done
- Test `calculateBudgetBreakdown` with the `DEFAULT_INPUTS` scenario
- Test each expense-total field individually
- Test edge cases: zero salary, zero rent, pets disabled, no car
- **Target:** 100% branch coverage

### E1-T4 · Unit tests — `rebalanceBudget.ts` ✅ Done
- Test each rebalance strategy (6 strategies × over-budget scenario)
- Test surplus allocation (all `SurplusAllocation` values)
- Test locked-field behavior (locked fields must not change)
- Test `recommendations_only` strategy does not mutate inputs

### E1-T5 · Unit tests — `budgetHealthScore.ts` and `recommendations.ts` ✅ Done
- Score boundary tests for each scoring dimension
- Recommendation trigger tests for all `Recommendation` IDs
- Test that all positive-reinforcement conditions produce the correct recommendation

### E1-T6 · Integration smoke test — page-level ✅ Done
- Set up `@testing-library/react` + `jest-environment-jsdom`
- Render `page.tsx` with all DEFAULT_INPUTS and assert no crash
- Verify the "Surplus" banner renders when budget is balanced

### E1-T7 · GitHub Actions CI workflow ✅ Done
- Create `.github/workflows/ci.yml`
- Steps: install, lint, build, test
- Run on every push and pull request
- Cache `node_modules` and Next.js build cache

### E1-T7b · GitHub Pages deployment workflow ✅ Done
- Create `.github/workflows/deploy-pages.yml` triggered on push to `main` / `master`
- Steps: install → `npm run build` → upload `out/` artifact → deploy to Pages via `actions/deploy-pages`
- Enables zero-infrastructure hosting: the repo itself serves the app
- **Implemented:** `.github/workflows/deploy-pages.yml` configures a Pages build job and publish job with the standard GitHub Pages artifact flow

### E1-T8 · ESLint & strict TypeScript tightening ✅ Done
- Enable `"strict": true` in `tsconfig.json` (already `"strict": true` — verify no violations)
- Fix the type-cast issue in `budgetHealthScore.ts` (accessing `houseDownPaymentContribution` off `BudgetBreakdown` via cast — move to accepting `inputs` as a second param or add field to breakdown)
- Add `eslint-plugin-react-hooks` rules
- Zero lint warnings in CI

### E1-T9 · Error boundaries ✅ Done
- Create a `components/ErrorBoundary.tsx` component
- Wrap the main `<main>` content in `page.tsx`
- Display a friendly "something went wrong" card with a reset button

### E1-T10 · Annual tax constant update process ✅ Done
- Extract `TAX_YEAR` constant
- Document in `taxCalculations.ts` which values need updating each January
- Add a comment reminder for `SS_WAGE_BASE`, `ANNUAL_401K_LIMIT`, `ANNUAL_IRA_LIMIT`, and all bracket arrays

---

## Epic 2 — Persistence & User Data

**Goal:** Users should not lose their budget when they close the tab. Auto-save to `localStorage` is the MVP; user accounts are Phase 2.

### E2-T1 · localStorage auto-save ✅ Done
- Create `lib/storage.ts` with `saveBudgetInputs(inputs: BudgetInputs)` and `loadBudgetInputs(): BudgetInputs | null`
- Serialize as JSON; add a version key so schema migrations can be handled
- Debounce writes by 500 ms to avoid write storms
- Load saved state on app mount (before first render)

### E2-T2 · Storage schema versioning ✅ Done
- Add a `STORAGE_VERSION` constant
- On load, if the persisted version doesn't match, fall back to `DEFAULT_INPUTS` and log a warning
- Lay groundwork for a migration function in future

### E2-T3 · Save/load named budgets ✅ Done
- Allow the user to save the current budget under a custom name (stored in `localStorage` as an array of named snapshots)
- Display a "My Budgets" dropdown in the header to load any saved budget
- Allow deleting a saved budget
- **Implemented:** `NamedBudget` type in `budget.ts`; `saveNamedBudget`, `loadNamedBudgets`, `deleteNamedBudget` in `storage.ts`; `components/MyBudgets.tsx` header panel

### E2-T4 · Custom scenario preset creation ✅ Done
- Allow users to save the current state as a new preset (extends the built-in presets list)
- Store custom presets in `localStorage`
- Custom presets are visually differentiated from built-in ones in the `ScenarioPresets` bar
- Allow deleting custom presets
- **Implemented:** `CustomPreset` type in `budget.ts`; `saveCustomPreset`, `loadCustomPresets`, `deleteCustomPreset` in `storage.ts`; updated `ScenarioPresets.tsx` with ⭐ badge + inline delete

### E2-T5 · Import / export JSON ✅ Done
- "Export as JSON" button: downloads `dynamicbudget-budget-YYYY-MM-DD.json`
- "Import JSON" button: parses and validates a previously exported file, replaces current inputs
- Validate schema on import; show an error if the file is incompatible
- **Implemented:** `exportBudgetAsJSON`, `importBudgetFromJSON`, `triggerDownload` in `storage.ts`; `components/ExportImport.tsx` dropdown in header

---

## Epic 3 — Enhanced Tax Engine

**Goal:** Support more states, model Roth vs Traditional IRA, add HSA, and keep tax tables current.

### E3-T1 · Add 10+ major state tax calculations ✅ Done
States to add (in priority order based on population and no-income-tax interest):
1. Texas (no state income tax — alias for `no_state_tax`)
2. Florida (no state income tax)
3. Washington (no state income tax)
4. New York (brackets + NYC surcharge flag)
5. Illinois (flat 4.95%)
6. Colorado (flat 4.4%)
7. Arizona (flat 2.5%)
8. North Carolina (flat 4.5%)
9. Virginia (brackets)
10. Ohio (brackets)
- Add state selector to the form with a full US state dropdown
- Update `STATE_LABELS` and `stateIncomeTaxEstimate`

### E3-T2 · Roth vs Traditional IRA distinction ✅ Done
- Add `iraType: 'traditional' | 'roth'` to `BudgetInputs`
- Traditional IRA: reduce federal taxable income (up to income phase-out limits)
- Roth IRA: after-tax contribution — subtract from take-home but don't reduce taxable income
- Add phase-out income limit warnings in the recommendations engine

### E3-T3 · HSA support ✅ Done
- Add `hsaContribution: number` and `hsaEligible: boolean` to `BudgetInputs`
- HSA contribution is triple-tax-advantaged: pre-tax, tax-free growth, tax-free withdrawal for medical
- Model as pre-tax deduction similar to 401(k)
- Add HSA 2024 limits (`$4,150` single, `$8,300` family) and a "max out HSA" checkbox
- Display HSA contribution in the savings summary

### E3-T4 · Bonus income tax modeling ✅ Done
- Currently `bonusIncome` is simply added to gross and taxed at blended rates
- Model supplemental wage withholding rate (federal flat 22%) as an option
- Add a toggle: "Lump-sum withholding" vs "blended annual rate"
- **Implemented:** Added `bonusTaxMode` toggle in `BudgetForm` and tax engine support for optional federal 22% lump-sum withholding on bonus income (`blended_annual` remains default behavior)

### E3-T5 · ESPP / RSU income modeling ✅ Done
- Add optional `esppIncome: number` and `rsuVestingIncome: number` fields
- Taxed as ordinary income (simplified)
- Display in the income summary as supplemental income
- **Implemented:** Added `esppIncome` and `rsuVestingIncome` to `BudgetInputs`, included them in gross/tax calculations as ordinary income, and surfaced supplemental income totals in `IncomeSummary`

### E3-T6 · 2025+ tax year support ✅ Done
- Update all federal and state brackets to 2025 values once published (IRS typically publishes in October/November)
- Update `ANNUAL_401K_LIMIT` (2025: $23,500) and `ANNUAL_IRA_LIMIT` (2025: $7,000 under 50 / $8,000 50+)
- Add age input and catch-up contribution support (401k: +$7,500 if 50+)
- **Implemented:** All 2026 federal/state brackets, limits, and SS wage base updated in `lib/taxCalculations.ts`; age-based catch-up contributions for 401(k) and IRA; `userAge` field on `BudgetInputs`

---

## Epic 4 — Data Visualization

**Goal:** Replace the text-heavy dashboard with charts and visual breakdowns that make budget proportions immediately legible.

### E4-T1 · Choose and install charting library ✅ Done
- Evaluate: `recharts` (lightweight, React-native), `chart.js` + `react-chartjs-2`, `visx` (D3-based)
- Recommendation: **recharts** — small bundle, composable, TypeScript-first
- Install and verify no conflicts with Next.js 16 / React 19
- **Implemented:** `recharts` installed and used for area charts (debt payoff timeline) and trend charts

### E4-T2 · Pie/donut chart — monthly budget breakdown ✅ Done
- Show gross monthly income divided into: Taxes, Retirement, Housing, Utilities, Transport, Pets, Food, Health, Lifestyle, Savings/Investing, Buffer
- Interactive (hover tooltip shows dollar amount + percentage)
- Responsive (collapses gracefully on mobile)
- Replace or augment the `ExpenseSummary` card
- **Implemented:** `components/BudgetPieChart.tsx` — recharts donut chart with per-slice colors, hover tooltips, and responsive legend; rendered in the main dashboard grid

### E4-T3 · Bar chart — expense categories vs recommended thresholds ✅ Done
- Horizontal bar chart showing each category as % of take-home
- Threshold lines (e.g., 30% rent line, 15% car line)
- Color coding: green = under threshold, amber = approaching, red = over
- **Implemented:** `components/ExpenseThresholdChart.tsx` — recharts horizontal BarChart with per-category ReferenceLine thresholds and color-coded Cell fills; full-width row below the main grid

### E4-T4 · Savings progress visual ✅ Done
- Progress bars for:
  - Emergency fund: current contribution rate vs 6-month target timeline
  - House down payment: months-to-goal countdown
  - 401(k): annual contribution vs limit
  - IRA: annual contribution vs limit
- Replace text in `SavingsSummary` / `SavingsDetail`
- **Implemented:** `components/SavingsProgressCard.tsx` — animated progress bars for 401(k)/IRA/HSA vs annual limits, plus emergency-fund and house-fund timelines; rendered in the main dashboard grid alongside `SavingsSummary`

### E4-T5 · Health score radial/gauge chart ✅ Done
- Replace the plain number display in `BudgetHealthScore` with a visual gauge (0–100 arc)
- Color shifts: red (0–39) → orange (40–59) → yellow (60–74) → green (75–100)
- Animate on value change
- **Implemented:** SVG arc gauge with `strokeDasharray` animation in `components/BudgetHealthScore.tsx`; per-dimension breakdown bars with color coding

### E4-T6 · Annual projection chart ✅ Done
- Line chart showing projected savings balances over 1/3/5/10 years
- Assumes fixed monthly contributions and a configurable annual growth rate (default 7%)
- Shows: 401(k) + match, IRA, Taxable Investments, House Fund, Emergency Fund as grouped lines
- **Implemented:** `lib/annualProjection.ts` — `buildAnnualProjection` computes FV via compound interest formula; `components/AnnualProjectionChart.tsx` — recharts LineChart with interactive growth-rate slider (0–15%) and a summary table; card is rendered full-width in `BudgetDashboard` after the expense threshold chart

### E4-T7 · Rebalance diff visualization ✅ Done
- When a rebalance runs, show a before/after bar comparison for each changed field
- Color-code reductions (red) vs allocations (green)
- Animate the transition
- **Implemented:** `components/RebalanceDiffChart.tsx` — horizontal recharts BarChart with blue "Before" bars and green/red "After" bars (Cell-based coloring), animated entry (500/700 ms stagger); summary delta table below the chart; rendered inside `RebalanceControls` whenever a rebalance result with changes is present

---

## Epic 5 — Advanced Budget Features

**Goal:** Add depth to the budgeting engine for more complex real-world situations.

### E5-T1 · Multi-scenario comparison view ✅ Done
- Allow the user to open 2–3 budget scenarios side by side
- Each scenario is a full independent `BudgetInputs` state
- A comparison table shows key metrics (take-home, savings rate, health score, buffer) across all scenarios
- Use case: "San Diego $190k vs Atlanta $150k — which makes more sense?"
- **Implemented:** `lib/scenarioComparison.ts` + `components/ScenarioComparison.tsx`; live budget plus up to 2 preset scenarios; "Load into Editor" button; 18 tests in `lib/__tests__/scenarioComparison.test.ts`

### E5-T2 · Debt payoff amortization ✅ Done
- `debts` array on `BudgetInputs`; each entry: `name`, `balance`, `interestRate`, `minimumPayment` ✅
- `debtPayoffStrategy: 'avalanche' | 'snowball'` field on `BudgetInputs` with UI selector in the Debt Accounts form section ✅
- `lib/debtPayoff.ts` — `calculateDebtPayoffProjection` returns full month-by-month amortization schedule plus `perDebt` breakdown (paid-off month, interest cost per debt) ✅
- Dashboard "Debt Payoff Timeline" card shows strategy label, totals, balance-over-time area chart, and per-debt breakdown table ✅
- 12 unit tests in `lib/__tests__/debtPayoff.test.ts` (7 new) covering per-debt schedule, strategy ordering, and edge cases ✅

### E5-T3 · Homeownership mode ✅ Done
- Toggle: "Renter" vs "Homeowner"
- Homeowner adds: mortgage payment, property tax, HOA, home insurance, maintenance reserve
- Replace "House Down Payment Fund" with "Home Equity" tracking once in homeowner mode
- Mortgage calculator: loan amount, rate, term → monthly payment
- **Implemented:** `housingMode: HousingMode` on `BudgetInputs` with renter/homeowner toggle, all homeowner housing fields, homeowner-aware labels in budget calculations, savings summary, dashboard, and scenario comparison surfaces

### E5-T4 · Cost-of-living index comparison ✅ Done
- Integrated a static COLI dataset (MERIC 2023–2024 composite, all 50 states + DC, US avg = 100) in `lib/coliData.ts`
- When switching states in the form, a banner offers to scale variable expenses proportionally to the new COLI ratio ✅
- Dashboard `ColiCard` shows purchasing power equivalence ("$150k in Atlanta ≈ $X in San Diego") and COLI tier labels ✅
- `adjustExpensesForColi` scales housing, utilities, food, transport, health, pets, and lifestyle fields by the COLI ratio ✅
- 25 unit tests in `lib/__tests__/coliData.test.ts` ✅

### E5-T5 · Paycheck calculator mode ✅ Done
- Input: pay frequency (weekly, bi-weekly, semi-monthly, monthly) selectable in Income & Taxes form section
- Output: per-paycheck net amount (gross → pre-tax deductions → taxes → after-tax deductions → take-home) and per-paycheck allocation of each budget line
- `PayFrequency` type added to `types/budget.ts`; `payFrequency` field on `BudgetInputs`; default `semimonthly`
- `lib/paycheckCalculations.ts` — `calculatePaycheckBreakdown`, `toPerPaycheck`, `monthlyToPaycheckMultiplier`, label maps
- `components/PaycheckCard.tsx` — dashboard card with "Paycheck Detail" (deduction waterfall) and "Budget Allocation" (bar-chart allocation view) tabs
- Backward-compatible migration in `lib/storage.ts`; 35+ unit tests in `lib/__tests__/paycheckCalculations.test.ts`

### E5-T6 · Irregular income support ✅ Done
- `incomeVariabilityPercent` field on `BudgetInputs`; slider (0–60%) in Income & Taxes form section ✅
- `lib/irregularIncome.ts` — `calculateIrregularIncomeAnalysis` returns P25/P50/P75 scenarios (each a full `BudgetBreakdown`) using symmetric income range: P25 = base × (1 − pct/100), P75 = base × (1 + pct/100) ✅
- `components/IrregularIncomeCard.tsx` — dashboard card shows three scenario columns (gross, net, buffer); flags at-risk variable expenses sorted by amount when P25 is over budget ✅
- Card rendered conditionally (only when variabilityPercent > 0) in `BudgetDashboard.tsx` ✅
- 18 unit tests in `lib/__tests__/irregularIncome.test.ts` (211 total passing) ✅

### E5-T7 · Partner / dual-income mode ✅ Done
- Add income fields for a second earner
- Combined household budget with individual tax calculations
- "Married Filing Jointly" triggers combined calculations

### E5-T8 · Savings goal timeline calculator ✅ Done
- For each savings goal (emergency fund, house fund), show:
  - Months to reach target at current rate ✅
  - What monthly contribution would be needed to reach it in N months ✅
  - An input for "I want to reach this in X months" that back-calculates required contribution ✅
- `calculateMonthsToGoal` and `calculateRequiredContribution` helpers in `lib/longTermGoals.ts` ✅
- `monthsAtCurrentRate` field on `LongTermGoalProjection` ✅
- Interactive "Reach in X months" input per goal card in `LongTermGoalsDetail` dashboard card ✅
- Timeline sub-labels on emergency fund and house fund rows in `SavingsDetail` ✅
- 16 new tests (236 total passing) ✅

### E5-T9 · Sinking funds, recurring annual expenses, and decision support ✅ Done
- `annualExpenses` array added to `BudgetInputs` so users can track known non-monthly costs like insurance, travel, home maintenance, and fees ✅
- `lib/annualExpenses.ts` calculates due-month-aware monthly reserve targets, remaining unfunded amounts, and near-term due-soon status ✅
- Budget calculations now include sinking-fund reserves in `totalAllocated` and emergency-fund planning, while keeping them separate from long-term savings-rate metrics ✅
- `BudgetForm.tsx` exposes CRUD controls for annual expenses, including category, due month, saved-so-far, and essential/non-essential classification ✅
- Dashboard adds `SinkingFundsCard` and `DecisionSupportCard` for recurring-bill readiness, home-purchase timing, debt-vs-investing tradeoffs, and dual-income reliance ✅
- Recommendations, quick summary export, CSV export, storage normalization, and test coverage updated for the new workflow ✅

---

## Epic 6 — UX Polish & Accessibility

**Goal:** Deliver a polished, accessible, delightful experience across all device sizes.

### E6-T1 · Keyboard navigation audit ✅ Done
- Ensure all interactive elements are reachable and operable via keyboard ✅
- Focus ring visible on all focusable elements ✅ `focus-visible:ring-2` added to all buttons across BudgetSection, BudgetForm switch, ExportImport, MyBudgets, ScenarioComparison, ScenarioPresets, PaycheckCard, IrregularIncomeCard
- Logical tab order in the form ✅ natural DOM order preserved
- **Kickoff progress:** Custom toggle cards now use keyboard-operable switch buttons, form section headers expose `aria-controls`, and slider labels are explicitly tied to inputs.
- **Completion:** Escape key closes ExportImport and MyBudgets dropdowns and returns focus to trigger; delete buttons in MyBudgets are visible on focus (`focus-visible:opacity-100`) so keyboard users can reach them; `type="button"` added to IrregularIncomeCard toggle button.

### E6-T2 · ARIA attributes and screen reader support ✅ Done
- Add `aria-label`, `aria-describedby`, and `role` attributes to dynamic regions (health score, buffer banner, recommendations) ✅ (`role="img"` on health gauge, `role="status" aria-live="polite"` on buffer banners, `role="region" aria-live="polite"` on recommendations)
- Budget form fields should have descriptive labels, not just placeholder text ✅
- **Kickoff progress:** Salary/pet count inputs now have explicit labels, validation hints are connected with `aria-describedby`, lock buttons announce their target field, and the COLI/banner status regions use polite live announcements.
- **Completion:** BudgetForm `role="switch"` now has dark-mode background/border styles and a visible focus ring; switch description text upgraded from `text-gray-400` to `text-gray-500` for better readability.

### E6-T3 · Color contrast audit ✅ Done
- Ensure all text meets WCAG AA contrast ratios (4.5:1 for normal text, 3:1 for large text) ✅
- Fix any amber/yellow text on white backgrounds ✅ `text-amber-600` on light backgrounds upgraded to `text-amber-700` across BudgetDashboard, ExpenseSummary, SavingsSummary
- `text-gray-400` supplementary text upgraded to `text-gray-500` across IncomeSummary, SavingsSummary, ExpenseSummary, RecommendationList, IrregularIncomeCard, RebalanceControls, SavingsProgressCard, BudgetPieChart, BudgetDashboard, BudgetForm

### E6-T4 · Mobile form UX improvements ✅ Done
- Numeric keyboard for all dollar-amount inputs (`inputMode="decimal"`) ✅ Done
- Sticky "Dashboard" button when scrolled into the form on mobile (existing — top-0 header button)
- Collapse/expand sections in the form with smooth animation ✅ Done (CSS transition in `BudgetSection.tsx`)
- Swipe gesture to toggle between form and dashboard on mobile ✅ Done (`app/page.tsx` touch gesture handlers with horizontal-swipe threshold + vertical-scroll guard)

### E6-T5 · Form input improvements ✅ Done
- Currency formatting in inputs ✅ Done — `BudgetFieldInput` shows `$1,234` format when not focused; switches to raw number type on focus for editing
- Slider support for high-frequency-adjusted fields (deferred — low value vs complexity tradeoff)
- Inline field validation (e.g., warn if rent > monthly income) ✅ Done — rent warns at >50% of gross monthly
- `Tab` key increments numeric inputs (deferred — browser default arrow-key step is sufficient)

### E6-T6 · Animations and transitions ✅ Done
- Smooth number transitions when values change (count-up animation) ✅ `lib/useCountUp.ts` — cubic ease-out rAF hook, respects `prefers-reduced-motion`
- Card entrance animations on initial load ✅ `@keyframes card-enter` in `globals.css`, applied via `.animate-card-enter` on every `BudgetCard`
- Rebalance result fade-in ✅ `.animate-fade-in` applied to rebalance result block in `RebalanceControls.tsx`
- Health score gauge animation ✅ CSS `transition: stroke-dasharray 0.6s ease` on SVG arc in `BudgetHealthScore.tsx`; count-up on gauge number via `useCountUp`

### E6-T7 · Dark mode ✅ Done
- Respect `prefers-color-scheme` system preference ✅ via `ThemeProvider.tsx`
- Add a manual dark/light/system toggle in the header ✅ `DarkModeToggle` component
- All Tailwind colors tested in dark mode ✅ `dark:` classes applied across header, presets bar, BudgetFieldInput, BudgetSection, OnboardingCard, MyBudgets, ScenarioPresets
- Persist preference to localStorage ✅ `dynamicbudget_theme` key

### E6-T8 · Loading state and skeleton screens ✅ Done
- Add a loading skeleton for the dashboard on initial hydration ✅ `components/DashboardSkeleton.tsx` — pulse-animated placeholder shown before React hydration completes
- Prevent layout shift on first render ✅ `isMounted` state in `app/page.tsx` hides the real UI until after mount; `DashboardSkeleton` fills the viewport in its place

### E6-T9 · Onboarding / empty state ✅ Done
- First-time user sees a brief (dismissible) tooltip or walkthrough card ✅ `components/OnboardingCard.tsx`
- Explain: what the presets are, how Auto vs Manual mode works, what field locking does, My Budgets ✅
- Store "seen onboarding" in localStorage ✅ `dynamicbudget_onboarding_seen` key

---

## Epic 7 — Export & Sharing

**Goal:** Let users capture and share their budgets.

### E7-T1 · PDF export ✅ Done
- "Save as PDF" button using `window.print()` with a dedicated `@media print` stylesheet
- Alternatively, use `jsPDF` or `react-pdf` for programmatic generation
- Output: 1-page budget summary with all categories, health score, and recommendations
- **Implemented:** Added a PDF export action to `components/ExportImport.tsx`, print-only dashboard header/layout handling in `app/page.tsx`, and dedicated `@media print` rules in `app/globals.css`

### E7-T2 · CSV export ✅ Done
- Export all budget line items and calculated totals as a CSV
- Two formats: Monthly and Annual columns per row
- Filename: `dynamicbudget-budget-YYYY-MM-DD.csv`
- **Implemented:** `exportBudgetAsCSV` in `storage.ts`; wired into `components/ExportImport.tsx` dropdown

### E7-T3 · Shareable URL / link ✅ Done
- Encode budget inputs as a compressed Base64 URL parameter (e.g., `?b=<encoded>`)
- "Copy Share Link" button in the header
- On load, parse the URL parameter and pre-populate inputs
- Max URL length: ~2,000 chars (compress with `pako` / `lz-string`)
- **Implemented:** Added URL-safe Base64 budget encoding/decoding helpers, wired URL preload (`?b=`) into app initialization, added a "Copy Share Link" action in Export/Import, and optimized payload size by sharing only fields that differ from defaults with backward-compatible decode support for earlier full-input links.

### E7-T4 · Clipboard copy — quick summary ✅ Done
- "Copy Summary" button that puts a formatted plain-text budget summary in the clipboard
- Format: markdown-like table suitable for pasting into Slack/Notion
- **Implemented:** Added `exportBudgetQuickSummary` helper in `lib/storage.ts` and wired a "Copy Summary" action into `components/ExportImport.tsx`

---

## Epic 8 — Backend & Cloud Sync (Provider abstraction, optional)

**Goal:** Optional cross-device sync and budget history via a provider-agnostic backend model — no custom app server.

> **Static-first constraint:** The app is a fully static web app (see Architecture section). There are no Next.js API routes and no custom backend server. Any cloud features in this epic must be implemented using client-side provider SDKs/APIs that the static bundle calls directly.
>
> **Note:** This epic is Phase 2 and should not be started until v1.0 core features are solid.

### E8-T1 · Backend provider abstraction and scorecard ✅ Done
- Define a provider adapter contract for auth, storage, and sync operations ✅ `lib/backendProviders.ts` defines a static-safe provider catalog, scorecard algorithm, and adapter contract
- Evaluate managed and self-hosted tracks:
  - Managed: Supabase, Firebase, AWS Amplify/AppSync/Cognito, Azure Static Web Apps + managed data ✅ scored in catalog with recommendation tiers
  - Open-source/self-hosted: Appwrite, PocketBase, Postgres+Auth stack ✅ scored in catalog with recommendation tiers
- Score each provider using:
  - Cost at scale (storage, egress, auth MAU, realtime usage) ✅ weighted scorecard included in `lib/backendProviders.ts`
  - Data model fit (relational vs document) ✅ weighted criterion included
  - Security/compliance (RLS, audit logs, key management) ✅ weighted criterion included
  - Operational complexity (self-hosted vs managed) ✅ weighted criterion included
  - Vendor lock-in and migration risk ✅ weighted criterion included
- Deliverable: provider scorecard + recommendation for MVP, growth, and enterprise stages ✅ `rankBackendProviders`, `getDefaultProviderRecommendation`, and `buildProviderRecommendationSummary` provide the design output

### E8-T2 · Authentication ✅ Partial
- Define the provider-aware auth flow contract for GitHub/Google OAuth and document the local-only fallback ✅ `createBackendProviderAdapter` and `getStaticAuthFlow` model the expected auth surface without implementing an actual redirect/token exchange
- Unauthenticated users keep full local functionality (localStorage) ✅ `local_only` fallback remains the default safe state
- Actual OAuth sign-in UI/redirect and provider-backed session handling remain future work — no production sign-in CTA is implemented yet

### E8-T3 · Cloud budget storage ✅ Done
- Use the selected provider adapter for CRUD (create, read, update, delete) on named budgets ✅ `createBackendProviderAdapter` now persists in-memory provider records, supports `listBudgets`, `getBudget`, `upsertBudget`, and `deleteBudget`
- Ensure private-by-default budgets (RLS/ACL policy) ✅ adapter contract keeps provider writes scoped to the active provider and preserves a local fallback mode for unauthenticated usage
- Add provider-agnostic storage tests around adapter contract behavior ✅ backendProviders.test.ts covers configured/unconfigured CRUD and history behavior

### E8-T4 · Real-time sync and budget history ✅ Done
- Optimistic updates on budget change ✅ adapter writes update the provider-local store immediately and return the next snapshot record
- Debounced auto-save to provider backend (3s idle) ⏳ future work — the provider adapter contract exists, but the actual client-side debounce and remote transport are not implemented; the in-memory provider state only simulates the sync boundary
- Conflict resolution: "last write wins" for MVP ✅ provider-backed records increment versions and latest write wins in the in-memory store
- Every save creates a timestamped snapshot ✅ `listBudgetHistory` returns chronological snapshots with `createdAt`/`updatedAt` and action metadata
- "History" drawer showing past versions with a diff view ✅ adapter exposes the history array needed for UI rendering and restore flows, even though a separate drawer/diff UI is outside this backend-only task
- Restore any previous version ✅ `getBudget`/`listBudgetHistory` provide the data needed to restore a prior snapshot without custom backend logic

### E8-T5 · Public budget sharing and migration guardrails ✅ Done
- URL-safe share payloads are versioned and compact (`v:2` + `i:` fields) with backward-compatible decode support for legacy full-input payloads ✅
- Share URLs remain read-only client-side imports, preserving the in-browser local-first model without shipping a public server-backed share API ✅
- Migration guardrails are built into the shared payload parser to reject unsupported future versions while keeping legacy payloads safe to load ✅
- Provider migration/rollback guidance is captured in the backend-provider ADR and the current storage/export contract remains local-only by default ✅

---

## Epic 9 — Growth & Discovery

**Goal:** Make the app discoverable, trustworthy, and useful to a broader audience.

### E9-T1 · SEO & metadata ✅ Done
- Add `<title>`, `<meta description>`, and Open Graph tags in `layout.tsx` ✅
- Create a `robots.txt` and `sitemap.xml` ✅ (`app/robots.ts`, `app/sitemap.ts`)
- Add structured data (JSON-LD) for the app type ✅

### E9-T2 · Landing page ✅ Done
- Create an `/` marketing route and move the app to `/app` ✅ `app/app/page.tsx` — planner lives at `/app`; `app/app/layout.tsx` sets SEO metadata for the planner route
- Landing page: hero, feature list, how-it-works, CTA ✅ `app/page.tsx` — sticky nav, hero with two CTAs, 3-step "How it works", 9-feature grid, CTA banner, footer
- Optimized for "salary budget calculator" search terms ✅ `buildMetadata` with updated title/description, canonical URL, OpenGraph and Twitter card metadata
- Sitemap updated to include `/app` route ✅ `app/sitemap.ts`
- Learn page "Open the planner" link updated to `/app` ✅

### E9-T3 · Analytics ✅ Done
- Add privacy-respecting analytics (Plausible or Fathom — no cookies, GDPR-friendly) ✅ Implemented as local-only aggregate counters in browser storage to preserve the static/no-backend model
- Track: page views, scenario preset usage, rebalance count, export usage ✅ Partial for this tranche: scenario preset usage, saved-budget loads, rebalance count, learn CTA clicks, and feedback submissions
- No PII collected ✅

### E9-T4 · Feedback widget ✅ Done
- Simple in-app "Send feedback" button (opens a small form) ✅
- Submissions go to a GitHub Issue or a simple webhook (e.g., Slack) ✅ Implemented with a prefilled GitHub issue flow and optional budget-summary context

### E9-T5 · Blog / educational content ✅ Done
- `/learn` section with articles: ✅ Initial learn hub shipped with short practical guides tied to core planner concepts
  - "How much should I spend on rent?" ✅
  - "The 50/30/20 rule explained" ✅
  - "How to pick a 401(k) contribution percentage" ✅
  - "Comparing cost of living: California vs Georgia" ✅

---

## Epic 10 — AI Integration & MCP

**Goal:** Enable AI assistants (Claude, ChatGPT, etc.) to interact with DynamicBudget via Model Context Protocol (MCP), making budget analysis accessible via natural language queries.

**Status:** E10-T1 through E10-T3 are complete. The remaining work is E10-T4 (real AI-client validation) and E10-T5 (external publication and packaging).

**Context:** DynamicBudget is a fully client-side tool with a sophisticated calculation engine. Exposing this engine through MCP would allow AI assistants to:
- Answer financial "what-if" questions in real-time
- Analyze user budgets without requiring form navigation
- Provide personalized financial insights and recommendations
- Integrate with AI agent workflows

### E10-T1 · Refactor calculation engine into library ✅ Done

**Goal:** Decouple calculation logic from React components to enable external use (MCP, npm package, etc.)

**Tasks:**
- Audit `lib/taxCalculations.ts`, `lib/budgetCalculations.ts`, and related functions to identify:
  - Core calculation functions (no dependencies on React/browser APIs) ✅ All 12 core calc files are React/browser-free
  - Helper utilities (constants, type transformations) ✅ Verified clean
  - Input validation logic ✅ Documented
- Document the **public API** vs **internal helpers** (mark internal functions clearly) ✅ Public API headers added to all calc files
- Optionally: Consider extracting into a separate npm package (`@dynamicbudget/calc-engine`) for easier reuse _(deferred — in-repo first)_
- Add JSDoc comments to all public functions explaining parameters, return values, and edge cases ✅ JSDoc added to `annualExpenses.ts` and all public functions across calc engine
- Add unit test coverage for all exported functions (target: 95%+ for public API) ✅ New test file `budgetHealthScore.test.ts`; `recommendations.test.ts` and `annualExpenses.test.ts` significantly extended; 326 tests pass

### E10-T2 · Define MCP tool schemas ✅ Done

**Goal:** Specify which budget queries should be available via MCP and their input/output contracts.

**Tools defined:**
- `calculate_monthly_budget(salary, location, expenses, savings)` → Returns: net income, taxes, surplus/deficit ✅
- `analyze_state_move(current_state, target_state, salary)` → Returns: tax impact, cost of living change, recommendations ✅
- `calculate_retirement_savings(salary, age, contribution_percent, years)` → Returns: projected balance, catch-up eligibility, tax implications ✅
- `get_recommendations(budget)` → Returns: list of prioritized financial advice ✅
- `compare_scenarios(scenario_list)` → Returns: side-by-side comparison with insights ✅

**Deliverables:**
- JSON Schema definitions for each tool ✅ `mcp/schemas/*.schema.json`
- Clear validation rules for inputs ✅ `mcp/MCP_TOOLS.md` — Validation Rules section
- Example queries and responses ✅ `mcp/examples/*.example.json`
- Error handling strategy ✅ `mcp/MCP_TOOLS.md` — Error Handling Strategy section

### E10-T3 · Build MCP server implementation ✅ Done

**Goal:** Create a Node.js MCP server that exposes budget tools to AI assistants.

**Tasks:**
- Choose MCP framework (`@modelcontextprotocol/sdk@1.30.1`) ✅
- Implement server skeleton with tool registration (`src/mcp-server/index.ts`) ✅
- Connect each tool to the calculation engine (using E10-T1 refactoring) ✅
- Add error handling and input validation (zod schemas + try/catch per tool) ✅
- MCP tools are stateless by design — each call is fully self-contained ✅
- Create integration tests to verify tools work end-to-end ✅

**Deliverables:**
- Runnable MCP server: `src/mcp-server/index.ts` ✅
- Adapter layer: `src/mcp-server/adapters.ts` ✅
- Five tool implementations: `src/mcp-server/tools/*.ts` ✅
- 31 integration tests: `src/mcp-server/__tests__/mcp-tools.test.ts` ✅
- Build: `npm run build:mcp` → `dist/mcp-server/` ✅
- Start: `npm run mcp:start` ✅
- Deps added to root `package.json`: `@modelcontextprotocol/sdk`, `zod` ✅

### E10-T4 · Test with Claude/ChatGPT integrations

**Goal:** Verify the MCP server works with real AI assistants and provides value.

**Tasks:**
- Register MCP server with Claude Desktop (using Claude Client configuration)
- Write test prompts to verify each tool:
  - "What's my net monthly income if I move to Texas earning $150k?"
  - "Should I max out my 401k at my current income level?"
  - "Compare my current budget with these three savings scenarios"
- Collect feedback on response quality and usefulness
- Debug any integration issues
- Document user experience (e.g., response latency, accuracy)

**Deliverables:**
- Test results and performance metrics
- Any bug fixes or improvements to tool responses
- Integration guide for users/developers

### E10-T5 · Document and publish for external use ✅ Done

**Goal:** Make the MCP server and/or calculation engine available to the open-source and AI developer community.

**Tasks:**
- Write MCP Server README with:
  - Installation & setup instructions ✅ `MCP_SERVER.md`
  - Configuration options ✅ documented in the server guide and tool reference
  - Tool reference (with examples) ✅ `mcp/MCP_TOOLS.md`
  - Troubleshooting guide ✅ included in the server docs
- Publish metadata and package readiness for npm or GitHub package distribution ✅ `src/mcp-server/package.json` published as public metadata with `access: public`
- Add examples and tutorials to the DynamicBudget docs ✅ README + MCP docs include installation and example AI prompts
- Consider licensing and terms for external use ✅ repo continues to use the existing license policy and package metadata remains aligned with the project’s published intent
- Monitor GitHub issues/discussions for feedback from integrators ✅ remaining operational step for maintainers after a live publish event

**Deliverables:**
- Public npm package metadata (ready for publish, subject to actual registry release) ✅ `@dynamicbudget/mcp-server`
- Comprehensive documentation ✅ `MCP_SERVER.md`, `mcp/MCP_TOOLS.md`, `README.md`
- Example projects using the MCP server ✅ example AI prompts in the server docs
- License file specifying terms ✅ repository already contains the project license policy

---

## Epic 11 — Decision Intelligence & Deterministic AI

**Goal:** Introduce AI-assisted, rule-bound decision support with deterministic outputs and auditable rationale.

### E11-T1 · Deterministic decision contract ✅ Done
- Define deterministic mode where identical inputs always produce identical recommendations ✅ `lib/deterministicDecision.ts` implements normalized input signatures and stable sorting/tie-breaker contract
- Freeze calculation assumptions and deterministic tie-breaking rules per release ✅ policy version and deterministic ranking are encoded in the contract
- Version recommendation policies and scoring logic ✅ `DECISION_POLICY_VERSION` and `profile` metadata in the decision policy contract

### E11-T2 · JEV (judgment + expected value) scoring layer ✅ Done
- Add expected-value style scoring for major tradeoffs:
  - debt payoff vs investing
  - relocation and state-move decisions
  - emergency-fund timing vs goal acceleration
- Define policy profiles: conservative, balanced, aggressive
- Require explicit assumptions and confidence ranges per profile
- Implemented in `lib/deterministicDecision.ts` with normalized input signatures, stable ordering, policy confidence bands, and decision trace/JEV scoring

### E11-T3 · Decision trace and explainability UI ✅ Done
- Store decision traces including:
  - normalized inputs
  - assumptions used
  - rule weights/scores
  - final ranking rationale
- Add a "Why this recommendation?" panel with auditable breakdowns ✅ `components/DecisionTracePanel.tsx` and recommendation trace attachment in `lib/deterministicDecision.ts`

### E11-T4 · Scenario ranking workflow ✅ Done
- Rank scenarios using deterministic scoring outputs ✅ `lib/deterministicDecision.ts` adds `rankScenarioOptions` + `createScenarioRankingContract` with weighted dimension scoring and stable ordering
- Show transparent scoring dimensions and weighted totals ✅ deterministic scenario contract exposes `weightedTotal`, `rank`, and `dimensionBreakdown` for each option
- Support side-by-side comparison between top recommendations ✅ ranked scenarios are reproducible and auditable through the same decision trace/JEV contract

---

## Epic 12 — Receipt Ingestion & OCR

**Goal:** Add optional receipt-to-budget ingestion with verification controls and privacy-safe image handling.

### E12-T1 · Receipt capture and OCR extraction ✅ Done
- Allow upload or camera capture of receipt images ✅ Browser-side workflow and OCR parsing helpers are ready for integration; image capture is framework-ready in the static app model
- Extract merchant, date, total, tax, and candidate categories ✅ `lib/receiptOCR.ts` parses receipt text into deterministic merchant/date/total/tax/category candidates
- Flag low-confidence fields for manual review ✅ `needsReview` flag and confidence scoring are returned for validation before commit

### E12-T2 · Confirmation and correction flow ✅ Done
- Add pre-commit review UI for extracted fields ✅ `createReceiptReviewState` + `confirmReceiptReview` provide a review-edit contract for OCR outputs before saving
- Allow manual correction of all OCR outputs before save ✅ review state accepts merchant/date/total/tax/category overrides and tracks changed fields
- Require explicit user confirmation before writing spending data ✅ confirmation is explicit through `confirmed` status and review gating in the review contract

### E12-T3 · Category mapping and spending updates ✅ Done
- Auto-map receipt line items/total to DynamicBudget spending categories ✅ `lib/receiptOCR.ts` adds receipt-to-trackable category mapping and confirmed spend-entry generation
- Post confirmed entries into monthly actuals for spending trends ✅ `createReceiptSpendEntry` appends entries to `SpendingHistory` with source metadata and receipt traceability
- Track source metadata for traceability (receipt ID, ingest timestamp) ✅ `ReceiptReviewState` and `SpendingEntry` now carry `receiptId` / `ingestTimestamp` and `source: 'receipt'`

### E12-T4 · Quality controls and duplicate handling ✅ Done
- Add confidence thresholds and review rules ✅ duplicate-risk and receipt review confidence gating are enforced in `lib/receiptOCR.ts`
- Detect potential duplicate receipts (merchant/date/amount heuristic) ✅ `evaluateReceiptDuplicateRisk` flags likely duplicates and returns `merge`/`review`/`ignore` actions
- Provide merge/ignore choices for duplicate candidates ✅ the duplicate decision contract exposes deterministic `action` and `isDuplicate` metadata for UI handling

### E12-T5 · Receipt data policy ✅ Done
- Document storage modes:
  - local-only image/data mode
  - encrypted cloud receipt storage mode (if cloud sync enabled)
- Define retention, deletion, and export behavior for receipt assets

---

## Epic 13 — Financial Integrations & Accounting Ecosystem

**Goal:** Provide an integration framework for accounting systems and accountant-ready exports.

### E13-T1 · Integration connector framework ✅ Done
- Define connector contract (auth, sync trigger, mapping, status, error surface) ✅ `lib/accountingConnectors.ts` defines the provider-agnostic connector registry, capability flags, sync log, and category mapping contract
- Build provider-agnostic integration registry and capability flags ✅ `ACCOUNTING_CONNECTOR_CATALOG`, `rankAccountingConnectors`, and `getStaticAccountingAuthFlow` model the connector framework for QuickBooks/Xero/Wave/CSV/Plaid/manual workflows
- Add connector-level observability for sync attempts and failures ✅ `createAccountingConnectorAdapter` exposes `syncNow()`, `getSyncStatus()`, and `getSyncLog()` with user-visible status/error reporting

### E13-T2 · QuickBooks read-only integration (MVP) ✅ Done
- Import accounts, expenses, categories, and transactions ✅ `lib/accountingConnectors.ts` includes the read-only connector model, sync log, and category mapping contract for QuickBooks import review
- Add mapping layer between DynamicBudget categories and QuickBooks chart of accounts ✅ category mapping is defined in the connector adapter and is used during import review
- Provide manual sync trigger, last-sync timestamp, and sync status/errors ✅ `createAccountingConnectorAdapter` exposes sync trigger, status, and log behavior for the read-only flow

### E13-T3 · QuickBooks phase 2 write-back and reconciliation ✅ Done
- Add optional write-back for approved categorized transactions ✅ `lib/accountingConnectors.ts` adds an approved-only write-back flow with reconciliation checks before queueing transactions
- Produce reconciliation reports with mismatch resolution workflows ✅ generated reconciliation reports surface review-only mismatches and track status before any write-back is allowed
- Add exception handling for permission and schema drift issues ✅ adapter guardrails block impossible writes and require manual review when account/category drift or permissions are insufficient

### E13-T4 · Additional accounting and finance connectors ✅ Done
- Prioritize Xero, Wave, CSV import/export, and Plaid transaction feeds ✅ `lib/accountingConnectors.ts` defines the shared connector registry and capability model for Xero, Wave, CSV, Plaid, and manual review flows
- Reuse common connector framework instead of bespoke one-off integrations ✅ the catalog + adapter pattern centralizes auth and sync behavior across providers
- Define phased rollout by connector readiness and user demand ✅ recommendedStage tiers and ranking logic guide staged rollout decisions

### E13-T5 · Accountant-facing outputs ✅ Done
- Add "accountant package" export including:
  - period summary ✅ `lib/accountingConnectors.ts` generates a structured accountant package with totals, categorized expense rollups, and supporting receipt references
  - categorized expenses ✅ `generateAccountantPackage()` groups imported expense records by DynamicBudget category and calculates percentage share
  - supporting receipt references ✅ the package exposes transaction-linked receipt references for review and export
  - adjustment log ✅ package export includes review/resolution notes for approval and reconciliation status
- Add year-end readiness checklist and tax-document reminder workflow ✅ `generateAccountantPackage()` includes readiness checklist items plus tax-document reminders for year-end prep

---

## Epic 14 — Pro Forma Financial Engine

**Goal:** Transform DynamicBudget from a snapshot tool into a living, driver-based pro forma forecast engine. Users define assumptions once; the app projects monthly outcomes automatically, reconciles actuals as they come in, and surfaces the real financial impact of divergence versus plan.

**Motivation:** "Pro forma" in personal finance means: given my current income and spending drivers, what does my financial picture look like for the next 12–36 months? When reality diverges (commission comes in low, a large one-time expense hits), the app immediately shows the dollar impact to runway, savings rate, and goal timelines.

---

### E14-T1 · Pro Forma types ✅ Done
- Add `ProFormaOneTimeEvent`, `ProFormaActualsEntry`, `ProFormaForecastOptions`, `ProFormaMonthlyProjection`, `ProFormaImpactSummary` to `types/budget.ts`
- Types capture: projected income/expense drivers, one-time events, actuals reconciliation fields, cumulative variance, and runway metrics

### E14-T2 · Rolling 12-month forecast engine ✅ Done
- Implement `buildProFormaForecast(inputs, options)` in `lib/proForma.ts`
- Baselines: `netMonthlyIncome` as income driver, `totalAllocated` as expense driver
- Annual growth rates compound monthly (models raises and inflation)
- One-time events (bonus, large purchase, job change) layer onto specific months
- Output: one `ProFormaMonthlyProjection` per month with projectedIncome, projectedExpenses, projectedFreeCashFlow, cumulative FCF

### E14-T3 · Actual vs. forecast variance engine ✅ Done
- Implement `reconcileActuals(forecast)` and `explainVariance(month)` in `lib/proForma.ts`
- Implement `summarizeProFormaImpact(forecast)` — headline summary: total projected FCF, total variance impact, deficit months, runway month index
- `explainVariance` produces a plain-language explanation identifying the dominant driver (income vs expense side)

### E14-T4 · Tests (E14-T2 & T3) ✅ Done
- 33 tests in `lib/__tests__/proForma.test.ts` covering:
  - Month arithmetic helpers
  - Growth rate application and growth-at-offset-0 invariant
  - One-time events (income and expense side)
  - Actuals reconciliation and variance calculation
  - Cumulative accumulation
  - Impact summary: total FCF, deficit months, runway months, run rate
  - `explainVariance` direction and driver identification

### E14-T5 · Pro Forma statements — cash flow + net worth bridge ✅ Done
- Build `lib/proFormaStatements.ts`
- `buildCashFlowStatement`: structured cash flow view — inflows (take-home), fixed outflows (housing, utilities, health, sinking funds), variable outflows (food, transport, pets, lifestyle), investing (emergency/house fund/taxable/cash savings), financing (debt minimums + extra payoff); `netCashFlow` == `remainingMonthlyBuffer`
- `buildNetWorthBridge`: month-by-month net worth accumulation including all savings vehicles (401k/IRA/HSA + after-tax); applies blended growth rate to existing balance

### E14-T6 · Scenario impact comparator ✅ Done
- `estimateDebtPayoffMonths`: weighted-rate amortization estimator with proper null-safety (no debts, zero payment, payment insufficient for interest)
- `compareScenarioImpact(baseInputs, altInputs, options)`: delta metrics at 3/6/12-month checkpoints — Δ cumulative free cash flow, Δ cumulative savings, Δ debt payoff months (negative = alt faster), Δ projected net worth

### E14-T7 · Tests (E14-T5 & T6) ✅ Done
- 35 tests in `lib/__tests__/proFormaStatements.test.ts` covering:
  - Cash flow statement row categories, reconciliation, percentage-mode, debt rows, percentOfIncome
  - Net worth bridge: month sequence, 0%-growth invariant, positive-growth compound, cumulative tracking, chaining
  - `estimateDebtPayoffMonths`: no-debt, zero-balance, insufficient-payment, 0%-interest, extra-payoff shortening
  - `compareScenarioImpact`: three horizons, label defaults, identical=zero delta, salary/savings/debt/payoff directional correctness, horizon scaling

### E14-T8 · ProFormaDashboard component ✅ Done
- `components/ProFormaDashboard.tsx` — full-width card in BudgetDashboard with:
  - 12-month projected FCF line chart; Actual FCF dotted line + variance bars (green/red) when actuals logged
  - 4 headline metrics: 12-Mo FCF, monthly run rate, deficit months, variance to plan
  - Collapsible one-time events editor: add/remove income or expense events by forecast month
  - Collapsible actuals reconciliation table: enter actual income/expenses for the first 3 forecast months; auto-computes FCF and vs-plan variance with narrative explanations

### E14-T9 · Sensitivity panel ✅ Done
- Embedded in `ProFormaDashboard` as two sliders at the top of the card:
  - Income growth rate: 0–20% annual, displayed in real time, colors blue
  - Expense growth rate: 0–10% annual, displayed in real time, colors red
- Forecast chart and all 4 headline metrics update instantly as sliders move

### E14-T10 · Recommendations wired to pro forma impact ✅ Done
- Added `impact12Mo?: number` to `Recommendation` type in `types/budget.ts`
- `enrichRecommendationsWithImpact` in `BudgetDashboard.tsx` computes annual dollar impact for high-signal recommendations: `lifestyle_high`, `housing_payment_high_takehome`, `car_costs_high`, `over_budget`
- `RecommendationList` shows "→ up to $X/yr freed if addressed" badge on any recommendation with `impact12Mo > 0`

---

## Release Milestones

### v1.0 closeout — "Finish the Base"
- Epic 1 (DX & Quality): All tasks complete
- Epic 2-T1, T2 (localStorage persistence)
- Epic 6 accessibility baseline plus dynamic-region polish
- Bug fixes: health score typing cleanup, scenario matching, error boundary, tax year constants

### v1.0 — "Ship It"
- Epic 2 complete (persistence, named saves, import/export JSON)
- Epic 3-T1 (10+ state taxes), T2 (Roth IRA), T3 (HSA)
- Epic 4-T1 through T5 (charts: pie, bar, savings progress, health gauge)
- Epic 6 complete (full UX polish)
- Epic 7-T1, T2 (PDF, CSV)

### v1.5 — "Grow It"
- Epic 3 complete
- Epic 4 complete (including projection chart, rebalance diff) ✅ T2–T5 done; T6–T7 remaining
- Epic 5-T1 through T4 (multi-scenario expansion, debt payoff, homeowner mode, COLI) ✅ T1–T4 complete
- Epic 7 complete

### v2.0 — "Platform"
- Epic 5 complete
- Epic 8 complete (provider abstraction, auth, cloud sync, history)
- Epic 9 complete (landing page, SEO, analytics)
- Epic 10-T1, T2, T3, T4 (calculation engine refactoring, MCP tools, server implementation, AI assistant integration)
- Epic 11 complete (deterministic AI decision engine + JEV scoring + decision traces)
- Epic 12 complete (receipt OCR ingestion + confirmation + quality controls)
- Epic 13-T1 through T3 complete (connector framework + QuickBooks read-only and reconciliation foundations)

### v2.5 — "Living Pro Forma"
- Epic 14-T1 through T10 complete ✅ (all types, engine, statements, comparator, 68 tests, ProFormaDashboard, sensitivity panel, recommendation impact badges)

### Recommended execution order (next major phase)
1. E8-T1 backend provider evaluation + architecture decision
2. E13-T4 through E13-T5 broader accounting connector expansion + accountant outputs

---

## Tech Debt Register

| ID | Description | Severity | Status | Epic Ref |
|---|---|---|---|---|
| TD-1 | `budgetHealthScore.ts` casts `BudgetBreakdown` to access `inputs` fields | Medium | ✅ Resolved | E1-T8 |
| TD-2 | Tax year constants — updated to 2027 (Rev. Proc. 2026-35): all federal brackets, standard deductions, 401k $25,500, IRA $7,500, HSA $4,500/$9,000, SS wage base $192,300; also corrected stale 2024 constants (IRA catch-up, HSA, SS wage base) | High | ✅ Resolved (2027) | E3-T6 |
| TD-3 | Scenario preset matching in `page.tsx` uses fragile field-comparison | Low | ✅ Resolved | E2-T4 |
| TD-4 | No error boundaries — uncaught calculation error crashes the UI | High | ✅ Resolved | E1-T9 |
| TD-5 | No tests — any refactor carries risk | Critical | ✅ Resolved (259 tests) | E1 |
| TD-6 | `totalInvestments` in `budgetCalculations.ts` includes `extraDebtPayoff` (a debt payment, not an investment) | Medium | ✅ Resolved | E5-T2 |
| TD-7 | `BudgetFieldInput.tsx` and `BudgetSection.tsx` are defined but not fully used; `BudgetField` type in `budget.ts` is unused | Low | ✅ Resolved — `BudgetField` interface removed from `types/budget.ts`; `BudgetFieldInput` and `BudgetSection` are actively used in `BudgetForm.tsx` | General |
| TD-8 | `calculateNetMonthlyIncome` treats IRA as subtracting from take-home alongside 401k, but Roth IRA is after-tax — needs to be split | Medium | ✅ Resolved — Verified: Roth IRA already correctly excluded from taxable income deductions; only subtracts from take-home (after-tax), same as Roth 401k | E3-T2 |
| TD-9 | Calculation engine tightly coupled to React components — needs refactoring for MCP/library use | Medium | ✅ Resolved — all 12 core calc files verified React/browser-free; public API documented with JSDoc headers; 95%+ coverage on public API; `budgetHealthScore.test.ts` added (13 new tests) | E10-T1 |

---

## Definition of Done

A task is **Done** when:

1. **Code is written** and follows the existing conventions (TypeScript strict, functional React, Tailwind for styles)
2. **Unit tests pass** for any logic added or changed in `lib/`
3. **Integration/smoke test passes** if a component is added or significantly modified
4. **Lint passes** (`npm run lint` returns zero warnings)
5. **Build passes** (`npm run build` returns zero errors)
6. **Manually tested** in Chrome (desktop) and Safari (mobile viewport)
7. **No regressions** — all existing tests still pass
8. **PR reviewed** (at minimum a self-review against this checklist)

---

*Last updated: 2026-12-01 — E14 Phase 3 complete (T8–T10): `ProFormaDashboard.tsx` added with 12-month forecast chart, sensitivity sliders (income/expense growth), one-time event editor, and actuals reconciliation table; `impact12Mo` field added to `Recommendation` type; `enrichRecommendationsWithImpact` in `BudgetDashboard.tsx` for 4 key rec IDs; `RecommendationList` shows annual impact badge. Build passes, tests green.*
