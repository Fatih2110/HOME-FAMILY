import test from 'node:test';
import assert from 'node:assert/strict';
import { formatIDR, getGreetingByHour, calculateAgeMonths } from './formatters';
import { interpolateWhoAtMonth, describeWhoPercentileBand } from './whoStandards';
import {
  computeBudgetStatus,
  generateSmartBudgetSuggestions,
  summarizeCashflowByPeriod,
} from './financeAnalytics';
import type { Bill, Budget, Transaction } from '../types';

test('formatIDR formats Indonesian Rupiah with dot separators and negative sign', () => {
  assert.equal(formatIDR(1250000), 'Rp 1.250.000');
  assert.equal(formatIDR(0), 'Rp 0');
  assert.equal(formatIDR(-50000), '-Rp 50.000');
});

test('getGreetingByHour returns accurate Indonesian greetings', () => {
  assert.equal(getGreetingByHour(7), 'Selamat Pagi');
  assert.equal(getGreetingByHour(12), 'Selamat Siang');
  assert.equal(getGreetingByHour(16), 'Selamat Sore');
  assert.equal(getGreetingByHour(21), 'Selamat Malam');
});

test('calculateAgeMonths and WHO growth standards compute accurate references', () => {
  const months = calculateAgeMonths('2025-01-01', '2026-01-01');
  assert.ok(months >= 11.9 && months <= 12.1);

  const ref12 = interpolateWhoAtMonth('L', 'weight', 12);
  assert.equal(ref12.p50, 9.6);
  assert.ok(ref12.p3 < ref12.p50 && ref12.p50 < ref12.p97);

  const band = describeWhoPercentileBand('L', 'weight', 12, 9.6);
  assert.ok(band.includes('rentang kurva referensi'));
});

test('computeBudgetStatus and smart suggestions flag overspending and warnings', () => {
  const budgets: Budget[] = [
    {
      id: 1,
      family_id: 1,
      category: 'Belanja Dapur',
      month_key: '2026-12',
      limit_amount: 2000000,
      created_at: '',
      updated_at: '',
    },
    {
      id: 2,
      family_id: 1,
      category: 'Transportasi',
      month_key: '2026-12',
      limit_amount: 1000000,
      created_at: '',
      updated_at: '',
    },
  ];
  const transactions: Transaction[] = [
    {
      id: 1,
      family_id: 1,
      type: 'pemasukan',
      category: 'Gaji',
      source_or_merchant: 'Kantor',
      amount: 10000000,
      tx_date: '2026-12-01',
      note: '',
      created_at: '',
      updated_at: '',
    },
    {
      id: 2,
      family_id: 1,
      type: 'pengeluaran',
      category: 'Belanja Dapur',
      source_or_merchant: 'Pasar',
      amount: 2200000,
      tx_date: '2026-12-02',
      note: '',
      created_at: '',
      updated_at: '',
    },
    {
      id: 3,
      family_id: 1,
      type: 'pengeluaran',
      category: 'Transportasi',
      source_or_merchant: 'BBM',
      amount: 850000,
      tx_date: '2026-12-03',
      note: '',
      created_at: '',
      updated_at: '',
    },
  ];
  const bills: Bill[] = [
    {
      id: 1,
      family_id: 1,
      name: 'Listrik PLN',
      amount: 500000,
      due_date: '2026-12-20',
      status: 'belum_bayar',
      last_paid_at: null,
      note: '',
      created_at: '',
      updated_at: '',
    },
  ];

  const statuses = computeBudgetStatus(budgets, transactions, '2026-12');
  assert.equal(statuses[0].alertLevel, 'melebihi');
  assert.equal(statuses[0].percentUsed, 110);
  assert.equal(statuses[1].alertLevel, 'hampir_habis');
  assert.equal(statuses[1].percentUsed, 85);

  const suggestions = generateSmartBudgetSuggestions(transactions, budgets, bills, '2026-12');
  assert.ok(suggestions.some((s) => s.title.includes('Melebihi Batas')));
  assert.ok(suggestions.some((s) => s.title.includes('Hampir Habis')));

  const monthlySummary = summarizeCashflowByPeriod(transactions, 'monthly', '2026-12');
  assert.equal(monthlySummary.totalIncome, 10000000);
  assert.equal(monthlySummary.totalExpense, 3050000);
  assert.equal(monthlySummary.incomeSeries[11], 10000000);
});
