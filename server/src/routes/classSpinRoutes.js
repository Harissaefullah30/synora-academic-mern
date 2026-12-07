import { Router } from 'express';
import mongoose from 'mongoose';
import SpinHistory from '../models/SpinHistory.js';
import User from '../models/User.js';
import MemberProfile from '../models/MemberProfile.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
const SPIN_WRITERS = ['km', 'sekretaris', 'super_admin'];

// GET /api/class-spin/students
router.get('/students', requireAuth, async (_req, res, next) => {
  try {
    const members = await MemberProfile.find({ is_active: true })
      .select('nim full_name')
      .sort({ full_name: 1 });
    if (members.length > 0) {
      return res.json(
        members.map((m) => ({ id: String(m._id), nim: m.nim, full_name: m.full_name }))
      );
    }
    const users = await User.find({ is_active: true, role: { $ne: 'super_admin' } })
      .select('nim full_name')
      .sort({ full_name: 1 });
    res.json(users.map((u) => ({ id: String(u._id), nim: u.nim, full_name: u.full_name })));
  } catch (err) {
    next(err);
  }
});

// GET /api/class-spin/history
router.get('/history', requireAuth, async (_req, res, next) => {
  try {
    const rows = await SpinHistory.find()
      .populate('created_by', 'full_name')
      .sort({ created_at: -1 })
      .limit(30);
    res.json(
      rows.map((h) => ({
        ...h.toObject(),
        id: String(h._id),
        profiles: h.created_by?.full_name ? { full_name: h.created_by.full_name } : null
      }))
    );
  } catch (err) {
    next(err);
  }
});

// POST /api/class-spin/history
router.post('/history', requireAuth, requireRole(...SPIN_WRITERS), async (req, res, next) => {
  try {
    const { title, total_students, num_groups, groups } = req.body || {};
    if (!title || !Array.isArray(groups) || !groups.length) {
      return res.status(400).json({ message: 'Judul dan hasil pembagian kelompok wajib diisi.' });
    }
    const created = await SpinHistory.create({
      title,
      total_students: Number(total_students) || 0,
      num_groups: Number(num_groups) || groups.length,
      groups,
      created_by: req.auth.sub
    });
    res.status(201).json({ ...created.toObject(), id: String(created._id) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/class-spin/history/:id
router.delete('/history/:id', requireAuth, requireRole(...SPIN_WRITERS), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Format ID riwayat tidak valid.' });
    }
    const deleted = await SpinHistory.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Riwayat tidak ditemukan.' });
    res.json({ message: 'Riwayat dihapus.' });
  } catch (err) {
    next(err);
  }
});

export default router;
