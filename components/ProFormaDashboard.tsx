'use client';

import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  ComposedChart,
  Line,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import type {
  BudgetBreakdown,
  BudgetInputs,
  ProFormaActualsEntry,
  ProFormaMonthlyProjection,
  ProFormaOneTimeEvent,
} from '@/types/budget';
import { formatCurrency } from '@/lib/formatters';
import {
  buildProFormaForecast,
  summarizeProFormaImpact,
  explainVariance,
  getAnchorMonth,
  addForecastMonths,
} from '@/lib/proForma';
import { calculateIrregularIncomeAnalysis } from '@/lib/irregularIncome';
import { saveProFormaState, loadProFormaState, clearProFormaState, exportForecastAsCSV, triggerDownload, todayDateStr } from '@/lib/storage';
import BudgetCard from './BudgetCard';

function formatMonthLabel(month: string): string {
  const [year, m] = month.split('-');
  return new Date(Date.UTC(Number(year), Number(m) - 1, 1)).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatMonthShort(month: string): string {
  const [year, m] = month.split('-');
  return new Date(Date.UTC(Number(year), Number(m) - 1, 1)).toLocaleDateString('en-US', {
    month: 'short',
    timeZone: 'UTC',
  });
}

/** For the chart x-axis: show year on the first point and on every January. */
function formatChartLabel(month: string, index: number): string {
  const [year, m] = month.split('-');
  const monthNum = Number(m);
  const showYear = index === 0 || monthNum === 1;
  return new Date(Date.UTC(Number(year), monthNum - 1, 1)).toLocaleDateString('en-US', {
    month: 'short',
    ...(showYear ? { year: '2-digit' } : {}),
    timeZone: 'UTC',
  });
}

function formatYAxis(value: number): string {
  if (Math.abs(value) >= 1_000) return `$${(value / 1_000).toFixed(0)}K`;
  return `$${value}`;
}

interface ProFormaDashboardProps {
  inputs: BudgetInputs;
  breakdown: BudgetBreakdown;
}

type EventFormState = {
  monthOffset: number;
  amount: string;
  type: 'income' | 'expense';
  label: string;
};

export default function ProFormaDashboard({ inputs, breakdown }: ProFormaDashboardProps) {
  const anchor = useMemo(() => getAnchorMonth(), []);

  const irregularAnalysis = useMemo(
    () =>
      inputs.incomeVariabilityPercent > 0
        ? calculateIrregularIncomeAnalysis(inputs, breakdown)
        : null,
    [inputs, breakdown]
  );
  const p25Breakdown = useMemo(
    () => irregularAnalysis?.scenarios.find((s) => s.percentile === 25)?.breakdown ?? null,
    [irregularAnalysis]
  );
  const p75Breakdown = useMemo(
    () => irregularAnalysis?.scenarios.find((s) => s.percentile === 75)?.breakdown ?? null,
    [irregularAnalysis]
  );

  // ── Load persisted state once on mount ────────────────────────────────
  const [incomeGrowth, setIncomeGrowth] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    return loadProFormaState()?.incomeGrowthRate ?? 0;
  });
  const [expenseGrowth, setExpenseGrowth] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    return loadProFormaState()?.expenseGrowthRate ?? 0;
  });

  // ── One-time events ────────────────────────────────────────────────────
  const [oneTimeEvents, setOneTimeEvents] = useState<ProFormaOneTimeEvent[]>(() => {
    if (typeof window === 'undefined') return [];
    return loadProFormaState()?.oneTimeEvents ?? [];
  });
  const [eventForm, setEventForm] = useState<EventFormState>({
    monthOffset: 0,
    amount: '',
    type: 'income',
    label: '',
  });
  const [showEvents, setShowEvents] = useState(false);

  // ── Actuals entry ──────────────────────────────────────────────────────
  const [actuals, setActuals] = useState<ProFormaActualsEntry[]>(() => {
    if (typeof window === 'undefined') return [];
    return loadProFormaState()?.actuals ?? [];
  });
  const [showActuals, setShowActuals] = useState(false);

  // ── Persist state to localStorage (debounced 500ms) ───────────────────
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveProFormaState({
        actuals,
        oneTimeEvents,
        incomeGrowthRate: incomeGrowth,
        expenseGrowthRate: expenseGrowth,
        version: 1,
      });
    }, 500);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [actuals, oneTimeEvents, incomeGrowth, expenseGrowth]);

  // ── Actuals table: past 3 months + current month ───────────────────────
  // Shows historical months so users reconcile what actually happened.
  // Month 0 (anchor) = this month; months -3 to -1 = last 3 calendar months.
  const actualsTableMonths = useMemo(
    () => [-3, -2, -1, 0].map((offset) => addForecastMonths(anchor, offset)),
    [anchor]
  );

  const handleActualChange = useCallback(
    (month: string, field: 'actualIncome' | 'actualExpenses', value: string) => {
      const num = parseFloat(value);
      setActuals((prev) => {
        const existing = prev.find((a) => a.month === month);
        if (existing) {
          return prev.map((a) =>
            a.month === month ? { ...a, [field]: isNaN(num) ? undefined : num } : a
          );
        }
        return [...prev, { month, [field]: isNaN(num) ? undefined : num }];
      });
    },
    []
  );

  // ── Forecast ───────────────────────────────────────────────────────────
  // Pass the pre-computed breakdown so buildProFormaForecast skips its own
  // calculateBudgetBreakdown call — avoids a redundant heavy computation on
  // every slider move, event add, or actuals change.
  const forecast = useMemo(
    () =>
      buildProFormaForecast(
        inputs,
        {
          forecastMonths: 12,
          anchorMonth: anchor,
          annualIncomeGrowthRate: incomeGrowth,
          annualExpenseGrowthRate: expenseGrowth,
          oneTimeEvents,
          actuals,
        },
        breakdown
      ),
    [inputs, breakdown, anchor, incomeGrowth, expenseGrowth, oneTimeEvents, actuals]
  );

  const summary = useMemo(() => summarizeProFormaImpact(forecast), [forecast]);

  const p25Forecast = useMemo(
    () =>
      p25Breakdown
        ? buildProFormaForecast(
            inputs,
            { forecastMonths: 12, anchorMonth: anchor, annualIncomeGrowthRate: incomeGrowth, annualExpenseGrowthRate: expenseGrowth, oneTimeEvents, actuals },
            p25Breakdown
          )
        : null,
    [inputs, p25Breakdown, anchor, incomeGrowth, expenseGrowth, oneTimeEvents, actuals]
  );
  const p75Forecast = useMemo(
    () =>
      p75Breakdown
        ? buildProFormaForecast(
            inputs,
            { forecastMonths: 12, anchorMonth: anchor, annualIncomeGrowthRate: incomeGrowth, annualExpenseGrowthRate: expenseGrowth, oneTimeEvents, actuals },
            p75Breakdown
          )
        : null,
    [inputs, p75Breakdown, anchor, incomeGrowth, expenseGrowth, oneTimeEvents, actuals]
  );

  // hasActuals: check both the forecast window AND any past-month actuals
  const hasActuals =
    forecast.some((m) => m.actualFreeCashFlow !== null) ||
    actuals.some((a) => {
      const entry = actuals.find((e) => e.month === a.month);
      return entry?.actualIncome !== undefined && entry?.actualExpenses !== undefined;
    });

  const chartData = useMemo(
    () =>
      forecast.map((m, i) => ({
        label: formatChartLabel(m.month, i),
        projectedFCF: m.projectedFreeCashFlow,
        actualFCF: m.actualFreeCashFlow,
        varianceImpact: m.varianceImpact !== 0 ? m.varianceImpact : null,
        p25FCF: p25Forecast?.[i]?.projectedFreeCashFlow ?? undefined,
        p75FCF: p75Forecast?.[i]?.projectedFreeCashFlow ?? undefined,
      })),
    [forecast, p25Forecast, p75Forecast]
  );

  const hasVariability = inputs.incomeVariabilityPercent > 0;

  // For the actuals table, past months (not in forecast) use today's baseline.
  const getActualsTableRow = useCallback(
    (month: string): ProFormaMonthlyProjection => {
      const forecastRow = forecast.find((f) => f.month === month);
      if (forecastRow) return forecastRow;

      // Past month — construct a virtual row using the current baseline.
      const baselineIncome = breakdown.netMonthlyIncome;
      const baselineExpenses = breakdown.totalAllocated;
      const baselineFCF = breakdown.remainingMonthlyBuffer;
      const entry = actuals.find((a) => a.month === month);
      const actualIncome = entry?.actualIncome ?? null;
      const actualExpenses = entry?.actualExpenses ?? null;
      const actualFreeCashFlow =
        actualIncome !== null && actualExpenses !== null
          ? actualIncome - actualExpenses
          : null;
      const varianceImpact =
        actualFreeCashFlow !== null ? actualFreeCashFlow - baselineFCF : 0;
      return {
        month,
        projectedIncome: baselineIncome,
        projectedExpenses: baselineExpenses,
        projectedFreeCashFlow: baselineFCF,
        actualIncome,
        actualExpenses,
        actualFreeCashFlow,
        varianceImpact,
        cumulativeProjectedFreeCashFlow: 0,
        cumulativeVarianceImpact: 0,
      };
    },
    [forecast, breakdown, actuals]
  );

  // ── Event management ───────────────────────────────────────────────────
  const addEvent = useCallback(() => {
    const amount = parseFloat(eventForm.amount);
    if (isNaN(amount) || amount <= 0 || !eventForm.label.trim()) return;
    setOneTimeEvents((prev) => [
      ...prev,
      {
        monthOffset: eventForm.monthOffset,
        amount,
        type: eventForm.type,
        label: eventForm.label.trim(),
      },
    ]);
    setEventForm((f) => ({ ...f, amount: '', label: '' }));
  }, [eventForm]);

  const removeEvent = useCallback((index: number) => {
    setOneTimeEvents((prev) => prev.filter((_, i) => i !== index));
  }, []);

  // ── Reset all state and clear localStorage ─────────────────────────────
  const handleReset = useCallback(() => {
    setActuals([]);
    setOneTimeEvents([]);
    setIncomeGrowth(0);
    setExpenseGrowth(0);
    clearProFormaState();
    window.setTimeout(() => {
      clearProFormaState();
    }, 600);
  }, []);

  // ── CSV export ─────────────────────────────────────────────────────────
  const handleExportCSV = useCallback(() => {
    const csv = exportForecastAsCSV(forecast);
    triggerDownload(csv, `proforma-forecast-${todayDateStr()}.csv`, 'text/csv');
  }, [forecast]);

  // ── Derived display helpers ────────────────────────────────────────────
  const fcfColor = (val: number) =>
    val >= 0
      ? 'text-green-700 dark:text-green-400'
      : 'text-red-700 dark:text-red-400';

  return (
    <BudgetCard title="12-Month Pro Forma Forecast" accent="blue">
      <div className="flex items-start justify-between gap-2 mb-4">
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Rolling projection of your free cash flow from current budget drivers. Adjust growth rates
          and add one-time events to model raises, bonuses, or large purchases — then log actuals to
          see real variance vs plan.
        </p>
        <div className="flex gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            title="Download forecast as CSV"
            className="text-xs px-2 py-1 rounded border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          >
            ↓ CSV
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="Reset all forecast settings and clear saved state"
            className="text-xs px-2 py-1 rounded border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-red-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
          >
            Reset
          </button>
        </div>
      </div>

      {/* ── Sensitivity Controls ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-100 dark:border-gray-700">
        <div>
          <div className="flex justify-between items-center mb-1">
            <label
              htmlFor="pf-income-growth"
              className="text-xs font-medium text-gray-600 dark:text-gray-400"
            >
              Income growth rate
            </label>
            <span className="text-xs font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
              {(incomeGrowth * 100).toFixed(1)}%/yr
            </span>
          </div>
          <input
            id="pf-income-growth"
            type="range"
            min={0}
            max={20}
            step={0.5}
            value={incomeGrowth * 100}
            onChange={(e) => setIncomeGrowth(parseFloat(e.target.value) / 100)}
            className="w-full accent-blue-600"
            aria-label="Annual income growth rate"
            aria-valuetext={`${(incomeGrowth * 100).toFixed(1)}% per year`}
          />
        </div>
        <div>
          <div className="flex justify-between items-center mb-1">
            <label
              htmlFor="pf-expense-growth"
              className="text-xs font-medium text-gray-600 dark:text-gray-400"
            >
              Expense growth rate
            </label>
            <span className="text-xs font-semibold text-red-600 dark:text-red-400 tabular-nums">
              {(expenseGrowth * 100).toFixed(1)}%/yr
            </span>
          </div>
          <input
            id="pf-expense-growth"
            type="range"
            min={0}
            max={10}
            step={0.25}
            value={expenseGrowth * 100}
            onChange={(e) => setExpenseGrowth(parseFloat(e.target.value) / 100)}
            className="w-full accent-red-500"
            aria-label="Annual expense growth rate"
            aria-valuetext={`${(expenseGrowth * 100).toFixed(1)}% per year`}
          />
        </div>
      </div>

      {hasVariability && (
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
          <span className="font-medium">Income variability {inputs.incomeVariabilityPercent}% set</span> — dashed lines show P25 (bad month) and P75 (good month) FCF scenarios.
        </p>
      )}

      {/* ── Summary Metrics ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <MetricPill
          label="12-Mo FCF"
          value={formatCurrency(summary.totalProjectedFreeCashFlow)}
          colorClass={fcfColor(summary.totalProjectedFreeCashFlow)}
        />
        <MetricPill
          label="Run Rate"
          value={formatCurrency(summary.endingProjectedRunRate)}
          colorClass={fcfColor(summary.endingProjectedRunRate)}
          sub="month 12"
        />
        <MetricPill
          label="Deficit Months"
          value={String(summary.deficitMonthsProjected)}
          colorClass={
            summary.deficitMonthsProjected > 0
              ? 'text-red-700 dark:text-red-400'
              : 'text-green-700 dark:text-green-400'
          }
          sub="of 12"
        />
        <MetricPill
          label="Variance to Plan"
          value={
            summary.totalVarianceImpact === 0
              ? '—'
              : (summary.totalVarianceImpact > 0 ? '+' : '') +
                formatCurrency(summary.totalVarianceImpact)
          }
          colorClass={
            summary.totalVarianceImpact === 0
              ? 'text-gray-500 dark:text-gray-400'
              : fcfColor(summary.totalVarianceImpact)
          }
          sub="actuals vs plan"
        />
      </div>

      {/* ── Chart ── */}
      <div className="w-full h-64 mb-5">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
            <YAxis tickFormatter={formatYAxis} tick={{ fontSize: 11 }} width={58} />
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
            <Legend wrapperStyle={{ fontSize: 12 }} iconType="plainline" iconSize={14} />
            <ReferenceLine y={0} stroke="#9ca3af" strokeDasharray="4 4" />
            {hasActuals && (
              <Bar dataKey="varianceImpact" name="Variance" maxBarSize={18}>
                {chartData.map((entry, i) => (
                  <Cell
                    key={i}
                    fill={(entry.varianceImpact ?? 0) >= 0 ? '#10b981' : '#ef4444'}
                    fillOpacity={0.65}
                  />
                ))}
              </Bar>
            )}
            <Line
              type="monotone"
              dataKey="projectedFCF"
              name="Projected FCF"
              stroke="#3b82f6"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 5 }}
              animationDuration={500}
            />
            {hasActuals && (
              <Line
                type="monotone"
                dataKey="actualFCF"
                name="Actual FCF"
                stroke="#10b981"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={{ r: 4, fill: '#10b981', strokeWidth: 0 }}
                activeDot={{ r: 6 }}
                connectNulls={false}
                animationDuration={500}
              />
            )}
            {hasVariability && p75Forecast && (
              <Line
                type="monotone"
                dataKey="p75FCF"
                name={`P75 (good month, +${inputs.incomeVariabilityPercent}%)`}
                stroke="#86efac"
                strokeWidth={1.5}
                strokeDasharray="5 3"
                dot={false}
                activeDot={{ r: 4 }}
                animationDuration={500}
              />
            )}
            {hasVariability && p25Forecast && (
              <Line
                type="monotone"
                dataKey="p25FCF"
                name={`P25 (bad month, −${inputs.incomeVariabilityPercent}%)`}
                stroke="#fca5a5"
                strokeWidth={1.5}
                strokeDasharray="5 3"
                dot={false}
                activeDot={{ r: 4 }}
                animationDuration={500}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* ── One-Time Events ── */}
      <section className="mb-4" aria-label="One-time events">
        <button
          type="button"
          onClick={() => setShowEvents((v) => !v)}
          className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          aria-expanded={showEvents}
        >
          <span aria-hidden="true">{showEvents ? '▾' : '▸'}</span>
          One-time events
          {oneTimeEvents.length > 0 && (
            <span className="rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-xs px-2 py-0.5">
              {oneTimeEvents.length}
            </span>
          )}
        </button>

        {showEvents && (
          <div className="mt-3 space-y-3">
            {oneTimeEvents.length > 0 && (
              <ul className="space-y-1.5">
                {oneTimeEvents.map((event, i) => (
                  <li
                    key={i}
                    className="flex items-center gap-2 p-2 rounded-lg bg-gray-50 dark:bg-gray-800/50 text-sm"
                  >
                    <span
                      className={
                        event.type === 'income'
                          ? 'font-medium text-green-700 dark:text-green-400'
                          : 'font-medium text-red-600 dark:text-red-400'
                      }
                    >
                      {event.type === 'income' ? '+' : '−'}
                      {formatCurrency(event.amount)}
                    </span>
                    <span className="flex-1 text-gray-700 dark:text-gray-300 truncate">
                      {event.label}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {formatMonthLabel(addForecastMonths(anchor, event.monthOffset))}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeEvent(i)}
                      aria-label={`Remove ${event.label}`}
                      className="text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors text-xs ml-1 shrink-0"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {/* Add event form */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-100 dark:border-blue-900/50">
              <div>
                <label className="block text-xs text-gray-600 dark:text-gray-400 mb-1">
                  Month
                </label>
                <select
                  value={eventForm.monthOffset}
                  onChange={(e) =>
                    setEventForm((f) => ({ ...f, monthOffset: Number(e.target.value) }))
                  }
                  className="w-full text-sm border border-gray-200 dark:border-gray-700 rounded px-2 py-1 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200"
                  aria-label="Event month"
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i} value={i}>
                      {formatMonthLabel(addForecastMonths(anchor, i))}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-600 dark:text-gray-400 mb-1">
                  Type
                </label>
                <select
                  value={eventForm.type}
                  onChange={(e) =>
                    setEventForm((f) => ({ ...f, type: e.target.value as 'income' | 'expense' }))
                  }
                  className="w-full text-sm border border-gray-200 dark:border-gray-700 rounded px-2 py-1 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200"
                  aria-label="Event type"
                >
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-600 dark:text-gray-400 mb-1">
                  Amount ($)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  placeholder="5000"
                  value={eventForm.amount}
                  onChange={(e) => setEventForm((f) => ({ ...f, amount: e.target.value }))}
                  className="w-full text-sm border border-gray-200 dark:border-gray-700 rounded px-2 py-1 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200"
                  aria-label="Event amount in dollars"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-600 dark:text-gray-400 mb-1">
                  Label
                </label>
                <input
                  type="text"
                  placeholder="Year-end bonus"
                  value={eventForm.label}
                  onChange={(e) => setEventForm((f) => ({ ...f, label: e.target.value }))}
                  className="w-full text-sm border border-gray-200 dark:border-gray-700 rounded px-2 py-1 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200"
                  aria-label="Event label"
                />
              </div>
              <div className="col-span-2 sm:col-span-4 flex justify-end">
                <button
                  type="button"
                  onClick={addEvent}
                  disabled={!eventForm.amount || !eventForm.label.trim()}
                  className="text-sm bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 dark:disabled:bg-gray-600 disabled:cursor-not-allowed text-white px-3 py-1 rounded transition-colors"
                >
                  Add event
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ── Actuals Reconciliation ── */}
      <section aria-label="Log actuals for reconciliation">
        <button
          type="button"
          onClick={() => setShowActuals((v) => !v)}
          className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          aria-expanded={showActuals}
        >
          <span aria-hidden="true">{showActuals ? '▾' : '▸'}</span>
          Log actuals — reconcile vs plan
          {hasActuals && (
            <span className="rounded-full bg-green-100 dark:bg-green-900/60 text-green-700 dark:text-green-300 text-xs px-2 py-0.5">
              {actualsTableMonths.filter((m) => {
                const r = getActualsTableRow(m);
                return r.actualFreeCashFlow !== null;
              }).length} logged
            </span>
          )}
        </button>

        {showActuals && (
          <div className="mt-3">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
              Enter actual income and expenses for each month. The chart and variance metrics update
              in real time.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-700">
                    {['Month', 'Actual income', 'Actual expenses', 'FCF', 'vs Plan'].map(
                      (h) => (
                        <th
                          key={h}
                          className={`py-1.5 text-xs font-medium text-gray-500 dark:text-gray-400 ${h === 'Month' ? 'text-left' : 'text-right'}`}
                        >
                          {h}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {actualsTableMonths.map((month) => {
                    const row = getActualsTableRow(month);
                    const actual = actuals.find((a) => a.month === month);
                    const isPastMonth = month < anchor;

                    return (
                      <tr key={month}>
                        <td className="py-2 text-xs text-gray-700 dark:text-gray-300 whitespace-nowrap pr-2">
                          {formatMonthLabel(month)}
                          {isPastMonth && (
                            <span className="ml-1 text-gray-400 dark:text-gray-500 text-xs">(past)</span>
                          )}
                        </td>
                        <td className="py-2 text-right">
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            placeholder={String(Math.round(row.projectedIncome))}
                            value={actual?.actualIncome ?? ''}
                            onChange={(e) =>
                              handleActualChange(month, 'actualIncome', e.target.value)
                            }
                            className="w-28 text-right text-sm border border-gray-200 dark:border-gray-700 rounded px-2 py-0.5 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200"
                            aria-label={`Actual income for ${formatMonthLabel(month)}`}
                          />
                        </td>
                        <td className="py-2 text-right">
                          <input
                            type="number"
                            inputMode="decimal"
                            min={0}
                            placeholder={String(Math.round(row.projectedExpenses))}
                            value={actual?.actualExpenses ?? ''}
                            onChange={(e) =>
                              handleActualChange(month, 'actualExpenses', e.target.value)
                            }
                            className="w-28 text-right text-sm border border-gray-200 dark:border-gray-700 rounded px-2 py-0.5 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200"
                            aria-label={`Actual expenses for ${formatMonthLabel(month)}`}
                          />
                        </td>
                        <td
                          className={`py-2 text-right text-xs tabular-nums font-medium ${row.actualFreeCashFlow === null ? 'text-gray-400 dark:text-gray-500' : fcfColor(row.actualFreeCashFlow)}`}
                        >
                          {row.actualFreeCashFlow !== null
                            ? formatCurrency(row.actualFreeCashFlow)
                            : '—'}
                        </td>
                        <td
                          className={`py-2 text-right text-xs tabular-nums ${row.varianceImpact === 0 && row.actualFreeCashFlow === null ? 'text-gray-400 dark:text-gray-500' : fcfColor(row.varianceImpact)}`}
                        >
                          {row.actualFreeCashFlow !== null
                            ? (row.varianceImpact >= 0 ? '+' : '') +
                              formatCurrency(row.varianceImpact)
                            : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {hasActuals && (
              <div className="mt-3 space-y-1.5 border-t border-gray-100 dark:border-gray-700 pt-3">
                {actualsTableMonths
                  .map((month) => getActualsTableRow(month))
                  .filter((m) => m.actualFreeCashFlow !== null)
                  .map((m) => (
                    <p key={m.month} className="text-xs text-gray-600 dark:text-gray-400">
                      <span className="font-medium text-gray-700 dark:text-gray-300">
                        {formatMonthLabel(m.month)}:
                      </span>{' '}
                      {explainVariance(m)}
                    </p>
                  ))}
              </div>
            )}
          </div>
        )}
      </section>
    </BudgetCard>
  );
}

function MetricPill({
  label,
  value,
  colorClass,
  sub,
}: {
  label: string;
  value: string;
  colorClass: string;
  sub?: string;
}) {
  return (
    <div className="rounded-lg border border-gray-100 dark:border-gray-700 p-3 text-center">
      <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{label}</p>
      <p className={`text-base font-bold tabular-nums leading-tight ${colorClass}`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{sub}</p>}
    </div>
  );
}
