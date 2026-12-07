'use client';

import React from 'react';
import type { BudgetBreakdown, BudgetInputs } from '@/types/budget';
import { formatCurrency, formatPercent } from '@/lib/formatters';
import BudgetCard from './BudgetCard';

interface BudgetFrameworkCardProps {
  inputs: BudgetInputs;
  breakdown: BudgetBreakdown;
}

interface Bucket {
  id: string;
  name: string;
  emoji: string;
  description: string;
  targetPct: number;
  currentAmount: number;
  /** True = you want to be AT OR ABOVE the target; false = AT OR BELOW */
  moreIsBetter: boolean;
}

function getStatus(
  currentPct: number,
  targetPct: number,
  moreIsBetter: boolean
): 'good' | 'warning' | 'off' {
  const diff = currentPct - targetPct;
  // For essentials/fun: lower is better (moreIsBetter=false)
  // For savings/investing: higher is better (moreIsBetter=true)
  const excess = moreIsBetter ? -(diff) : diff; // positive means "wrong direction"
  if (excess <= 0.05) return 'good';
  if (excess <= 0.15) return 'warning';
  return 'off';
}

const STATUS_STYLES = {
  good: {
    dot: 'bg-green-500',
    bar: 'bg-green-500',
    label: 'text-green-700 dark:text-green-400',
    badge: 'bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400',
  },
  warning: {
    dot: 'bg-amber-400',
    bar: 'bg-amber-400',
    label: 'text-amber-700 dark:text-amber-400',
    badge: 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
  },
  off: {
    dot: 'bg-red-500',
    bar: 'bg-red-400',
    label: 'text-red-700 dark:text-red-400',
    badge: 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400',
  },
};

export default function BudgetFrameworkCard({
  inputs,
  breakdown,
}: BudgetFrameworkCardProps) {
  const net = breakdown.netMonthlyIncome;

  if (net <= 0) {
    return (
      <BudgetCard title="55/5/10/15/15 Framework" accent="purple">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Enter an annual salary to see your 5-bucket allocation health check.
        </p>
      </BudgetCard>
    );
  }

  // ── Compute bucket amounts ─────────────────────────────────────────────────
  // Essentials: housing + utilities + core food (not dining out) + transport + health
  const essentialsAmount =
    breakdown.totalHousing +
    breakdown.totalUtilities +
    (inputs.groceries + inputs.householdBasics) +
    breakdown.totalTransportation +
    breakdown.totalHealth;

  // Fun: lifestyle fields + dining out
  const funAmount = breakdown.totalLifestyle + inputs.diningOut;

  // Debt / Emergency: extra debt payoff + emergency fund contribution
  const hasActiveDebt = (inputs.debts ?? []).some((d) => (d.balance ?? 0) > 0);
  const debtEmergencyAmount = inputs.isSavingsByPercentage
    ? breakdown.totalSavings
    : inputs.extraDebtPayoff + breakdown.effectiveEmergencyFundContribution;

  // Short-term goals: house fund + general cash savings
  const shortTermAmount = inputs.isSavingsByPercentage
    ? 0
    : breakdown.effectiveHouseDownPaymentContribution + inputs.generalCashSavings;

  // Long-term investing: taxable investments + after-tax IRA
  // (pre-tax 401k/HSA already removed from net income — noted separately)
  const longTermAmount = inputs.isSavingsByPercentage
    ? 0
    : breakdown.totalInvestments +
      breakdown.retirement.monthlyIRA +
      breakdown.retirement.monthlyIRACatchUp;

  const buckets: Bucket[] = [
    {
      id: 'essentials',
      name: 'Essentials',
      emoji: '🏠',
      description: 'Housing, utilities, groceries, transport, health',
      targetPct: 0.55,
      currentAmount: essentialsAmount,
      moreIsBetter: false,
    },
    {
      id: 'fun',
      name: 'Fun Money',
      emoji: '🎉',
      description: 'Dining out, entertainment, travel, subscriptions',
      targetPct: 0.05,
      currentAmount: funAmount,
      moreIsBetter: false,
    },
    {
      id: 'debt_emergency',
      name: hasActiveDebt ? 'Debt Payoff' : 'Emergency Fund',
      emoji: hasActiveDebt ? '💳' : '🛡️',
      description: hasActiveDebt
        ? 'Extra debt payoff (debt takes priority)'
        : 'Emergency fund contributions',
      targetPct: 0.10,
      currentAmount: debtEmergencyAmount,
      moreIsBetter: true,
    },
    {
      id: 'short_term',
      name: 'Short-Term Goals',
      emoji: '🎯',
      description: 'House fund, car, vacation, general savings',
      targetPct: 0.15,
      currentAmount: shortTermAmount,
      moreIsBetter: true,
    },
    {
      id: 'long_term',
      name: 'Long-Term Investing',
      emoji: '📈',
      description: 'Taxable investments + after-tax IRA',
      targetPct: 0.15,
      currentAmount: longTermAmount,
      moreIsBetter: true,
    },
  ];

  const totalAllocated = buckets.reduce((s, b) => s + b.currentAmount, 0);

  return (
    <BudgetCard title="55/5/10/15/15 Framework" accent="purple">
      <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
        A balanced paycheck framework: essentials capped at 55%, 5% guilt-free fun, 10% to debt or
        emergency, 15% short-term goals, 15% long-term investing. Apply via{' '}
        <span className="font-medium">Balanced Paycheck</span> preset → Auto Balance.
      </p>

      <div className="space-y-3">
        {buckets.map((bucket) => {
          const currentPct = bucket.currentAmount / net;
          const status = getStatus(currentPct, bucket.targetPct, bucket.moreIsBetter);
          const styles = STATUS_STYLES[status];
          // Bar fill: show actual % of net capped at 100% for display
          const barFill = Math.min(100, (currentPct / bucket.targetPct) * 100);

          return (
            <div key={bucket.id} className="rounded-lg border border-gray-100 dark:border-gray-700 p-3">
              <div className="flex items-start gap-2 mb-2">
                <span className="text-base shrink-0">{bucket.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-sm font-medium text-gray-800 dark:text-gray-200">
                      {bucket.name}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                        {formatCurrency(bucket.currentAmount)}/mo
                      </span>
                      <span
                        className={`text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded-full ${styles.badge}`}
                      >
                        {formatPercent(currentPct)} / {formatPercent(bucket.targetPct)}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {bucket.description}
                  </p>
                </div>
              </div>

              {/* Progress bar */}
              <div className="h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${styles.bar}`}
                  style={{ width: `${Math.min(100, barFill)}%` }}
                  role="progressbar"
                  aria-valuenow={Math.round(currentPct * 100)}
                  aria-valuemin={0}
                  aria-valuemax={Math.round(bucket.targetPct * 100)}
                  aria-label={`${bucket.name}: ${formatPercent(currentPct)} of ${formatPercent(bucket.targetPct)} target`}
                />
              </div>

              {/* Status note */}
              {status !== 'good' && (
                <p className={`text-xs mt-1.5 ${styles.label}`}>
                  {bucket.moreIsBetter
                    ? `${formatCurrency(Math.max(0, bucket.targetPct * net - bucket.currentAmount))}/mo below target`
                    : `${formatCurrency(Math.max(0, bucket.currentAmount - bucket.targetPct * net))}/mo above target`}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer note */}
      <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-700">
        <p className="text-xs text-gray-500 dark:text-gray-400">
          <span className="font-medium">Note:</span> Pre-tax 401(k) and HSA contributions
          ({formatCurrency(
            breakdown.retirement.monthly401k +
              breakdown.retirement.monthly401kCatchUp +
              breakdown.retirement.monthlyHSA
          )}
          /mo) are deducted before take-home and count toward long-term wealth — not shown above.
          Covered allocations total{' '}
          <span className="font-medium tabular-nums">{formatPercent(totalAllocated / net)}</span>{' '}
          of take-home.
        </p>
      </div>
    </BudgetCard>
  );
}
