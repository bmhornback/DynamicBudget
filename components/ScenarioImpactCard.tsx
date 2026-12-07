'use client';

import React, { useState, useMemo, useEffect } from 'react';
import type {
  BudgetBreakdown,
  BudgetInputs,
  NamedBudget,
  ScenarioImpactHorizon,
} from '@/types/budget';
import { formatCurrency } from '@/lib/formatters';
import { SCENARIO_PRESETS, applyScenarioPreset } from '@/lib/defaultScenarios';
import { loadNamedBudgets } from '@/lib/storage';
import { compareScenarioImpact } from '@/lib/proFormaStatements';
import BudgetCard from './BudgetCard';

interface ScenarioImpactCardProps {
  inputs: BudgetInputs;
  breakdown: BudgetBreakdown;
}

type ScenarioKey = `preset:${string}` | `saved:${string}`;

function deltaCell(
  value: number,
  format: (n: number) => string,
  invertSign = false
): { text: string; color: string } {
  // For debt payoff months: negative = faster = good, so invertSign=true
  const isPositive = invertSign ? value < 0 : value > 0;
  const isNegative = invertSign ? value > 0 : value < 0;
  const prefix = value > 0 ? '+' : '';
  return {
    text: value === 0 ? '—' : `${prefix}${format(Math.abs(value))}${value < 0 ? (invertSign ? ' faster' : '') : invertSign ? ' slower' : ''}`,
    color:
      value === 0
        ? 'text-gray-400 dark:text-gray-500'
        : isPositive
          ? 'text-green-700 dark:text-green-400'
          : isNegative
            ? 'text-red-600 dark:text-red-400'
            : 'text-gray-700 dark:text-gray-300',
  };
}

function formatMonths(n: number): string {
  return `${n}mo`;
}

export default function ScenarioImpactCard({ inputs, breakdown }: ScenarioImpactCardProps) {
  const [savedBudgets, setSavedBudgets] = useState<NamedBudget[]>([]);
  const [selectedKey, setSelectedKey] = useState<ScenarioKey | ''>('');

  // Load saved budgets from localStorage on mount
  useEffect(() => {
    setSavedBudgets(loadNamedBudgets());
  }, []);

  // Resolve selected inputs from key
  const selectedInputs = useMemo((): BudgetInputs | null => {
    if (!selectedKey) return null;
    if (selectedKey.startsWith('preset:')) {
      const presetId = selectedKey.slice('preset:'.length);
      const preset = SCENARIO_PRESETS.find((p) => p.id === presetId);
      return preset ? applyScenarioPreset(preset.inputs) : null;
    }
    if (selectedKey.startsWith('saved:')) {
      const savedId = selectedKey.slice('saved:'.length);
      return savedBudgets.find((b) => b.id === savedId)?.inputs ?? null;
    }
    return null;
  }, [selectedKey, savedBudgets]);

  const selectedLabel = useMemo((): string => {
    if (!selectedKey) return 'Scenario';
    if (selectedKey.startsWith('preset:')) {
      const id = selectedKey.slice('preset:'.length);
      return SCENARIO_PRESETS.find((p) => p.id === id)?.name ?? 'Scenario';
    }
    const id = selectedKey.slice('saved:'.length);
    return savedBudgets.find((b) => b.id === id)?.name ?? 'Scenario';
  }, [selectedKey, savedBudgets]);

  const comparison = useMemo(() => {
    if (!selectedInputs) return null;
    return compareScenarioImpact(inputs, selectedInputs, {
      baseLabel: 'Current',
      altLabel: selectedLabel,
      baseBreakdown: breakdown,
    });
  }, [inputs, selectedInputs, breakdown, selectedLabel]);

  const hasOptions = SCENARIO_PRESETS.length > 0 || savedBudgets.length > 0;

  return (
    <BudgetCard title="Scenario Impact Comparator" accent="purple">
      <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
        Compare your current budget against any saved scenario or preset. See the financial impact
        at 3, 6, and 12 months across free cash flow, savings, debt payoff, and net worth.
      </p>

      {/* ── Scenario picker ── */}
      <div className="mb-4">
        <label htmlFor="sic-picker" className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1.5">
          Compare current budget against
        </label>
        <select
          id="sic-picker"
          value={selectedKey}
          onChange={(e) => setSelectedKey(e.target.value as ScenarioKey | '')}
          className="w-full text-sm border border-gray-200 dark:border-gray-700 rounded px-3 py-1.5 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200"
        >
          <option value="">— choose a scenario —</option>
          {SCENARIO_PRESETS.length > 0 && (
            <optgroup label="Stock presets">
              {SCENARIO_PRESETS.map((p) => (
                <option key={p.id} value={`preset:${p.id}`}>
                  {p.name}
                </option>
              ))}
            </optgroup>
          )}
          {savedBudgets.length > 0 && (
            <optgroup label="Saved budgets">
              {savedBudgets.map((b) => (
                <option key={b.id} value={`saved:${b.id}`}>
                  {b.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        {!hasOptions && (
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
            Save a named budget or select a stock preset to compare.
          </p>
        )}
      </div>

      {/* ── Impact table ── */}
      {comparison ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-700">
                <th className="text-left py-2 text-xs font-medium text-gray-500 dark:text-gray-400 pr-3">
                  Horizon
                </th>
                <th className="text-right py-2 text-xs font-medium text-gray-500 dark:text-gray-400 pl-3">
                  Δ Free Cash Flow
                </th>
                <th className="text-right py-2 text-xs font-medium text-gray-500 dark:text-gray-400 pl-3">
                  Δ Savings
                </th>
                <th className="text-right py-2 text-xs font-medium text-gray-500 dark:text-gray-400 pl-3">
                  Δ Debt Payoff
                </th>
                <th className="text-right py-2 text-xs font-medium text-gray-500 dark:text-gray-400 pl-3">
                  Δ Net Worth
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
              {comparison.horizons.map((h: ScenarioImpactHorizon) => {
                const fcf = deltaCell(h.deltaFreeCashFlow, formatCurrency);
                const savings = deltaCell(h.deltaSavings, formatCurrency);
                const debt = h.deltaDebtPayoffMonths !== null
                  ? deltaCell(h.deltaDebtPayoffMonths, formatMonths, true)
                  : { text: 'n/a', color: 'text-gray-400 dark:text-gray-500' };
                const nw = deltaCell(h.deltaNetWorth, formatCurrency);

                return (
                  <tr key={h.months}>
                    <td className="py-2 font-medium text-gray-700 dark:text-gray-300 pr-3 whitespace-nowrap">
                      {h.months} months
                    </td>
                    <td className={`py-2 text-right tabular-nums pl-3 font-medium ${fcf.color}`}>
                      {fcf.text}
                    </td>
                    <td className={`py-2 text-right tabular-nums pl-3 font-medium ${savings.color}`}>
                      {savings.text}
                    </td>
                    <td className={`py-2 text-right tabular-nums pl-3 font-medium ${debt.color}`}>
                      {debt.text}
                    </td>
                    <td className={`py-2 text-right tabular-nums pl-3 font-medium ${nw.color}`}>
                      {nw.text}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Legend */}
          <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Positive deltas (
              <span className="text-green-700 dark:text-green-400 font-medium">green</span>) mean{' '}
              <strong>{comparison.altLabel}</strong> is better. Negative (
              <span className="text-red-600 dark:text-red-400 font-medium">red</span>) mean{' '}
              <strong>Current</strong> is better. Debt payoff: negative months = faster payoff.
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-gray-200 dark:border-gray-700 p-6 text-center">
          <p className="text-sm text-gray-400 dark:text-gray-500">
            Select a scenario above to see the 3/6/12-month impact comparison.
          </p>
        </div>
      )}
    </BudgetCard>
  );
}
