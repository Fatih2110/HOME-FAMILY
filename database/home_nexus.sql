-- ============================================================================
-- HOME NEXUS — Family Management System
-- Skema Database MySQL / MariaDB (Siap Impor melalui phpMyAdmin)
-- ============================================================================

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+07:00";

CREATE DATABASE IF NOT EXISTS `home_nexus`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE `home_nexus`;

-- 1. Tabel Keluarga (Tenant Utama untuk Isolasi Data Keluarga)
CREATE TABLE `families` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `city` VARCHAR(100) NOT NULL DEFAULT 'Jakarta',
  `currency` VARCHAR(10) NOT NULL DEFAULT 'IDR',
  `theme_preference` ENUM('light', 'dark') NOT NULL DEFAULT 'light',
  `pin_hash` VARCHAR(255) DEFAULT NULL,
  `privacy_lock_children` TINYINT(1) NOT NULL DEFAULT 0,
  `notify_bills` TINYINT(1) NOT NULL DEFAULT 1,
  `notify_low_stock` TINYINT(1) NOT NULL DEFAULT 1,
  `notify_events` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tabel Pengguna (Akun Login Keluarga)
CREATE TABLE `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('admin', 'parent', 'member') NOT NULL DEFAULT 'admin',
  `avatar_color` VARCHAR(20) NOT NULL DEFAULT '#162A45',
  `points` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_family` (`family_id`),
  CONSTRAINT `fk_users_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tabel Anggota Keluarga
CREATE TABLE `family_members` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `relation` VARCHAR(60) NOT NULL,
  `birth_date` DATE DEFAULT NULL,
  `avatar_color` VARCHAR(20) NOT NULL DEFAULT '#3B6998',
  `points` INT NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_members_family` (`family_id`),
  CONSTRAINT `fk_members_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Tabel Tugas Rumah
CREATE TABLE `chores` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(180) NOT NULL,
  `description` TEXT,
  `assignee_id` BIGINT UNSIGNED DEFAULT NULL,
  `category` VARCHAR(80) NOT NULL DEFAULT 'Kebersihan',
  `priority` ENUM('rendah', 'sedang', 'tinggi') NOT NULL DEFAULT 'sedang',
  `status` ENUM('belum', 'sedang', 'selesai') NOT NULL DEFAULT 'belum',
  `due_date` DATE DEFAULT NULL,
  `points` INT NOT NULL DEFAULT 10,
  `is_daily_checklist` TINYINT(1) NOT NULL DEFAULT 0,
  `completed_at` DATETIME DEFAULT NULL,
  `completed_by` VARCHAR(120) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_chores_family_status` (`family_id`, `status`),
  KEY `idx_chores_assignee` (`assignee_id`),
  CONSTRAINT `fk_chores_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_chores_assignee` FOREIGN KEY (`assignee_id`) REFERENCES `family_members` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Riwayat Penyelesaian Tugas
CREATE TABLE `chore_history` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `chore_id` BIGINT UNSIGNED DEFAULT NULL,
  `chore_title` VARCHAR(180) NOT NULL,
  `member_name` VARCHAR(120) NOT NULL,
  `points_earned` INT NOT NULL DEFAULT 0,
  `completed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_chore_history_family` (`family_id`),
  CONSTRAINT `fk_chore_history_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Inventaris & Persediaan Rumah
CREATE TABLE `inventory_items` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `quantity` DECIMAL(10,2) NOT NULL DEFAULT 0,
  `unit` VARCHAR(40) NOT NULL DEFAULT 'pcs',
  `storage_location` VARCHAR(120) NOT NULL DEFAULT 'Dapur',
  `purchase_date` DATE DEFAULT NULL,
  `min_stock` DECIMAL(10,2) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_inventory_family` (`family_id`),
  CONSTRAINT `fk_inventory_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Riwayat Penambahan & Pengurangan Stok
CREATE TABLE `inventory_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `item_id` BIGINT UNSIGNED NOT NULL,
  `item_name` VARCHAR(150) NOT NULL,
  `change_type` ENUM('masuk', 'keluar', 'penyesuaian') NOT NULL,
  `delta` DECIMAL(10,2) NOT NULL,
  `quantity_after` DECIMAL(10,2) NOT NULL,
  `note` VARCHAR(255) DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_inv_logs_family` (`family_id`),
  KEY `idx_inv_logs_item` (`item_id`),
  CONSTRAINT `fk_inv_logs_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_inv_logs_item` FOREIGN KEY (`item_id`) REFERENCES `inventory_items` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Daftar Belanja Terintegrasi
CREATE TABLE `shopping_items` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `quantity` DECIMAL(10,2) NOT NULL DEFAULT 1,
  `unit` VARCHAR(40) NOT NULL DEFAULT 'pcs',
  `estimated_price` BIGINT NOT NULL DEFAULT 0,
  `category` VARCHAR(80) NOT NULL DEFAULT 'Sembako',
  `is_purchased` TINYINT(1) NOT NULL DEFAULT 0,
  `linked_inventory_id` BIGINT UNSIGNED DEFAULT NULL,
  `synced_to_inventory` TINYINT(1) NOT NULL DEFAULT 0,
  `purchased_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_shopping_family` (`family_id`),
  CONSTRAINT `fk_shopping_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_shopping_inventory` FOREIGN KEY (`linked_inventory_id`) REFERENCES `inventory_items` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Profil Anak
CREATE TABLE `children` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `birth_date` DATE NOT NULL,
  `gender` ENUM('L', 'P') NOT NULL,
  `photo_data` LONGTEXT DEFAULT NULL,
  `notes` TEXT,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_children_family` (`family_id`),
  CONSTRAINT `fk_children_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Pengukuran Pertumbuhan Anak
CREATE TABLE `child_measurements` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `child_id` BIGINT UNSIGNED NOT NULL,
  `measured_at` DATE NOT NULL,
  `weight_kg` DECIMAL(5,2) NOT NULL,
  `height_cm` DECIMAL(5,2) NOT NULL,
  `head_cm` DECIMAL(5,2) DEFAULT NULL,
  `note` VARCHAR(255) DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_child_meas_family` (`family_id`, `child_id`),
  CONSTRAINT `fk_child_meas_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_child_meas_child` FOREIGN KEY (`child_id`) REFERENCES `children` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Catatan Perkembangan, Imunisasi, MPASI, Tidur & Kesehatan Anak
CREATE TABLE `child_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `child_id` BIGINT UNSIGNED NOT NULL,
  `log_type` ENUM('milestone','aktivitas','tidur','makanan','asi_mpasi','imunisasi','kesehatan','catatan') NOT NULL,
  `title` VARCHAR(180) NOT NULL,
  `details` TEXT,
  `log_date` DATE NOT NULL,
  `log_time` VARCHAR(10) DEFAULT NULL,
  `sleep_hours` DECIMAL(4,1) DEFAULT NULL,
  `milestone_achieved` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_child_logs_family` (`family_id`, `child_id`),
  CONSTRAINT `fk_child_logs_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_child_logs_child` FOREIGN KEY (`child_id`) REFERENCES `children` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Kalender Keluarga
CREATE TABLE `calendar_events` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(180) NOT NULL,
  `category` ENUM('keluarga','imunisasi','pemeriksaan','ulang_tahun','tagihan','lainnya') NOT NULL DEFAULT 'keluarga',
  `event_date` DATE NOT NULL,
  `event_time` VARCHAR(10) DEFAULT NULL,
  `reminder_minutes` INT NOT NULL DEFAULT 60,
  `description` TEXT,
  `is_recurring_yearly` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_calendar_family_date` (`family_id`, `event_date`),
  CONSTRAINT `fk_calendar_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Transaksi Keuangan (Pemasukan & Pengeluaran)
CREATE TABLE `transactions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `type` ENUM('pemasukan', 'pengeluaran') NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `source_or_merchant` VARCHAR(150) DEFAULT '',
  `amount` BIGINT NOT NULL,
  `tx_date` DATE NOT NULL,
  `note` VARCHAR(255) DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_tx_family_date` (`family_id`, `tx_date`),
  CONSTRAINT `fk_tx_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Anggaran Bulanan per Kategori
CREATE TABLE `budgets` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `month_key` CHAR(7) NOT NULL,
  `limit_amount` BIGINT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_budget_family_cat_month` (`family_id`, `category`, `month_key`),
  CONSTRAINT `fk_budgets_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Target Tabungan Keluarga
CREATE TABLE `savings_goals` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `target_amount` BIGINT NOT NULL,
  `current_amount` BIGINT NOT NULL DEFAULT 0,
  `target_date` DATE DEFAULT NULL,
  `note` VARCHAR(255) DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_savings_family` (`family_id`),
  CONSTRAINT `fk_savings_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Cicilan & Tagihan
CREATE TABLE `bills` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `amount` BIGINT NOT NULL,
  `due_date` DATE NOT NULL,
  `status` ENUM('belum_bayar', 'lunas') NOT NULL DEFAULT 'belum_bayar',
  `last_paid_at` DATETIME DEFAULT NULL,
  `note` VARCHAR(255) DEFAULT '',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_bills_family_due` (`family_id`, `due_date`),
  CONSTRAINT `fk_bills_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. Riwayat Pembayaran Tagihan
CREATE TABLE `bill_payments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `bill_id` BIGINT UNSIGNED NOT NULL,
  `bill_name` VARCHAR(150) NOT NULL,
  `amount` BIGINT NOT NULL,
  `paid_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_bill_pay_family` (`family_id`),
  CONSTRAINT `fk_bill_pay_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_bill_pay_bill` FOREIGN KEY (`bill_id`) REFERENCES `bills` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. Catatan & Pengingat Keluarga
CREATE TABLE `notes` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(180) NOT NULL,
  `content` TEXT NOT NULL,
  `category` VARCHAR(80) NOT NULL DEFAULT 'Umum',
  `is_important` TINYINT(1) NOT NULL DEFAULT 0,
  `reminder_at` DATETIME DEFAULT NULL,
  `reminder_done` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notes_family` (`family_id`),
  CONSTRAINT `fk_notes_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. Habit Tracker Keluarga
CREATE TABLE `habits` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `target_frequency` VARCHAR(60) NOT NULL DEFAULT 'Harian',
  `streak` INT NOT NULL DEFAULT 0,
  `last_checked_date` DATE DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_habits_family` (`family_id`),
  CONSTRAINT `fk_habits_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. Target Bersama Keluarga (Family Goals)
CREATE TABLE `family_goals` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(180) NOT NULL,
  `target_value` INT NOT NULL DEFAULT 100,
  `current_value` INT NOT NULL DEFAULT 0,
  `unit` VARCHAR(40) NOT NULL DEFAULT '%',
  `deadline` DATE DEFAULT NULL,
  `category` VARCHAR(80) NOT NULL DEFAULT 'Keluarga',
  `status` ENUM('berjalan', 'tercapai') NOT NULL DEFAULT 'berjalan',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_goals_family` (`family_id`),
  CONSTRAINT `fk_goals_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 21. Monthly Family Review
CREATE TABLE `monthly_reviews` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `month_key` CHAR(7) NOT NULL,
  `highlights` TEXT,
  `challenges` TEXT,
  `next_month_focus` TEXT,
  `rating` TINYINT NOT NULL DEFAULT 5,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_review_family_month` (`family_id`, `month_key`),
  CONSTRAINT `fk_reviews_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 22. Log Aktivitas Keluarga (Family Activity Log & Timeline)
CREATE TABLE `activity_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `family_id` BIGINT UNSIGNED NOT NULL,
  `actor_name` VARCHAR(120) NOT NULL,
  `module` VARCHAR(60) NOT NULL,
  `action` VARCHAR(60) NOT NULL,
  `description` VARCHAR(255) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_activity_family_created` (`family_id`, `created_at`),
  CONSTRAINT `fk_activity_family` FOREIGN KEY (`family_id`) REFERENCES `families` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

COMMIT;
