import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import Applicant from '../models/PmbApplicant.js';

const router = Router();
// Secret berbeda, supaya token pendaftar tidak bisa membuka fitur akun kampus
const secret = () => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET belum diisi');
  return `${process.env.JWT_SECRET}:pmb`;
};
const clean = (v) => String(v || '').trim().slice(0, 200);
const fail = (res, status, message) => res.status(status).json({ message });

async function sendCode(email, name, code) {
  const { BREVO_API_KEY, MAIL_FROM, NODE_ENV } = process.env;
  if (!BREVO_API_KEY) {
    if (NODE_ENV === 'production') throw new Error('BREVO_API_KEY belum diisi');
    console.log(`[PMB] Kode untuk ${email}: ${code}`);
    return;
  }
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': BREVO_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { email: MAIL_FROM, name: 'PMB UMC' },
      to: [{ email }],
      subject: 'Kode verifikasi PMB',
      textContent: `Halo ${name},\nKode verifikasi Anda: ${code}\nBerlaku 5 menit.`
    })
  });
  if (!r.ok) throw new Error(`Gagal mengirim email (${r.status})`);
}

router.post('/otp', async (req, res, next) => {
  try {
    const email = clean(req.body?.email).toLowerCase();
    const full_name = clean(req.body?.full_name);
    if (full_name.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return fail(res, 400, 'Isi nama lengkap dan email yang valid.');
    }
    const a = (await Applicant.findOne({ email })) || new Applicant({ email, full_name });
    if (a.otpSentAt && Date.now() - a.otpSentAt < 60000) {
      return fail(res, 429, 'Tunggu 1 menit sebelum meminta kode lagi.');
    }
    const code = String(crypto.randomInt(100000, 1000000));
    if (!a.verified) a.full_name = full_name;
    a.otpHash = await bcrypt.hash(code, 8);
    a.otpExpires = new Date(Date.now() + 5 * 60000);
    a.attempts = 0;
    await sendCode(email, full_name, code);
    a.otpSentAt = new Date();
    await a.save();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/verify', async (req, res, next) => {
  try {
    const email = clean(req.body?.email).toLowerCase();
    // Naikkan hitungan secara atomik agar kode tidak bisa ditebak paralel
    const a = await Applicant.findOneAndUpdate(
      { email, otpExpires: { $gt: new Date() }, attempts: { $lt: 5 } },
      { $inc: { attempts: 1 } },
      { new: true }
    );
    if (!a || !(await bcrypt.compare(clean(req.body?.code), a.otpHash || ''))) {
      return fail(res, 400, 'Kode salah atau sudah kedaluwarsa. Minta kode baru.');
    }
    a.verified = true;
    a.otpHash = undefined;
    a.otpExpires = undefined;
    await a.save();
    const token = jwt.sign({ pmb: String(a._id) }, secret(), { expiresIn: '1h' });
    res.json({ token, reg_number: a.reg_number || '' });
  } catch (err) {
    next(err);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    let id;
    try {
      id = jwt.verify(bearer(req.headers.authorization), secret()).pmb;
    } catch {
      return fail(res, 401, 'Sesi habis. Verifikasi email lagi.');
    }
    const a = await Applicant.findById(id);
    if (!a) return fail(res, 404, 'Data pendaftar tidak ditemukan.');
    for (const key of ['phone', 'birth_date', 'school', 'program', 'address']) {
      const value = clean(req.body?.[key]);
      if (!value) return fail(res, 400, 'Semua data diri wajib diisi.');
      a[key] = value;
    }
    a.reg_number ||= `PMB-${new Date().getFullYear()}-${String(a._id).slice(-6).toUpperCase()}`;
    await a.save();
    res.json({ reg_number: a.reg_number });
  } catch (err) {
    next(err);
  }
});

function bearer(header) {
  return String(header || '').replace(/^Bearer /, '');
}

export default router;
