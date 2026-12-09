'use client';

import React, { useState, useCallback, useMemo } from 'react';
import type {
  ReceiptCategory,
  ReceiptExtractionResult,
  ReceiptReviewState,
  SpendingEntry,
  SpendingHistory,
} from '@/types/budget';
import {
  confirmReceiptReview,
  createReceiptReviewState,
  createReceiptSpendEntry,
  mapReceiptCategoryToTrackableCategory,
  parseReceiptText,
} from '@/lib/receiptOCR';
import { CATEGORY_CONFIG } from '@/lib/spendingTrends';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const RECEIPT_CATEGORY_LABELS: Record<ReceiptCategory, string> = {
  groceries: 'Groceries',
  food: 'Dining / Food',
  transportation: 'Transportation / Gas',
  health: 'Health / Pharmacy',
  utilities: 'Utilities',
  pets: 'Pets',
  travel: 'Travel',
  subscriptions: 'Subscriptions',
  home: 'Home / Hardware',
  other: 'Other',
};

type ConfidenceLevel = 'high' | 'medium' | 'low';

function confidenceLevel(score: number): ConfidenceLevel {
  if (score >= 0.8) return 'high';
  if (score >= 0.5) return 'medium';
  return 'low';
}

const CONFIDENCE_STYLES: Record<ConfidenceLevel, { dot: string; label: string; text: string }> = {
  high:   { dot: 'bg-green-500', label: 'text-green-700 dark:text-green-400', text: 'High confidence' },
  medium: { dot: 'bg-amber-400', label: 'text-amber-700 dark:text-amber-400', text: 'Review suggested' },
  low:    { dot: 'bg-red-500',   label: 'text-red-700 dark:text-red-400',     text: 'Low confidence — please verify' },
};

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function ConfidenceBadge({ score }: { score: number }) {
  const level = confidenceLevel(score);
  const styles = CONFIDENCE_STYLES[level];
  return (
    <span className={`flex items-center gap-1 text-xs ${styles.label}`} aria-label={styles.text}>
      <span className={`inline-block w-2 h-2 rounded-full ${styles.dot}`} aria-hidden="true" />
      {styles.text}
    </span>
  );
}

function ReviewField({
  label,
  confidence,
  children,
}: {
  label: string;
  confidence?: number;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1 gap-2">
        <span className="text-xs font-medium text-gray-600 dark:text-gray-400">{label}</span>
        {confidence !== undefined && <ConfidenceBadge score={confidence} />}
      </div>
      {children}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

type Step = 'input' | 'review' | 'done';

interface ReceiptCaptureProps {
  spendingHistory: SpendingHistory | undefined;
  onHistoryChange: (history: SpendingHistory) => void;
}

export default function ReceiptCapture({
  spendingHistory,
  onHistoryChange,
}: ReceiptCaptureProps) {
  const [step, setStep] = useState<Step>('input');
  const [rawText, setRawText] = useState('');
  const [extraction, setExtraction] = useState<ReceiptExtractionResult | null>(null);

  // Editable review fields
  const [editedMerchant, setEditedMerchant] = useState('');
  const [editedDate, setEditedDate] = useState(todayISO());
  const [editedAmount, setEditedAmount] = useState('');
  const [editedTax, setEditedTax] = useState('');
  const [editedCategory, setEditedCategory] = useState<ReceiptCategory>('other');

  const [lastEntry, setLastEntry] = useState<SpendingEntry | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Derived: what TrackableCategory will this produce in spending history
  const trackableCategory = useMemo(
    () => mapReceiptCategoryToTrackableCategory(editedCategory, editedMerchant),
    [editedCategory, editedMerchant]
  );

  // ── Step 1 → 2: Parse ────────────────────────────────────────────────────
  const handleParse = useCallback(() => {
    setError(null);
    if (!rawText.trim()) {
      setError('Paste some receipt text above.');
      return;
    }
    try {
      const result = parseReceiptText(rawText);
      setExtraction(result);
      setEditedMerchant(result.merchant.value === 'Unknown merchant' ? '' : result.merchant.value);
      setEditedDate(result.date?.value ?? todayISO());
      setEditedAmount(result.total?.value != null ? result.total.value.toFixed(2) : '');
      setEditedTax(result.tax?.value != null ? result.tax.value.toFixed(2) : '');
      setEditedCategory(result.category.value);
      setStep('review');
    } catch {
      setError('Could not parse the receipt text. Please check the format and try again.');
    }
  }, [rawText]);

  // ── Step 2 → 3: Confirm ──────────────────────────────────────────────────
  const handleConfirm = useCallback(() => {
    setError(null);
    if (!extraction) return;
    if (!spendingHistory) {
      setError('Spending history is unavailable right now. Please try again.');
      return;
    }

    const amount = parseFloat(editedAmount);
    const parsedTax = editedTax ? parseFloat(editedTax) : undefined;
    if (!editedMerchant.trim()) { setError('Merchant name is required.'); return; }
    if (!editedDate) { setError('Date is required.'); return; }
    if (isNaN(amount) || amount <= 0) { setError('Enter a valid amount greater than 0.'); return; }

    try {
      const review = createReceiptReviewState(
        extraction,
        {
          merchant: editedMerchant.trim(),
          date: editedDate,
          total: amount,
          tax: parsedTax !== undefined && !Number.isNaN(parsedTax) ? parsedTax : undefined,
          category: editedCategory,
        },
        { confirmed: false }
      );
      const confirmed = confirmReceiptReview(review);
      const { entry, history } = createReceiptSpendEntry(confirmed, {
        history: spendingHistory,
        note: `Receipt: ${editedMerchant.trim()}`,
      });
      onHistoryChange(history);
      setLastEntry(entry);
      setStep('done');
    } catch (err) {
      setError(`Failed to add entry: ${err instanceof Error ? err.message : String(err)}`);
    }
  }, [extraction, spendingHistory, editedMerchant, editedDate, editedAmount, editedTax, editedCategory, onHistoryChange]);

  // ── Reset ────────────────────────────────────────────────────────────────
  const handleReset = useCallback(() => {
    setStep('input');
    setRawText('');
    setExtraction(null);
    setLastEntry(null);
    setError(null);
    setEditedDate(todayISO());
  }, []);

  const inputCls = 'w-full text-sm border border-gray-200 dark:border-gray-700 rounded px-2.5 py-1.5 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-400';

  // ── Step 1: Input ────────────────────────────────────────────────────────
  if (step === 'input') {
    return (
      <div className="bg-white rounded-lg border border-gray-200 dark:border-gray-700 p-5">
        <h2 className="text-base font-bold text-gray-900 dark:text-gray-100 mb-1">
          🧾 Receipt Capture
        </h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
          Paste the text from a receipt and the app will extract the merchant, date, amount, and
          category automatically.
        </p>

        <label
          htmlFor="receipt-text"
          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1"
        >
          Receipt text
        </label>
        <textarea
          id="receipt-text"
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          rows={8}
          placeholder={'Starbucks\n123 Main St\n12/09/2026\nLatte        $5.75\nTax          $0.52\nTotal        $6.27'}
          className={`${inputCls} resize-y font-mono text-xs leading-5`}
          aria-label="Paste receipt text here"
        />

        {error && (
          <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>
        )}

        <button
          type="button"
          onClick={handleParse}
          disabled={!rawText.trim()}
          className="mt-3 w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:cursor-not-allowed text-white text-sm font-medium py-2 rounded-lg transition-colors"
        >
          Extract receipt details →
        </button>
      </div>
    );
  }

  // ── Step 2: Review ───────────────────────────────────────────────────────
  if (step === 'review' && extraction) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 dark:border-gray-700 p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
            🧾 Review & Confirm
          </h2>
          <button
            type="button"
            onClick={() => setStep('input')}
            className="text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            ← Back
          </button>
        </div>

        {extraction.needsReview && (
          <div className="mb-4 p-2.5 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/50 rounded-lg text-xs text-amber-700 dark:text-amber-400">
            ⚠️ Some fields have low confidence — please verify before confirming.
          </div>
        )}

        <div className="space-y-3">
          {/* Merchant */}
          <ReviewField label="Merchant" confidence={extraction.merchant.confidence}>
            <input
              type="text"
              value={editedMerchant}
              onChange={(e) => setEditedMerchant(e.target.value)}
              placeholder="e.g. Starbucks"
              className={inputCls}
              aria-label="Merchant name"
            />
          </ReviewField>

          {/* Date */}
          <ReviewField
            label="Date"
            confidence={extraction.date?.confidence ?? 0.3}
          >
            <input
              type="date"
              value={editedDate}
              onChange={(e) => setEditedDate(e.target.value)}
              className={inputCls}
              aria-label="Receipt date"
            />
          </ReviewField>

          {/* Amount + Tax side by side */}
          <div className="grid grid-cols-2 gap-3">
            <ReviewField label="Total amount ($)" confidence={extraction.total?.confidence ?? 0.3}>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step={0.01}
                value={editedAmount}
                onChange={(e) => setEditedAmount(e.target.value)}
                placeholder="0.00"
                className={inputCls}
                aria-label="Total amount"
              />
            </ReviewField>
            <ReviewField label="Tax ($) — optional" confidence={extraction.tax?.confidence}>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step={0.01}
                value={editedTax}
                onChange={(e) => setEditedTax(e.target.value)}
                placeholder="0.00"
                className={inputCls}
                aria-label="Tax amount"
              />
            </ReviewField>
          </div>

          {/* Category */}
          <ReviewField label="Receipt category" confidence={extraction.category.confidence}>
            <select
              value={editedCategory}
              onChange={(e) => setEditedCategory(e.target.value as ReceiptCategory)}
              className={inputCls}
              aria-label="Receipt category"
            >
              {(Object.entries(RECEIPT_CATEGORY_LABELS) as [ReceiptCategory, string][]).map(
                ([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                )
              )}
            </select>
          </ReviewField>

          {/* Spending category preview */}
          <div className="rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-900/40 p-2.5 text-xs">
            <span className="text-gray-600 dark:text-gray-400">Will be logged as: </span>
            <span className="font-medium text-blue-700 dark:text-blue-400">
              {CATEGORY_CONFIG[trackableCategory]?.label ?? trackableCategory}
            </span>
            <span className="text-gray-500 dark:text-gray-500"> in your spending history</span>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setStep('input')}
            className="text-sm border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            ← Edit text
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="text-sm bg-green-600 hover:bg-green-700 text-white font-medium py-2 rounded-lg transition-colors"
          >
            ✓ Add to spending
          </button>
        </div>
      </div>
    );
  }

  // ── Step 3: Done ─────────────────────────────────────────────────────────
  return (
    <div className="bg-white rounded-lg border border-gray-200 dark:border-gray-700 p-5">
      <div className="text-center py-2">
        <span className="text-3xl" aria-hidden="true">✅</span>
        <p className="mt-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
          Receipt added!
        </p>
        {lastEntry && (
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {lastEntry.note} · ${lastEntry.amount.toFixed(2)} ·{' '}
            {CATEGORY_CONFIG[lastEntry.category]?.label ?? lastEntry.category}
          </p>
        )}
        <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
          It will appear in your Trends view.
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleReset}
          className="text-sm bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 rounded-lg transition-colors"
        >
          Scan another receipt
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="text-sm border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 py-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
        >
          Done
        </button>
      </div>
    </div>
  );
}
