import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';

export const metadata: Metadata = buildMetadata({
  title: 'DynamicBudget — 12-Month Financial Forecast & Budget Planner',
  description:
    'Free, privacy-first budget planner with 2027 tax tables, 12-month pro forma forecasting, actuals reconciliation, and AI assistant integration. No sign-up. Everything in your browser.',
  path: '/',
});

const FEATURES = [
  {
    icon: '🔮',
    title: '12-Month Pro Forma Forecast',
    description:
      'Project your free cash flow a full year forward from today\'s budget drivers. Adjust income growth (raises) and expense growth (inflation), layer in bonuses or large purchases, then log actuals to see real variance vs plan — in dollars.',
    badge: 'New',
  },
  {
    icon: '🎛️',
    title: 'Sensitivity & Scenario Analysis',
    description:
      'Slide income growth from 0–20% and expense inflation from 0–10% to see your 12-month FCF shift live. Compare any two scenarios side-by-side at 3-, 6-, and 12-month horizons for Δ FCF, Δ savings, Δ debt payoff, and Δ net worth.',
    badge: 'New',
  },
  {
    icon: '🏦',
    title: '55/5/10/15/15 Balanced Paycheck',
    description:
      'Apply the balanced paycheck framework with one click: essentials ≤ 55%, 5% guilt-free fun, 10% debt or emergency fund, 15% short-term goals, 15% long-term investing. Auto Balance enforces the split for your exact income.',
    badge: 'New',
  },
  {
    icon: '💵',
    title: '2027 Federal & State Tax Engine',
    description:
      'Official 2027 brackets from IRS Rev. Proc. 2026-35 — 401(k) $25,500, IRA $7,500, HSA $4,500/$9,000, SS wage base $192,300. All 50 states + D.C., plus Roth, traditional IRA, HSA, ESPP/RSU, and bonus income.',
  },
  {
    icon: '🤖',
    title: 'AI Assistant Integration (MCP)',
    description:
      'Claude, ChatGPT, and other AI assistants can query your budget data through the DynamicBudget MCP server: monthly budgets, state relocation impact, retirement projections, recommendations, scenario comparison, and 12-month FCF forecasts.',
    badge: 'New',
  },
  {
    icon: '🧾',
    title: 'Receipt Capture',
    description:
      'Paste any receipt\'s text — the app extracts merchant, date, amount, and category automatically with confidence indicators. Review, edit if needed, and add to your spending history in one tap.',
    badge: 'New',
  },
  {
    icon: '⚖️',
    title: 'Multi-Scenario Comparison',
    description:
      'Compare your live budget against built-in presets (Saver Mode, Parents Mode, Balanced Paycheck) or any saved budget — side-by-side health scores, tax deltas, and free cash flow at a glance.',
  },
  {
    icon: '💳',
    title: 'Debt Payoff Planner',
    description:
      'Avalanche vs snowball strategy selector with a full month-by-month amortization chart, total interest cost per account, and payoff timeline. Add extra payments to watch the chart compress.',
  },
  {
    icon: '📈',
    title: 'Net Worth Bridge',
    description:
      'See how your wealth grows over 12, 24, or 36 months — stacked areas showing starting balance, monthly contributions (401k/IRA/HSA + taxable), and investment growth at a configurable annual return.',
  },
  {
    icon: '🗓️',
    title: 'Paycheck Calculator',
    description:
      'Per-paycheck deduction waterfall — gross → pre-tax deductions → taxes → take-home — for weekly, biweekly, semimonthly, or monthly pay. Includes per-paycheck budget allocation with spend-ratio bars.',
  },
  {
    icon: '🌍',
    title: 'Cost-of-Living Comparison',
    description:
      'Instantly see what your salary is worth in a new city using MERIC cost-of-living indices across all 50 states. One-click expense scaling adjusts your entire budget to the target city.',
  },
  {
    icon: '🔒',
    title: 'Private by Design',
    description:
      'No sign-up required. All data lives in your browser\'s localStorage — nothing is ever sent to a server. Optional GitHub sign-in for cross-device sync via Gists when you\'re ready.',
  },
];

const STEPS = [
  {
    number: '01',
    title: 'Enter your numbers',
    description:
      'Salary, state, filing status, retirement contributions — the tax engine calculates your real 2027 take-home in real time. Add expenses, savings goals, and debt.',
  },
  {
    number: '02',
    title: 'Get your 12-month forecast',
    description:
      'Your budget becomes a rolling pro forma. Project free cash flow forward, model raises and inflation with sliders, and add one-time events like bonuses or large purchases.',
  },
  {
    number: '03',
    title: 'Track actuals. Measure impact.',
    description:
      'Log what actually happened each month — the app reconciles actuals against your forecast and shows the variance in dollars with plain-language explanations.',
  },
];

const BADGES = [
  { label: '2027 Tax Tables', color: 'sky' },
  { label: 'Pro Forma Engine', color: 'violet' },
  { label: 'MCP-Compatible', color: 'emerald' },
  { label: 'No Sign-up', color: 'slate' },
  { label: 'Open Source', color: 'slate' },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-slate-50 dark:bg-gray-900">
      {/* ── Nav ── */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-gray-700 dark:bg-gray-900/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <span className="text-lg font-bold text-sky-600 dark:text-sky-400">DynamicBudget</span>
          <nav className="flex items-center gap-4 text-sm font-medium">
            <Link
              href="/learn"
              className="text-slate-600 transition hover:text-slate-900 dark:text-gray-400 dark:hover:text-white"
            >
              Learn
            </Link>
            <Link
              href="/app"
              className="rounded-full bg-sky-600 px-4 py-2 text-white transition hover:bg-sky-700"
            >
              Open Planner
            </Link>
          </nav>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-28">
        {/* Badge strip */}
        <div className="mb-6 flex flex-wrap justify-center gap-2">
          {BADGES.map((b) => (
            <span
              key={b.label}
              className={`rounded-full border px-3 py-1 text-xs font-semibold
                ${b.color === 'sky'
                  ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-900/30 dark:text-sky-400'
                  : b.color === 'violet'
                    ? 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-900/30 dark:text-violet-400'
                    : b.color === 'emerald'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400'
                      : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400'
                }`}
            >
              {b.label}
            </span>
          ))}
        </div>

        <h1 className="mt-2 text-4xl font-extrabold leading-tight text-slate-900 dark:text-white sm:text-5xl lg:text-6xl">
          Not just a budget.{' '}
          <span className="text-sky-600 dark:text-sky-400">A living financial plan.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600 dark:text-gray-300">
          DynamicBudget models your 2027 taxes, builds a 12-month pro forma forecast, reconciles
          actuals against plan, and shows the real dollar impact of every financial decision —
          entirely in your browser, no account needed.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link
            href="/app"
            className="rounded-full bg-sky-600 px-8 py-3.5 text-base font-semibold text-white shadow-lg transition hover:bg-sky-700 hover:shadow-sky-200 dark:hover:shadow-sky-900"
          >
            Open the Planner →
          </Link>
          <Link
            href="/learn"
            className="rounded-full border border-slate-300 px-8 py-3.5 text-base font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            Learn Budgeting Concepts
          </Link>
        </div>
        <p className="mt-6 text-xs text-slate-400 dark:text-gray-500">
          All calculations happen locally in your browser. Your data never leaves your device.
        </p>
      </section>

      {/* ── Pro Forma Spotlight ── */}
      <section className="bg-gradient-to-br from-violet-600 to-sky-600 py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="grid gap-10 md:grid-cols-2 md:items-center">
            <div>
              <p className="text-sm font-semibold uppercase tracking-widest text-violet-200">
                The Pro Forma Engine
              </p>
              <h2 className="mt-3 text-3xl font-bold text-white sm:text-4xl">
                Your budget, 12 months into the future
              </h2>
              <p className="mt-4 text-base text-violet-100">
                Every number you enter becomes a driver. DynamicBudget projects your free cash flow
                month-by-month, compounding raises and inflation, then compares forecast to reality
                when you log actuals.
              </p>
            </div>
            <ul className="space-y-4">
              {[
                ['🎛️', 'Sensitivity sliders', 'Income growth 0–20% · Expense growth 0–10%'],
                ['🗓️', 'One-time event editor', 'Model bonuses, large purchases, job changes'],
                ['🔄', 'Actuals reconciliation', 'Log real income/expenses → see $ variance vs plan'],
                ['📊', 'Net worth bridge', 'Contributions + market growth projected 12–36 months'],
                ['⚖️', 'Scenario impact', 'Δ FCF / Δ savings / Δ debt payoff at 3, 6, 12 months'],
              ].map(([icon, title, detail]) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="text-xl" aria-hidden="true">{icon}</span>
                  <div>
                    <p className="text-sm font-semibold text-white">{title}</p>
                    <p className="text-xs text-violet-200">{detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="bg-white py-16 dark:bg-gray-800">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-bold text-slate-900 dark:text-white">
            How it works
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-base text-slate-500 dark:text-gray-400">
            From your first number to a living 12-month financial picture in minutes.
          </p>
          <div className="mt-12 grid gap-8 sm:grid-cols-3">
            {STEPS.map((step) => (
              <div key={step.number} className="text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-xl font-extrabold text-sky-600 dark:bg-sky-900/30 dark:text-sky-400">
                  {step.number}
                </div>
                <h3 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm text-slate-500 dark:text-gray-400">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section className="py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-bold text-slate-900 dark:text-white">
            Everything in one place
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-base text-slate-500 dark:text-gray-400">
            Built for people who want honest numbers, real forecasts, and tools that actually help.
          </p>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => (
              <div
                key={feat.title}
                className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md dark:border-gray-700 dark:bg-gray-800"
              >
                {feat.badge && (
                  <span className="absolute right-4 top-4 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-700 dark:bg-sky-900/40 dark:text-sky-400">
                    {feat.badge}
                  </span>
                )}
                <span className="text-3xl" aria-hidden="true">{feat.icon}</span>
                <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                  {feat.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-gray-400">
                  {feat.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── MCP callout ── */}
      <section className="bg-slate-900 py-14 dark:bg-black">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center">
          <span className="text-3xl" aria-hidden="true">🤖</span>
          <h2 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
            Ask your AI assistant about your budget
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-400">
            The DynamicBudget MCP server exposes 6 tools so Claude, ChatGPT, and other AI
            assistants can answer questions like{' '}
            <span className="italic text-slate-300">
              &ldquo;If I get a 5% raise and have a $10k bonus in December, what will my free cash
              flow look like next year?&rdquo;
            </span>
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3 text-sm">
            {[
              'Monthly budget breakdown',
              'State relocation analysis',
              'Retirement projections',
              '12-month FCF forecast',
              'Scenario comparison',
              'Financial recommendations',
            ].map((tool) => (
              <span
                key={tool}
                className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-slate-300"
              >
                {tool}
              </span>
            ))}
          </div>
          <a
            href="https://github.com/bmhornback/DynamicBudget/blob/main/MCP_SERVER.md"
            target="_blank"
            rel="noreferrer"
            className="mt-8 inline-block rounded-full border border-slate-600 px-6 py-2.5 text-sm font-medium text-slate-300 transition hover:border-slate-400 hover:text-white"
          >
            MCP Setup Guide →
          </a>
        </div>
      </section>

      {/* ── CTA banner ── */}
      <section className="bg-sky-600 py-16 dark:bg-sky-700">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h2 className="text-3xl font-bold text-white">
            Ready to see your real financial picture?
          </h2>
          <p className="mt-4 text-sky-100">
            No account. No email. No ads. 2027 tax tables, 12-month forecast, MCP integration — just
            open the planner.
          </p>
          <Link
            href="/app"
            className="mt-8 inline-block rounded-full bg-white px-10 py-3.5 text-base font-semibold text-sky-700 shadow transition hover:bg-sky-50"
          >
            Open the Planner →
          </Link>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-slate-200 bg-white py-10 dark:border-gray-700 dark:bg-gray-800">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
            <span className="text-sm font-semibold text-sky-600 dark:text-sky-400">
              DynamicBudget
            </span>
            <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-500 dark:text-gray-400">
              <Link href="/app" className="transition hover:text-slate-900 dark:hover:text-white">
                Planner
              </Link>
              <Link href="/learn" className="transition hover:text-slate-900 dark:hover:text-white">
                Learn
              </Link>
              <a
                href="https://github.com/bmhornback/DynamicBudget/issues/new/choose"
                target="_blank"
                rel="noreferrer"
                className="transition hover:text-slate-900 dark:hover:text-white"
              >
                Feedback
              </a>
              <a
                href="https://github.com/bmhornback/DynamicBudget"
                target="_blank"
                rel="noreferrer"
                className="transition hover:text-slate-900 dark:hover:text-white"
              >
                GitHub
              </a>
            </nav>
            <p className="text-xs text-slate-400 dark:text-gray-500">
              © {new Date().getFullYear()} DynamicBudget. All rights reserved.
            </p>
          </div>
          <p className="mt-6 text-center text-xs text-slate-400 dark:text-gray-500">
            All budget calculations are performed locally in your browser. No personal data is
            collected or transmitted.
          </p>
        </div>
      </footer>
    </main>
  );
}

