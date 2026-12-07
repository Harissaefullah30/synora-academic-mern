import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import Modal from '../components/Modal.jsx';
import { DAYS, can, fmtDate, hhmm } from '../utils/synora.js';

const EMPTY_COURSE = {
  code: '',
  name: '',
  sks: 2,
  semester: '',
  lecturer_id: '',
  room: '',
  description: '',
  assignment_info: ''
};

const EMPTY_LECTURER = {
  full_name: '',
  nip: '',
  email: '',
  phone: '',
  expertise: ''
};

export default function CoursesPage({ ctx, onLogout, onToast }) {
  const { role } = ctx;
  const canC = can(role, 'courses', 'c');
  const canU = can(role, 'courses', 'u');
  const canD = can(role, 'courses', 'd');
  const canAnn = can(role, 'announcements', 'c');

  const [tab, setTab] = useState('courses');
  const [courses, setCourses] = useState([]);
  const [lecturers, setLecturers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  // Course Form Modal
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [courseForm, setCourseForm] = useState(EMPTY_COURSE);
  const [saving, setSaving] = useState(false);

  // Lecturer Form Modal
  const [lectModalOpen, setLectModalOpen] = useState(false);
  const [editingLect, setEditingLect] = useState(null);
  const [lectForm, setLectForm] = useState(EMPTY_LECTURER);

  // Detail & Schedule Modals
  const [detailCourse, setDetailCourse] = useState(null);
  const [courseAnns, setCourseAnns] = useState([]);
  const [annModalOpen, setAnnModalOpen] = useState(false);
  const [annForm, setAnnForm] = useState({ title: '', body: '' });

  const [schCourse, setSchCourse] = useState(null);
  const [schForm, setSchForm] = useState({
    day_of_week: 1,
    room: '',
    start_time: '',
    end_time: ''
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cData, lData] = await Promise.all([api.courses(), api.lecturers()]);
      setCourses(cData);
      setLecturers(lData);
    } catch (err) {
      setError(err.message || 'Gagal memuat data mata kuliah.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Informasi Mata Kuliah — SYNORA';
    loadData();
  }, [loadData]);

  const filteredCourses = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter((c) => `${c.name} ${c.code}`.toLowerCase().includes(q));
  }, [courses, query]);

  /* ---- Course CRUD ---- */
  function openCourseForm(existing = null) {
    setEditingCourse(existing);
    setCourseForm(
      existing
        ? {
            code: existing.code || '',
            name: existing.name || '',
            sks: existing.sks ?? 2,
            semester: existing.semester || '',
            lecturer_id: existing.lecturer_id || '',
            room: existing.room || '',
            description: existing.description || '',
            assignment_info: existing.assignment_info || ''
          }
        : EMPTY_COURSE
    );
    setCourseModalOpen(true);
  }

  async function handleSaveCourse(e) {
    e.preventDefault();
    if (!courseForm.code.trim() || !courseForm.name.trim()) {
      onToast('Kode dan nama mata kuliah wajib diisi.', 'warn');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...courseForm, sks: Number(courseForm.sks) || 2 };
      if (editingCourse) {
        await api.updateCourse(editingCourse.id, payload);
        onToast('Mata kuliah diperbarui.', 'ok');
      } else {
        await api.createCourse(payload);
        onToast('Mata kuliah ditambahkan.', 'ok');
      }
      setCourseModalOpen(false);
      loadData();
    } catch (err) {
      onToast(err.message, 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCourse(c) {
    if (
      !window.confirm(
        `Hapus mata kuliah "${c.name}"? Jadwal dan absensi mata kuliah ini ikut terhapus.`
      )
    ) {
      return;
    }
    try {
      await api.deleteCourse(c.id);
      onToast('Mata kuliah dihapus.', 'ok');
      loadData();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  /* ---- Course Detail & Announcements ---- */
  async function openDetail(c) {
    setDetailCourse(c);
    try {
      const list = await api.announcements(c.id);
      setCourseAnns(list);
    } catch {
      setCourseAnns([]);
    }
  }

  async function handleCreateAnn(e) {
    e.preventDefault();
    if (!annForm.title.trim() || !annForm.body.trim()) {
      onToast('Judul dan isi pengumuman wajib diisi.', 'warn');
      return;
    }
    try {
      await api.createAnnouncement({
        title: annForm.title.trim(),
        body: annForm.body.trim(),
        course_id: detailCourse.id
      });
      onToast('Pengumuman dibuat.', 'ok');
      setAnnModalOpen(false);
      setAnnForm({ title: '', body: '' });
      openDetail(detailCourse);
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  async function handleDeleteAnn(annId) {
    if (!window.confirm('Hapus pengumuman ini?')) return;
    try {
      await api.deleteAnnouncement(annId);
      onToast('Pengumuman dihapus.', 'ok');
      openDetail(detailCourse);
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  /* ---- Schedule Manager ---- */
  function openScheduleManager(c) {
    setSchCourse(c);
    setSchForm({ day_of_week: 1, room: c.room || '', start_time: '', end_time: '' });
  }

  async function handleAddSchedule(e) {
    e.preventDefault();
    if (!schForm.start_time || !schForm.end_time) {
      onToast('Jam mulai dan selesai wajib diisi.', 'warn');
      return;
    }
    if (schForm.end_time <= schForm.start_time) {
      onToast('Jam selesai harus setelah jam mulai.', 'warn');
      return;
    }
    try {
      const updatedSchedules = await api.addSchedule(schCourse.id, schForm);
      setSchCourse((prev) => ({ ...prev, schedules: updatedSchedules }));
      setSchForm((prev) => ({ ...prev, start_time: '', end_time: '' }));
      onToast('Jadwal ditambahkan.', 'ok');
      loadData();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  async function handleDeleteSchedule(scheduleId) {
    try {
      await api.deleteSchedule(schCourse.id, scheduleId);
      setSchCourse((prev) => ({
        ...prev,
        schedules: prev.schedules.filter((s) => s.id !== scheduleId)
      }));
      onToast('Jadwal dihapus.', 'ok');
      loadData();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  /* ---- Lecturer CRUD ---- */
  function openLectForm(existing = null) {
    setEditingLect(existing);
    setLectForm(
      existing
        ? {
            full_name: existing.full_name || '',
            nip: existing.nip || '',
            email: existing.email || '',
            phone: existing.phone || '',
            expertise: existing.expertise || ''
          }
        : EMPTY_LECTURER
    );
    setLectModalOpen(true);
  }

  async function handleSaveLecturer(e) {
    e.preventDefault();
    if (!lectForm.full_name.trim()) {
      onToast('Nama dosen wajib diisi.', 'warn');
      return;
    }
    setSaving(true);
    try {
      if (editingLect) {
        await api.updateLecturer(editingLect.id, lectForm);
        onToast('Data dosen diperbarui.', 'ok');
      } else {
        await api.createLecturer(lectForm);
        onToast('Data dosen ditambahkan.', 'ok');
      }
      setLectModalOpen(false);
      loadData();
    } catch (err) {
      onToast(err.message, 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteLecturer(l) {
    if (!window.confirm(`Hapus data dosen "${l.full_name}"?`)) return;
    try {
      await api.deleteLecturer(l.id);
      onToast('Data dosen dihapus.', 'ok');
      loadData();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  return (
    <AppShell ctx={ctx} pageId="courses" onLogout={onLogout}>
      <div className="page-header">
        <div>
          <h1>Informasi Mata Kuliah</h1>
          <p>Mata kuliah, jadwal, tugas, dan kontak dosen TI24D.</p>
        </div>
        <div className="flex">
          {canC && (
            <button
              className="btn btn-primary"
              id="add"
              onClick={() => (tab === 'courses' ? openCourseForm() : openLectForm())}
            >
              <i className="bi bi-plus-lg" />{' '}
              {tab === 'courses' ? 'Tambah Mata Kuliah' : 'Tambah Dosen'}
            </button>
          )}
        </div>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab ${tab === 'courses' ? 'active' : ''}`}
          onClick={() => setTab('courses')}
        >
          <i className="bi bi-journal-bookmark" /> Mata Kuliah
        </button>
        <button
          type="button"
          className={`tab ${tab === 'lecturers' ? 'active' : ''}`}
          onClick={() => setTab('lecturers')}
        >
          <i className="bi bi-person-lines-fill" /> Kontak Dosen
        </button>
      </div>

      <div id="tab-body">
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
        ) : tab === 'courses' ? (
          <>
            <div className="toolbar">
              <input
                className="input grow"
                id="cq"
                placeholder="Cari nama atau kode mata kuliah..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            {filteredCourses.length ? (
              <div className="grid grid-2">
                {filteredCourses.map((c) => (
                  <div className="card" key={c.id}>
                    <div className="flex-between">
                      <div>
                        <h3>{c.name}</h3>
                        <span className="badge orange">{c.code}</span>{' '}
                        <span className="badge">{c.sks} SKS</span>
                      </div>
                      <div className="flex gap-sm">
                        {canU && (
                          <button
                            className="btn btn-ghost btn-icon"
                            title="Ubah"
                            onClick={() => openCourseForm(c)}
                          >
                            <i className="bi bi-pencil" />
                          </button>
                        )}
                        {canD && (
                          <button
                            className="btn btn-danger btn-icon"
                            title="Hapus"
                            onClick={() => handleDeleteCourse(c)}
                          >
                            <i className="bi bi-trash" />
                          </button>
                        )}
                      </div>
                    </div>

                    <dl className="kv mt">
                      <dt>Dosen pengampu</dt>
                      <dd>{c.lecturers?.full_name || '-'}</dd>
                      <dt>Ruangan</dt>
                      <dd>{c.room || '-'}</dd>
                      <dt>Semester</dt>
                      <dd>{c.semester || '-'}</dd>
                      <dt>Jadwal</dt>
                      <dd>
                        {c.schedules?.length
                          ? [...c.schedules]
                              .sort((a, b) => a.day_of_week - b.day_of_week)
                              .map((s) => (
                                <div key={s.id}>
                                  {DAYS[s.day_of_week]}, {hhmm(s.start_time)}–{hhmm(s.end_time)}
                                  {s.room ? ` (${s.room})` : ''}
                                </div>
                              ))
                          : '-'}
                      </dd>
                    </dl>

                    <div className="flex mt" style={{ flexWrap: 'wrap' }}>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => openDetail(c)}
                      >
                        Deskripsi & Tugas
                      </button>
                      {canU && (
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => openScheduleManager(c)}
                        >
                          <i className="bi bi-calendar-week" /> Atur Jadwal
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty">
                <i className="bi bi-journal-x" />
                Belum ada mata kuliah.
              </div>
            )}
          </>
        ) : lecturers.length ? (
          <div className="grid grid-2">
            {lecturers.map((l) => (
              <div className="card" key={l.id}>
                <div className="flex-between">
                  <div>
                    <h3>{l.full_name}</h3>
                    {l.expertise && <span className="badge">{l.expertise}</span>}
                  </div>
                  <div className="flex gap-sm">
                    {canU && (
                      <button
                        className="btn btn-ghost btn-icon"
                        title="Ubah"
                        onClick={() => openLectForm(l)}
                      >
                        <i className="bi bi-pencil" />
                      </button>
                    )}
                    {canD && (
                      <button
                        className="btn btn-danger btn-icon"
                        title="Hapus"
                        onClick={() => handleDeleteLecturer(l)}
                      >
                        <i className="bi bi-trash" />
                      </button>
                    )}
                  </div>
                </div>
                <dl className="kv mt">
                  <dt>NIP / NIDN</dt>
                  <dd>{l.nip || '-'}</dd>
                  <dt>Email</dt>
                  <dd>{l.email || '-'}</dd>
                  <dt>No. Telepon</dt>
                  <dd>{l.phone || '-'}</dd>
                </dl>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">
            <i className="bi bi-person-x" />
            Belum ada data dosen.
          </div>
        )}
      </div>

      {/* Modal Tambah/Ubah Mata Kuliah */}
      <Modal
        isOpen={courseModalOpen}
        title={editingCourse ? 'Ubah Mata Kuliah' : 'Tambah Mata Kuliah'}
        size="lg"
        onClose={() => setCourseModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setCourseModalOpen(false)}
            >
              Batal
            </button>
            <button
              type="submit"
              form="course-form"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </>
        }
      >
        <form id="course-form" className="form-grid" onSubmit={handleSaveCourse}>
          <div className="form-group">
            <label>Kode mata kuliah</label>
            <input
              className="input"
              required
              maxLength={20}
              value={courseForm.code}
              onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Nama mata kuliah</label>
            <input
              className="input"
              required
              maxLength={120}
              value={courseForm.name}
              onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Jumlah SKS</label>
            <input
              className="input"
              type="number"
              required
              min={1}
              max={6}
              value={courseForm.sks}
              onChange={(e) => setCourseForm({ ...courseForm, sks: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Semester</label>
            <input
              className="input"
              maxLength={20}
              placeholder="mis. 3 / Ganjil 2025"
              value={courseForm.semester}
              onChange={(e) => setCourseForm({ ...courseForm, semester: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Dosen pengampu</label>
            <select
              className="select"
              value={courseForm.lecturer_id}
              onChange={(e) => setCourseForm({ ...courseForm, lecturer_id: e.target.value })}
            >
              <option value="">— Belum ditentukan —</option>
              {lecturers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.full_name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Ruangan default</label>
            <input
              className="input"
              maxLength={60}
              value={courseForm.room}
              onChange={(e) => setCourseForm({ ...courseForm, room: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label>Deskripsi mata kuliah</label>
            <textarea
              className="textarea"
              value={courseForm.description}
              onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label>Informasi tugas</label>
            <textarea
              className="textarea"
              placeholder="Tugas/proyek yang sedang berjalan, deadline, dsb."
              value={courseForm.assignment_info}
              onChange={(e) =>
                setCourseForm({ ...courseForm, assignment_info: e.target.value })
              }
            />
          </div>
        </form>
      </Modal>

      {/* Modal Detail & Tugas Mata Kuliah */}
      <Modal
        isOpen={Boolean(detailCourse)}
        title={detailCourse?.name || ''}
        size="lg"
        onClose={() => setDetailCourse(null)}
        footer={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setDetailCourse(null)}
          >
            Tutup
          </button>
        }
      >
        {detailCourse && (
          <>
            <dl className="kv">
              <dt>Kode / SKS</dt>
              <dd>
                {detailCourse.code} · {detailCourse.sks} SKS
              </dd>
              <dt>Dosen</dt>
              <dd>{detailCourse.lecturers?.full_name || '-'}</dd>
            </dl>
            <div className="divider" />
            <h4>Deskripsi</h4>
            <p className="mt" style={{ whiteSpace: 'pre-wrap' }}>
              {detailCourse.description || 'Belum ada deskripsi.'}
            </p>
            <div className="divider" />
            <h4>Informasi Tugas</h4>
            <p className="mt" style={{ whiteSpace: 'pre-wrap' }}>
              {detailCourse.assignment_info || 'Belum ada informasi tugas.'}
            </p>
            <div className="divider" />
            <div className="flex-between">
              <h4>Pengumuman Mata Kuliah</h4>
              {canAnn && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setAnnModalOpen(true)}
                >
                  <i className="bi bi-plus-lg" /> Pengumuman
                </button>
              )}
            </div>
            <div className="mt">
              {courseAnns.length ? (
                courseAnns.map((a) => (
                  <div className="ann-item" key={a.id}>
                    <i
                      className="bi bi-megaphone"
                      style={{ color: 'var(--orange)', marginTop: 3 }}
                    />
                    <div style={{ flex: 1 }}>
                      <strong>{a.title}</strong>
                      <div style={{ whiteSpace: 'pre-wrap' }}>{a.body}</div>
                      <small>{fmtDate(a.created_at)}</small>
                    </div>
                    {canD && (
                      <button
                        className="btn btn-danger btn-icon btn-sm"
                        onClick={() => handleDeleteAnn(a.id)}
                      >
                        <i className="bi bi-trash" />
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <div className="empty small">
                  <i className="bi bi-megaphone" />
                  Belum ada pengumuman untuk mata kuliah ini.
                </div>
              )}
            </div>
          </>
        )}
      </Modal>

      {/* Modal Tambah Pengumuman Mata Kuliah */}
      <Modal
        isOpen={annModalOpen}
        title={`Pengumuman — ${detailCourse?.name || ''}`}
        onClose={() => setAnnModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setAnnModalOpen(false)}
            >
              Batal
            </button>
            <button type="submit" form="ann-form" className="btn btn-primary">
              Kirim
            </button>
          </>
        }
      >
        <form id="ann-form" className="form-grid" onSubmit={handleCreateAnn}>
          <div className="form-group full">
            <label>Judul</label>
            <input
              className="input"
              required
              maxLength={200}
              value={annForm.title}
              onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label>Isi pengumuman</label>
            <textarea
              className="textarea"
              required
              value={annForm.body}
              onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      {/* Modal Atur Jadwal */}
      <Modal
        isOpen={Boolean(schCourse)}
        title={`Jadwal — ${schCourse?.name || ''}`}
        onClose={() => setSchCourse(null)}
        footer={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setSchCourse(null)}
          >
            Selesai
          </button>
        }
      >
        {schCourse && (
          <>
            <form className="form-grid mb" onSubmit={handleAddSchedule}>
              <div className="form-group">
                <label>Hari</label>
                <select
                  className="select"
                  value={schForm.day_of_week}
                  onChange={(e) =>
                    setSchForm({ ...schForm, day_of_week: Number(e.target.value) })
                  }
                >
                  {DAYS.slice(1).map((d, i) => (
                    <option key={d} value={i + 1}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Ruangan</label>
                <input
                  className="input"
                  maxLength={60}
                  value={schForm.room}
                  onChange={(e) => setSchForm({ ...schForm, room: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Mulai</label>
                <input
                  className="input"
                  type="time"
                  required
                  value={schForm.start_time}
                  onChange={(e) => setSchForm({ ...schForm, start_time: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Selesai</label>
                <input
                  className="input"
                  type="time"
                  required
                  value={schForm.end_time}
                  onChange={(e) => setSchForm({ ...schForm, end_time: e.target.value })}
                />
              </div>
              <div className="form-group full">
                <button className="btn btn-primary" type="submit">
                  Tambah Jadwal
                </button>
              </div>
            </form>

            {schCourse.schedules?.length ? (
              <div className="table-wrap">
                <table className="table">
                  <tbody>
                    {schCourse.schedules.map((s) => (
                      <tr key={s.id}>
                        <td>{DAYS[s.day_of_week]}</td>
                        <td>
                          {hhmm(s.start_time)}–{hhmm(s.end_time)}
                        </td>
                        <td>{s.room || '-'}</td>
                        <td className="right">
                          <button
                            className="btn btn-danger btn-icon"
                            onClick={() => handleDeleteSchedule(s.id)}
                          >
                            <i className="bi bi-trash" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty small">
                <i className="bi bi-calendar-x" />
                Belum ada jadwal.
              </div>
            )}
          </>
        )}
      </Modal>

      {/* Modal Tambah/Ubah Dosen */}
      <Modal
        isOpen={lectModalOpen}
        title={editingLect ? 'Ubah Data Dosen' : 'Tambah Dosen'}
        onClose={() => setLectModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setLectModalOpen(false)}
            >
              Batal
            </button>
            <button
              type="submit"
              form="lect-form"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </>
        }
      >
        <form id="lect-form" className="form-grid" onSubmit={handleSaveLecturer}>
          <div className="form-group full">
            <label>Nama lengkap & gelar</label>
            <input
              className="input"
              required
              value={lectForm.full_name}
              onChange={(e) => setLectForm({ ...lectForm, full_name: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>NIP / NIDN</label>
            <input
              className="input"
              value={lectForm.nip}
              onChange={(e) => setLectForm({ ...lectForm, nip: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Bidang keahlian</label>
            <input
              className="input"
              value={lectForm.expertise}
              onChange={(e) => setLectForm({ ...lectForm, expertise: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Email</label>
            <input
              className="input"
              type="email"
              value={lectForm.email}
              onChange={(e) => setLectForm({ ...lectForm, email: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>No. Telepon</label>
            <input
              className="input"
              value={lectForm.phone}
              onChange={(e) => setLectForm({ ...lectForm, phone: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
