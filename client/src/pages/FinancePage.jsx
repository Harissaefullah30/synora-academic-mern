import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import Modal from '../components/Modal.jsx';
import { can, fmtDate, fmtRupiah } from '../utils/synora.js';

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export default function FinancePage({ ctx, onLogout, onToast }) {
  const { role } = ctx;
  const canC = can(role, 'finance', 'c');
  const canU = can(role, 'finance', 'u');
  const canD = can(role, 'finance', 'd');

  const [categories, setCategories] = useState([]);
  const [summary, setSummary] = useState({
    total_income: 0,
    total_expense: 0,
    balance: 0,
    monthly: []
  });
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [fType, setFType] = useState('');
  const [fCat, setFCat] = useState('');
  const [fFrom, setFFrom] = useState('');
  const [fTo, setFTo] = useState('');
  const [fQ, setFQ] = useState('');

  // Transaction Form Modal
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txType, setTxType] = useState('pemasukan');
  const [editingTx, setEditingTx] = useState(null);
  const [txForm, setTxForm] = useState({
    amount: '',
    trx_date: todayISO(),
    category_id: '',
    description: ''
  });
  const [saving, setSaving] = useState(false);

  // Categories Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState('pemasukan');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cats, sum, txs] = await Promise.all([
        api.financeCategories(),
        api.financeSummary(),
        api.financeTransactions({
          type: fType,
          category_id: fCat,
          from: fFrom,
          to: fTo,
          q: fQ
        })
      ]);
      setCategories(cats);
      setSummary(sum);
      setRows(txs);
    } catch (err) {
      onToast(err.message || 'Gagal memuat data keuangan.', 'err');
    } finally {
      setLoading(false);
    }
  }, [fType, fCat, fFrom, fTo, fQ, onToast]);

  useEffect(() => {
    document.title = 'Keuangan — SYNORA';
    loadAll();
  }, [loadAll]);

  function openTxForm(type, existing = null) {
    const typeCats = categories.filter((c) => c.type === type);
    if (!typeCats.length) {
      onToast('Belum ada kategori untuk jenis ini. Tambahkan lewat tombol Kategori.', 'warn');
      return;
    }
    setTxType(type);
    setEditingTx(existing);
    setTxForm(
      existing
        ? {
            amount: String(existing.amount),
            trx_date: existing.trx_date,
            category_id: existing.category_id || typeCats[0].id,
            description: existing.description || ''
          }
        : {
            amount: '',
            trx_date: todayISO(),
            category_id: typeCats[0].id,
            description: ''
          }
    );
    setTxModalOpen(true);
  }

  async function handleSaveTx(e) {
    e.preventDefault();
    const amt = Number(txForm.amount);
    if (!amt || amt < 1) {
      onToast('Jumlah nominal minimal Rp 1.', 'warn');
      return;
    }
    if (!txForm.trx_date || !txForm.category_id) {
      onToast('Tanggal dan kategori wajib diisi.', 'warn');
      return;
    }

    if (txType === 'pengeluaran') {
      const delta = amt - (editingTx ? Number(editingTx.amount) : 0);
      if (
        delta > Number(summary.balance) &&
        !window.confirm(
          `Pengeluaran ini melebihi saldo kas saat ini (${fmtRupiah(
            summary.balance
          )}). Tetap simpan?`
        )
      ) {
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        type: txType,
        amount: amt,
        trx_date: txForm.trx_date,
        category_id: txForm.category_id,
        description: txForm.description.trim()
      };
      if (editingTx) {
        await api.updateTransaction(editingTx.id, payload);
        onToast('Transaksi diperbarui.', 'ok');
      } else {
        await api.createTransaction(payload);
        onToast('Transaksi ditambahkan.', 'ok');
      }
      setTxModalOpen(false);
      loadAll();
    } catch (err) {
      onToast(err.message, 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTx(t) {
    if (
      !window.confirm(
        `Hapus transaksi ${t.type} ${fmtRupiah(t.amount)} (${fmtDate(
          t.trx_date
        )})? Saldo akan dihitung ulang otomatis.`
      )
    ) {
      return;
    }
    try {
      await api.deleteTransaction(t.id);
      onToast('Transaksi dihapus.', 'ok');
      loadAll();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  async function handleAddCategory(e) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await api.createFinanceCategory({ name: newCatName.trim(), type: newCatType });
      setNewCatName('');
      onToast('Kategori ditambahkan.', 'ok');
      loadAll();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  async function handleDeleteCategory(id) {
    if (!window.confirm('Hapus kategori ini?')) return;
    try {
      await api.deleteFinanceCategory(id);
      onToast('Kategori dihapus.', 'ok');
      loadAll();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  // SVG Chart calculations
  const pts = (summary.monthly || []).map((m) => ({
    label: new Date(m.month).toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }),
    inc: Number(m.income) || 0,
    exp: Number(m.expense) || 0
  }));
  const maxVal = Math.max(1, ...pts.flatMap((p) => [p.inc, p.exp]));
  const W = 520;
  const H = 220;
  const pad = 34;
  const bw = 18;
  const step = pts.length ? (W - pad * 2) / pts.length : 1;
  const yPos = (v) => H - 28 - (v / maxVal) * (H - 56);

  const modalCats = categories.filter((c) => c.type === txType);

  return (
    <AppShell ctx={ctx} pageId="finance" onLogout={onLogout}>
      <div className="page-header">
        <div>
          <h1>Keuangan</h1>
          <p>Kas kelas TI24D: pemasukan, pengeluaran, dan laporan.</p>
        </div>
        <div className="flex">
          {canC && (
            <>
              <button
                className="btn btn-primary"
                id="add-in"
                onClick={() => openTxForm('pemasukan')}
              >
                <i className="bi bi-plus-lg" /> Pemasukan
              </button>
              <button
                className="btn btn-secondary"
                id="add-out"
                onClick={() => openTxForm('pengeluaran')}
              >
                <i className="bi bi-dash-lg" /> Pengeluaran
              </button>
            </>
          )}
        </div>
      </div>

      <div className="tabs">
        <Link className="tab active" to="/finance">
          <i className="bi bi-cash-stack" /> Transaksi
        </Link>
        <Link className="tab" to="/inventory">
          <i className="bi bi-box-seam" /> Inventaris
        </Link>
      </div>

      <section className="grid grid-3 stats" id="fin-stats">
        <div className="card stat-card">
          <div className="ic" style={{ background: '#E3F3E8', color: '#2D7547' }}>
            <i className="bi bi-wallet2" />
          </div>
          <div>
            <div className="val">{fmtRupiah(summary.balance)}</div>
            <div className="lbl">Total Saldo Kas</div>
          </div>
        </div>

        <div className="card stat-card">
          <div className="ic" style={{ background: '#E3F3E8', color: '#2D7547' }}>
            <i className="bi bi-arrow-down-circle-fill" />
          </div>
          <div>
            <div className="val">{fmtRupiah(summary.total_income)}</div>
            <div className="lbl">Total Pemasukan</div>
          </div>
        </div>

        <div className="card stat-card">
          <div className="ic" style={{ background: '#FBE4E0', color: '#A52E22' }}>
            <i className="bi bi-arrow-up-circle-fill" />
          </div>
          <div>
            <div className="val">{fmtRupiah(summary.total_expense)}</div>
            <div className="lbl">Total Pengeluaran</div>
          </div>
        </div>
      </section>

      <section className="grid grid-2 mt">
        <div className="card">
          <div className="card-title">
            <i className="bi bi-bar-chart-fill" /> Pemasukan & Pengeluaran (6 bulan terakhir)
          </div>
          <div id="chart">
            {!pts.length ? (
              <div className="empty small">
                <i className="bi bi-bar-chart" />
                Belum ada transaksi untuk ditampilkan.
              </div>
            ) : (
              <>
                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  width="100%"
                  role="img"
                  aria-label="Grafik pemasukan dan pengeluaran"
                >
                  <line x1={pad} y1={H - 28} x2={W - pad} y2={H - 28} stroke="#E9D9C2" />
                  {pts.map((p, i) => {
                    const cx = pad + step * i + step / 2;
                    return (
                      <g key={p.label}>
                        <rect
                          x={cx - bw - 2}
                          y={yPos(p.inc)}
                          width={bw}
                          height={H - 28 - yPos(p.inc)}
                          rx="4"
                          fill="#3E9B5A"
                        >
                          <title>
                            Pemasukan {p.label}: {fmtRupiah(p.inc)}
                          </title>
                        </rect>
                        <rect
                          x={cx + 2}
                          y={yPos(p.exp)}
                          width={bw}
                          height={H - 28 - yPos(p.exp)}
                          rx="4"
                          fill="#C96645"
                        >
                          <title>
                            Pengeluaran {p.label}: {fmtRupiah(p.exp)}
                          </title>
                        </rect>
                        <text
                          x={cx}
                          y={H - 10}
                          textAnchor="middle"
                          fontSize="11"
                          fill="#8A7466"
                        >
                          {p.label}
                        </text>
                      </g>
                    );
                  })}
                  <text x={pad} y={14} fontSize="11" fill="#8A7466">
                    Maks {fmtRupiah(maxVal)}
                  </text>
                </svg>
                <div className="legend">
                  <span>
                    <i style={{ background: '#3E9B5A' }} /> Pemasukan
                  </span>
                  <span>
                    <i style={{ background: '#C96645' }} /> Pengeluaran
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <i className="bi bi-funnel-fill" /> Filter & Laporan
          </div>
          <div className="form-grid">
            <div className="form-group">
              <label>Jenis</label>
              <select
                className="select"
                id="f-type"
                value={fType}
                onChange={(e) => setFType(e.target.value)}
              >
                <option value="">Semua</option>
                <option value="pemasukan">Pemasukan</option>
                <option value="pengeluaran">Pengeluaran</option>
              </select>
            </div>
            <div className="form-group">
              <label>Kategori</label>
              <select
                className="select"
                id="f-cat"
                value={fCat}
                onChange={(e) => setFCat(e.target.value)}
              >
                <option value="">Semua</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.type})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Dari tanggal</label>
              <input
                className="input"
                type="date"
                id="f-from"
                value={fFrom}
                onChange={(e) => setFFrom(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Sampai tanggal</label>
              <input
                className="input"
                type="date"
                id="f-to"
                value={fTo}
                onChange={(e) => setFTo(e.target.value)}
              />
            </div>
            <div className="form-group full">
              <label>Cari keterangan</label>
              <input
                className="input"
                id="f-q"
                placeholder="Cari keterangan..."
                value={fQ}
                onChange={(e) => setFQ(e.target.value)}
              />
            </div>
          </div>

          <div className="flex mt" style={{ flexWrap: 'wrap' }}>
            <button
              className="btn btn-secondary btn-sm"
              id="f-reset"
              onClick={() => {
                setFType('');
                setFCat('');
                setFFrom('');
                setFTo('');
                setFQ('');
              }}
            >
              Reset
            </button>
            <span style={{ flex: 1 }} />
            {canC && (
              <button
                className="btn btn-ghost btn-sm"
                id="cats"
                onClick={() => setCatModalOpen(true)}
              >
                <i className="bi bi-tags" /> Kategori
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="card mt">
        <div className="card-title">
          <i className="bi bi-receipt" /> Riwayat Transaksi
        </div>
        <div id="tx-list">
          {loading ? (
            <div className="loading">
              <span className="spinner" />
            </div>
          ) : !rows.length ? (
            <div className="empty">
              <i className="bi bi-receipt" />
              Belum ada transaksi.
            </div>
          ) : (
            <>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Jenis</th>
                      <th>Kategori</th>
                      <th>Keterangan</th>
                      <th className="num">Jumlah</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((t) => (
                      <tr key={t.id}>
                        <td>{fmtDate(t.trx_date)}</td>
                        <td>
                          <span
                            className={`badge ${
                              t.type === 'pemasukan' ? 'ok' : 'danger'
                            }`}
                          >
                            {t.type}
                          </span>
                        </td>
                        <td>{t.finance_categories?.name || '-'}</td>
                        <td>{t.description || '-'}</td>
                        <td
                          className="num"
                          style={{
                            color: t.type === 'pemasukan' ? '#2D7547' : '#A52E22',
                            fontWeight: 600
                          }}
                        >
                          {t.type === 'pemasukan' ? '+' : '−'}
                          {fmtRupiah(t.amount)}
                        </td>
                        <td>
                          <div className="actions">
                            {canU && (
                              <button
                                className="btn btn-ghost btn-icon"
                                title="Ubah"
                                onClick={() => openTxForm(t.type, t)}
                              >
                                <i className="bi bi-pencil" />
                              </button>
                            )}
                            {canD && (
                              <button
                                className="btn btn-danger btn-icon"
                                title="Hapus"
                                onClick={() => handleDeleteTx(t)}
                              >
                                <i className="bi bi-trash" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="small muted mt">
                Menampilkan {rows.length} transaksi (maks. 500 terbaru sesuai filter).
              </p>
            </>
          )}
        </div>
      </div>

      {/* Modal Tambah / Ubah Transaksi */}
      <Modal
        isOpen={txModalOpen}
        title={`${editingTx ? 'Ubah' : 'Tambah'} ${
          txType === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'
        }`}
        onClose={() => setTxModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setTxModalOpen(false)}
            >
              Batal
            </button>
            <button
              type="submit"
              form="tx-form"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Menyimpan...' : editingTx ? 'Simpan Perubahan' : 'Simpan'}
            </button>
          </>
        }
      >
        <form id="tx-form" className="form-grid" onSubmit={handleSaveTx}>
          <div className="form-group">
            <label>Jumlah (Rp)</label>
            <input
              className="input"
              type="number"
              required
              min={1}
              step={1}
              value={txForm.amount}
              onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Tanggal</label>
            <input
              className="input"
              type="date"
              required
              value={txForm.trx_date}
              onChange={(e) => setTxForm({ ...txForm, trx_date: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label>Kategori</label>
            <select
              className="select"
              required
              value={txForm.category_id}
              onChange={(e) => setTxForm({ ...txForm, category_id: e.target.value })}
            >
              {modalCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group full">
            <label>Keterangan</label>
            <textarea
              className="textarea"
              maxLength={300}
              value={txForm.description}
              onChange={(e) => setTxForm({ ...txForm, description: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      {/* Modal Kategori Transaksi */}
      <Modal
        isOpen={catModalOpen}
        title="Kategori Transaksi"
        onClose={() => setCatModalOpen(false)}
        footer={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCatModalOpen(false)}
          >
            Selesai
          </button>
        }
      >
        <form
          className="flex mb"
          style={{ flexWrap: 'wrap' }}
          onSubmit={handleAddCategory}
        >
          <input
            className="input"
            placeholder="Nama kategori"
            maxLength={60}
            style={{ flex: 1, minWidth: 160 }}
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
          />
          <select
            className="select"
            style={{ width: 'auto' }}
            value={newCatType}
            onChange={(e) => setNewCatType(e.target.value)}
          >
            <option value="pemasukan">Pemasukan</option>
            <option value="pengeluaran">Pengeluaran</option>
          </select>
          <button className="btn btn-primary" type="submit">
            Tambah
          </button>
        </form>

        <div className="table-wrap">
          <table className="table">
            <tbody>
              {categories.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>
                    <span
                      className={`badge ${c.type === 'pemasukan' ? 'ok' : 'danger'}`}
                    >
                      {c.type}
                    </span>
                  </td>
                  <td className="right">
                    <button
                      className="btn btn-danger btn-icon"
                      onClick={() => handleDeleteCategory(c.id)}
                    >
                      <i className="bi bi-trash" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Modal>
    </AppShell>
  );
}
