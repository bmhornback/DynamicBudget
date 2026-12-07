/**
 * Pro Forma Financial Statements — DynamicBudget (E14-T5 & T6)
 *
 * Builds output-statement views from BudgetInputs/Breakdown:
 *   - Cash flow statement (inflows, fixed/variable outflows, investing, financing, net FCF)
 *   - Net worth bridge (starting NW → contributions → growth → ending NW per month)
 *   - Scenario impact comparator (Δ FCF, Δ savings, Δ debt payoff, Δ net worth at 3/6/12 months)
 *
 * All functions are pure — no React, no side effects.
 */

import type {
  BudgetBreakdown,
  BudgetInputs,
  CashFlowStatement,
  CashFlowStatementRow,
  NetWorthBridgeOptions,
  NetWorthBridgePoint,
  ScenarioImpactComparison,
  ScenarioImpactHorizon,
  ScenarioImpactOptions,
} from '@/types/budget';
import { calculateBudgetBreakdown } from './budgetCalculations';
import { addForecastMonths, buildProFormaForecast, getAnchorMonth } from './proForma';

const DEFAULT_NW_GROWTH_RATE = 0.07;

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function pct(amount: number, totalInflows: number): number {
  if (totalInflows <= 0) return 0;
  return Math.round((amount / totalInflows) * 1000) / 10; // one decimal place
}

// ─── Cash Flow Statement (E14-T5) ────────────────────────────────────────────

/**
 * Build a cash flow statement for a single month from BudgetInputs + Breakdown.
 *
 * Layout:
 *   Inflows:    take-home pay (netMonthlyIncome — already net of 401k/IRA/HSA deductions)
 *   Fixed:      housing, utilities, health, sinking funds
 *   Variable:   groceries/food, transportation, pets, lifestyle
 *   Investing:  emergency fund, house fund, taxable investments, cash savings
 *   Financing:  debt minimums, extra debt payoff
 *   Net FCF:    == BudgetBreakdown.remainingMonthlyBuffer
 *
 * Note: 401k, IRA, and HSA contributions are deducted from gross pay BEFORE
 * netMonthlyIncome is computed, so they do not appear as outflow rows here.
 * They are captured in the net worth bridge (buildNetWorthBridge) instead.
 */
export function buildCashFlowStatement(
  inputs: BudgetInputs,
  breakdown: BudgetBreakdown,
  month?: string
): CashFlowStatement {
  const statementMonth = month ?? getAnchorMonth();
  const totalInflows = roundCurrency(breakdown.netMonthlyIncome);

  const rows: CashFlowStatementRow[] = [
    {
      label: 'Take-home income',
      category: 'inflow',
      monthlyAmount: totalInflows,
      percentOfIncome: 100,
    },
  ];

  // ── Fixed outflows ────────────────────────────────────────────────────────
  const fixedGroups: [string, number][] = [
    ['Housing', breakdown.totalHousing],
    ['Utilities', breakdown.totalUtilities],
    ['Health & insurance', breakdown.totalHealth],
    ['Sinking funds', breakdown.totalSinkingFunds],
  ];
  for (const [label, amount] of fixedGroups) {
    if (amount > 0) {
      rows.push({
        label,
        category: 'outflow_fixed',
        monthlyAmount: roundCurrency(amount),
        percentOfIncome: pct(amount, totalInflows),
      });
    }
  }

  // ── Variable outflows ─────────────────────────────────────────────────────
  const variableGroups: [string, number][] = [
    ['Groceries & food', breakdown.totalGroceriesFood],
    ['Transportation', breakdown.totalTransportation],
    ['Pets', breakdown.totalPets],
    ['Lifestyle & personal', breakdown.totalLifestyle],
  ];
  for (const [label, amount] of variableGroups) {
    if (amount > 0) {
      rows.push({
        label,
        category: 'outflow_variable',
        monthlyAmount: roundCurrency(amount),
        percentOfIncome: pct(amount, totalInflows),
      });
    }
  }

  // ── Investing (after-tax savings building net worth) ──────────────────────
  // In percentage savings mode: totalSavings is a single lump;
  // effectiveEmergencyFundContribution = calculatedSavingsFromPercentage,
  // effectiveHouseDownPaymentContribution = 0, taxableInvestments & generalCashSavings = 0.
  if (inputs.isSavingsByPercentage) {
    if (breakdown.totalSavings > 0) {
      rows.push({
        label: 'Savings (% allocation)',
        category: 'investing',
        monthlyAmount: roundCurrency(breakdown.totalSavings),
        percentOfIncome: pct(breakdown.totalSavings, totalInflows),
      });
    }
  } else {
    const investingGroups: [string, number][] = [
      ['Emergency fund', breakdown.effectiveEmergencyFundContribution],
      ['House down payment fund', breakdown.effectiveHouseDownPaymentContribution],
      ['Taxable investments', inputs.taxableInvestments],
      ['Cash savings', inputs.generalCashSavings],
    ];
    for (const [label, amount] of investingGroups) {
      if (amount > 0) {
        rows.push({
          label,
          category: 'investing',
          monthlyAmount: roundCurrency(amount),
          percentOfIncome: pct(amount, totalInflows),
        });
      }
    }
  }

  // ── Financing (debt payoff — not in percentage mode) ──────────────────────
  if (!inputs.isSavingsByPercentage) {
    const debtMinimums = (inputs.debts ?? []).reduce(
      (sum, d) => sum + (d.minimumPayment ?? 0),
      0
    );
    if (debtMinimums > 0) {
      rows.push({
        label: 'Debt minimum payments',
        category: 'financing',
        monthlyAmount: roundCurrency(debtMinimums),
        percentOfIncome: pct(debtMinimums, totalInflows),
      });
    }
    if (inputs.extraDebtPayoff > 0) {
      rows.push({
        label: 'Extra debt payoff',
        category: 'financing',
        monthlyAmount: inputs.extraDebtPayoff,
        percentOfIncome: pct(inputs.extraDebtPayoff, totalInflows),
      });
    }
  }

  const totalOutflowsFixed = rows
    .filter((r) => r.category === 'outflow_fixed')
    .reduce((s, r) => s + r.monthlyAmount, 0);
  const totalOutflowsVariable = rows
    .filter((r) => r.category === 'outflow_variable')
    .reduce((s, r) => s + r.monthlyAmount, 0);
  const totalInvesting = rows
    .filter((r) => r.category === 'investing')
    .reduce((s, r) => s + r.monthlyAmount, 0);
  const totalFinancing = rows
    .filter((r) => r.category === 'financing')
    .reduce((s, r) => s + r.monthlyAmount, 0);

  return {
    month: statementMonth,
    rows,
    totalInflows,
    totalOutflowsFixed: roundCurrency(totalOutflowsFixed),
    totalOutflowsVariable: roundCurrency(totalOutflowsVariable),
    totalInvesting: roundCurrency(totalInvesting),
    totalFinancing: roundCurrency(totalFinancing),
    // Use the breakdown's authoritative value to avoid rounding drift.
    netCashFlow: roundCurrency(breakdown.remainingMonthlyBuffer),
  };
}

// ─── Net Worth Bridge (E14-T5) ────────────────────────────────────────────────

/**
 * Total monthly contributions to wealth-building vehicles.
 * Includes pre-tax 401k/HSA (already removed from gross) AND after-tax
 * IRA/taxable/savings — all of these grow net worth.
 */
function getMonthlyContributions(
  breakdown: BudgetBreakdown,
  inputs: BudgetInputs
): number {
  const { retirement, effectiveHouseDownPaymentContribution, effectiveEmergencyFundContribution } =
    breakdown;
  return roundCurrency(
    retirement.monthly401k +
      retirement.monthly401kCatchUp +
      retirement.monthlyEmployerMatchCapped +
      retirement.monthlyIRA +
      retirement.monthlyIRACatchUp +
      retirement.monthlyHSA +
      inputs.taxableInvestments +
      effectiveHouseDownPaymentContribution +
      effectiveEmergencyFundContribution +
      inputs.generalCashSavings
  );
}

/**
 * Build a month-by-month net worth bridge.
 *
 * Each point shows:
 *   startingNetWorth → + investmentGrowth + monthlyContributions → endingNetWorth
 *
 * Growth applies only to the existing balance (contributions earn growth starting
 * the following month, matching standard compounding convention).
 */
export function buildNetWorthBridge(
  inputs: BudgetInputs,
  breakdown: BudgetBreakdown,
  options: NetWorthBridgeOptions = {}
): NetWorthBridgePoint[] {
  const {
    months = 12,
    anchorMonth,
    initialNetWorth = 0,
    annualGrowthRate = DEFAULT_NW_GROWTH_RATE,
  } = options;

  const anchor = getAnchorMonth(anchorMonth);
  const monthlyRate = annualGrowthRate / 12;
  const monthlyContributions = getMonthlyContributions(breakdown, inputs);

  let netWorth = initialNetWorth;
  let cumulativeContributions = 0;
  const points: NetWorthBridgePoint[] = [];

  for (let i = 0; i < months; i++) {
    const month = addForecastMonths(anchor, i);
    const startingNetWorth = roundCurrency(netWorth);
    const investmentGrowth = roundCurrency(netWorth * monthlyRate);
    netWorth = roundCurrency(netWorth + investmentGrowth + monthlyContributions);
    cumulativeContributions = roundCurrency(cumulativeContributions + monthlyContributions);

    points.push({
      month,
      startingNetWorth,
      monthlyContributions,
      investmentGrowth,
      endingNetWorth: netWorth,
      cumulativeContributions,
    });
  }

  return points;
}

// ─── Scenario Impact Comparator (E14-T6) ─────────────────────────────────────

/**
 * Estimate months until all debts are paid off using standard amortization.
 * Returns null when there are no debts, payment is zero, or the payment
 * is insufficient to cover the interest (debt never paid off).
 */
export function estimateDebtPayoffMonths(inputs: BudgetInputs): number | null {
  const debts = inputs.debts ?? [];
  const totalBalance = debts.reduce((sum, d) => sum + d.balance, 0);
  if (totalBalance <= 0) return null;

  const totalMinimums = debts.reduce((sum, d) => sum + (d.minimumPayment ?? 0), 0);
  const monthlyPayment = totalMinimums + (inputs.extraDebtPayoff ?? 0);
  if (monthlyPayment <= 0) return null;

  // Blended weighted-average monthly interest rate
  const weightedRate = debts.reduce((sum, d) => sum + (d.interestRate / 100 / 12) * d.balance, 0);
  const monthlyRate = totalBalance > 0 ? weightedRate / totalBalance : 0;

  if (monthlyRate === 0) {
    return Math.ceil(totalBalance / monthlyPayment);
  }

  const ratio = (monthlyRate * totalBalance) / monthlyPayment;
  if (ratio >= 1) return null; // payment can't cover interest

  return Math.ceil(-Math.log(1 - ratio) / Math.log(1 + monthlyRate));
}

/**
 * Compare two budget scenarios across 3-, 6-, and 12-month impact horizons.
 *
 * Returns deltas for free cash flow, cumulative savings, debt payoff timeline,
 * and projected net worth — all expressed as alt − base so positive = alt is better.
 *
 * Pass pre-computed breakdowns via `options.baseBreakdown` / `options.altBreakdown`
 * to avoid redundant `calculateBudgetBreakdown` calls when the caller already
 * has them (e.g., from a React component).  `compareScenarioImpact` without
 * pre-computed breakdowns runs up to 2 computations (1 per scenario); passing
 * both reduces that to 0 extra computations.
 */
export function compareScenarioImpact(
  baseInputs: BudgetInputs,
  altInputs: BudgetInputs,
  options: ScenarioImpactOptions = {}
): ScenarioImpactComparison {
  const {
    baseLabel = 'Current',
    altLabel = 'Scenario',
    anchorMonth,
    initialNetWorth = 0,
    annualGrowthRate = DEFAULT_NW_GROWTH_RATE,
  } = options;

  const MAX_HORIZON = 12;
  const CHECKPOINTS = [3, 6, 12] as const;

  // Compute (or reuse) breakdowns exactly once per scenario.
  const baseBreakdown = options.baseBreakdown ?? calculateBudgetBreakdown(baseInputs);
  const altBreakdown = options.altBreakdown ?? calculateBudgetBreakdown(altInputs);

  // Pass pre-computed breakdowns so buildProFormaForecast doesn't recompute them.
  const baseForecast = buildProFormaForecast(
    baseInputs,
    { forecastMonths: MAX_HORIZON, anchorMonth },
    baseBreakdown
  );
  const altForecast = buildProFormaForecast(
    altInputs,
    { forecastMonths: MAX_HORIZON, anchorMonth },
    altBreakdown
  );

  const baseNWBridge = buildNetWorthBridge(baseInputs, baseBreakdown, {
    months: MAX_HORIZON,
    anchorMonth,
    initialNetWorth,
    annualGrowthRate,
  });
  const altNWBridge = buildNetWorthBridge(altInputs, altBreakdown, {
    months: MAX_HORIZON,
    anchorMonth,
    initialNetWorth,
    annualGrowthRate,
  });

  const baseMonthlySavings = getMonthlyContributions(baseBreakdown, baseInputs);
  const altMonthlySavings = getMonthlyContributions(altBreakdown, altInputs);

  const baseDebtPayoff = estimateDebtPayoffMonths(baseInputs);
  const altDebtPayoff = estimateDebtPayoffMonths(altInputs);

  const horizons: ScenarioImpactHorizon[] = CHECKPOINTS.map((months) => {
    const idx = months - 1;
    const baseCumulativeFreeCashFlow =
      baseForecast[idx]?.cumulativeProjectedFreeCashFlow ?? 0;
    const altCumulativeFreeCashFlow =
      altForecast[idx]?.cumulativeProjectedFreeCashFlow ?? 0;

    const baseCumulativeSavings = roundCurrency(baseMonthlySavings * months);
    const altCumulativeSavings = roundCurrency(altMonthlySavings * months);

    const baseNW = baseNWBridge[idx]?.endingNetWorth ?? initialNetWorth;
    const altNW = altNWBridge[idx]?.endingNetWorth ?? initialNetWorth;

    const deltaDebtPayoffMonths =
      baseDebtPayoff !== null && altDebtPayoff !== null
        ? altDebtPayoff - baseDebtPayoff
        : null;

    return {
      months,
      baseCumulativeFreeCashFlow,
      altCumulativeFreeCashFlow,
      deltaFreeCashFlow: roundCurrency(altCumulativeFreeCashFlow - baseCumulativeFreeCashFlow),
      baseCumulativeSavings,
      altCumulativeSavings,
      deltaSavings: roundCurrency(altCumulativeSavings - baseCumulativeSavings),
      baseDebtPayoffMonths: baseDebtPayoff,
      altDebtPayoffMonths: altDebtPayoff,
      deltaDebtPayoffMonths,
      baseProjectedNetWorth: baseNW,
      altProjectedNetWorth: altNW,
      deltaNetWorth: roundCurrency(altNW - baseNW),
    };
  });

  return { baseLabel, altLabel, horizons };
}
