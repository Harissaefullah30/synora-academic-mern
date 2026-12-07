import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api/client.js';
import {
  ROLES,
  fmtDateTime,
  initials,
  isStudentRole,
  menuFor
} from '../utils/synora.js';

function Avatar({ name, url, size = '' }) {
  if (url) {
    return (
      <span className={`avatar ${size}`}>
        <img src={url} alt={name} />
      </span>
    );
  }
  return <span className={`avatar ${size}`}>{initials(name)}</span>;
}

export default function AppShell({ ctx, pageId, onLogout, children }) {
  const { profile, role } = ctx;
  const items = menuFor(role);
  const activeId = pageId === 'inventory' ? 'finance' : pageId;
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchData, setSearchData] = useState(null);

  const notifRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.classList.toggle('has-bottom-nav', isStudentRole(role));
    return () => document.body.classList.remove('has-bottom-nav');
  }, [role]);

  async function loadNotifications() {
    try {
      const list = await api.notifications();
      setNotifications(list);
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    loadNotifications();
  }, []);

  useEffect(() => {
    function handleOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchData(null);
      }
    }
    document.addEventListener('click', handleOutside);
    return () => document.removeEventListener('click', handleOutside);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchData(null);
      return;
    }
    const timer = setTimeout(async () => {
      const fit = items.filter((m) => m.label.toLowerCase().includes(q.toLowerCase()));
      let courses = [];
      try {
        const res = await api.search(q);
        courses = res.courses || [];
      } catch {
        /* ignore */
      }
      setSearchData({ fit, courses });
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function handleReadAll() {
    await api.readAllNotifications().catch(() => {});
    loadNotifications();
  }

  async function handleReadOne(n) {
    await api.readNotification(n.id).catch(() => {});
    loadNotifications();
  }

  return (
    <div id="app" className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'show' : ''}`}
        id="sb-backdrop"
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} id="sidebar">
        <div className="sb-brand">
          <img src="/assets/logo/synora-logo.svg" alt="SYNORA" />
          <div>
            <strong>SYNORA</strong>
            <small>One Class, One Connected Space</small>
          </div>
        </div>

        <nav className="sb-nav" aria-label="Navigasi utama">
          {items.map((m) => (
            <Link
              key={m.id}
              className={`nav-item ${m.id === activeId ? 'active' : ''}`}
              to={m.path}
              onClick={() => setSidebarOpen(false)}
            >
              <i className={`bi ${m.icon}`} />
              <span>{m.label}</span>
            </Link>
          ))}
        </nav>

        <div className="sb-user">
          <Avatar name={profile.full_name} url={profile.avatar_url} size="sm" />
          <div className="who">
            <strong>{profile.full_name}</strong>
            <small>{ROLES[role] || role}</small>
          </div>
          <button id="btn-logout" title="Keluar" aria-label="Keluar" onClick={onLogout}>
            <i className="bi bi-box-arrow-right" />
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button
            className="icon-btn only-mobile"
            id="btn-menu"
            aria-label="Menu"
            onClick={() => setSidebarOpen((v) => !v)}
          >
            <i className="bi bi-list" />
          </button>

          <div className="search" ref={searchRef}>
            <i className="bi bi-search" />
            <input
              id="global-search"
              type="search"
              placeholder="Cari fitur, materi, atau informasi..."
              autoComplete="off"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchData && (
              <div id="search-results" className="search-results">
                {!searchData.fit.length && !searchData.courses.length ? (
                  <div className="empty small" style={{ padding: 18 }}>
                    Tidak ada hasil.
                  </div>
                ) : (
                  <>
                    {searchData.fit.length > 0 && (
                      <>
                        <div className="sr-group">Fitur</div>
                        {searchData.fit.map((m) => (
                          <Link
                            key={m.id}
                            to={m.path}
                            onClick={() => {
                              setSearchData(null);
                              setSearchQuery('');
                            }}
                          >
                            <i className={`bi ${m.icon}`} />
                            <span>{m.label}</span>
                          </Link>
                        ))}
                      </>
                    )}
                    {searchData.courses.length > 0 && (
                      <>
                        <div className="sr-group">Mata Kuliah</div>
                        {searchData.courses.map((c) => (
                          <Link
                            key={c.id}
                            to="/courses"
                            onClick={() => {
                              setSearchData(null);
                              setSearchQuery('');
                            }}
                          >
                            <i className="bi bi-journal-bookmark" />
                            <span>
                              {c.name} ({c.code})
                            </span>
                          </Link>
                        ))}
                      </>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          <div className="topbar-right">
            <div className="dropdown" ref={notifRef}>
              <button
                className="icon-btn"
                id="btn-notif"
                aria-label="Notifikasi"
                onClick={(e) => {
                  e.stopPropagation();
                  setNotifOpen((v) => !v);
                }}
              >
                <i className="bi bi-bell-fill" />
                <span className={`dot ${unreadCount === 0 ? 'hidden' : ''}`} id="notif-count">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              </button>

              <div className={`dropdown-menu ${notifOpen ? '' : 'hidden'}`} id="notif-menu">
                <header>
                  <span>Notifikasi</span>
                  <button className="btn btn-ghost btn-sm" id="notif-readall" onClick={handleReadAll}>
                    Tandai semua dibaca
                  </button>
                </header>
                <div className="list" id="notif-list">
                  {notifications.length ? (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        className={`notif-item ${n.is_read ? '' : 'unread'}`}
                        onClick={() => handleReadOne(n)}
                      >
                        <strong>{n.title}</strong>
                        <span>{n.body || ''}</span>
                        <small>{fmtDateTime(n.created_at)}</small>
                      </button>
                    ))
                  ) : (
                    <div className="empty small" style={{ padding: 24 }}>
                      <i className="bi bi-bell-slash" />
                      Belum ada notifikasi.
                    </div>
                  )}
                </div>
              </div>
            </div>

            <Link
              className="profile-chip"
              to="/settings"
              style={{ color: 'inherit', textDecoration: 'none' }}
            >
              <Avatar name={profile.full_name} url={profile.avatar_url} />
              <div className="who">
                <strong>{profile.full_name}</strong>
                <small>{ROLES[role] || role}</small>
              </div>
            </Link>
          </div>
        </header>

        <main id="content" className="content">
          {children}
        </main>
      </div>

      {isStudentRole(role) && (
        <nav className="bottom-nav" aria-label="Navigasi bawah">
          {items.slice(0, 5).map((m) => (
            <Link
              key={m.id}
              to={m.path}
              className={m.id === activeId ? 'active' : ''}
            >
              <i className={`bi ${m.icon}`} />
              <span>
                {m.label
                  .replace('Portal Saya', 'Beranda')
                  .replace('Praktikum & Lab', 'Praktikum')}
              </span>
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
