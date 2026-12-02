import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Trash2,
} from 'lucide-react';
import type { ChartConfiguration } from 'chart.js';
import type {
  Bill,
  BillPayment,
  Budget,
  FamilyProfile,
  SavingsGoal,
  ThemeMode,
  Transaction,
} from '../types';
import { apiFetch } from '../lib/apiClient';
import { formatDateID, formatIDR, getCurrentMonthKey, getTodayISO } from '../lib/formatters';
import {
  computeBudgetStatus,
  generateSmartBudgetSuggestions,
  summarizeCashflowByPeriod,
} from '../lib/financeAnalytics';
import { exportFinanceExcel, exportFinancePDF } from '../lib/exportUtils';
import { ChartCanvas } from '../components/ChartCanvas';

interface FinancePageProps {
  family: FamilyProfile;
  theme: ThemeMode;
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  bills: Bill[];
  billPayments: BillPayment[];
  onRefresh: () => Promise<void>;
}

const EXPENSE_CATS = ['Belanja Dapur', 'Tagihan & Utilitas', 'Kebutuhan Anak', 'Transportasi', 'Kesehatan', 'Pendidikan', 'Lainnya'];
const INCOME_CATS = ['Gaji Bulanan', 'Proyek Desain / Bonus', 'Usaha Keluarga', 'Investasi', 'Lainnya'];

export const FinancePage: React.FC<FinancePageProps> = ({
  family,
  theme,
  transactions,
  budgets,
  savingsGoals,
  bills,
  billPayments,
  onRefresh,
}) => {
  const [tab, setTab] = useState<'transaksi' | 'anggaran' | 'tabungan' | 'tagihan' | 'laporan'>('transaksi');
  const [reportPeriod, setReportPeriod] = useState<'daily' | 'monthly' | 'yearly'>('monthly');
  const monthKey = getCurrentMonthKey();
  const currency = family.currency || 'IDR';

  // Transaction form
  const [txType, setTxType] = useState<'pemasukan' | 'pengeluaran'>('pengeluaran');
  const [txCat, setTxCat] = useState('Belanja Dapur');
  const [txSource, setTxSource] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(() => getTodayISO());
  const [txNote, setTxNote] = useState('');

  // Budget form
  const [budgetCat, setBudgetCat] = useState('Belanja Dapur');
  const [budgetLimit, setBudgetLimit] = useState('');

  // Savings form
  const [savName, setSavName] = useState('');
  const [savTarget, setSavTarget] = useState('');
  const [savCurrent, setSavCurrent] = useState('0');
  const [savDate, setSavDate] = useState('');
  const [depositMap, setDepositMap] = useState<Record<number, string>>({});

  // Bill form
  const [billName, setBillName] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDue, setBillDue] = useState(() => getTodayISO());
  const [billNote, setBillNote] = useState('');

  const totalIncome = transactions.filter((t) => t.type === 'pemasukan').reduce((s, t) => s + t.amount, 0);
  const totalExpense = transactions.filter((t) => t.type === 'pengeluaran').reduce((s, t) => s + t.amount, 0);
  const balance = totalIncome - totalExpense;

  const budgetStatuses = useMemo(
    () => computeBudgetStatus(budgets, transactions, monthKey),
    [budgets, transactions, monthKey]
  );

  const smartSuggestions = useMemo(
    () => generateSmartBudgetSuggestions(transactions, budgets, bills, monthKey),
    [transactions, budgets, bills, monthKey]
  );

  const cashflowChartConfig = useMemo<ChartConfiguration>(() => {
    const isDark = theme === 'dark';
    const textCol = isDark ? '#CBD5E1' : '#4A5A70';
    const gridCol = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(22,42,69,0.08)';
    const summary = summarizeCashflowByPeriod(transactions, reportPeriod, monthKey);
    return {
      type: 'bar',
      data: {
        labels: summary.labels.length > 0 ? summary.labels : ['Belum ada data'],
        datasets: [
          {
            label: 'Pemasukan',
            data: summary.labels.length > 0 ? summary.incomeSeries : [0],
            backgroundColor: '#16A34A',
            borderRadius: 6,
          },
          {
            label: 'Pengeluaran',
            data: summary.labels.length > 0 ? summary.expenseSeries : [0],
            backgroundColor: isDark ? '#60A5FA' : '#3B6998',
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { ticks: { color: textCol }, grid: { display: false } },
          y: { ticks: { color: textCol }, grid: { color: gridCol } },
        },
        plugins: {
          legend: { labels: { color: textCol } },
        },
      },
    };
  }, [transactions, reportPeriod, monthKey, theme]);

  const categoryDonutConfig = useMemo<ChartConfiguration>(() => {
    const isDark = theme === 'dark';
    const textCol = isDark ? '#CBD5E1' : '#4A5A70';
    const catTotals = new Map<string, number>();
    for (const tx of transactions.filter((t) => t.type === 'pengeluaran')) {
      catTotals.set(tx.category, (catTotals.get(tx.category) || 0) + tx.amount);
    }
    const labels = Array.from(catTotals.keys());
    const values = Array.from(catTotals.values());
    const lightPalette = ['#162A45', '#3B6998', '#60A5FA', '#D97706', '#15803D', '#64748B', '#9333EA'];
    const darkPalette = ['#60A5FA', '#38BDF8', '#34D399', '#FBBF24', '#F472B6', '#A78BFA', '#94A3B8'];

    return {
      type: 'doughnut',
      data: {
        labels: labels.length > 0 ? labels : ['Belum ada pengeluaran'],
        datasets: [
          {
            data: values.length > 0 ? values : [1],
            backgroundColor:
              values.length > 0
                ? isDark
                  ? darkPalette
                  : lightPalette
                : [isDark ? '#334155' : '#CBD5E1'],
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: textCol, boxWidth: 12 } },
        },
      },
    };
  }, [transactions, theme]);

  const handleAddTx = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/transactions', {
      method: 'POST',
      body: JSON.stringify({
        type: txType,
        category: txCat,
        source_or_merchant: txSource,
        amount: Number(txAmount),
        tx_date: txDate,
        note: txNote,
      }),
    });
    setTxAmount('');
    setTxSource('');
    setTxNote('');
    await onRefresh();
  };

  const handleAddBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/budgets', {
      method: 'POST',
      body: JSON.stringify({
        category: budgetCat,
        month_key: monthKey,
        limit_amount: Number(budgetLimit),
      }),
    });
    setBudgetLimit('');
    await onRefresh();
  };

  const handleAddSaving = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/savings', {
      method: 'POST',
      body: JSON.stringify({
        name: savName,
        target_amount: Number(savTarget),
        current_amount: Number(savCurrent) || 0,
        target_date: savDate || null,
      }),
    });
    setSavName('');
    setSavTarget('');
    setSavCurrent('0');
    await onRefresh();
  };

  const handleAddBill = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/bills', {
      method: 'POST',
      body: JSON.stringify({
        name: billName,
        amount: Number(billAmount),
        due_date: billDue,
        note: billNote,
      }),
    });
    setBillName('');
    setBillAmount('');
    setBillNote('');
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#162A45] dark:text-white">
            Pusat Keuangan Keluarga
          </h1>
          <p className="text-sm text-[#5A6B82] dark:text-slate-400">
            Kelola pemasukan, pengeluaran, anggaran kategori, tabungan, cicilan, serta laporan PDF & Excel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportFinancePDF(family.name, transactions, budgets, savingsGoals, bills, monthKey)
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D8D0C2] bg-white px-3.5 py-2 text-xs font-semibold text-[#162A45] hover:bg-[#FAF8F5] dark:border-[#24344D] dark:bg-[#131F33] dark:text-white cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor PDF
          </button>
          <button
            type="button"
            onClick={() =>
              exportFinanceExcel(family.name, transactions, budgets, savingsGoals, bills)
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#162A45] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E3A5F] dark:bg-[#4B7BEC] cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Ekspor Excel
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E6E0D4] bg-white p-5 dark:border-[#24344D] dark:bg-[#131F33]">
          <p className="text-xs text-[#5A6B82] dark:text-slate-400">Total Pemasukan</p>
          <p className="mt-1.5 font-mono-num text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {formatIDR(totalIncome, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E6E0D4] bg-white p-5 dark:border-[#24344D] dark:bg-[#131F33]">
          <p className="text-xs text-[#5A6B82] dark:text-slate-400">Total Pengeluaran</p>
          <p className="mt-1.5 font-mono-num text-2xl font-bold text-[#B91C1C] dark:text-rose-400">
            {formatIDR(totalExpense, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E6E0D4] bg-white p-5 dark:border-[#24344D] dark:bg-[#131F33]">
          <p className="text-xs text-[#5A6B82] dark:text-slate-400">Saldo Bersih</p>
          <p className="mt-1.5 font-mono-num text-2xl font-bold text-[#162A45] dark:text-white">
            {formatIDR(balance, currency)}
          </p>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#EFEAE0] p-1 dark:bg-[#131F33]">
        {(
          [
            ['transaksi', 'Pemasukan & Pengeluaran'],
            ['anggaran', 'Anggaran Bulanan'],
            ['tabungan', 'Target Tabungan'],
            ['tagihan', 'Cicilan & Tagihan'],
            ['laporan', 'Laporan & Saran Cerdas'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
              tab === k
                ? 'bg-white text-[#162A45] shadow-xs dark:bg-[#1E2E47] dark:text-white'
                : 'text-[#5A6B82] hover:text-[#162A45] dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab === 'transaksi' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="lg:col-span-4 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Catat Transaksi Baru
            </h2>
            <form onSubmit={handleAddTx} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F4F0E8] p-1 dark:bg-[#0B1320]">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('pemasukan');
                    setTxCat(INCOME_CATS[0]);
                  }}
                  className={`rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                    txType === 'pemasukan'
                      ? 'bg-white text-emerald-700 shadow-xs dark:bg-[#1E2E47] dark:text-emerald-400'
                      : 'text-[#5A6B82]'
                  }`}
                >
                  Pemasukan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('pengeluaran');
                    setTxCat(EXPENSE_CATS[0]);
                  }}
                  className={`rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                    txType === 'pengeluaran'
                      ? 'bg-white text-[#B91C1C] shadow-xs dark:bg-[#1E2E47] dark:text-rose-400'
                      : 'text-[#5A6B82]'
                  }`}
                >
                  Pengeluaran
                </button>
              </div>

              <div>
                <label htmlFor="tx-cat" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Kategori
                </label>
                <select
                  id="tx-cat"
                  value={txCat}
                  onChange={(e) => setTxCat(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                >
                  {(txType === 'pemasukan' ? INCOME_CATS : EXPENSE_CATS).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="tx-source" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  {txType === 'pemasukan' ? 'Sumber Pemasukan' : 'Tempat / Keperluan'}
                </label>
                <input
                  id="tx-source"
                  type="text"
                  value={txSource}
                  onChange={(e) => setTxSource(e.target.value)}
                  placeholder={txType === 'pemasukan' ? 'Misal: Gaji Kantor' : 'Misal: Supermarket'}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tx-amount" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                    Nominal (Rp)
                  </label>
                  <input
                    id="tx-amount"
                    type="number"
                    min={100}
                    required
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    placeholder="250000"
                    className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="tx-date" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                    Tanggal
                  </label>
                  <input
                    id="tx-date"
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tx-note" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Catatan
                </label>
                <input
                  id="tx-note"
                  type="text"
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#162A45] py-2.5 text-sm font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Simpan Transaksi
              </button>
            </form>
          </section>

          <section className="lg:col-span-8 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Riwayat Transaksi ({transactions.length})
            </h2>
            {transactions.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#5A6B82] dark:text-slate-400">
                Belum ada transaksi pemasukan atau pengeluaran yang dicatat.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E6E0D4] text-xs text-[#5A6B82] dark:border-[#24344D] dark:text-slate-400">
                      <th className="py-2 pr-3">Tanggal</th>
                      <th className="py-2 pr-3">Kategori & Keterangan</th>
                      <th className="py-2 pr-3 text-right">Nominal</th>
                      <th className="py-2 text-right">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-3 pr-3 font-mono-num text-xs text-[#5A6B82] dark:text-slate-400 whitespace-nowrap">
                          {formatDateID(tx.tx_date)}
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-[#162A45] dark:text-white">
                            {tx.category}
                            {tx.source_or_merchant ? ` · ${tx.source_or_merchant}` : ''}
                          </p>
                          {tx.note && <p className="text-xs text-[#5A6B82] dark:text-slate-400">{tx.note}</p>}
                        </td>
                        <td
                          className={`py-3 pr-3 text-right font-mono-num font-bold whitespace-nowrap ${
                            tx.type === 'pemasukan'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-[#B91C1C] dark:text-rose-400'
                          }`}
                        >
                          {tx.type === 'pemasukan' ? '+' : '-'} {formatIDR(tx.amount, currency)}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/transactions/${tx.id}`, { method: 'DELETE' });
                              await onRefresh();
                            }}
                            className="rounded p-1.5 text-red-700 hover:bg-red-50 dark:text-red-400 cursor-pointer"
                            aria-label={`Hapus transaksi ${tx.category}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'anggaran' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="lg:col-span-4 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Atur Batas Anggaran ({monthKey})
            </h2>
            <form onSubmit={handleAddBudget} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="b-cat" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Kategori Pengeluaran
                </label>
                <select
                  id="b-cat"
                  value={budgetCat}
                  onChange={(e) => setBudgetCat(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                >
                  {EXPENSE_CATS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="b-limit" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Batas Anggaran Bulanan (Rp)
                </label>
                <input
                  id="b-limit"
                  type="number"
                  min={10000}
                  required
                  value={budgetLimit}
                  onChange={(e) => setBudgetLimit(e.target.value)}
                  placeholder="2500000"
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#162A45] py-2.5 text-sm font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
              >
                Simpan Anggaran
              </button>
            </form>
          </section>

          <section className="lg:col-span-8 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Perbandingan Anggaran & Realisasi ({monthKey})
            </h2>
            {budgetStatuses.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#5A6B82] dark:text-slate-400">
                Belum ada anggaran kategori untuk bulan ini.
              </p>
            ) : (
              <div className="mt-4 space-y-5">
                {budgetStatuses.map((st) => (
                  <div key={st.budget.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="font-semibold text-[#162A45] dark:text-white inline-flex items-center gap-2">
                        {st.budget.category}
                        {st.alertLevel !== 'aman' && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {st.alertLevel === 'melebihi' ? 'Melebihi batas!' : 'Hampir habis'}
                          </span>
                        )}
                      </span>
                      <span className="font-mono-num text-xs text-[#4A5A70] dark:text-slate-300">
                        {formatIDR(st.spent, currency)} / {formatIDR(st.budget.limit_amount, currency)} ({st.percentUsed}%)
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EFEAE0] dark:bg-[#0B1320]">
                      <div
                        className={`h-full rounded-full ${
                          st.alertLevel === 'melebihi'
                            ? 'bg-red-600'
                            : st.alertLevel === 'hampir_habis'
                            ? 'bg-amber-500'
                            : 'bg-[#162A45] dark:bg-[#4B7BEC]'
                        }`}
                        style={{ width: `${Math.min(100, st.percentUsed)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'tabungan' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="lg:col-span-4 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Buat Target Tabungan
            </h2>
            <form onSubmit={handleAddSaving} className="mt-4 space-y-3.5">
              <input
                type="text"
                required
                value={savName}
                onChange={(e) => setSavName(e.target.value)}
                placeholder="Nama target (misal: Dana Darurat)"
                aria-label="Nama target tabungan"
                className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
              <input
                type="number"
                min={10000}
                required
                value={savTarget}
                onChange={(e) => setSavTarget(e.target.value)}
                placeholder="Nominal target (Rp)"
                aria-label="Nominal target tabungan"
                className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
              <input
                type="number"
                min={0}
                value={savCurrent}
                onChange={(e) => setSavCurrent(e.target.value)}
                placeholder="Saldo awal terkumpul (Rp)"
                aria-label="Saldo awal tabungan"
                className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
              <input
                type="date"
                value={savDate}
                onChange={(e) => setSavDate(e.target.value)}
                aria-label="Tenggat target tabungan"
                className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-[#162A45] py-2.5 text-sm font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
              >
                Simpan Target
              </button>
            </form>
          </section>

          <section className="lg:col-span-8 space-y-4">
            {savingsGoals.length === 0 ? (
              <div className="rounded-2xl border border-[#E6E0D4] bg-white p-10 text-center text-sm text-[#5A6B82] dark:border-[#24344D] dark:bg-[#131F33] dark:text-slate-400">
                Belum ada target tabungan keluarga.
              </div>
            ) : (
              savingsGoals.map((sg) => {
                const pct = Math.min(100, Math.round((sg.current_amount / Math.max(1, sg.target_amount)) * 100));
                return (
                  <div
                    key={sg.id}
                    className="rounded-2xl border border-[#E6E0D4] bg-white p-5 dark:border-[#24344D] dark:bg-[#131F33]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-bold text-[#162A45] dark:text-white">
                          {sg.name}
                        </h3>
                        <p className="text-xs text-[#5A6B82] dark:text-slate-400">
                          Terkumpul {formatIDR(sg.current_amount, currency)} dari {formatIDR(sg.target_amount, currency)} ({pct}%)
                          {sg.target_date ? ` · Tenggat ${formatDateID(sg.target_date)}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/savings/${sg.id}`, { method: 'DELETE' });
                          await onRefresh();
                        }}
                        className="rounded p-1.5 text-red-700 dark:text-red-400 cursor-pointer"
                        aria-label={`Hapus tabungan ${sg.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#EFEAE0] dark:bg-[#0B1320]">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-3 flex gap-2">
                      <input
                        type="number"
                        min={1000}
                        placeholder="Nominal setoran (Rp)"
                        value={depositMap[sg.id] || ''}
                        onChange={(e) => setDepositMap((p) => ({ ...p, [sg.id]: e.target.value }))}
                        className="flex-1 rounded-lg border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-1.5 text-xs font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const amt = Number(depositMap[sg.id]);
                          if (!amt || amt <= 0) return;
                          await apiFetch(`/api/savings/${sg.id}/deposit`, {
                            method: 'POST',
                            body: JSON.stringify({ amount: amt }),
                          });
                          setDepositMap((p) => ({ ...p, [sg.id]: '' }));
                          await onRefresh();
                        }}
                        className="rounded-lg bg-[#162A45] px-4 py-1.5 text-xs font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
                      >
                        Tambah Setoran
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </div>
      )}

      {tab === 'tagihan' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="lg:col-span-4 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Tambah Cicilan / Tagihan
            </h2>
            <form onSubmit={handleAddBill} className="mt-4 space-y-3.5">
              <input
                type="text"
                required
                value={billName}
                onChange={(e) => setBillName(e.target.value)}
                placeholder="Nama tagihan (misal: Listrik PLN)"
                aria-label="Nama tagihan"
                className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
              <input
                type="number"
                min={1000}
                required
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                placeholder="Nominal (Rp)"
                aria-label="Nominal tagihan"
                className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
              <input
                type="date"
                required
                value={billDue}
                onChange={(e) => setBillDue(e.target.value)}
                aria-label="Tanggal jatuh tempo"
                className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
              <input
                type="text"
                value={billNote}
                onChange={(e) => setBillNote(e.target.value)}
                placeholder="Catatan rekening / autodebet"
                aria-label="Catatan tagihan"
                className="w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-[#162A45] py-2.5 text-sm font-semibold text-white dark:bg-[#4B7BEC] cursor-pointer"
              >
                Simpan Tagihan
              </button>
            </form>
          </section>

          <section className="lg:col-span-8 space-y-6">
            <div className="rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
              <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
                Daftar Tagihan & Cicilan ({bills.length})
              </h2>
              {bills.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#5A6B82] dark:text-slate-400">
                  Belum ada tagihan atau cicilan tercatat.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
                  {bills.map((b) => (
                    <li key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#162A45] dark:text-white">{b.name}</p>
                        <p className="text-xs text-[#5A6B82] dark:text-slate-400">
                          Jatuh tempo {formatDateID(b.due_date)} · {b.status === 'lunas' ? 'Lunas' : 'Belum Bayar'}
                          {b.note ? ` · ${b.note}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-sm font-bold text-[#162A45] dark:text-white">
                          {formatIDR(b.amount, currency)}
                        </span>
                        {b.status === 'belum_bayar' ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/bills/${b.id}/pay`, {
                                method: 'POST',
                                body: JSON.stringify({ record_expense: true }),
                              });
                              await onRefresh();
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Bayar & Catat
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            Terbayar
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/bills/${b.id}`, { method: 'DELETE' });
                            await onRefresh();
                          }}
                          className="rounded p-1.5 text-red-700 dark:text-red-400 cursor-pointer"
                          aria-label={`Hapus tagihan ${b.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
              <h3 className="font-display text-sm font-bold text-[#162A45] dark:text-white">
                Riwayat Pembayaran Tagihan
              </h3>
              {billPayments.length === 0 ? (
                <p className="py-4 text-xs text-[#5A6B82] dark:text-slate-400">Belum ada riwayat pembayaran.</p>
              ) : (
                <ul className="mt-3 divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
                  {billPayments.map((bp) => (
                    <li key={bp.id} className="py-2 flex items-center justify-between text-xs">
                      <span className="text-[#162A45] dark:text-white">
                        {bp.bill_name} · {formatDateID(bp.paid_at)}
                      </span>
                      <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                        {formatIDR(bp.amount, currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'laporan' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="lg:col-span-7 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
                  Grafik Arus Kas ({reportPeriod === 'daily' ? 'Harian' : reportPeriod === 'monthly' ? 'Bulanan' : 'Tahunan'})
                </h2>
                <div className="flex items-center gap-1 rounded-xl bg-[#EFEAE0] p-1 dark:bg-[#0B1320]">
                  {(['daily', 'monthly', 'yearly'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setReportPeriod(p)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        reportPeriod === p
                          ? 'bg-white text-[#162A45] shadow-xs dark:bg-[#1E2E47] dark:text-white'
                          : 'text-[#5A6B82]'
                      }`}
                    >
                      {p === 'daily' ? 'Harian' : p === 'monthly' ? 'Bulanan' : 'Tahunan'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-4">
                <ChartCanvas config={cashflowChartConfig} height={260} testId="finance-cashflow-chart" />
              </div>
            </section>

            <section className="lg:col-span-5 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
              <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
                Distribusi Pengeluaran per Kategori
              </h2>
              <div className="mt-4">
                <ChartCanvas config={categoryDonutConfig} height={260} testId="finance-category-chart" />
              </div>
            </section>
          </div>

          <section className="rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Saran Pengelolaan Anggaran Cerdas (Smart Budget Suggestion)
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {smartSuggestions.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl bg-[#FAF8F5] p-4 dark:bg-[#0B1320]"
                >
                  <p className="text-sm font-bold text-[#162A45] dark:text-white">{s.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#4A5A70] dark:text-slate-300">
                    {s.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
