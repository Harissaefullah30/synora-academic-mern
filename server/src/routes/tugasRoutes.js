import { Router } from 'express';
import mongoose from 'mongoose';
import Tugas, { STATUS_TUGAS } from '../models/Tugas.js';

const router = Router();

function assertValidId(id) {
  if (!mongoose.isValidObjectId(id)) {
    const err = new Error('Format ID tugas tidak valid');
    err.statusCode = 400;
    throw err;
  }
}

function pickTugasPayload(body) {
  const payload = {};
  if (body.judul !== undefined) payload.judul = body.judul;
  if (body.mataKuliah !== undefined) payload.mataKuliah = body.mataKuliah;
  if (body.deskripsi !== undefined) payload.deskripsi = body.deskripsi;
  if (body.deadline !== undefined) payload.deadline = body.deadline;
  if (body.status !== undefined) payload.status = body.status;
  return payload;
}

// GET /api/tugas — Daftar semua tugas dengan filter status & pencarian opsional
router.get('/', async (req, res, next) => {
  try {
    const { status, q } = req.query;
    const filter = {};

    if (status && status !== 'semua') {
      if (!STATUS_TUGAS.includes(status)) {
        return res.status(400).json({
          message: 'Parameter status tidak valid. Gunakan: belum, proses, atau selesai'
        });
      }
      filter.status = status;
    }

    if (q && String(q).trim()) {
      const keyword = String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(keyword, 'i');
      filter.$or = [{ judul: regex }, { mataKuliah: regex }, { deskripsi: regex }];
    }

    const daftarTugas = await Tugas.find(filter).sort({ deadline: 1, createdAt: -1 });
    res.json(daftarTugas);
  } catch (err) {
    next(err);
  }
});

// GET /api/tugas/:id — Detail satu tugas
router.get('/:id', async (req, res, next) => {
  try {
    assertValidId(req.params.id);
    const tugas = await Tugas.findById(req.params.id);
    if (!tugas) {
      return res.status(404).json({ message: 'Tugas tidak ditemukan' });
    }
    res.json(tugas);
  } catch (err) {
    next(err);
  }
});

// POST /api/tugas — Tambah tugas baru
router.post('/', async (req, res, next) => {
  try {
    const payload = pickTugasPayload(req.body);
    const tugasBaru = await Tugas.create(payload);
    res.status(201).json(tugasBaru);
  } catch (err) {
    next(err);
  }
});

// PUT /api/tugas/:id — Perbarui tugas
router.put('/:id', async (req, res, next) => {
  try {
    assertValidId(req.params.id);
    const payload = pickTugasPayload(req.body);

    if (Object.keys(payload).length === 0) {
      return res.status(400).json({ message: 'Tidak ada data yang dikirim untuk diperbarui' });
    }

    const tugasDiperbarui = await Tugas.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true
    });

    if (!tugasDiperbarui) {
      return res.status(404).json({ message: 'Tugas tidak ditemukan' });
    }

    res.json(tugasDiperbarui);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/tugas/:id — Hapus tugas
router.delete('/:id', async (req, res, next) => {
  try {
    assertValidId(req.params.id);
    const tugasTerhapus = await Tugas.findByIdAndDelete(req.params.id);
    if (!tugasTerhapus) {
      return res.status(404).json({ message: 'Tugas tidak ditemukan' });
    }
    res.json({ message: 'Tugas berhasil dihapus', id: tugasTerhapus._id });
  } catch (err) {
    next(err);
  }
});

export default router;
