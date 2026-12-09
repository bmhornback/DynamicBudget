/**
 * forecast_free_cash_flow tool implementation.
 *
 * Generates a rolling pro forma forecast of monthly free cash flow
 * (net income minus all expenses) for up to 36 months. Supports:
 *   - Annual income and expense growth rates (raises, inflation)
 *   - One-time events (bonuses, large purchases, job-change income bumps)
 *
 * Uses the pre-computed BudgetBreakdown to avoid a redundant
 * calculateBudgetBreakdown call inside buildProFormaForecast.
 */

import { calculateBudgetBreakdown } from '../../../lib/budgetCalculations';
import {
  buildProFormaForecast,
  getAnchorMonth,
  summarizeProFormaImpact,
} from '../../../lib/proForma';
import type { ProFormaOneTimeEvent } from '../../../types/budget';
import { buildBudgetInputs, round2, type McpCoreBudgetParams } from '../adapters';

// ─── Parameter and result types ───────────────────────────────────────────────

export interface McpOneTimeEvent {
  month_offset: number;
  amount: number;
  type: 'income' | 'expense';
  label: string;
}

export interface ForecastFreeCashFlowParams extends McpCoreBudgetParams {
  forecast_months?: number;
  anchor_month?: string;
  annual_income_growth_rate?: number;
  annual_expense_growth_rate?: number;
  one_time_events?: McpOneTimeEvent[];
}

export interface ForecastMonthResult {
  /** YYYY-MM */
  month: string;
  projected_income: number;
  projected_expenses: number;
  projected_fcf: number;
  cumulative_fcf: number;
}

export interface ForecastFreeCashFlowResult {
  /** Starting month of the forecast (YYYY-MM). */
  anchor_month: string;
  forecast_months: number;
  annual_income_growth_rate: number;
  annual_expense_growth_rate: number;
  /** Baseline (month 0) values before growth or events are applied. */
  baseline: {
    monthly_income: number;
    monthly_expenses: number;
    /** Free cash flow = income − expenses at current budget levels. */
    monthly_fcf: number;
  };
  /** Month-by-month projection rows. */
  forecast: ForecastMonthResult[];
  /** Headline impact metrics across the full horizon. */
  summary: {
    /** Sum of all projected monthly FCFs. */
    total_projected_fcf: number;
    /** Projected FCF in the final month (run rate). */
    ending_run_rate: number;
    /** Number of projected months with negative FCF. */
    deficit_months: number;
    /**
     * Month index (0-based) at which cumulative FCF first turns negative.
     * null when it stays positive throughout the forecast.
     */
    projected_runway_months: number | null;
  };
}

// ─── Tool function ────────────────────────────────────────────────────────────

export function forecastFreeCashFlow(
  params: ForecastFreeCashFlowParams
): ForecastFreeCashFlowResult {
  const {
    forecast_months = 12,
    anchor_month,
    annual_income_growth_rate = 0,
    annual_expense_growth_rate = 0,
    one_time_events = [],
  } = params;

  const inputs = buildBudgetInputs(params);
  const breakdown = calculateBudgetBreakdown(inputs);
  const resolvedAnchor = getAnchorMonth(anchor_month);

  const mcpEvents: ProFormaOneTimeEvent[] = one_time_events.map((e) => ({
    monthOffset: e.month_offset,
    amount: e.amount,
    type: e.type,
    label: e.label,
  }));

  // Pass the pre-computed breakdown so buildProFormaForecast skips its own
  // calculateBudgetBreakdown call.
  const rawForecast = buildProFormaForecast(
    inputs,
    {
      forecastMonths: forecast_months,
      anchorMonth: resolvedAnchor,
      annualIncomeGrowthRate: annual_income_growth_rate,
      annualExpenseGrowthRate: annual_expense_growth_rate,
      oneTimeEvents: mcpEvents,
    },
    breakdown
  );

  const summary = summarizeProFormaImpact(rawForecast);

  return {
    anchor_month: resolvedAnchor,
    forecast_months,
    annual_income_growth_rate,
    annual_expense_growth_rate,
    baseline: {
      monthly_income: round2(breakdown.netMonthlyIncome),
      monthly_expenses: round2(breakdown.totalAllocated),
      monthly_fcf: round2(breakdown.remainingMonthlyBuffer),
    },
    forecast: rawForecast.map((m) => ({
      month: m.month,
      projected_income: round2(m.projectedIncome),
      projected_expenses: round2(m.projectedExpenses),
      projected_fcf: round2(m.projectedFreeCashFlow),
      cumulative_fcf: round2(m.cumulativeProjectedFreeCashFlow),
    })),
    summary: {
      total_projected_fcf: round2(summary.totalProjectedFreeCashFlow),
      ending_run_rate: round2(summary.endingProjectedRunRate),
      deficit_months: summary.deficitMonthsProjected,
      projected_runway_months: summary.projectedRunwayMonths,
    },
  };
}
