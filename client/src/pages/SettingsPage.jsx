import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import Modal from '../components/Modal.jsx';
import { ROLES, applyTheme, initials } from '../utils/synora.js';

const ROLE_OPTIONS = Object.entries(ROLES).filter(([v]) => v !== 'calon_mahasiswa');

const EMPTY_CREATE_USER = {
  full_name: '',
  nim: '',
  role: 'sekretaris',
  scope_label: '',
  password: ''
};

export default function SettingsPage({ ctx, onLogout, onToast }) {
  const { profile, role, user } = ctx;
  const isSA = role === 'super_admin';
  const location = useLocation();

  const sections = [
    { id: 'profile', label: 'Profil', icon: 'bi-person-fill' },
    { id: 'security', label: 'Keamanan', icon: 'bi-shield-lock-fill' },
    ...(isSA ? [{ id: 'users', label: 'Manajemen Pengguna', icon: 'bi-people-fill' }] : []),
    { id: 'theme', label: 'Tema Tampilan', icon: 'bi-palette-fill' },
    { id: 'notif', label: 'Notifikasi', icon: 'bi-bell-fill' }
  ];

  const initialHash = (location.hash || '#profile').slice(1);
  const [section, setSection] = useState(
    sections.some((s) => s.id === initialHash) ? initialHash : 'profile'
  );

  // Theme state
  const [theme, setThemeState] = useState(() => {
    try {
      return localStorage.getItem('synora_theme') || 'light';
    } catch {
      return 'light';
    }
  });

  // Users management state (super_admin only)
  const [usersList, setUsersList] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE_USER);
  const [saving, setSaving] = useState(false);

  const [editUser, setEditUser] = useState(null);
  const [editForm, setEditForm] = useState({ full_name: '', role: 'mahasiswa', scope_label: '' });

  const [pwUser, setPwUser] = useState(null);
  const [pwValue, setPwValue] = useState('');

  useEffect(() => {
    document.title = 'Pengaturan — SYNORA';
  }, []);

  const loadUsers = useCallback(async () => {
    if (!isSA) return;
    setUsersLoading(true);
    setUsersError('');
    try {
      const data = await api.users();
      setUsersList(data);
    } catch (err) {
      setUsersError(err.message || 'Gagal memuat daftar pengguna.');
    } finally {
      setUsersLoading(false);
    }
  }, [isSA]);

  useEffect(() => {
    if (section === 'users' && isSA) {
      loadUsers();
    }
  }, [section, isSA, loadUsers]);

  function selectSection(id) {
    setSection(id);
    window.history.replaceState(null, '', `#${id}`);
  }

  function handleThemeChange(nextTheme) {
    try {
      localStorage.setItem('synora_theme', nextTheme);
    } catch {
      /* ignore */
    }
    setThemeState(nextTheme);
    applyTheme();
    onToast(`Tema diubah ke mode ${nextTheme === 'dark' ? 'Gelap' : 'Terang'}.`, 'ok');
  }

  function scopeDisplay(u) {
    if (['super_admin', 'admin_universitas'].includes(u.role)) return 'Seluruh universitas';
    if (u.scope_label) return u.scope_label;
    if (['km', 'sekretaris', 'bendahara', 'dosen', 'mahasiswa', 'asisten_lab'].includes(u.role)) {
      return '-';
    }
    return <span className="badge danger">Belum diatur</span>;
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    if (createForm.full_name.trim().length < 2) {
      onToast('Nama lengkap minimal 2 karakter.', 'warn');
      return;
    }
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(createForm.nim.trim())) {
      onToast('NIM/username harus 3–30 karakter huruf/angka . _ -', 'warn');
      return;
    }
    if (createForm.password.length < 8) {
      onToast('Password awal minimal 8 karakter.', 'warn');
      return;
    }
    setSaving(true);
    try {
      await api.createUser({
        ...createForm,
        full_name: createForm.full_name.trim(),
        nim: createForm.nim.trim().toLowerCase(),
        scope_label: createForm.scope_label.trim()
      });
      onToast('Akun berhasil dibuat.', 'ok');
      setCreateOpen(false);
      setCreateForm(EMPTY_CREATE_USER);
      loadUsers();
    } catch (err) {
      onToast(err.message, 'err');
    } finally {
      setSaving(false);
    }
  }

  function openEditModal(u) {
    setEditUser(u);
    setEditForm({
      full_name: u.full_name,
      role: u.role,
      scope_label: u.scope_label || ''
    });
  }

  async function handleUpdateUser(e) {
    e.preventDefault();
    if (editForm.full_name.trim().length < 2) {
      onToast('Nama lengkap minimal 2 karakter.', 'warn');
      return;
    }
    setSaving(true);
    try {
      await api.updateUser(editUser.id, {
        full_name: editForm.full_name.trim(),
        role: editForm.role,
        scope_label: editForm.scope_label.trim()
      });
      onToast('Akun diperbarui.', 'ok');
      setEditUser(null);
      loadUsers();
    } catch (err) {
      onToast(err.message, 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    if (pwValue.length < 8) {
      onToast('Password sementara minimal 8 karakter.', 'warn');
      return;
    }
    setSaving(true);
    try {
      await api.resetUserPassword(pwUser.id, pwValue);
      onToast('Password direset. Sampaikan ke pemilik akun.', 'ok');
      setPwUser(null);
      setPwValue('');
    } catch (err) {
      onToast(err.message, 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(u) {
    const to = !u.is_active;
    if (!window.confirm(`${to ? 'Aktifkan' : 'Nonaktifkan'} akun ${u.full_name}?`)) return;
    try {
      await api.setUserActive(u.id, to);
      onToast(to ? 'Akun diaktifkan.' : 'Akun dinonaktifkan.', 'ok');
      loadUsers();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  return (
    <AppShell ctx={ctx} pageId="settings" onLogout={onLogout}>
      <div className="settings-layout">
        <nav className="settings-nav" id="snav">
          <h3>
            <i className="bi bi-gear-fill" /> Pengaturan
          </h3>
          {sections.map((s) => (
            <button
              key={s.id}
              type="button"
              data-s={s.id}
              className={section === s.id ? 'active' : ''}
              onClick={() => selectSection(s.id)}
            >
              <i className={`bi ${s.icon}`} /> {s.label}
            </button>
          ))}
        </nav>

        <div id="sbody">
          {section === 'profile' && (
            <div className="card">
              <h3 className="mb">Profil</h3>
              <div className="flex mb">
                <span className="avatar xl">{initials(profile.full_name)}</span>
                <div>
                  <strong>{profile.full_name}</strong>
                  <div className="small muted">{ROLES[role] || role}</div>
                </div>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label>Nama lengkap</label>
                  <input className="input" value={profile.full_name} readOnly />
                </div>
                <div className="form-group">
                  <label>NIM / Username</label>
                  <input className="input" value={profile.nim} readOnly />
                </div>
                <div className="form-group">
                  <label>Jabatan</label>
                  <input className="input" value={ROLES[role] || role} readOnly />
                </div>
                <div className="form-group">
                  <label>Status akun</label>
                  <input
                    className="input"
                    value={profile.is_active ? 'Aktif' : 'Nonaktif'}
                    readOnly
                  />
                </div>
              </div>
            </div>
          )}

          {section === 'security' && (
            <div className="card">
              <h3 className="mb">Keamanan</h3>
              <p className="muted mb">
                Keluar dari sesi SYNORA saat ini bila Anda menggunakan perangkat bersama.
              </p>
              <button className="btn btn-danger" onClick={onLogout}>
                <i className="bi bi-box-arrow-right" /> Logout
              </button>
            </div>
          )}

          {section === 'users' && isSA && (
            <div className="card">
              <div className="flex-between mb">
                <h3>Manajemen Pengguna</h3>
                <button
                  className="btn btn-primary"
                  id="add-user"
                  onClick={() => {
                    setCreateForm(EMPTY_CREATE_USER);
                    setCreateOpen(true);
                  }}
                >
                  <i className="bi bi-person-plus-fill" /> Tambah Akun
                </button>
              </div>

              {usersLoading ? (
                <div className="loading">
                  <span className="spinner" />
                  <span>Memuat...</span>
                </div>
              ) : usersError ? (
                <div className="empty">
                  <i className="bi bi-exclamation-triangle" />
                  <p>{usersError}</p>
                  <button className="btn btn-primary btn-sm mt" onClick={loadUsers}>
                    Coba Lagi
                  </button>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Nama</th>
                        <th>NIM/Username</th>
                        <th>Role</th>
                        <th>Cakupan</th>
                        <th>Status</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {usersList.map((u) => {
                        const isSelf = u.id === user.id;
                        return (
                          <tr key={u.id}>
                            <td>
                              <div className="flex">
                                <span className="avatar sm">{initials(u.full_name)}</span>
                                <b>{u.full_name}</b>
                                {isSelf && <span className="badge orange">Anda</span>}
                              </div>
                            </td>
                            <td>{u.nim}</td>
                            <td>
                              <span className="badge">{ROLES[u.role] || u.role}</span>
                            </td>
                            <td>{scopeDisplay(u)}</td>
                            <td>
                              <span className={`badge ${u.is_active ? 'ok' : 'danger'}`}>
                                {u.is_active ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                            <td>
                              <div className="actions">
                                <button
                                  className="btn btn-ghost btn-icon"
                                  title="Ubah nama/role"
                                  onClick={() => openEditModal(u)}
                                >
                                  <i className="bi bi-pencil" />
                                </button>
                                <button
                                  className="btn btn-ghost btn-icon"
                                  title="Reset password"
                                  onClick={() => {
                                    setPwUser(u);
                                    setPwValue('');
                                  }}
                                >
                                  <i className="bi bi-key" />
                                </button>
                                {!isSelf && (
                                  <button
                                    className={`btn ${
                                      u.is_active ? 'btn-danger' : 'btn-secondary'
                                    } btn-sm`}
                                    onClick={() => handleToggleActive(u)}
                                  >
                                    {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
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

              <p className="small muted mt">
                Pembuatan akun, perubahan role, dan reset password diproses aman lewat API
                Express + MongoDB (hanya Super Admin).
              </p>
            </div>
          )}

          {section === 'theme' && (
            <div className="card">
              <h3 className="mb">Tema Tampilan</h3>
              <div className="flex">
                <button
                  className={`btn ${theme === 'light' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => handleThemeChange('light')}
                >
                  <i className="bi bi-sun-fill" /> Mode Terang
                </button>
                <button
                  className={`btn ${theme === 'dark' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => handleThemeChange('dark')}
                >
                  <i className="bi bi-moon-stars-fill" /> Mode Gelap
                </button>
              </div>
            </div>
          )}

          {section === 'notif' && (
            <div className="card">
              <h3 className="mb">Notifikasi</h3>
              <p className="muted">
                Notifikasi kelas dan pengingat agenda ditampilkan otomatis di ikon lonceng pada
                topbar.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Modal Tambah Akun */}
      <Modal
        isOpen={createOpen}
        title="Tambah Akun"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setCreateOpen(false)}
            >
              Batal
            </button>
            <button
              type="submit"
              form="create-user-form"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </>
        }
      >
        <form id="create-user-form" className="form-grid" onSubmit={handleCreateUser}>
          <div className="form-group full">
            <label>Nama lengkap</label>
            <input
              className="input"
              required
              maxLength={120}
              value={createForm.full_name}
              onChange={(e) => setCreateForm({ ...createForm, full_name: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>NIM / Username</label>
            <input
              className="input"
              required
              value={createForm.nim}
              onChange={(e) => setCreateForm({ ...createForm, nim: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Role</label>
            <select
              className="select"
              value={createForm.role}
              onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
            >
              {ROLE_OPTIONS.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group full">
            <label>Cakupan Fakultas / Program Studi (opsional)</label>
            <input
              className="input"
              placeholder="mis. Fakultas Teknik / S1 Teknik Informatika"
              value={createForm.scope_label}
              onChange={(e) => setCreateForm({ ...createForm, scope_label: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label>Password awal</label>
            <input
              className="input"
              type="password"
              required
              value={createForm.password}
              onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
            />
            <span className="help">Minimal 8 karakter.</span>
          </div>
        </form>
      </Modal>

      {/* Modal Ubah Akun */}
      <Modal
        isOpen={Boolean(editUser)}
        title="Ubah Akun"
        onClose={() => setEditUser(null)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setEditUser(null)}
            >
              Batal
            </button>
            <button
              type="submit"
              form="edit-user-form"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </>
        }
      >
        <form id="edit-user-form" className="form-grid" onSubmit={handleUpdateUser}>
          <div className="form-group full">
            <label>Nama lengkap</label>
            <input
              className="input"
              required
              maxLength={120}
              value={editForm.full_name}
              onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label>Role</label>
            <select
              className="select"
              value={editForm.role}
              onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
            >
              {ROLE_OPTIONS.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group full">
            <label>Cakupan Fakultas / Program Studi</label>
            <input
              className="input"
              placeholder="mis. Fakultas Teknik / S1 Teknik Informatika"
              value={editForm.scope_label}
              onChange={(e) => setEditForm({ ...editForm, scope_label: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      {/* Modal Reset Password */}
      <Modal
        isOpen={Boolean(pwUser)}
        title={`Reset Password — ${pwUser?.full_name || ''}`}
        size="sm"
        onClose={() => setPwUser(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setPwUser(null)}>
              Batal
            </button>
            <button
              type="submit"
              form="reset-pw-form"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Menyimpan...' : 'Reset'}
            </button>
          </>
        }
      >
        <form id="reset-pw-form" className="form-grid" onSubmit={handleResetPassword}>
          <div className="form-group full">
            <label>Password sementara baru</label>
            <input
              className="input"
              type="password"
              required
              value={pwValue}
              onChange={(e) => setPwValue(e.target.value)}
            />
            <span className="help">Minimal 8 karakter.</span>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
