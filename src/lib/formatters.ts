export function formatIDR(amount: number, currency = 'IDR'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  if (currency === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(safe);
  }
  const absFormatted = new Intl.NumberFormat('id-ID').format(Math.abs(safe));
  return safe < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function getGreetingByHour(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 4 && h < 11) return 'Selamat Pagi';
  if (h >= 11 && h < 15) return 'Selamat Siang';
  if (h >= 15 && h < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

export function formatDateID(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateLongID(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatTimeID(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function getTodayISO(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function calculateAgeMonths(birthDateStr: string, referenceDateStr?: string): number {
  const dob = new Date(birthDateStr.includes('T') ? birthDateStr : `${birthDateStr}T00:00:00`);
  const ref = referenceDateStr
    ? new Date(referenceDateStr.includes('T') ? referenceDateStr : `${referenceDateStr}T00:00:00`)
    : new Date();
  if (Number.isNaN(dob.getTime()) || Number.isNaN(ref.getTime())) return 0;
  const diffDays = Math.max(0, (ref.getTime() - dob.getTime()) / (1000 * 60 * 60 * 24));
  return Math.round((diffDays / 30.4375) * 10) / 10;
}

export function formatChildAge(birthDateStr: string): string {
  const months = calculateAgeMonths(birthDateStr);
  const wholeMonths = Math.floor(months);
  if (wholeMonths < 1) {
    const dob = new Date(`${birthDateStr}T00:00:00`);
    const days = Math.max(0, Math.floor((Date.now() - dob.getTime()) / (1000 * 60 * 60 * 24)));
    return `${days} hari`;
  }
  if (wholeMonths < 24) {
    return `${wholeMonths} bulan`;
  }
  const years = Math.floor(wholeMonths / 12);
  const rem = wholeMonths % 12;
  return rem > 0 ? `${years} tahun ${rem} bulan` : `${years} tahun`;
}
