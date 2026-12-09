/**
 * Tax calculation utilities for DynamicBudget.
 * These are simplified estimates, NOT exact tax filing calculations.
 * Clearly labeled as estimates throughout the UI.
 *
 * ⚠️ Tax Year: 2027
 * Last Updated: December 8, 2026
 * Sources:
 * - Federal brackets & standard deductions: IRS Rev. Proc. 2026-35 (Nov 2026)
 *   https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts
 * - 401(k)/IRA limits: IRS IR-2026-136 (Nov 12, 2026)
 *   https://www.irs.gov/newsroom/401k-limit-increases-to-25500-for-2027-ira-limit-remains-7500
 * - HSA limits: IRS Rev. Proc. 2026-19 (HSA limits for 2027)
 * - SS wage base: Social Security Administration 2027 announcement ($192,300)
 * - States: Individual state tax authority publications for 2026/2027
 *
 * IMPORTANT: When updating tax tables, remember to also update:
 * - ANNUAL_401K_LIMIT (2027: $25,500; 2026: $24,500; 2025: $23,500; 2024: $23,000)
 * - ANNUAL_401K_CATCHUP_LIMIT (2027: $8,500; 2026: $7,500)
 * - ANNUAL_IRA_LIMIT (2027: $7,500; 2026: $7,500; 2024–2025: $7,000; 2023: $6,500)
 * - ANNUAL_IRA_CATCHUP_LIMIT (2027: $1,100; 2026: $1,100; prior: $1,000)
 * - ANNUAL_HSA_LIMIT_SELF (2027: $4,500; 2026: $4,400; 2025: $4,300; 2024: $4,150)
 * - ANNUAL_HSA_LIMIT_FAMILY (2027: $9,000; 2026: $8,800; 2025: $8,550; 2024: $8,300)
 * - SS_WAGE_BASE (2027: $192,300; 2026: $184,500; 2025: $176,100; 2024: $168,600)
 * - TRADITIONAL_IRA_PHASEOUT_* ranges (covered-by-workplace-plan deductibility)
 * - All test expectations in lib/__tests__/taxCalculations.test.ts
 *
 * ── Public API (TD-9 / Epic 10) ──────────────────────────────────────────
 * This module is intentionally dependency-free (no React, no browser APIs) so
 * it can be extracted for external use (npm package, MCP server, etc.).
 * Public exports: federalIncomeTaxEstimate, stateIncomeTaxEstimate,
 *   payrollTaxEstimate, calculateRetirementContribution,
 *   calculateNetMonthlyIncome, calculateCombinedNetMonthlyIncome,
 *   get401kLimit, getIRALimit, all ANNUAL_* / TRADITIONAL_IRA_PHASEOUT_* consts,
 *   STATE_LABELS.
 * Internal helpers: bracket-math helpers above federalIncomeTaxEstimate are
 *   module-private (no `export` keyword) and should remain so.
 */

import type { BonusTaxMode, FilingStatus, StateOfResidence } from '@/types/budget';

// ─── Federal Income Tax (2027 brackets) ────────────────────────────────────
// Source: IRS Rev. Proc. 2026-35 (November 2026)
// https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts
// Thresholds rose ~3.24% from 2026.

interface TaxBracket {
  rate: number;
  upTo: number; // income ceiling for this bracket (Infinity for top bracket)
}

const FEDERAL_BRACKETS: Record<FilingStatus, TaxBracket[]> = {
  single: [
    { rate: 0.10, upTo: 12800 },
    { rate: 0.12, upTo: 52025 },
    { rate: 0.22, upTo: 109125 },
    { rate: 0.24, upTo: 208325 },
    { rate: 0.32, upTo: 264550 },
    { rate: 0.35, upTo: 661375 },
    { rate: 0.37, upTo: Infinity },
  ],
  married_jointly: [
    { rate: 0.10, upTo: 25600 },
    { rate: 0.12, upTo: 104050 },
    { rate: 0.22, upTo: 218250 },
    { rate: 0.24, upTo: 416650 },
    { rate: 0.32, upTo: 529100 },
    { rate: 0.35, upTo: 793650 },
    { rate: 0.37, upTo: Infinity },
  ],
  head_of_household: [
    { rate: 0.10, upTo: 18250 },
    { rate: 0.12, upTo: 69650 },
    { rate: 0.22, upTo: 109100 },
    { rate: 0.24, upTo: 208325 },
    { rate: 0.32, upTo: 264550 },
    { rate: 0.35, upTo: 661375 },
    { rate: 0.37, upTo: Infinity },
  ],
};

const STANDARD_DEDUCTION: Record<FilingStatus, number> = {
  single: 16600,
  married_jointly: 33200,
  head_of_household: 24925,
};

/**
 * Estimate annual federal income tax using bracket math.
 * Applies standard deduction and treats 401(k), Traditional IRA, and HSA as pre-tax deductions.
 */
export function federalIncomeTaxEstimate(
  grossAnnual: number,
  filingStatus: FilingStatus,
  annual401kContribution: number,
  annualTraditionalIRAContribution: number = 0,
  annualHSAContribution: number = 0
): number {
  const deduction = STANDARD_DEDUCTION[filingStatus];
  // Pre-tax deductions: 401(k), Traditional IRA, and HSA
  const preTaxDeductions = annual401kContribution + annualTraditionalIRAContribution + annualHSAContribution;
  const taxableIncome = Math.max(0, grossAnnual - preTaxDeductions - deduction);
  const brackets = FEDERAL_BRACKETS[filingStatus];

  let tax = 0;
  let previousCeiling = 0;

  for (const bracket of brackets) {
    if (taxableIncome <= previousCeiling) break;
    const taxableInThisBracket = Math.min(taxableIncome, bracket.upTo) - previousCeiling;
    tax += taxableInThisBracket * bracket.rate;
    previousCeiling = bracket.upTo;
    if (bracket.upTo === Infinity) break;
  }

  return Math.max(0, tax);
}

// ─── State Income Tax ───────────────────────────────────────────────────────

type StateTaxType = 'none' | 'flat' | 'bracket';

interface StateTaxConfig {
  type: StateTaxType;
  rate?: number;                 // used when type === 'flat'
  bracketsSingle?: TaxBracket[]; // used when type === 'bracket'
  bracketsMFJ?: TaxBracket[];    // optional; falls back to bracketsSingle if omitted
}

function applyBrackets(taxableIncome: number, brackets: TaxBracket[]): number {
  let tax = 0;
  let prev = 0;
  for (const bracket of brackets) {
    if (taxableIncome <= prev) break;
    const inBracket = Math.min(taxableIncome, bracket.upTo) - prev;
    tax += inBracket * bracket.rate;
    prev = bracket.upTo;
    if (bracket.upTo === Infinity) break;
  }
  return Math.max(0, tax);
}

// State income tax tables (2026 estimates).
// County/local taxes, most state standard deductions, and special surtaxes are
// excluded for brevity. HOH filers use single brackets unless otherwise noted.
// Note: state tables will be refreshed to 2027 values as state authorities publish them.
// No-income-tax states: AK, FL, NV, NH, SD, TN, TX, WA, WY.
// Updated per state tax authority 2026 rates and inflation adjustments.
const STATE_TAX_CONFIG: Record<Exclude<StateOfResidence, 'no_state_tax'>, StateTaxConfig> = {

  // ── No income tax ──────────────────────────────────────────────────────────
  AK: { type: 'none' },
  FL: { type: 'none' },
  NV: { type: 'none' },
  NH: { type: 'none' },
  SD: { type: 'none' },
  TN: { type: 'none' },
  TX: { type: 'none' },
  WA: { type: 'none' },
  WY: { type: 'none' },

  // ── Flat rate ──────────────────────────────────────────────────────────────
  AZ: { type: 'flat', rate: 0.025  },  // 2.5%
  CO: { type: 'flat', rate: 0.044  },  // 4.4%
  GA: { type: 'flat', rate: 0.0549 },  // 5.49% (flat tax as of 2024, continues 2026)
  ID: { type: 'flat', rate: 0.058  },  // 5.8%
  IL: { type: 'flat', rate: 0.0495 },  // 4.95%
  IN: { type: 'flat', rate: 0.0305 },  // 3.05%
  KY: { type: 'flat', rate: 0.04   },  // 4.0%
  MA: { type: 'flat', rate: 0.05   },  // 5.0% (9% surtax >$1M excluded)
  MI: { type: 'flat', rate: 0.0425 },  // 4.25%
  MS: { type: 'flat', rate: 0.047  },  // 4.7% (income >$10k; exemption simplified away)
  NC: { type: 'flat', rate: 0.045  },  // 4.5%
  PA: { type: 'flat', rate: 0.0307 },  // 3.07%
  UT: { type: 'flat', rate: 0.0465 },  // 4.65%

  // ── Progressive brackets ───────────────────────────────────────────────────
  AL: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.02, upTo: 500 },
      { rate: 0.04, upTo: 3000 },
      { rate: 0.05, upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.02, upTo: 1000 },
      { rate: 0.04, upTo: 6000 },
      { rate: 0.05, upTo: Infinity },
    ],
  },
  AR: {
    // Act 1 of First Extraordinary Session 2026: restructured to 5 brackets, top 3.7%, annually indexed.
    // Source: clearmoneyguide.com/arkansas-tax-brackets-2027; taxmath.org AR 2027
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.00,  upTo: 5599  },
      { rate: 0.02,  upTo: 10799 },
      { rate: 0.03,  upTo: 15999 },
      { rate: 0.034, upTo: 26399 },
      { rate: 0.037, upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.00,  upTo: 11198 },
      { rate: 0.02,  upTo: 21598 },
      { rate: 0.03,  upTo: 31998 },
      { rate: 0.034, upTo: 52798 },
      { rate: 0.037, upTo: Infinity },
    ],
  },
  CA: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.01,  upTo: 11079 },
      { rate: 0.02,  upTo: 26264 },
      { rate: 0.04,  upTo: 41452 },
      { rate: 0.06,  upTo: 57542 },
      { rate: 0.08,  upTo: 72724 },
      { rate: 0.093, upTo: 371479 },
      { rate: 0.103, upTo: 445771 },
      { rate: 0.113, upTo: 742953 },
      { rate: 0.123, upTo: 1000000 },
      { rate: 0.133, upTo: Infinity },  // 13.3% on income over $1M
    ],
    bracketsMFJ: [
      { rate: 0.01,  upTo: 22158 },
      { rate: 0.02,  upTo: 52528 },
      { rate: 0.04,  upTo: 82904 },
      { rate: 0.06,  upTo: 115084 },
      { rate: 0.08,  upTo: 145448 },
      { rate: 0.093, upTo: 742958 },
      { rate: 0.103, upTo: 891542 },
      { rate: 0.113, upTo: 1485906 },
      { rate: 0.123, upTo: 2000000 },
      { rate: 0.133, upTo: Infinity },  // 13.3% on income over $2M
    ],
  },
  CT: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.03,   upTo: 10000 },
      { rate: 0.05,   upTo: 50000 },
      { rate: 0.055,  upTo: 100000 },
      { rate: 0.06,   upTo: 200000 },
      { rate: 0.065,  upTo: 250000 },
      { rate: 0.069,  upTo: 500000 },
      { rate: 0.0699, upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.03,   upTo: 20000 },
      { rate: 0.05,   upTo: 100000 },
      { rate: 0.055,  upTo: 200000 },
      { rate: 0.06,   upTo: 400000 },
      { rate: 0.065,  upTo: 500000 },
      { rate: 0.069,  upTo: 1000000 },
      { rate: 0.0699, upTo: Infinity },
    ],
  },
  DC: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.04,   upTo: 10000 },
      { rate: 0.06,   upTo: 40000 },
      { rate: 0.065,  upTo: 60000 },
      { rate: 0.085,  upTo: 250000 },
      { rate: 0.0925, upTo: 500000 },
      { rate: 0.0975, upTo: 1000000 },
      { rate: 0.1075, upTo: Infinity },
    ],
  },
  DE: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.0,    upTo: 2000 },
      { rate: 0.022,  upTo: 5000 },
      { rate: 0.039,  upTo: 10000 },
      { rate: 0.048,  upTo: 20000 },
      { rate: 0.052,  upTo: 25000 },
      { rate: 0.0555, upTo: 60000 },
      { rate: 0.066,  upTo: Infinity },
    ],
  },
  HI: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.014,  upTo: 2400 },
      { rate: 0.032,  upTo: 4800 },
      { rate: 0.055,  upTo: 9600 },
      { rate: 0.064,  upTo: 14400 },
      { rate: 0.068,  upTo: 19200 },
      { rate: 0.072,  upTo: 24000 },
      { rate: 0.076,  upTo: 36000 },
      { rate: 0.079,  upTo: 48000 },
      { rate: 0.0825, upTo: 150000 },
      { rate: 0.09,   upTo: 175000 },
      { rate: 0.10,   upTo: 200000 },
      { rate: 0.11,   upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.014,  upTo: 4800 },
      { rate: 0.032,  upTo: 9600 },
      { rate: 0.055,  upTo: 19200 },
      { rate: 0.064,  upTo: 28800 },
      { rate: 0.068,  upTo: 38400 },
      { rate: 0.072,  upTo: 48000 },
      { rate: 0.076,  upTo: 72000 },
      { rate: 0.079,  upTo: 96000 },
      { rate: 0.0825, upTo: 300000 },
      { rate: 0.09,   upTo: 350000 },
      { rate: 0.10,   upTo: 400000 },
      { rate: 0.11,   upTo: Infinity },
    ],
  },
  IA: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.044,  upTo: 6000 },
      { rate: 0.0482, upTo: 30000 },
      { rate: 0.057,  upTo: Infinity },
    ],
  },
  KS: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.031,  upTo: 15000 },
      { rate: 0.0525, upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.031,  upTo: 30000 },
      { rate: 0.0525, upTo: Infinity },
    ],
  },
  LA: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.0185, upTo: 12500 },
      { rate: 0.035,  upTo: 50000 },
      { rate: 0.0425, upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.0185, upTo: 25000 },
      { rate: 0.035,  upTo: 100000 },
      { rate: 0.0425, upTo: Infinity },
    ],
  },
  MD: {
    type: 'bracket',
    // County/local taxes (~2–3%) not included; state brackets only
    bracketsSingle: [
      { rate: 0.02,   upTo: 1000 },
      { rate: 0.03,   upTo: 2000 },
      { rate: 0.04,   upTo: 3000 },
      { rate: 0.0475, upTo: 100000 },
      { rate: 0.05,   upTo: 125000 },
      { rate: 0.0525, upTo: 150000 },
      { rate: 0.055,  upTo: 250000 },
      { rate: 0.0575, upTo: Infinity },
    ],
  },
  ME: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.058,  upTo: 24500 },
      { rate: 0.0675, upTo: 58050 },
      { rate: 0.0715, upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.058,  upTo: 49050 },
      { rate: 0.0675, upTo: 116100 },
      { rate: 0.0715, upTo: Infinity },
    ],
  },
  MN: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.0535, upTo: 30070 },
      { rate: 0.068,  upTo: 98760 },
      { rate: 0.0785, upTo: 183340 },
      { rate: 0.0985, upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.0535, upTo: 43950 },
      { rate: 0.068,  upTo: 174610 },
      { rate: 0.0785, upTo: 304970 },
      { rate: 0.0985, upTo: Infinity },
    ],
  },
  MO: {
    // 2027: top rate 4.95%→4.7%; thresholds inflation-indexed. Source: taxmath.org MO 2027
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.00,   upTo: 1348 },
      { rate: 0.01,   upTo: 2696 },
      { rate: 0.02,   upTo: 4044 },
      { rate: 0.03,   upTo: 5392 },
      { rate: 0.035,  upTo: 6740 },
      { rate: 0.04,   upTo: 8088 },
      { rate: 0.045,  upTo: 9436 },
      { rate: 0.047,  upTo: Infinity },
    ],
  },
  MT: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.047, upTo: 20500 },
      { rate: 0.059, upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.047, upTo: 41000 },
      { rate: 0.059, upTo: Infinity },
    ],
  },
  NE: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.0246, upTo: 3700 },
      { rate: 0.0351, upTo: 22170 },
      { rate: 0.0501, upTo: 35730 },
      { rate: 0.0584, upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.0246, upTo: 7390 },
      { rate: 0.0351, upTo: 44340 },
      { rate: 0.0501, upTo: 71460 },
      { rate: 0.0584, upTo: Infinity },
    ],
  },
  NJ: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.014,   upTo: 20000 },
      { rate: 0.0175,  upTo: 35000 },
      { rate: 0.035,   upTo: 40000 },
      { rate: 0.05525, upTo: 75000 },
      { rate: 0.0637,  upTo: 500000 },
      { rate: 0.0897,  upTo: 1000000 },
      { rate: 0.1075,  upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.014,   upTo: 20000 },
      { rate: 0.0175,  upTo: 50000 },
      { rate: 0.0245,  upTo: 70000 },
      { rate: 0.035,   upTo: 80000 },
      { rate: 0.05525, upTo: 150000 },
      { rate: 0.0637,  upTo: 500000 },
      { rate: 0.0897,  upTo: 1000000 },
      { rate: 0.1075,  upTo: Infinity },
    ],
  },
  NM: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.017, upTo: 5500 },
      { rate: 0.032, upTo: 11000 },
      { rate: 0.047, upTo: 16000 },
      { rate: 0.049, upTo: 210000 },
      { rate: 0.059, upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.017, upTo: 8000 },
      { rate: 0.032, upTo: 16000 },
      { rate: 0.047, upTo: 24000 },
      { rate: 0.049, upTo: 315000 },
      { rate: 0.059, upTo: Infinity },
    ],
  },
  NY: {
    // 2027 rate reductions and thresholds from NYS-50-T-NYS (effective January 1, 2027).
    // https://www.tax.ny.gov/forms/publications/wt/nys50-t-nys.htm
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.038,  upTo: 8500 },
      { rate: 0.043,  upTo: 11700 },
      { rate: 0.0505, upTo: 13900 },
      { rate: 0.053,  upTo: 80650 },
      { rate: 0.058,  upTo: 215400 },
      { rate: 0.0685, upTo: 1077550 },
      { rate: 0.0965, upTo: 5000000 },
      { rate: 0.103,  upTo: 25000000 },
      { rate: 0.109,  upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.038,  upTo: 17150 },
      { rate: 0.043,  upTo: 23600 },
      { rate: 0.0505, upTo: 27900 },
      { rate: 0.053,  upTo: 161550 },
      { rate: 0.058,  upTo: 323200 },
      { rate: 0.0685, upTo: 2155350 },
      { rate: 0.0965, upTo: 5000000 },
      { rate: 0.103,  upTo: 25000000 },
      { rate: 0.109,  upTo: Infinity },
    ],
  },
  ND: {
    // 2027: significantly simplified — 0% below $49,575, then 1.95%, then 2.5% above $250,400.
    // Source: taxmath.org ND 2027; North Dakota HB 1515 (2023) phase-down.
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.00,   upTo: 49575 },
      { rate: 0.0195, upTo: 250400 },
      { rate: 0.025,  upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.00,   upTo: 82750 },
      { rate: 0.0195, upTo: 300500 },
      { rate: 0.025,  upTo: Infinity },
    ],
  },
  OH: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.0,    upTo: 26050 },
      { rate: 0.0275, upTo: 100000 },
      { rate: 0.035,  upTo: Infinity },
    ],
  },
  OK: {
    // 2027: simplified from 6 brackets to 4; top rate 4.75%→4.5% (HB 1058 2024).
    // Source: taxmath.org OK 2027; taxformcalculator.com OK 2027.
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.00,  upTo: 3750 },
      { rate: 0.025, upTo: 4900 },
      { rate: 0.035, upTo: 7200 },
      { rate: 0.045, upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.00,  upTo: 7500 },
      { rate: 0.025, upTo: 9800 },
      { rate: 0.035, upTo: 14400 },
      { rate: 0.045, upTo: Infinity },
    ],
  },
  OR: {
    // 2027: rates unchanged (4.75%, 6.75%, 8.75%, 9.9%); lower thresholds inflation-indexed.
    // Note: our prior code had stale higher thresholds — corrected to 2027 DOR values.
    // Source: taxmath.org OR 2027; ORS 316.037 annual CPI indexing.
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.0475, upTo: 4550 },
      { rate: 0.0675, upTo: 11400 },
      { rate: 0.0875, upTo: 125000 },
      { rate: 0.099,  upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.0475, upTo: 9100 },
      { rate: 0.0675, upTo: 22800 },
      { rate: 0.0875, upTo: 250000 },
      { rate: 0.099,  upTo: Infinity },
    ],
  },
  RI: {
    // 2027: thresholds inflation-indexed (~3.5%); NEW 1% surtax on income > $1M (ADV 2026-24).
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.0375, upTo: 80180 },
      { rate: 0.0475, upTo: 182400 },
      { rate: 0.0599, upTo: 1000000 },
      { rate: 0.0699, upTo: Infinity }, // +1% surtax on income > $1M (FY2027 state budget)
    ],
  },
  SC: {
    // 2027: simplified from 6 brackets to 2 — 1.99% and 5.21%.
    // Source: taxmath.org SC 2027; southcarolinapayrollguide.com 2027 withholding.
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.0199, upTo: 30000 },
      { rate: 0.0521, upTo: Infinity },
    ],
  },
  VT: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.0335, upTo: 45400 },
      { rate: 0.066,  upTo: 110050 },
      { rate: 0.076,  upTo: 229550 },
      { rate: 0.0875, upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.0335, upTo: 75900 },
      { rate: 0.066,  upTo: 183400 },
      { rate: 0.076,  upTo: 279450 },
      { rate: 0.0875, upTo: Infinity },
    ],
  },
  VA: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.02,   upTo: 3000 },
      { rate: 0.03,   upTo: 5000 },
      { rate: 0.05,   upTo: 17000 },
      { rate: 0.0575, upTo: Infinity },
    ],
  },
  WV: {
    // 2027: major rate cuts (SB 203, SB 2 2023–2025 phase-down).
    // 3%→2.11% / 4%→2.81% / 4.5%→3.16% / 6%→4.22% / 6.5%→4.58%.
    // Same brackets all filing statuses. Source: taxmath.org WV 2027; ourfinanceguru.com.
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.0211, upTo: 10000 },
      { rate: 0.0281, upTo: 25000 },
      { rate: 0.0316, upTo: 40000 },
      { rate: 0.0422, upTo: 60000 },
      { rate: 0.0458, upTo: Infinity },
    ],
  },
  WI: {
    type: 'bracket',
    bracketsSingle: [
      { rate: 0.035,  upTo: 13810 },
      { rate: 0.044,  upTo: 27630 },
      { rate: 0.053,  upTo: 304170 },
      { rate: 0.0765, upTo: Infinity },
    ],
    bracketsMFJ: [
      { rate: 0.035,  upTo: 18420 },
      { rate: 0.044,  upTo: 36840 },
      { rate: 0.053,  upTo: 405550 },
      { rate: 0.0765, upTo: Infinity },
    ],
  },
};

/**
 * Estimate annual state income tax.
 * Supports all 50 states, DC, and a generic no-state-tax option.
 * Treats 401(k), Traditional IRA, and HSA as pre-tax deductions.
 */
export function stateIncomeTaxEstimate(
  grossAnnual: number,
  state: StateOfResidence,
  filingStatus: FilingStatus,
  annual401kContribution: number,
  annualTraditionalIRAContribution: number = 0,
  annualHSAContribution: number = 0
): number {
  // Pre-tax deductions: 401(k), Traditional IRA, and HSA (simplified assumption that states honor these)
  const preTaxDeductions = annual401kContribution + annualTraditionalIRAContribution + annualHSAContribution;
  const taxableIncome = Math.max(0, grossAnnual - preTaxDeductions);

  if (state === 'no_state_tax') return 0;

  const config = STATE_TAX_CONFIG[state as Exclude<StateOfResidence, 'no_state_tax'>];
  if (!config || config.type === 'none') return 0;

  if (config.type === 'flat') {
    if (config.rate === undefined) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn(`[taxCalculations] Missing flat rate for state: ${state}`);
      }
      return 0;
    }
    return taxableIncome * config.rate;
  }

  // bracket
  const brackets =
    filingStatus === 'married_jointly' && config.bracketsMFJ
      ? config.bracketsMFJ
      : config.bracketsSingle;
  if (!brackets || brackets.length === 0) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(`[taxCalculations] Missing bracket data for state: ${state}, filing: ${filingStatus}`);
    }
    return 0;
  }
  return applyBrackets(taxableIncome, brackets);
}

// ─── Payroll Taxes ──────────────────────────────────────────────────────────

/** Social Security wage base (2027 — up from $184,500 in 2026, $176,100 in 2025) */
const SS_WAGE_BASE = 192300;
const SS_RATE = 0.062;
const MEDICARE_RATE = 0.0145;
/** Additional Medicare tax on earnings over $200k (single) */
const ADDITIONAL_MEDICARE_RATE = 0.009;
const ADDITIONAL_MEDICARE_THRESHOLD_SINGLE = 200000;

/**
 * Estimate annual payroll taxes (employee share of Social Security + Medicare).
 * Note: 401(k) does NOT reduce payroll taxes.
 */
export function payrollTaxEstimate(
  grossAnnual: number,
  filingStatus: FilingStatus
): number {
  const ssTax = Math.min(grossAnnual, SS_WAGE_BASE) * SS_RATE;
  const medicareTax = grossAnnual * MEDICARE_RATE;

  const additionalMedicareThreshold =
    filingStatus === 'married_jointly'
      ? 250000
      : ADDITIONAL_MEDICARE_THRESHOLD_SINGLE;

  const additionalMedicare =
    grossAnnual > additionalMedicareThreshold
      ? (grossAnnual - additionalMedicareThreshold) * ADDITIONAL_MEDICARE_RATE
      : 0;

  return ssTax + medicareTax + additionalMedicare;
}

// ─── Retirement Contribution ────────────────────────────────────────────────

/** 2027 401(k) employee contribution limit (up from $24,500 in 2026) */
export const ANNUAL_401K_LIMIT = 25500;
/** 2027 401(k) catch-up contribution limit for age 50+ (up from $7,500 in 2026) */
export const ANNUAL_401K_CATCHUP_LIMIT = 8500;
/** 2027 IRA contribution limit (unchanged from 2026; was $7,000 in 2024–2025) */
export const ANNUAL_IRA_LIMIT = 7500;
/** 2027 IRA catch-up contribution limit for age 50+ (unchanged from 2026; was $1,000 in 2024–2025) */
export const ANNUAL_IRA_CATCHUP_LIMIT = 1100;
/** 2027 HSA contribution limit — self-only coverage (up from $4,400 in 2026) */
export const ANNUAL_HSA_LIMIT_SELF = 4500;
/** 2027 HSA contribution limit — family coverage (up from $8,800 in 2026) */
export const ANNUAL_HSA_LIMIT_FAMILY = 9000;

/** Traditional IRA deduction phase-out for single filers covered by a workplace plan (2027) */
export const TRADITIONAL_IRA_PHASEOUT_SINGLE_START = 83000;
export const TRADITIONAL_IRA_PHASEOUT_SINGLE_END = 93000;
/** Traditional IRA deduction phase-out for MFJ, contributor covered by a workplace plan (2027) */
export const TRADITIONAL_IRA_PHASEOUT_MFJ_START = 133000;
export const TRADITIONAL_IRA_PHASEOUT_MFJ_END = 153000;

/** Roth IRA contribution phase-out for single filers (2027) */
export const ROTH_IRA_PHASEOUT_SINGLE_START = 158000;
export const ROTH_IRA_PHASEOUT_SINGLE_END = 173000;
/** Roth IRA contribution phase-out for MFJ (2027) */
export const ROTH_IRA_PHASEOUT_MFJ_START = 250000;
export const ROTH_IRA_PHASEOUT_MFJ_END = 260000;

/** Standard deduction amounts (2027) — exported for use in bracket-rate helpers. */
export const STANDARD_DEDUCTION_BY_STATUS: Record<FilingStatus, number> = {
  single: 16600,
  married_jointly: 33200,
  head_of_household: 24925,
};

/**
 * Returns the marginal federal income tax rate for the given gross annual income
 * and filing status, after applying the standard deduction.
 * Uses 2027 brackets (FEDERAL_BRACKETS is module-private; this helper exposes marginal rate).
 */
export function getFederalBracketRate(grossAnnual: number, filingStatus: FilingStatus): number {
  const taxableIncome = Math.max(0, grossAnnual - STANDARD_DEDUCTION_BY_STATUS[filingStatus]);
  const brackets = FEDERAL_BRACKETS[filingStatus];
  let previousCeiling = 0;
  let marginalRate = brackets[0].rate;
  for (const bracket of brackets) {
    if (taxableIncome <= previousCeiling) break;
    marginalRate = bracket.rate;
    if (taxableIncome <= bracket.upTo) break;
    previousCeiling = bracket.upTo;
  }
  return marginalRate;
}

/**
 * Get age-adjusted 401k contribution limit.
 * 2027: $25,500 base; $34,000 with catch-up (age 50+)
 */
export function get401kLimit(userAge: number): number {
  return ANNUAL_401K_LIMIT + (userAge >= 50 ? ANNUAL_401K_CATCHUP_LIMIT : 0);
}

/**
 * Get age-adjusted IRA contribution limit.
 * 2027: $7,500 base; $8,600 with catch-up (age 50+)
 */
export function getIRALimit(userAge: number): number {
  return ANNUAL_IRA_LIMIT + (userAge >= 50 ? ANNUAL_IRA_CATCHUP_LIMIT : 0);
}

/**
 * Calculate annual 401(k) employee contribution.
 * If maxOut401k is true, caps at age-adjusted ANNUAL_401K_LIMIT.
 * Otherwise uses contributionPercent of grossAnnual.
 */
export function calculateRetirementContribution(
  grossAnnual: number,
  contributionPercent: number,
  maxOut401k: boolean,
  employerMatchPercent: number,
  employerMatchCapPercent: number = 100,
  userAge: number = 0
): {
  annual401k: number;
  monthly401k: number;
  annual401kCatchUp: number;
  monthly401kCatchUp: number;
  isMaxing401k: boolean;
  annualEmployerMatch: number;
  monthlyEmployerMatch: number;
  annualEmployerMatchCapped: number;
  monthlyEmployerMatchCapped: number;
} {
  let annual401k: number;
  const limit401k = get401kLimit(userAge);
  
  if (maxOut401k) {
    annual401k = limit401k;
  } else {
    annual401k = Math.min(grossAnnual * (contributionPercent / 100), limit401k);
  }

  const isMaxing401k = annual401k >= limit401k;
  const monthly401k = annual401k / 12;

  // Calculate catch-up contribution for age 50+
  const eligible401kCatchUp = userAge >= 50 ? ANNUAL_401K_CATCHUP_LIMIT : 0;
  const annual401kCatchUp = maxOut401k && eligible401kCatchUp > 0 ? eligible401kCatchUp : 0;
  const monthly401kCatchUp = annual401kCatchUp / 12;

  // Calculate uncapped employer match
  const annualEmployerMatch = grossAnnual * (employerMatchPercent / 100);
  const monthlyEmployerMatch = annualEmployerMatch / 12;

  // Apply match cap (typically cap is per-paycheck, but we'll cap annual)
  const cappedMatchPercent = Math.min(employerMatchPercent, employerMatchCapPercent);
  const annualEmployerMatchCapped = grossAnnual * (cappedMatchPercent / 100);
  const monthlyEmployerMatchCapped = annualEmployerMatchCapped / 12;

  return {
    annual401k,
    monthly401k,
    annual401kCatchUp,
    monthly401kCatchUp,
    isMaxing401k,
    annualEmployerMatch,
    monthlyEmployerMatch,
    annualEmployerMatchCapped,
    monthlyEmployerMatchCapped,
  };
}

// ─── Net Monthly Income ─────────────────────────────────────────────────────

/**
 * Calculate estimated monthly take-home pay after taxes and retirement contributions.
 */
export function calculateNetMonthlyIncome(
  grossAnnual: number,
  filingStatus: FilingStatus,
  state: StateOfResidence,
  annual401k: number,
  annualIRA: number,
  bonusIncome: number = 0,
  otherMonthlyIncome: number = 0,
  iraType: 'traditional' | 'roth' = 'traditional',
  annualHSA: number = 0,
  is401kRoth: boolean = false,
  bonusTaxMode: BonusTaxMode = 'blended_annual',
  nonBonusSupplementalIncomeAnnual: number = 0
): {
  grossMonthly: number;
  federalTaxMonthly: number;
  stateTaxMonthly: number;
  payrollTaxMonthly: number;
  total401kMonthly: number;
  netMonthly: number;
  federalTaxAnnual: number;
  stateTaxAnnual: number;
  payrollTaxAnnual: number;
  totalTaxAnnual: number;
  effectiveTaxRate: number;
} {
  const totalAnnualSupplemental = bonusIncome + nonBonusSupplementalIncomeAnnual;
  const totalAnnualGross = grossAnnual + totalAnnualSupplemental;
  const grossMonthly = totalAnnualGross / 12 + otherMonthlyIncome;

  // For tax purposes, only Traditional IRA and HSA reduce taxable income
  const annualTraditionalIRA = iraType === 'traditional' ? annualIRA : 0;
  const annualRothIRA = iraType === 'roth' ? annualIRA : 0;

  // For tax purposes, only Traditional 401k reduces taxable income, not Roth 401k
  const annual401kPreTax = is401kRoth ? 0 : annual401k;

  const baseFederalGrossForModel = bonusTaxMode === 'lump_sum_withholding'
    ? grossAnnual + nonBonusSupplementalIncomeAnnual
    : totalAnnualGross;
  const federalBaseTaxAnnual = federalIncomeTaxEstimate(
    baseFederalGrossForModel,
    filingStatus,
    annual401kPreTax,
    annualTraditionalIRA,
    annualHSA
  );
  const federalTaxAnnual = bonusTaxMode === 'lump_sum_withholding'
    ? federalBaseTaxAnnual + bonusIncome * 0.22
    : federalBaseTaxAnnual;
  const stateTaxAnnual = stateIncomeTaxEstimate(
    totalAnnualGross,
    state,
    filingStatus,
    annual401kPreTax,
    annualTraditionalIRA,
    annualHSA
  );
  const payrollTaxAnnual = payrollTaxEstimate(totalAnnualGross, filingStatus);

  const totalTaxAnnual = federalTaxAnnual + stateTaxAnnual + payrollTaxAnnual;
  const effectiveTaxRate = totalAnnualGross > 0 ? totalTaxAnnual / totalAnnualGross : 0;

  const federalTaxMonthly = federalTaxAnnual / 12;
  const stateTaxMonthly = stateTaxAnnual / 12;
  const payrollTaxMonthly = payrollTaxAnnual / 12;
  const total401kMonthly = annual401k / 12;

  // Net monthly: gross - taxes - Traditional 401k pre-tax - Traditional IRA pre-tax - HSA pre-tax - Roth IRA after-tax - Roth 401k after-tax
  const netMonthly =
    grossMonthly -
    federalTaxMonthly -
    stateTaxMonthly -
    payrollTaxMonthly -
    annual401kPreTax / 12 -
    annualTraditionalIRA / 12 -
    annualHSA / 12 -
    annualRothIRA / 12 -
    (is401kRoth ? annual401k / 12 : 0);

  return {
    grossMonthly,
    federalTaxMonthly,
    stateTaxMonthly,
    payrollTaxMonthly,
    total401kMonthly,
    netMonthly: Math.max(0, netMonthly),
    federalTaxAnnual,
    stateTaxAnnual,
    payrollTaxAnnual,
    totalTaxAnnual,
    effectiveTaxRate,
  };
}

// ─── Combined (Dual-Income MFJ) Net Monthly Income ──────────────────────────

/**
 * Calculate estimated monthly take-home for a married-filing-jointly household
 * where both partners earn income.
 *
 * Federal and state taxes are computed on combined income using MFJ brackets.
 * Social Security payroll tax is computed per earner (SS wage base applies
 * individually); Medicare and Additional Medicare are on combined income.
 */
export function calculateCombinedNetMonthlyIncome(
  primaryGrossAnnual: number,
  primaryBonusIncome: number,
  primaryAnnual401k: number,         // primary pre-tax 401k (0 if Roth)
  primaryAnnualTraditionalIRA: number,
  primaryAnnualHSA: number,
  primaryAnnualRothIRA: number,
  primaryAnnualRoth401k: number,     // primary after-tax 401k (0 if Traditional)
  partnerGrossAnnual: number,
  partnerBonusIncome: number,
  partnerAnnual401k: number,         // partner pre-tax 401k (0 if Roth)
  partnerAnnualRoth401k: number,
  state: StateOfResidence,
  otherMonthlyIncome: number = 0,
  bonusTaxMode: BonusTaxMode = 'blended_annual',
  primarySupplementalIncomeAnnual: number = 0
): {
  combinedGrossMonthly: number;
  combinedNetMonthly: number;
  federalTaxAnnual: number;
  stateTaxAnnual: number;
  payrollTaxAnnual: number;
  totalTaxAnnual: number;
  effectiveTaxRate: number;
  primaryGrossMonthly: number;
  partnerGrossMonthly: number;
} {
  const primaryTotalGross = primaryGrossAnnual + primaryBonusIncome + primarySupplementalIncomeAnnual;
  const partnerTotalGross = partnerGrossAnnual + partnerBonusIncome;
  const combinedTotalGross = primaryTotalGross + partnerTotalGross;

  // `otherMonthlyIncome` is added to gross monthly but excluded from taxes — this matches the
  // behavior in calculateNetMonthlyIncome where other monthly income is treated as already
  // post-tax or otherwise not subject to estimated income tax (e.g., rental income already
  // reported separately, gifts, etc.). The caller is responsible for correct categorization.
  const combinedGrossMonthly = combinedTotalGross / 12 + otherMonthlyIncome;
  const primaryGrossMonthly = primaryTotalGross / 12;
  const partnerGrossMonthly = partnerTotalGross / 12;

  // Combined pre-tax deductions reduce taxable income for federal/state.
  // Only primary earner's Traditional IRA and HSA are included here — the partner's
  // IRA/HSA contributions are not currently modeled (the partner income inputs do not
  // include IRA or HSA fields). If partner IRA/HSA support is added in the future,
  // pass those amounts as additional parameters and include them here.
  const combinedPreTaxDeductions =
    primaryAnnual401k + primaryAnnualTraditionalIRA + primaryAnnualHSA +
    partnerAnnual401k;

  // Federal + state tax on combined household income (MFJ).
  // Partner IRA/HSA deductions are excluded (see comment above).
  const combinedBaseFederalGross = bonusTaxMode === 'lump_sum_withholding'
    ? primaryGrossAnnual + primarySupplementalIncomeAnnual + partnerGrossAnnual
    : combinedTotalGross;
  const federalBaseTaxAnnual = federalIncomeTaxEstimate(
    combinedBaseFederalGross,
    'married_jointly',
    primaryAnnual401k + partnerAnnual401k,
    primaryAnnualTraditionalIRA,
    primaryAnnualHSA
  );
  const federalTaxAnnual = bonusTaxMode === 'lump_sum_withholding'
    ? federalBaseTaxAnnual + (primaryBonusIncome + partnerBonusIncome) * 0.22
    : federalBaseTaxAnnual;
  const stateTaxAnnual = stateIncomeTaxEstimate(
    combinedTotalGross,
    state,
    'married_jointly',
    primaryAnnual401k + partnerAnnual401k,
    primaryAnnualTraditionalIRA,
    primaryAnnualHSA
  );

  // SS payroll tax per earner (wage base cap applies individually)
  const primarySSTax = Math.min(primaryTotalGross, SS_WAGE_BASE) * SS_RATE;
  const partnerSSTax = Math.min(partnerTotalGross, SS_WAGE_BASE) * SS_RATE;
  const combinedMedicareTax = combinedTotalGross * MEDICARE_RATE;
  const additionalMedicare =
    combinedTotalGross > 250000
      ? (combinedTotalGross - 250000) * ADDITIONAL_MEDICARE_RATE
      : 0;
  const payrollTaxAnnual = primarySSTax + partnerSSTax + combinedMedicareTax + additionalMedicare;

  const totalTaxAnnual = federalTaxAnnual + stateTaxAnnual + payrollTaxAnnual;
  const effectiveTaxRate = combinedTotalGross > 0 ? totalTaxAnnual / combinedTotalGross : 0;

  // Net = combined gross - taxes - all pre-tax deductions - all after-tax retirement
  const netMonthly =
    combinedGrossMonthly -
    totalTaxAnnual / 12 -
    combinedPreTaxDeductions / 12 -
    primaryAnnualRothIRA / 12 -
    primaryAnnualRoth401k / 12 -
    partnerAnnualRoth401k / 12;

  return {
    combinedGrossMonthly,
    combinedNetMonthly: Math.max(0, netMonthly),
    federalTaxAnnual,
    stateTaxAnnual,
    payrollTaxAnnual,
    totalTaxAnnual,
    effectiveTaxRate,
    primaryGrossMonthly,
    partnerGrossMonthly,
  };
}

export const STATE_LABELS: Record<string, string> = {
  AL: 'Alabama',
  AK: 'Alaska',
  AZ: 'Arizona',
  AR: 'Arkansas',
  CA: 'California',
  CO: 'Colorado',
  CT: 'Connecticut',
  DE: 'Delaware',
  DC: 'District of Columbia',
  FL: 'Florida',
  GA: 'Georgia',
  HI: 'Hawaii',
  ID: 'Idaho',
  IL: 'Illinois',
  IN: 'Indiana',
  IA: 'Iowa',
  KS: 'Kansas',
  KY: 'Kentucky',
  LA: 'Louisiana',
  ME: 'Maine',
  MD: 'Maryland',
  MA: 'Massachusetts',
  MI: 'Michigan',
  MN: 'Minnesota',
  MS: 'Mississippi',
  MO: 'Missouri',
  MT: 'Montana',
  NE: 'Nebraska',
  NV: 'Nevada',
  NH: 'New Hampshire',
  NJ: 'New Jersey',
  NM: 'New Mexico',
  NY: 'New York',
  NC: 'North Carolina',
  ND: 'North Dakota',
  OH: 'Ohio',
  OK: 'Oklahoma',
  OR: 'Oregon',
  PA: 'Pennsylvania',
  RI: 'Rhode Island',
  SC: 'South Carolina',
  SD: 'South Dakota',
  TN: 'Tennessee',
  TX: 'Texas',
  UT: 'Utah',
  VT: 'Vermont',
  VA: 'Virginia',
  WA: 'Washington',
  WV: 'West Virginia',
  WI: 'Wisconsin',
  WY: 'Wyoming',
  no_state_tax: 'No State Income Tax',
};
