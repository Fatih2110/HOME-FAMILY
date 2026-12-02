# HOME NEXUS — Panduan Instalasi & Deployment Lengkap

**HOME NEXUS** adalah Sistem Manajemen Keluarga modern yang terintegrasi untuk mengelola tugas rumah, inventaris & daftar belanja, profil & pertumbuhan anak (dengan kurva referensi standar WHO), kalender keluarga, pusat keuangan IDR, catatan & pengingat, serta fitur kebiasaan & target keluarga.

---

## Catatan Arsitektur Paket

- **Aplikasi Preview Langsung (Port 3000)**: Berjalan menggunakan Express + React + Vite + SQLite (`node:sqlite`) agar dapat dijalankan langsung di lingkungan pratinjau Node.js dengan persistensi database penuh, autentikasi sesi, proteksi CSRF, isolasi data per keluarga, dan dukungan PWA.
- **Paket CodeIgniter 4 + MySQL**: Tersedia di menu **Pengaturan → Ekspor Proyek CodeIgniter 4 (.zip)** dan skema SQL siap impor di `database/home_nexus.sql` untuk dipasang pada server PHP/MySQL atau hosting cPanel.

---

## 1. Cara Memasang Aplikasi CodeIgniter 4 (Localhost)

### Prasyarat
- PHP >= 8.1 (ekstensi `intl`, `mbstring`, `mysqli`, `json` aktif)
- Composer
- MySQL / MariaDB (XAMPP, Laragon, MAMP, atau server Linux)

### Langkah Pemasangan
1. Ekstrak file `HOME_NEXUS_CodeIgniter4_MySQL.zip` ke folder web server Anda (misal: `C:\xampp\htdocs\home-nexus` atau `/var/www/home-nexus`).
2. Jalankan perintah berikut di terminal pada folder proyek:
   ```bash
   composer install
   ```
3. Salin file `env` menjadi `.env`:
   ```bash
   cp env .env
   ```
4. Pastikan folder `writable/` memiliki izin tulis (`chmod -R 775 writable/` pada Linux/macOS).

---

## 2. Cara Membuat Database MySQL

1. Buka **phpMyAdmin** (biasanya di `http://localhost/phpmyadmin`).
2. Klik tab **Databases** / **Basis Data**.
3. Masukkan nama database: `home_nexus`.
4. Pilih collation: `utf8mb4_unicode_ci`.
5. Klik **Create** / **Buat**.

---

## 3. Cara Mengimpor SQL melalui phpMyAdmin

1. Pilih database `home_nexus` di panel kiri phpMyAdmin.
2. Klik tab **Import**.
3. Klik **Choose File** dan pilih file `database/home_nexus.sql`.
4. Pastikan format yang dipilih adalah **SQL**.
5. Gulir ke bawah dan klik tombol **Go** / **Import**.
6. Pastikan seluruh 22 tabel berhasil dibuat tanpa error.

---

## 4. Cara Mengatur Koneksi Database (.env / Config)

Buka file `.env` di folder root CodeIgniter 4 dan sesuaikan bagian berikut:

```ini
CI_ENVIRONMENT = production

app.baseURL = 'http://localhost/home-nexus/public/'

database.default.hostname = localhost
database.default.database = home_nexus
database.default.username = root
database.default.password = 
database.default.DBDriver = MySQLi
database.default.DBPrefix =
database.default.port = 3306
```

Untuk keamanan di server produksi, aktifkan proteksi CSRF pada `app/Config/Filters.php` dan gunakan HTTPS agar session cookie `secure` dan Service Worker PWA berjalan optimal.

---

## 5. Cara Menjalankan Aplikasi di Localhost

1. Jalankan server pengembangan bawaan CodeIgniter 4:
   ```bash
   php spark serve --port=8080
   ```
2. Buka browser dan akses `http://localhost:8080`.
3. Daftarkan keluarga baru melalui halaman **Daftar Keluarga** (data setiap keluarga terisolasi sepenuhnya berdasarkan `family_id`).

---

## 6. Cara Mengunggah Aplikasi ke Hosting cPanel

1. Kompres seluruh folder proyek CodeIgniter 4 (termasuk `vendor/` jika SSH tidak tersedia di hosting) menjadi file `.zip`.
2. Masuk ke **cPanel → File Manager**, unggah file `.zip` ke direktori di luar `public_html` (misal `/home/username/home_nexus_app`), lalu ekstrak.
3. Pindahkan isi folder `public/` (termasuk `.htaccess`, `index.php`, `manifest.json`, `sw.js`, dan ikon PWA) ke dalam `public_html/` (atau subdomain target).
4. Sesuaikan path `$pathsConfig` pada `public_html/index.php` agar mengarah ke `../home_nexus_app/app/Config/Paths.php`.
5. Di **cPanel → MySQL® Databases**:
   - Buat database baru (misal `user_homenexus`).
   - Buat user database dengan password kuat dan berikan **ALL PRIVILEGES**.
6. Buka **cPanel → phpMyAdmin**, pilih database tersebut, lalu impor file `home_nexus.sql`.
7. Perbarui file `.env` pada folder aplikasi dengan kredensial MySQL cPanel dan `app.baseURL = 'https://domainanda.com/'`.
8. Aktifkan **SSL / HTTPS** melalui AutoSSL di cPanel agar autentikasi sesi dan PWA berjalan sempurna.

---

## 7. Cara Memasang Aplikasi di HP (PWA)

### Android (Google Chrome / Edge)
1. Buka URL **HOME NEXUS** di Chrome HP atau Tablet.
2. Ketuk tombol **Pasang Aplikasi** di sidebar/header atau menu titik tiga (`⋮`) → **Tambahkan ke Layar Utama / Install App**.
3. Konfirmasi pemasangan; ikon **HOME NEXUS** akan muncul di layar utama seperti aplikasi native.

### iPhone / iPad (iOS Safari)
1. Buka URL **HOME NEXUS** menggunakan browser **Safari**.
2. Ketuk ikon **Bagikan (Share)** di bilah bawah/atas Safari.
3. Gulir ke bawah dan pilih **Tambahkan ke Layar Utama (Add to Home Screen)**.
4. Ketuk **Tambah (Add)**.
