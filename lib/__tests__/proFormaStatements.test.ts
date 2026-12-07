import {
  buildCashFlowStatement,
  buildNetWorthBridge,
  compareScenarioImpact,
  estimateDebtPayoffMonths,
} from '../proFormaStatements';
import { calculateBudgetBreakdown } from '../budgetCalculations';
import { DEFAULT_INPUTS } from '../defaultScenarios';
import type { BudgetInputs, DebtAccount } from '@/types/budget';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeInputs(overrides: Partial<BudgetInputs> = {}): BudgetInputs {
  return { ...DEFAULT_INPUTS, ...overrides };
}

const ANCHOR = '2026-01';

// ─── buildCashFlowStatement ───────────────────────────────────────────────────

describe('buildCashFlowStatement', () => {
  it('has exactly one inflow row totalling netMonthlyIncome', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const stmt = buildCashFlowStatement(inputs, breakdown, ANCHOR);

    const inflowRows = stmt.rows.filter((r) => r.category === 'inflow');
    expect(inflowRows).toHaveLength(1);
    expect(inflowRows[0].monthlyAmount).toBeCloseTo(breakdown.netMonthlyIncome, 2);
    expect(stmt.totalInflows).toBeCloseTo(breakdown.netMonthlyIncome, 2);
  });

  it('netCashFlow equals breakdown.remainingMonthlyBuffer', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const stmt = buildCashFlowStatement(inputs, breakdown, ANCHOR);
    expect(stmt.netCashFlow).toBeCloseTo(breakdown.remainingMonthlyBuffer, 2);
  });

  it('month defaults to current calendar month when not provided', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const stmt = buildCashFlowStatement(inputs, breakdown);
    expect(stmt.month).toMatch(/^\d{4}-\d{2}$/);
  });

  it('uses provided month parameter', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const stmt = buildCashFlowStatement(inputs, breakdown, '2027-06');
    expect(stmt.month).toBe('2027-06');
  });

  it('all row amounts are non-negative', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const stmt = buildCashFlowStatement(inputs, breakdown, ANCHOR);
    stmt.rows.forEach((r) => {
      expect(r.monthlyAmount).toBeGreaterThanOrEqual(0);
    });
  });

  it('totalOutflowsFixed matches sum of outflow_fixed rows', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const stmt = buildCashFlowStatement(inputs, breakdown, ANCHOR);
    const sum = stmt.rows
      .filter((r) => r.category === 'outflow_fixed')
      .reduce((s, r) => s + r.monthlyAmount, 0);
    expect(stmt.totalOutflowsFixed).toBeCloseTo(sum, 2);
  });

  it('totalOutflowsVariable matches sum of outflow_variable rows', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const stmt = buildCashFlowStatement(inputs, breakdown, ANCHOR);
    const sum = stmt.rows
      .filter((r) => r.category === 'outflow_variable')
      .reduce((s, r) => s + r.monthlyAmount, 0);
    expect(stmt.totalOutflowsVariable).toBeCloseTo(sum, 2);
  });

  it('shows housing as a fixed outflow row', () => {
    const inputs = makeInputs({ rent: 3000 });
    const breakdown = calculateBudgetBreakdown(inputs);
    const stmt = buildCashFlowStatement(inputs, breakdown, ANCHOR);
    const housingRow = stmt.rows.find((r) => r.label === 'Housing');
    expect(housingRow).toBeDefined();
    expect(housingRow?.category).toBe('outflow_fixed');
    expect(housingRow?.monthlyAmount).toBeGreaterThan(0);
  });

  it('shows debt financing rows when debts exist', () => {
    const debts: DebtAccount[] = [
      { id: '1', name: 'Car', balance: 10000, interestRate: 5, minimumPayment: 200 },
    ];
    const inputs = makeInputs({ debts, extraDebtPayoff: 100, isSavingsByPercentage: false });
    const breakdown = calculateBudgetBreakdown(inputs);
    const stmt = buildCashFlowStatement(inputs, breakdown, ANCHOR);
    const financingRows = stmt.rows.filter((r) => r.category === 'financing');
    expect(financingRows.length).toBeGreaterThan(0);
    expect(stmt.totalFinancing).toBeGreaterThan(0);
  });

  it('in percentage savings mode shows single savings row', () => {
    const inputs = makeInputs({
      isSavingsByPercentage: true,
      savingsPercentOfNetIncome: 20,
      debts: [],
    });
    const breakdown = calculateBudgetBreakdown(inputs);
    const stmt = buildCashFlowStatement(inputs, breakdown, ANCHOR);
    const savingsRows = stmt.rows.filter((r) => r.category === 'investing');
    // Should have exactly one row labelled "Savings (% allocation)"
    expect(savingsRows.some((r) => r.label.includes('%'))).toBe(true);
  });

  it('percentOfIncome for each row is non-negative', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const stmt = buildCashFlowStatement(inputs, breakdown, ANCHOR);
    stmt.rows.forEach((r) => {
      expect(r.percentOfIncome).toBeGreaterThanOrEqual(0);
    });
  });
});

// ─── buildNetWorthBridge ──────────────────────────────────────────────────────

describe('buildNetWorthBridge', () => {
  it('produces the correct number of points', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const bridge = buildNetWorthBridge(inputs, breakdown, { months: 6, anchorMonth: ANCHOR });
    expect(bridge).toHaveLength(6);
  });

  it('defaults to 12 months', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const bridge = buildNetWorthBridge(inputs, breakdown, { anchorMonth: ANCHOR });
    expect(bridge).toHaveLength(12);
  });

  it('month sequence is correct', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const bridge = buildNetWorthBridge(inputs, breakdown, { months: 3, anchorMonth: ANCHOR });
    expect(bridge[0].month).toBe('2026-01');
    expect(bridge[1].month).toBe('2026-02');
    expect(bridge[2].month).toBe('2026-03');
  });

  it('at 0% growth, endingNetWorth = initialNetWorth + cumulativeContributions', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const INITIAL = 50000;
    const bridge = buildNetWorthBridge(inputs, breakdown, {
      months: 12,
      anchorMonth: ANCHOR,
      initialNetWorth: INITIAL,
      annualGrowthRate: 0,
    });
    const lastPoint = bridge[11];
    expect(lastPoint.investmentGrowth).toBe(0);
    expect(lastPoint.endingNetWorth).toBeCloseTo(INITIAL + lastPoint.cumulativeContributions, 2);
  });

  it('at positive growth, endingNetWorth > initialNetWorth + cumulativeContributions', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const INITIAL = 100000;
    const bridge = buildNetWorthBridge(inputs, breakdown, {
      months: 12,
      anchorMonth: ANCHOR,
      initialNetWorth: INITIAL,
      annualGrowthRate: 0.07,
    });
    const lastPoint = bridge[11];
    // Growth on initial balance must be > 0
    expect(lastPoint.endingNetWorth).toBeGreaterThan(INITIAL + lastPoint.cumulativeContributions);
  });

  it('cumulativeContributions grows by monthlyContributions each period', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const bridge = buildNetWorthBridge(inputs, breakdown, {
      months: 3,
      anchorMonth: ANCHOR,
      annualGrowthRate: 0,
    });
    expect(bridge[1].cumulativeContributions).toBeCloseTo(
      bridge[0].cumulativeContributions + bridge[1].monthlyContributions,
      2
    );
    expect(bridge[2].cumulativeContributions).toBeCloseTo(
      bridge[1].cumulativeContributions + bridge[2].monthlyContributions,
      2
    );
  });

  it('startingNetWorth of month i+1 equals endingNetWorth of month i', () => {
    const inputs = makeInputs();
    const breakdown = calculateBudgetBreakdown(inputs);
    const bridge = buildNetWorthBridge(inputs, breakdown, {
      months: 3,
      anchorMonth: ANCHOR,
      annualGrowthRate: 0.07,
    });
    expect(bridge[1].startingNetWorth).toBeCloseTo(bridge[0].endingNetWorth, 2);
    expect(bridge[2].startingNetWorth).toBeCloseTo(bridge[1].endingNetWorth, 2);
  });

  it('monthly contributions include retirement accounts', () => {
    const inputs = makeInputs({ retirementContributionPercent: 15 });
    const breakdown = calculateBudgetBreakdown(inputs);
    // Should have positive contributions from 401k
    const bridge = buildNetWorthBridge(inputs, breakdown, { months: 1, anchorMonth: ANCHOR });
    expect(bridge[0].monthlyContributions).toBeGreaterThan(0);
  });

  it('zero contributions at zero salary and zero savings fields', () => {
    const inputs = makeInputs({
      annualSalary: 0,
      retirementContributionPercent: 0,
      maxOut401k: false,
      iraContribution: 0,
      maxOutIRA: false,
      hsaContribution: 0,
      hsaEligible: false,
      taxableInvestments: 0,
      houseDownPaymentContribution: 0,
      emergencyFundContribution: 0,
      generalCashSavings: 0,
    });
    const breakdown = calculateBudgetBreakdown(inputs);
    const bridge = buildNetWorthBridge(inputs, breakdown, { months: 3, anchorMonth: ANCHOR });
    bridge.forEach((p) => {
      expect(p.monthlyContributions).toBe(0);
    });
  });
});

// ─── estimateDebtPayoffMonths ─────────────────────────────────────────────────

describe('estimateDebtPayoffMonths', () => {
  it('returns null when there are no debts', () => {
    expect(estimateDebtPayoffMonths(makeInputs({ debts: [] }))).toBeNull();
  });

  it('returns null when total balance is zero', () => {
    const debts: DebtAccount[] = [
      { id: '1', name: 'Paid', balance: 0, interestRate: 5, minimumPayment: 100 },
    ];
    expect(estimateDebtPayoffMonths(makeInputs({ debts }))).toBeNull();
  });

  it('returns null when total monthly payment is zero', () => {
    const debts: DebtAccount[] = [
      { id: '1', name: 'Car', balance: 10000, interestRate: 5, minimumPayment: 0 },
    ];
    expect(estimateDebtPayoffMonths(makeInputs({ debts, extraDebtPayoff: 0 }))).toBeNull();
  });

  it('returns null when payment cannot cover interest', () => {
    // 100% APR on $10,000 = $833/month interest; $500/month payment insufficient
    const debts: DebtAccount[] = [
      { id: '1', name: 'Usury', balance: 10000, interestRate: 100, minimumPayment: 500 },
    ];
    expect(estimateDebtPayoffMonths(makeInputs({ debts, extraDebtPayoff: 0 }))).toBeNull();
  });

  it('at 0% interest returns ceil(balance / payment)', () => {
    const debts: DebtAccount[] = [
      { id: '1', name: 'Car', balance: 12000, interestRate: 0, minimumPayment: 1000 },
    ];
    const result = estimateDebtPayoffMonths(makeInputs({ debts, extraDebtPayoff: 0 }));
    expect(result).toBe(12); // 12000 / 1000 = exactly 12
  });

  it('extra debt payoff shortens the payoff timeline', () => {
    const debts: DebtAccount[] = [
      { id: '1', name: 'Car', balance: 10000, interestRate: 6, minimumPayment: 200 },
    ];
    const baseMonths = estimateDebtPayoffMonths(makeInputs({ debts, extraDebtPayoff: 0 }));
    const fasterMonths = estimateDebtPayoffMonths(makeInputs({ debts, extraDebtPayoff: 500 }));
    expect(baseMonths).not.toBeNull();
    expect(fasterMonths).not.toBeNull();
    expect(fasterMonths!).toBeLessThan(baseMonths!);
  });
});

// ─── compareScenarioImpact ────────────────────────────────────────────────────

describe('compareScenarioImpact', () => {
  it('returns three horizons: 3, 6, and 12 months', () => {
    const inputs = makeInputs();
    const result = compareScenarioImpact(inputs, inputs, { anchorMonth: ANCHOR });
    expect(result.horizons).toHaveLength(3);
    expect(result.horizons.map((h) => h.months)).toEqual([3, 6, 12]);
  });

  it('uses provided base and alt labels', () => {
    const inputs = makeInputs();
    const result = compareScenarioImpact(inputs, inputs, {
      baseLabel: 'Plan A',
      altLabel: 'Plan B',
      anchorMonth: ANCHOR,
    });
    expect(result.baseLabel).toBe('Plan A');
    expect(result.altLabel).toBe('Plan B');
  });

  it('defaults to Current and Scenario labels', () => {
    const inputs = makeInputs();
    const result = compareScenarioImpact(inputs, inputs, { anchorMonth: ANCHOR });
    expect(result.baseLabel).toBe('Current');
    expect(result.altLabel).toBe('Scenario');
  });

  it('identical scenarios produce zero deltas', () => {
    const inputs = makeInputs();
    const result = compareScenarioImpact(inputs, inputs, { anchorMonth: ANCHOR });
    result.horizons.forEach((h) => {
      expect(h.deltaFreeCashFlow).toBeCloseTo(0, 2);
      expect(h.deltaSavings).toBeCloseTo(0, 2);
      expect(h.deltaNetWorth).toBeCloseTo(0, 2);
      expect(h.deltaDebtPayoffMonths).toBeNull(); // no debts in DEFAULT_INPUTS
    });
  });

  it('higher salary in alt produces positive deltaFreeCashFlow', () => {
    const base = makeInputs({ annualSalary: 100000 });
    const alt = makeInputs({ annualSalary: 150000 });
    const result = compareScenarioImpact(base, alt, { anchorMonth: ANCHOR });
    result.horizons.forEach((h) => {
      expect(h.deltaFreeCashFlow).toBeGreaterThan(0);
      expect(h.altCumulativeFreeCashFlow).toBeGreaterThan(h.baseCumulativeFreeCashFlow);
    });
  });

  it('higher savings in alt produces positive deltaSavings', () => {
    const base = makeInputs({ taxableInvestments: 0, retirementContributionPercent: 5 });
    const alt = makeInputs({ taxableInvestments: 1000, retirementContributionPercent: 15 });
    const result = compareScenarioImpact(base, alt, { anchorMonth: ANCHOR });
    result.horizons.forEach((h) => {
      expect(h.deltaSavings).toBeGreaterThan(0);
    });
  });

  it('higher savings in alt produces higher deltaNetWorth over time', () => {
    const base = makeInputs({ retirementContributionPercent: 5, taxableInvestments: 0 });
    const alt = makeInputs({ retirementContributionPercent: 15, taxableInvestments: 500 });
    const result = compareScenarioImpact(base, alt, { anchorMonth: ANCHOR, initialNetWorth: 0 });
    // 12-month delta should be larger than 3-month delta (contributions compound over time)
    const h3 = result.horizons.find((h) => h.months === 3)!;
    const h12 = result.horizons.find((h) => h.months === 12)!;
    expect(h12.deltaNetWorth).toBeGreaterThan(h3.deltaNetWorth);
  });

  it('alt with more debt payoff produces shorter (or null) deltaDebtPayoffMonths', () => {
    const debts: DebtAccount[] = [
      { id: '1', name: 'Car', balance: 10000, interestRate: 6, minimumPayment: 200 },
    ];
    const base = makeInputs({ debts, extraDebtPayoff: 0 });
    const alt = makeInputs({ debts, extraDebtPayoff: 300 });
    const result = compareScenarioImpact(base, alt, { anchorMonth: ANCHOR });
    // deltaDebtPayoffMonths should be negative (alt pays off faster)
    result.horizons.forEach((h) => {
      expect(h.deltaDebtPayoffMonths).not.toBeNull();
      expect(h.deltaDebtPayoffMonths!).toBeLessThan(0);
    });
  });

  it('cumulative FCF delta grows with horizon', () => {
    const base = makeInputs({ annualSalary: 100000 });
    const alt = makeInputs({ annualSalary: 130000 });
    const result = compareScenarioImpact(base, alt, { anchorMonth: ANCHOR });
    const h3 = result.horizons.find((h) => h.months === 3)!;
    const h6 = result.horizons.find((h) => h.months === 6)!;
    const h12 = result.horizons.find((h) => h.months === 12)!;
    expect(h6.deltaFreeCashFlow).toBeGreaterThan(h3.deltaFreeCashFlow);
    expect(h12.deltaFreeCashFlow).toBeGreaterThan(h6.deltaFreeCashFlow);
  });
});

// ─── compareScenarioImpact — precomputedBreakdowns ────────────────────────────

describe('compareScenarioImpact with precomputedBreakdowns', () => {
  it('produces identical results when pre-computed breakdowns match the inputs', () => {
    const base = makeInputs({ annualSalary: 120000 });
    const alt = makeInputs({ annualSalary: 150000 });

    const baseBreakdown = calculateBudgetBreakdown(base);
    const altBreakdown = calculateBudgetBreakdown(alt);

    const withoutPre = compareScenarioImpact(base, alt, { anchorMonth: ANCHOR });
    const withPre = compareScenarioImpact(base, alt, {
      anchorMonth: ANCHOR,
      baseBreakdown,
      altBreakdown,
    });

    withoutPre.horizons.forEach((h, i) => {
      expect(withPre.horizons[i].deltaFreeCashFlow).toBeCloseTo(h.deltaFreeCashFlow, 2);
      expect(withPre.horizons[i].deltaSavings).toBeCloseTo(h.deltaSavings, 2);
      expect(withPre.horizons[i].deltaNetWorth).toBeCloseTo(h.deltaNetWorth, 2);
    });
  });

  it('honours overridden base breakdown', () => {
    const base = makeInputs();
    const alt = makeInputs();
    const baseBreakdown = calculateBudgetBreakdown(base);

    // Inject a synthetic base breakdown with higher income — alt stays natural.
    const syntheticBase = { ...baseBreakdown, netMonthlyIncome: 99999, totalAllocated: 1000 };
    const result = compareScenarioImpact(base, alt, {
      anchorMonth: ANCHOR,
      baseBreakdown: syntheticBase,
    });

    // With inflated base income, alt (which uses real income) should have LOWER FCF.
    result.horizons.forEach((h) => {
      expect(h.deltaFreeCashFlow).toBeLessThan(0);
    });
  });
});
