import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();
const EMAIL_DOMAIN = 'synora.local';

function formatUserContext(user) {
  return {
    user: { id: String(user._id), nim: user.nim },
    profile: {
      id: String(user._id),
      nim: user.nim,
      full_name: user.full_name,
      avatar_url: user.avatar_url || '',
      is_active: user.is_active
    },
    role: user.role
  };
}

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    let { nim, password } = req.body || {};
    nim = String(nim || '').trim().toLowerCase();
    password = String(password || '');

    if (nim.includes('@')) {
      const [u, domain] = nim.split('@');
      if (domain !== EMAIL_DOMAIN) {
        return res.status(400).json({ message: `Cukup ketik NIM/username Anda (tanpa @${EMAIL_DOMAIN}).` });
      }
      nim = u;
    }

    if (!nim) return res.status(400).json({ message: 'NIM atau username wajib diisi.' });
    if (!/^[a-z0-9._-]{3,30}$/.test(nim)) {
      return res.status(400).json({ message: 'Format NIM/username tidak valid.' });
    }
    if (!password) return res.status(400).json({ message: 'Password wajib diisi.' });

    const user = await User.findOne({ nim });
    if (!user) {
      return res.status(401).json({ message: 'NIM/username atau password salah.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'NIM/username atau password salah.' });
    }

    if (!user.is_active) {
      return res.status(403).json({ message: 'Akun Anda dinonaktifkan. Hubungi Ketua Kelas.' });
    }

    const token = signToken(user);
    res.json({ token, ...formatUserContext(user) });
  } catch (err) {
    console.error('[Auth Login Error]', err.message);
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.auth.sub).select('-passwordHash');
    if (!user || !user.is_active) {
      return res.status(401).json({ message: 'Sesi berakhir atau akun tidak aktif.' });
    }
    res.json(formatUserContext(user));
  } catch (err) {
    next(err);
  }
});

export default router;
