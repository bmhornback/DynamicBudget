import {
  addForecastMonths,
  buildProFormaForecast,
  explainVariance,
  getAnchorMonth,
  reconcileActuals,
  summarizeProFormaImpact,
} from '../proForma';
import { calculateBudgetBreakdown } from '../budgetCalculations';
import { DEFAULT_INPUTS } from '../defaultScenarios';
import type { BudgetInputs, ProFormaMonthlyProjection } from '@/types/budget';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeInputs(overrides: Partial<BudgetInputs> = {}): BudgetInputs {
  return { ...DEFAULT_INPUTS, ...overrides };
}

/** Build a minimal valid projection row for summary/explain tests. */
function makeRow(overrides: Partial<ProFormaMonthlyProjection> = {}): ProFormaMonthlyProjection {
  return {
    month: '2026-01',
    projectedIncome: 5000,
    projectedExpenses: 4000,
    projectedFreeCashFlow: 1000,
    actualIncome: null,
    actualExpenses: null,
    actualFreeCashFlow: null,
    varianceImpact: 0,
    cumulativeProjectedFreeCashFlow: 1000,
    cumulativeVarianceImpact: 0,
    ...overrides,
  };
}

// ─── addForecastMonths ────────────────────────────────────────────────────────

describe('addForecastMonths', () => {
  it('adds zero offset returns same month', () => {
    expect(addForecastMonths('2026-01', 0)).toBe('2026-01');
  });

  it('advances correctly within a year', () => {
    expect(addForecastMonths('2026-01', 11)).toBe('2026-12');
  });

  it('wraps to next year', () => {
    expect(addForecastMonths('2026-11', 2)).toBe('2027-01');
  });

  it('pads single-digit months with leading zero', () => {
    expect(addForecastMonths('2026-01', 1)).toBe('2026-02');
  });
});

// ─── getAnchorMonth ───────────────────────────────────────────────────────────

describe('getAnchorMonth', () => {
  it('returns provided valid YYYY-MM unchanged', () => {
    expect(getAnchorMonth('2025-06')).toBe('2025-06');
  });

  it('returns current calendar month when undefined', () => {
    const now = new Date();
    const expected = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    expect(getAnchorMonth(undefined)).toBe(expected);
  });

  it('falls back to current month for invalid formats', () => {
    const now = new Date();
    const expected = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    expect(getAnchorMonth('not-a-date')).toBe(expected);
    expect(getAnchorMonth('2026/01')).toBe(expected);
  });
});

// ─── buildProFormaForecast ────────────────────────────────────────────────────

describe('buildProFormaForecast', () => {
  const ANCHOR = '2026-01';

  it('produces the correct number of months', () => {
    const inputs = makeInputs();
    const result = buildProFormaForecast(inputs, { forecastMonths: 6, anchorMonth: ANCHOR });
    expect(result).toHaveLength(6);
    expect(result[0].month).toBe('2026-01');
    expect(result[5].month).toBe('2026-06');
  });

  it('defaults to 12 months', () => {
    const inputs = makeInputs();
    const result = buildProFormaForecast(inputs, { anchorMonth: ANCHOR });
    expect(result).toHaveLength(12);
    expect(result[11].month).toBe('2026-12');
  });

  it('month 0 projected income equals baseline netMonthlyIncome at 0% growth', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const result = buildProFormaForecast(inputs, {
      forecastMonths: 1,
      anchorMonth: ANCHOR,
      annualIncomeGrowthRate: 0,
    });
    expect(result[0].projectedIncome).toBe(Math.round(breakdown.netMonthlyIncome * 100) / 100);
    expect(result[0].projectedExpenses).toBe(Math.round(breakdown.totalAllocated * 100) / 100);
  });

  it('applies income growth rate — 12% annual ≈ 1% monthly compounding over 12 months', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const result = buildProFormaForecast(inputs, {
      forecastMonths: 12,
      anchorMonth: ANCHOR,
      annualIncomeGrowthRate: 0.12,
    });
    // After 12 months at 1%/month: multiplier = (1.01)^12 ≈ 1.12683
    const expectedM12 = Math.round(breakdown.netMonthlyIncome * Math.pow(1 + 0.12 / 12, 11) * 100) / 100;
    expect(result[11].projectedIncome).toBeCloseTo(expectedM12, 0);
  });

  it('month 0 is never affected by growth rate (offset 0)', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const result = buildProFormaForecast(inputs, {
      forecastMonths: 1,
      anchorMonth: ANCHOR,
      annualIncomeGrowthRate: 0.5,
    });
    expect(result[0].projectedIncome).toBe(Math.round(breakdown.netMonthlyIncome * 100) / 100);
  });

  it('applies a one-time income event to the correct month only', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const result = buildProFormaForecast(inputs, {
      forecastMonths: 3,
      anchorMonth: ANCHOR,
      oneTimeEvents: [{ monthOffset: 1, amount: 10000, type: 'income', label: 'Bonus' }],
    });
    expect(result[0].projectedIncome).toBe(Math.round(breakdown.netMonthlyIncome * 100) / 100);
    expect(result[1].projectedIncome).toBeCloseTo(breakdown.netMonthlyIncome + 10000, 0);
    expect(result[2].projectedIncome).toBe(Math.round(breakdown.netMonthlyIncome * 100) / 100);
  });

  it('applies a one-time expense event to the correct month only', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const result = buildProFormaForecast(inputs, {
      forecastMonths: 3,
      anchorMonth: ANCHOR,
      oneTimeEvents: [{ monthOffset: 2, amount: 5000, type: 'expense', label: 'Car repair' }],
    });
    expect(result[2].projectedExpenses).toBeCloseTo(breakdown.totalAllocated + 5000, 0);
    expect(result[0].projectedExpenses).toBe(Math.round(breakdown.totalAllocated * 100) / 100);
  });

  it('actuals replace projected values and compute variance correctly', () => {
    const inputs = makeInputs();
    const result = buildProFormaForecast(inputs, {
      forecastMonths: 3,
      anchorMonth: ANCHOR,
      actuals: [{ month: '2026-01', actualIncome: 7000, actualExpenses: 4500 }],
    });
    const jan = result[0];
    expect(jan.actualIncome).toBe(7000);
    expect(jan.actualExpenses).toBe(4500);
    expect(jan.actualFreeCashFlow).toBe(2500);
    expect(jan.varianceImpact).toBeCloseTo(2500 - jan.projectedFreeCashFlow, 2);
  });

  it('future months have null actuals and zero varianceImpact', () => {
    const inputs = makeInputs();
    const result = buildProFormaForecast(inputs, {
      forecastMonths: 3,
      anchorMonth: ANCHOR,
    });
    result.forEach((m) => {
      expect(m.actualIncome).toBeNull();
      expect(m.actualExpenses).toBeNull();
      expect(m.actualFreeCashFlow).toBeNull();
      expect(m.varianceImpact).toBe(0);
    });
  });

  it('cumulative projected FCF accumulates correctly', () => {
    const inputs = makeInputs();
    const result = buildProFormaForecast(inputs, {
      forecastMonths: 3,
      anchorMonth: ANCHOR,
      annualIncomeGrowthRate: 0,
    });
    const expectedCumulative = Math.round(
      (result[0].projectedFreeCashFlow + result[1].projectedFreeCashFlow + result[2].projectedFreeCashFlow) * 100
    ) / 100;
    expect(result[2].cumulativeProjectedFreeCashFlow).toBeCloseTo(expectedCumulative, 2);
  });

  it('cumulative variance impact accumulates correctly with actuals', () => {
    const inputs = makeInputs();
    const result = buildProFormaForecast(inputs, {
      forecastMonths: 3,
      anchorMonth: ANCHOR,
      actuals: [
        { month: '2026-01', actualIncome: 7000, actualExpenses: 4000 },
        { month: '2026-02', actualIncome: 6000, actualExpenses: 4200 },
      ],
    });
    const totalVariance = result[0].varianceImpact + result[1].varianceImpact + result[2].varianceImpact;
    expect(result[2].cumulativeVarianceImpact).toBeCloseTo(totalVariance, 2);
  });

  it('projectedFreeCashFlow = projectedIncome - projectedExpenses for all rows', () => {
    const inputs = makeInputs();
    const result = buildProFormaForecast(inputs, { forecastMonths: 12, anchorMonth: ANCHOR });
    result.forEach((m) => {
      expect(m.projectedFreeCashFlow).toBeCloseTo(m.projectedIncome - m.projectedExpenses, 2);
    });
  });
});

// ─── reconcileActuals ─────────────────────────────────────────────────────────

describe('reconcileActuals', () => {
  it('returns only months with actuals', () => {
    const rows = [
      makeRow({ month: '2026-01', actualFreeCashFlow: 500, actualIncome: 5000, actualExpenses: 4500 }),
      makeRow({ month: '2026-02' }),
      makeRow({ month: '2026-03', actualFreeCashFlow: -200, actualIncome: 4000, actualExpenses: 4200 }),
    ];
    const reconciled = reconcileActuals(rows);
    expect(reconciled).toHaveLength(2);
    expect(reconciled.map((r) => r.month)).toEqual(['2026-01', '2026-03']);
  });

  it('returns empty array when no actuals', () => {
    const rows = [makeRow(), makeRow({ month: '2026-02' })];
    expect(reconcileActuals(rows)).toHaveLength(0);
  });
});

// ─── explainVariance ──────────────────────────────────────────────────────────

describe('explainVariance', () => {
  it('returns no-actuals message for future months', () => {
    expect(explainVariance(makeRow())).toBe('No actuals entered for this month.');
  });

  it('returns on-track message when variance is exactly 0', () => {
    const row = makeRow({
      actualIncome: 5000,
      actualExpenses: 4000,
      actualFreeCashFlow: 1000,
      varianceImpact: 0,
    });
    expect(explainVariance(row)).toContain('On track');
  });

  it('identifies income as dominant driver when income delta > expense delta', () => {
    // Income high: +2000; Expense normal
    const row = makeRow({
      projectedIncome: 5000,
      projectedExpenses: 4000,
      projectedFreeCashFlow: 1000,
      actualIncome: 7000,   // +2000 vs plan
      actualExpenses: 4100, // +100 vs plan
      actualFreeCashFlow: 2900,
      varianceImpact: 1900,
    });
    expect(explainVariance(row)).toContain('income came in higher than projected');
  });

  it('identifies expense as dominant driver when expense delta > income delta', () => {
    const row = makeRow({
      projectedIncome: 5000,
      projectedExpenses: 4000,
      projectedFreeCashFlow: 1000,
      actualIncome: 5100,   // +100 vs plan
      actualExpenses: 6000, // +2000 vs plan
      actualFreeCashFlow: -900,
      varianceImpact: -1900,
    });
    expect(explainVariance(row)).toContain('expenses were higher than projected');
  });

  it('identifies "behind" direction when varianceImpact < 0', () => {
    const row = makeRow({
      projectedIncome: 5000,
      projectedExpenses: 4000,
      projectedFreeCashFlow: 1000,
      actualIncome: 4000,
      actualExpenses: 4000,
      actualFreeCashFlow: 0,
      varianceImpact: -1000,
    });
    expect(explainVariance(row)).toContain('behind');
  });
});

// ─── summarizeProFormaImpact ──────────────────────────────────────────────────

describe('summarizeProFormaImpact', () => {
  it('handles empty forecast gracefully', () => {
    const summary = summarizeProFormaImpact([]);
    expect(summary.months).toBe(0);
    expect(summary.totalProjectedFreeCashFlow).toBe(0);
    expect(summary.projectedRunwayMonths).toBeNull();
  });

  it('computes total projected FCF as sum of monthly FCFs', () => {
    const inputs = makeInputs();
    const forecast = buildProFormaForecast(inputs, { forecastMonths: 12, anchorMonth: '2026-01' });
    const summary = summarizeProFormaImpact(forecast);
    const expectedTotal = Math.round(
      forecast.reduce((sum, m) => sum + m.projectedFreeCashFlow, 0) * 100
    ) / 100;
    expect(summary.totalProjectedFreeCashFlow).toBeCloseTo(expectedTotal, 2);
  });

  it('projectedRunwayMonths is null when FCF is always positive', () => {
    // Surplus budget — all months positive
    const inputs = makeInputs({ annualSalary: 400000 });
    const forecast = buildProFormaForecast(inputs, { forecastMonths: 12, anchorMonth: '2026-01' });
    const summary = summarizeProFormaImpact(forecast);
    // High salary should produce positive FCF every month
    if (summary.deficitMonthsProjected === 0) {
      expect(summary.projectedRunwayMonths).toBeNull();
    }
  });

  it('projectedRunwayMonths is 0 when first month is already a deficit', () => {
    const rows = [
      makeRow({ projectedFreeCashFlow: -500, cumulativeProjectedFreeCashFlow: -500 }),
      makeRow({ month: '2026-02', projectedFreeCashFlow: -200, cumulativeProjectedFreeCashFlow: -700 }),
    ];
    const summary = summarizeProFormaImpact(rows);
    expect(summary.projectedRunwayMonths).toBe(0);
    expect(summary.deficitMonthsProjected).toBe(2);
  });

  it('detects deficit months in actuals', () => {
    const rows = [
      makeRow({ actualFreeCashFlow: 200, actualIncome: 5000, actualExpenses: 4800 }),
      makeRow({ month: '2026-02', actualFreeCashFlow: -300, actualIncome: 4000, actualExpenses: 4300 }),
      makeRow({ month: '2026-03' }),
    ];
    const summary = summarizeProFormaImpact(rows);
    expect(summary.deficitMonthsActual).toBe(1);
  });

  it('endingActualRunRate is null when last month has no actuals', () => {
    const inputs = makeInputs();
    const forecast = buildProFormaForecast(inputs, { forecastMonths: 3, anchorMonth: '2026-01' });
    const summary = summarizeProFormaImpact(forecast);
    expect(summary.endingActualRunRate).toBeNull();
  });

  it('endingActualRunRate equals actual FCF when last month has actuals', () => {
    const inputs = makeInputs();
    const forecast = buildProFormaForecast(inputs, {
      forecastMonths: 2,
      anchorMonth: '2026-01',
      actuals: [
        { month: '2026-01', actualIncome: 7000, actualExpenses: 4000 },
        { month: '2026-02', actualIncome: 6500, actualExpenses: 4200 },
      ],
    });
    const summary = summarizeProFormaImpact(forecast);
    expect(summary.endingActualRunRate).toBeCloseTo(2300, 0);
  });
});

// ─── buildProFormaForecast — precomputedBreakdown ─────────────────────────────

describe('buildProFormaForecast with precomputedBreakdown', () => {
  const ANCHOR = '2026-01';

  it('uses precomputedBreakdown instead of recomputing', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);

    // Build once without and once with the pre-computed breakdown — results must match.
    const withoutPrecomputed = buildProFormaForecast(inputs, { forecastMonths: 3, anchorMonth: ANCHOR });
    const withPrecomputed = buildProFormaForecast(inputs, { forecastMonths: 3, anchorMonth: ANCHOR }, breakdown);

    withoutPrecomputed.forEach((m, i) => {
      expect(withPrecomputed[i].projectedIncome).toBeCloseTo(m.projectedIncome, 2);
      expect(withPrecomputed[i].projectedExpenses).toBeCloseTo(m.projectedExpenses, 2);
      expect(withPrecomputed[i].projectedFreeCashFlow).toBeCloseTo(m.projectedFreeCashFlow, 2);
    });
  });

  it('honours custom baseline from an overridden breakdown', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);

    // Inject a synthetic breakdown with a known fixed income.
    const syntheticBreakdown = { ...breakdown, netMonthlyIncome: 99999, totalAllocated: 1 };
    const result = buildProFormaForecast(inputs, { forecastMonths: 1, anchorMonth: ANCHOR }, syntheticBreakdown);

    // The forecast must use the injected income, not the real one.
    expect(result[0].projectedIncome).toBeCloseTo(99999, 0);
    expect(result[0].projectedExpenses).toBeCloseTo(1, 0);
  });

  it('produces identical results with and without precomputedBreakdown under growth rates', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const opts = { forecastMonths: 12, anchorMonth: ANCHOR, annualIncomeGrowthRate: 0.05 };

    const withoutPre = buildProFormaForecast(inputs, opts);
    const withPre = buildProFormaForecast(inputs, opts, breakdown);

    expect(withPre.map((m) => m.projectedIncome)).toEqual(withoutPre.map((m) => m.projectedIncome));
  });
});
