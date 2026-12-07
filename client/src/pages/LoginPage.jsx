import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import Modal from '../components/Modal.jsx';

export default function LoginPage({ onLoginSuccess }) {
  const [nim, setNim] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  useEffect(() => {
    document.title = 'Login — SYNORA';
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    let cleanNim = nim.trim();
    if (cleanNim.includes('@')) {
      const [u, d] = cleanNim.split('@');
      if (d.toLowerCase() !== 'synora.local') {
        setError('Cukup ketik NIM/username Anda (tanpa @synora.local).');
        return;
      }
      cleanNim = u;
    }
    if (!cleanNim) {
      setError('NIM atau username wajib diisi.');
      return;
    }
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(cleanNim)) {
      setError('Format NIM/username tidak valid.');
      return;
    }
    if (!password) {
      setError('Password wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.login(cleanNim, password);
      onLoginSuccess(res);
    } catch (err) {
      setError(err.message || 'Gagal masuk.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-wrap">
        <section className="login-hero">
          <div className="brand">
            <img src="/assets/logo/synora-logo.svg" alt="Logo SYNORA" />
            <h1>SYNORA</h1>
            <p>One Class, One Connected Space</p>
          </div>
          <div className="hero-art" aria-hidden="true">
            <span>
              <i className="bi bi-person-check-fill" /> Absensi
            </span>
            <span>
              <i className="bi bi-wallet2" /> Keuangan
            </span>
            <span>
              <i className="bi bi-collection-fill" /> Perpustakaan
            </span>
            <span>
              <i className="bi bi-camera-fill" /> Memories
            </span>
            <span>
              <i className="bi bi-shuffle" /> Class Spin
            </span>
          </div>
        </section>

        <section className="login-panel">
          <div className="dots" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <h2>Login ke SYNORA</h2>
          <p className="sub">Masuk untuk mengakses sistem kelas</p>

          <form id="login-form" className="login-form" onSubmit={handleSubmit} noValidate>
            {error && (
              <div id="login-error" className="login-error" role="alert">
                <i className="bi bi-exclamation-circle-fill" />
                <span>{error}</span>
              </div>
            )}

            <div className="input-icon">
              <i className="bi bi-person" />
              <input
                className="input"
                id="nim"
                name="nim"
                type="text"
                placeholder="NIM / Username (contoh: 240511160)"
                autoComplete="username"
                value={nim}
                onChange={(e) => setNim(e.target.value)}
                required
              />
            </div>

            <div className="input-icon">
              <i className="bi bi-lock" />
              <input
                className="input"
                id="password"
                name="password"
                type={showPass ? 'text' : 'password'}
                placeholder="Password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="toggle-pass"
                id="toggle-eye"
                aria-label="Tampilkan password"
                onClick={() => setShowPass((v) => !v)}
              >
                <i className={`bi ${showPass ? 'bi-eye-slash' : 'bi-eye'}`} />
              </button>
            </div>

            <label className="check">
              <input
                type="checkbox"
                id="show-pass"
                checked={showPass}
                onChange={(e) => setShowPass(e.target.checked)}
              />{' '}
              Tampilkan Password
            </label>

            <button
              className="btn btn-primary btn-block"
              id="btn-login"
              type="submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span
                    className="spinner"
                    style={{ width: 16, height: 16, borderWidth: 2 }}
                  />{' '}
                  Memproses...
                </>
              ) : (
                <>
                  Masuk <i className="bi bi-arrow-right" />
                </>
              )}
            </button>

            <div className="login-links">
              <a
                href="#forgot"
                id="forgot-link"
                onClick={(e) => {
                  e.preventDefault();
                  setForgotOpen(true);
                }}
              >
                Lupa Password?
              </a>
            </div>
          </form>

          <p className="login-foot">
            TI24D • Universitas Muhammadiyah Cirebon
            <br />
            Akun staf dan mahasiswa dibuat oleh pengelola. Calon mahasiswa baru:{' '}
            <Link to="/pmb-daftar" style={{ color: 'inherit', fontWeight: 600 }}>
              daftar PMB di sini
            </Link>
            .
          </p>
        </section>
      </div>

      <Modal
        isOpen={forgotOpen}
        title="Lupa Password?"
        size="sm"
        onClose={() => setForgotOpen(false)}
        footer={
          <button type="button" className="btn btn-primary" onClick={() => setForgotOpen(false)}>
            Mengerti
          </button>
        }
      >
        <p>
          Akun SYNORA dikelola oleh Ketua Kelas. Hubungi Ketua Kelas untuk mereset password Anda
          (Pengaturan &gt; Manajemen Pengguna &gt; Reset Password), lalu ganti password sementara
          setelah berhasil masuk.
        </p>
      </Modal>
    </div>
  );
}
