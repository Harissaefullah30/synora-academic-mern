import jwt from 'jsonwebtoken';

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET belum diatur di file .env');
  }
  return secret;
}

export function signToken(user) {
  return jwt.sign(
    { sub: String(user._id), nim: user.nim, role: user.role },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ message: 'Sesi tidak ditemukan. Silakan masuk terlebih dahulu.' });
  }
  try {
    const payload = jwt.verify(token, getJwtSecret());
    req.auth = payload;
    next();
  } catch {
    return res.status(401).json({ message: 'Sesi berakhir atau token tidak valid. Silakan masuk kembali.' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.auth || !allowedRoles.includes(req.auth.role)) {
      return res.status(403).json({ message: 'Anda tidak memiliki izin untuk aksi ini.' });
    }
    next();
  };
}
