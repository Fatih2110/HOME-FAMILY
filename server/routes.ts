import type { Express, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { db, logFamilyActivity } from './db';
import {
  clearSessionCookie,
  createSession,
  extractSessionToken,
  hashSecret,
  lookupSession,
  requireAuth,
  setSessionCookie,
  verifySecret,
} from './auth';
import { DEMO_EMAIL, ensureDemoFamily } from './seedDemo';

const CITY_COORDS: Record<string, { lat: number; lon: number }> = {
  Jakarta: { lat: -6.2088, lon: 106.8456 },
  Bandung: { lat: -6.9175, lon: 107.6191 },
  Surabaya: { lat: -7.2575, lon: 112.7521 },
  Yogyakarta: { lat: -7.7956, lon: 110.3695 },
  Semarang: { lat: -6.9932, lon: 110.4203 },
  Medan: { lat: 3.5952, lon: 98.6722 },
  Makassar: { lat: -5.1477, lon: 119.4327 },
  Denpasar: { lat: -8.6705, lon: 115.2126 },
  Malang: { lat: -7.9666, lon: 112.6326 },
  Balikpapan: { lat: -1.2379, lon: 116.8529 },
  Palembang: { lat: -2.9761, lon: 104.7754 },
  Bogor: { lat: -6.5971, lon: 106.806 },
};

function mapWeatherCode(code: number): string {
  if (code === 0) return 'Cerah';
  if (code <= 3) return 'Cerah Berawan';
  if (code <= 48) return 'Berkabut';
  if (code <= 67) return 'Hujan Ringan';
  if (code <= 82) return 'Hujan Deras';
  if (code >= 95) return 'Hujan Petir';
  return 'Berawan';
}

function getSafeFamilyProfile(familyId: number) {
  const row = db
    .prepare(
      `SELECT id, name, city, currency, theme_preference, pin_hash, privacy_lock_children,
              notify_bills, notify_low_stock, notify_events, created_at, updated_at
       FROM families WHERE id = ?`
    )
    .get(familyId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    currency: row.currency,
    theme_preference: row.theme_preference,
    has_pin: Boolean(row.pin_hash),
    privacy_lock_children: Boolean(row.privacy_lock_children),
    notify_bills: Boolean(row.notify_bills),
    notify_low_stock: Boolean(row.notify_low_stock),
    notify_events: Boolean(row.notify_events),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function asNonEmptyStr(val: unknown, maxLen = 200): string | null {
  if (typeof val !== 'string') return null;
  const t = val.trim();
  if (!t || t.length > maxLen) return null;
  return t;
}

export function registerApiRoutes(app: Express) {
  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'HOME NEXUS' });
  });

  // SQL Export (MySQL schema ready for phpMyAdmin)
  app.get('/api/export/sql', (_req, res) => {
    const sqlPath = path.resolve(process.cwd(), 'database', 'home_nexus.sql');
    if (!fs.existsSync(sqlPath)) {
      res.status(404).json({ error: 'Berkas SQL tidak ditemukan.' });
      return;
    }
    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="home_nexus.sql"');
    res.sendFile(sqlPath);
  });

  // ==================== AUTH ROUTES ====================
  app.get('/api/auth/me', (req, res) => {
    const token = extractSessionToken(req);
    if (!token) {
      res.json({ authenticated: false });
      return;
    }
    const ctx = lookupSession(token);
    if (!ctx) {
      res.json({ authenticated: false });
      return;
    }
    const user = db
      .prepare(`SELECT id, family_id, name, email, role, avatar_color, points FROM users WHERE id = ?`)
      .get(ctx.userId);
    const family = getSafeFamilyProfile(ctx.familyId);
    res.json({
      authenticated: true,
      user,
      family,
      csrfToken: ctx.csrfToken,
      sessionToken: ctx.sessionId,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const familyName = asNonEmptyStr(req.body?.familyName, 120);
    const name = asNonEmptyStr(req.body?.name, 120);
    const emailRaw = asNonEmptyStr(req.body?.email, 190);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const city = asNonEmptyStr(req.body?.city, 80) || 'Jakarta';

    if (!familyName || !name || !emailRaw || !emailRaw.includes('@')) {
      res.status(400).json({ error: 'Nama keluarga, nama lengkap, dan email valid wajib diisi.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }

    const email = emailRaw.toLowerCase();
    const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
    if (existing) {
      res.status(409).json({ error: 'Email sudah terdaftar. Silakan masuk.' });
      return;
    }

    db.exec('BEGIN');
    try {
      const famRes = db
        .prepare(`INSERT INTO families (name, city, currency, theme_preference) VALUES (?, ?, 'IDR', 'light')`)
        .run(familyName, city);
      const familyId = Number(famRes.lastInsertRowid);

      const userRes = db
        .prepare(
          `INSERT INTO users (family_id, name, email, password_hash, role, avatar_color, points) VALUES (?, ?, ?, ?, 'admin', '#162A45', 0)`
        )
        .run(familyId, name, email, hashSecret(password));
      const userId = Number(userRes.lastInsertRowid);

      db.prepare(
        `INSERT INTO family_members (family_id, name, relation, avatar_color, points) VALUES (?, ?, 'Admin Keluarga', '#162A45', 0)`
      ).run(familyId, name);

      logFamilyActivity(familyId, name, 'Keluarga', 'Registrasi', `Mendaftarkan akun keluarga ${familyName}`);
      db.exec('COMMIT');

      const { sessionId, csrfToken } = createSession(userId, familyId);
      setSessionCookie(req, res, sessionId);

      const user = db
        .prepare(`SELECT id, family_id, name, email, role, avatar_color, points FROM users WHERE id = ?`)
        .get(userId);
      const family = getSafeFamilyProfile(familyId);

      res.status(201).json({ user, family, csrfToken, sessionToken: sessionId });
    } catch (err) {
      db.exec('ROLLBACK');
      console.error(err);
      res.status(500).json({ error: 'Gagal mendaftarkan keluarga.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    const emailRaw = asNonEmptyStr(req.body?.email, 190);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!emailRaw || !password) {
      res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
      return;
    }

    const userRow = db
      .prepare(`SELECT id, family_id, name, email, password_hash, role, avatar_color, points FROM users WHERE email = ?`)
      .get(emailRaw.toLowerCase()) as
      | {
          id: number;
          family_id: number;
          name: string;
          email: string;
          password_hash: string;
          role: string;
          avatar_color: string;
          points: number;
        }
      | undefined;

    if (!userRow || !verifySecret(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Email atau kata sandi salah.' });
      return;
    }

    const { sessionId, csrfToken } = createSession(userRow.id, userRow.family_id);
    setSessionCookie(req, res, sessionId);

    const family = getSafeFamilyProfile(userRow.family_id);
    res.json({
      user: {
        id: userRow.id,
        family_id: userRow.family_id,
        name: userRow.name,
        email: userRow.email,
        role: userRow.role,
        avatar_color: userRow.avatar_color,
        points: userRow.points,
      },
      family,
      csrfToken,
      sessionToken: sessionId,
    });
  });

  app.post('/api/auth/demo', (req, res) => {
    try {
      const { userId, familyId } = ensureDemoFamily();
      const { sessionId, csrfToken } = createSession(userId, familyId);
      setSessionCookie(req, res, sessionId);
      const user = db
        .prepare(`SELECT id, family_id, name, email, role, avatar_color, points FROM users WHERE id = ?`)
        .get(userId);
      const family = getSafeFamilyProfile(familyId);
      res.json({ user, family, csrfToken, sessionToken: sessionId, isDemo: true, demoEmail: DEMO_EMAIL });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Gagal memuat sesi demo.' });
    }
  });

  app.post('/api/auth/logout', requireAuth, (req, res) => {
    db.prepare(`DELETE FROM sessions WHERE id = ?`).run(req.auth!.sessionId);
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // ==================== WEATHER ====================
  app.get('/api/weather', requireAuth, async (req, res) => {
    const cityParam = typeof req.query.city === 'string' ? req.query.city.trim() : 'Jakarta';
    const city = CITY_COORDS[cityParam] ? cityParam : 'Jakarta';
    const coords = CITY_COORDS[city];

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=Asia%2FJakarta`;
      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!resp.ok) throw new Error('Weather upstream error');
      const data = (await resp.json()) as {
        current?: {
          temperature_2m: number;
          relative_humidity_2m: number;
          weather_code: number;
          wind_speed_10m: number;
        };
      };
      if (data.current) {
        res.json({
          city,
          temperature: Math.round(data.current.temperature_2m),
          condition: mapWeatherCode(data.current.weather_code),
          humidity: Math.round(data.current.relative_humidity_2m),
          windSpeed: Math.round(data.current.wind_speed_10m),
          source: 'Open-Meteo Live',
        });
        return;
      }
    } catch {
      // Fallback when offline or sandbox blocks external weather call
    }

    res.json({
      city,
      temperature: 29,
      condition: 'Cerah Berawan',
      humidity: 72,
      windSpeed: 11,
      source: 'Prakiraan Lokal',
    });
  });

  // ==================== FULL FAMILY WORKSPACE HYDRATION ====================
  app.get('/api/workspace', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const family = getSafeFamilyProfile(fid);
    const members = db.prepare(`SELECT * FROM family_members WHERE family_id = ? ORDER BY id ASC`).all(fid);
    const chores = db
      .prepare(
        `SELECT c.*, m.name as assignee_name FROM chores c
         LEFT JOIN family_members m ON m.id = c.assignee_id
         WHERE c.family_id = ? ORDER BY c.id DESC`
      )
      .all(fid);
    const choreHistory = db
      .prepare(`SELECT * FROM chore_history WHERE family_id = ? ORDER BY id DESC LIMIT 40`)
      .all(fid);
    const inventory = db
      .prepare(`SELECT * FROM inventory_items WHERE family_id = ? ORDER BY name ASC`)
      .all(fid);
    const inventoryLogs = db
      .prepare(`SELECT * FROM inventory_logs WHERE family_id = ? ORDER BY id DESC LIMIT 50`)
      .all(fid);
    const shopping = db
      .prepare(`SELECT * FROM shopping_items WHERE family_id = ? ORDER BY is_purchased ASC, id DESC`)
      .all(fid);
    const children = db
      .prepare(`SELECT * FROM children WHERE family_id = ? ORDER BY id ASC`)
      .all(fid);
    const childMeasurements = db
      .prepare(`SELECT * FROM child_measurements WHERE family_id = ? ORDER BY measured_at ASC, id ASC`)
      .all(fid);
    const childLogs = db
      .prepare(`SELECT * FROM child_logs WHERE family_id = ? ORDER BY log_date DESC, id DESC`)
      .all(fid);
    const calendarEvents = db
      .prepare(`SELECT * FROM calendar_events WHERE family_id = ? ORDER BY event_date ASC, event_time ASC`)
      .all(fid);
    const transactions = db
      .prepare(`SELECT * FROM transactions WHERE family_id = ? ORDER BY tx_date DESC, id DESC`)
      .all(fid);
    const budgets = db
      .prepare(`SELECT * FROM budgets WHERE family_id = ? ORDER BY month_key DESC, category ASC`)
      .all(fid);
    const savingsGoals = db
      .prepare(`SELECT * FROM savings_goals WHERE family_id = ? ORDER BY id DESC`)
      .all(fid);
    const bills = db
      .prepare(`SELECT * FROM bills WHERE family_id = ? ORDER BY due_date ASC`)
      .all(fid);
    const billPayments = db
      .prepare(`SELECT * FROM bill_payments WHERE family_id = ? ORDER BY id DESC LIMIT 40`)
      .all(fid);
    const notes = db
      .prepare(`SELECT * FROM notes WHERE family_id = ? ORDER BY is_important DESC, id DESC`)
      .all(fid);
    const habits = db
      .prepare(`SELECT * FROM habits WHERE family_id = ? ORDER BY id ASC`)
      .all(fid);
    const familyGoals = db
      .prepare(`SELECT * FROM family_goals WHERE family_id = ? ORDER BY id DESC`)
      .all(fid);
    const monthlyReviews = db
      .prepare(`SELECT * FROM monthly_reviews WHERE family_id = ? ORDER BY month_key DESC`)
      .all(fid);
    const activityLogs = db
      .prepare(`SELECT * FROM activity_logs WHERE family_id = ? ORDER BY id DESC LIMIT 60`)
      .all(fid);

    res.json({
      family,
      members,
      chores,
      choreHistory,
      inventory,
      inventoryLogs,
      shopping,
      children,
      childMeasurements,
      childLogs,
      calendarEvents,
      transactions,
      budgets,
      savingsGoals,
      bills,
      billPayments,
      notes,
      habits,
      familyGoals,
      monthlyReviews,
      activityLogs,
    });
  });

  // ==================== FAMILY MEMBERS ====================
  app.post('/api/members', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const name = asNonEmptyStr(req.body?.name, 120);
    const relation = asNonEmptyStr(req.body?.relation, 60);
    if (!name || !relation) {
      res.status(400).json({ error: 'Nama dan peran anggota wajib diisi.' });
      return;
    }
    const birthDate = typeof req.body?.birth_date === 'string' && req.body.birth_date ? req.body.birth_date : null;
    const avatarColor = asNonEmptyStr(req.body?.avatar_color, 20) || '#3B6998';

    const info = db
      .prepare(`INSERT INTO family_members (family_id, name, relation, birth_date, avatar_color) VALUES (?, ?, ?, ?, ?)`)
      .run(fid, name, relation, birthDate, avatarColor);
    logFamilyActivity(fid, req.auth!.userName, 'Pengaturan', 'Tambah Anggota', `Menambahkan anggota keluarga: ${name} (${relation})`);
    const created = db.prepare(`SELECT * FROM family_members WHERE id = ? AND family_id = ?`).get(info.lastInsertRowid, fid);
    res.status(201).json(created);
  });

  app.delete('/api/members/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT name FROM family_members WHERE id = ? AND family_id = ?`).get(id, fid) as { name: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Anggota tidak ditemukan.' });
      return;
    }
    db.prepare(`DELETE FROM family_members WHERE id = ? AND family_id = ?`).run(id, fid);
    logFamilyActivity(fid, req.auth!.userName, 'Pengaturan', 'Hapus Anggota', `Menghapus anggota: ${existing.name}`);
    res.json({ ok: true });
  });

  // ==================== CHORES ====================
  app.post('/api/chores', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const title = asNonEmptyStr(req.body?.title, 180);
    if (!title) {
      res.status(400).json({ error: 'Judul tugas wajib diisi.' });
      return;
    }
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const assigneeId = req.body?.assignee_id ? Number(req.body.assignee_id) : null;
    if (assigneeId) {
      const m = db.prepare(`SELECT id FROM family_members WHERE id = ? AND family_id = ?`).get(assigneeId, fid);
      if (!m) {
        res.status(400).json({ error: 'Anggota penanggung jawab tidak valid.' });
        return;
      }
    }
    const category = asNonEmptyStr(req.body?.category, 80) || 'Kebersihan';
    const priority = ['rendah', 'sedang', 'tinggi'].includes(req.body?.priority) ? req.body.priority : 'sedang';
    const status = ['belum', 'sedang', 'selesai'].includes(req.body?.status) ? req.body.status : 'belum';
    const dueDate = typeof req.body?.due_date === 'string' && req.body.due_date ? req.body.due_date : null;
    const points = Math.max(1, Math.min(500, Number(req.body?.points) || 10));
    const isDaily = req.body?.is_daily_checklist ? 1 : 0;

    const info = db
      .prepare(
        `INSERT INTO chores (family_id, title, description, assignee_id, category, priority, status, due_date, points, is_daily_checklist)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(fid, title, description, assigneeId, category, priority, status, dueDate, points, isDaily);

    logFamilyActivity(fid, req.auth!.userName, 'Tugas Rumah', 'Tambah Tugas', `Menambahkan tugas: ${title}`);
    const row = db
      .prepare(
        `SELECT c.*, m.name as assignee_name FROM chores c LEFT JOIN family_members m ON m.id = c.assignee_id WHERE c.id = ?`
      )
      .get(info.lastInsertRowid);
    res.status(201).json(row);
  });

  app.put('/api/chores/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT * FROM chores WHERE id = ? AND family_id = ?`).get(id, fid) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }
    const title = asNonEmptyStr(req.body?.title, 180) || String(existing.title);
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : String(existing.description);
    const assigneeId = req.body?.assignee_id !== undefined ? (req.body.assignee_id ? Number(req.body.assignee_id) : null) : (existing.assignee_id as number | null);
    const category = asNonEmptyStr(req.body?.category, 80) || String(existing.category);
    const priority = ['rendah', 'sedang', 'tinggi'].includes(req.body?.priority) ? String(req.body.priority) : String(existing.priority);
    const newStatus = ['belum', 'sedang', 'selesai'].includes(req.body?.status) ? String(req.body.status) : String(existing.status);
    const dueDate = req.body?.due_date !== undefined ? (req.body.due_date ? String(req.body.due_date) : null) : (existing.due_date as string | null);
    const points = req.body?.points !== undefined ? Math.max(1, Math.min(500, Number(req.body.points) || 10)) : Number(existing.points);
    const isDaily = req.body?.is_daily_checklist !== undefined ? (req.body.is_daily_checklist ? 1 : 0) : Number(existing.is_daily_checklist);

    const becomingDone = existing.status !== 'selesai' && newStatus === 'selesai';
    const completedAt = becomingDone ? new Date().toISOString() : newStatus === 'selesai' ? (existing.completed_at as string | null) : null;
    const completedBy = becomingDone ? req.auth!.userName : newStatus === 'selesai' ? (existing.completed_by as string | null) : null;

    db.exec('BEGIN');
    try {
      db.prepare(
        `UPDATE chores SET title = ?, description = ?, assignee_id = ?, category = ?, priority = ?, status = ?,
         due_date = ?, points = ?, is_daily_checklist = ?, completed_at = ?, completed_by = ?, updated_at = datetime('now')
         WHERE id = ? AND family_id = ?`
      ).run(title, description, assigneeId, category, priority, newStatus, dueDate, points, isDaily, completedAt, completedBy, id, fid);

      if (becomingDone) {
        let awardName = req.auth!.userName;
        if (assigneeId) {
          const member = db.prepare(`SELECT id, name FROM family_members WHERE id = ? AND family_id = ?`).get(assigneeId, fid) as
            | { id: number; name: string }
            | undefined;
          if (member) {
            awardName = member.name;
            db.prepare(`UPDATE family_members SET points = points + ? WHERE id = ? AND family_id = ?`).run(points, member.id, fid);
          }
        }
        db.prepare(`INSERT INTO chore_history (family_id, chore_id, chore_title, member_name, points_earned) VALUES (?, ?, ?, ?, ?)`).run(
          fid,
          id,
          title,
          awardName,
          points
        );
        logFamilyActivity(fid, awardName, 'Tugas Rumah', 'Selesai', `Menyelesaikan "${title}" (+${points} poin)`);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const updated = db
      .prepare(
        `SELECT c.*, m.name as assignee_name FROM chores c LEFT JOIN family_members m ON m.id = c.assignee_id WHERE c.id = ?`
      )
      .get(id);
    res.json(updated);
  });

  app.delete('/api/chores/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT title FROM chores WHERE id = ? AND family_id = ?`).get(id, fid) as { title: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }
    db.prepare(`DELETE FROM chores WHERE id = ? AND family_id = ?`).run(id, fid);
    logFamilyActivity(fid, req.auth!.userName, 'Tugas Rumah', 'Hapus Tugas', `Menghapus tugas: ${existing.title}`);
    res.json({ ok: true });
  });

  // ==================== INVENTORY ====================
  app.post('/api/inventory', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const name = asNonEmptyStr(req.body?.name, 150);
    const category = asNonEmptyStr(req.body?.category, 80) || 'Umum';
    const quantity = Number(req.body?.quantity);
    const unit = asNonEmptyStr(req.body?.unit, 40) || 'pcs';
    const location = asNonEmptyStr(req.body?.storage_location, 120) || 'Dapur';
    const purchaseDate = typeof req.body?.purchase_date === 'string' && req.body.purchase_date ? req.body.purchase_date : null;
    const minStock = Math.max(0, Number(req.body?.min_stock) || 1);

    if (!name || !Number.isFinite(quantity) || quantity < 0) {
      res.status(400).json({ error: 'Nama barang dan jumlah stok valid wajib diisi.' });
      return;
    }

    db.exec('BEGIN');
    try {
      const info = db
        .prepare(
          `INSERT INTO inventory_items (family_id, name, category, quantity, unit, storage_location, purchase_date, min_stock)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(fid, name, category, quantity, unit, location, purchaseDate, minStock);
      const itemId = Number(info.lastInsertRowid);
      db.prepare(
        `INSERT INTO inventory_logs (family_id, item_id, item_name, change_type, delta, quantity_after, note)
         VALUES (?, ?, ?, 'masuk', ?, ?, 'Stok awal barang')`
      ).run(fid, itemId, name, quantity, quantity);
      logFamilyActivity(fid, req.auth!.userName, 'Inventaris', 'Tambah Barang', `Menambahkan ${name} (${quantity} ${unit})`);
      db.exec('COMMIT');
      const created = db.prepare(`SELECT * FROM inventory_items WHERE id = ?`).get(itemId);
      res.status(201).json(created);
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  app.post('/api/inventory/:id/adjust', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    const delta = Number(req.body?.delta);
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

    if (!Number.isFinite(delta) || delta === 0) {
      res.status(400).json({ error: 'Perubahan stok tidak boleh nol.' });
      return;
    }

    const item = db.prepare(`SELECT * FROM inventory_items WHERE id = ? AND family_id = ?`).get(id, fid) as
      | { id: number; name: string; quantity: number; unit: string }
      | undefined;
    if (!item) {
      res.status(404).json({ error: 'Barang inventaris tidak ditemukan.' });
      return;
    }

    const nextQty = Math.max(0, Math.round((item.quantity + delta) * 100) / 100);
    const changeType = delta > 0 ? 'masuk' : 'keluar';

    db.exec('BEGIN');
    try {
      db.prepare(`UPDATE inventory_items SET quantity = ?, updated_at = datetime('now') WHERE id = ? AND family_id = ?`).run(
        nextQty,
        id,
        fid
      );
      db.prepare(
        `INSERT INTO inventory_logs (family_id, item_id, item_name, change_type, delta, quantity_after, note)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(fid, id, item.name, changeType, delta, nextQty, note || (delta > 0 ? 'Penambahan stok' : 'Pemakaian stok'));
      logFamilyActivity(
        fid,
        req.auth!.userName,
        'Inventaris',
        delta > 0 ? 'Tambah Stok' : 'Kurangi Stok',
        `${item.name}: ${delta > 0 ? '+' : ''}${delta} ${item.unit} (sisa ${nextQty})`
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const updated = db.prepare(`SELECT * FROM inventory_items WHERE id = ?`).get(id);
    res.json(updated);
  });

  app.delete('/api/inventory/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT name FROM inventory_items WHERE id = ? AND family_id = ?`).get(id, fid) as { name: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Barang tidak ditemukan.' });
      return;
    }
    db.prepare(`DELETE FROM inventory_items WHERE id = ? AND family_id = ?`).run(id, fid);
    logFamilyActivity(fid, req.auth!.userName, 'Inventaris', 'Hapus Barang', `Menghapus barang: ${existing.name}`);
    res.json({ ok: true });
  });

  // ==================== SHOPPING LIST ====================
  app.post('/api/shopping', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const name = asNonEmptyStr(req.body?.name, 150);
    const quantity = Math.max(0.1, Number(req.body?.quantity) || 1);
    const unit = asNonEmptyStr(req.body?.unit, 40) || 'pcs';
    const estimatedPrice = Math.max(0, Math.round(Number(req.body?.estimated_price) || 0));
    const category = asNonEmptyStr(req.body?.category, 80) || 'Sembako';
    const linkedInvId = req.body?.linked_inventory_id ? Number(req.body.linked_inventory_id) : null;

    if (!name) {
      res.status(400).json({ error: 'Nama barang belanja wajib diisi.' });
      return;
    }

    const info = db
      .prepare(
        `INSERT INTO shopping_items (family_id, name, quantity, unit, estimated_price, category, linked_inventory_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(fid, name, quantity, unit, estimatedPrice, category, linkedInvId);

    logFamilyActivity(fid, req.auth!.userName, 'Daftar Belanja', 'Tambah Item', `Menambahkan "${name}" ke daftar belanja`);
    const created = db.prepare(`SELECT * FROM shopping_items WHERE id = ?`).get(info.lastInsertRowid);
    res.status(201).json(created);
  });

  app.put('/api/shopping/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT * FROM shopping_items WHERE id = ? AND family_id = ?`).get(id, fid) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Item belanja tidak ditemukan.' });
      return;
    }
    const isPurchased = req.body?.is_purchased !== undefined ? (req.body.is_purchased ? 1 : 0) : Number(existing.is_purchased);
    const purchasedAt = isPurchased ? ((existing.purchased_at as string | null) || new Date().toISOString()) : null;

    db.prepare(
      `UPDATE shopping_items SET is_purchased = ?, purchased_at = ?, updated_at = datetime('now') WHERE id = ? AND family_id = ?`
    ).run(isPurchased, purchasedAt, id, fid);
    const updated = db.prepare(`SELECT * FROM shopping_items WHERE id = ?`).get(id);
    res.json(updated);
  });

  app.post('/api/shopping/:id/sync-inventory', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    const item = db.prepare(`SELECT * FROM shopping_items WHERE id = ? AND family_id = ?`).get(id, fid) as
      | {
          id: number;
          name: string;
          quantity: number;
          unit: string;
          category: string;
          linked_inventory_id: number | null;
          synced_to_inventory: number;
        }
      | undefined;

    if (!item) {
      res.status(404).json({ error: 'Item belanja tidak ditemukan.' });
      return;
    }
    if (item.synced_to_inventory) {
      res.status(400).json({ error: 'Item ini sudah disinkronkan ke stok inventaris.' });
      return;
    }

    db.exec('BEGIN');
    try {
      let invId = item.linked_inventory_id;
      if (invId) {
        const inv = db.prepare(`SELECT * FROM inventory_items WHERE id = ? AND family_id = ?`).get(invId, fid) as
          | { id: number; name: string; quantity: number }
          | undefined;
        if (inv) {
          const nextQty = inv.quantity + item.quantity;
          db.prepare(`UPDATE inventory_items SET quantity = ?, purchase_date = date('now'), updated_at = datetime('now') WHERE id = ?`).run(
            nextQty,
            inv.id
          );
          db.prepare(
            `INSERT INTO inventory_logs (family_id, item_id, item_name, change_type, delta, quantity_after, note)
             VALUES (?, ?, ?, 'masuk', ?, ?, 'Dari daftar belanja')`
          ).run(fid, inv.id, inv.name, item.quantity, nextQty);
        } else {
          invId = null;
        }
      }

      if (!invId) {
        // Check by case-insensitive name
        const byName = db
          .prepare(`SELECT id, name, quantity FROM inventory_items WHERE family_id = ? AND LOWER(name) = LOWER(?)`)
          .get(fid, item.name) as { id: number; name: string; quantity: number } | undefined;
        if (byName) {
          invId = byName.id;
          const nextQty = byName.quantity + item.quantity;
          db.prepare(`UPDATE inventory_items SET quantity = ?, purchase_date = date('now'), updated_at = datetime('now') WHERE id = ?`).run(
            nextQty,
            invId
          );
          db.prepare(
            `INSERT INTO inventory_logs (family_id, item_id, item_name, change_type, delta, quantity_after, note)
             VALUES (?, ?, ?, 'masuk', ?, ?, 'Dari daftar belanja')`
          ).run(fid, invId, byName.name, item.quantity, nextQty);
        } else {
          const newInv = db
            .prepare(
              `INSERT INTO inventory_items (family_id, name, category, quantity, unit, storage_location, purchase_date, min_stock)
               VALUES (?, ?, ?, ?, ?, 'Dapur', date('now'), 1)`
            )
            .run(fid, item.name, item.category, item.quantity, item.unit);
          invId = Number(newInv.lastInsertRowid);
          db.prepare(
            `INSERT INTO inventory_logs (family_id, item_id, item_name, change_type, delta, quantity_after, note)
             VALUES (?, ?, ?, 'masuk', ?, ?, 'Barang baru dari daftar belanja')`
          ).run(fid, invId, item.name, item.quantity, item.quantity);
        }
      }

      db.prepare(
        `UPDATE shopping_items SET is_purchased = 1, purchased_at = COALESCE(purchased_at, datetime('now')),
         linked_inventory_id = ?, synced_to_inventory = 1, updated_at = datetime('now') WHERE id = ? AND family_id = ?`
      ).run(invId, id, fid);

      logFamilyActivity(fid, req.auth!.userName, 'Daftar Belanja', 'Sinkron Inventaris', `Memasukkan ${item.name} (+${item.quantity} ${item.unit}) ke inventaris`);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const updated = db.prepare(`SELECT * FROM shopping_items WHERE id = ?`).get(id);
    res.json(updated);
  });

  app.delete('/api/shopping/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    db.prepare(`DELETE FROM shopping_items WHERE id = ? AND family_id = ?`).run(id, fid);
    res.json({ ok: true });
  });

  // ==================== CHILDREN & GROWTH ====================
  app.post('/api/children', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const name = asNonEmptyStr(req.body?.name, 120);
    const birthDate = asNonEmptyStr(req.body?.birth_date, 20);
    const gender = req.body?.gender === 'P' ? 'P' : req.body?.gender === 'L' ? 'L' : null;
    const photoData = typeof req.body?.photo_data === 'string' && req.body.photo_data.startsWith('data:image/')
      ? req.body.photo_data.slice(0, 600000)
      : null;
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';

    if (!name || !birthDate || !gender) {
      res.status(400).json({ error: 'Nama anak, tanggal lahir, dan jenis kelamin wajib diisi.' });
      return;
    }

    const info = db
      .prepare(`INSERT INTO children (family_id, name, birth_date, gender, photo_data, notes) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(fid, name, birthDate, gender, photoData, notes);
    logFamilyActivity(fid, req.auth!.userName, 'Perkembangan Anak', 'Tambah Profil', `Menambahkan profil anak: ${name}`);
    const created = db.prepare(`SELECT * FROM children WHERE id = ?`).get(info.lastInsertRowid);
    res.status(201).json(created);
  });

  app.delete('/api/children/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    db.prepare(`DELETE FROM children WHERE id = ? AND family_id = ?`).run(id, fid);
    res.json({ ok: true });
  });

  app.post('/api/children/:id/measurements', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const childId = Number(req.params.id);
    const child = db.prepare(`SELECT id, name FROM children WHERE id = ? AND family_id = ?`).get(childId, fid) as
      | { id: number; name: string }
      | undefined;
    if (!child) {
      res.status(404).json({ error: 'Profil anak tidak ditemukan.' });
      return;
    }
    const measuredAt = asNonEmptyStr(req.body?.measured_at, 20);
    const weightKg = Number(req.body?.weight_kg);
    const heightCm = Number(req.body?.height_cm);
    const headCm = req.body?.head_cm !== undefined && req.body?.head_cm !== '' ? Number(req.body.head_cm) : null;
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

    if (!measuredAt || !Number.isFinite(weightKg) || weightKg <= 0 || !Number.isFinite(heightCm) || heightCm <= 0) {
      res.status(400).json({ error: 'Tanggal ukur, berat badan, dan tinggi badan yang valid wajib diisi.' });
      return;
    }

    const info = db
      .prepare(
        `INSERT INTO child_measurements (family_id, child_id, measured_at, weight_kg, height_cm, head_cm, note)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(fid, childId, measuredAt, weightKg, heightCm, headCm, note);
    logFamilyActivity(fid, req.auth!.userName, 'Perkembangan Anak', 'Ukur Pertumbuhan', `${child.name}: ${weightKg} kg, ${heightCm} cm`);
    const created = db.prepare(`SELECT * FROM child_measurements WHERE id = ?`).get(info.lastInsertRowid);
    res.status(201).json(created);
  });

  app.post('/api/children/:id/logs', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const childId = Number(req.params.id);
    const child = db.prepare(`SELECT id, name FROM children WHERE id = ? AND family_id = ?`).get(childId, fid) as
      | { id: number; name: string }
      | undefined;
    if (!child) {
      res.status(404).json({ error: 'Profil anak tidak ditemukan.' });
      return;
    }

    const allowedTypes = ['milestone', 'aktivitas', 'tidur', 'makanan', 'asi_mpasi', 'imunisasi', 'kesehatan', 'catatan'];
    const logType = allowedTypes.includes(req.body?.log_type) ? req.body.log_type : 'catatan';
    const title = asNonEmptyStr(req.body?.title, 180);
    const details = typeof req.body?.details === 'string' ? req.body.details.trim() : '';
    const logDate = asNonEmptyStr(req.body?.log_date, 20);
    const logTime = typeof req.body?.log_time === 'string' && req.body.log_time ? req.body.log_time : null;
    const sleepHours = req.body?.sleep_hours !== undefined && req.body?.sleep_hours !== '' ? Number(req.body.sleep_hours) : null;
    const milestoneAchieved = req.body?.milestone_achieved ? 1 : 0;

    if (!title || !logDate) {
      res.status(400).json({ error: 'Judul catatan dan tanggal wajib diisi.' });
      return;
    }

    const info = db
      .prepare(
        `INSERT INTO child_logs (family_id, child_id, log_type, title, details, log_date, log_time, sleep_hours, milestone_achieved)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(fid, childId, logType, title, details, logDate, logTime, sleepHours, milestoneAchieved);
    logFamilyActivity(fid, req.auth!.userName, 'Perkembangan Anak', 'Catatan Anak', `${child.name} (${logType}): ${title}`);
    const created = db.prepare(`SELECT * FROM child_logs WHERE id = ?`).get(info.lastInsertRowid);
    res.status(201).json(created);
  });

  app.delete('/api/child-logs/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    db.prepare(`DELETE FROM child_logs WHERE id = ? AND family_id = ?`).run(Number(req.params.id), fid);
    res.json({ ok: true });
  });

  // ==================== CALENDAR ====================
  app.post('/api/calendar', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const title = asNonEmptyStr(req.body?.title, 180);
    const eventDate = asNonEmptyStr(req.body?.event_date, 20);
    const allowedCats = ['keluarga', 'imunisasi', 'pemeriksaan', 'ulang_tahun', 'tagihan', 'lainnya'];
    const category = allowedCats.includes(req.body?.category) ? req.body.category : 'keluarga';
    const eventTime = typeof req.body?.event_time === 'string' && req.body.event_time ? req.body.event_time : null;
    const reminderMinutes = Math.max(0, Number(req.body?.reminder_minutes) || 60);
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const isRecurring = req.body?.is_recurring_yearly ? 1 : 0;

    if (!title || !eventDate) {
      res.status(400).json({ error: 'Judul agenda dan tanggal acara wajib diisi.' });
      return;
    }

    const info = db
      .prepare(
        `INSERT INTO calendar_events (family_id, title, category, event_date, event_time, reminder_minutes, description, is_recurring_yearly)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(fid, title, category, eventDate, eventTime, reminderMinutes, description, isRecurring);
    logFamilyActivity(fid, req.auth!.userName, 'Kalender', 'Tambah Agenda', `Menjadwalkan "${title}" pada ${eventDate}`);
    const created = db.prepare(`SELECT * FROM calendar_events WHERE id = ?`).get(info.lastInsertRowid);
    res.status(201).json(created);
  });

  app.put('/api/calendar/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT * FROM calendar_events WHERE id = ? AND family_id = ?`).get(id, fid);
    if (!existing) {
      res.status(404).json({ error: 'Agenda tidak ditemukan.' });
      return;
    }
    const title = asNonEmptyStr(req.body?.title, 180);
    const eventDate = asNonEmptyStr(req.body?.event_date, 20);
    if (!title || !eventDate) {
      res.status(400).json({ error: 'Judul agenda dan tanggal acara wajib diisi.' });
      return;
    }
    const allowedCats = ['keluarga', 'imunisasi', 'pemeriksaan', 'ulang_tahun', 'tagihan', 'lainnya'];
    const category = allowedCats.includes(req.body?.category) ? req.body.category : 'keluarga';
    const eventTime = typeof req.body?.event_time === 'string' && req.body.event_time ? req.body.event_time : null;
    const reminderMinutes = Math.max(0, Number(req.body?.reminder_minutes) || 60);
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const isRecurring = req.body?.is_recurring_yearly ? 1 : 0;

    db.prepare(
      `UPDATE calendar_events SET title = ?, category = ?, event_date = ?, event_time = ?, reminder_minutes = ?,
       description = ?, is_recurring_yearly = ?, updated_at = datetime('now') WHERE id = ? AND family_id = ?`
    ).run(title, category, eventDate, eventTime, reminderMinutes, description, isRecurring, id, fid);
    const updated = db.prepare(`SELECT * FROM calendar_events WHERE id = ?`).get(id);
    res.json(updated);
  });

  app.delete('/api/calendar/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    db.prepare(`DELETE FROM calendar_events WHERE id = ? AND family_id = ?`).run(Number(req.params.id), fid);
    res.json({ ok: true });
  });

  // ==================== FINANCE: TRANSACTIONS, BUDGETS, SAVINGS, BILLS ====================
  app.post('/api/transactions', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const type = req.body?.type === 'pemasukan' ? 'pemasukan' : req.body?.type === 'pengeluaran' ? 'pengeluaran' : null;
    const category = asNonEmptyStr(req.body?.category, 80);
    const sourceOrMerchant = typeof req.body?.source_or_merchant === 'string' ? req.body.source_or_merchant.trim() : '';
    const amount = Math.round(Number(req.body?.amount));
    const txDate = asNonEmptyStr(req.body?.tx_date, 20);
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

    if (!type || !category || !Number.isFinite(amount) || amount <= 0 || !txDate) {
      res.status(400).json({ error: 'Jenis, kategori, nominal (> 0), dan tanggal transaksi wajib diisi.' });
      return;
    }

    const info = db
      .prepare(
        `INSERT INTO transactions (family_id, type, category, source_or_merchant, amount, tx_date, note)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(fid, type, category, sourceOrMerchant, amount, txDate, note);
    logFamilyActivity(
      fid,
      req.auth!.userName,
      'Keuangan',
      type === 'pemasukan' ? 'Tambah Pemasukan' : 'Tambah Pengeluaran',
      `${category} Rp ${amount.toLocaleString('id-ID')}`
    );
    const created = db.prepare(`SELECT * FROM transactions WHERE id = ?`).get(info.lastInsertRowid);
    res.status(201).json(created);
  });

  app.delete('/api/transactions/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    db.prepare(`DELETE FROM transactions WHERE id = ? AND family_id = ?`).run(Number(req.params.id), fid);
    res.json({ ok: true });
  });

  app.post('/api/budgets', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const category = asNonEmptyStr(req.body?.category, 80);
    const monthKey = asNonEmptyStr(req.body?.month_key, 7);
    const limitAmount = Math.round(Number(req.body?.limit_amount));

    if (!category || !monthKey || !/^\d{4}-\d{2}$/.test(monthKey) || !Number.isFinite(limitAmount) || limitAmount <= 0) {
      res.status(400).json({ error: 'Kategori, bulan (YYYY-MM), dan batas anggaran (> 0) wajib diisi.' });
      return;
    }

    db.prepare(
      `INSERT INTO budgets (family_id, category, month_key, limit_amount)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(family_id, category, month_key)
       DO UPDATE SET limit_amount = excluded.limit_amount, updated_at = datetime('now')`
    ).run(fid, category, monthKey, limitAmount);

    logFamilyActivity(fid, req.auth!.userName, 'Keuangan', 'Atur Anggaran', `Anggaran ${category} (${monthKey}): Rp ${limitAmount.toLocaleString('id-ID')}`);
    const row = db
      .prepare(`SELECT * FROM budgets WHERE family_id = ? AND category = ? AND month_key = ?`)
      .get(fid, category, monthKey);
    res.status(201).json(row);
  });

  app.delete('/api/budgets/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    db.prepare(`DELETE FROM budgets WHERE id = ? AND family_id = ?`).run(Number(req.params.id), fid);
    res.json({ ok: true });
  });

  app.post('/api/savings', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const name = asNonEmptyStr(req.body?.name, 150);
    const targetAmount = Math.round(Number(req.body?.target_amount));
    const currentAmount = Math.max(0, Math.round(Number(req.body?.current_amount) || 0));
    const targetDate = typeof req.body?.target_date === 'string' && req.body.target_date ? req.body.target_date : null;
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

    if (!name || !Number.isFinite(targetAmount) || targetAmount <= 0) {
      res.status(400).json({ error: 'Nama target tabungan dan nominal target wajib diisi.' });
      return;
    }

    const info = db
      .prepare(
        `INSERT INTO savings_goals (family_id, name, target_amount, current_amount, target_date, note)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(fid, name, targetAmount, currentAmount, targetDate, note);
    logFamilyActivity(fid, req.auth!.userName, 'Keuangan', 'Target Tabungan', `Membuat target tabungan: ${name}`);
    const created = db.prepare(`SELECT * FROM savings_goals WHERE id = ?`).get(info.lastInsertRowid);
    res.status(201).json(created);
  });

  app.post('/api/savings/:id/deposit', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    const amount = Math.round(Number(req.body?.amount));
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Nominal setoran harus lebih dari 0.' });
      return;
    }
    const existing = db.prepare(`SELECT * FROM savings_goals WHERE id = ? AND family_id = ?`).get(id, fid) as
      | { id: number; name: string; current_amount: number }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Target tabungan tidak ditemukan.' });
      return;
    }
    db.prepare(`UPDATE savings_goals SET current_amount = current_amount + ?, updated_at = datetime('now') WHERE id = ? AND family_id = ?`).run(
      amount,
      id,
      fid
    );
    logFamilyActivity(fid, req.auth!.userName, 'Keuangan', 'Setor Tabungan', `Menambah ${existing.name} sebesar Rp ${amount.toLocaleString('id-ID')}`);
    const updated = db.prepare(`SELECT * FROM savings_goals WHERE id = ?`).get(id);
    res.json(updated);
  });

  app.delete('/api/savings/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    db.prepare(`DELETE FROM savings_goals WHERE id = ? AND family_id = ?`).run(Number(req.params.id), fid);
    res.json({ ok: true });
  });

  app.post('/api/bills', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const name = asNonEmptyStr(req.body?.name, 150);
    const amount = Math.round(Number(req.body?.amount));
    const dueDate = asNonEmptyStr(req.body?.due_date, 20);
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

    if (!name || !Number.isFinite(amount) || amount <= 0 || !dueDate) {
      res.status(400).json({ error: 'Nama tagihan, nominal (> 0), dan tanggal jatuh tempo wajib diisi.' });
      return;
    }

    const info = db
      .prepare(`INSERT INTO bills (family_id, name, amount, due_date, status, note) VALUES (?, ?, ?, ?, 'belum_bayar', ?)`)
      .run(fid, name, amount, dueDate, note);
    logFamilyActivity(fid, req.auth!.userName, 'Keuangan', 'Tambah Tagihan', `Menambahkan tagihan: ${name}`);
    const created = db.prepare(`SELECT * FROM bills WHERE id = ?`).get(info.lastInsertRowid);
    res.status(201).json(created);
  });

  app.post('/api/bills/:id/pay', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    const recordExpense = Boolean(req.body?.record_expense);
    const bill = db.prepare(`SELECT * FROM bills WHERE id = ? AND family_id = ?`).get(id, fid) as
      | { id: number; name: string; amount: number; status: string }
      | undefined;
    if (!bill) {
      res.status(404).json({ error: 'Tagihan tidak ditemukan.' });
      return;
    }

    const nowIso = new Date().toISOString().slice(0, 19).replace('T', ' ');
    db.exec('BEGIN');
    try {
      db.prepare(`UPDATE bills SET status = 'lunas', last_paid_at = ?, updated_at = datetime('now') WHERE id = ? AND family_id = ?`).run(
        nowIso,
        id,
        fid
      );
      db.prepare(`INSERT INTO bill_payments (family_id, bill_id, bill_name, amount, paid_at) VALUES (?, ?, ?, ?, ?)`).run(
        fid,
        id,
        bill.name,
        bill.amount,
        nowIso
      );
      if (recordExpense) {
        db.prepare(
          `INSERT INTO transactions (family_id, type, category, source_or_merchant, amount, tx_date, note)
           VALUES (?, 'pengeluaran', 'Tagihan & Utilitas', ?, ?, date('now'), 'Pembayaran cicilan/tagihan')`
        ).run(fid, bill.name, bill.amount);
      }
      logFamilyActivity(fid, req.auth!.userName, 'Keuangan', 'Bayar Tagihan', `Melunasi ${bill.name} sebesar Rp ${bill.amount.toLocaleString('id-ID')}`);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const updated = db.prepare(`SELECT * FROM bills WHERE id = ?`).get(id);
    res.json(updated);
  });

  app.delete('/api/bills/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    db.prepare(`DELETE FROM bills WHERE id = ? AND family_id = ?`).run(Number(req.params.id), fid);
    res.json({ ok: true });
  });

  // ==================== NOTES & REMINDERS ====================
  app.post('/api/notes', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const title = asNonEmptyStr(req.body?.title, 180);
    const content = asNonEmptyStr(req.body?.content, 5000);
    const category = asNonEmptyStr(req.body?.category, 80) || 'Umum';
    const isImportant = req.body?.is_important ? 1 : 0;
    const reminderAt = typeof req.body?.reminder_at === 'string' && req.body.reminder_at ? req.body.reminder_at : null;

    if (!title || !content) {
      res.status(400).json({ error: 'Judul dan isi catatan wajib diisi.' });
      return;
    }

    const info = db
      .prepare(
        `INSERT INTO notes (family_id, title, content, category, is_important, reminder_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(fid, title, content, category, isImportant, reminderAt);
    logFamilyActivity(fid, req.auth!.userName, 'Catatan', 'Tambah Catatan', `Menulis catatan: ${title}`);
    const created = db.prepare(`SELECT * FROM notes WHERE id = ?`).get(info.lastInsertRowid);
    res.status(201).json(created);
  });

  app.put('/api/notes/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT * FROM notes WHERE id = ? AND family_id = ?`).get(id, fid) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Catatan tidak ditemukan.' });
      return;
    }
    const title = asNonEmptyStr(req.body?.title, 180) || String(existing.title);
    const content = asNonEmptyStr(req.body?.content, 5000) || String(existing.content);
    const category = asNonEmptyStr(req.body?.category, 80) || String(existing.category);
    const isImportant = req.body?.is_important !== undefined ? (req.body.is_important ? 1 : 0) : Number(existing.is_important);
    const reminderAt = req.body?.reminder_at !== undefined ? (req.body.reminder_at || null) : existing.reminder_at;
    const reminderDone = req.body?.reminder_done !== undefined ? (req.body.reminder_done ? 1 : 0) : Number(existing.reminder_done);

    db.prepare(
      `UPDATE notes SET title = ?, content = ?, category = ?, is_important = ?, reminder_at = ?, reminder_done = ?, updated_at = datetime('now')
       WHERE id = ? AND family_id = ?`
    ).run(title, content, category, isImportant, reminderAt, reminderDone, id, fid);
    const updated = db.prepare(`SELECT * FROM notes WHERE id = ?`).get(id);
    res.json(updated);
  });

  app.delete('/api/notes/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    db.prepare(`DELETE FROM notes WHERE id = ? AND family_id = ?`).run(Number(req.params.id), fid);
    res.json({ ok: true });
  });

  // ==================== HABITS, GOALS & MONTHLY REVIEWS ====================
  app.post('/api/habits', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const title = asNonEmptyStr(req.body?.title, 160);
    const targetFreq = asNonEmptyStr(req.body?.target_frequency, 60) || 'Harian';
    if (!title) {
      res.status(400).json({ error: 'Nama kebiasaan wajib diisi.' });
      return;
    }
    const info = db
      .prepare(`INSERT INTO habits (family_id, title, target_frequency) VALUES (?, ?, ?)`)
      .run(fid, title, targetFreq);
    logFamilyActivity(fid, req.auth!.userName, 'Kebiasaan', 'Tambah Kebiasaan', `Membuat habit tracker: ${title}`);
    res.status(201).json(db.prepare(`SELECT * FROM habits WHERE id = ?`).get(info.lastInsertRowid));
  });

  app.post('/api/habits/:id/checkin', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    const today = new Date().toISOString().slice(0, 10);
    const habit = db.prepare(`SELECT * FROM habits WHERE id = ? AND family_id = ?`).get(id, fid) as
      | { id: number; title: string; streak: number; last_checked_date: string | null }
      | undefined;
    if (!habit) {
      res.status(404).json({ error: 'Kebiasaan tidak ditemukan.' });
      return;
    }
    if (habit.last_checked_date === today) {
      res.json(habit);
      return;
    }
    const nextStreak = habit.streak + 1;
    db.prepare(`UPDATE habits SET streak = ?, last_checked_date = ?, updated_at = datetime('now') WHERE id = ? AND family_id = ?`).run(
      nextStreak,
      today,
      id,
      fid
    );
    logFamilyActivity(fid, req.auth!.userName, 'Kebiasaan', 'Check-in', `Menyelesaikan kebiasaan "${habit.title}" (streak ${nextStreak} hari)`);
    res.json(db.prepare(`SELECT * FROM habits WHERE id = ?`).get(id));
  });

  app.delete('/api/habits/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    db.prepare(`DELETE FROM habits WHERE id = ? AND family_id = ?`).run(Number(req.params.id), fid);
    res.json({ ok: true });
  });

  app.post('/api/goals', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const title = asNonEmptyStr(req.body?.title, 180);
    const targetValue = Math.max(1, Math.round(Number(req.body?.target_value) || 100));
    const currentValue = Math.max(0, Math.round(Number(req.body?.current_value) || 0));
    const unit = asNonEmptyStr(req.body?.unit, 40) || '%';
    const deadline = typeof req.body?.deadline === 'string' && req.body.deadline ? req.body.deadline : null;
    const category = asNonEmptyStr(req.body?.category, 80) || 'Keluarga';

    if (!title) {
      res.status(400).json({ error: 'Judul target keluarga wajib diisi.' });
      return;
    }
    const status = currentValue >= targetValue ? 'tercapai' : 'berjalan';
    const info = db
      .prepare(
        `INSERT INTO family_goals (family_id, title, target_value, current_value, unit, deadline, category, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(fid, title, targetValue, currentValue, unit, deadline, category, status);
    logFamilyActivity(fid, req.auth!.userName, 'Target Keluarga', 'Tambah Target', `Menetapkan target bersama: ${title}`);
    res.status(201).json(db.prepare(`SELECT * FROM family_goals WHERE id = ?`).get(info.lastInsertRowid));
  });

  app.put('/api/goals/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const id = Number(req.params.id);
    const existing = db.prepare(`SELECT * FROM family_goals WHERE id = ? AND family_id = ?`).get(id, fid) as
      | { id: number; title: string; target_value: number; current_value: number }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Target tidak ditemukan.' });
      return;
    }
    const currentValue = Math.max(0, Math.round(Number(req.body?.current_value ?? existing.current_value)));
    const status = currentValue >= existing.target_value ? 'tercapai' : 'berjalan';
    db.prepare(`UPDATE family_goals SET current_value = ?, status = ?, updated_at = datetime('now') WHERE id = ? AND family_id = ?`).run(
      currentValue,
      status,
      id,
      fid
    );
    if (status === 'tercapai') {
      logFamilyActivity(fid, req.auth!.userName, 'Target Keluarga', 'Tercapai', `Target "${existing.title}" telah tercapai!`);
    }
    res.json(db.prepare(`SELECT * FROM family_goals WHERE id = ?`).get(id));
  });

  app.delete('/api/goals/:id', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    db.prepare(`DELETE FROM family_goals WHERE id = ? AND family_id = ?`).run(Number(req.params.id), fid);
    res.json({ ok: true });
  });

  app.post('/api/reviews', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const monthKey = asNonEmptyStr(req.body?.month_key, 7);
    const highlights = typeof req.body?.highlights === 'string' ? req.body.highlights.trim() : '';
    const challenges = typeof req.body?.challenges === 'string' ? req.body.challenges.trim() : '';
    const nextMonthFocus = typeof req.body?.next_month_focus === 'string' ? req.body.next_month_focus.trim() : '';
    const rating = Math.max(1, Math.min(5, Math.round(Number(req.body?.rating) || 5)));

    if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) {
      res.status(400).json({ error: 'Format bulan review harus YYYY-MM.' });
      return;
    }

    db.prepare(
      `INSERT INTO monthly_reviews (family_id, month_key, highlights, challenges, next_month_focus, rating)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(family_id, month_key)
       DO UPDATE SET highlights = excluded.highlights, challenges = excluded.challenges,
                     next_month_focus = excluded.next_month_focus, rating = excluded.rating,
                     updated_at = datetime('now')`
    ).run(fid, monthKey, highlights, challenges, nextMonthFocus, rating);
    logFamilyActivity(fid, req.auth!.userName, 'Evaluasi Bulanan', 'Simpan Review', `Menyimpan evaluasi keluarga bulan ${monthKey}`);
    const row = db.prepare(`SELECT * FROM monthly_reviews WHERE family_id = ? AND month_key = ?`).get(fid, monthKey);
    res.status(201).json(row);
  });

  // ==================== SETTINGS, PIN, BACKUP & RESTORE ====================
  app.put('/api/settings', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const existing = db.prepare(`SELECT * FROM families WHERE id = ?`).get(fid) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Keluarga tidak ditemukan.' });
      return;
    }
    const name = asNonEmptyStr(req.body?.name, 120) || String(existing.name);
    const city = asNonEmptyStr(req.body?.city, 80) || String(existing.city);
    const currency = ['IDR', 'USD'].includes(req.body?.currency) ? req.body.currency : String(existing.currency);
    const theme = ['light', 'dark'].includes(req.body?.theme_preference) ? req.body.theme_preference : String(existing.theme_preference);
    const privacyLockChildren = req.body?.privacy_lock_children !== undefined ? (req.body.privacy_lock_children ? 1 : 0) : Number(existing.privacy_lock_children);
    const notifyBills = req.body?.notify_bills !== undefined ? (req.body.notify_bills ? 1 : 0) : Number(existing.notify_bills);
    const notifyLowStock = req.body?.notify_low_stock !== undefined ? (req.body.notify_low_stock ? 1 : 0) : Number(existing.notify_low_stock);
    const notifyEvents = req.body?.notify_events !== undefined ? (req.body.notify_events ? 1 : 0) : Number(existing.notify_events);

    db.prepare(
      `UPDATE families SET name = ?, city = ?, currency = ?, theme_preference = ?, privacy_lock_children = ?,
       notify_bills = ?, notify_low_stock = ?, notify_events = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(name, city, currency, theme, privacyLockChildren, notifyBills, notifyLowStock, notifyEvents, fid);

    if (typeof req.body?.user_name === 'string' && req.body.user_name.trim()) {
      db.prepare(`UPDATE users SET name = ?, updated_at = datetime('now') WHERE id = ? AND family_id = ?`).run(
        req.body.user_name.trim(),
        req.auth!.userId,
        fid
      );
    }

    res.json({ family: getSafeFamilyProfile(fid) });
  });

  app.post('/api/settings/pin', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const action = req.body?.action;
    if (action === 'remove') {
      db.prepare(`UPDATE families SET pin_hash = NULL, updated_at = datetime('now') WHERE id = ?`).run(fid);
      res.json({ ok: true, has_pin: false });
      return;
    }
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!/^\d{4,6}$/.test(pin)) {
      res.status(400).json({ error: 'PIN keamanan harus 4 hingga 6 digit angka.' });
      return;
    }
    db.prepare(`UPDATE families SET pin_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(hashSecret(pin), fid);
    logFamilyActivity(fid, req.auth!.userName, 'Keamanan', 'Atur PIN', 'Memperbarui PIN keamanan keluarga');
    res.json({ ok: true, has_pin: true });
  });

  app.post('/api/settings/verify-pin', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    const row = db.prepare(`SELECT pin_hash FROM families WHERE id = ?`).get(fid) as { pin_hash: string | null } | undefined;
    if (!row || !row.pin_hash) {
      res.json({ valid: true });
      return;
    }
    const valid = verifySecret(pin, row.pin_hash);
    if (!valid) {
      res.status(403).json({ valid: false, error: 'PIN keamanan salah.' });
      return;
    }
    res.json({ valid: true });
  });

  app.get('/api/backup', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const snapshot = {
      exportedAt: new Date().toISOString(),
      app: 'HOME NEXUS',
      version: 1,
      family: getSafeFamilyProfile(fid),
      members: db.prepare(`SELECT * FROM family_members WHERE family_id = ?`).all(fid),
      chores: db.prepare(`SELECT * FROM chores WHERE family_id = ?`).all(fid),
      chore_history: db.prepare(`SELECT * FROM chore_history WHERE family_id = ?`).all(fid),
      inventory_items: db.prepare(`SELECT * FROM inventory_items WHERE family_id = ?`).all(fid),
      inventory_logs: db.prepare(`SELECT * FROM inventory_logs WHERE family_id = ?`).all(fid),
      shopping_items: db.prepare(`SELECT * FROM shopping_items WHERE family_id = ?`).all(fid),
      children: db.prepare(`SELECT * FROM children WHERE family_id = ?`).all(fid),
      child_measurements: db.prepare(`SELECT * FROM child_measurements WHERE family_id = ?`).all(fid),
      child_logs: db.prepare(`SELECT * FROM child_logs WHERE family_id = ?`).all(fid),
      calendar_events: db.prepare(`SELECT * FROM calendar_events WHERE family_id = ?`).all(fid),
      transactions: db.prepare(`SELECT * FROM transactions WHERE family_id = ?`).all(fid),
      budgets: db.prepare(`SELECT * FROM budgets WHERE family_id = ?`).all(fid),
      savings_goals: db.prepare(`SELECT * FROM savings_goals WHERE family_id = ?`).all(fid),
      bills: db.prepare(`SELECT * FROM bills WHERE family_id = ?`).all(fid),
      bill_payments: db.prepare(`SELECT * FROM bill_payments WHERE family_id = ?`).all(fid),
      notes: db.prepare(`SELECT * FROM notes WHERE family_id = ?`).all(fid),
      habits: db.prepare(`SELECT * FROM habits WHERE family_id = ?`).all(fid),
      family_goals: db.prepare(`SELECT * FROM family_goals WHERE family_id = ?`).all(fid),
      monthly_reviews: db.prepare(`SELECT * FROM monthly_reviews WHERE family_id = ?`).all(fid),
    };
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="home_nexus_backup.json"');
    res.send(JSON.stringify(snapshot, null, 2));
  });

  app.post('/api/restore', requireAuth, (req, res) => {
    const fid = req.auth!.familyId;
    const data = req.body;
    if (!data || data.app !== 'HOME NEXUS' || !Array.isArray(data.transactions) || !Array.isArray(data.chores)) {
      res.status(400).json({ error: 'Format berkas backup HOME NEXUS tidak valid.' });
      return;
    }

    db.exec('BEGIN');
    try {
      // Clear current family records cleanly (never touching other families!)
      const tables = [
        'bill_payments',
        'bills',
        'savings_goals',
        'budgets',
        'transactions',
        'calendar_events',
        'child_logs',
        'child_measurements',
        'children',
        'shopping_items',
        'inventory_logs',
        'inventory_items',
        'chore_history',
        'chores',
        'family_members',
        'notes',
        'habits',
        'family_goals',
        'monthly_reviews',
      ];
      for (const tbl of tables) {
        db.prepare(`DELETE FROM ${tbl} WHERE family_id = ?`).run(fid);
      }

      const memberIdMap = new Map<number, number>();
      if (Array.isArray(data.members)) {
        for (const m of data.members) {
          const r = db
            .prepare(`INSERT INTO family_members (family_id, name, relation, birth_date, avatar_color, points, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)`)
            .run(fid, String(m.name || 'Anggota'), String(m.relation || 'Anggota'), m.birth_date || null, String(m.avatar_color || '#3B6998'), Number(m.points || 0), m.is_active ?? 1);
          if (m.id) memberIdMap.set(Number(m.id), Number(r.lastInsertRowid));
        }
      }

      for (const c of data.chores) {
        const mappedAssignee = c.assignee_id ? memberIdMap.get(Number(c.assignee_id)) ?? null : null;
        db.prepare(
          `INSERT INTO chores (family_id, title, description, assignee_id, category, priority, status, due_date, points, is_daily_checklist, completed_at, completed_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(fid, String(c.title), String(c.description || ''), mappedAssignee, String(c.category || 'Kebersihan'), String(c.priority || 'sedang'), String(c.status || 'belum'), c.due_date || null, Number(c.points || 10), c.is_daily_checklist ? 1 : 0, c.completed_at || null, c.completed_by || null);
      }

      if (Array.isArray(data.inventory_items)) {
        for (const i of data.inventory_items) {
          db.prepare(
            `INSERT INTO inventory_items (family_id, name, category, quantity, unit, storage_location, purchase_date, min_stock)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(fid, String(i.name), String(i.category || 'Umum'), Number(i.quantity || 0), String(i.unit || 'pcs'), String(i.storage_location || 'Dapur'), i.purchase_date || null, Number(i.min_stock || 1));
        }
      }

      if (Array.isArray(data.shopping_items)) {
        for (const s of data.shopping_items) {
          db.prepare(
            `INSERT INTO shopping_items (family_id, name, quantity, unit, estimated_price, category, is_purchased, synced_to_inventory, purchased_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(fid, String(s.name), Number(s.quantity || 1), String(s.unit || 'pcs'), Number(s.estimated_price || 0), String(s.category || 'Sembako'), s.is_purchased ? 1 : 0, s.synced_to_inventory ? 1 : 0, s.purchased_at || null);
        }
      }

      const childIdMap = new Map<number, number>();
      if (Array.isArray(data.children)) {
        for (const ch of data.children) {
          const r = db
            .prepare(`INSERT INTO children (family_id, name, birth_date, gender, photo_data, notes) VALUES (?, ?, ?, ?, ?, ?)`)
            .run(fid, String(ch.name), String(ch.birth_date), ch.gender === 'P' ? 'P' : 'L', ch.photo_data || null, String(ch.notes || ''));
          if (ch.id) childIdMap.set(Number(ch.id), Number(r.lastInsertRowid));
        }
      }

      if (Array.isArray(data.child_measurements)) {
        for (const cm of data.child_measurements) {
          const mappedChild = childIdMap.get(Number(cm.child_id));
          if (mappedChild) {
            db.prepare(
              `INSERT INTO child_measurements (family_id, child_id, measured_at, weight_kg, height_cm, head_cm, note)
               VALUES (?, ?, ?, ?, ?, ?, ?)`
            ).run(fid, mappedChild, String(cm.measured_at), Number(cm.weight_kg), Number(cm.height_cm), cm.head_cm ?? null, String(cm.note || ''));
          }
        }
      }

      if (Array.isArray(data.child_logs)) {
        for (const cl of data.child_logs) {
          const mappedChild = childIdMap.get(Number(cl.child_id));
          if (mappedChild) {
            db.prepare(
              `INSERT INTO child_logs (family_id, child_id, log_type, title, details, log_date, log_time, sleep_hours, milestone_achieved)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(fid, mappedChild, String(cl.log_type || 'catatan'), String(cl.title), String(cl.details || ''), String(cl.log_date), cl.log_time || null, cl.sleep_hours ?? null, cl.milestone_achieved ? 1 : 0);
          }
        }
      }

      if (Array.isArray(data.calendar_events)) {
        for (const ev of data.calendar_events) {
          db.prepare(
            `INSERT INTO calendar_events (family_id, title, category, event_date, event_time, reminder_minutes, description, is_recurring_yearly)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(fid, String(ev.title), String(ev.category || 'keluarga'), String(ev.event_date), ev.event_time || null, Number(ev.reminder_minutes || 60), String(ev.description || ''), ev.is_recurring_yearly ? 1 : 0);
        }
      }

      for (const tx of data.transactions) {
        db.prepare(
          `INSERT INTO transactions (family_id, type, category, source_or_merchant, amount, tx_date, note)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        ).run(fid, tx.type === 'pemasukan' ? 'pemasukan' : 'pengeluaran', String(tx.category), String(tx.source_or_merchant || ''), Number(tx.amount), String(tx.tx_date), String(tx.note || ''));
      }

      if (Array.isArray(data.budgets)) {
        for (const b of data.budgets) {
          db.prepare(`INSERT OR REPLACE INTO budgets (family_id, category, month_key, limit_amount) VALUES (?, ?, ?, ?)`).run(
            fid,
            String(b.category),
            String(b.month_key),
            Number(b.limit_amount)
          );
        }
      }

      if (Array.isArray(data.savings_goals)) {
        for (const sg of data.savings_goals) {
          db.prepare(`INSERT INTO savings_goals (family_id, name, target_amount, current_amount, target_date, note) VALUES (?, ?, ?, ?, ?, ?)`).run(
            fid,
            String(sg.name),
            Number(sg.target_amount),
            Number(sg.current_amount || 0),
            sg.target_date || null,
            String(sg.note || '')
          );
        }
      }

      if (Array.isArray(data.bills)) {
        for (const bl of data.bills) {
          db.prepare(`INSERT INTO bills (family_id, name, amount, due_date, status, last_paid_at, note) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
            fid,
            String(bl.name),
            Number(bl.amount),
            String(bl.due_date),
            bl.status === 'lunas' ? 'lunas' : 'belum_bayar',
            bl.last_paid_at || null,
            String(bl.note || '')
          );
        }
      }

      if (Array.isArray(data.notes)) {
        for (const n of data.notes) {
          db.prepare(`INSERT INTO notes (family_id, title, content, category, is_important, reminder_at, reminder_done) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
            fid,
            String(n.title),
            String(n.content),
            String(n.category || 'Umum'),
            n.is_important ? 1 : 0,
            n.reminder_at || null,
            n.reminder_done ? 1 : 0
          );
        }
      }

      if (Array.isArray(data.habits)) {
        for (const h of data.habits) {
          db.prepare(`INSERT INTO habits (family_id, title, target_frequency, streak, last_checked_date) VALUES (?, ?, ?, ?, ?)`).run(
            fid,
            String(h.title),
            String(h.target_frequency || 'Harian'),
            Number(h.streak || 0),
            h.last_checked_date || null
          );
        }
      }

      if (Array.isArray(data.family_goals)) {
        for (const fg of data.family_goals) {
          db.prepare(`INSERT INTO family_goals (family_id, title, target_value, current_value, unit, deadline, category, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
            fid,
            String(fg.title),
            Number(fg.target_value || 100),
            Number(fg.current_value || 0),
            String(fg.unit || '%'),
            fg.deadline || null,
            String(fg.category || 'Keluarga'),
            fg.status === 'tercapai' ? 'tercapai' : 'berjalan'
          );
        }
      }

      if (Array.isArray(data.monthly_reviews)) {
        for (const mr of data.monthly_reviews) {
          db.prepare(`INSERT OR REPLACE INTO monthly_reviews (family_id, month_key, highlights, challenges, next_month_focus, rating) VALUES (?, ?, ?, ?, ?, ?)`).run(
            fid,
            String(mr.month_key),
            String(mr.highlights || ''),
            String(mr.challenges || ''),
            String(mr.next_month_focus || ''),
            Number(mr.rating || 5)
          );
        }
      }

      logFamilyActivity(fid, req.auth!.userName, 'Pengaturan', 'Restore Database', 'Memulihkan data keluarga dari berkas backup JSON');
      db.exec('COMMIT');
      res.json({ ok: true });
    } catch (err) {
      db.exec('ROLLBACK');
      console.error(err);
      res.status(500).json({ error: 'Gagal memulihkan database dari backup.' });
    }
  });
}
