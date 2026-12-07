/**
 * Default budget scenarios / presets for DynamicBudget.
 */

import type { BudgetInputs, ScenarioPreset } from '@/types/budget';

export const DEFAULT_INPUTS: BudgetInputs = {
  // Income
  annualSalary: 190000,
  state: 'CA',
  filingStatus: 'single',
  retirementContributionPercent: 15,
  is401kRoth: false,
  maxOut401k: false,
  employerMatchPercent: 3,
  employerMatchCapPercent: 100,
  userAge: 0,
  bonusIncome: 0,
  annualCommissionIncome: 0,
  bonusTaxMode: 'blended_annual',
  esppIncome: 0,
  rsuVestingIncome: 0,
  otherMonthlyIncome: 0,
  incomeVariabilityPercent: 0,

  // Partner / dual-income (E5-T7)
  partnerEnabled: false,
  partnerAnnualSalary: 0,
  partnerBonusIncome: 0,
  partnerRetirementContributionPercent: 0,
  partnerIs401kRoth: false,
  partnerMaxOut401k: false,
  partnerEmployerMatchPercent: 0,
  partnerEmployerMatchCapPercent: 100,
  partnerAge: 0,

  // Housing
  housingMode: 'renter',
  rent: 3000,
  petRent: 75,
  rentersInsurance: 20,
  mortgagePayment: 0,
  propertyTax: 0,
  homeInsurance: 0,
  homeMaintenanceReserve: 0,
  parkingFee: 100,
  hoaFee: 0,

  // Utilities
  electric: 80,
  gas: 30,
  water: 40,
  trash: 20,
  internet: 80,
  phone: 90,

  // Transportation (owns car outright)
  carSituation: 'owned_outright',
  carPayment: 0,
  fuel: 180,
  carInsurance: 160,
  carMaintenance: 100,
  carParking: 0,
  tolls: 20,
  rideShareTransit: 30,

  // Pets
  petsEnabled: true,
  numberOfPets: 1,
  petFood: 120,
  vetMedications: 80,
  petInsurance: 60,
  groomingSupplies: 50,
  dogDaycare: 400,
  boardingSitter: 100,
  emergencyPetFund: 50,

  // Food & household
  groceries: 600,
  householdBasics: 150,
  diningOut: 300,

  // Health
  healthInsurance: 150,
  dentalInsurance: 0,
  visionInsurance: 0,
  lifeInsurance: 0,
  prescriptions: 30,
  gymFitness: 50,
  therapyWellness: 0,

  // Savings & investing
  emergencyFundContribution: 500,
  emergencyFundTarget: 0,
  houseDownPaymentContribution: 1700,
  houseDownPaymentTarget: 200000,
  taxableInvestments: 500,
  iraContribution: 0,
  iraType: 'traditional',
  maxOutIRA: false,
  hsaContribution: 0,
  hsaEligible: false,
  maxOutHSA: false,
  extraDebtPayoff: 0,
  debtPayoffStrategy: 'avalanche',
  debts: [],
  generalCashSavings: 0,
  isSavingsByPercentage: false,
  savingsPercentOfNetIncome: 30,
  annualExpenses: [],
  longTermGoals: [
    {
      id: 'goal-house',
      name: 'House',
      category: 'house',
      targetAmount: 200000,
      currentAmount: 25000,
      targetDate: '2030-12',
    },
    {
      id: 'goal-vacation',
      name: 'Vacation',
      category: 'vacation',
      targetAmount: 6000,
      currentAmount: 500,
      targetDate: '2028-06',
    },
    {
      id: 'goal-retirement',
      name: 'Retirement',
      category: 'retirement',
      targetAmount: 1500000,
      currentAmount: 120000,
      targetDate: '2055-01',
    },
    {
      id: 'goal-kids',
      name: 'Kids',
      category: 'kids',
      targetAmount: 50000,
      currentAmount: 0,
      targetDate: '2035-01',
    },
    {
      id: 'goal-major-purchase',
      name: 'Major Purchase',
      category: 'major_purchase',
      targetAmount: 15000,
      currentAmount: 0,
      targetDate: '2029-06',
    },
  ],

  // Lifestyle
  funEntertainment: 300,
  travel: 200,
  clothes: 100,
  subscriptions: 50,
  personalSpending: 300,
  gifts: 50,
  miscBuffer: 100,

  // App state
  lockedFields: {},
  budgetMode: 'manual',
  rebalanceStrategy: 'reduce_lifestyle_first',
  surplusAllocation: 'house_fund',
  payFrequency: 'semimonthly',
  spendingHistory: { entries: [], lastUpdated: '', version: 1 },
  incomeHistory: { entries: [], lastUpdated: '', version: 1 },
};

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'aggressive_saver',
    name: 'Saver Mode',
    description: 'Savings-forward profile with strong retirement and investment contributions.',
    inputs: {
      annualSalary: 210000,
      state: 'TX',
      filingStatus: 'single',
      retirementContributionPercent: 15,
      maxOut401k: true,
      rent: 2600,
      petsEnabled: true,
      dogDaycare: 250,
      carSituation: 'owned_outright',
      carPayment: 0,
      houseDownPaymentContribution: 2400,
      taxableInvestments: 800,
    },
  },
  {
    id: 'living_with_parents',
    name: 'Parents Mode',
    description: 'Low-housing-cost profile focused on accelerated savings.',
    inputs: {
      annualSalary: 120000,
      state: 'TX',
      filingStatus: 'single',
      retirementContributionPercent: 15,
      maxOut401k: false,
      rent: 0,
      petsEnabled: true,
      dogDaycare: 200,
      carSituation: 'owned_outright',
      carPayment: 0,
      houseDownPaymentContribution: 3000,
      taxableInvestments: 500,
      generalCashSavings: 1000,
    },
  },
  {
    id: 'balanced_paycheck',
    name: 'Balanced Paycheck',
    description:
      '55/5/10/15/15 framework — essentials ≤ 55%, 5% fun, 10% debt/emergency, 15% short-term goals, 15% long-term investing. Auto Balance enforces the split for your income.',
    inputs: {
      budgetMode: 'auto',
      rebalanceStrategy: 'five_bucket_rule',
    },
  },
];

/**
 * Merge a partial scenario preset into the default inputs.
 */
export function applyScenarioPreset(
  preset: Partial<BudgetInputs>
): BudgetInputs {
  return {
    ...DEFAULT_INPUTS,
    ...preset,
    lockedFields: {},
  };
}
