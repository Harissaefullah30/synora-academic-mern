import { Router } from 'express';
import mongoose from 'mongoose';
import AcademicEvent from '../models/AcademicEvent.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
const EVENT_WRITERS = [
  'km',
  'sekretaris',
  'super_admin',
  'admin_prodi',
  'kaprodi',
  'dekan',
  'admin_universitas'
];

function assertValidId(id) {
  if (!mongoose.isValidObjectId(id)) {
    const err = new Error('Format ID agenda tidak valid.');
    err.statusCode = 400;
    throw err;
  }
}

function serializeEvent(ev) {
  const obj = typeof ev.toObject === 'function' ? ev.toObject() : ev;
  return {
    ...obj,
    id: String(obj._id),
    course_id: obj.course_id ? String(obj.course_id._id || obj.course_id) : ''
  };
}

// GET /api/events
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { level, upcoming, limit } = req.query;
    const filter = {};
    if (level) filter.level = level;
    if (upcoming === 'true') {
      filter.start_at = { $gte: new Date() };
    }

    let query = AcademicEvent.find(filter).sort({ start_at: 1 });
    if (limit) query = query.limit(Math.min(Number(limit) || 50, 200));

    const rows = await query;
    res.json(rows.map(serializeEvent));
  } catch (err) {
    next(err);
  }
});

// POST /api/events
router.post('/', requireAuth, requireRole(...EVENT_WRITERS), async (req, res, next) => {
  try {
    const {
      title,
      category,
      level,
      course_id,
      start_at,
      end_at,
      all_day,
      location,
      description,
      remind_minutes
    } = req.body || {};

    if (!start_at) {
      return res.status(400).json({ message: 'Waktu mulai wajib diisi.' });
    }
    const startDate = new Date(start_at);
    const endDate = end_at ? new Date(end_at) : null;
    if (endDate && endDate < startDate) {
      return res.status(400).json({ message: 'Waktu selesai harus setelah waktu mulai.' });
    }

    const created = await AcademicEvent.create({
      title,
      category: category || 'kelas',
      level: level || 'kelas',
      course_id: course_id || null,
      start_at: startDate,
      end_at: endDate,
      all_day: Boolean(all_day),
      location: location || '',
      description: description || '',
      remind_minutes:
        remind_minutes === '' || remind_minutes === null || remind_minutes === undefined
          ? null
          : Number(remind_minutes),
      created_by: req.auth.sub
    });

    res.status(201).json(serializeEvent(created));
  } catch (err) {
    next(err);
  }
});

// PUT /api/events/:id
router.put('/:id', requireAuth, requireRole(...EVENT_WRITERS), async (req, res, next) => {
  try {
    assertValidId(req.params.id);
    const {
      title,
      category,
      level,
      course_id,
      start_at,
      end_at,
      all_day,
      location,
      description,
      remind_minutes
    } = req.body || {};

    const startDate = start_at ? new Date(start_at) : undefined;
    const endDate = end_at ? new Date(end_at) : null;
    if (startDate && endDate && endDate < startDate) {
      return res.status(400).json({ message: 'Waktu selesai harus setelah waktu mulai.' });
    }

    const updated = await AcademicEvent.findByIdAndUpdate(
      req.params.id,
      {
        title,
        category: category || 'kelas',
        level: level || 'kelas',
        course_id: course_id || null,
        ...(startDate ? { start_at: startDate } : {}),
        end_at: endDate,
        all_day: Boolean(all_day),
        location: location || '',
        description: description || '',
        remind_minutes:
          remind_minutes === '' || remind_minutes === null || remind_minutes === undefined
            ? null
            : Number(remind_minutes)
      },
      { new: true, runValidators: true }
    );

    if (!updated) return res.status(404).json({ message: 'Agenda tidak ditemukan.' });
    res.json(serializeEvent(updated));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/events/:id
router.delete('/:id', requireAuth, requireRole(...EVENT_WRITERS), async (req, res, next) => {
  try {
    assertValidId(req.params.id);
    const deleted = await AcademicEvent.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Agenda tidak ditemukan.' });
    res.json({ message: 'Agenda dihapus.', id: String(deleted._id) });
  } catch (err) {
    next(err);
  }
});

export default router;
