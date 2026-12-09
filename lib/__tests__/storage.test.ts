import { DEFAULT_INPUTS } from '../defaultScenarios';
import { calculateBudgetBreakdown } from '../budgetCalculations';
import {
  clearAuthUser,
  clearProFormaState,
  createShareableBudgetUrl,
  decodeBudgetInputsFromShare,
  encodeBudgetInputsForShare,
  exportBudgetQuickSummary,
  exportForecastAsCSV,
  loadAuthUser,
  loadBudgetInputs,
  loadBudgetInputsFromShareUrl,
  loadCustomPresets,
  loadNamedBudgets,
  loadProFormaState,
  saveAuthUser,
  saveBudgetInputs,
  saveCustomPreset,
  saveNamedBudget,
  saveProFormaState,
  SHARE_PAYLOAD_VERSION,
} from '../storage';
import { Buffer as NodeBuffer } from 'node:buffer';
import type { AuthUser } from '@/types/budget';

describe('shareable budget URL helpers', () => {
  beforeEach(() => {
    let store: Record<string, string> = {};
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => store[key] ?? null,
        setItem: (key: string, value: string) => {
          store[key] = value;
        },
        removeItem: (key: string) => {
          delete store[key];
        },
        clear: () => {
          store = {};
        },
      },
    });
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: globalThis,
    });
    globalThis.localStorage.clear();
  });

  it('round-trips budget inputs through encoded payload', () => {
    const encoded = encodeBudgetInputsForShare(DEFAULT_INPUTS);
    const decoded = decodeBudgetInputsFromShare(encoded);

    expect(decoded).toEqual(DEFAULT_INPUTS);
  });

  it('keeps share payload compact for mostly-default budgets', () => {
    const inputs = {
      ...DEFAULT_INPUTS,
      annualSalary: DEFAULT_INPUTS.annualSalary + 1000,
      rent: DEFAULT_INPUTS.rent + 50,
    };

    const compactEncoded = encodeBudgetInputsForShare(inputs);
    const legacyEncoded = NodeBuffer.from(JSON.stringify(inputs), 'utf-8').toString('base64url');

    expect(compactEncoded.length).toBeLessThan(legacyEncoded.length);
  });

  it('decodes legacy full-input payloads for backward compatibility', () => {
    const legacyEncoded = NodeBuffer.from(JSON.stringify(DEFAULT_INPUTS), 'utf-8').toString('base64url');
    const decoded = decodeBudgetInputsFromShare(legacyEncoded);

    expect(decoded).toEqual(DEFAULT_INPUTS);
  });

  it('returns null for unsupported versioned payloads', () => {
    const encoded = NodeBuffer.from(
      JSON.stringify({ v: SHARE_PAYLOAD_VERSION + 1, i: { annualSalary: 1 } }),
      'utf-8'
    ).toString('base64url');
    expect(decodeBudgetInputsFromShare(encoded)).toBeNull();
  });

  it('returns null for future payloads that only include legacy-style inputs', () => {
    const encoded = NodeBuffer.from(
      JSON.stringify({ v: SHARE_PAYLOAD_VERSION + 1, inputs: { annualSalary: 1 } }),
      'utf-8'
    ).toString('base64url');
    expect(decodeBudgetInputsFromShare(encoded)).toBeNull();
  });

  it('returns null for payloads with a non-numeric version value', () => {
    const encoded = NodeBuffer.from(
      JSON.stringify({ v: '2', i: { annualSalary: 1 } }),
      'utf-8'
    ).toString('base64url');
    expect(decodeBudgetInputsFromShare(encoded)).toBeNull();
  });

  it('returns null for versioned payloads with null inputs', () => {
    const encoded = NodeBuffer.from(
      JSON.stringify({ v: SHARE_PAYLOAD_VERSION, i: null }),
      'utf-8'
    ).toString('base64url');
    expect(decodeBudgetInputsFromShare(encoded)).toBeNull();
  });

  describe('exportBudgetQuickSummary', () => {
    it('returns a markdown-like plain-text summary with core totals', () => {
      const summary = exportBudgetQuickSummary(DEFAULT_INPUTS);
      const isOverBudget = calculateBudgetBreakdown(DEFAULT_INPUTS).isOverBudget;

      expect(summary).toContain('DynamicBudget Quick Summary');
      expect(summary).toContain('| Category | Monthly | Annual |');
      expect(summary).toContain('| Net Monthly Income |');
      expect(summary).toContain('| Total Allocated |');
      expect(summary).toContain('| Remaining Buffer |');
      expect(summary).toContain('State: California · Filing: Single · Housing: Renter');
      expect(summary).toMatch(/Budget Health Score: \d+\/100 \((-?\d+(\.\d+)?)% net savings rate\)/);
      expect(summary).toContain(isOverBudget ? '⚠️ Over budget by' : '✅ Under budget by');
    });

    it('formats state and enum labels for sharing', () => {
      const summary = exportBudgetQuickSummary({
        ...DEFAULT_INPUTS,
        state: 'no_state_tax',
        filingStatus: 'married_jointly',
        housingMode: 'homeowner',
      });

      expect(summary).toContain('State: No State Income Tax · Filing: Married Jointly · Housing: Homeowner');
      expect(summary).not.toContain('no_state_tax');
      expect(summary).not.toContain('married_jointly');
    });
  });

  it('creates a share URL and loads budget inputs back from it', () => {
    const baseUrl = 'https://example.com/app?tab=budget';
    const shareUrl = createShareableBudgetUrl(DEFAULT_INPUTS, baseUrl);
    const loaded = loadBudgetInputsFromShareUrl(shareUrl);

    const parsedUrl = new URL(shareUrl);
    expect(parsedUrl.searchParams.has('b')).toBe(true);
    expect(parsedUrl.searchParams.has('tab')).toBe(true);
    expect(loaded).toEqual(DEFAULT_INPUTS);
  });

  it('returns null for malformed payloads', () => {
    expect(decodeBudgetInputsFromShare('%%%')).toBeNull();
    expect(loadBudgetInputsFromShareUrl('https://example.com/app?b=%%%')).toBeNull();
  });

  it('supports browser btoa/atob fallback when Buffer is unavailable', () => {
    const originalBuffer = (globalThis as unknown as { Buffer?: typeof NodeBuffer }).Buffer;
    const originalBtoa = globalThis.btoa;
    const originalAtob = globalThis.atob;

    (globalThis as unknown as { Buffer?: typeof NodeBuffer }).Buffer = undefined;
    globalThis.btoa = (value: string) => NodeBuffer.from(value, 'binary').toString('base64');
    globalThis.atob = (value: string) => NodeBuffer.from(value, 'base64').toString('binary');

    try {
      const encoded = encodeBudgetInputsForShare(DEFAULT_INPUTS);
      const decoded = decodeBudgetInputsFromShare(encoded);
      expect(decoded).toEqual(DEFAULT_INPUTS);
    } finally {
      (globalThis as unknown as { Buffer?: typeof NodeBuffer }).Buffer = originalBuffer;
      globalThis.btoa = originalBtoa;
      globalThis.atob = originalAtob;
    }
  });

  it('normalizes saved budgets and preserves optional notes', () => {
    saveNamedBudget({
      id: 'budget-1',
      name: 'Move Plan',
      note: '  Keep daycare and boost the house fund.  ',
      inputs: { ...DEFAULT_INPUTS, annualSalary: 200000 },
      createdAt: '2026-09-15T00:00:00.000Z',
    });

    const saved = loadNamedBudgets();

    expect(saved).toHaveLength(1);
    expect(saved[0].note).toBe('Keep daycare and boost the house fund.');
    expect(saved[0].inputs.annualSalary).toBe(200000);
    expect(saved[0].inputs.payFrequency).toBe(DEFAULT_INPUTS.payFrequency);
  });

  it('keeps each user in a separate localStorage namespace', () => {
    saveBudgetInputs(DEFAULT_INPUTS, { userId: 'alice' });
    saveBudgetInputs({ ...DEFAULT_INPUTS, annualSalary: 220000 }, { userId: 'bob' });
    saveCustomPreset({ id: 'preset-a', name: 'Alice preset', inputs: DEFAULT_INPUTS }, { userId: 'alice' });
    saveNamedBudget({
      id: 'budget-a',
      name: 'Alice budget',
      inputs: DEFAULT_INPUTS,
      createdAt: '2026-09-15T00:00:00.000Z',
    }, { userId: 'alice' });

    expect(loadBudgetInputs({ userId: 'alice' })).toMatchObject({ annualSalary: DEFAULT_INPUTS.annualSalary });
    expect(loadBudgetInputs({ userId: 'bob' })).toMatchObject({ annualSalary: 220000 });
    expect(loadNamedBudgets({ userId: 'alice' })).toHaveLength(1);
    expect(loadNamedBudgets({ userId: 'bob' })).toEqual([]);
    expect(loadCustomPresets({ userId: 'alice' })).toHaveLength(1);
    expect(loadCustomPresets({ userId: 'bob' })).toEqual([]);
  });
});

// ─── Pro Forma State Persistence ──────────────────────────────────────────────

describe('pro forma state persistence', () => {
  beforeEach(() => {
    let store: Record<string, string> = {};
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => store[key] ?? null,
        setItem: (key: string, value: string) => { store[key] = value; },
        removeItem: (key: string) => { delete store[key]; },
        clear: () => { store = {}; },
      },
    });
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: globalThis,
    });
  });

  it('returns null when nothing is stored', () => {
    expect(loadProFormaState()).toBeNull();
  });

  it('round-trips actuals, events, and growth rates', () => {
    const state = {
      actuals: [{ month: '2026-11', actualIncome: 9000, actualExpenses: 7500 }],
      oneTimeEvents: [{ monthOffset: 2, amount: 5000, type: 'income' as const, label: 'Bonus' }],
      incomeGrowthRate: 0.05,
      expenseGrowthRate: 0.03,
      version: 1 as const,
    };
    saveProFormaState(state);
    const loaded = loadProFormaState();
    expect(loaded).not.toBeNull();
    expect(loaded!.actuals).toEqual(state.actuals);
    expect(loaded!.oneTimeEvents).toEqual(state.oneTimeEvents);
    expect(loaded!.incomeGrowthRate).toBe(0.05);
    expect(loaded!.expenseGrowthRate).toBe(0.03);
  });

  it('returns null for a corrupt payload', () => {
    globalThis.localStorage.setItem('dynamicbudget_proforma_state', '{invalid json}');
    expect(loadProFormaState()).toBeNull();
  });

  it('returns null when version does not match', () => {
    globalThis.localStorage.setItem(
      'dynamicbudget_proforma_state',
      JSON.stringify({ version: 99, actuals: [], oneTimeEvents: [], incomeGrowthRate: 0, expenseGrowthRate: 0 })
    );
    expect(loadProFormaState()).toBeNull();
  });

  it('defaults missing fields to empty arrays and zero rates', () => {
    globalThis.localStorage.setItem(
      'dynamicbudget_proforma_state',
      JSON.stringify({ version: 1 })
    );
    const loaded = loadProFormaState();
    expect(loaded!.actuals).toEqual([]);
    expect(loaded!.oneTimeEvents).toEqual([]);
    expect(loaded!.incomeGrowthRate).toBe(0);
    expect(loaded!.expenseGrowthRate).toBe(0);
  });

  it('clearProFormaState removes stored data', () => {
    saveProFormaState({
      actuals: [{ month: '2026-10', actualIncome: 8000, actualExpenses: 7000 }],
      oneTimeEvents: [],
      incomeGrowthRate: 0,
      expenseGrowthRate: 0,
      version: 1,
    });
    clearProFormaState();
    expect(loadProFormaState()).toBeNull();
  });
});

// ─── exportForecastAsCSV ──────────────────────────────────────────────────────

describe('exportForecastAsCSV', () => {
  it('produces a header row and one data row per forecast month', () => {
    const rows: import('@/types/budget').ProFormaMonthlyProjection[] = [
      {
        month: '2026-01',
        projectedIncome: 8000,
        projectedExpenses: 7000,
        projectedFreeCashFlow: 1000,
        actualIncome: 8200,
        actualExpenses: 7100,
        actualFreeCashFlow: 1100,
        varianceImpact: 100,
        cumulativeProjectedFreeCashFlow: 1000,
        cumulativeVarianceImpact: 100,
      },
      {
        month: '2026-02',
        projectedIncome: 8000,
        projectedExpenses: 7000,
        projectedFreeCashFlow: 1000,
        actualIncome: null,
        actualExpenses: null,
        actualFreeCashFlow: null,
        varianceImpact: 0,
        cumulativeProjectedFreeCashFlow: 2000,
        cumulativeVarianceImpact: 100,
      },
      {
        month: '2026-03',
        projectedIncome: 8000,
        projectedExpenses: 9000,
        projectedFreeCashFlow: -1000,
        actualIncome: 7800,
        actualExpenses: 9100,
        actualFreeCashFlow: -1300,
        varianceImpact: -300,
        cumulativeProjectedFreeCashFlow: 1000,
        cumulativeVarianceImpact: -200,
      },
    ];

    const csv = exportForecastAsCSV(rows);
    const lines = csv.split('\n');

    expect(lines).toHaveLength(4); // header + 3 data rows
    expect(lines[0]).toMatch(/Month.*Projected Income/);
    expect(lines[1]).toMatch(/Jan 2026/);
    expect(lines[1]).toMatch(/8000\.00/);
    expect(lines[1]).toMatch(/1100\.00/); // actual FCF
    expect(lines[2]).toMatch(/Feb 2026/);
    // Empty actual columns for Feb
    const febCols = lines[2].split(',');
    expect(febCols[5]).toBe(''); // actual expenses empty
    expect(febCols[6]).toBe(''); // actual FCF empty
    expect(lines[3]).toMatch(/Mar 2026/);
    expect(lines[3]).toContain("\"'-1000.00\"");
    expect(lines[3]).toContain("\"'-1300.00\"");
    expect(lines[3]).toContain("\"'-300.00\"");
  });
});

// ─── Auth User Persistence ────────────────────────────────────────────────────

describe('auth user persistence', () => {
  const mockUser: AuthUser = {
    provider: 'github',
    userId: '12345',
    username: 'testuser',
    displayName: 'Test User',
    avatarUrl: 'https://github.com/testuser.png',
    token: 'ghp_test_token',
    signedInAt: '2026-12-09T00:00:00.000Z',
  };

  beforeEach(() => {
    let store: Record<string, string> = {};
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => { store[k] = v; },
        removeItem: (k: string) => { delete store[k]; },
        clear: () => { store = {}; },
      },
    });
  });

  it('returns null when no user is stored', () => {
    expect(loadAuthUser()).toBeNull();
  });

  it('round-trips all user fields', () => {
    saveAuthUser(mockUser);
    const loaded = loadAuthUser();
    expect(loaded).not.toBeNull();
    expect(loaded!.username).toBe('testuser');
    expect(loaded!.userId).toBe('12345');
    expect(loaded!.token).toBe('ghp_test_token');
    expect(loaded!.provider).toBe('github');
  });

  it('clearAuthUser removes the stored user', () => {
    saveAuthUser(mockUser);
    clearAuthUser();
    expect(loadAuthUser()).toBeNull();
  });

  it('returns null for a corrupt payload', () => {
    globalThis.localStorage.setItem('dynamicbudget_auth_user', '{bad json}');
    expect(loadAuthUser()).toBeNull();
  });

  it('returns null when required fields are missing', () => {
    globalThis.localStorage.setItem(
      'dynamicbudget_auth_user',
      JSON.stringify({ provider: 'github', userId: '1' }) // missing username/displayName/token/signedInAt
    );
    expect(loadAuthUser()).toBeNull();
  });

  it('returns null for unsupported provider values', () => {
    globalThis.localStorage.setItem(
      'dynamicbudget_auth_user',
      JSON.stringify({
        ...mockUser,
        provider: 'gitlab',
      })
    );
    expect(loadAuthUser()).toBeNull();
  });

  it('returns null when provider is not github', () => {
    globalThis.localStorage.setItem(
      'dynamicbudget_auth_user',
      JSON.stringify({
        ...mockUser,
        provider: 'google',
      })
    );
    expect(loadAuthUser()).toBeNull();
  });
});
