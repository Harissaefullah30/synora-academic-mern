import { Router } from 'express';
import mongoose from 'mongoose';
import Attendance from '../models/Attendance.js';
import Course from '../models/Course.js';
import User from '../models/User.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
const ATT_WRITERS = ['km', 'sekretaris', 'super_admin'];

function serializeAttendance(doc) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(obj._id),
    course_id: obj.course_id?._id ? String(obj.course_id._id) : String(obj.course_id),
    courses: obj.course_id?.name
      ? { code: obj.course_id.code, name: obj.course_id.name }
      : null,
    lecturer_id: obj.lecturer_id?._id
      ? String(obj.lecturer_id._id)
      : obj.lecturer_id
        ? String(obj.lecturer_id)
        : null,
    lecturers: obj.lecturer_id?.full_name ? { full_name: obj.lecturer_id.full_name } : null,
    meeting_date: obj.meeting_date,
    topic: obj.topic || '',
    details: (obj.details || []).map((d) => ({
      student_id: d.student_id?._id ? String(d.student_id._id) : String(d.student_id),
      student_nim: d.student_id?.nim || '',
      student_name: d.student_id?.full_name || '',
      status: d.status,
      note: d.note || ''
    })),
    created_at: obj.created_at
  };
}

// GET /api/attendance/students — Daftar mahasiswa aktif untuk input & rekap absensi
router.get('/students', requireAuth, async (_req, res, next) => {
  try {
    const users = await User.find({ is_active: true, role: { $ne: 'super_admin' } })
      .select('nim full_name role')
      .sort({ full_name: 1 });
    res.json(
      users.map((u) => ({
        id: String(u._id),
        nim: u.nim,
        full_name: u.full_name,
        role: u.role
      }))
    );
  } catch (err) {
    next(err);
  }
});

// GET /api/attendance/lookup?course_id=...&meeting_date=...
router.get('/lookup', requireAuth, async (req, res, next) => {
  try {
    const { course_id, meeting_date } = req.query;
    if (!course_id || !meeting_date) {
      return res.json(null);
    }
    const doc = await Attendance.findOne({ course_id, meeting_date });
    res.json(doc ? serializeAttendance(doc) : null);
  } catch (err) {
    next(err);
  }
});

// GET /api/attendance — Riwayat absensi
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { course_id, from, to } = req.query;
    const filter = {};
    if (course_id) filter.course_id = course_id;
    if (from || to) {
      filter.meeting_date = {};
      if (from) filter.meeting_date.$gte = from;
      if (to) filter.meeting_date.$lte = to;
    }

    const rows = await Attendance.find(filter)
      .populate('course_id', 'code name')
      .populate('lecturer_id', 'full_name')
      .populate('details.student_id', 'nim full_name')
      .sort({ meeting_date: -1, created_at: -1 })
      .limit(300);

    res.json(rows.map(serializeAttendance));
  } catch (err) {
    next(err);
  }
});

// POST /api/attendance — Simpan / perbarui absensi (upsert by course_id + meeting_date)
router.post('/', requireAuth, requireRole(...ATT_WRITERS), async (req, res, next) => {
  try {
    const { course_id, meeting_date, topic, details } = req.body || {};
    if (!course_id || !mongoose.isValidObjectId(course_id)) {
      return res.status(400).json({ message: 'Pilih mata kuliah yang valid.' });
    }
    if (!meeting_date) {
      return res.status(400).json({ message: 'Tanggal pertemuan wajib diisi.' });
    }
    if (!Array.isArray(details) || !details.length) {
      return res.status(400).json({ message: 'Daftar kehadiran mahasiswa wajib diisi.' });
    }

    const course = await Course.findById(course_id);
    if (!course) {
      return res.status(404).json({ message: 'Mata kuliah tidak ditemukan.' });
    }

    const cleanDetails = details.map((d) => ({
      student_id: d.student_id,
      status: d.status || 'hadir',
      note: String(d.note || '').trim()
    }));

    const doc = await Attendance.findOneAndUpdate(
      { course_id, meeting_date },
      {
        course_id,
        lecturer_id: course.lecturer_id || null,
        meeting_date,
        topic: String(topic || '').trim(),
        details: cleanDetails,
        created_by: req.auth.sub
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    )
      .populate('course_id', 'code name')
      .populate('lecturer_id', 'full_name')
      .populate('details.student_id', 'nim full_name');

    res.status(201).json(serializeAttendance(doc));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/attendance/:id
router.delete('/:id', requireAuth, requireRole(...ATT_WRITERS), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Format ID absensi tidak valid.' });
    }
    const deleted = await Attendance.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Data absensi tidak ditemukan.' });
    }
    res.json({ message: 'Absensi dihapus.', id: String(deleted._id) });
  } catch (err) {
    next(err);
  }
});

export default router;
