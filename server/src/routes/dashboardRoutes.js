import { Router } from 'express';
import Course from '../models/Course.js';
import Announcement from '../models/Announcement.js';
import AcademicEvent from '../models/AcademicEvent.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// GET /api/dashboard
router.get('/dashboard', requireAuth, async (_req, res, next) => {
  try {
    const now = new Date();
    const jsDay = now.getDay();
    const dow = jsDay === 0 ? 7 : jsDay;

    const [studentCount, courses, announcements, events] = await Promise.all([
      User.countDocuments({ is_active: true }),
      Course.find().populate('lecturer_id', 'full_name').sort({ name: 1 }),
      Announcement.find().populate('created_by', 'full_name').sort({ pinned: -1, created_at: -1 }).limit(4),
      AcademicEvent.find({ start_at: { $gte: now } }).sort({ start_at: 1 }).limit(4)
    ]);

    const todaySchedules = [];
    for (const c of courses) {
      for (const s of c.schedules || []) {
        if (s.day_of_week === dow) {
          todaySchedules.push({
            start_time: s.start_time,
            end_time: s.end_time,
            room: s.room || c.room || '-',
            course_name: c.name,
            course_code: c.code
          });
        }
      }
    }
    todaySchedules.sort((a, b) => a.start_time.localeCompare(b.start_time));

    const activity = announcements.slice(0, 3).map((a) => ({
      t: a.created_at,
      icon: 'bi-megaphone',
      text: `Pengumuman: ${a.title}`,
      by: a.created_by?.full_name || '-'
    }));

    const upcomingCount = await AcademicEvent.countDocuments({ start_at: { $gte: now } });

    res.json({
      stats: {
        students: studentCount,
        courses: courses.length,
        events: upcomingCount
      },
      todaySchedules,
      announcements: announcements.map((a) => ({
        id: String(a._id),
        title: a.title,
        pinned: a.pinned,
        created_at: a.created_at,
        author_name: a.created_by?.full_name || '-'
      })),
      events: events.map((e) => ({
        id: String(e._id),
        title: e.title,
        category: e.category,
        start_at: e.start_at,
        location: e.location
      })),
      activity
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/search?q=...
router.get('/search', requireAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) return res.json({ courses: [] });
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const courses = await Course.find({ $or: [{ name: regex }, { code: regex }] }).limit(5).select('name code');
    res.json({
      courses: courses.map((c) => ({ id: String(c._id), name: c.name, code: c.code }))
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/notifications
router.get('/notifications', requireAuth, async (req, res, next) => {
  try {
    const list = await Notification.find({ user_id: req.auth.sub })
      .sort({ created_at: -1 })
      .limit(20);
    res.json(list.map((n) => ({ ...n.toObject(), id: String(n._id) })));
  } catch (err) {
    next(err);
  }
});

// PUT /api/notifications/read-all
router.put('/notifications/read-all', requireAuth, async (req, res, next) => {
  try {
    await Notification.updateMany({ user_id: req.auth.sub, is_read: false }, { is_read: true });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// PUT /api/notifications/:id/read
router.put('/notifications/:id/read', requireAuth, async (req, res, next) => {
  try {
    await Notification.findOneAndUpdate(
      { _id: req.params.id, user_id: req.auth.sub },
      { is_read: true }
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
