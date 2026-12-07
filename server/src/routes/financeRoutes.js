import { Router } from 'express';
import mongoose from 'mongoose';
import FinanceCategory from '../models/FinanceCategory.js';
import Transaction from '../models/Transaction.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
const FIN_WRITERS = ['km', 'bendahara', 'super_admin'];

const DEFAULT_CATEGORIES = [
  { name: 'Kas Mingguan', type: 'pemasukan' },
  { name: 'Donasi / Lainnya', type: 'pemasukan' },
  { name: 'Fotokopi & Materi', type: 'pengeluaran' },
  { name: 'Konsumsi & Acara', type: 'pengeluaran' },
  { name: 'Perlengkapan Kelas', type: 'pengeluaran' }
];

function serializeTx(t) {
  const obj = typeof t.toObject === 'function' ? t.toObject() : t;
  return {
    ...obj,
    id: String(obj._id),
    category_id: obj.category_id?._id ? String(obj.category_id._id) : String(obj.category_id),
    finance_categories: obj.category_id?.name ? { name: obj.category_id.name } : null
  };
}

// GET /api/finance/categories
router.get('/categories', requireAuth, async (_req, res, next) => {
  try {
    let cats = await FinanceCategory.find().sort({ type: 1, name: 1 });
    if (cats.length === 0) {
      cats = await FinanceCategory.insertMany(DEFAULT_CATEGORIES);
    }
    res.json(cats.map((c) => ({ ...c.toObject(), id: String(c._id) })));
  } catch (err) {
    next(err);
  }
});

// POST /api/finance/categories
router.post('/categories', requireAuth, requireRole(...FIN_WRITERS), async (req, res, next) => {
  try {
    const { name, type } = req.body || {};
    const created = await FinanceCategory.create({ name, type });
    res.status(201).json({ ...created.toObject(), id: String(created._id) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/finance/categories/:id
router.delete('/categories/:id', requireAuth, requireRole(...FIN_WRITERS), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Format ID kategori tidak valid.' });
    }
    const deleted = await FinanceCategory.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Kategori tidak ditemukan.' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// GET /api/finance/summary — Total saldo & rekap 6 bulan terakhir
router.get('/summary', requireAuth, async (_req, res, next) => {
  try {
    const all = await Transaction.find().select('type amount trx_date');
    let total_income = 0;
    let total_expense = 0;
    const monthMap = new Map();

    for (const t of all) {
      const amt = Number(t.amount) || 0;
      if (t.type === 'pemasukan') total_income += amt;
      else total_expense += amt;

      const ym = String(t.trx_date || '').slice(0, 7);
      if (ym.length === 7) {
        if (!monthMap.has(ym)) monthMap.set(ym, { month: `${ym}-01`, income: 0, expense: 0 });
        const m = monthMap.get(ym);
        if (t.type === 'pemasukan') m.income += amt;
        else m.expense += amt;
      }
    }

    const monthly = [...monthMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-6)
      .map(([, v]) => v);

    res.json({
      total_income,
      total_expense,
      balance: total_income - total_expense,
      monthly
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/finance/transactions
router.get('/transactions', requireAuth, async (req, res, next) => {
  try {
    const { type, category_id, from, to, q } = req.query;
    const filter = {};
    if (type) filter.type = type;
    if (category_id) filter.category_id = category_id;
    if (from || to) {
      filter.trx_date = {};
      if (from) filter.trx_date.$gte = from;
      if (to) filter.trx_date.$lte = to;
    }
    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.description = regex;
    }

    const rows = await Transaction.find(filter)
      .populate('category_id', 'name')
      .sort({ trx_date: -1, created_at: -1 })
      .limit(500);

    res.json(rows.map(serializeTx));
  } catch (err) {
    next(err);
  }
});

// POST /api/finance/transactions
router.post('/transactions', requireAuth, requireRole(...FIN_WRITERS), async (req, res, next) => {
  try {
    const { type, amount, trx_date, category_id, description } = req.body || {};
    const created = await Transaction.create({
      type,
      amount: Number(amount),
      trx_date,
      category_id,
      description: description || '',
      created_by: req.auth.sub
    });
    const populated = await Transaction.findById(created._id).populate('category_id', 'name');
    res.status(201).json(serializeTx(populated));
  } catch (err) {
    next(err);
  }
});

// PUT /api/finance/transactions/:id
router.put('/transactions/:id', requireAuth, requireRole(...FIN_WRITERS), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Format ID transaksi tidak valid.' });
    }
    const { type, amount, trx_date, category_id, description } = req.body || {};
    const updated = await Transaction.findByIdAndUpdate(
      req.params.id,
      {
        type,
        amount: Number(amount),
        trx_date,
        category_id,
        description: description || ''
      },
      { new: true, runValidators: true }
    ).populate('category_id', 'name');

    if (!updated) return res.status(404).json({ message: 'Transaksi tidak ditemukan.' });
    res.json(serializeTx(updated));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/finance/transactions/:id
router.delete('/transactions/:id', requireAuth, requireRole(...FIN_WRITERS), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Format ID transaksi tidak valid.' });
    }
    const deleted = await Transaction.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Transaksi tidak ditemukan.' });
    res.json({ message: 'Transaksi dihapus.', id: String(deleted._id) });
  } catch (err) {
    next(err);
  }
});

export default router;
