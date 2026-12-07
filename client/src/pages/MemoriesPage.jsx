import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import Modal from '../components/Modal.jsx';
import { can, initials } from '../utils/synora.js';

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Gagal membaca foto.'));
    reader.readAsDataURL(file);
  });
}

function Avatar({ name, url, size = 'lg' }) {
  if (url) {
    return (
      <span className={`avatar ${size}`}>
        <img src={url} alt={name} />
      </span>
    );
  }
  return <span className={`avatar ${size}`}>{initials(name)}</span>;
}

const EMPTY_FORM = {
  full_name: '',
  nim: '',
  origin: '',
  hobby: '',
  interests: '',
  favorite_song: '',
  bio: '',
  photo_url: '',
  extra: []
};

export default function MemoriesPage({ ctx, onLogout, onToast }) {
  const { role } = ctx;
  const canC = can(role, 'memories', 'c');
  const canU = can(role, 'memories', 'u');
  const canD = can(role, 'memories', 'd');

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [fo, setFo] = useState('');

  const [detailMember, setDetailMember] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.memoriesList();
      setMembers(data);
    } catch (err) {
      onToast(err.message || 'Gagal memuat data Memories.', 'err');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    document.title = 'Memories — SYNORA';
    loadMembers();
  }, [loadMembers]);

  const origins = useMemo(
    () => [...new Set(members.map((m) => m.origin).filter(Boolean))].sort(),
    [members]
  );

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return members.filter(
      (m) =>
        (!kw || `${m.full_name} ${m.nim}`.toLowerCase().includes(kw)) &&
        (!fo || m.origin === fo)
    );
  }, [members, q, fo]);

  function openForm(existing = null) {
    setEditing(existing);
    setForm(
      existing
        ? {
            full_name: existing.full_name || '',
            nim: existing.nim || '',
            origin: existing.origin || '',
            hobby: existing.hobby || '',
            interests: existing.interests || '',
            favorite_song: existing.favorite_song || '',
            bio: existing.bio || '',
            photo_url: existing.photo_url || '',
            extra: Array.isArray(existing.extra) ? existing.extra.map((x) => ({ ...x })) : []
          }
        : EMPTY_FORM
    );
    setFormOpen(true);
  }

  async function handlePhotoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1048576) {
      onToast('Ukuran foto maksimal 3 MB.', 'warn');
      return;
    }
    const url = await readAsDataURL(file);
    setForm((prev) => ({ ...prev, photo_url: url }));
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.full_name.trim() || !form.nim.trim()) {
      onToast('Nama lengkap dan NIM wajib diisi.', 'warn');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        full_name: form.full_name.trim(),
        nim: form.nim.trim(),
        origin: form.origin.trim(),
        hobby: form.hobby.trim(),
        interests: form.interests.trim(),
        favorite_song: form.favorite_song.trim(),
        bio: form.bio.trim(),
        photo_url: form.photo_url,
        extra: form.extra
      };
      if (editing) {
        await api.updateMemory(editing.id, payload);
        onToast('Profil diperbarui.', 'ok');
      } else {
        await api.createMemory(payload);
        onToast('Anggota ditambahkan.', 'ok');
      }
      setFormOpen(false);
      loadMembers();
    } catch (err) {
      onToast(err.message, 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(m) {
    if (!window.confirm(`Hapus anggota "${m.full_name}"?`)) return;
    try {
      await api.deleteMemory(m.id);
      onToast('Anggota dihapus.', 'ok');
      setDetailMember(null);
      loadMembers();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  return (
    <AppShell ctx={ctx} pageId="memories" onLogout={onLogout}>
      <section className="mem-hero">
        <div>
          <h1>Memories</h1>
          <p>Our Class, Our Stories.</p>
        </div>
        <div className="polaroids" aria-hidden="true">
          <div className="polaroid">
            <div>
              <i className="bi bi-person-fill" />
            </div>
          </div>
          <div className="polaroid">
            <div>
              <i className="bi bi-camera-fill" />
            </div>
          </div>
          <div className="polaroid">
            <div>
              <i className="bi bi-heart-fill" />
            </div>
          </div>
        </div>
      </section>

      <div className="mem-search">
        <div className="input-icon">
          <i className="bi bi-search" />
          <input
            className="input"
            id="q"
            placeholder="Cari nama atau NIM anggota..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select
          className="select"
          id="fo"
          style={{ width: 'auto' }}
          value={fo}
          onChange={(e) => setFo(e.target.value)}
        >
          <option value="">Semua daerah</option>
          {origins.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        {canC && (
          <button className="btn btn-secondary" id="add" onClick={() => openForm()}>
            <i className="bi bi-person-plus-fill" /> Tambah Anggota
          </button>
        )}
      </div>

      <div id="grid">
        {loading ? (
          <div className="loading">
            <span className="spinner" />
            <span>Memuat...</span>
          </div>
        ) : !filtered.length ? (
          <div className="card">
            <div className="empty">
              <i className="bi bi-people" />
              {members.length
                ? 'Tidak ada anggota yang cocok.'
                : 'Belum ada anggota. Klik "Tambah Anggota" untuk mulai.'}
            </div>
          </div>
        ) : (
          <div className="member-grid">
            {filtered.map((m) => (
              <article className="member-card" key={m.id}>
                <Avatar name={m.full_name} url={m.photo_url} size="lg" />
                <h4>{m.full_name}</h4>
                <div className="nim">NIM: {m.nim}</div>
                {m.origin && (
                  <div className="meta">
                    <i className="bi bi-geo-alt" /> {m.origin}
                  </div>
                )}
                {m.hobby && (
                  <div className="meta">
                    <i className="bi bi-stars" /> {m.hobby}
                  </div>
                )}
                {m.favorite_song && (
                  <div className="song">
                    <i className="bi bi-music-note-beamed" /> {m.favorite_song}
                  </div>
                )}
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setDetailMember(m)}
                >
                  Lihat Profil <i className="bi bi-arrow-right" />
                </button>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Modal Detail Anggota */}
      <Modal
        isOpen={Boolean(detailMember)}
        title="Profil Anggota"
        size="lg"
        onClose={() => setDetailMember(null)}
        footer={
          <>
            {canD && detailMember && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => handleDelete(detailMember)}
              >
                <i className="bi bi-trash" /> Hapus
              </button>
            )}
            {canU && detailMember && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const m = detailMember;
                  setDetailMember(null);
                  openForm(m);
                }}
              >
                <i className="bi bi-pencil" /> Ubah
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setDetailMember(null)}
            >
              Tutup
            </button>
          </>
        }
      >
        {detailMember && (
          <div className="profile-detail">
            <div className="side">
              <Avatar name={detailMember.full_name} url={detailMember.photo_url} size="xl" />
              <h3 className="mt">{detailMember.full_name}</h3>
              <span className="badge orange">{detailMember.nim}</span>
            </div>
            <div>
              <dl className="kv">
                <dt>Program studi</dt>
                <dd>{detailMember.program_studi || 'S1 Teknik Informatika'}</dd>
                <dt>Asal daerah</dt>
                <dd>{detailMember.origin || '-'}</dd>
                <dt>Hobi</dt>
                <dd>{detailMember.hobby || '-'}</dd>
                <dt>Minat</dt>
                <dd>{detailMember.interests || '-'}</dd>
                <dt>Lagu favorit</dt>
                <dd>{detailMember.favorite_song || '-'}</dd>
                {(detailMember.extra || []).map((x, idx) => (
                  <div key={idx} style={{ display: 'contents' }}>
                    <dt>{x.label}</dt>
                    <dd>{x.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="divider" />
              <h4>Deskripsi singkat</h4>
              <p className="mt" style={{ whiteSpace: 'pre-wrap' }}>
                {detailMember.bio || 'Belum ada deskripsi.'}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Tambah / Ubah Anggota */}
      <Modal
        isOpen={formOpen}
        title={editing ? 'Ubah Profil Anggota' : 'Tambah Anggota'}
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
              form="mem-form"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </>
        }
      >
        <form id="mem-form" className="form-grid" onSubmit={handleSave}>
          <div className="form-group">
            <label>Nama lengkap</label>
            <input
              className="input"
              required
              maxLength={120}
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>NIM</label>
            <input
              className="input"
              required
              maxLength={30}
              value={form.nim}
              onChange={(e) => setForm({ ...form, nim: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Asal daerah</label>
            <input
              className="input"
              maxLength={80}
              placeholder="mis. Cirebon, Jawa Barat"
              value={form.origin}
              onChange={(e) => setForm({ ...form, origin: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Hobi</label>
            <input
              className="input"
              maxLength={120}
              value={form.hobby}
              onChange={(e) => setForm({ ...form, hobby: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Minat</label>
            <input
              className="input"
              maxLength={160}
              value={form.interests}
              onChange={(e) => setForm({ ...form, interests: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Lagu favorit</label>
            <input
              className="input"
              maxLength={120}
              placeholder="Artis — Judul"
              value={form.favorite_song}
              onChange={(e) => setForm({ ...form, favorite_song: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label>Foto profil (opsional, maks. 3 MB)</label>
            <input
              className="input"
              type="file"
              accept=".png,.jpg,.jpeg,.webp"
              onChange={handlePhotoChange}
            />
          </div>
          <div className="form-group full">
            <label>Deskripsi singkat</label>
            <textarea
              className="textarea"
              maxLength={600}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </div>

          <div className="form-group full">
            <div className="divider" />
            <div className="flex-between mb">
              <strong>Informasi tambahan (opsional)</strong>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    extra: [...prev.extra, { label: '', value: '' }]
                  }))
                }
              >
                <i className="bi bi-plus-lg" /> Tambah
              </button>
            </div>
            {form.extra.length ? (
              form.extra.map((x, idx) => (
                <div className="flex mb" key={idx}>
                  <input
                    className="input"
                    placeholder="Label"
                    maxLength={40}
                    value={x.label}
                    onChange={(e) => {
                      const next = [...form.extra];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setForm({ ...form, extra: next });
                    }}
                  />
                  <input
                    className="input"
                    placeholder="Isi"
                    maxLength={160}
                    value={x.value}
                    onChange={(e) => {
                      const next = [...form.extra];
                      next[idx] = { ...next[idx], value: e.target.value };
                      setForm({ ...form, extra: next });
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-danger btn-icon"
                    onClick={() =>
                      setForm({
                        ...form,
                        extra: form.extra.filter((_, i) => i !== idx)
                      })
                    }
                  >
                    <i className="bi bi-x-lg" />
                  </button>
                </div>
              ))
            ) : (
              <span className="muted small">Belum ada informasi tambahan.</span>
            )}
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
