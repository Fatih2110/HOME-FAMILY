import React, { useState } from 'react';
import { AlertTriangle, Minus, Plus, Trash2 } from 'lucide-react';
import type { InventoryItem, InventoryLog } from '../types';
import { apiFetch } from '../lib/apiClient';
import { formatDateID } from '../lib/formatters';

interface InventoryPageProps {
  items: InventoryItem[];
  logs: InventoryLog[];
  onRefresh: () => Promise<void>;
}

export const InventoryPage: React.FC<InventoryPageProps> = ({ items, logs, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Bahan Pokok');
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('pcs');
  const [location, setLocation] = useState('Dapur');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [minStock, setMinStock] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiFetch('/api/inventory', {
        method: 'POST',
        body: JSON.stringify({
          name,
          category,
          quantity: Number(quantity),
          unit,
          storage_location: location,
          purchase_date: purchaseDate || null,
          min_stock: Number(minStock),
        }),
      });
      setName('');
      setQuantity(1);
      setMinStock(1);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah barang.');
    } finally {
      setSubmitting(false);
    }
  };

  const adjustStock = async (item: InventoryItem, delta: number) => {
    await apiFetch(`/api/inventory/${item.id}/adjust`, {
      method: 'POST',
      body: JSON.stringify({ delta }),
    });
    await onRefresh();
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/inventory/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  const lowStock = items.filter((i) => i.quantity <= i.min_stock);
  const filtered = items.filter((i) =>
    `${i.name} ${i.category} ${i.storage_location}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#162A45] dark:text-white">
            Inventaris & Persediaan Rumah
          </h1>
          <p className="text-sm text-[#5A6B82] dark:text-slate-400">
            Pantau stok kebutuhan rumah, lokasi penyimpanan, dan peringatan stok minimum.
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari barang atau lokasi..."
          aria-label="Cari barang inventaris"
          className="w-full sm:w-64 rounded-xl border border-[#D8D0C2] bg-white px-3.5 py-2 text-sm text-[#162A45] dark:border-[#24344D] dark:bg-[#131F33] dark:text-white"
        />
      </div>

      {lowStock.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-700 dark:text-amber-300 mt-0.5" />
          <div>
            <p className="font-semibold">Peringatan Stok Hampir Habis ({lowStock.length} barang)</p>
            <p className="mt-0.5 text-xs">
              {lowStock.map((i) => `${i.name} (sisa ${i.quantity} ${i.unit})`).join(' · ')}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-4 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            Tambah Barang Inventaris
          </h2>
          {error && <p className="mt-3 text-xs text-red-700 dark:text-red-400">{error}</p>}
          <form onSubmit={handleAdd} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="inv-name" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Nama Barang
              </label>
              <input
                id="inv-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Misal: Beras Pandan Wangi"
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="inv-cat" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Kategori
                </label>
                <select
                  id="inv-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                >
                  <option>Bahan Pokok</option>
                  <option>Minuman & Susu</option>
                  <option>Kebersihan</option>
                  <option>Perlengkapan Anak</option>
                  <option>Obat & P3K</option>
                  <option>Elektronik & Rumah</option>
                </select>
              </div>
              <div>
                <label htmlFor="inv-loc" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Lokasi Simpan
                </label>
                <input
                  id="inv-loc"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="inv-qty" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Stok Awal
                </label>
                <input
                  id="inv-qty"
                  type="number"
                  min={0}
                  step="0.5"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="inv-unit" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Satuan
                </label>
                <input
                  id="inv-unit"
                  type="text"
                  required
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="kg/liter/pcs"
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="inv-min" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Batas Min.
                </label>
                <input
                  id="inv-min"
                  type="number"
                  min={0}
                  step="0.5"
                  value={minStock}
                  onChange={(e) => setMinStock(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="inv-date" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Tanggal Pembelian
              </label>
              <input
                id="inv-date"
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#162A45] py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F] dark:bg-[#4B7BEC] cursor-pointer"
            >
              Simpan Barang
            </button>
          </form>
        </section>

        <section className="lg:col-span-8 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            Daftar Persediaan ({filtered.length})
          </h2>
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#5A6B82] dark:text-slate-400">
              Belum ada barang inventaris tercatat.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E6E0D4] text-xs text-[#5A6B82] dark:border-[#24344D] dark:text-slate-400">
                    <th className="py-2.5 pr-4">Barang</th>
                    <th className="py-2.5 pr-4">Lokasi</th>
                    <th className="py-2.5 pr-4 text-right">Stok</th>
                    <th className="py-2.5 text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
                  {filtered.map((item) => {
                    const isLow = item.quantity <= item.min_stock;
                    return (
                      <tr key={item.id}>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-[#162A45] dark:text-white">{item.name}</p>
                          <p className="text-xs text-[#5A6B82] dark:text-slate-400">
                            {item.category} · Min {item.min_stock} {item.unit}
                            {isLow ? ' · Stok Menipis!' : ''}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-[#4A5A70] dark:text-slate-300">
                          {item.storage_location}
                        </td>
                        <td
                          className={`py-3 pr-4 text-right font-mono-num font-bold ${
                            isLow
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-[#162A45] dark:text-white'
                          }`}
                        >
                          {item.quantity} {item.unit}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => adjustStock(item, -1)}
                              className="rounded-lg border border-[#D8D0C2] p-1.5 hover:bg-[#FAF8F5] dark:border-[#24344D] dark:hover:bg-[#0B1320] cursor-pointer"
                              aria-label={`Kurangi stok ${item.name}`}
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => adjustStock(item, 1)}
                              className="rounded-lg border border-[#D8D0C2] p-1.5 hover:bg-[#FAF8F5] dark:border-[#24344D] dark:hover:bg-[#0B1320] cursor-pointer"
                              aria-label={`Tambah stok ${item.name}`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item.id)}
                              className="rounded-lg p-1.5 text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
                              aria-label={`Hapus ${item.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Riwayat Mutasi Stok */}
      <section className="rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
        <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
          Riwayat Penambahan & Pengurangan Stok
        </h2>
        {logs.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#5A6B82] dark:text-slate-400">
            Belum ada riwayat perubahan stok.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
            {logs.slice(0, 10).map((log) => (
              <li key={log.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-semibold text-[#162A45] dark:text-white">{log.item_name}</span>
                  <span className="text-[#5A6B82] dark:text-slate-400"> · {log.note} · {formatDateID(log.created_at)}</span>
                </div>
                <span
                  className={`font-mono-num font-semibold ${
                    log.delta >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {log.delta >= 0 ? `+${log.delta}` : log.delta} (sisa {log.quantity_after})
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
