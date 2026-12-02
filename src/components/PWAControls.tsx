import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 rounded-lg bg-[#162A45] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#1E3A5F] dark:bg-[#4B7BEC] dark:hover:bg-[#3B6998] whitespace-nowrap shrink-0 cursor-pointer"
        aria-label="Pasang aplikasi HOME NEXUS"
      >
        <Download className="w-3.5 h-3.5" />
        <span>{compact ? 'Pasang' : 'Pasang Aplikasi'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8D0C2] bg-white px-3 py-2 text-xs font-medium text-[#162A45] transition hover:bg-[#F4F0E8] dark:border-[#24344D] dark:bg-[#131F33] dark:text-[#E2E8F0] dark:hover:bg-[#1C2C46] whitespace-nowrap shrink-0 cursor-pointer"
        aria-label="Panduan pasang aplikasi di perangkat"
      >
        <Smartphone className="w-3.5 h-3.5" />
        <span>{compact ? 'PWA' : 'Pasang di Perangkat'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E6E0D4] bg-white p-6 shadow-xl dark:border-[#24344D] dark:bg-[#131F33]">
            <div className="flex items-center justify-between gap-4">
              <h3 id="pwa-guide-title" className="text-lg font-bold text-[#162A45] dark:text-white">
                Pasang HOME NEXUS sebagai Aplikasi
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1.5 text-[#5A6B82] hover:bg-[#F4F0E8] dark:text-slate-400 dark:hover:bg-[#1C2C46] cursor-pointer"
                aria-label="Tutup panduan instalasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-4 space-y-2 text-sm text-[#4A5A70] dark:text-slate-300 list-decimal pl-5">
                <li>Buka HOME NEXUS di browser <strong>Safari</strong> pada iPhone atau iPad.</li>
                <li>Ketuk tombol <strong>Bagikan (Share)</strong> di bilah navigasi Safari.</li>
                <li>Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>, lalu ketuk <strong>Tambah</strong>.</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2 text-sm text-[#4A5A70] dark:text-slate-300 list-decimal pl-5">
                <li>Buka menu browser (ikon titik tiga di Chrome/Edge desktop atau HP).</li>
                <li>Pilih <strong>Install HOME NEXUS</strong> atau <strong>Tambahkan ke Layar Utama</strong>.</li>
                <li>Ikon aplikasi akan muncul di layar utama dan berjalan dalam mode layar penuh.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-xl bg-[#162A45] py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F] dark:bg-[#4B7BEC] cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 left-4 right-4 sm:right-auto z-50 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 shadow-lg dark:border-amber-700/60 dark:bg-amber-950/90 dark:text-amber-100"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-300" />
      <span>
        Koneksi internet terputus (Mode Offline). Tampilan tetap dapat diakses dari cache, namun penyimpanan ke database memerlukan koneksi internet.
      </span>
    </div>
  );
};
