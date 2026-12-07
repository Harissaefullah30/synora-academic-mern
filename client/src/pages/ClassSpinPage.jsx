import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import Modal from '../components/Modal.jsx';
import { fmtDateTime } from '../utils/synora.js';

const GROUP_COLORS = [
  '#E9593C',
  '#3E9B5A',
  '#3C7DB8',
  '#E98532',
  '#8B5FBF',
  '#E4B23B',
  '#2A9CA8',
  '#D6475F',
  '#6B7A2F',
  '#7D5A44'
];

function randInt(n) {
  const max = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= max);
  return buf[0] % n;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function splitGroups(people, g) {
  const sh = shuffle(people);
  const base = Math.floor(sh.length / g);
  const extra = sh.length % g;
  const out = [];
  let idx = 0;
  for (let k = 0; k < g; k++) {
    const size = base + (k < extra ? 1 : 0);
    out.push(sh.slice(idx, idx + size));
    idx += size;
  }
  return out;
}

const splitSizes = (n, g) =>
  Array.from({ length: g }, (_, k) => Math.floor(n / g) + (k < n % g ? 1 : 0));

export default function ClassSpinPage({ ctx, onLogout, onToast }) {
  const [students, setStudents] = useState([]);
  const [excluded, setExcluded] = useState(() => new Set());
  const [mode, setMode] = useState('groups');
  const [numGroups, setNumGroups] = useState(2);
  const [perGroup, setPerGroup] = useState(2);

  const [spinning, setSpinning] = useState(false);
  const [wheelRot, setWheelRot] = useState(0);
  const [shufflePreview, setShufflePreview] = useState('');
  const [result, setResult] = useState(null);
  const [saved, setSaved] = useState(false);

  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewItem, setViewItem] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sData, hData] = await Promise.all([api.spinStudents(), api.spinHistory()]);
      setStudents(sData);
      setHistory(hData);
      setNumGroups((prev) => Math.max(1, Math.min(prev, Math.max(1, sData.length))));
    } catch (err) {
      onToast(err.message || 'Gagal memuat data Class Spin.', 'err');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    document.title = 'Class Spin — SYNORA';
    loadAll();
  }, [loadAll]);

  const activeStudents = useMemo(
    () => students.filter((s) => !excluded.has(s.id)),
    [students, excluded]
  );

  const effectiveGroups = useMemo(() => {
    const nn = activeStudents.length;
    if (!nn) return 1;
    if (mode === 'size') {
      const p = Math.max(1, Number(perGroup) || 1);
      return Math.max(1, Math.ceil(nn / p));
    }
    return Math.max(1, Math.min(numGroups, nn));
  }, [activeStudents.length, mode, perGroup, numGroups]);

  const sizesPreview = useMemo(() => {
    if (!activeStudents.length) return [];
    return splitSizes(activeStudents.length, effectiveGroups);
  }, [activeStudents.length, effectiveGroups]);

  async function handleRunSpin() {
    if (spinning) return;
    if (activeStudents.length < 2) {
      return onToast('Minimal 2 anggota untuk dibagi.', 'warn');
    }
    if (effectiveGroups > activeStudents.length) {
      return onToast('Jumlah kelompok melebihi jumlah anggota.', 'warn');
    }
    if (result && !saved && !window.confirm('Hasil sebelumnya belum disimpan. Acak ulang?')) {
      return;
    }

    setSpinning(true);
    setWheelRot((prev) => prev + 1080 + randInt(360));
    const tick = setInterval(() => {
      setShufflePreview(
        shuffle(activeStudents)
          .slice(0, 3)
          .map((p) => p.full_name)
          .join(' • ')
      );
    }, 90);

    await new Promise((r) => setTimeout(r, 1800));
    clearInterval(tick);
    setShufflePreview('');

    const groups = splitGroups(activeStudents, effectiveGroups);
    setResult({ groups, total: activeStudents.length, at: new Date() });
    setSaved(false);
    setSpinning(false);
  }

  async function handleSaveResult() {
    if (!result || saved) return;
    const defaultTitle = `Pembagian ${new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    })}`;
    const title = window.prompt('Judul pembagian kelompok:', defaultTitle);
    if (title === null) return;

    try {
      await api.saveSpinHistory({
        title: title.trim() || defaultTitle,
        total_students: result.total,
        num_groups: result.groups.length,
        groups: result.groups.map((g, i) => ({
          group_no: i + 1,
          name: `Kelompok ${i + 1}`,
          members: g.map((s) => ({ id: s.id, nim: s.nim, full_name: s.full_name }))
        }))
      });
      setSaved(true);
      onToast('Hasil pembagian disimpan.', 'ok');
      const hData = await api.spinHistory();
      setHistory(hData);
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  async function handleCopy() {
    if (!result) return;
    const text = result.groups
      .map(
        (g, i) =>
          `Kelompok ${i + 1} (${g.length} anggota)\n${g
            .map((s, k) => `${k + 1}. ${s.full_name}`)
            .join('\n')}`
      )
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      onToast('Hasil disalin ke clipboard.', 'ok');
    } catch {
      onToast('Gagal menyalin ke clipboard.', 'warn');
    }
  }

  async function handleDeleteHistory(h) {
    if (!window.confirm(`Hapus riwayat "${h.title}"?`)) return;
    try {
      await api.deleteSpinHistory(h.id);
      onToast('Riwayat dihapus.', 'ok');
      setHistory((prev) => prev.filter((x) => x.id !== h.id));
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  return (
    <AppShell ctx={ctx} pageId="class-spin" onLogout={onLogout}>
      <div className="page-header">
        <div>
          <h1>Class Spin</h1>
          <p>Ayo bagi kelompok secara acak!</p>
        </div>
      </div>

      <div className="spin-layout">
        <div className="card" id="ctl">
          {loading ? (
            <div className="loading">
              <span className="spinner" />
            </div>
          ) : (
            <>
              <div className="wheel-wrap">
                <div className="wheel-pointer" />
                <div
                  className="wheel"
                  id="wheel"
                  style={{ transform: `rotate(${wheelRot}deg)` }}
                />
                <div className="wheel-center">
                  <i className="bi bi-shuffle" />
                </div>
              </div>

              <div className="tabs" style={{ display: 'flex' }}>
                <button
                  type="button"
                  className={`tab ${mode === 'groups' ? 'active' : ''}`}
                  onClick={() => setMode('groups')}
                >
                  Jumlah Kelompok
                </button>
                <button
                  type="button"
                  className={`tab ${mode === 'size' ? 'active' : ''}`}
                  onClick={() => {
                    setPerGroup(
                      Math.max(1, Math.round(activeStudents.length / Math.max(1, numGroups)))
                    );
                    setMode('size');
                  }}
                >
                  Anggota / Kelompok
                </button>
              </div>

              <div className="form-group mb">
                {mode === 'groups' ? (
                  <>
                    <label>Jumlah Kelompok</label>
                    <div className="stepper">
                      <button
                        type="button"
                        aria-label="Kurangi"
                        onClick={() => setNumGroups((v) => Math.max(1, v - 1))}
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={activeStudents.length || 1}
                        value={effectiveGroups}
                        onChange={(e) =>
                          setNumGroups(
                            Math.max(
                              1,
                              Math.min(activeStudents.length || 1, Number(e.target.value) || 1)
                            )
                          )
                        }
                      />
                      <button
                        type="button"
                        aria-label="Tambah"
                        onClick={() =>
                          setNumGroups((v) =>
                            Math.min(Math.max(1, activeStudents.length), v + 1)
                          )
                        }
                      >
                        +
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <label>Jumlah Anggota / Kelompok</label>
                    <div className="stepper">
                      <button
                        type="button"
                        aria-label="Kurangi"
                        onClick={() => setPerGroup((v) => Math.max(1, v - 1))}
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={activeStudents.length || 1}
                        value={perGroup}
                        onChange={(e) =>
                          setPerGroup(
                            Math.max(
                              1,
                              Math.min(activeStudents.length || 1, Number(e.target.value) || 1)
                            )
                          )
                        }
                      />
                      <button
                        type="button"
                        aria-label="Tambah"
                        onClick={() =>
                          setPerGroup((v) => Math.min(activeStudents.length || 1, v + 1))
                        }
                      >
                        +
                      </button>
                    </div>
                  </>
                )}
                <span className="help">
                  {activeStudents.length
                    ? `${activeStudents.length} orang → ${effectiveGroups} kelompok: ${sizesPreview.join(
                        ' / '
                      )} anggota`
                    : 'Belum ada anggota yang ikut.'}
                </span>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-block"
                id="go"
                disabled={activeStudents.length < 2 || spinning}
                onClick={handleRunSpin}
              >
                Mulai Acak <i className="bi bi-dice-5-fill" />
              </button>

              <div className="divider" />
              <div className="flex-between">
                <strong>
                  Anggota Kelas ({activeStudents.length} dari {students.length} ikut)
                </strong>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setExcluded(new Set())}
                >
                  Pilih semua
                </button>
              </div>
              <p className="small muted">
                Hilangkan centang untuk anggota yang tidak ikut (mis. sedang izin).
              </p>
              <div className="member-pick">
                {students.length ? (
                  students.map((s) => (
                    <label className="check" key={s.id}>
                      <input
                        type="checkbox"
                        checked={!excluded.has(s.id)}
                        onChange={(e) => {
                          setExcluded((prev) => {
                            const next = new Set(prev);
                            if (e.target.checked) next.delete(s.id);
                            else next.add(s.id);
                            return next;
                          });
                        }}
                      />{' '}
                      {s.full_name}
                    </label>
                  ))
                ) : (
                  <span className="muted">Belum ada anggota.</span>
                )}
              </div>
            </>
          )}
        </div>

        <div>
          <div className="card">
            <div className="flex-between mb">
              <div className="card-title" style={{ margin: 0 }}>
                <i className="bi bi-diagram-3-fill" /> Hasil Pembagian Kelompok
              </div>
              {result && (
                <span className="small muted">
                  {result.total} anggota · {result.groups.length} kelompok
                  {saved ? ' · tersimpan' : ''}
                </span>
              )}
            </div>

            {shufflePreview && <div className="shuffle-names">{shufflePreview}</div>}

            {!result ? (
              <div className="empty">
                <i className="bi bi-shuffle" />
                Atur jumlah kelompok lalu tekan "Mulai Acak".
              </div>
            ) : (
              <>
                <div className="group-cards">
                  {result.groups.map((g, i) => (
                    <div
                      className="group-card"
                      key={i}
                      style={{ animationDelay: `${i * 70}ms` }}
                    >
                      <header
                        style={{ background: GROUP_COLORS[i % GROUP_COLORS.length] }}
                      >
                        <span>Kelompok {i + 1}</span>
                        <span>{g.length} Anggota</span>
                      </header>
                      <ol>
                        {g.map((s) => (
                          <li key={s.id}>{s.full_name}</li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>

                <div className="toolbar mt">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleRunSpin}
                  >
                    <i className="bi bi-arrow-repeat" /> Acak Ulang
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={saved}
                    onClick={handleSaveResult}
                  >
                    <i className="bi bi-save" /> Simpan Hasil
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleCopy}
                  >
                    <i className="bi bi-clipboard" /> Salin
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="card mt">
            <div className="card-title">
              <i className="bi bi-clock-history" /> Riwayat Pembagian
            </div>
            {loading ? (
              <div className="loading">
                <span className="spinner" />
              </div>
            ) : !history.length ? (
              <div className="empty small">
                <i className="bi bi-clock-history" />
                Belum ada riwayat tersimpan.
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Judul</th>
                      <th>Waktu</th>
                      <th className="num">Anggota</th>
                      <th className="num">Kelompok</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h.id}>
                        <td>
                          <b>{h.title}</b>
                          <br />
                          <small className="muted">{h.profiles?.full_name || '-'}</small>
                        </td>
                        <td>{fmtDateTime(h.created_at)}</td>
                        <td className="num">{h.total_students}</td>
                        <td className="num">{h.num_groups}</td>
                        <td>
                          <div className="actions">
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => setViewItem(h)}
                            >
                              Lihat
                            </button>
                            <button
                              className="btn btn-danger btn-icon"
                              title="Hapus"
                              onClick={() => handleDeleteHistory(h)}
                            >
                              <i className="bi bi-trash" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Lihat Riwayat */}
      <Modal
        isOpen={Boolean(viewItem)}
        title={viewItem?.title || ''}
        size="lg"
        onClose={() => setViewItem(null)}
        footer={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setViewItem(null)}
          >
            Tutup
          </button>
        }
      >
        {viewItem && (
          <div className="group-cards">
            {(viewItem.groups || []).map((g, i) => (
              <div className="group-card" key={g.group_no}>
                <header style={{ background: GROUP_COLORS[i % GROUP_COLORS.length] }}>
                  <span>{g.name}</span>
                  <span>{g.members?.length || 0} Anggota</span>
                </header>
                <ol>
                  {(g.members || []).map((m, idx) => (
                    <li key={idx}>{m.full_name}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
