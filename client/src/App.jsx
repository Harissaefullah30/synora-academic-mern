import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { api, getToken, setToken } from './api/client.js';
import Toast from './components/Toast.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import CoursesPage from './pages/CoursesPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import CalendarPage from './pages/CalendarPage.jsx';
import AttendancePage from './pages/AttendancePage.jsx';
import FinancePage from './pages/FinancePage.jsx';
import LibraryPage from './pages/LibraryPage.jsx';
import MemoriesPage from './pages/MemoriesPage.jsx';
import CommunicationPage from './pages/CommunicationPage.jsx';
import ClassSpinPage from './pages/ClassSpinPage.jsx';
import ComingSoonPage from './pages/ComingSoonPage.jsx';
import { applyTheme } from './utils/synora.js';

export default function App() {
  const [ctx, setCtx] = useState(null);
  const [booting, setBooting] = useState(true);
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  useEffect(() => {
    applyTheme();
    const token = getToken();
    if (!token) {
      setBooting(false);
      return;
    }
    api
      .me()
      .then((data) => setCtx(data))
      .catch(() => {
        setToken('');
        setCtx(null);
      })
      .finally(() => setBooting(false));
  }, []);

  function handleLoginSuccess(res) {
    setToken(res.token);
    setCtx({ user: res.user, profile: res.profile, role: res.role });
  }

  function handleLogout() {
    setToken('');
    setCtx(null);
  }

  if (booting) {
    return (
      <div className="app-shell">
        <div className="boot-loading">
          <span className="spinner" />
          <span>Memuat SYNORA...</span>
        </div>
      </div>
    );
  }

  const protectedElement = (el) => (ctx ? el : <Navigate to="/" replace />);

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            ctx ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <LoginPage onLoginSuccess={handleLoginSuccess} />
            )
          }
        />
        <Route
          path="/dashboard"
          element={protectedElement(
            <DashboardPage ctx={ctx} onLogout={handleLogout} onToast={addToast} />
          )}
        />
        <Route
          path="/courses"
          element={protectedElement(
            <CoursesPage ctx={ctx} onLogout={handleLogout} onToast={addToast} />
          )}
        />
        <Route
          path="/attendance"
          element={protectedElement(
            <AttendancePage ctx={ctx} onLogout={handleLogout} onToast={addToast} />
          )}
        />
        <Route
          path="/finance"
          element={protectedElement(
            <FinancePage ctx={ctx} onLogout={handleLogout} onToast={addToast} />
          )}
        />
        <Route
          path="/inventory"
          element={protectedElement(
            <ComingSoonPage
              ctx={ctx}
              pageId="inventory"
              title="Inventaris"
              description="Daftar inventaris kelas TI24D."
              onLogout={handleLogout}
            />
          )}
        />
        <Route
          path="/library"
          element={protectedElement(
            <LibraryPage ctx={ctx} onLogout={handleLogout} onToast={addToast} />
          )}
        />
        <Route
          path="/memories"
          element={protectedElement(
            <MemoriesPage ctx={ctx} onLogout={handleLogout} onToast={addToast} />
          )}
        />
        <Route
          path="/calendar"
          element={protectedElement(
            <CalendarPage ctx={ctx} onLogout={handleLogout} onToast={addToast} />
          )}
        />
        <Route
          path="/communication"
          element={protectedElement(
            <CommunicationPage ctx={ctx} onLogout={handleLogout} onToast={addToast} />
          )}
        />
        <Route
          path="/class-spin"
          element={protectedElement(
            <ClassSpinPage ctx={ctx} onLogout={handleLogout} onToast={addToast} />
          )}
        />
        <Route
          path="/settings"
          element={protectedElement(
            <SettingsPage ctx={ctx} onLogout={handleLogout} onToast={addToast} />
          )}
        />
        <Route
          path="/student-portal"
          element={protectedElement(
            <DashboardPage ctx={ctx} onLogout={handleLogout} onToast={addToast} />
          )}
        />
        <Route
          path="/pmb-daftar"
          element={
            <div className="login-page">
              <div className="card" style={{ maxWidth: 460, textAlign: 'center', padding: 32 }}>
                <i className="bi bi-hourglass-split" style={{ fontSize: 36, color: 'var(--terracotta)' }} />
                <h2 style={{ margin: '12px 0 6px' }}>Pendaftaran PMB — Segera Hadir</h2>
                <p className="muted">Modul PMB akan tersedia pada tahap lanjutan.</p>
                <a href="/" className="btn btn-primary mt">
                  Kembali ke Login
                </a>
              </div>
            </div>
          }
        />
        <Route path="*" element={<Navigate to={ctx ? '/dashboard' : '/'} replace />} />
      </Routes>
      <Toast toasts={toasts} />
    </BrowserRouter>
  );
}
