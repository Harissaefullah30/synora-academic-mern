import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Applicant from '../models/PmbApplicant.js';
import File from '../models/PmbFile.js';
import SAMPLE from '../data/pmbQuestions.js';
import Config from '../models/PmbConfig.js';
import { requireAuth, requireRole, getJwtSecret } from '../middleware/auth.js';

const router = Router();
const getConfig = async () => (await Config.findOne({ key: 'main' })) || new Config();
const questionsOf = (cfg) => (cfg.questions.length ? cfg.questions : SAMPLE);
const REQUIRED = ['ktp', 'kk', 'ijazah', 'pas_foto'];
const DOCS = [...REQUIRED, 'transkrip'];
const UPLOADABLE = ['pendaftar', 'berkas_lengkap', 'peserta_seleksi'];
function setStatus(a, status, note = '') {
  if (a.status !== status || note) a.history.push({ status, note });
  a.status = status;
}
const secret = () => `${getJwtSecret()}:pmb`;
const fail = (res, status, message) => res.status(status).json({ message });
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
const view = (a) => ({
  id: a.id, name: a.full_name, reg_number: a.reg_number, program: a.program, status: a.status,
  score: a.score, docs: [...a.docs.keys()], verified: a.verified, docNotes: Object.fromEntries(a.docNotes),
  history: a.history, nim: a.nim || '', email: a.email, createdAt: a.createdAt
});

async function applicant(req, res, next) {
  try {
    const { pmb } = jwt.verify(String(req.headers.authorization || '').slice(7), secret());
    req.applicant = await Applicant.findById(pmb);
    if (!req.applicant?.reg_number) throw new Error();
    next();
  } catch {
    fail(res, 401, 'Sesi habis. Silakan masuk lagi.');
  }
}

router.post('/login', wrap(async (req, res) => {
  const a = await Applicant.findOne({ reg_number: String(req.body?.reg_number || '').trim().toUpperCase() });
  if (a?.lockUntil > new Date()) return fail(res, 429, 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.');
  if (!a?.passwordHash || !(await bcrypt.compare(String(req.body?.password || ''), a.passwordHash))) {
    if (a) {
      const { loginFails } = await Applicant.findByIdAndUpdate(a.id, { $inc: { loginFails: 1 } }, { new: true });
      if (loginFails >= 5) await Applicant.updateOne({ _id: a.id }, { loginFails: 0, lockUntil: new Date(Date.now() + 15 * 60000) });
    }
    return fail(res, 401, 'Nomor pendaftaran atau kata sandi salah.');
  }
  await Applicant.updateOne({ _id: a.id }, { loginFails: 0 });
  res.json({ token: jwt.sign({ pmb: a.id }, secret(), { expiresIn: '1d' }) });
}));

router.get('/me', applicant, (req, res) => res.json(view(req.applicant)));

router.post('/docs', applicant, wrap(async (req, res) => {
  const a = req.applicant;
  const type = String(req.body?.type);
  const data = String(req.body?.data);
  if (!UPLOADABLE.includes(a.status) || a.verified.includes(type)) return fail(res, 409, 'Berkas ini sudah terkunci.');
  if (!DOCS.includes(type) || data.length > 4_200_000 ||
      !/^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(data)) {
    return fail(res, 400, 'Gunakan file JPG, PNG, WEBP, atau PDF maksimal 3 MB.');
  }
  const file = await File.findOneAndUpdate({ owner: a.id, type }, { data }, { upsert: true, new: true });
  a.docs.set(type, file.id);
  a.docNotes.delete(type);
  if (a.status === 'pendaftar' && REQUIRED.every((d) => a.docs.has(d))) setStatus(a, 'berkas_lengkap');
  await a.save();
  res.json(view(a));
}));

router.post('/docs/delete', applicant, wrap(async (req, res) => {
  const a = req.applicant;
  const type = String(req.body?.type);
  if (!UPLOADABLE.includes(a.status) || !a.docs.has(type) || a.verified.includes(type)) {
    return fail(res, 409, 'Berkas ini tidak bisa dihapus.');
  }
  await File.deleteOne({ owner: a.id, type });
  a.docs.delete(type);
  if (REQUIRED.includes(type)) setStatus(a, 'pendaftar');
  await a.save();
  res.json(view(a));
}));

router.get('/file/:type', applicant, wrap(async (req, res) => {
  const file = await File.findOne({ owner: req.applicant.id, type: String(req.params.type) });
  if (!file) return fail(res, 404, 'Berkas tidak ditemukan.');
  res.json({ type: file.type, data: file.data });
}));

router.post('/test/start', applicant, wrap(async (req, res) => {
  const a = req.applicant;
  if (a.status !== 'peserta_seleksi') return fail(res, 409, 'Belum bisa mengikuti tes.');
  const cfg = await getConfig();
  a.testDeadline ||= new Date(Date.now() + (cfg.duration || 60) * 60000);
  await a.save();
  res.json({ deadline: a.testDeadline, answers: a.answers, questions: questionsOf(cfg).map(({ q, options }) => ({ q, options })) });
}));

const toAnswers = (list, n) => Array.from({ length: n }, (_, i) => (Number.isInteger(list?.[i]) ? list[i] : -1));
const onTime = (a) => Date.now() < a.testDeadline.getTime() + 10000;

router.post('/test/save', applicant, wrap(async (req, res) => {
  const a = req.applicant;
  if (a.status !== 'peserta_seleksi' || !a.testDeadline || !onTime(a)) return fail(res, 409, 'Waktu tes sudah habis.');
  a.answers = toAnswers(req.body?.answers, questionsOf(await getConfig()).length);
  await a.save();
  res.json({ ok: true });
}));

router.post('/test/submit', applicant, wrap(async (req, res) => {
  const a = req.applicant;
  if (a.status !== 'peserta_seleksi' || !a.testDeadline) return fail(res, 409, 'Tidak ada tes yang berjalan.');
  const cfg = await getConfig();
  const list = questionsOf(cfg);
  const answers = onTime(a) ? toAnswers(req.body?.answers, list.length) : a.answers;
  const correct = list.filter((x, i) => answers[i] === x.answer).length;
  const score = Math.round((100 * correct) / list.length);
  const pass = score > (cfg.passScore ?? 75);
  const done = await Applicant.findOneAndUpdate(
    { _id: a._id, status: 'peserta_seleksi' },
    {
      score, status: pass ? 'diterima' : 'tidak_lolos',
      $push: { history: { status: pass ? 'diterima' : 'tidak_lolos', note: `Nilai tes ${score}` } }
    },
    { new: true }
  );
  res.json(view(done || a));
}));

const admin = [requireAuth, requireRole('admin_pmb', 'super_admin')];

router.get('/admin/applicants', admin, wrap(async (_req, res) => {
  const list = await Applicant.find({ reg_number: { $exists: true } }).sort({ createdAt: -1 });
  res.json(list.map((a) => ({
    ...view(a), email: a.email, phone: a.phone, gender: a.gender, birth_place: a.birth_place,
    birth_date: a.birth_date, address: a.address, school: a.school, school_major: a.school_major, grad_year: a.grad_year
  })));
}));

router.get('/admin/file/:owner/:type', admin, wrap(async (req, res) => {
  const file = await File.findOne({ owner: String(req.params.owner), type: String(req.params.type) });
  if (!file) return fail(res, 404, 'Berkas tidak ditemukan.');
  res.json({ type: file.type, data: file.data });
}));

router.get('/admin/config', admin, wrap(async (_req, res) => res.json(await getConfig())));

router.put('/admin/config', admin, wrap(async (req, res) => {
  const b = req.body || {};
  const str = (v, n = 200) => String(v ?? '').trim().slice(0, n);
  const periods = (Array.isArray(b.periods) ? b.periods : []).slice(0, 50).map((p, i) => ({
    pid: str(p.pid, 40) || `p${Date.now().toString(36)}${i}`, name: str(p.name), program: str(p.program),
    start: str(p.start, 10), end: str(p.end, 10), quota: Math.max(0, Math.floor(Number(p.quota) || 0))
  }));
  const questions = (Array.isArray(b.questions) ? b.questions : []).slice(0, 200).map((x) => ({
    q: str(x.q, 500), options: (Array.isArray(x.options) ? x.options : []).slice(0, 6).map((o) => str(o, 200)), answer: Number(x.answer)
  }));
  if (periods.some((p) => !p.name || !p.program || !/^\d{4}-\d\d-\d\d$/.test(p.start) || !/^\d{4}-\d\d-\d\d$/.test(p.end))) {
    return fail(res, 400, 'Periode: isi nama, program, dan tanggal (YYYY-MM-DD).');
  }
  if (questions.some((x) => !x.q || x.options.length < 2 || !(x.answer >= 0 && x.answer < x.options.length))) {
    return fail(res, 400, 'Setiap soal butuh pertanyaan, minimal 2 pilihan, dan 1 jawaban benar.');
  }
  const duration = Math.min(300, Math.max(5, Math.floor(Number(b.duration) || 60)));
  const passScore = Math.min(100, Math.max(0, Number(b.passScore) || 0));
  res.json(await Config.findOneAndUpdate({ key: 'main' }, { periods, questions, duration, passScore }, { upsert: true, new: true }));
}));

router.post('/admin/doc/:id/:type', admin, wrap(async (req, res) => {
  const a = await Applicant.findById(req.params.id);
  const type = String(req.params.type);
  if (!a?.docs.has(type) || !UPLOADABLE.includes(a.status) || a.testDeadline) return fail(res, 409, 'Berkas tidak bisa diubah lagi.');
  a.verified = a.verified.filter((d) => d !== type);
  if (req.body?.approve === true) {
    a.verified.push(type);
    a.docNotes.delete(type);
    if (REQUIRED.every((d) => a.verified.includes(d))) setStatus(a, 'peserta_seleksi');
  } else {
    const note = String(req.body?.note || 'Berkas perlu diperbaiki.').slice(0, 200);
    a.docNotes.set(type, note);
    if (REQUIRED.includes(type)) setStatus(a, 'pendaftar', `${type}: ${note}`);
  }
  await a.save();
  res.json(view(a));
}));

router.post('/admin/status/:id', admin, wrap(async (req, res) => {
  const a = await Applicant.findById(req.params.id);
  const status = String(req.body?.status);
  const allowed =
    (status === 'registrasi_ulang' && ['diterima', 'registrasi_ulang'].includes(a?.status)) ||
    (status === 'mengundurkan_diri' && a && a.status !== 'tidak_lolos');
  if (!allowed) return fail(res, 409, 'Perubahan status tidak diizinkan.');
  if (status === 'registrasi_ulang') a.nim = String(req.body?.nim || '').trim().slice(0, 20);
  setStatus(a, status);
  await a.save();
  res.json(view(a));
}));

export default router;
