import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import Modal from '../components/Modal.jsx';
import { can, fmtDate } from '../utils/synora.js';

const STATUS = [
  ['hadir', 'H', 'Hadir'],
  ['izin', 'I', 'Izin'],
  ['sakit', 'S', 'Sakit'],
  ['alfa', 'A', 'Alfa']
];

const STATUS_BADGE = {
  hadir: 'ok',
  izin: 'info',
  sakit: 'warn',
  alfa: 'danger'
};

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function weekStart(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export default function AttendancePage({ ctx, onLogout, onToast }) {
  const { role } = ctx;
  const canC = can(role, 'attendance', 'c');
  const canU = can(role, 'attendance', 'u');
  const canD = can(role, 'attendance', 'd');

  const [tab, setTab] = useState(canC ? 'input' : 'history');
  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [bootLoading, setBootLoading] = useState(true);
  const [bootError, setBootError] = useState('');

  // Input Tab State
  const [courseId, setCourseId] = useState('');
  const [meetingDate, setMeetingDate] = useState(todayISO);
  const [topic, setTopic] = useState('');
  const [existingId, setExistingId] = useState(null);
  const [inputRows, setInputRows] = useState({});
  const [inputLoading, setInputLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // History Tab State
  const [hCourse, setHCourse] = useState('');
  const [hFrom, setHFrom] = useState('');
  const [hTo, setHTo] = useState('');
  const [historyRows, setHistoryRows] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [detailRecord, setDetailRecord] = useState(null);

  // Recap Tab State
  const [rMode, setRMode] = useState('student');
  const [rCourse, setRCourse] = useState('');
  const [rPreset, setRPreset] = useState('all');
  const [rFrom, setRFrom] = useState('');
  const [rTo, setRTo] = useState('');
  const [recapRecords, setRecapRecords] = useState([]);
  const [recapLoading, setRecapLoading] = useState(false);

  useEffect(() => {
    document.title = 'Absensi — SYNORA';
    setBootLoading(true);
    Promise.all([api.courses(), api.attendanceStudents()])
      .then(([cData, sData]) => {
        setCourses(cData);
        setStudents(sData);
        if (cData.length) setCourseId(cData[0].id);
      })
      .catch((err) => setBootError(err.message || 'Gagal memuat data absensi.'))
      .finally(() => setBootLoading(false));
  }, []);

  // Sync Input Tab when courseId or meetingDate changes
  const syncInput = useCallback(async () => {
    if (!courseId || !meetingDate || !students.length) return;
    setInputLoading(true);
    try {
      const existing = await api.attendanceLookup(courseId, meetingDate);
      setExistingId(existing?.id || null);
      setTopic(existing?.topic || '');
      const map = {};
      students.forEach((s) => {
        const found = existing?.details?.find((d) => d.student_id === s.id);
        map[s.id] = {
          status: found?.status || 'hadir',
          note: found?.note || ''
        };
      });
      setInputRows(map);
    } catch (err) {
      onToast(err.message, 'err');
    } finally {
      setInputLoading(false);
    }
  }, [courseId, meetingDate, students, onToast]);

  useEffect(() => {
    if (tab === 'input' && canC) {
      syncInput();
    }
  }, [tab, canC, syncInput]);

  // Load History Tab
  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const data = await api.attendanceList({
        course_id: hCourse,
        from: hFrom,
        to: hTo
      });
      setHistoryRows(data);
    } catch (err) {
      onToast(err.message, 'err');
    } finally {
      setHistoryLoading(false);
    }
  }, [hCourse, hFrom, hTo, onToast]);

  useEffect(() => {
    if (tab === 'history') {
      loadHistory();
    }
  }, [tab, loadHistory]);

  // Load Recap Tab
  const recapRange = useMemo(() => {
    const today = todayISO();
    if (rPreset === 'week') {
      const mon = weekStart(today);
      const end = new Date(`${mon}T00:00:00`);
      end.setDate(end.getDate() + 6);
      return {
        from: mon,
        to: `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(
          end.getDate()
        ).padStart(2, '0')}`
      };
    }
    if (rPreset === 'month') {
      const now = new Date();
      const first = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      const lastDt = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      const last = `${lastDt.getFullYear()}-${String(lastDt.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(lastDt.getDate()).padStart(2, '0')}`;
      return { from: first, to: last };
    }
    if (rPreset === 'custom') {
      return { from: rFrom, to: rTo };
    }
    return { from: '', to: '' };
  }, [rPreset, rFrom, rTo]);

  useEffect(() => {
    if (tab !== 'recap') return;
    setRecapLoading(true);
    api
      .attendanceList({
        course_id: rCourse,
        from: recapRange.from,
        to: recapRange.to
      })
      .then(setRecapRecords)
      .catch((err) => onToast(err.message, 'err'))
      .finally(() => setRecapLoading(false));
  }, [tab, rCourse, recapRange, onToast]);

  const inputSummary = useMemo(() => {
    const c = { hadir: 0, izin: 0, sakit: 0, alfa: 0 };
    students.forEach((s) => {
      const st = inputRows[s.id]?.status || 'hadir';
      c[st] = (c[st] || 0) + 1;
    });
    return c;
  }, [students, inputRows]);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === courseId),
    [courses, courseId]
  );

  function setAllHadir() {
    setInputRows((prev) => {
      const next = { ...prev };
      students.forEach((s) => {
        next[s.id] = { ...(next[s.id] || {}), status: 'hadir' };
      });
      return next;
    });
  }

  async function handleSaveAttendance() {
    if (!courseId) return onToast('Pilih mata kuliah.', 'warn');
    if (!meetingDate) return onToast('Tanggal wajib diisi.', 'warn');
    setSaving(true);
    try {
      const details = students.map((s) => ({
        student_id: s.id,
        status: inputRows[s.id]?.status || 'hadir',
        note: (inputRows[s.id]?.note || '').trim()
      }));
      const saved = await api.saveAttendance({
        course_id: courseId,
        meeting_date: meetingDate,
        topic: topic.trim(),
        details
      });
      setExistingId(saved.id);
      onToast('Absensi berhasil disimpan.', 'ok');
    } catch (err) {
      onToast(err.message, 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAttendance(r) {
    if (
      !window.confirm(
        `Hapus absensi ${r.courses?.name || ''} tanggal ${fmtDate(
          r.meeting_date
        )}? Seluruh status kehadiran pada pertemuan ini ikut terhapus.`
      )
    ) {
      return;
    }
    try {
      await api.deleteAttendance(r.id);
      onToast('Absensi dihapus.', 'ok');
      loadHistory();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  const recapTable = useMemo(() => {
    if (!recapRecords.length) return { columns: [], rows: [] };
    const blank = () => ({ hadir: 0, izin: 0, sakit: 0, alfa: 0, sessions: new Set() });
    const pct = (c) => {
      const t = c.hadir + c.izin + c.sakit + c.alfa;
      return t ? Math.round((c.hadir / t) * 100) : 0;
    };

    if (rMode === 'student') {
      const map = new Map(students.map((s) => [s.id, blank()]));
      recapRecords.forEach((rec) => {
        (rec.details || []).forEach((d) => {
          const c = map.get(d.student_id);
          if (c) {
            c[d.status] = (c[d.status] || 0) + 1;
            c.sessions.add(rec.id);
          }
        });
      });
      return {
        columns: ['No', 'NIM', 'Nama', 'Pertemuan', 'Hadir', 'Izin', 'Sakit', 'Alfa', '% Hadir'],
        rows: students.map((s, i) => {
          const c = map.get(s.id) || blank();
          return [
            i + 1,
            s.nim,
            s.full_name,
            c.sessions.size,
            c.hadir,
            c.izin,
            c.sakit,
            c.alfa,
            `${pct(c)}%`
          ];
        })
      };
    }

    const groups = new Map();
    recapRecords.forEach((rec) => {
      const key = rMode === 'week' ? weekStart(rec.meeting_date) : rec.meeting_date.slice(0, 7);
      if (!groups.has(key)) groups.set(key, blank());
      const c = groups.get(key);
      (rec.details || []).forEach((d) => {
        c[d.status] = (c[d.status] || 0) + 1;
      });
      c.sessions.add(rec.id);
    });

    return {
      columns: [
        rMode === 'week' ? 'Minggu (mulai Senin)' : 'Bulan',
        'Pertemuan',
        'Hadir',
        'Izin',
        'Sakit',
        'Alfa',
        '% Hadir'
      ],
      rows: [...groups.entries()]
        .sort((a, b) => b[0].localeCompare(a[0]))
        .map(([k, c]) => [
          rMode === 'week'
            ? fmtDate(k)
            : new Date(`${k}-01T00:00:00`).toLocaleDateString('id-ID', {
                month: 'long',
                year: 'numeric'
              }),
          c.sessions.size,
          c.hadir,
          c.izin,
          c.sakit,
          c.alfa,
          `${pct(c)}%`
        ])
    };
  }, [recapRecords, rMode, students]);

  const tabs = [
    ...(canC ? [{ id: 'input', label: 'Input Absensi', icon: 'bi-pencil-square' }] : []),
    { id: 'history', label: 'Riwayat', icon: 'bi-clock-history' },
    { id: 'recap', label: 'Rekap & Laporan', icon: 'bi-bar-chart-fill' }
  ];

  return (
    <AppShell ctx={ctx} pageId="attendance" onLogout={onLogout}>
      <div className="page-header">
        <div>
          <h1>Absensi</h1>
          <p>Kelola kehadiran kelas TI24D: hadir, izin, sakit, dan alfa.</p>
        </div>
      </div>

      {bootLoading ? (
        <div className="loading">
          <span className="spinner" />
          <span>Memuat...</span>
        </div>
      ) : bootError ? (
        <div className="empty">
          <i className="bi bi-exclamation-triangle" />
          <p>{bootError}</p>
        </div>
      ) : (
        <>
          <div className="tabs">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`tab ${tab === t.id ? 'active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                <i className={`bi ${t.icon}`} /> {t.label}
              </button>
            ))}
          </div>

          <div id="tab-body">
            {tab === 'input' && canC && (
              <div className="card">
                {!courses.length ? (
                  <div className="empty">
                    <i className="bi bi-journal-x" />
                    Belum ada mata kuliah. Tambahkan terlebih dahulu di Informasi Mata Kuliah.
                  </div>
                ) : !students.length ? (
                  <div className="empty">
                    <i className="bi bi-people" />
                    Belum ada anggota kelas.
                  </div>
                ) : (
                  <>
                    <div className="form-grid">
                      <div className="form-group">
                        <label htmlFor="a-course">
                          Mata kuliah <span className="req">*</span>
                        </label>
                        <select
                          className="select"
                          id="a-course"
                          value={courseId}
                          onChange={(e) => setCourseId(e.target.value)}
                        >
                          {courses.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.code})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-group">
                        <label htmlFor="a-date">
                          Tanggal <span className="req">*</span>
                        </label>
                        <input
                          className="input"
                          type="date"
                          id="a-date"
                          value={meetingDate}
                          onChange={(e) => setMeetingDate(e.target.value)}
                        />
                      </div>

                      <div className="form-group">
                        <label htmlFor="a-topic">Topik / pertemuan</label>
                        <input
                          className="input"
                          id="a-topic"
                          maxLength={200}
                          placeholder="mis. Pertemuan 5 — Normalisasi"
                          value={topic}
                          onChange={(e) => setTopic(e.target.value)}
                        />
                      </div>

                      <div className="form-group">
                        <label>Dosen pengampu</label>
                        <input
                          className="input"
                          id="a-lect"
                          value={selectedCourse?.lecturers?.full_name || '-'}
                          readOnly
                        />
                      </div>
                    </div>

                    <div className="toolbar mt">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        id="all-hadir"
                        onClick={setAllHadir}
                      >
                        <i className="bi bi-check2-all" /> Semua Hadir
                      </button>
                      <span id="att-sum" className="grow right small muted">
                        Hadir {inputSummary.hadir} · Izin {inputSummary.izin} · Sakit{' '}
                        {inputSummary.sakit} · Alfa {inputSummary.alfa}
                      </span>
                    </div>

                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>No</th>
                            <th>NIM</th>
                            <th>Nama</th>
                            {STATUS.map((s) => (
                              <th className="center" title={s[2]} key={s[0]}>
                                {s[1]}
                              </th>
                            ))}
                            <th>Catatan</th>
                          </tr>
                        </thead>
                        <tbody id="att-rows">
                          {inputLoading ? (
                            <tr>
                              <td colSpan={8}>
                                <div className="loading">
                                  <span className="spinner" />
                                </div>
                              </td>
                            </tr>
                          ) : (
                            students.map((s, i) => {
                              const cur = inputRows[s.id]?.status || 'hadir';
                              return (
                                <tr key={s.id}>
                                  <td>{i + 1}</td>
                                  <td>{s.nim}</td>
                                  <td>{s.full_name}</td>
                                  {STATUS.map((st) => (
                                    <td className="center" key={st[0]}>
                                      <input
                                        type="radio"
                                        name={`st_${s.id}`}
                                        value={st[0]}
                                        checked={cur === st[0]}
                                        aria-label={`${st[2]} ${s.full_name}`}
                                        style={{
                                          accentColor: 'var(--orange)',
                                          width: 17,
                                          height: 17
                                        }}
                                        onChange={() =>
                                          setInputRows((prev) => ({
                                            ...prev,
                                            [s.id]: {
                                              ...(prev[s.id] || {}),
                                              status: st[0]
                                            }
                                          }))
                                        }
                                      />
                                    </td>
                                  ))}
                                  <td>
                                    <input
                                      className="input"
                                      style={{ minHeight: 34, padding: '5px 9px' }}
                                      maxLength={200}
                                      value={inputRows[s.id]?.note || ''}
                                      onChange={(e) =>
                                        setInputRows((prev) => ({
                                          ...prev,
                                          [s.id]: {
                                            ...(prev[s.id] || { status: 'hadir' }),
                                            note: e.target.value
                                          }
                                        }))
                                      }
                                    />
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex-between mt">
                      <span id="att-mode" className="muted small">
                        {existingId ? (
                          <>
                            <i className="bi bi-pencil" /> Mengubah absensi yang sudah tersimpan
                            untuk tanggal ini.
                          </>
                        ) : (
                          <>
                            <i className="bi bi-plus-circle" /> Absensi baru.
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        className="btn btn-primary"
                        id="att-save"
                        disabled={saving}
                        onClick={handleSaveAttendance}
                      >
                        <i className="bi bi-save" />{' '}
                        {saving ? 'Menyimpan...' : 'Simpan Absensi'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {tab === 'history' && (
              <>
                <div className="toolbar">
                  <select
                    className="select"
                    id="h-course"
                    value={hCourse}
                    onChange={(e) => setHCourse(e.target.value)}
                  >
                    <option value="">Semua mata kuliah</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                  <label className="small muted">
                    Dari{' '}
                    <input
                      className="input"
                      type="date"
                      id="h-from"
                      value={hFrom}
                      onChange={(e) => setHFrom(e.target.value)}
                    />
                  </label>
                  <label className="small muted">
                    Sampai{' '}
                    <input
                      className="input"
                      type="date"
                      id="h-to"
                      value={hTo}
                      onChange={(e) => setHTo(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    id="h-reset"
                    onClick={() => {
                      setHCourse('');
                      setHFrom('');
                      setHTo('');
                    }}
                  >
                    Reset
                  </button>
                </div>

                {historyLoading ? (
                  <div className="loading">
                    <span className="spinner" />
                  </div>
                ) : !historyRows.length ? (
                  <div className="empty">
                    <i className="bi bi-clipboard-x" />
                    Belum ada riwayat absensi untuk filter ini.
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Tanggal</th>
                          <th>Mata Kuliah</th>
                          <th>Topik</th>
                          <th>Dosen</th>
                          <th className="center">H</th>
                          <th className="center">I</th>
                          <th className="center">S</th>
                          <th className="center">A</th>
                          <th className="center">% Hadir</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {historyRows.map((r) => {
                          const c = { hadir: 0, izin: 0, sakit: 0, alfa: 0 };
                          (r.details || []).forEach((d) => {
                            c[d.status] = (c[d.status] || 0) + 1;
                          });
                          const tot = r.details?.length || 0;
                          const pct = tot ? Math.round((c.hadir / tot) * 100) : 0;
                          return (
                            <tr key={r.id}>
                              <td>{fmtDate(r.meeting_date)}</td>
                              <td>
                                {r.courses?.name || '-'}
                                <br />
                                <small className="muted">{r.courses?.code || ''}</small>
                              </td>
                              <td>{r.topic || '-'}</td>
                              <td>{r.lecturers?.full_name || '-'}</td>
                              <td className="center">{c.hadir}</td>
                              <td className="center">{c.izin}</td>
                              <td className="center">{c.sakit}</td>
                              <td className="center">{c.alfa}</td>
                              <td className="center">
                                <span
                                  className={`badge ${
                                    pct >= 75 ? 'ok' : pct >= 50 ? 'warn' : 'danger'
                                  }`}
                                >
                                  {pct}%
                                </span>
                              </td>
                              <td>
                                <div className="actions">
                                  <button
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => setDetailRecord(r)}
                                  >
                                    Detail
                                  </button>
                                  {canU && (
                                    <button
                                      className="btn btn-ghost btn-icon"
                                      title="Ubah"
                                      onClick={() => {
                                        setCourseId(r.course_id);
                                        setMeetingDate(r.meeting_date);
                                        setTab('input');
                                      }}
                                    >
                                      <i className="bi bi-pencil" />
                                    </button>
                                  )}
                                  {canD && (
                                    <button
                                      className="btn btn-danger btn-icon"
                                      title="Hapus"
                                      onClick={() => handleDeleteAttendance(r)}
                                    >
                                      <i className="bi bi-trash" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}

            {tab === 'recap' && (
              <>
                <div className="toolbar">
                  <select
                    className="select"
                    id="r-mode"
                    value={rMode}
                    onChange={(e) => setRMode(e.target.value)}
                  >
                    <option value="student">Rekap per mahasiswa</option>
                    <option value="week">Laporan mingguan</option>
                    <option value="month">Laporan bulanan</option>
                  </select>
                  <select
                    className="select"
                    id="r-course"
                    value={rCourse}
                    onChange={(e) => setRCourse(e.target.value)}
                  >
                    <option value="">Semua mata kuliah</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                  <select
                    className="select"
                    id="r-preset"
                    value={rPreset}
                    onChange={(e) => setRPreset(e.target.value)}
                  >
                    <option value="all">Semua waktu</option>
                    <option value="week">Minggu ini</option>
                    <option value="month">Bulan ini</option>
                    <option value="custom">Kustom</option>
                  </select>
                  <input
                    className="input"
                    type="date"
                    disabled={rPreset !== 'custom'}
                    value={rFrom}
                    onChange={(e) => setRFrom(e.target.value)}
                  />
                  <input
                    className="input"
                    type="date"
                    disabled={rPreset !== 'custom'}
                    value={rTo}
                    onChange={(e) => setRTo(e.target.value)}
                  />
                </div>

                {recapLoading ? (
                  <div className="loading">
                    <span className="spinner" />
                  </div>
                ) : !recapTable.rows.length ? (
                  <div className="empty">
                    <i className="bi bi-bar-chart" />
                    Belum ada data kehadiran untuk filter ini.
                  </div>
                ) : (
                  <>
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            {recapTable.columns.map((c) => (
                              <th key={c}>{c}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {recapTable.rows.map((row, idx) => {
                            const pctIdx = recapTable.columns.length - 1;
                            return (
                              <tr key={idx}>
                                {row.map((val, cIdx) => {
                                  if (cIdx === pctIdx) {
                                    const n = parseInt(val, 10);
                                    return (
                                      <td key={cIdx}>
                                        <span
                                          className={`badge ${
                                            n >= 75 ? 'ok' : n >= 50 ? 'warn' : 'danger'
                                          }`}
                                        >
                                          {val}
                                        </span>
                                      </td>
                                    );
                                  }
                                  return <td key={cIdx}>{val}</td>;
                                })}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <p className="small muted mt">
                      % Hadir = jumlah hadir ÷ (hadir + izin + sakit + alfa) × 100.
                    </p>
                  </>
                )}
              </>
            )}
          </div>
        </>
      )}

      {/* Modal Detail Absensi */}
      <Modal
        isOpen={Boolean(detailRecord)}
        title={
          detailRecord
            ? `${detailRecord.courses?.name || ''} — ${fmtDate(detailRecord.meeting_date)}`
            : ''
        }
        size="lg"
        onClose={() => setDetailRecord(null)}
        footer={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setDetailRecord(null)}
          >
            Tutup
          </button>
        }
      >
        {detailRecord && (
          <>
            <p className="muted mb">
              {detailRecord.topic || 'Tanpa topik'} · Dosen:{' '}
              {detailRecord.lecturers?.full_name || '-'}
            </p>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>NIM</th>
                    <th>Nama</th>
                    <th>Status</th>
                    <th>Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {[...(detailRecord.details || [])]
                    .sort((a, b) => (a.student_name || '').localeCompare(b.student_name || ''))
                    .map((d) => (
                      <tr key={d.student_id}>
                        <td>{d.student_nim}</td>
                        <td>{d.student_name}</td>
                        <td>
                          <span className={`badge ${STATUS_BADGE[d.status] || 'info'}`}>
                            {d.status}
                          </span>
                        </td>
                        <td>{d.note || ''}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Modal>
    </AppShell>
  );
}
