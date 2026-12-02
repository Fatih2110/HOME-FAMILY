import type { Bill, Budget, Transaction } from '../types';
import { formatIDR } from './formatters';

export interface BudgetStatus {
  budget: Budget;
  spent: number;
  remaining: number;
  percentUsed: number;
  alertLevel: 'aman' | 'hampir_habis' | 'melebihi';
}

export function computeBudgetStatus(
  budgets: Budget[],
  transactions: Transaction[],
  monthKey: string
): BudgetStatus[] {
  const monthBudgets = budgets.filter((b) => b.month_key === monthKey);
  return monthBudgets.map((budget) => {
    const spent = transactions
      .filter(
        (t) =>
          t.type === 'pengeluaran' &&
          t.tx_date.startsWith(monthKey) &&
          t.category.toLowerCase() === budget.category.toLowerCase()
      )
      .reduce((acc, t) => acc + t.amount, 0);

    const remaining = budget.limit_amount - spent;
    const percentUsed =
      budget.limit_amount > 0 ? Math.round((spent / budget.limit_amount) * 100) : 0;

    let alertLevel: BudgetStatus['alertLevel'] = 'aman';
    if (percentUsed > 100) {
      alertLevel = 'melebihi';
    } else if (percentUsed >= 80) {
      alertLevel = 'hampir_habis';
    }

    return {
      budget,
      spent,
      remaining,
      percentUsed,
      alertLevel,
    };
  });
}

export interface SmartSuggestion {
  id: string;
  severity: 'info' | 'warning' | 'positive';
  title: string;
  detail: string;
}

export function generateSmartBudgetSuggestions(
  transactions: Transaction[],
  budgets: Budget[],
  bills: Bill[],
  monthKey: string
): SmartSuggestion[] {
  const suggestions: SmartSuggestion[] = [];
  const monthTx = transactions.filter((t) => t.tx_date.startsWith(monthKey));

  const income = monthTx
    .filter((t) => t.type === 'pemasukan')
    .reduce((sum, t) => sum + t.amount, 0);
  const expense = monthTx
    .filter((t) => t.type === 'pengeluaran')
    .reduce((sum, t) => sum + t.amount, 0);

  if (monthTx.length === 0) {
    suggestions.push({
      id: 'no-data',
      severity: 'info',
      title: 'Mulai Catat Transaksi Bulan Ini',
      detail:
        'Tambahkan pemasukan dan pengeluaran bulan berjalan agar HOME NEXUS dapat menyusun saran pengelolaan anggaran keluarga secara otomatis.',
    });
    return suggestions;
  }

  const statuses = computeBudgetStatus(budgets, transactions, monthKey);
  for (const st of statuses) {
    if (st.alertLevel === 'melebihi') {
      suggestions.push({
        id: `over-${st.budget.id}`,
        severity: 'warning',
        title: `Anggaran "${st.budget.category}" Melebihi Batas (${st.percentUsed}%)`,
        detail: `Pengeluaran sudah mencapai ${formatIDR(st.spent)} dari batas ${formatIDR(
          st.budget.limit_amount
        )}. Pertimbangkan menahan belanja non-esensial di kategori ini hingga akhir bulan.`,
      });
    } else if (st.alertLevel === 'hampir_habis') {
      suggestions.push({
        id: `warn-${st.budget.id}`,
        severity: 'warning',
        title: `Anggaran "${st.budget.category}" Hampir Habis (${st.percentUsed}%)`,
        detail: `Sisa anggaran tinggal ${formatIDR(st.remaining)}. Prioritaskan kebutuhan pokok untuk sisa hari di bulan ini.`,
      });
    }
  }

  const unpaidBills = bills
    .filter((b) => b.status === 'belum_bayar')
    .reduce((sum, b) => sum + b.amount, 0);

  if (unpaidBills > 0) {
    const netBalance = income - expense;
    if (netBalance < unpaidBills) {
      suggestions.push({
        id: 'bill-coverage',
        severity: 'warning',
        title: 'Tagihan Belum Lunas Melebihi Surplus Bulan Ini',
        detail: `Total tagihan tertunggak sebesar ${formatIDR(
          unpaidBills
        )}, sedangkan selisih pemasukan-pengeluaran bulan ini ${formatIDR(
          netBalance
        )}. Sisihkan dana cadangan segera.`,
      });
    } else {
      suggestions.push({
        id: 'bill-ready',
        severity: 'info',
        title: 'Dana Mencukupi untuk Tagihan Berjalan',
        detail: `Total tagihan belum bayar ${formatIDR(
          unpaidBills
        )} dapat ditutup oleh arus kas surplus bulan ini sebesar ${formatIDR(netBalance)}.`,
      });
    }
  }

  if (income > 0) {
    const savingsRate = Math.round(((income - expense) / income) * 100);
    if (savingsRate >= 20) {
      suggestions.push({
        id: 'healthy-savings',
        severity: 'positive',
        title: `Rasio Tabungan Sehat (${savingsRate}%)`,
        detail: `Keluarga berhasil menjaga surplus sebesar ${formatIDR(
          income - expense
        )} (${savingsRate}% dari pemasukan). Alokasikan sebagian ke Target Tabungan agar makin cepat tercapai.`,
      });
    } else if (savingsRate >= 0) {
      suggestions.push({
        id: 'low-savings',
        severity: 'info',
        title: `Rasio Tabungan Masih ${savingsRate}%`,
        detail: `Target ideal tabungan keluarga adalah minimal 20% dari pemasukan (${formatIDR(
          income * 0.2
        )}). Coba evaluasi kategori pengeluaran terbesar Anda.`,
      });
    } else {
      suggestions.push({
        id: 'deficit',
        severity: 'warning',
        title: 'Pengeluaran Melebihi Pemasukan Bulan Ini',
        detail: `Terdapat defisit sebesar ${formatIDR(
          Math.abs(income - expense)
        )}. Tinjau ulang pengeluaran sekunder dan cicilan.`,
      });
    }
  }

  return suggestions;
}

export interface PeriodSummary {
  labels: string[];
  incomeSeries: number[];
  expenseSeries: number[];
  totalIncome: number;
  totalExpense: number;
}

export function summarizeCashflowByPeriod(
  transactions: Transaction[],
  period: 'daily' | 'monthly' | 'yearly',
  referenceMonthKey: string // YYYY-MM
): PeriodSummary {
  if (period === 'daily') {
    const monthTx = transactions.filter((t) => t.tx_date.startsWith(referenceMonthKey));
    const daysMap = new Map<string, { income: number; expense: number }>();
    for (const tx of monthTx) {
      const day = tx.tx_date.slice(0, 10);
      const entry = daysMap.get(day) || { income: 0, expense: 0 };
      if (tx.type === 'pemasukan') entry.income += tx.amount;
      else entry.expense += tx.amount;
      daysMap.set(day, entry);
    }
    const sortedDays = Array.from(daysMap.keys()).sort();
    return {
      labels: sortedDays.map((d) => d.slice(8, 10) + '/' + d.slice(5, 7)),
      incomeSeries: sortedDays.map((d) => daysMap.get(d)!.income),
      expenseSeries: sortedDays.map((d) => daysMap.get(d)!.expense),
      totalIncome: sortedDays.reduce((s, d) => s + daysMap.get(d)!.income, 0),
      totalExpense: sortedDays.reduce((s, d) => s + daysMap.get(d)!.expense, 0),
    };
  }

  if (period === 'monthly') {
    const year = referenceMonthKey.slice(0, 4);
    const months = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const incomeSeries = months.map((m) =>
      transactions
        .filter((t) => t.type === 'pemasukan' && t.tx_date.startsWith(`${year}-${m}`))
        .reduce((s, t) => s + t.amount, 0)
    );
    const expenseSeries = months.map((m) =>
      transactions
        .filter((t) => t.type === 'pengeluaran' && t.tx_date.startsWith(`${year}-${m}`))
        .reduce((s, t) => s + t.amount, 0)
    );
    return {
      labels: names,
      incomeSeries,
      expenseSeries,
      totalIncome: incomeSeries.reduce((a, b) => a + b, 0),
      totalExpense: expenseSeries.reduce((a, b) => a + b, 0),
    };
  }

  // yearly
  const yearsSet = new Set<string>();
  for (const tx of transactions) {
    if (tx.tx_date && tx.tx_date.length >= 4) yearsSet.add(tx.tx_date.slice(0, 4));
  }
  if (yearsSet.size === 0) yearsSet.add(referenceMonthKey.slice(0, 4));
  const years = Array.from(yearsSet).sort();
  const incomeSeries = years.map((y) =>
    transactions
      .filter((t) => t.type === 'pemasukan' && t.tx_date.startsWith(y))
      .reduce((s, t) => s + t.amount, 0)
  );
  const expenseSeries = years.map((y) =>
    transactions
      .filter((t) => t.type === 'pengeluaran' && t.tx_date.startsWith(y))
      .reduce((s, t) => s + t.amount, 0)
  );
  return {
    labels: years,
    incomeSeries,
    expenseSeries,
    totalIncome: incomeSeries.reduce((a, b) => a + b, 0),
    totalExpense: expenseSeries.reduce((a, b) => a + b, 0),
  };
}
