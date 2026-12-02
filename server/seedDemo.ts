import { db } from './db';
import { hashSecret } from './auth';

export const DEMO_EMAIL = 'demo@homenexus.id';

export function ensureDemoFamily(): { userId: number; familyId: number } {
  const existing = db
    .prepare(`SELECT id, family_id FROM users WHERE email = ?`)
    .get(DEMO_EMAIL) as { id: number; family_id: number } | undefined;

  if (existing) {
    return { userId: existing.id, familyId: existing.family_id };
  }

  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const today = now.toISOString().slice(0, 10);
  const addDays = (d: number) => new Date(now.getTime() + d * 86400000).toISOString().slice(0, 10);

  db.exec('BEGIN');
  try {
    const famRes = db
      .prepare(
        `INSERT INTO families (name, city, currency, theme_preference) VALUES (?, ?, 'IDR', 'light')`
      )
      .run('Keluarga Pratama (Demo)', 'Bandung');
    const familyId = Number(famRes.lastInsertRowid);

    const userRes = db
      .prepare(
        `INSERT INTO users (family_id, name, email, password_hash, role, avatar_color, points) VALUES (?, ?, ?, ?, 'admin', '#162A45', 140)`
      )
      .run(familyId, 'Raka Pratama', DEMO_EMAIL, hashSecret('DemoKeluarga#2026'));
    const userId = Number(userRes.lastInsertRowid);

    // Anggota keluarga
    const mAyah = Number(
      db
        .prepare(
          `INSERT INTO family_members (family_id, name, relation, birth_date, avatar_color, points) VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(familyId, 'Raka Pratama', 'Ayah', '1991-04-12', '#162A45', 140).lastInsertRowid
    );
    const mIbu = Number(
      db
        .prepare(
          `INSERT INTO family_members (family_id, name, relation, birth_date, avatar_color, points) VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(familyId, 'Nadia Lestari', 'Ibu', '1993-08-25', '#3B6998', 180).lastInsertRowid
    );
    const mAnak = Number(
      db
        .prepare(
          `INSERT INTO family_members (family_id, name, relation, birth_date, avatar_color, points) VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(familyId, 'Kiano Pratama', 'Anak', '2024-06-15', '#4B7BEC', 45).lastInsertRowid
    );

    // Tugas Rumah
    db.prepare(
      `INSERT INTO chores (family_id, title, description, assignee_id, category, priority, status, due_date, points, is_daily_checklist) VALUES
       (?, 'Sterilisasi Botol & Alat MPASI', 'Cuci bersih dan sterilkan perlengkapan makan Kiano', ?, 'Perawatan Anak', 'tinggi', 'belum', ?, 20, 1),
       (?, 'Bersihkan Ruang Keluarga & Sapu Teras', 'Vakum karpet dan lap meja ruang tamu', ?, 'Kebersihan', 'sedang', 'sedang', ?, 15, 1),
       (?, 'Cek Meteran Air & Token Listrik', 'Pastikan token listrik masih aman di atas 50 kWh', ?, 'Perawatan Rumah', 'tinggi', 'belum', ?, 15, 0),
       (?, 'Siram Tanaman Halaman Depan', 'Siram tanaman hias dan cabut rumput liar', ?, 'Kebersihan', 'rendah', 'selesai', ?, 10, 1)`
    ).run(
      familyId, mIbu, today,
      familyId, mAyah, today,
      familyId, mAyah, addDays(1),
      familyId, mAnak, today
    );

    db.prepare(
      `INSERT INTO chore_history (family_id, chore_title, member_name, points_earned) VALUES
       (?, 'Siram Tanaman Halaman Depan', 'Kiano Pratama', 10),
       (?, 'Menyiapkan Bekal Pagi', 'Nadia Lestari', 25),
       (?, 'Servis Rutin AC Kamar Utama', 'Raka Pratama', 30)`
    ).run(familyId, familyId, familyId);

    // Inventaris
    const invBeras = Number(
      db
        .prepare(
          `INSERT INTO inventory_items (family_id, name, category, quantity, unit, storage_location, purchase_date, min_stock) VALUES (?, 'Beras Pandan Wangi', 'Bahan Pokok', 8, 'kg', 'Pantry Dapur', ?, 3)`
        )
        .run(familyId, addDays(-10)).lastInsertRowid
    );
    const invSusu = Number(
      db
        .prepare(
          `INSERT INTO inventory_items (family_id, name, category, quantity, unit, storage_location, purchase_date, min_stock) VALUES (?, 'Susu UHT Full Cream', 'Minuman & Susu', 1, 'liter', 'Kulkas', ?, 2)`
        )
        .run(familyId, addDays(-5)).lastInsertRowid
    );
    db.prepare(
      `INSERT INTO inventory_items (family_id, name, category, quantity, unit, storage_location, purchase_date, min_stock) VALUES
       (?, 'Deterjen Cair Ramah Bayi', 'Kebersihan', 1, 'botol', 'Area Cuci', ?, 2),
       (?, 'Minyak Goreng Kelapa', 'Bahan Pokok', 3, 'liter', 'Kabinet Bawah', ?, 1)`
    ).run(familyId, addDays(-12), familyId, addDays(-7));

    db.prepare(
      `INSERT INTO inventory_logs (family_id, item_id, item_name, change_type, delta, quantity_after, note) VALUES
       (?, ?, 'Beras Pandan Wangi', 'masuk', 10, 10, 'Stok belanja bulanan'),
       (?, ?, 'Beras Pandan Wangi', 'keluar', -2, 8, 'Pemakaian minggu pertama'),
       (?, ?, 'Susu UHT Full Cream', 'keluar', -1, 1, 'Sarapan keluarga')`
    ).run(familyId, invBeras, familyId, invBeras, familyId, invSusu);

    // Daftar Belanja
    db.prepare(
      `INSERT INTO shopping_items (family_id, name, quantity, unit, estimated_price, category, is_purchased, linked_inventory_id) VALUES
       (?, 'Susu UHT Full Cream', 3, 'liter', 63000, 'Minuman & Susu', 0, ?),
       (?, 'Deterjen Cair Ramah Bayi', 2, 'botol', 78000, 'Kebersihan', 0, NULL),
       (?, 'Buah Alpukat & Pisang MPASI', 1, 'kg', 42000, 'Buah & Sayur', 1, NULL)`
    ).run(familyId, invSusu, familyId, familyId);

    // Profil & Pertumbuhan Anak
    const childId = Number(
      db
        .prepare(
          `INSERT INTO children (family_id, name, birth_date, gender, notes) VALUES (?, 'Kiano Pratama', '2025-02-15', 'L', 'Aktif, nafsu makan MPASI baik, jadwal posyandu tiap tanggal 12.')`
        )
        .run(familyId).lastInsertRowid
    );

    db.prepare(
      `INSERT INTO child_measurements (family_id, child_id, measured_at, weight_kg, height_cm, head_cm, note) VALUES
       (?, ?, '2025-02-15', 3.3, 50.0, 34.5, 'Pengukuran lahir'),
       (?, ?, '2025-08-15', 7.8, 67.5, 43.2, 'Usia 6 bulan - mulai MPASI'),
       (?, ?, '2026-02-15', 9.6, 75.8, 46.0, 'Usia 12 bulan - kontrol posyandu'),
       (?, ?, '2026-08-15', 11.1, 82.4, 47.5, 'Usia 18 bulan - tumbuh aktif'),
       (?, ?, ?, 11.9, 86.2, 48.1, 'Pemantauan rutin terbaru')`
    ).run(familyId, childId, familyId, childId, familyId, childId, familyId, childId, familyId, childId, addDays(-3));

    db.prepare(
      `INSERT INTO child_logs (family_id, child_id, log_type, title, details, log_date, log_time, sleep_hours, milestone_achieved) VALUES
       (?, ?, 'milestone', 'Berjalan lancar tanpa bantuan & menyebut 6 kata', 'Mampu berjalan di ruang tamu dan menunjuk benda favorit', ?, '09:30', NULL, 1),
       (?, ?, 'imunisasi', 'Imunisasi Booster Pentabio & Polio', 'Dilaksanakan di Klinik Ibu & Anak, suhu tubuh normal pasca imunisasi', ?, '10:00', NULL, 0),
       (?, ?, 'asi_mpasi', 'Menu Tim Ayam Kampung, Brokoli & Labu Kuning', 'Porsi habis 1 mangkuk kecil (150 ml), tidak ada reaksi alergi', ?, '12:15', NULL, 0),
       (?, ?, 'tidur', 'Tidur Malam Nyenyak', 'Tidur pukul 20.30 hingga 06.15', ?, '20:30', 9.8, 0)`
    ).run(
      familyId, childId, addDays(-5),
      familyId, childId, addDays(-12),
      familyId, childId, today,
      familyId, childId, addDays(-1)
    );

    // Kalender Keluarga
    db.prepare(
      `INSERT INTO calendar_events (family_id, title, category, event_date, event_time, reminder_minutes, description, is_recurring_yearly) VALUES
       (?, 'Jadwal Pemeriksaan Gigi & Posyandu Kiano', 'pemeriksaan', ?, '09:00', 120, 'Bawa buku KIA dan kartu kontrol klinik', 0),
       (?, 'Pembayaran Cicilan KPR & Listrik PLN', 'tagihan', ?, '08:00', 1440, 'Pastikan saldo rekening utama mencukupi', 0),
       (?, 'Makan Malam Keluarga Besar Akhir Pekan', 'keluarga', ?, '18:30', 60, 'Rumah Kakek-Nenek di Dago', 0),
       (?, 'Ulang Tahun Kiano Pratama', 'ulang_tahun', '2026-02-15', '10:00', 1440, 'Perayaan sederhana bersama keluarga inti', 1)`
    ).run(familyId, addDays(2), familyId, addDays(5), familyId, addDays(4), familyId);

    // Keuangan Keluarga
    db.prepare(
      `INSERT INTO transactions (family_id, type, category, source_or_merchant, amount, tx_date, note) VALUES
       (?, 'pemasukan', 'Gaji Bulanan', 'PT Teknologi Nusantara', 14500000, ?, 'Gaji pokok bulan berjalan'),
       (?, 'pemasukan', 'Proyek Desain / Bonus', 'Klien Freelance', 2750000, ?, 'Proyek UI sistem internal'),
       (?, 'pengeluaran', 'Belanja Dapur', 'Pasar Segar & Supermarket', 1850000, ?, 'Kebutuhan pangan 2 minggu'),
       (?, 'pengeluaran', 'Tagihan & Utilitas', 'PLN, PDAM & Internet', 980000, ?, 'Listrik, air, dan fiber rumah'),
       (?, 'pengeluaran', 'Kebutuhan Anak', 'Apotek & Perlengkapan Bayi', 720000, ?, 'Popok, vitamin, dan buah MPASI'),
       (?, 'pengeluaran', 'Transportasi', 'BBM & Tol', 650000, ?, 'Operasional mingguan')`
    ).run(
      familyId, `${ym}-01`,
      familyId, `${ym}-02`,
      familyId, `${ym}-03`,
      familyId, `${ym}-04`,
      familyId, `${ym}-05`,
      familyId, addDays(-1)
    );

    db.prepare(
      `INSERT INTO budgets (family_id, category, month_key, limit_amount) VALUES
       (?, 'Belanja Dapur', ?, 2500000),
       (?, 'Tagihan & Utilitas', ?, 1200000),
       (?, 'Kebutuhan Anak', ?, 1500000),
       (?, 'Transportasi', ?, 800000)`
    ).run(familyId, ym, familyId, ym, familyId, ym, familyId, ym);

    db.prepare(
      `INSERT INTO savings_goals (family_id, name, target_amount, current_amount, target_date, note) VALUES
       (?, 'Dana Darurat Keluarga (6 Bulan)', 60000000, 38500000, '2027-06-30', 'Disimpan di rekening terpisah'),
       (?, 'Dana Pendidikan Awal Kiano', 25000000, 11200000, '2028-07-01', 'Tabungan pendidikan PAUD & TK')`
    ).run(familyId, familyId);

    const billKpr = Number(
      db
        .prepare(
          `INSERT INTO bills (family_id, name, amount, due_date, status, note) VALUES (?, 'Cicilan KPR Rumah', 3850000, ?, 'belum_bayar', 'Autodebet tanggal 10')`
        )
        .run(familyId, addDays(6)).lastInsertRowid
    );
    db.prepare(
      `INSERT INTO bills (family_id, name, amount, due_date, status, last_paid_at, note) VALUES (?, 'Internet Rumah Fiber', 385000, ?, 'lunas', ?, 'Sudah dibayar via mobile banking')`
    ).run(familyId, `${ym}-04`, `${ym}-04 09:15:00`);

    db.prepare(
      `INSERT INTO bill_payments (family_id, bill_id, bill_name, amount, paid_at) VALUES (?, ?, 'Internet Rumah Fiber', 385000, ?)`
    ).run(familyId, billKpr, `${ym}-04 09:15:00`);

    // Catatan & Pengingat
    db.prepare(
      `INSERT INTO notes (family_id, title, content, category, is_important, reminder_at, reminder_done) VALUES
       (?, 'Nomor Penting Dokter Anak & Klinik', 'dr. Arini Sp.A (0812-3456-7890) — Jadwal praktik Senin, Rabu, Jumat pukul 09.00–13.00.', 'Kesehatan', 1, ?, 0),
       (?, 'Resep Kaldu Tulang Sapi MPASI', 'Rebus tulang sumsum 3 jam dengan wortel, seledri, bawang putih geprek. Simpan di cetakan kaca.', 'Dapur', 0, NULL, 0)`
    ).run(familyId, `${addDays(2)}T08:00`, familyId);

    // Habit Tracker & Family Goals & Monthly Review
    db.prepare(
      `INSERT INTO habits (family_id, title, target_frequency, streak, last_checked_date) VALUES
       (?, 'Makan Malam Bersama Tanpa Gawai', 'Harian', 6, ?),
       (?, 'Membaca Buku Cerita Sebelum Tidur', 'Harian', 9, ?),
       (?, 'Catat Pengeluaran Harian Sebelum Tidur', 'Harian', 4, ?)`
    ).run(familyId, today, familyId, today, familyId, addDays(-1));

    db.prepare(
      `INSERT INTO family_goals (family_id, title, target_value, current_value, unit, deadline, category, status) VALUES
       (?, 'Menabung Dana Darurat Keluarga', 60, 38, 'Juta Rp', '2027-06-30', 'Keuangan', 'berjalan'),
       (?, 'Olahraga Keluarga Akhir Pekan', 12, 8, 'Sesi', '2026-12-31', 'Kesehatan', 'berjalan')`
    ).run(familyId, familyId);

    db.prepare(
      `INSERT INTO monthly_reviews (family_id, month_key, highlights, challenges, next_month_focus, rating) VALUES
       (?, ?, 'Pengeluaran dapur terkendali dan Kiano mulai aktif berjalan lancar.', 'Jadwal tidur sempat bergeser saat akhir pekan.', 'Menambah stok bahan MPASI sehat dan mempercepat target dana darurat.', 5)`
    ).run(familyId, ym);

    db.prepare(
      `INSERT INTO activity_logs (family_id, actor_name, module, action, description) VALUES
       (?, 'Raka Pratama', 'Keuangan', 'Tambah Pemasukan', 'Mencatat gaji bulanan sebesar Rp 14.500.000'),
       (?, 'Nadia Lestari', 'Perkembangan Anak', 'Catatan MPASI', 'Menambahkan menu tim ayam kampung untuk Kiano'),
       (?, 'Nadia Lestari', 'Inventaris', 'Peringatan Stok', 'Stok Susu UHT Full Cream mendekati batas minimum')`
    ).run(familyId, familyId, familyId);

    db.exec('COMMIT');
    return { userId, familyId };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
