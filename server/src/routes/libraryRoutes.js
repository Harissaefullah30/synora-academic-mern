import { Router } from 'express';
import mongoose from 'mongoose';
import Document from '../models/Document.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
const LIB_WRITERS = ['km', 'sekretaris', 'super_admin'];

function serializeDoc(d) {
  const obj = typeof d.toObject === 'function' ? d.toObject() : d;
  return {
    ...obj,
    id: String(obj._id),
    course_id: obj.course_id?._id ? String(obj.course_id._id) : obj.course_id ? String(obj.course_id) : '',
    courses: obj.course_id?.name ? { name: obj.course_id.name, code: obj.course_id.code } : null,
    profiles: obj.uploaded_by?.full_name ? { full_name: obj.uploaded_by.full_name } : null
  };
}

// GET /api/library
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { q, course_id, kind } = req.query;
    const filter = {};
    if (req.auth.role === 'dosen') {
      filter.visible_to_lecturers = true;
    }
    if (course_id) filter.course_id = course_id;
    if (kind) filter.kind = kind;
    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.title = regex;
    }

    const rows = await Document.find(filter)
      .populate('course_id', 'name code')
      .populate('uploaded_by', 'full_name')
      .sort({ created_at: -1 })
      .limit(500);

    res.json(rows.map(serializeDoc));
  } catch (err) {
    next(err);
  }
});

// POST /api/library
router.post('/', requireAuth, requireRole(...LIB_WRITERS), async (req, res, next) => {
  try {
    const {
      title,
      kind,
      course_id,
      description,
      link_url,
      file_name,
      mime_type,
      file_size,
      file_data,
      visible_to_lecturers
    } = req.body || {};

    if (kind === 'link' && !/^https?:\/\/\S+$/i.test(String(link_url || '').trim())) {
      return res.status(400).json({ message: 'URL harus diawali http:// atau https://' });
    }
    if (kind === 'file' && !file_name) {
      return res.status(400).json({ message: 'File materi wajib dipilih.' });
    }

    const created = await Document.create({
      title,
      kind: kind || 'link',
      course_id: course_id || null,
      description: description || '',
      link_url: link_url || '',
      file_name: file_name || '',
      mime_type: mime_type || '',
      file_size: Number(file_size) || 0,
      file_data: file_data || '',
      visible_to_lecturers: visible_to_lecturers !== false,
      uploaded_by: req.auth.sub
    });

    const populated = await Document.findById(created._id)
      .populate('course_id', 'name code')
      .populate('uploaded_by', 'full_name');
    res.status(201).json(serializeDoc(populated));
  } catch (err) {
    next(err);
  }
});

// PUT /api/library/:id
router.put('/:id', requireAuth, requireRole(...LIB_WRITERS), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Format ID materi tidak valid.' });
    }
    const { title, course_id, description, link_url, visible_to_lecturers } = req.body || {};
    const update = {
      title,
      course_id: course_id || null,
      description: description || '',
      visible_to_lecturers: visible_to_lecturers !== false
    };
    if (link_url !== undefined) {
      if (link_url && !/^https?:\/\/\S+$/i.test(String(link_url).trim())) {
        return res.status(400).json({ message: 'URL harus diawali http:// atau https://' });
      }
      update.link_url = link_url;
    }

    const updated = await Document.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true
    })
      .populate('course_id', 'name code')
      .populate('uploaded_by', 'full_name');

    if (!updated) return res.status(404).json({ message: 'Materi tidak ditemukan.' });
    res.json(serializeDoc(updated));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/library/:id
router.delete('/:id', requireAuth, requireRole(...LIB_WRITERS), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Format ID materi tidak valid.' });
    }
    const deleted = await Document.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Materi tidak ditemukan.' });
    res.json({ message: 'Materi dihapus.', id: String(deleted._id) });
  } catch (err) {
    next(err);
  }
});

export default router;
