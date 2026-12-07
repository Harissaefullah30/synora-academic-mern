import { Router } from 'express';
import mongoose from 'mongoose';
import MemberProfile from '../models/MemberProfile.js';
import User from '../models/User.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
const MEM_WRITERS = ['km', 'sekretaris', 'super_admin'];

function serializeMember(m) {
  const obj = typeof m.toObject === 'function' ? m.toObject() : m;
  return { ...obj, id: String(obj._id) };
}

// GET /api/memories
router.get('/', requireAuth, async (_req, res, next) => {
  try {
    let rows = await MemberProfile.find({ is_active: true }).sort({ full_name: 1 });
    if (rows.length === 0) {
      const users = await User.find({ is_active: true, role: { $ne: 'super_admin' } })
        .select('nim full_name')
        .sort({ full_name: 1 });
      if (users.length > 0) {
        rows = await MemberProfile.insertMany(
          users.map((u) => ({
            nim: u.nim,
            full_name: u.full_name,
            program_studi: 'S1 Teknik Informatika'
          }))
        );
      }
    }
    res.json(rows.map(serializeMember));
  } catch (err) {
    next(err);
  }
});

// POST /api/memories
router.post('/', requireAuth, requireRole(...MEM_WRITERS), async (req, res, next) => {
  try {
    const {
      nim,
      full_name,
      program_studi,
      origin,
      hobby,
      interests,
      favorite_song,
      bio,
      photo_url,
      extra
    } = req.body || {};

    const cleanNim = String(nim || '').trim();
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(cleanNim)) {
      return res.status(400).json({ message: 'NIM 3–30 karakter (huruf/angka).' });
    }
    const exists = await MemberProfile.findOne({ nim: cleanNim });
    if (exists) {
      return res.status(400).json({ message: `NIM "${cleanNim}" sudah terdaftar di Memories.` });
    }

    const created = await MemberProfile.create({
      nim: cleanNim,
      full_name,
      program_studi: program_studi || 'S1 Teknik Informatika',
      origin: origin || '',
      hobby: hobby || '',
      interests: interests || '',
      favorite_song: favorite_song || '',
      bio: bio || '',
      photo_url: photo_url || '',
      extra: Array.isArray(extra)
        ? extra.filter((x) => String(x.label || '').trim() && String(x.value || '').trim())
        : []
    });

    res.status(201).json(serializeMember(created));
  } catch (err) {
    next(err);
  }
});

// PUT /api/memories/:id
router.put('/:id', requireAuth, requireRole(...MEM_WRITERS), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Format ID anggota tidak valid.' });
    }
    const {
      nim,
      full_name,
      program_studi,
      origin,
      hobby,
      interests,
      favorite_song,
      bio,
      photo_url,
      extra
    } = req.body || {};

    const update = {
      nim: String(nim || '').trim(),
      full_name,
      program_studi: program_studi || 'S1 Teknik Informatika',
      origin: origin || '',
      hobby: hobby || '',
      interests: interests || '',
      favorite_song: favorite_song || '',
      bio: bio || '',
      extra: Array.isArray(extra)
        ? extra.filter((x) => String(x.label || '').trim() && String(x.value || '').trim())
        : []
    };
    if (photo_url !== undefined) update.photo_url = photo_url;

    const updated = await MemberProfile.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true
    });
    if (!updated) return res.status(404).json({ message: 'Anggota tidak ditemukan.' });
    res.json(serializeMember(updated));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/memories/:id
router.delete('/:id', requireAuth, requireRole(...MEM_WRITERS), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Format ID anggota tidak valid.' });
    }
    const deleted = await MemberProfile.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Anggota tidak ditemukan.' });
    res.json({ message: 'Anggota dihapus.', id: String(deleted._id) });
  } catch (err) {
    next(err);
  }
});

export default router;
