import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import {
  APP_CONFIG,
  DAYS,
  ROLES,
  can,
  fmtDate,
  fmtDateTime,
  greeting,
  hhmm
} from '../utils/synora.js';

export default function DashboardPage({ ctx, onLogout, onToast }) {
  const { profile, role } = ctx;
  const first = (profile.full_name || 'Pengguna').split(' ')[0];
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Dashboard — SYNORA';
    api
      .dashboard()
      .then(setData)
      .catch((err) => onToast(err.message, 'err'))
      .finally(() => setLoading(false));
  }, [onToast]);

  const jsDay = new Date().getDay();
  const dow = jsDay === 0 ? 7 : jsDay;

  return (
    <AppShell ctx={ctx} pageId="dashboard" onLogout={onLogout}>
      <section className="welcome">
        <div>
          <h1>
            {greeting()}, {first}! 👋
          </h1>
          <p>
            Selamat datang di <b>SYNORA</b> — kelas <b>{APP_CONFIG.className}</b>,{' '}
            {APP_CONFIG.institution}.
          </p>
          <p className="quote">“{APP_CONFIG.quote}”</p>
          <span className="tag">
            {APP_CONFIG.className} · {APP_CONFIG.slogan}
          </span>
        </div>
        <div className="art">
          <i className="bi bi-mortarboard-fill" />
        </div>
      </section>

      <section className="grid grid-4 stats mt" id="stats">
        <Link className="card stat-card" to="/memories" style={{ color: 'inherit', textDecoration: 'none' }}>
          <div className="ic">
            <i className="bi bi-people-fill" />
          </div>
          <div>
            <div className="val">{loading ? '…' : (data?.stats?.students ?? '–')}</div>
            <div className="lbl">Anggota Kelas</div>
          </div>
        </Link>

        {can(role, 'courses', 'r') && (
          <Link className="card stat-card" to="/courses" style={{ color: 'inherit', textDecoration: 'none' }}>
            <div className="ic">
              <i className="bi bi-journal-bookmark-fill" />
            </div>
            <div>
              <div className="val">{loading ? '…' : (data?.stats?.courses ?? '–')}</div>
              <div className="lbl">Mata Kuliah</div>
            </div>
          </Link>
        )}

        {can(role, 'calendar', 'r') && (
          <Link className="card stat-card" to="/calendar" style={{ color: 'inherit', textDecoration: 'none' }}>
            <div className="ic">
              <i className="bi bi-calendar-check-fill" />
            </div>
            <div>
              <div className="val">{loading ? '…' : (data?.stats?.events ?? '–')}</div>
              <div className="lbl">Agenda Mendatang</div>
            </div>
          </Link>
        )}

        <Link className="card stat-card" to="/settings" style={{ color: 'inherit', textDecoration: 'none' }}>
          <div className="ic">
            <i className="bi bi-person-badge-fill" />
          </div>
          <div>
            <div className="val">{APP_CONFIG.className}</div>
            <div className="lbl">{ROLES[role] || role}</div>
          </div>
        </Link>
      </section>

      <section className="dash-grid" id="dash-grid">
        {can(role, 'courses', 'r') && (
          <div className="card" id="c-schedule">
            <div className="card-title">
              <i className="bi bi-clock-history" /> Jadwal Hari Ini
            </div>
            <div className="body">
              <div className="small muted mb">
                {DAYS[dow]},{' '}
                {fmtDate(new Date(), { day: '2-digit', month: 'long', year: 'numeric' })}
              </div>
              {loading ? (
                <div className="loading">
                  <span className="spinner" />
                </div>
              ) : data?.todaySchedules?.length ? (
                data.todaySchedules.map((s, idx) => (
                  <div className="schedule-item" key={idx}>
                    <div className="time">
                      {hhmm(s.start_time)} – {hhmm(s.end_time)}
                    </div>
                    <div>
                      <strong>{s.course_name}</strong>
                      <small>{s.room || '-'}</small>
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty small">
                  <i className="bi bi-cup-hot" />
                  Tidak ada perkuliahan hari ini.
                </div>
              )}
            </div>
          </div>
        )}

        <div className="card" id="c-ann">
          <div className="card-title">
            <i className="bi bi-megaphone-fill" /> Pengumuman Terbaru
          </div>
          <div className="body">
            {loading ? (
              <div className="loading">
                <span className="spinner" />
              </div>
            ) : data?.announcements?.length ? (
              <>
                {data.announcements.map((a) => (
                  <div className="ann-item" key={a.id}>
                    <i
                      className={`bi ${a.pinned ? 'bi-pin-angle-fill' : 'bi-megaphone'}`}
                      style={{ color: 'var(--orange)', marginTop: 3 }}
                    />
                    <div>
                      <strong>{a.title}</strong>
                      <small>
                        Oleh {a.author_name} · {fmtDate(a.created_at)}
                      </small>
                    </div>
                  </div>
                ))}
                <div className="mt">
                  <Link to="/communication" className="small">
                    Lihat semua →
                  </Link>
                </div>
              </>
            ) : (
              <div className="empty small">
                <i className="bi bi-megaphone" />
                Belum ada pengumuman.
              </div>
            )}
          </div>
        </div>

        {can(role, 'calendar', 'r') && (
          <div className="card" id="c-events">
            <div className="card-title">
              <i className="bi bi-calendar-event-fill" /> Kalender Terdekat
            </div>
            <div className="body">
              {loading ? (
                <div className="loading">
                  <span className="spinner" />
                </div>
              ) : data?.events?.length ? (
                <>
                  {data.events.map((ev) => {
                    const d = new Date(ev.start_at);
                    return (
                      <div className="event-item" key={ev.id}>
                        <div className="event-date">
                          <b>{d.getDate()}</b>
                          <span>{d.toLocaleDateString('id-ID', { month: 'short' })}</span>
                        </div>
                        <div>
                          <strong>{ev.title}</strong>
                          <small>
                            {fmtDateTime(ev.start_at)}
                            {ev.location ? ` · ${ev.location}` : ''}
                          </small>
                        </div>
                      </div>
                    );
                  })}
                  <div className="mt">
                    <Link to="/calendar" className="small">
                      Buka kalender →
                    </Link>
                  </div>
                </>
              ) : (
                <div className="empty small">
                  <i className="bi bi-calendar-x" />
                  Belum ada agenda mendatang.
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="grid grid-2 mt">
        <div className="card" id="c-activity">
          <div className="card-title">
            <i className="bi bi-activity" /> Aktivitas Terbaru
          </div>
          <div className="body">
            {loading ? (
              <div className="loading">
                <span className="spinner" />
              </div>
            ) : data?.activity?.length ? (
              data.activity.map((x, idx) => (
                <div className="act-item" key={idx}>
                  <i className={`bi ${x.icon}`} style={{ color: 'var(--terracotta)', marginTop: 3 }} />
                  <div>
                    <div>{x.text}</div>
                    <small>
                      {x.by ? `${x.by} · ` : ''}
                      {fmtDateTime(x.t)}
                    </small>
                  </div>
                </div>
              ))
            ) : (
              <div className="empty small">
                <i className="bi bi-clock" />
                Belum ada aktivitas terbaru.
              </div>
            )}
          </div>
        </div>

        <div className="card" id="c-summary">
          <div className="card-title">
            <i className="bi bi-info-circle-fill" /> Ringkasan Informasi Kelas
          </div>
          <div className="body">
            <dl className="kv">
              <dt>Kelas</dt>
              <dd>{APP_CONFIG.className}</dd>
              <dt>Institusi</dt>
              <dd>{APP_CONFIG.institution}</dd>
              <dt>Peran Anda</dt>
              <dd>{ROLES[role] || role}</dd>
              <dt>Anggota Terdaftar</dt>
              <dd>{data?.stats?.students ?? '–'} Mahasiswa</dd>
            </dl>
          </div>
        </div>
      </section>

      <h3 className="mt" style={{ marginBottom: 12 }}>
        Fitur Pendukung
      </h3>
      <section className="extras">
        <div className="extra-card">
          <div className="big">
            <i className="bi bi-controller" />
          </div>
          <h4>Mode Game</h4>
          <p>Main game sambil belajar!</p>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => onToast('Fitur Mode Game tersedia di tahap lanjutan.', 'info')}
          >
            Main Sekarang <i className="bi bi-arrow-right" />
          </button>
        </div>
        <div className="extra-card">
          <div className="big">
            <i className="bi bi-palette-fill" />
          </div>
          <h4>Drawing Board</h4>
          <p>Tuangkan ide dan kreativitas!</p>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => onToast('Fitur Drawing Board tersedia di tahap lanjutan.', 'info')}
          >
            Mulai Menggambar <i className="bi bi-arrow-right" />
          </button>
        </div>
        <div className="extra-card">
          <div className="big">
            <i className="bi bi-music-note-beamed" />
          </div>
          <h4>Musik Instrumen</h4>
          <p>Relaksasi dengan musik!</p>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => onToast('Fitur Musik Instrumen tersedia di tahap lanjutan.', 'info')}
          >
            Putar Musik <i className="bi bi-arrow-right" />
          </button>
        </div>
      </section>
    </AppShell>
  );
}
