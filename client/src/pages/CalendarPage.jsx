import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import Modal from '../components/Modal.jsx';
import { DAYS, can, fmtDateTime } from '../utils/synora.js';

const LEVELS = {
  kelas: 'Kelas',
  prodi: 'Prodi',
  fakultas: 'Fakultas',
  universitas: 'Universitas'
};

const LEVEL_ICON = {
  kelas: 'bi-people-fill',
  prodi: 'bi-diagram-3-fill',
  fakultas: 'bi-bank2',
  universitas: 'bi-building-fill'
};

const CATS = {
  kuliah: 'Jadwal Kuliah',
  uts: 'UTS',
  uas: 'UAS',
  tugas: 'Deadline Tugas',
  presentasi: 'Presentasi',
  kelas: 'Kegiatan Kelas',
  kampus: 'Kegiatan Kampus',
  penting: 'Agenda Penting'
};

const COLOR = {
  kuliah: '#5B8DEF',
  uts: '#C96645',
  uas: '#9A3B2A',
  tugas: '#E98532',
  presentasi: '#8B5FBF',
  kelas: '#3E8E5A',
  kampus: '#2A9CA8',
  penting: '#D6475F'
};

function toISODate(d) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toLocalInput(d) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(
    dt.getHours()
  )}:${pad(dt.getMinutes())}`;
}

function fmtTime(d) {
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '-';
  return dt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export default function CalendarPage({ ctx, onLogout, onToast }) {
  const { role } = ctx;
  const canWrite = can(role, 'calendar', 'c');

  const [view, setView] = useState('month');
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d;
  });
  const [weekAnchor, setWeekAnchor] = useState(() => new Date());
  const [levelFilter, setLevelFilter] = useState('');
  const [selectedDay, setSelectedDay] = useState(null);

  const [events, setEvents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Detail modal
  const [detailEv, setDetailEv] = useState(null);

  // Form modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingEv, setEditingEv] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    level: 'kelas',
    title: '',
    category: 'kelas',
    course_id: '',
    start_at: '',
    end_at: '',
    location: '',
    remind_minutes: '60',
    all_day: false,
    description: ''
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [evData, cData] = await Promise.all([api.events(), api.courses()]);
      setEvents(evData);
      setCourses(cData);
    } catch (err) {
      setError(err.message || 'Gagal memuat kalender akademik.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Kalender Akademik — SYNORA';
    loadData();
  }, [loadData]);

  const visibleEvents = useMemo(() => {
    if (!levelFilter) return events;
    return events.filter((ev) => (ev.level || 'kelas') === levelFilter);
  }, [events, levelFilter]);

  const onDay = useCallback(
    (dayStr) =>
      visibleEvents.filter((ev) => {
        const st = toISODate(ev.start_at);
        const en = toISODate(ev.end_at || ev.start_at);
        return dayStr >= st && dayStr <= en;
      }),
    [visibleEvents]
  );

  const monthCells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1 - offset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursor]);

  const weekCells = useMemo(() => {
    const start = new Date(weekAnchor);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [weekAnchor]);

  const titleText = useMemo(() => {
    if (view === 'month') {
      return cursor.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    }
    const s = weekCells[0];
    const e = weekCells[6];
    return `${s.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short'
    })} – ${e.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    })}`;
  }, [view, cursor, weekCells]);

  const agendaList = useMemo(() => {
    if (selectedDay) {
      return onDay(selectedDay);
    }
    const now = new Date();
    return visibleEvents.filter((ev) => new Date(ev.start_at) >= now).slice(0, 8);
  }, [selectedDay, onDay, visibleEvents]);

  const agendaTitle = useMemo(() => {
    if (!selectedDay) return 'Agenda Terdekat';
    const d = new Date(`${selectedDay}T00:00:00`);
    return d.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });
  }, [selectedDay]);

  function stepPeriod(dir) {
    if (view === 'month') {
      setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + dir, 1));
    } else {
      setWeekAnchor((prev) => {
        const d = new Date(prev);
        d.setDate(d.getDate() + dir * 7);
        return d;
      });
    }
  }

  function goToday() {
    const now = new Date();
    setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
    setWeekAnchor(now);
    setSelectedDay(toISODate(now));
  }

  function openForm(existing = null, day = null) {
    setEditingEv(existing);
    if (existing) {
      setForm({
        level: existing.level || 'kelas',
        title: existing.title || '',
        category: existing.category || 'kelas',
        course_id: existing.course_id || '',
        start_at: toLocalInput(existing.start_at),
        end_at: existing.end_at ? toLocalInput(existing.end_at) : '',
        location: existing.location || '',
        remind_minutes:
          existing.remind_minutes !== null && existing.remind_minutes !== undefined
            ? String(existing.remind_minutes)
            : '',
        all_day: Boolean(existing.all_day),
        description: existing.description || ''
      });
    } else {
      const baseDay = day || toISODate(new Date());
      setForm({
        level: 'kelas',
        title: '',
        category: 'kelas',
        course_id: '',
        start_at: `${baseDay}T08:00`,
        end_at: '',
        location: '',
        remind_minutes: '60',
        all_day: false,
        description: ''
      });
    }
    setFormOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.title.trim()) {
      onToast('Judul agenda wajib diisi.', 'warn');
      return;
    }
    if (!form.start_at) {
      onToast('Waktu mulai wajib diisi.', 'warn');
      return;
    }
    if (form.end_at && form.end_at < form.start_at) {
      onToast('Waktu selesai harus setelah waktu mulai.', 'warn');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        level: form.level,
        title: form.title.trim(),
        category: form.category,
        course_id: form.course_id || null,
        start_at: new Date(form.start_at).toISOString(),
        end_at: form.end_at ? new Date(form.end_at).toISOString() : null,
        location: form.location.trim(),
        remind_minutes: form.remind_minutes === '' ? null : Number(form.remind_minutes),
        all_day: Boolean(form.all_day),
        description: form.description.trim()
      };

      if (editingEv) {
        await api.updateEvent(editingEv.id, payload);
        onToast('Agenda diperbarui.', 'ok');
      } else {
        await api.createEvent(payload);
        onToast('Agenda ditambahkan.', 'ok');
      }
      setFormOpen(false);
      loadData();
    } catch (err) {
      onToast(err.message, 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(ev) {
    if (!window.confirm(`Hapus agenda "${ev.title}"?`)) return;
    try {
      await api.deleteEvent(ev.id);
      onToast('Agenda dihapus.', 'ok');
      setDetailEv(null);
      loadData();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  const todayStr = toISODate(new Date());

  return (
    <AppShell ctx={ctx} pageId="calendar" onLogout={onLogout}>
      <div className="page-header">
        <div>
          <h1>Kalender Akademik</h1>
          <p>Jadwal kuliah, ujian, deadline, dan kegiatan.</p>
        </div>
        {canWrite && (
          <button className="btn btn-primary" id="add" onClick={() => openForm(null, selectedDay)}>
            <i className="bi bi-plus-lg" /> Tambah Agenda
          </button>
        )}
      </div>

      <div className="cal-layout">
        <div className="card">
          <div className="cal-head">
            <div className="flex">
              <button
                className="btn btn-secondary btn-icon"
                id="prev"
                aria-label="Sebelumnya"
                onClick={() => stepPeriod(-1)}
              >
                <i className="bi bi-chevron-left" />
              </button>
              <h3 id="title">{titleText}</h3>
              <button
                className="btn btn-secondary btn-icon"
                id="next"
                aria-label="Berikutnya"
                onClick={() => stepPeriod(1)}
              >
                <i className="bi bi-chevron-right" />
              </button>
              <button className="btn btn-ghost btn-sm" id="today" onClick={goToday}>
                Hari ini
              </button>
            </div>
            <div className="tabs" style={{ margin: 0 }}>
              <button
                type="button"
                className={`tab ${view === 'month' ? 'active' : ''}`}
                onClick={() => setView('month')}
              >
                Bulanan
              </button>
              <button
                type="button"
                className={`tab ${view === 'week' ? 'active' : ''}`}
                onClick={() => setView('week')}
              >
                Mingguan
              </button>
            </div>
          </div>

          <div className="toolbar wrap" style={{ margin: '.5rem 0' }}>
            <span className="muted small">Tingkat agenda:</span>
            <select
              className="select"
              id="lvl"
              style={{ maxWidth: 220 }}
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
            >
              <option value="">Semua tingkat</option>
              {Object.entries(LEVELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <span className="muted small">Agenda tingkat atas tampil ke bawah.</span>
          </div>

          <div id="cal">
            {loading ? (
              <div className="loading">
                <span className="spinner" />
                <span>Memuat...</span>
              </div>
            ) : error ? (
              <div className="empty">
                <i className="bi bi-exclamation-triangle" />
                <p>{error}</p>
                <button className="btn btn-primary btn-sm mt" onClick={loadData}>
                  Coba Lagi
                </button>
              </div>
            ) : view === 'month' ? (
              <div className="cal-grid">
                {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => (
                  <div className="cal-dow" key={d}>
                    {d}
                  </div>
                ))}
                {monthCells.map((d) => {
                  const key = toISODate(d);
                  const evs = onDay(key);
                  return (
                    <div
                      key={key}
                      className={`cal-cell ${d.getMonth() !== cursor.getMonth() ? 'other' : ''} ${
                        key === todayStr ? 'today' : ''
                      }`}
                      data-day={key}
                      onClick={() => setSelectedDay(key)}
                    >
                      <span className="d">{d.getDate()}</span>
                      {evs.slice(0, 2).map((ev) => (
                        <span
                          key={ev.id}
                          className="ev-chip"
                          style={{ background: COLOR[ev.category] || COLOR.kelas }}
                          title={ev.title}
                        >
                          {ev.title}
                        </span>
                      ))}
                      {evs.length > 2 && <div className="cal-more">+{evs.length - 2} lagi</div>}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="week-grid">
                {weekCells.map((d, i) => {
                  const key = toISODate(d);
                  const evs = onDay(key);
                  return (
                    <div
                      key={key}
                      className={`week-col ${key === todayStr ? 'today' : ''}`}
                    >
                      <h5>
                        {DAYS[i + 1]}
                        <br />
                        {d.getDate()}
                      </h5>
                      {evs.length ? (
                        evs.map((ev) => (
                          <div
                            key={ev.id}
                            className="week-ev"
                            style={{ background: COLOR[ev.category] || COLOR.kelas }}
                            onClick={() => setDetailEv(ev)}
                          >
                            <b>{ev.all_day ? 'Seharian' : fmtTime(ev.start_at)}</b>
                            {ev.title}
                          </div>
                        ))
                      ) : (
                        <span className="muted small">–</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="legend">
            {Object.entries(CATS).map(([k, v]) => (
              <span key={k}>
                <i style={{ background: COLOR[k] }} />
                {v}
              </span>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <i className="bi bi-list-check" /> <span id="agenda-title">{agendaTitle}</span>
          </div>
          <div id="agenda">
            {selectedDay && (
              <button
                className="btn btn-ghost btn-sm mb"
                id="clear-sel"
                onClick={() => setSelectedDay(null)}
              >
                <i className="bi bi-x" /> Tampilkan agenda terdekat
              </button>
            )}

            {agendaList.length ? (
              agendaList.map((ev) => {
                const d = new Date(ev.start_at);
                const catColor = COLOR[ev.category] || COLOR.kelas;
                const lvl = ev.level || 'kelas';
                return (
                  <div
                    key={ev.id}
                    className="event-item"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setDetailEv(ev)}
                  >
                    <div className="event-date" style={{ background: `${catColor}22` }}>
                      <b>{d.getDate()}</b>
                      <span>{d.toLocaleDateString('id-ID', { month: 'short' })}</span>
                    </div>
                    <div>
                      <strong>{ev.title}</strong>
                      <small>
                        <span
                          className="badge"
                          style={{ background: `${catColor}22`, color: catColor }}
                        >
                          {CATS[ev.category] || ev.category}
                        </span>{' '}
                        <span className="badge">
                          <i className={`bi ${LEVEL_ICON[lvl] || 'bi-people-fill'}`} />{' '}
                          {LEVELS[lvl] || lvl}
                        </span>{' '}
                        {ev.all_day ? 'Seharian' : fmtTime(ev.start_at)}
                      </small>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="empty small">
                <i className="bi bi-calendar-x" />
                Tidak ada agenda.
              </div>
            )}

            {canWrite && selectedDay && (
              <button
                className="btn btn-secondary btn-sm mt"
                id="add-day"
                onClick={() => openForm(null, selectedDay)}
              >
                <i className="bi bi-plus-lg" /> Tambah di tanggal ini
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modal Detail Agenda */}
      <Modal
        isOpen={Boolean(detailEv)}
        title={detailEv?.title || ''}
        size="sm"
        onClose={() => setDetailEv(null)}
        footer={
          <>
            {canWrite && detailEv && (
              <>
                <button
                  type="button"
                  className="btn btn-danger"
                  id="e-del"
                  onClick={() => handleDelete(detailEv)}
                >
                  <i className="bi bi-trash" /> Hapus
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  id="e-edit"
                  onClick={() => {
                    const ev = detailEv;
                    setDetailEv(null);
                    openForm(ev);
                  }}
                >
                  <i className="bi bi-pencil" /> Ubah
                </button>
              </>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setDetailEv(null)}
            >
              Tutup
            </button>
          </>
        }
      >
        {detailEv && (
          <>
            <span
              className="badge"
              style={{
                background: `${COLOR[detailEv.category] || COLOR.kelas}22`,
                color: COLOR[detailEv.category] || COLOR.kelas
              }}
            >
              {CATS[detailEv.category] || detailEv.category}
            </span>
            <dl className="kv mt">
              <dt>Tingkat</dt>
              <dd>
                <i className={`bi ${LEVEL_ICON[detailEv.level || 'kelas']}`} />{' '}
                {LEVELS[detailEv.level || 'kelas']}
              </dd>
              <dt>Mulai</dt>
              <dd>
                {detailEv.all_day
                  ? new Date(detailEv.start_at).toLocaleDateString('id-ID', { dateStyle: 'long' })
                  : fmtDateTime(detailEv.start_at)}
              </dd>
              {detailEv.end_at && (
                <>
                  <dt>Selesai</dt>
                  <dd>
                    {detailEv.all_day
                      ? new Date(detailEv.end_at).toLocaleDateString('id-ID', {
                          dateStyle: 'long'
                        })
                      : fmtDateTime(detailEv.end_at)}
                  </dd>
                </>
              )}
              <dt>Lokasi</dt>
              <dd>{detailEv.location || '-'}</dd>
              <dt>Pengingat</dt>
              <dd>
                {detailEv.remind_minutes != null
                  ? `${detailEv.remind_minutes} menit sebelumnya`
                  : 'Tidak ada'}
              </dd>
            </dl>
            {detailEv.description && (
              <p className="mt" style={{ whiteSpace: 'pre-wrap' }}>
                {detailEv.description}
              </p>
            )}
          </>
        )}
      </Modal>

      {/* Modal Tambah / Ubah Agenda */}
      <Modal
        isOpen={formOpen}
        title={editingEv ? 'Ubah Agenda' : 'Tambah Agenda'}
        size="lg"
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setFormOpen(false)}
            >
              Batal
            </button>
            <button
              type="submit"
              form="cal-form"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </>
        }
      >
        <form id="cal-form" className="form-grid" onSubmit={handleSave}>
          {!editingEv && (
            <div className="form-group full">
              <label>Tingkat agenda</label>
              <select
                className="select"
                value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value })}
              >
                {Object.entries(LEVELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group full">
            <label>Judul agenda</label>
            <input
              className="input"
              required
              maxLength={200}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Kategori</label>
            <select
              className="select"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {Object.entries(CATS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Mata kuliah (opsional)</label>
            <select
              className="select"
              value={form.course_id}
              onChange={(e) => setForm({ ...form, course_id: e.target.value })}
            >
              <option value="">—</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Mulai</label>
            <input
              className="input"
              type="datetime-local"
              required
              value={form.start_at}
              onChange={(e) => setForm({ ...form, start_at: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Selesai (opsional)</label>
            <input
              className="input"
              type="datetime-local"
              value={form.end_at}
              onChange={(e) => setForm({ ...form, end_at: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Lokasi</label>
            <input
              className="input"
              maxLength={120}
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Pengingat (menit sebelum)</label>
            <input
              className="input"
              type="number"
              min={0}
              step={5}
              value={form.remind_minutes}
              onChange={(e) => setForm({ ...form, remind_minutes: e.target.value })}
            />
          </div>

          <div className="form-group full">
            <label className="check">
              <input
                type="checkbox"
                checked={form.all_day}
                onChange={(e) => setForm({ ...form, all_day: e.target.checked })}
              />{' '}
              Agenda seharian
            </label>
          </div>

          <div className="form-group full">
            <label>Deskripsi</label>
            <textarea
              className="textarea"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
