'use client';

import React from 'react';
import type { BudgetBreakdown, BudgetInputs } from '@/types/budget';
import { formatCurrency } from '@/lib/formatters';
import {
  STANDARD_DEDUCTION_BY_STATUS,
  getFederalBracketRate,
} from '@/lib/taxCalculations';
import BudgetCard from './BudgetCard';

interface TaxBracketFillingCardProps {
  inputs: BudgetInputs;
  breakdown: BudgetBreakdown;
}

/** Returns the ceiling (upper bound) of the bracket the taxable income currently falls in. */
function getBracketCeiling(taxableIncome: number, filingStatus: BudgetInputs['filingStatus']): number {
  // 2027 federal brackets (single | MFJ | HOH ceilings from taxableIncome perspective)
  const CEILINGS: Record<BudgetInputs['filingStatus'], number[]> = {
    single: [12800, 52025, 109125, 208325, 264550, 661375],
    married_jointly: [25600, 104050, 218250, 416650, 529100, 793650],
    head_of_household: [18250, 69650, 109100, 208325, 264550, 661375],
  };
  const ceilings = CEILINGS[filingStatus];
  for (const ceiling of ceilings) {
    if (taxableIncome <= ceiling) return ceiling;
  }
  return Infinity;
}

export default function TaxBracketFillingCard({ inputs, breakdown }: TaxBracketFillingCardProps) {
  const grossAnnual = breakdown.taxes.grossAnnual;
  if (grossAnnual <= 0) return null;

  const standardDeduction = STANDARD_DEDUCTION_BY_STATUS[inputs.filingStatus];
  // Pre-tax deductions: traditional 401(k), traditional IRA, HSA
  const annual401kPreTax = breakdown.retirement.is401kRoth ? 0 : breakdown.retirement.annual401k;
  const annualIRAPreTax = breakdown.retirement.iraType === 'traditional' ? breakdown.retirement.annualIRA : 0;
  const annualHSA = breakdown.retirement.annualHSA;

  const estimatedTaxable = Math.max(
    0,
    grossAnnual - annual401kPreTax - annualIRAPreTax - annualHSA - standardDeduction
  );

  const grossAfterPreTax = grossAnnual - annual401kPreTax - annualIRAPreTax - annualHSA;
  const marginalRate = getFederalBracketRate(grossAfterPreTax, inputs.filingStatus);
  const bracketCeiling = getBracketCeiling(estimatedTaxable, inputs.filingStatus);
  const roomInBracket = bracketCeiling === Infinity ? Infinity : Math.max(0, bracketCeiling - estimatedTaxable);

  // Only show when bracket ceiling is reachable (room < $50,000)
  if (roomInBracket >= 50000) return null;

  const marginalRatePercent = Math.round(marginalRate * 100);

  return (
    <BudgetCard title="📊 Tax Bracket Filling" accent="blue">
      <div className="space-y-3 text-sm text-gray-700 dark:text-gray-300">
        <div className="grid grid-cols-2 gap-x-4 gap-y-1">
          <span className="text-gray-500 dark:text-gray-400">Current marginal rate</span>
          <span className="font-semibold text-gray-900 dark:text-gray-100">{marginalRatePercent}%</span>

          {bracketCeiling !== Infinity && (
            <>
              <span className="text-gray-500 dark:text-gray-400">Bracket ceiling</span>
              <span className="font-semibold text-gray-900 dark:text-gray-100">
                {formatCurrency(bracketCeiling)} taxable income
              </span>
            </>
          )}

          <span className="text-gray-500 dark:text-gray-400">Est. taxable income</span>
          <span className="font-semibold text-gray-900 dark:text-gray-100">
            {formatCurrency(estimatedTaxable)}
          </span>

          {bracketCeiling !== Infinity && (
            <>
              <span className="text-gray-500 dark:text-gray-400">Room left in bracket</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {formatCurrency(roomInBracket)}
              </span>
            </>
          )}
        </div>

        {bracketCeiling !== Infinity && roomInBracket > 0 && (
          <p className="mt-2 rounded-lg bg-blue-50 dark:bg-blue-900/20 px-3 py-2 text-blue-800 dark:text-blue-200 text-xs leading-relaxed">
            Contribute{' '}
            <strong>{formatCurrency(roomInBracket)}</strong> more pre-tax (401k / traditional IRA)
            to stay in the {marginalRatePercent}% bracket.
          </p>
        )}

        <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
          Estimate based on gross income, standard deduction, and current pre-tax contributions. Consult a tax professional for exact figures.
        </p>
      </div>
    </BudgetCard>
  );
}
