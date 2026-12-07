import { Router } from 'express';
import mongoose from 'mongoose';
import Course from '../models/Course.js';
import Lecturer from '../models/Lecturer.js';
import Announcement from '../models/Announcement.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
const COURSE_WRITERS = ['km', 'sekretaris', 'super_admin', 'admin_prodi', 'kaprodi'];

function assertValidId(id, label = 'ID') {
  if (!mongoose.isValidObjectId(id)) {
    const err = new Error(`Format ${label} tidak valid`);
    err.statusCode = 400;
    throw err;
  }
}

/* ===================== MATA KULIAH ===================== */
router.get('/courses', requireAuth, async (_req, res, next) => {
  try {
    const rows = await Course.find().populate('lecturer_id', 'full_name').sort({ name: 1 });
    res.json(
      rows.map((c) => {
        const obj = typeof c.toObject === 'function' ? c.toObject() : c;
        return {
          ...obj,
          id: String(obj._id),
          lecturer_id: obj.lecturer_id ? String(obj.lecturer_id._id || obj.lecturer_id) : '',
          lecturers: obj.lecturer_id?.full_name ? { full_name: obj.lecturer_id.full_name } : null,
          schedules: (obj.schedules || []).map((s) => {
            const so = typeof s.toObject === 'function' ? s.toObject() : s;
            return { ...so, id: String(so._id) };
          })
        };
      })
    );
  } catch (err) {
    next(err);
  }
});

router.post('/courses', requireAuth, requireRole(...COURSE_WRITERS), async (req, res, next) => {
  try {
    const { code, name, sks, semester, lecturer_id, room, description, assignment_info } = req.body || {};
    const created = await Course.create({
      code,
      name,
      sks: Number(sks) || 2,
      semester: semester || '',
      lecturer_id: lecturer_id || null,
      room: room || '',
      description: description || '',
      assignment_info: assignment_info || ''
    });
    res.status(201).json({ ...created.toObject(), id: String(created._id) });
  } catch (err) {
    next(err);
  }
});

router.put('/courses/:id', requireAuth, requireRole(...COURSE_WRITERS), async (req, res, next) => {
  try {
    assertValidId(req.params.id, 'ID mata kuliah');
    const { code, name, sks, semester, lecturer_id, room, description, assignment_info } = req.body || {};
    const updated = await Course.findByIdAndUpdate(
      req.params.id,
      {
        code,
        name,
        sks: Number(sks) || 2,
        semester: semester || '',
        lecturer_id: lecturer_id || null,
        room: room || '',
        description: description || '',
        assignment_info: assignment_info || ''
      },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ message: 'Mata kuliah tidak ditemukan' });
    res.json({ ...updated.toObject(), id: String(updated._id) });
  } catch (err) {
    next(err);
  }
});

router.delete('/courses/:id', requireAuth, requireRole(...COURSE_WRITERS), async (req, res, next) => {
  try {
    assertValidId(req.params.id, 'ID mata kuliah');
    const deleted = await Course.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Mata kuliah tidak ditemukan' });
    res.json({ message: 'Mata kuliah dihapus.', id: String(deleted._id) });
  } catch (err) {
    next(err);
  }
});

/* ===================== JADWAL PER MATA KULIAH ===================== */
router.post('/courses/:id/schedules', requireAuth, requireRole(...COURSE_WRITERS), async (req, res, next) => {
  try {
    assertValidId(req.params.id, 'ID mata kuliah');
    const { day_of_week, start_time, end_time, room } = req.body || {};
    if (!start_time || !end_time) {
      return res.status(400).json({ message: 'Jam mulai dan selesai wajib diisi.' });
    }
    if (end_time <= start_time) {
      return res.status(400).json({ message: 'Jam selesai harus setelah jam mulai.' });
    }
    const course = await Course.findById(req.params.id);
    if (!course) return res.status(404).json({ message: 'Mata kuliah tidak ditemukan' });

    course.schedules.push({
      day_of_week: Number(day_of_week),
      start_time,
      end_time,
      room: room || ''
    });
    await course.save();
    res.status(201).json(course.schedules.map((s) => ({ ...s.toObject(), id: String(s._id) })));
  } catch (err) {
    next(err);
  }
});

router.delete('/courses/:id/schedules/:scheduleId', requireAuth, requireRole(...COURSE_WRITERS), async (req, res, next) => {
  try {
    assertValidId(req.params.id, 'ID mata kuliah');
    const course = await Course.findById(req.params.id);
    if (!course) return res.status(404).json({ message: 'Mata kuliah tidak ditemukan' });
    course.schedules = course.schedules.filter((s) => String(s._id) !== req.params.scheduleId);
    await course.save();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

/* ===================== DOSEN PENGAMPU ===================== */
router.get('/lecturers', requireAuth, async (_req, res, next) => {
  try {
    const rows = await Lecturer.find().sort({ full_name: 1 });
    res.json(rows.map((l) => ({ ...l.toObject(), id: String(l._id) })));
  } catch (err) {
    next(err);
  }
});

router.post('/lecturers', requireAuth, requireRole(...COURSE_WRITERS), async (req, res, next) => {
  try {
    const { full_name, nip, email, phone, expertise } = req.body || {};
    const created = await Lecturer.create({ full_name, nip, email, phone, expertise });
    res.status(201).json({ ...created.toObject(), id: String(created._id) });
  } catch (err) {
    next(err);
  }
});

router.put('/lecturers/:id', requireAuth, requireRole(...COURSE_WRITERS), async (req, res, next) => {
  try {
    assertValidId(req.params.id, 'ID dosen');
    const { full_name, nip, email, phone, expertise } = req.body || {};
    const updated = await Lecturer.findByIdAndUpdate(
      req.params.id,
      { full_name, nip, email, phone, expertise },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ message: 'Data dosen tidak ditemukan' });
    res.json({ ...updated.toObject(), id: String(updated._id) });
  } catch (err) {
    next(err);
  }
});

router.delete('/lecturers/:id', requireAuth, requireRole(...COURSE_WRITERS), async (req, res, next) => {
  try {
    assertValidId(req.params.id, 'ID dosen');
    const deleted = await Lecturer.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Data dosen tidak ditemukan' });
    res.json({ message: 'Data dosen dihapus.' });
  } catch (err) {
    next(err);
  }
});

/* ===================== PENGUMUMAN MATA KULIAH ===================== */
router.get('/announcements', requireAuth, async (req, res, next) => {
  try {
    const filter = req.query.course_id ? { course_id: req.query.course_id } : {};
    const rows = await Announcement.find(filter)
      .populate('created_by', 'full_name')
      .sort({ pinned: -1, created_at: -1 })
      .limit(20);
    res.json(
      rows.map((a) => ({
        ...a.toObject(),
        id: String(a._id),
        author_name: a.created_by?.full_name || '-'
      }))
    );
  } catch (err) {
    next(err);
  }
});

router.post('/announcements', requireAuth, requireRole(...COURSE_WRITERS), async (req, res, next) => {
  try {
    const { title, body, course_id, pinned } = req.body || {};
    const created = await Announcement.create({
      title,
      body,
      course_id: course_id || null,
      pinned: Boolean(pinned),
      created_by: req.auth.sub
    });
    res.status(201).json({ ...created.toObject(), id: String(created._id) });
  } catch (err) {
    next(err);
  }
});

router.put('/announcements/:id', requireAuth, requireRole(...COURSE_WRITERS), async (req, res, next) => {
  try {
    assertValidId(req.params.id, 'ID pengumuman');
    const { title, body, pinned } = req.body || {};
    const updated = await Announcement.findByIdAndUpdate(
      req.params.id,
      { title, body, pinned: Boolean(pinned) },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ message: 'Pengumuman tidak ditemukan' });
    res.json({ ...updated.toObject(), id: String(updated._id) });
  } catch (err) {
    next(err);
  }
});

router.delete('/announcements/:id', requireAuth, requireRole(...COURSE_WRITERS), async (req, res, next) => {
  try {
    assertValidId(req.params.id, 'ID pengumuman');
    const deleted = await Announcement.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Pengumuman tidak ditemukan' });
    res.json({ message: 'Pengumuman dihapus.' });
  } catch (err) {
    next(err);
  }
});

export default router;
