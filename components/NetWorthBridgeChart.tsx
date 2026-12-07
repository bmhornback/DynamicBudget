'use client';

import React, { useState, useMemo } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import type { BudgetBreakdown, BudgetInputs } from '@/types/budget';
import { formatCurrency } from '@/lib/formatters';
import { buildNetWorthBridge } from '@/lib/proFormaStatements';
import { getAnchorMonth } from '@/lib/proForma';
import BudgetCard from './BudgetCard';

const DEFAULT_GROWTH_RATE = 0.07;
const HORIZON_OPTIONS = [12, 24, 36] as const;

function formatMonthLabel(month: string, showYear: boolean): string {
  const [year, m] = month.split('-');
  return new Date(Date.UTC(Number(year), Number(m) - 1, 1)).toLocaleDateString('en-US', {
    month: 'short',
    ...(showYear ? { year: '2-digit' } : {}),
    timeZone: 'UTC',
  });
}

function formatYAxis(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `$${(value / 1_000).toFixed(0)}K`;
  return `$${value}`;
}

interface NetWorthBridgeChartProps {
  inputs: BudgetInputs;
  breakdown: BudgetBreakdown;
}

export default function NetWorthBridgeChart({ inputs, breakdown }: NetWorthBridgeChartProps) {
  const anchor = useMemo(() => getAnchorMonth(), []);

  const [initialNetWorth, setInitialNetWorth] = useState(0);
  const [growthRate, setGrowthRate] = useState(DEFAULT_GROWTH_RATE);
  const [horizon, setHorizon] = useState<12 | 24 | 36>(12);

  const bridge = useMemo(
    () =>
      buildNetWorthBridge(inputs, breakdown, {
        months: horizon,
        anchorMonth: anchor,
        initialNetWorth,
        annualGrowthRate: growthRate,
      }),
    [inputs, breakdown, anchor, initialNetWorth, growthRate, horizon]
  );

  const chartData = useMemo(
    () =>
      bridge.map((point, i) => {
        const monthNum = Number(point.month.split('-')[1]);
        // Show year on January and on the first point
        const showYear = monthNum === 1 || i === 0;
        const growthComponent = Math.max(
          0,
          point.endingNetWorth - initialNetWorth - point.cumulativeContributions
        );
        return {
          label: formatMonthLabel(point.month, showYear),
          base: initialNetWorth > 0 ? initialNetWorth : undefined,
          contributions: point.cumulativeContributions,
          growth: growthComponent,
          total: point.endingNetWorth,
        };
      }),
    [bridge, initialNetWorth]
  );

  const monthlyContributions = bridge[0]?.monthlyContributions ?? 0;
  const ending = bridge[bridge.length - 1];
  const endingNetWorth = ending?.endingNetWorth ?? initialNetWorth;
  const totalContributions = ending?.cumulativeContributions ?? 0;
  const totalGrowth = Math.max(
    0,
    endingNetWorth - initialNetWorth - totalContributions
  );

  // Empty state: no contributions and no starting balance
  if (monthlyContributions === 0 && initialNetWorth === 0) {
    return (
      <BudgetCard title="Net Worth Bridge" accent="green">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Add savings or investment contributions, or enter a starting net worth above, to see your
          projected wealth trajectory.
        </p>
      </BudgetCard>
    );
  }

  return (
    <BudgetCard title="Net Worth Bridge" accent="green">
      <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
        Projects how your net worth grows over time from your monthly contributions and investment
        returns. Enter your current net worth for a real-baseline view.
      </p>

      {/* ── Controls ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-100 dark:border-gray-700">
        {/* Starting balance */}
        <div>
          <label
            htmlFor="nwb-initial"
            className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1"
          >
            Current net worth ($)
          </label>
          <input
            id="nwb-initial"
            type="number"
            inputMode="decimal"
            min={0}
            placeholder="0"
            value={initialNetWorth === 0 ? '' : initialNetWorth}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              setInitialNetWorth(isNaN(v) ? 0 : Math.max(0, v));
            }}
            className="w-full text-sm border border-gray-200 dark:border-gray-700 rounded px-2 py-1 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200"
          />
        </div>

        {/* Growth rate */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label
              htmlFor="nwb-growth"
              className="text-xs font-medium text-gray-600 dark:text-gray-400"
            >
              Annual growth rate
            </label>
            <span className="text-xs font-semibold text-green-700 dark:text-green-400 tabular-nums">
              {(growthRate * 100).toFixed(1)}%
            </span>
          </div>
          <input
            id="nwb-growth"
            type="range"
            min={0}
            max={15}
            step={0.5}
            value={growthRate * 100}
            onChange={(e) => setGrowthRate(parseFloat(e.target.value) / 100)}
            className="w-full accent-green-600"
            aria-label="Annual portfolio growth rate"
            aria-valuetext={`${(growthRate * 100).toFixed(1)}% per year`}
          />
        </div>

        {/* Horizon */}
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
            Forecast horizon
          </label>
          <div className="flex gap-1">
            {HORIZON_OPTIONS.map((months) => (
              <button
                key={months}
                type="button"
                onClick={() => setHorizon(months)}
                className={`flex-1 text-xs px-2 py-1.5 rounded border transition-colors ${
                  horizon === months
                    ? 'bg-green-600 text-white border-green-600'
                    : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:border-green-400 dark:hover:border-green-600'
                }`}
              >
                {months}mo
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Summary metrics ── */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="rounded-lg border border-gray-100 dark:border-gray-700 p-3 text-center">
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Net worth in {horizon}mo</p>
          <p className="text-base font-bold tabular-nums text-green-700 dark:text-green-400">
            {formatCurrency(endingNetWorth)}
          </p>
        </div>
        <div className="rounded-lg border border-gray-100 dark:border-gray-700 p-3 text-center">
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Your contributions</p>
          <p className="text-base font-bold tabular-nums text-blue-700 dark:text-blue-400">
            {formatCurrency(totalContributions)}
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
            {formatCurrency(monthlyContributions)}/mo
          </p>
        </div>
        <div className="rounded-lg border border-gray-100 dark:border-gray-700 p-3 text-center">
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Market growth</p>
          <p className="text-base font-bold tabular-nums text-green-700 dark:text-green-400">
            {formatCurrency(totalGrowth)}
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
            at {(growthRate * 100).toFixed(1)}%/yr
          </p>
        </div>
      </div>

      {/* ── Stacked area chart ── */}
      <div className="w-full h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
            <YAxis tickFormatter={formatYAxis} tick={{ fontSize: 11 }} width={62} />
            <Tooltip
              formatter={(value, name) => {
                const num = typeof value === 'number' ? value : Number(value);
                return [Number.isFinite(num) ? formatCurrency(num) : '—', String(name)];
              }}
              contentStyle={{
                backgroundColor: 'var(--tooltip-bg,#fff)',
                border: '1px solid #e5e7eb',
                borderRadius: 8,
                fontSize: 12,
              }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {initialNetWorth > 0 && (
              <Area
                type="monotone"
                dataKey="base"
                name="Starting balance"
                stackId="nw"
                stroke="#9ca3af"
                fill="#f3f4f6"
                strokeWidth={0}
              />
            )}
            <Area
              type="monotone"
              dataKey="contributions"
              name="Contributions"
              stackId="nw"
              stroke="#3b82f6"
              fill="#bfdbfe"
              strokeWidth={1.5}
              animationDuration={600}
            />
            <Area
              type="monotone"
              dataKey="growth"
              name="Market growth"
              stackId="nw"
              stroke="#10b981"
              fill="#a7f3d0"
              strokeWidth={1.5}
              animationDuration={600}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Footer note */}
      <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
        <span className="font-medium">Contributions</span> include 401(k), IRA, HSA, taxable
        investments, house fund, and emergency fund.{' '}
        <span className="font-medium">Market growth</span> compounds monthly at the chosen rate on
        the existing balance.
      </p>
    </BudgetCard>
  );
}
