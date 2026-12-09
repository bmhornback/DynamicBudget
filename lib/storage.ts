import type { BudgetInputs, NamedBudget, CustomPreset, PayFrequency, ProFormaMonthlyProjection, ProFormaState, AuthUser } from '@/types/budget';
import { initializeSpendingHistory } from './spendingTrends';
import { initializeIncomeHistory } from './incomeTrends';
import { DEFAULT_INPUTS } from './defaultScenarios';
import { calculateBudgetBreakdown } from './budgetCalculations';
import { calculateBudgetHealthScore } from './budgetHealthScore';
import { formatCurrency, formatPercent } from './formatters';
import { STATE_LABELS } from './taxCalculations';
import { ANNUAL_EXPENSE_MONTH_LABELS, calculateAnnualExpensePlan } from './annualExpenses';

const STORAGE_KEY = 'dynamicbudget_budget_inputs';
const NAMED_BUDGETS_KEY = 'dynamicbudget_named_budgets';
const CUSTOM_PRESETS_KEY = 'dynamicbudget_custom_presets';
const PRO_FORMA_STATE_KEY = 'dynamicbudget_proforma_state';
const AUTH_USER_KEY = 'dynamicbudget_auth_user';
export const SHARE_PARAM_KEY = 'b';
const STORAGE_VERSION = 1;
const PRO_FORMA_STATE_VERSION = 1;
export const SHARE_PAYLOAD_VERSION = 2;

export interface StorageScope {
  userId?: string;
}

export function getScopedStorageKey(baseKey: string, userId?: string): string {
  const normalizedUserId = userId?.trim();
  if (!normalizedUserId) {
    return baseKey;
  }

  return `${baseKey}__user_${encodeURIComponent(normalizedUserId)}`;
}

const VALID_PAY_FREQUENCIES = new Set<PayFrequency>(['weekly', 'biweekly', 'semimonthly', 'monthly']);

// Legacy keys used before the DynamicBudget rename — kept for one-time migration only
const LEGACY_STORAGE_KEY = 'movemath_budget_inputs';
const LEGACY_NAMED_BUDGETS_KEY = 'movemath_named_budgets';
const LEGACY_CUSTOM_PRESETS_KEY = 'movemath_custom_presets';

/**
 * Save budget inputs to localStorage
 */
export function saveBudgetInputs(inputs: BudgetInputs, scope: StorageScope = {}): void {
  if (typeof window === 'undefined') return;

  try {
    const storageKey = getScopedStorageKey(STORAGE_KEY, scope.userId);
    const data = {
      version: STORAGE_VERSION,
      inputs,
      timestamp: new Date().toISOString(),
    };
    localStorage.setItem(storageKey, JSON.stringify(data));
  } catch (error) {
    console.warn('Failed to save budget inputs:', error);
  }
}

/**
 * Load budget inputs from localStorage.
 * Falls back to the legacy movemath_* key on first run after the rename,
 * migrating the data to the new key automatically.
 */
export function loadBudgetInputs(scope: StorageScope = {}): BudgetInputs | null {
  if (typeof window === 'undefined') return null;

  try {
    const storageKey = getScopedStorageKey(STORAGE_KEY, scope.userId);
    let stored = localStorage.getItem(storageKey);

    if (stored === null && !scope.userId) {
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy !== null) {
        localStorage.setItem(storageKey, legacy);
        localStorage.removeItem(LEGACY_STORAGE_KEY);
        stored = legacy;
      }
    }

    if (stored === null || stored.trim() === '') return null;

    const data = JSON.parse(stored);

    if (data.version !== STORAGE_VERSION) {
      console.warn(
        `Storage version mismatch: expected ${STORAGE_VERSION}, got ${data.version}`
      );
      return null;
    }

    return normalizeBudgetInputs(data.inputs);
  } catch (error) {
    console.warn('Failed to load budget inputs:', error);
    return null;
  }
}

/**
 * Clear all stored data
 */
export function clearBudgetStorage(scope: StorageScope = {}): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.removeItem(getScopedStorageKey(STORAGE_KEY, scope.userId));
    localStorage.removeItem(getScopedStorageKey(NAMED_BUDGETS_KEY, scope.userId));
    localStorage.removeItem(getScopedStorageKey(CUSTOM_PRESETS_KEY, scope.userId));
    if (!scope.userId) {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      localStorage.removeItem(LEGACY_NAMED_BUDGETS_KEY);
      localStorage.removeItem(LEGACY_CUSTOM_PRESETS_KEY);
    }
  } catch (error) {
    console.warn('Failed to clear storage:', error);
  }
}

/**
 * Export budget data as JSON
 */
export function exportBudgetAsJSON(inputs: BudgetInputs): string {
  return JSON.stringify({
    version: STORAGE_VERSION,
    inputs,
    exportDate: new Date().toISOString(),
  }, null, 2);
}

/**
 * Generate a YYYY-MM-DD date string for filenames.
 */
export function todayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Export budget line items as a CSV string.
 * Includes both Monthly and Annual columns for every numeric field.
 * Covers all income, housing, utilities, transportation, pets, food, health,
 * savings & investing (with IRA/HSA/targets), retirement settings (401k %,
 * type, max-out, employer match), debts[], and longTermGoals[].
 */
export function exportBudgetAsCSV(inputs: BudgetInputs): string {
  const date = todayDateStr();

  // Helper to escape CSV values (RFC 4180 + spreadsheet formula injection prevention)
  const esc = (v: string | number): string => {
    const s = String(v);
    // Prefix formula-triggering characters to prevent CSV injection in spreadsheet apps
    const formulaChars = ['=', '+', '-', '@', '\t', '\r'];
    const needsFormulaEscape = formulaChars.some((c) => s.startsWith(c));
    const needsQuoting = needsFormulaEscape || s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r');
    const safe = needsFormulaEscape ? `'${s}` : s;
    return needsQuoting ? `"${safe.replace(/"/g, '""')}"` : safe;
  };

  const row = (label: string, monthly: number, annual?: number): string =>
    [esc(label), esc(monthly.toFixed(2)), esc((annual ?? monthly * 12).toFixed(2))].join(',');

  const section = (sectionTitle: string): string => `${esc(sectionTitle)},,`;

  const title = (label: string): string => [esc(label), '', ''].join(',');

  /** Blank separator row with consistent column count */
  const sep = ',,';

  const lines: string[] = [
    title(`DynamicBudget Export - ${date}`),
    sep,
    'Category,Monthly ($),Annual ($)',
    sep,
    section('INCOME'),
    row('Gross Income', inputs.annualSalary / 12, inputs.annualSalary),
    row('Bonus Income', inputs.bonusIncome / 12, inputs.bonusIncome),
    row('Commission Income', inputs.annualCommissionIncome / 12, inputs.annualCommissionIncome),
    row('ESPP Income', inputs.esppIncome / 12, inputs.esppIncome),
    row('RSU Vesting Income', inputs.rsuVestingIncome / 12, inputs.rsuVestingIncome),
    row('Other Monthly Income', inputs.otherMonthlyIncome, inputs.otherMonthlyIncome * 12),
    title(`  Bonus Tax Modeling: ${inputs.bonusTaxMode === 'lump_sum_withholding' ? 'Lump-sum withholding (federal 22%)' : 'Blended annual rate'}`),
    sep,
    section('HOUSING'),
  ];

  if (inputs.housingMode === 'homeowner') {
    lines.push(
      row('Mortgage Payment', inputs.mortgagePayment),
      row('Property Tax', inputs.propertyTax),
      row('Home Insurance', inputs.homeInsurance),
      row('Home Maintenance Reserve', inputs.homeMaintenanceReserve),
    );
  } else {
    lines.push(
      row('Rent', inputs.rent),
      row('Pet Rent', inputs.petRent),
      row('Renters Insurance', inputs.rentersInsurance),
    );
  }
  lines.push(
    row('Parking Fee', inputs.parkingFee),
    row('HOA Fee', inputs.hoaFee),
    sep,
    section('UTILITIES'),
    row('Electric', inputs.electric),
    row('Gas', inputs.gas),
    row('Water', inputs.water),
    row('Trash', inputs.trash),
    row('Internet', inputs.internet),
    row('Phone', inputs.phone),
    sep,
    section('TRANSPORTATION'),
    row('Car Payment', inputs.carPayment),
    row('Fuel', inputs.fuel),
    row('Car Insurance', inputs.carInsurance),
    row('Car Maintenance', inputs.carMaintenance),
    row('Car Parking', inputs.carParking),
    row('Tolls', inputs.tolls),
    row('Rideshare / Transit', inputs.rideShareTransit),
  );

  if (inputs.petsEnabled) {
    lines.push(
      sep,
      section('PETS'),
      row('Pet Food', inputs.petFood),
      row('Vet / Medications', inputs.vetMedications),
      row('Pet Insurance', inputs.petInsurance),
      row('Grooming / Supplies', inputs.groomingSupplies),
      row('Dog Daycare', inputs.dogDaycare),
      row('Boarding / Sitter', inputs.boardingSitter),
      row('Emergency Pet Fund', inputs.emergencyPetFund),
    );
  }

  lines.push(
    sep,
    section('FOOD & HOUSEHOLD'),
    row('Groceries', inputs.groceries),
    row('Household Basics', inputs.householdBasics),
    row('Dining Out', inputs.diningOut),
    sep,
    section('HEALTH, MEDICAL & INSURANCE'),
    row('Health Insurance', inputs.healthInsurance),
    row('Dental Insurance', inputs.dentalInsurance),
    row('Vision Insurance', inputs.visionInsurance),
    row('Life Insurance', inputs.lifeInsurance),
    row('Prescriptions', inputs.prescriptions),
    row('Gym / Fitness', inputs.gymFitness),
    row('Therapy / Wellness', inputs.therapyWellness),
    sep,
    section('SAVINGS & INVESTING'),
    row('Emergency Fund Contribution', inputs.emergencyFundContribution),
    row('Emergency Fund Target', inputs.emergencyFundTarget),
    row('House Down Payment / Home Equity', inputs.houseDownPaymentContribution),
    row('House Down Payment Target', inputs.houseDownPaymentTarget),
    row('Taxable Investments', inputs.taxableInvestments),
    row('IRA Contribution', inputs.iraContribution),
    title(`  IRA Type: ${inputs.iraType === 'traditional' ? 'Traditional (pre-tax)' : 'Roth (after-tax)'}`),
    title(`  Max Out IRA: ${inputs.maxOutIRA ? 'Yes' : 'No'}`),
    row('HSA Contribution', inputs.hsaContribution),
    title(`  Max Out HSA: ${inputs.maxOutHSA ? 'Yes' : 'No'}`),
    row('Extra Debt Payoff', inputs.extraDebtPayoff),
    row('General Cash Savings', inputs.generalCashSavings),
    sep,
    section('RETIREMENT SETTINGS'),
    title(`  401k Contribution: ${inputs.retirementContributionPercent}% of gross`),
    title(`  401k Type: ${inputs.is401kRoth ? 'Roth (after-tax)' : 'Traditional (pre-tax)'}`),
    title(`  Max Out 401k: ${inputs.maxOut401k ? 'Yes' : 'No'}`),
    title(`  Employer Match: ${inputs.employerMatchPercent}% (capped at ${inputs.employerMatchCapPercent}%)`),
  );

  if (inputs.debts.length > 0) {
    lines.push(sep, section('DEBTS'));
    for (const debt of inputs.debts) {
      lines.push(title(`  ${debt.name}`));
      lines.push([esc('  Balance'), esc(debt.balance.toFixed(2)), ''].join(','));
      lines.push([esc('  Interest Rate'), esc(debt.interestRate.toFixed(2) + '%'), ''].join(','));
      lines.push([esc('  Minimum Payment'), esc(debt.minimumPayment.toFixed(2)), esc((debt.minimumPayment * 12).toFixed(2))].join(','));
    }
  }

  if (inputs.longTermGoals.length > 0) {
    lines.push(sep, section('LONG-TERM GOALS'));
    for (const goal of inputs.longTermGoals) {
      lines.push(title(`  ${goal.name} (${goal.category})`));
      lines.push([esc('  Target Amount'), esc(goal.targetAmount.toFixed(2)), ''].join(','));
      lines.push([esc('  Current Amount'), esc(goal.currentAmount.toFixed(2)), ''].join(','));
      if (goal.targetDate) {
        lines.push([esc('  Target Date'), esc(goal.targetDate), ''].join(','));
      }
    }

    if (inputs.annualExpenses.length > 0) {
      lines.push(sep, section('ANNUAL EXPENSES & SINKING FUNDS'));
      for (const expense of inputs.annualExpenses) {
        lines.push(title(`  ${expense.name} (${expense.category})`));
        lines.push([esc('  Annual Amount'), esc(expense.annualAmount.toFixed(2)), ''].join(','));
        lines.push([esc('  Saved So Far'), esc(expense.currentSaved.toFixed(2)), ''].join(','));
        lines.push([esc('  Due Month'), esc(ANNUAL_EXPENSE_MONTH_LABELS[Math.max(0, Math.min(11, expense.dueMonth - 1))]), ''].join(','));
        lines.push([esc('  Essential'), esc(expense.isEssential ? 'Yes' : 'No'), ''].join(','));
      }
    }
  }

  lines.push(
    sep,
    section('LIFESTYLE'),
    row('Fun / Entertainment', inputs.funEntertainment),
    row('Travel', inputs.travel),
    row('Clothes', inputs.clothes),
    row('Subscriptions', inputs.subscriptions),
    row('Personal Spending', inputs.personalSpending),
    row('Gifts', inputs.gifts),
    row('Misc Buffer', inputs.miscBuffer),
  );

  return lines.join('\r\n');
}

/**
 * Export a compact plain-text summary suitable for clipboard sharing.
 */
export function exportBudgetQuickSummary(inputs: BudgetInputs): string {
  const breakdown = calculateBudgetBreakdown(inputs);
  const annualExpensePlan = calculateAnnualExpensePlan(inputs.annualExpenses ?? []);
  const healthScore = calculateBudgetHealthScore(breakdown).score;
  const annualNetIncome = breakdown.netMonthlyIncome * 12;
  const toReadableLabel = (value: string): string =>
    value
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase());
  const row = (label: string, monthly: number, annual: number): string =>
    `| ${label} | ${formatCurrency(monthly)} | ${formatCurrency(annual)} |`;

  const statusLine = breakdown.isOverBudget
    ? `⚠️ Over budget by ${formatCurrency(breakdown.deficit)} per month`
    : `✅ Under budget by ${formatCurrency(breakdown.surplus)} per month`;

  return [
    `DynamicBudget Quick Summary (${todayDateStr()})`,
    '',
    `State: ${STATE_LABELS[inputs.state] ?? toReadableLabel(inputs.state)} · Filing: ${toReadableLabel(inputs.filingStatus)} · Housing: ${toReadableLabel(inputs.housingMode)}`,
    `Budget Health Score: ${healthScore}/100 (${formatPercent(breakdown.savingsRateNet, 1)} net savings rate)`,
    '',
    '| Category | Monthly | Annual |',
    '|---|---:|---:|',
    row('Net Monthly Income', breakdown.netMonthlyIncome, annualNetIncome),
    row('Total Taxes', breakdown.taxes.totalTaxMonthly, breakdown.taxes.totalTaxAnnual),
    row('Housing', breakdown.totalHousing, breakdown.totalHousing * 12),
    row('Utilities', breakdown.totalUtilities, breakdown.totalUtilities * 12),
    row('Transportation', breakdown.totalTransportation, breakdown.totalTransportation * 12),
    row('Pets', breakdown.totalPets, breakdown.totalPets * 12),
    row('Groceries & Food', breakdown.totalGroceriesFood, breakdown.totalGroceriesFood * 12),
    row('Health, Medical & Insurance', breakdown.totalHealth, breakdown.totalHealth * 12),
    row('Lifestyle', breakdown.totalLifestyle, breakdown.totalLifestyle * 12),
    row('Savings', breakdown.totalSavings, breakdown.totalSavings * 12),
    row('Investments', breakdown.totalInvestments, breakdown.totalInvestments * 12),
    row('Debt Payoff', breakdown.totalDebtPayoff, breakdown.totalDebtPayoff * 12),
    row('Sinking Funds', breakdown.totalSinkingFunds, breakdown.totalSinkingFunds * 12),
    row('Total Allocated', breakdown.totalAllocated, breakdown.totalAllocated * 12),
    row('Remaining Buffer', breakdown.remainingMonthlyBuffer, breakdown.remainingMonthlyBuffer * 12),
    '',
    ...(annualExpensePlan.length > 0
      ? [
          `Annual Expenses Planned: ${annualExpensePlan.length} item${annualExpensePlan.length === 1 ? '' : 's'} · ${formatCurrency(breakdown.totalAnnualRecurringExpenses)}/yr · ${formatCurrency(breakdown.totalSinkingFunds)}/mo reserved`,
          '',
        ]
      : []),
    statusLine,
  ].join('\n');
}

/**
 * Trigger a file download in the browser.
 * @param content  File content as a string
 * @param filename Suggested filename
 * @param mimeType MIME type (default: application/json)
 */
export function triggerDownload(content: string, filename: string, mimeType = 'application/json'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  // Revoke after a short delay to ensure the browser has started the download
  setTimeout(() => URL.revokeObjectURL(url), 100);
}

/**
 * Import budget data from JSON
 */
export function importBudgetFromJSON(jsonString: string): BudgetInputs | null {
  try {
    const data = JSON.parse(jsonString);

    if (data.version !== STORAGE_VERSION) {
      console.warn(
        `Import version mismatch: expected ${STORAGE_VERSION}, got ${data.version}`
      );
      return null;
    }

    return normalizeBudgetInputs(data.inputs);
  } catch (error) {
    console.warn('Failed to import budget data:', error);
    return null;
  }
}

function normalizeBudgetInputs(rawInputs: unknown): BudgetInputs {
  const inputObject = (rawInputs ?? {}) as Partial<BudgetInputs>;
  const mergedInputs = {
    ...DEFAULT_INPUTS,
    ...inputObject,
    lockedFields: inputObject.lockedFields ?? {},
  } as BudgetInputs;

  if (!mergedInputs.spendingHistory) {
    mergedInputs.spendingHistory = initializeSpendingHistory();
  }
  if (!mergedInputs.incomeHistory) {
    mergedInputs.incomeHistory = initializeIncomeHistory();
  }
  if (!Array.isArray(mergedInputs.debts)) {
    mergedInputs.debts = [];
  }
  if (!Array.isArray(mergedInputs.annualExpenses)) {
    mergedInputs.annualExpenses = [];
  } else {
    mergedInputs.annualExpenses = mergedInputs.annualExpenses.map((expense, index) => ({
      id: typeof expense.id === 'string' && expense.id.trim() ? expense.id : `annual_expense_${index}`,
      name: typeof expense.name === 'string' && expense.name.trim() ? expense.name : `Annual Expense ${index + 1}`,
      category: expense.category ?? 'custom',
      annualAmount: Math.max(0, Number(expense.annualAmount) || 0),
      currentSaved: Math.max(0, Number(expense.currentSaved) || 0),
      dueMonth: Math.min(12, Math.max(1, Number(expense.dueMonth) || 12)),
      isEssential: Boolean(expense.isEssential),
    }));
  }
  if (!Array.isArray(mergedInputs.longTermGoals)) {
    mergedInputs.longTermGoals = DEFAULT_INPUTS.longTermGoals.map(g => ({ ...g }));
  }
  if (!mergedInputs.payFrequency || !VALID_PAY_FREQUENCIES.has(mergedInputs.payFrequency)) {
    mergedInputs.payFrequency = DEFAULT_INPUTS.payFrequency;
  }
  if (mergedInputs.debtPayoffStrategy !== 'avalanche' && mergedInputs.debtPayoffStrategy !== 'snowball') {
    mergedInputs.debtPayoffStrategy = DEFAULT_INPUTS.debtPayoffStrategy;
  }

  return mergedInputs;
}

function encodeBase64Url(value: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(value, 'utf-8').toString('base64url');
  }

  if (typeof btoa === 'function') {
    const binary = encodeURIComponent(value).replace(/%([0-9A-F]{2})/g, (_, hex: string) =>
      String.fromCharCode(parseInt(hex, 16))
    );
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  throw new Error('No base64 encoder available');
}

function decodeBase64Url(value: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(value, 'base64url').toString('utf-8');
  }

  if (typeof atob === 'function') {
    const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  throw new Error('No base64 decoder available');
}

export function encodeBudgetInputsForShare(inputs: BudgetInputs): string {
  const compactInputs = createCompactShareInputs(inputs);
  return encodeBase64Url(
    JSON.stringify({
      v: SHARE_PAYLOAD_VERSION,
      i: compactInputs,
    })
  );
}

export function decodeBudgetInputsFromShare(encoded: string): BudgetInputs | null {
  try {
    if (!encoded || encoded.trim() === '') return null;
    const decoded = decodeBase64Url(encoded.trim());
    const parsed = JSON.parse(decoded) as unknown;

    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const objectPayload = parsed as Record<string, unknown>;
      const rawVersion = objectPayload.v;

      if (typeof rawVersion !== 'undefined') {
        if (typeof rawVersion !== 'number' || Number.isNaN(rawVersion)) {
          console.warn('Invalid shared budget payload version (not a number):', rawVersion);
          return null;
        }

        if (rawVersion === 1 && 'inputs' in objectPayload) {
          return normalizeBudgetInputs(objectPayload.inputs as unknown);
        }

        if (rawVersion === SHARE_PAYLOAD_VERSION) {
          const compactInputs = objectPayload.i;
          if (
            compactInputs !== null &&
            typeof compactInputs === 'object' &&
            !Array.isArray(compactInputs)
          ) {
            return normalizeBudgetInputs(compactInputs);
          }
          return null;
        }

        // Migration guardrail: only older versions may fall back to the legacy full-input
        // format; future versions are rejected to avoid silently accepting incompatible data.
        if (
          rawVersion < SHARE_PAYLOAD_VERSION &&
          'inputs' in objectPayload &&
          typeof objectPayload.inputs === 'object' &&
          objectPayload.inputs !== null
        ) {
          return normalizeBudgetInputs(objectPayload.inputs as unknown);
        }

        console.warn('Unsupported shared budget payload version:', rawVersion);
        return null;
      }
    }

    // Backward compatibility for legacy full-input payloads.
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    return normalizeBudgetInputs(parsed);
  } catch (error) {
    console.warn('Failed to decode shared budget:', error);
    return null;
  }
}

function valuesMatch(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function createCompactShareInputs(inputs: BudgetInputs): Partial<BudgetInputs> {
  const compact: Partial<BudgetInputs> = {};

  for (const key of Object.keys(DEFAULT_INPUTS) as Array<keyof BudgetInputs>) {
    if (key === 'spendingHistory' || key === 'incomeHistory') continue;

    const currentValue = inputs[key];
    const defaultValue = DEFAULT_INPUTS[key];

    if (key === 'lockedFields') {
      const currentLockedFields = currentValue as Record<string, boolean>;
      const filteredLockedFields = Object.fromEntries(
        Object.entries(currentLockedFields ?? {}).filter(([, isLocked]) => isLocked)
      );

      if (!valuesMatch(filteredLockedFields, defaultValue)) {
        compact.lockedFields = filteredLockedFields;
      }
      continue;
    }

    if (!valuesMatch(currentValue, defaultValue)) {
      (compact as Record<keyof BudgetInputs, BudgetInputs[keyof BudgetInputs] | undefined>)[key] = currentValue;
    }
  }

  return compact;
}

export function createShareableBudgetUrl(inputs: BudgetInputs, currentUrl: string): string {
  const url = new URL(currentUrl);
  url.searchParams.set(SHARE_PARAM_KEY, encodeBudgetInputsForShare(inputs));
  return url.toString();
}

export function loadBudgetInputsFromShareUrl(currentUrl: string): BudgetInputs | null {
  try {
    const url = new URL(currentUrl);
    const encoded = url.searchParams.get(SHARE_PARAM_KEY);
    if (!encoded) return null;
    return decodeBudgetInputsFromShare(encoded);
  } catch (error) {
    console.warn('Failed to parse shared budget URL:', error);
    return null;
  }
}

// ─── Named Budget Slots (E2-T3) ───────────────────────────────────────────────

/**
 * Load all named budgets from localStorage.
 */
export function loadNamedBudgets(scope: StorageScope = {}): NamedBudget[] {
  if (typeof window === 'undefined') return [];
  try {
    const storageKey = getScopedStorageKey(NAMED_BUDGETS_KEY, scope.userId);
    let stored = localStorage.getItem(storageKey);
    if (stored === null && !scope.userId) {
      const legacy = localStorage.getItem(LEGACY_NAMED_BUDGETS_KEY);
      if (legacy !== null) {
        localStorage.setItem(storageKey, legacy);
        localStorage.removeItem(LEGACY_NAMED_BUDGETS_KEY);
        stored = legacy;
      }
    }
    if (stored === null || stored.trim() === '') return [];
    return normalizeNamedBudgets(JSON.parse(stored));
  } catch {
    return [];
  }
}

/**
 * Save a new named budget (or overwrite one with the same id).
 */
export function saveNamedBudget(budget: NamedBudget, scope: StorageScope = {}): void {
  if (typeof window === 'undefined') return;
  try {
    const storageKey = getScopedStorageKey(NAMED_BUDGETS_KEY, scope.userId);
    const existing = loadNamedBudgets(scope);
    const normalizedBudget: NamedBudget = {
      ...budget,
      note: budget.note?.trim() || undefined,
      inputs: normalizeBudgetInputs(budget.inputs),
    };
    const idx = existing.findIndex((b) => b.id === budget.id);
    if (idx >= 0) {
      existing[idx] = normalizedBudget;
    } else {
      existing.push(normalizedBudget);
    }
    localStorage.setItem(storageKey, JSON.stringify(existing));
  } catch (error) {
    console.warn('Failed to save named budget:', error);
  }
}

/**
 * Delete a named budget by id.
 */
export function deleteNamedBudget(id: string, scope: StorageScope = {}): void {
  if (typeof window === 'undefined') return;
  try {
    const storageKey = getScopedStorageKey(NAMED_BUDGETS_KEY, scope.userId);
    const existing = loadNamedBudgets(scope).filter((b) => b.id !== id);
    localStorage.setItem(storageKey, JSON.stringify(existing));
  } catch (error) {
    console.warn('Failed to delete named budget:', error);
  }
}

function normalizeNamedBudgets(rawBudgets: unknown): NamedBudget[] {
  if (!Array.isArray(rawBudgets)) return [];

  return rawBudgets
    .filter((budget): budget is Partial<NamedBudget> => typeof budget === 'object' && budget !== null)
    .map((budget, index) => ({
      id: typeof budget.id === 'string' && budget.id.trim() ? budget.id : `named_budget_${index}`,
      name: typeof budget.name === 'string' && budget.name.trim() ? budget.name : `Saved Budget ${index + 1}`,
      note: typeof budget.note === 'string' && budget.note.trim() ? budget.note.trim() : undefined,
      inputs: normalizeBudgetInputs(budget.inputs),
      createdAt: typeof budget.createdAt === 'string' && budget.createdAt.trim()
        ? budget.createdAt
        : new Date(0).toISOString(),
    }));
}

// ─── Custom Scenario Presets (E2-T4) ─────────────────────────────────────────

/**
 * Load all custom presets from localStorage.
 */
export function loadCustomPresets(scope: StorageScope = {}): CustomPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const storageKey = getScopedStorageKey(CUSTOM_PRESETS_KEY, scope.userId);
    let stored = localStorage.getItem(storageKey);
    if (stored === null && !scope.userId) {
      const legacy = localStorage.getItem(LEGACY_CUSTOM_PRESETS_KEY);
      if (legacy !== null) {
        localStorage.setItem(storageKey, legacy);
        localStorage.removeItem(LEGACY_CUSTOM_PRESETS_KEY);
        stored = legacy;
      }
    }
    if (stored === null || stored.trim() === '') return [];
    return JSON.parse(stored) as CustomPreset[];
  } catch {
    return [];
  }
}

/**
 * Save a new custom preset (or overwrite one with the same id).
 */
export function saveCustomPreset(preset: CustomPreset, scope: StorageScope = {}): void {
  if (typeof window === 'undefined') return;
  try {
    const storageKey = getScopedStorageKey(CUSTOM_PRESETS_KEY, scope.userId);
    const existing = loadCustomPresets(scope);
    const idx = existing.findIndex((p) => p.id === preset.id);
    if (idx >= 0) {
      existing[idx] = preset;
    } else {
      existing.push(preset);
    }
    localStorage.setItem(storageKey, JSON.stringify(existing));
  } catch (error) {
    console.warn('Failed to save custom preset:', error);
  }
}

/**
 * Delete a custom preset by id.
 */
export function deleteCustomPreset(id: string, scope: StorageScope = {}): void {
  if (typeof window === 'undefined') return;
  try {
    const storageKey = getScopedStorageKey(CUSTOM_PRESETS_KEY, scope.userId);
    const existing = loadCustomPresets(scope).filter((p) => p.id !== id);
    localStorage.setItem(storageKey, JSON.stringify(existing));
  } catch (error) {
    console.warn('Failed to delete custom preset:', error);
  }
}

// ─── Pro Forma State Persistence ──────────────────────────────────────────────

/**
 * Persist the pro forma dashboard state (actuals, one-time events, growth
 * rates) to localStorage. Stored independently from BudgetInputs so that
 * real-world actuals survive a budget scenario change without data loss.
 */
export function saveProFormaState(state: ProFormaState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PRO_FORMA_STATE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn('Failed to save pro forma state:', error);
  }
}

/**
 * Load the pro forma dashboard state from localStorage.
 * Returns null when nothing is stored or on version mismatch.
 */
export function loadProFormaState(): ProFormaState | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = localStorage.getItem(PRO_FORMA_STATE_KEY);
    if (!stored || stored.trim() === '') return null;
    const data = JSON.parse(stored) as Partial<ProFormaState>;
    if (data.version !== PRO_FORMA_STATE_VERSION) return null;
    return {
      actuals: Array.isArray(data.actuals) ? data.actuals : [],
      oneTimeEvents: Array.isArray(data.oneTimeEvents) ? data.oneTimeEvents : [],
      incomeGrowthRate:
        typeof data.incomeGrowthRate === 'number' ? data.incomeGrowthRate : 0,
      expenseGrowthRate:
        typeof data.expenseGrowthRate === 'number' ? data.expenseGrowthRate : 0,
      version: PRO_FORMA_STATE_VERSION,
    };
  } catch (error) {
    console.warn('Failed to load pro forma state:', error);
    return null;
  }
}

/**
 * Clear the persisted pro forma state.
 */
export function clearProFormaState(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(PRO_FORMA_STATE_KEY);
  } catch (error) {
    console.warn('Failed to clear pro forma state:', error);
  }
}

/**
 * Export a 12-month pro forma forecast as a CSV string.
 * Columns: Month, Projected Income, Projected Expenses, Projected FCF,
 *          Actual Income, Actual Expenses, Actual FCF, Variance Impact
 */
export function exportForecastAsCSV(forecast: ProFormaMonthlyProjection[]): string {
  const esc = (v: string | number): string => {
    const s = String(v);
    const formulaChars = ['=', '+', '-', '@', '\t', '\r'];
    const needsFormulaEscape = formulaChars.some((c) => s.startsWith(c));
    const needsQuoting = needsFormulaEscape || s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r');
    const safe = needsFormulaEscape ? `'${s}` : s;
    return needsQuoting ? `"${safe.replace(/"/g, '""')}"` : safe;
  };

  const header = [
    'Month',
    'Projected Income',
    'Projected Expenses',
    'Projected FCF',
    'Actual Income',
    'Actual Expenses',
    'Actual FCF',
    'Variance Impact',
  ].map(esc).join(',');

  const rows = forecast.map((m) => {
    const label = new Date(
      Date.UTC(Number(m.month.split('-')[0]), Number(m.month.split('-')[1]) - 1, 1)
    ).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });

    return [
      label,
      m.projectedIncome.toFixed(2),
      m.projectedExpenses.toFixed(2),
      m.projectedFreeCashFlow.toFixed(2),
      m.actualIncome?.toFixed(2) ?? '',
      m.actualExpenses?.toFixed(2) ?? '',
      m.actualFreeCashFlow?.toFixed(2) ?? '',
      m.varianceImpact.toFixed(2),
    ].map(esc).join(',');
  });

  return [header, ...rows].join('\n');
}

// ─── Auth User Persistence (E8-T2) ────────────────────────────────────────────

/** Persist authenticated user session to localStorage. */
export function saveAuthUser(user: AuthUser): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  } catch (error) {
    console.warn('Failed to save auth user:', error);
  }
}

/** Load authenticated user session from localStorage. Returns null if not signed in. */
export function loadAuthUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = localStorage.getItem(AUTH_USER_KEY);
    if (!stored) return null;
<<<<<<< HEAD
    const data = JSON.parse(stored) as Partial<AuthUser> | null;
    if (!data || typeof data !== 'object') return null;

    if (data.provider !== 'github') return null;
    if (
      typeof data.userId !== 'string' || !data.userId ||
      typeof data.username !== 'string' || !data.username ||
      typeof data.displayName !== 'string' || !data.displayName ||
      typeof data.token !== 'string' || !data.token ||
      typeof data.signedInAt !== 'string' || !data.signedInAt
    ) {
      return null;
    }

    if (data.avatarUrl !== null && typeof data.avatarUrl !== 'string') return null;

    return {
      provider: 'github',
      userId: data.userId,
      username: data.username,
      displayName: data.displayName,
      avatarUrl: data.avatarUrl,
      token: data.token,
      signedInAt: data.signedInAt,
=======
    const data = JSON.parse(stored);
    if (!data || typeof data !== 'object') return null;

    const parsed = data as Partial<AuthUser>;
    if (parsed.provider !== 'github') return null;
    if (!parsed.userId || typeof parsed.userId !== 'string') return null;
    if (!parsed.username || typeof parsed.username !== 'string') return null;
    if (!parsed.displayName || typeof parsed.displayName !== 'string') return null;
    if (!parsed.token || typeof parsed.token !== 'string') return null;
    if (!parsed.signedInAt || typeof parsed.signedInAt !== 'string') return null;
    if (parsed.avatarUrl !== null && typeof parsed.avatarUrl !== 'string') return null;

    return {
      provider: 'github',
      userId: parsed.userId,
      username: parsed.username,
      displayName: parsed.displayName,
      avatarUrl: parsed.avatarUrl ?? null,
      token: parsed.token,
      signedInAt: parsed.signedInAt,
>>>>>>> origin/main
    };
  } catch (error) {
    console.warn('Failed to load auth user:', error);
    return null;
  }
}

/** Remove the auth session (sign out). */
export function clearAuthUser(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AUTH_USER_KEY);
  } catch (error) {
    console.warn('Failed to clear auth user:', error);
  }
}
