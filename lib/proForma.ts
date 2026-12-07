/**
 * Pro Forma Financial Engine — DynamicBudget (E14)
 *
 * Builds a rolling monthly forecast from BudgetInputs drivers and
 * reconciles actuals to surface variance (the financial "impact" of divergence).
 *
 * Key design:
 *  - netMonthlyIncome is the baseline income driver
 *  - totalAllocated is the baseline expense driver
 *  - Optional annual growth rates compound monthly (simulate inflation / raises)
 *  - One-time events (bonus, large purchase) layer onto specific months
 *  - Actuals reconciliation surfaces real-dollar variance vs plan
 *
 * All functions are pure — no React, no side effects.
 */

import type {
  BudgetBreakdown,
  BudgetInputs,
  ProFormaActualsEntry,
  ProFormaForecastOptions,
  ProFormaImpactSummary,
  ProFormaMonthlyProjection,
  ProFormaOneTimeEvent,
} from '@/types/budget';
import { calculateBudgetBreakdown } from './budgetCalculations';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatMonth(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function addForecastMonths(month: string, offset: number): string {
  const [year, monthIndex] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, monthIndex - 1, 1));
  date.setUTCMonth(date.getUTCMonth() + offset);
  return formatMonth(date);
}

export function getAnchorMonth(anchorMonth?: string): string {
  if (anchorMonth && /^\d{4}-\d{2}$/.test(anchorMonth)) return anchorMonth;
  const now = new Date();
  return formatMonth(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)));
}

function growthMultiplier(annualRate: number, monthOffset: number): number {
  if (annualRate === 0 || monthOffset === 0) return 1;
  return Math.pow(1 + annualRate / 12, monthOffset);
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

// ─── Core Forecast Builder (E14-T2) ──────────────────────────────────────────

/**
 * Build a month-by-month pro forma forecast from BudgetInputs.
 *
 * Uses netMonthlyIncome as the baseline income driver and totalAllocated
 * as the baseline expense driver, with optional growth rates applied
 * compounding monthly and optional one-time events layered on top.
 * Actuals, when provided, replace projections and expose the variance
 * impact in real dollars.
 *
 * Pass a pre-computed `breakdown` as the third argument to avoid an extra
 * `calculateBudgetBreakdown` call when the caller already has one (e.g., a
 * React component that received it as a prop).
 */
export function buildProFormaForecast(
  inputs: BudgetInputs,
  options: ProFormaForecastOptions = {},
  precomputedBreakdown?: BudgetBreakdown
): ProFormaMonthlyProjection[] {
  const {
    forecastMonths = 12,
    annualIncomeGrowthRate = 0,
    annualExpenseGrowthRate = 0,
    oneTimeEvents = [],
    actuals = [],
  } = options;

  const anchorMonth = getAnchorMonth(options.anchorMonth);
  const breakdown = precomputedBreakdown ?? calculateBudgetBreakdown(inputs);
  const baselineIncome = breakdown.netMonthlyIncome;
  const baselineExpenses = breakdown.totalAllocated;

  const actualsByMonth = new Map<string, ProFormaActualsEntry>(
    actuals.map((entry) => [entry.month, entry])
  );

  const eventsByOffset = new Map<number, ProFormaOneTimeEvent[]>();
  for (const event of oneTimeEvents) {
    const list = eventsByOffset.get(event.monthOffset) ?? [];
    list.push(event);
    eventsByOffset.set(event.monthOffset, list);
  }

  let cumulativeProjectedFreeCashFlow = 0;
  let cumulativeVarianceImpact = 0;

  return Array.from({ length: forecastMonths }, (_, monthOffset) => {
    const month = addForecastMonths(anchorMonth, monthOffset);
    const monthEvents = eventsByOffset.get(monthOffset) ?? [];

    const incomeAdjustment = monthEvents
      .filter((e) => e.type === 'income')
      .reduce((sum, e) => sum + e.amount, 0);
    const expenseAdjustment = monthEvents
      .filter((e) => e.type === 'expense')
      .reduce((sum, e) => sum + e.amount, 0);

    const projectedIncome = roundCurrency(
      baselineIncome * growthMultiplier(annualIncomeGrowthRate, monthOffset) + incomeAdjustment
    );
    const projectedExpenses = roundCurrency(
      baselineExpenses * growthMultiplier(annualExpenseGrowthRate, monthOffset) + expenseAdjustment
    );
    const projectedFreeCashFlow = roundCurrency(projectedIncome - projectedExpenses);

    const actual = actualsByMonth.get(month);
    const actualIncome = actual?.actualIncome ?? null;
    const actualExpenses = actual?.actualExpenses ?? null;
    const actualFreeCashFlow =
      actualIncome !== null && actualExpenses !== null
        ? roundCurrency(actualIncome - actualExpenses)
        : null;

    // varianceImpact: dollar difference from plan. Zero when actuals unavailable.
    const varianceImpact =
      actualFreeCashFlow !== null
        ? roundCurrency(actualFreeCashFlow - projectedFreeCashFlow)
        : 0;

    cumulativeProjectedFreeCashFlow = roundCurrency(
      cumulativeProjectedFreeCashFlow + projectedFreeCashFlow
    );
    cumulativeVarianceImpact = roundCurrency(cumulativeVarianceImpact + varianceImpact);

    return {
      month,
      projectedIncome,
      projectedExpenses,
      projectedFreeCashFlow,
      actualIncome,
      actualExpenses,
      actualFreeCashFlow,
      varianceImpact,
      cumulativeProjectedFreeCashFlow,
      cumulativeVarianceImpact,
    };
  });
}

// ─── Variance Reconciliation (E14-T3) ────────────────────────────────────────

/**
 * Extract only the months where actuals exist and return a reconciliation view:
 * each row shows projected vs actual with the real-dollar variance.
 */
export function reconcileActuals(
  forecast: ProFormaMonthlyProjection[]
): ProFormaMonthlyProjection[] {
  return forecast.filter((m) => m.actualFreeCashFlow !== null);
}

/**
 * Identify the primary driver of variance for a reconciled month.
 * Returns a plain-language explanation string.
 */
export function explainVariance(month: ProFormaMonthlyProjection): string {
  if (month.actualFreeCashFlow === null) return 'No actuals entered for this month.';

  const incomeVariance =
    month.actualIncome !== null ? month.actualIncome - month.projectedIncome : null;
  const expenseVariance =
    month.actualExpenses !== null ? month.actualExpenses - month.projectedExpenses : null;

  if (incomeVariance === null || expenseVariance === null) return 'Partial actuals entered.';

  const incomeAbs = Math.abs(incomeVariance);
  const expenseAbs = Math.abs(expenseVariance);
  const totalVariance = month.varianceImpact;

  if (totalVariance === 0) return 'On track — actuals matched the forecast exactly.';

  const direction = totalVariance > 0 ? 'ahead of' : 'behind';
  const dominantDriver =
    incomeAbs >= expenseAbs
      ? incomeVariance >= 0
        ? 'income came in higher than projected'
        : 'income came in lower than projected'
      : expenseVariance <= 0
        ? 'expenses were lower than projected'
        : 'expenses were higher than projected';

  return `${Math.abs(totalVariance).toLocaleString('en-US', { style: 'currency', currency: 'USD' })} ${direction} plan — ${dominantDriver}.`;
}

// ─── Impact Summary (E14-T3) ─────────────────────────────────────────────────

/**
 * Summarize the pro forma forecast into headline financial impact metrics.
 */
export function summarizeProFormaImpact(
  forecast: ProFormaMonthlyProjection[]
): ProFormaImpactSummary {
  if (forecast.length === 0) {
    return {
      months: 0,
      totalProjectedFreeCashFlow: 0,
      totalVarianceImpact: 0,
      endingProjectedRunRate: 0,
      endingActualRunRate: null,
      deficitMonthsProjected: 0,
      deficitMonthsActual: 0,
      projectedRunwayMonths: null,
    };
  }

  const endingMonth = forecast[forecast.length - 1];
  let cumulative = 0;
  let projectedRunwayMonths: number | null = null;

  for (let i = 0; i < forecast.length; i++) {
    cumulative += forecast[i].projectedFreeCashFlow;
    if (cumulative < 0 && projectedRunwayMonths === null) {
      projectedRunwayMonths = i;
    }
  }

  return {
    months: forecast.length,
    totalProjectedFreeCashFlow: roundCurrency(
      forecast.reduce((sum, m) => sum + m.projectedFreeCashFlow, 0)
    ),
    totalVarianceImpact: roundCurrency(
      forecast.reduce((sum, m) => sum + m.varianceImpact, 0)
    ),
    endingProjectedRunRate: endingMonth.projectedFreeCashFlow,
    endingActualRunRate: endingMonth.actualFreeCashFlow,
    deficitMonthsProjected: forecast.filter((m) => m.projectedFreeCashFlow < 0).length,
    deficitMonthsActual: forecast.filter(
      (m) => m.actualFreeCashFlow !== null && m.actualFreeCashFlow < 0
    ).length,
    projectedRunwayMonths,
  };
}
