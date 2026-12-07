import { Router } from 'express';
import mongoose from 'mongoose';
import ChatRoom from '../models/ChatRoom.js';
import ChatMessage from '../models/ChatMessage.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
const ROOM_ADMINS = ['km', 'super_admin'];

const DEFAULT_ROOMS = [
  {
    name: 'Forum Pengurus Kelas',
    description: 'Koordinasi KM, Sekretaris, dan Bendahara TI24D.',
    kind: 'pengurus'
  },
  {
    name: 'Koordinasi Dosen & Pengurus',
    description: 'Diskusi perkuliahan dan jadwal bersama dosen.',
    kind: 'dosen_pengurus'
  }
];

function serializeMessage(m) {
  const obj = typeof m.toObject === 'function' ? m.toObject() : m;
  return {
    ...obj,
    id: String(obj._id),
    room_id: String(obj.room_id),
    sender_id: obj.sender_id?._id ? String(obj.sender_id._id) : String(obj.sender_id),
    profiles: obj.sender_id?.full_name
      ? { full_name: obj.sender_id.full_name, avatar_url: obj.sender_id.avatar_url || '' }
      : null
  };
}

// GET /api/chat/rooms
router.get('/rooms', requireAuth, async (_req, res, next) => {
  try {
    let rooms = await ChatRoom.find().sort({ created_at: 1 });
    if (rooms.length === 0) {
      rooms = await ChatRoom.insertMany(DEFAULT_ROOMS);
    }
    res.json(rooms.map((r) => ({ ...r.toObject(), id: String(r._id) })));
  } catch (err) {
    next(err);
  }
});

// POST /api/chat/rooms
router.post('/rooms', requireAuth, requireRole(...ROOM_ADMINS), async (req, res, next) => {
  try {
    const { name, description, kind } = req.body || {};
    const created = await ChatRoom.create({
      name,
      description: description || '',
      kind: kind || 'pengurus',
      created_by: req.auth.sub
    });
    res.status(201).json({ ...created.toObject(), id: String(created._id) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/chat/rooms/:id
router.delete('/rooms/:id', requireAuth, requireRole(...ROOM_ADMINS), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Format ID ruang tidak valid.' });
    }
    const deleted = await ChatRoom.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Ruang diskusi tidak ditemukan.' });
    await ChatMessage.deleteMany({ room_id: req.params.id });
    res.json({ message: 'Ruang dihapus.' });
  } catch (err) {
    next(err);
  }
});

// GET /api/chat/rooms/:roomId/messages
router.get('/rooms/:roomId/messages', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.roomId)) {
      return res.status(400).json({ message: 'Format ID ruang tidak valid.' });
    }
    const msgs = await ChatMessage.find({ room_id: req.params.roomId })
      .populate('sender_id', 'full_name avatar_url')
      .sort({ created_at: 1 })
      .limit(300);
    res.json(msgs.map(serializeMessage));
  } catch (err) {
    next(err);
  }
});

// POST /api/chat/rooms/:roomId/messages
router.post('/rooms/:roomId/messages', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.roomId)) {
      return res.status(400).json({ message: 'Format ID ruang tidak valid.' });
    }
    const { body, attachment_name, attachment_data } = req.body || {};
    if (!String(body || '').trim() && !attachment_name) {
      return res.status(400).json({ message: 'Pesan atau lampiran wajib diisi.' });
    }
    const created = await ChatMessage.create({
      room_id: req.params.roomId,
      sender_id: req.auth.sub,
      body: String(body || '').trim(),
      attachment_name: attachment_name || '',
      attachment_data: attachment_data || ''
    });
    const populated = await ChatMessage.findById(created._id).populate(
      'sender_id',
      'full_name avatar_url'
    );
    res.status(201).json(serializeMessage(populated));
  } catch (err) {
    next(err);
  }
});

// PUT /api/chat/messages/:id
router.put('/messages/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Format ID pesan tidak valid.' });
    }
    const msg = await ChatMessage.findById(req.params.id);
    if (!msg) return res.status(404).json({ message: 'Pesan tidak ditemukan.' });
    if (String(msg.sender_id) !== req.auth.sub && !ROOM_ADMINS.includes(req.auth.role)) {
      return res.status(403).json({ message: 'Anda tidak memiliki izin mengubah pesan ini.' });
    }
    msg.body = String(req.body?.body || '').trim();
    msg.edited_at = new Date();
    await msg.save();
    const populated = await ChatMessage.findById(msg._id).populate(
      'sender_id',
      'full_name avatar_url'
    );
    res.json(serializeMessage(populated));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/chat/messages/:id
router.delete('/messages/:id', requireAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Format ID pesan tidak valid.' });
    }
    const msg = await ChatMessage.findById(req.params.id);
    if (!msg) return res.status(404).json({ message: 'Pesan tidak ditemukan.' });
    if (String(msg.sender_id) !== req.auth.sub && !ROOM_ADMINS.includes(req.auth.role)) {
      return res.status(403).json({ message: 'Anda tidak memiliki izin menghapus pesan ini.' });
    }
    await ChatMessage.findByIdAndDelete(req.params.id);
    res.json({ message: 'Pesan dihapus.' });
  } catch (err) {
    next(err);
  }
});

export default router;
