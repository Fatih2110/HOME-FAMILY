import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  Bill,
  Budget,
  Chore,
  InventoryItem,
  SavingsGoal,
  ShoppingItem,
  Transaction,
} from '../types';
import { formatDateID, formatIDR } from './formatters';

export function exportFinancePDF(
  familyName: string,
  transactions: Transaction[],
  budgets: Budget[],
  savings: SavingsGoal[],
  bills: Bill[],
  periodLabel: string
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFontSize(18);
  doc.setTextColor(22, 42, 69);
  doc.text('HOME NEXUS — Laporan Keuangan Keluarga', 14, 18);

  doc.setFontSize(10);
  doc.setTextColor(80, 95, 115);
  doc.text(`Keluarga: ${familyName}  |  Periode: ${periodLabel}`, 14, 25);
  doc.text(`Dicetak pada: ${new Date().toLocaleString('id-ID')}`, 14, 30);

  const totalIncome = transactions
    .filter((t) => t.type === 'pemasukan')
    .reduce((s, t) => s + t.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === 'pengeluaran')
    .reduce((s, t) => s + t.amount, 0);
  const balance = totalIncome - totalExpense;

  autoTable(doc, {
    startY: 36,
    head: [['Ringkasan Keuangan', 'Nominal']],
    body: [
      ['Total Pemasukan', formatIDR(totalIncome)],
      ['Total Pengeluaran', formatIDR(totalExpense)],
      ['Saldo Bersih', formatIDR(balance)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [22, 42, 69] },
  });

  const afterSummaryY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  autoTable(doc, {
    startY: afterSummaryY,
    head: [['Tanggal', 'Jenis', 'Kategori', 'Sumber / Keterangan', 'Nominal']],
    body:
      transactions.length > 0
        ? transactions.map((t) => [
            formatDateID(t.tx_date),
            t.type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran',
            t.category,
            t.source_or_merchant || t.note || '-',
            formatIDR(t.amount),
          ])
        : [['-', '-', 'Belum ada transaksi', '-', 'Rp 0']],
    theme: 'striped',
    headStyles: { fillColor: [59, 105, 152] },
    styles: { fontSize: 8.5 },
  });

  if (bills.length > 0 || savings.length > 0 || budgets.length > 0) {
    const nextY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    autoTable(doc, {
      startY: nextY,
      head: [['Tagihan / Cicilan', 'Jatuh Tempo', 'Nominal', 'Status']],
      body:
        bills.length > 0
          ? bills.map((b) => [
              b.name,
              formatDateID(b.due_date),
              formatIDR(b.amount),
              b.status === 'lunas' ? 'Lunas' : 'Belum Bayar',
            ])
          : [['Belum ada tagihan', '-', '-', '-']],
      theme: 'grid',
      headStyles: { fillColor: [22, 42, 69] },
      styles: { fontSize: 8.5 },
    });
  }

  doc.save(`HOME_NEXUS_Keuangan_${familyName.replace(/\s+/g, '_')}.pdf`);
}

export function exportFinanceExcel(
  familyName: string,
  transactions: Transaction[],
  budgets: Budget[],
  savings: SavingsGoal[],
  bills: Bill[]
) {
  const wb = XLSX.utils.book_new();

  const txRows = transactions.map((t) => ({
    Tanggal: t.tx_date,
    Jenis: t.type === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran',
    Kategori: t.category,
    Sumber_Tujuan: t.source_or_merchant,
    Nominal_IDR: t.amount,
    Catatan: t.note,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(txRows), 'Transaksi');

  const budgetRows = budgets.map((b) => ({
    Bulan: b.month_key,
    Kategori: b.category,
    Batas_Anggaran_IDR: b.limit_amount,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(budgetRows), 'Anggaran');

  const savingRows = savings.map((s) => ({
    Target_Tabungan: s.name,
    Target_IDR: s.target_amount,
    Terkumpul_IDR: s.current_amount,
    Tenggat: s.target_date || '-',
    Catatan: s.note,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(savingRows), 'Tabungan');

  const billRows = bills.map((b) => ({
    Nama_Tagihan: b.name,
    Nominal_IDR: b.amount,
    Jatuh_Tempo: b.due_date,
    Status: b.status === 'lunas' ? 'Lunas' : 'Belum Bayar',
    Terakhir_Dibayar: b.last_paid_at || '-',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(billRows), 'Tagihan');

  XLSX.writeFile(wb, `HOME_NEXUS_Keuangan_${familyName.replace(/\s+/g, '_')}.xlsx`);
}

export function exportAllFamilyDataExcel(payload: {
  familyName: string;
  transactions: Transaction[];
  chores: Chore[];
  inventory: InventoryItem[];
  shopping: ShoppingItem[];
}) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      payload.transactions.map((t) => ({
        Tanggal: t.tx_date,
        Jenis: t.type,
        Kategori: t.category,
        Sumber: t.source_or_merchant,
        Nominal: t.amount,
        Catatan: t.note,
      }))
    ),
    'Keuangan'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      payload.chores.map((c) => ({
        Tugas: c.title,
        Penanggung_Jawab: c.assignee_name || '-',
        Kategori: c.category,
        Prioritas: c.priority,
        Status: c.status,
        Tenggat: c.due_date || '-',
        Poin: c.points,
      }))
    ),
    'Tugas_Rumah'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      payload.inventory.map((i) => ({
        Barang: i.name,
        Kategori: i.category,
        Stok: i.quantity,
        Satuan: i.unit,
        Lokasi: i.storage_location,
        Minimum_Stok: i.min_stock,
      }))
    ),
    'Inventaris'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      payload.shopping.map((s) => ({
        Barang: s.name,
        Jumlah: s.quantity,
        Satuan: s.unit,
        Estimasi_Harga: s.estimated_price,
        Kategori: s.category,
        Dibeli: s.is_purchased ? 'Ya' : 'Belum',
      }))
    ),
    'Daftar_Belanja'
  );
  XLSX.writeFile(wb, `HOME_NEXUS_Ekspor_Lengkap_${payload.familyName.replace(/\s+/g, '_')}.xlsx`);
}
