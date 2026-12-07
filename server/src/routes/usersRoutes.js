import { Router } from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, requireRole('super_admin'));

function assertValidId(id) {
  if (!mongoose.isValidObjectId(id)) {
    const err = new Error('Format ID pengguna tidak valid.');
    err.statusCode = 400;
    throw err;
  }
}

function sanitizeUser(u) {
  const obj = typeof u.toObject === 'function' ? u.toObject() : u;
  return {
    id: String(obj._id),
    nim: obj.nim,
    full_name: obj.full_name,
    role: obj.role,
    avatar_url: obj.avatar_url || '',
    scope_label: obj.scope_label || '',
    is_active: Boolean(obj.is_active),
    created_at: obj.created_at
  };
}

// GET /api/users — Daftar semua akun
router.get('/', async (_req, res, next) => {
  try {
    const users = await User.find().select('-passwordHash').sort({ full_name: 1 });
    res.json(users.map(sanitizeUser));
  } catch (err) {
    next(err);
  }
});

// POST /api/users — Tambah akun baru
router.post('/', async (req, res, next) => {
  try {
    const { nim, full_name, role, password, scope_label } = req.body || {};
    const cleanNim = String(nim || '').trim().toLowerCase();
    const cleanName = String(full_name || '').trim();
    const pw = String(password || '');

    if (!cleanName || cleanName.length < 2) {
      return res.status(400).json({ message: 'Nama lengkap minimal 2 karakter.' });
    }
    if (!/^[a-z0-9._-]{3,30}$/.test(cleanNim)) {
      return res.status(400).json({ message: 'NIM/username harus 3–30 karakter (huruf, angka, . _ -).' });
    }
    if (pw.length < 8) {
      return res.status(400).json({ message: 'Password awal minimal 8 karakter.' });
    }

    const exists = await User.findOne({ nim: cleanNim });
    if (exists) {
      return res.status(400).json({ message: `NIM/username "${cleanNim}" sudah terdaftar.` });
    }

    const passwordHash = await bcrypt.hash(pw, 10);
    const created = await User.create({
      nim: cleanNim,
      full_name: cleanName,
      role: role || 'mahasiswa',
      scope_label: String(scope_label || '').trim(),
      passwordHash,
      is_active: true
    });

    res.status(201).json(sanitizeUser(created));
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/:id — Ubah nama, role, dan cakupan
router.put('/:id', async (req, res, next) => {
  try {
    assertValidId(req.params.id);
    const { full_name, role, scope_label } = req.body || {};
    const cleanName = String(full_name || '').trim();
    if (!cleanName || cleanName.length < 2) {
      return res.status(400).json({ message: 'Nama lengkap minimal 2 karakter.' });
    }

    const updated = await User.findByIdAndUpdate(
      req.params.id,
      {
        full_name: cleanName,
        role: role || 'mahasiswa',
        scope_label: String(scope_label || '').trim()
      },
      { new: true, runValidators: true }
    ).select('-passwordHash');

    if (!updated) {
      return res.status(404).json({ message: 'Akun tidak ditemukan.' });
    }
    res.json(sanitizeUser(updated));
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/:id/password — Reset password oleh Super Admin
router.put('/:id/password', async (req, res, next) => {
  try {
    assertValidId(req.params.id);
    const pw = String(req.body?.password || '');
    if (pw.length < 8) {
      return res.status(400).json({ message: 'Password baru minimal 8 karakter.' });
    }

    const passwordHash = await bcrypt.hash(pw, 10);
    const updated = await User.findByIdAndUpdate(
      req.params.id,
      { passwordHash },
      { new: true }
    ).select('-passwordHash');

    if (!updated) {
      return res.status(404).json({ message: 'Akun tidak ditemukan.' });
    }
    res.json({ message: 'Password berhasil direset.' });
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/:id/active — Aktifkan / nonaktifkan akun
router.put('/:id/active', async (req, res, next) => {
  try {
    assertValidId(req.params.id);
    if (req.params.id === req.auth.sub) {
      return res.status(400).json({ message: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' });
    }

    const active = Boolean(req.body?.active);
    const updated = await User.findByIdAndUpdate(
      req.params.id,
      { is_active: active },
      { new: true }
    ).select('-passwordHash');

    if (!updated) {
      return res.status(404).json({ message: 'Akun tidak ditemukan.' });
    }
    res.json(sanitizeUser(updated));
  } catch (err) {
    next(err);
  }
});

export default router;
