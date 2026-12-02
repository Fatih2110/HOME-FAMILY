import React, { useState } from 'react';
import { ArrowRightLeft, CheckSquare, Plus, Square, Trash2 } from 'lucide-react';
import type { InventoryItem, ShoppingItem } from '../types';
import { apiFetch } from '../lib/apiClient';
import { formatDateID, formatIDR } from '../lib/formatters';

interface ShoppingPageProps {
  items: ShoppingItem[];
  inventory: InventoryItem[];
  currency: string;
  onRefresh: () => Promise<void>;
}

export const ShoppingPage: React.FC<ShoppingPageProps> = ({
  items,
  inventory,
  currency,
  onRefresh,
}) => {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('pcs');
  const [estimatedPrice, setEstimatedPrice] = useState(0);
  const [category, setCategory] = useState('Sembako');
  const [linkedInvId, setLinkedInvId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/api/shopping', {
        method: 'POST',
        body: JSON.stringify({
          name,
          quantity: Number(quantity),
          unit,
          estimated_price: Number(estimatedPrice),
          category,
          linked_inventory_id: linkedInvId ? Number(linkedInvId) : null,
        }),
      });
      setName('');
      setQuantity(1);
      setEstimatedPrice(0);
      setLinkedInvId('');
      await onRefresh();
    } finally {
      setSubmitting(false);
    }
  };

  const togglePurchased = async (item: ShoppingItem) => {
    await apiFetch(`/api/shopping/${item.id}`, {
      method: 'PUT',
      body: JSON.stringify({ is_purchased: !item.is_purchased }),
    });
    await onRefresh();
  };

  const syncToInventory = async (item: ShoppingItem) => {
    await apiFetch(`/api/shopping/${item.id}/sync-inventory`, { method: 'POST' });
    await onRefresh();
  };

  const remove = async (id: number) => {
    await apiFetch(`/api/shopping/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  const pending = items.filter((i) => !i.is_purchased);
  const purchased = items.filter((i) => Boolean(i.is_purchased));
  const totalEstPending = pending.reduce((s, i) => s + i.estimated_price, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#162A45] dark:text-white">
            Daftar Belanja Terintegrasi
          </h1>
          <p className="text-sm text-[#5A6B82] dark:text-slate-400">
            Rencanakan belanja keluarga dan masukkan barang yang sudah dibeli langsung ke stok inventaris.
          </p>
        </div>
        <div className="rounded-xl border border-[#E6E0D4] bg-white px-4 py-2.5 dark:border-[#24344D] dark:bg-[#131F33]">
          <p className="text-xs text-[#5A6B82] dark:text-slate-400">Total Estimasi Belum Dibeli</p>
          <p className="font-mono-num text-lg font-bold text-[#162A45] dark:text-white">
            {formatIDR(totalEstPending, currency)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-4 rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
          <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
            Tambah Item Belanja
          </h2>
          <form onSubmit={handleAdd} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="shop-name" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Nama Barang
              </label>
              <input
                id="shop-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Misal: Susu UHT Full Cream"
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3.5 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="shop-qty" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Jumlah
                </label>
                <input
                  id="shop-qty"
                  type="number"
                  min={0.1}
                  step="0.5"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="shop-unit" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Satuan
                </label>
                <input
                  id="shop-unit"
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="shop-price" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Estimasi Harga (Rp)
                </label>
                <input
                  id="shop-price"
                  type="number"
                  min={0}
                  step={500}
                  value={estimatedPrice}
                  onChange={(e) => setEstimatedPrice(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm font-mono-num dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="shop-cat" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                  Kategori
                </label>
                <select
                  id="shop-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
                >
                  <option>Sembako</option>
                  <option>Buah & Sayur</option>
                  <option>Minuman & Susu</option>
                  <option>Kebersihan</option>
                  <option>Kebutuhan Anak</option>
                  <option>Lainnya</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="shop-link" className="block text-xs font-semibold text-[#4A5A70] dark:text-slate-300">
                Hubungkan ke Inventaris (Opsional)
              </label>
              <select
                id="shop-link"
                value={linkedInvId}
                onChange={(e) => setLinkedInvId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#D8D0C2] bg-[#FAF8F5] px-3 py-2 text-sm dark:border-[#24344D] dark:bg-[#0B1320] dark:text-white"
              >
                <option value="">Otomatis buat/cocokkan nama barang</option>
                {inventory.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.name} (stok saat ini: {inv.quantity} {inv.unit})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#162A45] py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F] dark:bg-[#4B7BEC] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah ke Daftar
            </button>
          </form>
        </section>

        <section className="lg:col-span-8 space-y-6">
          <div className="rounded-2xl border border-[#E6E0D4] bg-white p-6 dark:border-[#24344D] dark:bg-[#131F33]">
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Perlu Dibeli ({pending.length})
            </h2>
            {pending.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#5A6B82] dark:text-slate-400">
                Belum ada barang yang perlu dibeli.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
                {pending.map((item) => (
                  <li key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => togglePurchased(item)}
                      className="flex items-center gap-3 text-left cursor-pointer"
                    >
                      <Square className="w-5 h-5 text-[#7B8BA1] shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-[#162A45] dark:text-white">
                          {item.name} · {item.quantity} {item.unit}
                        </p>
                        <p className="text-xs text-[#5A6B82] dark:text-slate-400">
                          {item.category} · Estimasi {formatIDR(item.estimated_price, currency)}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => syncToInventory(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B6998]/40 px-3 py-1.5 text-xs font-semibold text-[#162A45] hover:bg-[#F4F0E8] dark:border-[#4B7BEC]/50 dark:text-[#93C5FD] dark:hover:bg-[#1E2E47] cursor-pointer whitespace-nowrap"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        Beli & Masuk Stok
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(item.id)}
                        className="rounded-lg p-1.5 text-red-700 hover:bg-red-50 dark:text-red-400 cursor-pointer"
                        aria-label={`Hapus ${item.name}`}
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
            <h2 className="font-display text-base font-bold text-[#162A45] dark:text-white">
              Riwayat Sudah Dibeli ({purchased.length})
            </h2>
            {purchased.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#5A6B82] dark:text-slate-400">
                Belum ada riwayat belanja selesai.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-[#EFEAE0] dark:divide-[#1E2E47]">
                {purchased.map((item) => (
                  <li key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => togglePurchased(item)}
                      className="flex items-center gap-3 text-left cursor-pointer"
                    >
                      <CheckSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <div>
                        <p className="text-sm font-medium line-through text-[#7B8BA1]">
                          {item.name} ({item.quantity} {item.unit})
                        </p>
                        <p className="text-xs text-[#5A6B82] dark:text-slate-400">
                          {formatIDR(item.estimated_price, currency)} · Dibeli {formatDateID(item.purchased_at)}
                          {item.synced_to_inventory ? ' · Sudah masuk inventaris' : ''}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-2">
                      {!item.synced_to_inventory && (
                        <button
                          type="button"
                          onClick={() => syncToInventory(item)}
                          className="rounded-lg border border-[#D8D0C2] px-3 py-1.5 text-xs font-semibold text-[#162A45] hover:bg-[#FAF8F5] dark:border-[#24344D] dark:text-white cursor-pointer"
                        >
                          Sinkron ke Stok
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => remove(item.id)}
                        className="rounded-lg p-1.5 text-red-700 hover:bg-red-50 dark:text-red-400 cursor-pointer"
                        aria-label={`Hapus riwayat ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
