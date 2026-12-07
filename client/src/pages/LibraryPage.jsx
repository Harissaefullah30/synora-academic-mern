import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import AppShell from '../components/AppShell.jsx';
import Modal from '../components/Modal.jsx';
import { can, fmtBytes, fmtDate } from '../utils/synora.js';

const ICON = {
  pdf: 'bi-file-earmark-pdf-fill',
  ppt: 'bi-file-earmark-slides-fill',
  pptx: 'bi-file-earmark-slides-fill',
  doc: 'bi-file-earmark-word-fill',
  docx: 'bi-file-earmark-word-fill',
  png: 'bi-file-earmark-image-fill',
  jpg: 'bi-file-earmark-image-fill',
  jpeg: 'bi-file-earmark-image-fill',
  webp: 'bi-file-earmark-image-fill'
};

function extOf(name = '') {
  return String(name).split('.').pop().toLowerCase();
}

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

export default function LibraryPage({ ctx, onLogout, onToast }) {
  const { role } = ctx;
  const canC = can(role, 'library', 'c');
  const canU = can(role, 'library', 'u');
  const canD = can(role, 'library', 'd');
  const isDosen = role === 'dosen';

  const [courses, setCourses] = useState([]);
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [fc, setFc] = useState('');
  const [fk, setFk] = useState('');

  // Modals
  const [previewDoc, setPreviewDoc] = useState(null);
  const [formModal, setFormModal] = useState(null); // { mode: 'file' | 'link' | 'meta', doc?: ... }
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    course_id: '',
    link_url: '',
    description: '',
    visible_to_lecturers: true,
    file: null
  });

  useEffect(() => {
    document.title = 'Perpustakaan — SYNORA';
    api.courses().then(setCourses).catch(() => {});
  }, []);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.libraryList({ q: q.trim(), course_id: fc, kind: fk });
      setDocs(data);
    } catch (err) {
      onToast(err.message || 'Gagal memuat materi.', 'err');
    } finally {
      setLoading(false);
    }
  }, [q, fc, fk, onToast]);

  useEffect(() => {
    const t = setTimeout(loadDocs, 200);
    return () => clearTimeout(t);
  }, [loadDocs]);

  function openUpload() {
    setForm({
      title: '',
      course_id: '',
      link_url: '',
      description: '',
      visible_to_lecturers: true,
      file: null
    });
    setFormModal({ mode: 'file' });
  }

  function openLink(existing = null) {
    setForm({
      title: existing?.title || '',
      course_id: existing?.course_id || '',
      link_url: existing?.link_url || '',
      description: existing?.description || '',
      visible_to_lecturers: existing ? existing.visible_to_lecturers !== false : true,
      file: null
    });
    setFormModal({ mode: 'link', doc: existing });
  }

  function openMeta(existing) {
    setForm({
      title: existing.title || '',
      course_id: existing.course_id || '',
      link_url: '',
      description: existing.description || '',
      visible_to_lecturers: existing.visible_to_lecturers !== false,
      file: null
    });
    setFormModal({ mode: 'meta', doc: existing });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.title.trim()) return onToast('Judul materi wajib diisi.', 'warn');
    setSaving(true);
    try {
      if (formModal.mode === 'file') {
        if (!form.file) {
          setSaving(false);
          return onToast('Pilih file materi terlebih dahulu.', 'warn');
        }
        if (form.file.size > 5 * 1048576) {
          setSaving(false);
          return onToast('Ukuran file maksimal 5 MB.', 'warn');
        }
        const file_data = await readAsDataURL(form.file);
        await api.createLibrary({
          title: form.title.trim(),
          kind: 'file',
          course_id: form.course_id || null,
          description: form.description.trim(),
          file_name: form.file.name,
          mime_type: form.file.type,
          file_size: form.file.size,
          file_data,
          visible_to_lecturers: form.visible_to_lecturers
        });
        onToast('Materi berhasil diunggah.', 'ok');
      } else if (formModal.mode === 'link') {
        if (!/^https?:\/\/\S+$/i.test(form.link_url.trim())) {
          setSaving(false);
          return onToast('URL harus diawali http:// atau https://', 'warn');
        }
        const payload = {
          title: form.title.trim(),
          kind: 'link',
          link_url: form.link_url.trim(),
          course_id: form.course_id || null,
          description: form.description.trim(),
          visible_to_lecturers: form.visible_to_lecturers
        };
        if (formModal.doc) {
          await api.updateLibrary(formModal.doc.id, payload);
          onToast('Link diperbarui.', 'ok');
        } else {
          await api.createLibrary(payload);
          onToast('Link ditambahkan.', 'ok');
        }
      } else {
        await api.updateLibrary(formModal.doc.id, {
          title: form.title.trim(),
          course_id: form.course_id || null,
          description: form.description.trim(),
          visible_to_lecturers: form.visible_to_lecturers
        });
        onToast('Materi diperbarui.', 'ok');
      }
      setFormModal(null);
      loadDocs();
    } catch (err) {
      onToast(err.message, 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(d) {
    if (!window.confirm(`Hapus "${d.title}"?`)) return;
    try {
      await api.deleteLibrary(d.id);
      onToast('Materi dihapus.', 'ok');
      loadDocs();
    } catch (err) {
      onToast(err.message, 'err');
    }
  }

  function handleDownload(d) {
    if (!d.file_data) return onToast('File tidak tersedia untuk diunduh.', 'warn');
    const a = document.createElement('a');
    a.href = d.file_data;
    a.download = d.file_name || 'materi';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return (
    <AppShell ctx={ctx} pageId="library" onLogout={onLogout}>
      <div className="page-header">
        <div>
          <h1>Perpustakaan</h1>
          <p>Arsip materi perkuliahan: PDF, PPT, DOC, gambar, dan tautan referensi.</p>
        </div>
        <div className="flex">
          {canC && (
            <>
              <button className="btn btn-primary" id="add-file" onClick={openUpload}>
                <i className="bi bi-cloud-arrow-up-fill" /> Unggah Materi
              </button>
              <button className="btn btn-secondary" id="add-link" onClick={() => openLink()}>
                <i className="bi bi-link-45deg" /> Tambah Link
              </button>
            </>
          )}
        </div>
      </div>

      <div className="toolbar">
        <div className="input-icon grow">
          <i className="bi bi-search" />
          <input
            className="input"
            id="q"
            placeholder="Cari judul materi..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select className="select" id="fc" value={fc} onChange={(e) => setFc(e.target.value)}>
          <option value="">Semua mata kuliah</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select className="select" id="fk" value={fk} onChange={(e) => setFk(e.target.value)}>
          <option value="">Semua jenis</option>
          <option value="file">File</option>
          <option value="link">Link</option>
        </select>
      </div>

      <div id="list">
        {loading ? (
          <div className="loading">
            <span className="spinner" />
            <span>Memuat...</span>
          </div>
        ) : !docs.length ? (
          <div className="card">
            <div className="empty">
              <i className="bi bi-collection" />
              {isDosen
                ? 'Belum ada materi yang dibagikan untuk dosen.'
                : 'Belum ada materi. Unggah materi pertama Anda.'}
            </div>
          </div>
        ) : (
          <div className="grid grid-3">
            {docs.map((d) => {
              const ext = d.kind === 'file' ? extOf(d.file_name) : 'link';
              return (
                <div className="card" key={d.id}>
                  <div className="flex">
                    <div className="stat-card" style={{ padding: 0 }}>
                      <div className="ic">
                        <i
                          className={`bi ${
                            d.kind === 'link'
                              ? 'bi-link-45deg'
                              : ICON[ext] || 'bi-file-earmark-fill'
                          }`}
                        />
                      </div>
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <h4 style={{ overflowWrap: 'anywhere' }}>{d.title}</h4>
                      <small className="muted">{d.courses?.name || 'Tanpa mata kuliah'}</small>
                    </div>
                  </div>

                  {d.description && (
                    <p className="small mt" style={{ color: 'var(--muted)' }}>
                      {d.description}
                    </p>
                  )}

                  <div className="small muted mt">
                    Diunggah {d.profiles?.full_name || '-'} · {fmtDate(d.created_at)}
                    {d.file_size ? ` · ${fmtBytes(d.file_size)}` : ''}
                  </div>

                  {canU && d.kind === 'file' && (
                    <div className="mt">
                      <span className={`badge ${d.visible_to_lecturers ? 'ok' : 'warn'}`}>
                        {d.visible_to_lecturers ? 'Terlihat dosen' : 'Disembunyikan dari dosen'}
                      </span>
                    </div>
                  )}

                  <div className="flex mt" style={{ flexWrap: 'wrap' }}>
                    {d.kind === 'link' ? (
                      <a
                        className="btn btn-primary btn-sm"
                        href={d.link_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <i className="bi bi-box-arrow-up-right" /> Buka
                      </a>
                    ) : (
                      <>
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => setPreviewDoc(d)}
                        >
                          <i className="bi bi-eye" /> Preview
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleDownload(d)}
                        >
                          <i className="bi bi-download" /> Unduh
                        </button>
                      </>
                    )}
                    {canU && (
                      <button
                        className="btn btn-ghost btn-icon"
                        title="Ubah"
                        onClick={() => (d.kind === 'link' ? openLink(d) : openMeta(d))}
                      >
                        <i className="bi bi-pencil" />
                      </button>
                    )}
                    {canD && (
                      <button
                        className="btn btn-danger btn-icon"
                        title="Hapus"
                        onClick={() => handleDelete(d)}
                      >
                        <i className="bi bi-trash" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Preview File */}
      <Modal
        isOpen={Boolean(previewDoc)}
        title={previewDoc?.title || ''}
        size="lg"
        onClose={() => setPreviewDoc(null)}
        footer={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setPreviewDoc(null)}
          >
            Tutup
          </button>
        }
      >
        {previewDoc &&
          (() => {
            const ext = extOf(previewDoc.file_name);
            if (!previewDoc.file_data) {
              return (
                <div className="empty">
                  <i className="bi bi-file-earmark" />
                  <p>File preview tidak tersedia.</p>
                </div>
              );
            }
            if (ext === 'pdf') {
              return (
                <iframe
                  src={previewDoc.file_data}
                  style={{ width: '100%', height: '72vh', border: 0, borderRadius: 12 }}
                  title="Preview PDF"
                />
              );
            }
            if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
              return (
                <img
                  src={previewDoc.file_data}
                  alt={previewDoc.title}
                  style={{ maxHeight: '72vh', margin: 'auto', borderRadius: 12 }}
                />
              );
            }
            return (
              <div className="empty">
                <i className={`bi ${ICON[ext] || 'bi-file-earmark'}`} />
                <p>
                  Preview untuk file {ext.toUpperCase()} tidak tersedia di browser.
                  <br />
                  Silakan unduh file untuk membukanya.
                </p>
              </div>
            );
          })()}
      </Modal>

      {/* Modal Tambah / Ubah Materi */}
      <Modal
        isOpen={Boolean(formModal)}
        title={
          formModal?.mode === 'file'
            ? 'Unggah Materi'
            : formModal?.mode === 'meta'
              ? 'Ubah Informasi Materi'
              : formModal?.doc
                ? 'Ubah Link Referensi'
                : 'Tambah Link Referensi'
        }
        size="lg"
        onClose={() => setFormModal(null)}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setFormModal(null)}
            >
              Batal
            </button>
            <button
              type="submit"
              form="lib-form"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </>
        }
      >
        <form id="lib-form" className="form-grid" onSubmit={handleSubmit}>
          <div className="form-group full">
            <label>Judul {formModal?.mode === 'link' ? '' : 'materi'}</label>
            <input
              className="input"
              required
              maxLength={200}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          {formModal?.mode === 'link' && (
            <div className="form-group full">
              <label>URL (https://...)</label>
              <input
                className="input"
                type="url"
                required
                placeholder="https://..."
                value={form.link_url}
                onChange={(e) => setForm({ ...form, link_url: e.target.value })}
              />
            </div>
          )}

          <div className="form-group">
            <label>Mata kuliah</label>
            <select
              className="select"
              value={form.course_id}
              onChange={(e) => setForm({ ...form, course_id: e.target.value })}
            >
              <option value="">— Umum / tanpa mata kuliah —</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {formModal?.mode === 'file' && (
            <div className="form-group">
              <label>File (maks. 5 MB)</label>
              <input
                className="input"
                type="file"
                required
                accept=".pdf,.ppt,.pptx,.doc,.docx,.png,.jpg,.jpeg,.webp"
                onChange={(e) => setForm({ ...form, file: e.target.files?.[0] || null })}
              />
            </div>
          )}

          <div className="form-group full">
            <label>Deskripsi</label>
            <textarea
              className="textarea"
              maxLength={500}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>

          <div className="form-group full">
            <label className="check">
              <input
                type="checkbox"
                checked={form.visible_to_lecturers}
                onChange={(e) =>
                  setForm({ ...form, visible_to_lecturers: e.target.checked })
                }
              />{' '}
              Izinkan dosen melihat materi ini
            </label>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
