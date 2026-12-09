// Core budget types for DynamicBudget

export type FilingStatus = 'single' | 'married_jointly' | 'head_of_household';

export type StateOfResidence =
  | 'AL' | 'AK' | 'AZ' | 'AR' | 'CA' | 'CO' | 'CT' | 'DE' | 'DC'
  | 'FL' | 'GA' | 'HI' | 'ID' | 'IL' | 'IN' | 'IA' | 'KS' | 'KY'
  | 'LA' | 'ME' | 'MD' | 'MA' | 'MI' | 'MN' | 'MS' | 'MO' | 'MT'
  | 'NE' | 'NV' | 'NH' | 'NJ' | 'NM' | 'NY' | 'NC' | 'ND' | 'OH'
  | 'OK' | 'OR' | 'PA' | 'RI' | 'SC' | 'SD' | 'TN' | 'TX' | 'UT'
  | 'VT' | 'VA' | 'WA' | 'WV' | 'WI' | 'WY'
  | 'no_state_tax';

export type CarSituation = 'owned_outright' | 'car_loan' | 'car_lease' | 'no_car';

export type BudgetCategory =
  | 'income'
  | 'taxes'
  | 'housing'
  | 'utilities'
  | 'transportation'
  | 'pets'
  | 'groceries'
  | 'health'
  | 'retirement'
  | 'savings'
  | 'investing'
  | 'debt'
  | 'lifestyle'
  | 'buffer';

export type RebalanceStrategy =
  | 'reduce_lifestyle_first'
  | 'reduce_investments_first'
  | 'reduce_house_fund_first'
  | 'reduce_flexible_proportionally'
  | 'reduce_non_required_proportionally'
  | 'five_bucket_rule'
  | 'recommendations_only';

export type SurplusAllocation =
  | 'house_fund'
  | 'emergency_fund'
  | 'taxable_investments'
  | 'lifestyle'
  | 'debt_payoff'
  | 'evenly_unlocked_savings'
  | 'leave_as_buffer';

export type BudgetMode = 'manual' | 'auto';
export type HousingMode = 'renter' | 'homeowner';
export type PayFrequency = 'weekly' | 'biweekly' | 'semimonthly' | 'monthly';
export type BonusTaxMode = 'blended_annual' | 'lump_sum_withholding';

export type IRAType = 'traditional' | 'roth';
export type LongTermGoalCategory =
  | 'house'
  | 'vacation'
  | 'retirement'
  | 'kids'
  | 'major_purchase'
  | 'custom';

export type DebtPayoffStrategy = 'avalanche' | 'snowball';
export type AnnualExpenseCategory =
  | 'insurance'
  | 'travel'
  | 'home'
  | 'car'
  | 'medical'
  | 'pets'
  | 'holidays'
  | 'subscriptions'
  | 'taxes_fees'
  | 'custom';

export type ReceiptCategory =
  | 'groceries'
  | 'food'
  | 'transportation'
  | 'health'
  | 'utilities'
  | 'pets'
  | 'travel'
  | 'subscriptions'
  | 'home'
  | 'other';

export interface ReceiptFieldCandidate<T = string | number> {
  value: T;
  confidence: number;
  source: string;
}

export type ReceiptReviewField = 'merchant' | 'date' | 'total' | 'tax' | 'category';

export interface ReceiptReviewEdits {
  merchant?: string;
  date?: string | null;
  total?: number | null;
  tax?: number | null;
  category?: ReceiptCategory;
}

export type ReceiptDuplicateAction = 'review' | 'merge' | 'ignore';

export interface ReceiptDuplicateRisk {
  merchant: boolean;
  date: boolean;
  amount: boolean;
  score: number;
  isDuplicate?: boolean;
  action?: ReceiptDuplicateAction;
}

export interface ReceiptExtractionResult {
  merchant: ReceiptFieldCandidate<string>;
  date: ReceiptFieldCandidate<string> | null;
  total: ReceiptFieldCandidate<number> | null;
  tax: ReceiptFieldCandidate<number> | null;
  category: ReceiptFieldCandidate<ReceiptCategory>;
  duplicateRisk: ReceiptDuplicateRisk;
  needsReview: boolean;
  rawText: string;
  normalizedText: string;
  source: 'ocr';
}

export interface ReceiptReviewState extends ReceiptExtractionResult {
  confirmed: boolean;
  reviewedAt: string | null;
  changedFields: ReceiptReviewField[];
  receiptId?: string;
  ingestedAt?: string | null;
}

export interface DebtAccount {
  id: string;
  name: string;
  balance: number;
  interestRate: number; // annual percentage rate
  minimumPayment: number;
}

export interface AnnualExpense {
  id: string;
  name: string;
  category: AnnualExpenseCategory;
  annualAmount: number;
  currentSaved: number;
  dueMonth: number; // 1-12
  isEssential: boolean;
}

export interface LongTermSavingsGoal {
  id: string;
  name: string;
  category: LongTermGoalCategory;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM, or empty string for no deadline
}

export interface LongTermGoalProjection {
  id: string;
  name: string;
  category: LongTermGoalCategory;
  targetAmount: number;
  currentAmount: number;
  remainingAmount: number;
  targetDate: string;
  monthsRemaining: number | null;
  /** Months to reach target at the current monthly funding rate (null if already funded or no funding) */
  monthsAtCurrentRate: number | null;
  requiredMonthlySavings: number;
  currentMonthlyFunding: number;
  progress: number;
  isOnTrack: boolean;
  fundingSourceLabel: string;
  status: 'funded' | 'on_track' | 'behind' | 'no_deadline' | 'past_due';
}

export interface FinancialLiteracyInsight {
  id: string;
  priority: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
}

export interface AnnualExpensePlan {
  id: string;
  name: string;
  category: AnnualExpenseCategory;
  annualAmount: number;
  currentSaved: number;
  dueMonth: number;
  monthsUntilDue: number;
  remainingAmount: number;
  recommendedMonthlyContribution: number;
  annualizedMonthlyContribution: number;
  fundedRatio: number;
  isEssential: boolean;
  isFullyFunded: boolean;
  isDueSoon: boolean;
}

export interface DecisionSupportSummary {
  id: string;
  title: string;
  priority: 'high' | 'medium' | 'low';
  summary: string;
  detail: string;
}

export interface TaxBreakdown {
  /** Annual gross salary */
  grossAnnual: number;
  /** Monthly gross income */
  grossMonthly: number;
  /** Annual federal income tax estimate */
  federalAnnual: number;
  /** Monthly federal income tax */
  federalMonthly: number;
  /** Annual state income tax estimate */
  stateAnnual: number;
  /** Monthly state income tax */
  stateMonthly: number;
  /** Annual payroll taxes (SS + Medicare) */
  payrollAnnual: number;
  /** Monthly payroll taxes */
  payrollMonthly: number;
  /** Total annual taxes */
  totalTaxAnnual: number;
  /** Total monthly taxes */
  totalTaxMonthly: number;
  /** Effective total tax rate */
  effectiveTaxRate: number;
  /** Annual supplemental income (bonus + commission + ESPP + RSU; plus partner bonus in dual-income mode) */
  supplementalIncomeAnnual: number;
}

export interface RetirementBreakdown {
  /** Monthly 401(k) employee contribution */
  monthly401k: number;
  /** Annual 401(k) employee contribution */
  annual401k: number;
  /** Type of 401k: traditional (pre-tax) or roth (after-tax) */
  is401kRoth: boolean;
  /** Whether contribution maxes out the 401(k) */
  isMaxing401k: boolean;
  /** Monthly 401k catch-up contribution (age 50+) */
  monthly401kCatchUp: number;
  /** Annual 401k catch-up contribution (age 50+) */
  annual401kCatchUp: number;
  /** Monthly employer match */
  monthlyEmployerMatch: number;
  /** Annual employer match */
  annualEmployerMatch: number;
  /** Capped employer match amount (actual cap applied) */
  monthlyEmployerMatchCapped: number;
  /** Annual capped employer match */
  annualEmployerMatchCapped: number;
  /** Monthly IRA contribution */
  monthlyIRA: number;
  /** Annual IRA contribution */
  annualIRA: number;
  /** Type of IRA: traditional (pre-tax) or roth (after-tax) */
  iraType: IRAType;
  /** Whether IRA contribution maxes out the limit */
  isMaxingIRA: boolean;
  /** Monthly IRA catch-up contribution (age 50+) */
  monthlyIRACatchUp: number;
  /** Annual IRA catch-up contribution (age 50+) */
  annualIRACatchUp: number;
  /** Monthly HSA contribution (if eligible) */
  monthlyHSA: number;
  /** Annual HSA contribution (if eligible) */
  annualHSA: number;
  /** Whether HSA contribution maxes out the limit */
  isMaxingHSA: boolean;
  /** Total monthly retirement savings (employee only, excludes Roth IRA and Roth 401k) */
  totalMonthlyEmployee: number;
  /** Total annual retirement savings (employee only, excludes Roth IRA and Roth 401k) */
  totalAnnualEmployee: number;
  /** Retirement savings rate as % of gross */
  retirementSavingsRate: number;
  /** Whether saving at least 15% for retirement */
  isSaving15Percent: boolean;
}

export interface BudgetInputs {
  // Income
  annualSalary: number;
  state: StateOfResidence;
  filingStatus: FilingStatus;
  retirementContributionPercent: number;
  is401kRoth: boolean; // Whether 401k is Roth (after-tax) vs Traditional (pre-tax)
  maxOut401k: boolean;
  employerMatchPercent: number;
  employerMatchCapPercent: number; // Cap on employer match (default 100%)
  userAge: number; // User's current age (0 = not specified; 50+ eligible for catch-up)
  bonusIncome: number;
  annualCommissionIncome: number;
  bonusTaxMode: BonusTaxMode;
  esppIncome: number;
  rsuVestingIncome: number;
  otherMonthlyIncome: number;
  /** Monthly income variability as a percentage (0 = stable salary, 20 = ±20% swings). Used for P25/P50/P75 scenario analysis. */
  incomeVariabilityPercent: number;

  // Housing
  housingMode: HousingMode;
  rent: number;
  petRent: number;
  rentersInsurance: number;
  mortgagePayment: number;
  propertyTax: number;
  homeInsurance: number;
  homeMaintenanceReserve: number;
  parkingFee: number;
  hoaFee: number;

  // Utilities
  electric: number;
  gas: number;
  water: number;
  trash: number;
  internet: number;
  phone: number;

  // Transportation
  carSituation: CarSituation;
  carPayment: number;
  fuel: number;
  carInsurance: number;
  carMaintenance: number;
  carParking: number;
  tolls: number;
  rideShareTransit: number;

  // Pets
  petsEnabled: boolean;
  numberOfPets: number;
  petFood: number;
  vetMedications: number;
  petInsurance: number;
  groomingSupplies: number;
  dogDaycare: number;
  boardingSitter: number;
  emergencyPetFund: number;

  // Food & household
  groceries: number;
  householdBasics: number;
  diningOut: number;

  // Health
  healthInsurance: number;
  dentalInsurance: number;
  visionInsurance: number;
  lifeInsurance: number;
  prescriptions: number;
  gymFitness: number;
  therapyWellness: number;

  // Savings & investing
  emergencyFundContribution: number;
  emergencyFundTarget: number;
  houseDownPaymentContribution: number;
  houseDownPaymentTarget: number;
  taxableInvestments: number;
  iraContribution: number;
  iraType: IRAType; // 'traditional' or 'roth'
  maxOutIRA: boolean; // Checkbox to maximize IRA contribution
  hsaContribution: number; // HSA contribution (if eligible)
  hsaEligible: boolean; // Is user eligible for HSA?
  maxOutHSA: boolean; // Checkbox to maximize HSA contribution
  extraDebtPayoff: number;
  debtPayoffStrategy: DebtPayoffStrategy;
  debts: DebtAccount[];
  generalCashSavings: number;
  
  // Savings mode: percentage vs. fixed amounts
  isSavingsByPercentage: boolean;
  savingsPercentOfNetIncome: number; // e.g., 30 for 30% of net income
  annualExpenses: AnnualExpense[];
  longTermGoals: LongTermSavingsGoal[];

  // Lifestyle
  funEntertainment: number;
  travel: number;
  clothes: number;
  subscriptions: number;
  personalSpending: number;
  gifts: number;
  miscBuffer: number;

  // Lock states (keyed by field id)
  lockedFields: Record<string, boolean>;

  // App mode
  budgetMode: BudgetMode;
  rebalanceStrategy: RebalanceStrategy;
  surplusAllocation: SurplusAllocation;
  payFrequency: PayFrequency;

  // Partner / dual-income mode (E5-T7)
  // Enabled when filingStatus === 'married_jointly' and the user opts in.
  partnerEnabled: boolean;
  partnerAnnualSalary: number;
  partnerBonusIncome: number;
  partnerRetirementContributionPercent: number;
  partnerIs401kRoth: boolean;
  partnerMaxOut401k: boolean;
  partnerEmployerMatchPercent: number;
  partnerEmployerMatchCapPercent: number;
  partnerAge: number;

  // Spending history for trend tracking
  spendingHistory?: SpendingHistory;
  incomeHistory?: IncomeHistory;
}

export interface BudgetBreakdown {
  // Income
  grossMonthly: number;
  netMonthlyIncome: number;

  // Tax breakdown
  taxes: TaxBreakdown;

  // Retirement
  retirement: RetirementBreakdown;

  // Expense totals
  totalHousing: number;
  totalUtilities: number;
  totalTransportation: number;
  totalPets: number;
  totalGroceriesFood: number;
  totalHealth: number;
  totalLifestyle: number;

  // Savings totals
  totalSavings: number;
  totalInvestments: number;
  totalDebtPayoff: number;
  totalSinkingFunds: number;
  totalAnnualRecurringExpenses: number;
  calculatedSavingsFromPercentage: number; // Monthly savings when isSavingsByPercentage is enabled
  effectiveEmergencyFundContribution: number;
  effectiveHouseDownPaymentContribution: number;
  monthlyRothIRA: number; // Roth IRA (after-tax contribution)
  monthlyHSA: number; // HSA (pre-tax contribution)

  // Summary totals
  totalFixedExpenses: number;
  totalVariableExpenses: number;
  totalAllocated: number;

  // Buffer
  remainingMonthlyBuffer: number;

  // Annual projections
  annualHouseFund: number;
  annualTaxableInvestments: number;
  totalAnnualSavingsIncludingRetirement: number;

  // Rates
  savingsRateGross: number;
  savingsRateNet: number;
  primaryHousingPaymentAsPercentGross: number;
  primaryHousingPaymentAsPercentTakeHome: number;
  petCostsAsPercentTakeHome: number;
  carCostsAsPercentTakeHome: number;

  // Emergency fund
  essentialExpensesMonthly: number;
  emergencyFundTargetCalculated: number;

  // Status
  isOverBudget: boolean;
  surplus: number;
  deficit: number;

  // Partner / dual-income breakdown (only populated when partnerEnabled === true, filing status
  // is married_jointly, and partnerAnnualSalary > 0 or partnerBonusIncome > 0 — i.e., when
  // dual-income is fully active)
  partnerGrossMonthly: number;
  partnerNetMonthly: number;
  partnerRetirement: RetirementBreakdown | null;
  householdGrossMonthly: number;
  householdNetMonthly: number;
  /** True when partner income is active and influencing the household tax/income calculation. */
  isDualIncome: boolean;
}

export type RecommendationSeverity = 'warning' | 'info' | 'success';
export type DecisionPolicyProfile = 'conservative' | 'balanced' | 'aggressive';

export interface Recommendation {
  id: string;
  severity: RecommendationSeverity;
  message: string;
  detail?: string;
  score?: number;
  trace?: DecisionTrace;
  /** Annual dollar impact if this recommendation is acted on (positive = money freed up). */
  impact12Mo?: number;
}

export interface DecisionTrace {
  id?: string;
  profile: DecisionPolicyProfile;
  version: string;
  normalizedInputs: unknown;
  assumptions: readonly string[];
  confidenceRange: readonly [number, number];
  judgmentScore: number;
  expectedValue: number;
  jevScore: number;
  scoreBreakdown: Array<{ id: string; score: number }>;
  totalScore: number;
  rationale: string;
}

export interface ScenarioRankingDimensionBreakdown {
  housing: number;
  emergencyFund: number;
  debt: number;
  retirement: number;
  flexibility: number;
}

export interface ScenarioRankingEntry<T extends { id: string } = { id: string }> {
  id: string;
  name?: string;
  description?: string;
  severity?: RecommendationSeverity;
  score?: number;
  weightedTotal: number;
  rank: number;
  dimensionBreakdown: ScenarioRankingDimensionBreakdown;
  item: T;
}

export type HealthScoreLabel = 'Excellent' | 'Strong' | 'Workable' | 'Tight' | 'Risky';

export interface BudgetHealthScore {
  score: number;
  label: HealthScoreLabel;
  breakdown: {
    housingAffordability: number;
    retirementRate: number;
    emergencyFundContrib: number;
    houseFundContrib: number;
    monthlyBuffer: number;
    debtCarBurden: number;
    petCostBurden: number;
    totalSavingsRate: number;
  };
}

export interface RebalanceChange {
  fieldId: string;
  label: string;
  oldValue: number;
  newValue: number;
  delta: number;
}

export interface RebalanceResult {
  updatedInputs: BudgetInputs;
  changes: RebalanceChange[];
  newBuffer: number;
  success: boolean;
  message: string;
}

export interface ScenarioPreset {
  id: string;
  name: string;
  description: string;
  inputs: Partial<BudgetInputs>;
}

export interface ExpenseCategory {
  id: string;
  label: string;
  category: BudgetCategory;
  fields: Array<{ key: keyof BudgetInputs; label: string }>;
}

export type TrackableCategory =
  | 'dining_out'
  | 'gasoline'
  | 'electricity'
  | 'water'
  | 'online_shopping'
  | 'groceries'
  | 'subscriptions'
  | 'gas_utility'
  | 'internet'
  | 'phone'
  | 'other';

export interface SpendingEntry {
  id: string;
  date: string; // ISO date format: YYYY-MM-DD
  category: TrackableCategory;
  amount: number;
  note?: string;
  createdAt: string; // ISO timestamp
  source?: 'manual' | 'receipt';
  receiptId?: string;
  ingestTimestamp?: string;
}

export interface CategoryMetrics {
  category: TrackableCategory;
  label: string;
  entries: SpendingEntry[];
  totalSpent: number;
  averageMonthly: number;
  currentMonthSpent: number;
  budgetedMonthly: number;
  variance: number; // Actual - Budgeted
  trend: 'up' | 'down' | 'stable'; // Based on monthly trend
  trendPercent: number; // % change from previous month
  forecastNextMonth: number;
}

export interface SpendingHistory {
  entries: SpendingEntry[];
  lastUpdated: string; // ISO timestamp
  version: number;
}

export interface IncomeEntry {
  id: string;
  month: string; // YYYY-MM
  basePay: number;
  commission: number;
  totalPay: number;
  note?: string;
  createdAt?: string; // ISO timestamp; optional for legacy/imported data
}

export interface IncomeHistory {
  entries: IncomeEntry[];
  lastUpdated: string; // ISO timestamp
  version: number;
}

// ─── Named Budget Slots (E2-T3) ───────────────────────────────────────────────

/** A user-saved snapshot of BudgetInputs with a custom name. */
export interface NamedBudget {
  id: string;
  name: string;
  note?: string;
  inputs: BudgetInputs;
  createdAt: string; // ISO timestamp
}

// ─── Custom Scenario Presets (E2-T4) ─────────────────────────────────────────

/** A user-created preset that extends the built-in preset list. */
export interface CustomPreset {
  id: string;
  name: string;
  description: string;
  inputs: Partial<BudgetInputs>;
  createdAt: string; // ISO timestamp
}

// ─── Pro Forma Financial Engine (E14) ────────────────────────────────────────

/** A one-time income or expense event layered onto a specific forecast month. */
export interface ProFormaOneTimeEvent {
  /** 0 = anchor month, 1 = one month later, etc. */
  monthOffset: number;
  amount: number;
  type: 'income' | 'expense';
  label: string;
}

/** Actuals entry for a specific month — reconciles forecast against reality. */
export interface ProFormaActualsEntry {
  /** YYYY-MM */
  month: string;
  actualIncome?: number;
  actualExpenses?: number;
}

/** Options for building a rolling pro forma forecast. */
export interface ProFormaForecastOptions {
  /** Number of months to project. Default: 12. */
  forecastMonths?: number;
  /** Starting month in YYYY-MM format. Defaults to current calendar month. */
  anchorMonth?: string;
  /** Annual income growth rate, e.g. 0.05 for 5%. Default: 0. */
  annualIncomeGrowthRate?: number;
  /** Annual expense growth rate, e.g. 0.03 for 3% inflation. Default: 0. */
  annualExpenseGrowthRate?: number;
  /** One-time events (bonuses, large purchases, etc.) layered onto the forecast. */
  oneTimeEvents?: ProFormaOneTimeEvent[];
  /** Monthly actuals used to reconcile and compute variance. */
  actuals?: ProFormaActualsEntry[];
}

/** One row in the rolling pro forma forecast — one calendar month. */
export interface ProFormaMonthlyProjection {
  /** YYYY-MM */
  month: string;
  projectedIncome: number;
  projectedExpenses: number;
  /** projectedIncome − projectedExpenses */
  projectedFreeCashFlow: number;
  /** null when no actuals have been entered for this month */
  actualIncome: number | null;
  actualExpenses: number | null;
  /** actualIncome − actualExpenses; null when actuals are incomplete */
  actualFreeCashFlow: number | null;
  /**
   * Real-dollar impact of divergence: actualFreeCashFlow − projectedFreeCashFlow.
   * Zero when actuals are unavailable (future months).
   */
  varianceImpact: number;
  cumulativeProjectedFreeCashFlow: number;
  /** Running total of all variance impacts to date. */
  cumulativeVarianceImpact: number;
}

/** High-level financial impact summary across the full forecast horizon. */
export interface ProFormaImpactSummary {
  months: number;
  totalProjectedFreeCashFlow: number;
  /** Net dollar gain/loss versus plan from all actuals so far. */
  totalVarianceImpact: number;
  /** Projected free cash flow in the last month (run rate). */
  endingProjectedRunRate: number;
  /** Actual FCF in the last month if actuals exist; null otherwise. */
  endingActualRunRate: number | null;
  /** Count of projected months where FCF < 0. */
  deficitMonthsProjected: number;
  /** Count of actual months where FCF < 0. */
  deficitMonthsActual: number;
  /**
   * Month index (0-based) at which cumulative projected FCF first turns negative.
   * null when it stays positive throughout the forecast.
   */
  projectedRunwayMonths: number | null;
}

// ─── Pro Forma Statements (E14-T5) ───────────────────────────────────────────

export type CashFlowCategory =
  | 'inflow'
  | 'outflow_fixed'
  | 'outflow_variable'
  | 'investing'
  | 'financing';

export interface CashFlowStatementRow {
  label: string;
  category: CashFlowCategory;
  monthlyAmount: number;
  /** Amount as a percentage of total inflows, one decimal place. */
  percentOfIncome: number;
}

export interface CashFlowStatement {
  /** YYYY-MM */
  month: string;
  rows: CashFlowStatementRow[];
  totalInflows: number;
  totalOutflowsFixed: number;
  totalOutflowsVariable: number;
  totalInvesting: number;
  totalFinancing: number;
  /**
   * Net free cash flow: totalInflows − all outflow categories.
   * Equals BudgetBreakdown.remainingMonthlyBuffer.
   */
  netCashFlow: number;
}

export interface NetWorthBridgeOptions {
  /** Number of months to project. Default: 12. */
  months?: number;
  /** Starting month in YYYY-MM format. Defaults to current calendar month. */
  anchorMonth?: string;
  /** Starting net worth in dollars. Default: 0. */
  initialNetWorth?: number;
  /** Annual blended portfolio growth rate. Default: 0.07 (7%). */
  annualGrowthRate?: number;
}

export interface NetWorthBridgePoint {
  /** YYYY-MM */
  month: string;
  startingNetWorth: number;
  /** New dollars contributed this month (all savings vehicles). */
  monthlyContributions: number;
  /** Investment growth on existing balance this month. */
  investmentGrowth: number;
  endingNetWorth: number;
  /** Running total of all new contributions since anchor month. */
  cumulativeContributions: number;
}

// ─── Scenario Impact Comparator (E14-T6) ─────────────────────────────────────

export interface ScenarioImpactOptions {
  baseLabel?: string;
  altLabel?: string;
  anchorMonth?: string;
  initialNetWorth?: number;
  annualGrowthRate?: number;
  /** Pre-computed breakdown for the base scenario — avoids a redundant calculateBudgetBreakdown call. */
  baseBreakdown?: BudgetBreakdown;
  /** Pre-computed breakdown for the alt scenario — avoids a redundant calculateBudgetBreakdown call. */
  altBreakdown?: BudgetBreakdown;
}

export interface ScenarioImpactHorizon {
  /** Checkpoint: 3, 6, or 12. */
  months: number;
  baseCumulativeFreeCashFlow: number;
  altCumulativeFreeCashFlow: number;
  /** alt − base; positive means alt scenario generates more FCF. */
  deltaFreeCashFlow: number;
  baseCumulativeSavings: number;
  altCumulativeSavings: number;
  /** alt − base cumulative savings. */
  deltaSavings: number;
  baseDebtPayoffMonths: number | null;
  altDebtPayoffMonths: number | null;
  /** alt − base; negative means alt pays off debt faster. */
  deltaDebtPayoffMonths: number | null;
  baseProjectedNetWorth: number;
  altProjectedNetWorth: number;
  /** alt − base net worth at this horizon. */
  deltaNetWorth: number;
}

export interface ScenarioImpactComparison {
  baseLabel: string;
  altLabel: string;
  /** Snapshots at 3, 6, and 12 months. */
  horizons: ScenarioImpactHorizon[];
}

// ─── Pro Forma Persistence (E14 enhancements) ─────────────────────────────────

/**
 * Persisted pro forma state — stored separately from BudgetInputs so that
 * real-world actuals and forecast settings survive page refresh without
 * polluting the budget snapshot used for scenario comparison.
 */
export interface ProFormaState {
  actuals: ProFormaActualsEntry[];
  oneTimeEvents: ProFormaOneTimeEvent[];
  incomeGrowthRate: number;
  expenseGrowthRate: number;
  version: number;
}

// ─── Auth (E8-T2) ─────────────────────────────────────────────────────────────

/**
 * Authenticated user session stored in localStorage.
 *
 * Security note: access tokens stored in localStorage are readable by any
 * same-origin JS. For the static self-hosted model this is an accepted
 * tradeoff — same risk as localStorage budgets. Use scoped tokens (gist +
 * read:user only) and prefer short-lived tokens where available.
 */
export interface AuthUser {
  provider: 'github';
  userId: string;
  /** GitHub @username */
  username: string;
  displayName: string;
  avatarUrl: string | null;
  /** OAuth access token with gist + read:user scopes. */
  token: string;
  signedInAt: string; // ISO timestamp
}
