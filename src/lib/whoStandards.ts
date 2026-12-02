// Referensi Kurva Pertumbuhan Anak Standar WHO (0–60 bulan)
// Sumber referensi tabel persentil WHO Child Growth Standards (P3, P50, P97)
// Catatan: Hanya digunakan sebagai visualisasi pemantauan informasi keluarga, bukan diagnosis medis.

export type GrowthMetric = 'weight' | 'height' | 'head';

interface WhoAnchor {
  month: number;
  p3: number;
  p50: number;
  p97: number;
}

const WHO_WEIGHT_BOYS: WhoAnchor[] = [
  { month: 0, p3: 2.5, p50: 3.3, p97: 4.3 },
  { month: 3, p3: 5.1, p50: 6.4, p97: 7.9 },
  { month: 6, p3: 6.4, p50: 7.9, p97: 9.7 },
  { month: 9, p3: 7.2, p50: 8.9, p97: 10.9 },
  { month: 12, p3: 7.8, p50: 9.6, p97: 11.8 },
  { month: 18, p3: 8.9, p50: 10.9, p97: 13.5 },
  { month: 24, p3: 9.8, p50: 12.2, p97: 15.1 },
  { month: 36, p3: 11.4, p50: 14.3, p97: 18.0 },
  { month: 48, p3: 12.9, p50: 16.3, p97: 20.9 },
  { month: 60, p3: 14.3, p50: 18.3, p97: 23.8 },
];

const WHO_WEIGHT_GIRLS: WhoAnchor[] = [
  { month: 0, p3: 2.4, p50: 3.2, p97: 4.2 },
  { month: 3, p3: 4.6, p50: 5.8, p97: 7.4 },
  { month: 6, p3: 5.8, p50: 7.3, p97: 9.2 },
  { month: 9, p3: 6.6, p50: 8.2, p97: 10.4 },
  { month: 12, p3: 7.1, p50: 8.9, p97: 11.3 },
  { month: 18, p3: 8.2, p50: 10.2, p97: 13.0 },
  { month: 24, p3: 9.2, p50: 11.5, p97: 14.6 },
  { month: 36, p3: 10.9, p50: 13.9, p97: 17.8 },
  { month: 48, p3: 12.4, p50: 16.1, p97: 21.1 },
  { month: 60, p3: 13.8, p50: 18.2, p97: 24.4 },
];

const WHO_HEIGHT_BOYS: WhoAnchor[] = [
  { month: 0, p3: 46.3, p50: 49.9, p97: 53.4 },
  { month: 3, p3: 57.6, p50: 61.4, p97: 65.3 },
  { month: 6, p3: 63.6, p50: 67.6, p97: 71.6 },
  { month: 9, p3: 68.0, p50: 72.0, p97: 76.2 },
  { month: 12, p3: 71.3, p50: 75.7, p97: 80.2 },
  { month: 18, p3: 77.2, p50: 82.3, p97: 87.3 },
  { month: 24, p3: 82.1, p50: 87.8, p97: 93.4 },
  { month: 36, p3: 89.0, p50: 96.1, p97: 103.1 },
  { month: 48, p3: 95.3, p50: 103.3, p97: 111.3 },
  { month: 60, p3: 101.2, p50: 110.0, p97: 118.7 },
];

const WHO_HEIGHT_GIRLS: WhoAnchor[] = [
  { month: 0, p3: 45.6, p50: 49.1, p97: 52.7 },
  { month: 3, p3: 55.8, p50: 59.8, p97: 63.8 },
  { month: 6, p3: 61.5, p50: 65.7, p97: 70.0 },
  { month: 9, p3: 65.6, p50: 70.1, p97: 74.7 },
  { month: 12, p3: 69.2, p50: 74.0, p97: 78.9 },
  { month: 18, p3: 75.2, p50: 80.7, p97: 86.2 },
  { month: 24, p3: 80.3, p50: 86.4, p97: 92.5 },
  { month: 36, p3: 87.9, p50: 95.1, p97: 102.2 },
  { month: 48, p3: 94.5, p50: 102.7, p97: 110.9 },
  { month: 60, p3: 100.3, p50: 109.4, p97: 118.5 },
];

const WHO_HEAD_BOYS: WhoAnchor[] = [
  { month: 0, p3: 32.1, p50: 34.5, p97: 36.9 },
  { month: 3, p3: 38.3, p50: 40.5, p97: 42.7 },
  { month: 6, p3: 41.1, p50: 43.3, p97: 45.6 },
  { month: 9, p3: 42.8, p50: 45.0, p97: 47.3 },
  { month: 12, p3: 43.8, p50: 46.1, p97: 48.4 },
  { month: 18, p3: 45.1, p50: 47.4, p97: 49.8 },
  { month: 24, p3: 45.9, p50: 48.3, p97: 50.7 },
  { month: 36, p3: 47.0, p50: 49.5, p97: 52.0 },
  { month: 48, p3: 47.7, p50: 50.2, p97: 52.8 },
  { month: 60, p3: 48.2, p50: 50.7, p97: 53.3 },
];

const WHO_HEAD_GIRLS: WhoAnchor[] = [
  { month: 0, p3: 31.7, p50: 33.9, p97: 36.1 },
  { month: 3, p3: 37.3, p50: 39.5, p97: 41.8 },
  { month: 6, p3: 40.0, p50: 42.2, p97: 44.5 },
  { month: 9, p3: 41.6, p50: 43.8, p97: 46.1 },
  { month: 12, p3: 42.6, p50: 44.9, p97: 47.2 },
  { month: 18, p3: 43.9, p50: 46.2, p97: 48.6 },
  { month: 24, p3: 44.8, p50: 47.2, p97: 49.6 },
  { month: 36, p3: 46.0, p50: 48.5, p97: 51.0 },
  { month: 48, p3: 46.8, p50: 49.3, p97: 51.9 },
  { month: 60, p3: 47.3, p50: 49.9, p97: 52.5 },
];

function getTable(gender: 'L' | 'P', metric: GrowthMetric): WhoAnchor[] {
  if (metric === 'weight') return gender === 'L' ? WHO_WEIGHT_BOYS : WHO_WEIGHT_GIRLS;
  if (metric === 'height') return gender === 'L' ? WHO_HEIGHT_BOYS : WHO_HEIGHT_GIRLS;
  return gender === 'L' ? WHO_HEAD_BOYS : WHO_HEAD_GIRLS;
}

export function interpolateWhoAtMonth(
  gender: 'L' | 'P',
  metric: GrowthMetric,
  month: number
): { p3: number; p50: number; p97: number } {
  const table = getTable(gender, metric);
  const clamped = Math.max(0, Math.min(60, month));
  for (let i = 0; i < table.length - 1; i++) {
    const a = table[i];
    const b = table[i + 1];
    if (clamped >= a.month && clamped <= b.month) {
      const t = (clamped - a.month) / (b.month - a.month);
      return {
        p3: Math.round((a.p3 + (b.p3 - a.p3) * t) * 10) / 10,
        p50: Math.round((a.p50 + (b.p50 - a.p50) * t) * 10) / 10,
        p97: Math.round((a.p97 + (b.p97 - a.p97) * t) * 10) / 10,
      };
    }
  }
  const last = table[table.length - 1];
  return { p3: last.p3, p50: last.p50, p97: last.p97 };
}

export function getWhoReferenceSeries(gender: 'L' | 'P', metric: GrowthMetric, maxMonths = 36) {
  const step = maxMonths <= 24 ? 3 : 6;
  const labels: number[] = [];
  for (let m = 0; m <= Math.min(60, Math.max(12, maxMonths)); m += step) {
    labels.push(m);
  }
  return labels.map((month) => ({
    month,
    ...interpolateWhoAtMonth(gender, metric, month),
  }));
}

export function describeWhoPercentileBand(
  gender: 'L' | 'P',
  metric: GrowthMetric,
  ageMonths: number,
  value: number
): string {
  if (ageMonths > 60) {
    return 'Data di atas rentang grafik standar WHO 0–60 bulan (dicatat untuk pemantauan rutin).';
  }
  const ref = interpolateWhoAtMonth(gender, metric, ageMonths);
  if (value < ref.p3) {
    return `Berada di bawah kurva referensi P3 WHO (${ref.p3}). Catatan ini bersifat informatif; konsultasikan jadwal posyandu/dokter anak untuk evaluasi rutin.`;
  }
  if (value > ref.p97) {
    return `Berada di atas kurva referensi P97 WHO (${ref.p97}). Catatan ini bersifat informatif; diskusikan dengan tenaga kesehatan saat pemeriksaan berkala.`;
  }
  return `Berada dalam rentang kurva referensi P3–P97 WHO (${ref.p3} – ${ref.p97}, median P50: ${ref.p50}).`;
}
