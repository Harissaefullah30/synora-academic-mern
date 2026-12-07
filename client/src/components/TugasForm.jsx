import { useEffect, useState } from 'react';

const INITIAL_FORM = {
  judul: '',
  mataKuliah: '',
  deskripsi: '',
  deadline: '',
  status: 'belum'
};

function toDateInputValue(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export default function TugasForm({ isOpen, initialData, onSubmit, onClose, submitting }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');

  const isEditMode = Boolean(initialData?._id);

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setForm({
        judul: initialData.judul || '',
        mataKuliah: initialData.mataKuliah || '',
        deskripsi: initialData.deskripsi || '',
        deadline: toDateInputValue(initialData.deadline),
        status: initialData.status || 'belum'
      });
    } else {
      setForm(INITIAL_FORM);
    }
    setFormError('');
  }, [isOpen, initialData]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape' && !submitting) onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (formError) setFormError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (form.judul.trim().length < 3) {
      setFormError('Judul tugas minimal 3 karakter.');
      return;
    }
    if (form.mataKuliah.trim().length < 2) {
      setFormError('Mata kuliah minimal 2 karakter.');
      return;
    }
    if (!form.deadline) {
      setFormError('Deadline wajib diisi.');
      return;
    }

    try {
      await onSubmit({
        judul: form.judul.trim(),
        mataKuliah: form.mataKuliah.trim(),
        deskripsi: form.deskripsi.trim(),
        deadline: form.deadline,
        status: form.status
      });
    } catch (err) {
      setFormError(err.message || 'Gagal menyimpan tugas.');
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tugas-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h2 id="tugas-form-title" className="modal-title">
              {isEditMode ? 'Edit Tugas Kelas' : 'Tambah Tugas Baru'}
            </h2>
            <p className="modal-subtitle">
              {isEditMode
                ? 'Perbarui detail atau progres tugas kelas.'
                : 'Catat tugas baru agar tidak terlewat deadline.'}
            </p>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            disabled={submitting}
            aria-label="Tutup form"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="tugas-form" noValidate>
          {formError && (
            <div className="alert alert-error" role="alert">
              {formError}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="judul">
              Judul Tugas <span className="required">*</span>
            </label>
            <input
              id="judul"
              name="judul"
              type="text"
              className="form-control"
              placeholder="Contoh: Implementasi REST API Express"
              value={form.judul}
              onChange={handleChange}
              maxLength={150}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="mataKuliah">
                Mata Kuliah <span className="required">*</span>
              </label>
              <input
                id="mataKuliah"
                name="mataKuliah"
                type="text"
                className="form-control"
                placeholder="Contoh: Pemrograman Web"
                value={form.mataKuliah}
                onChange={handleChange}
                maxLength={100}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="deadline">
                Deadline <span className="required">*</span>
              </label>
              <input
                id="deadline"
                name="deadline"
                type="date"
                className="form-control"
                value={form.deadline}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="status">Status Pengerjaan</label>
            <select
              id="status"
              name="status"
              className="form-control"
              value={form.status}
              onChange={handleChange}
            >
              <option value="belum">Belum Dikerjakan</option>
              <option value="proses">Sedang Proses</option>
              <option value="selesai">Selesai</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="deskripsi">Deskripsi / Catatan</label>
            <textarea
              id="deskripsi"
              name="deskripsi"
              rows={3}
              className="form-control"
              placeholder="Tuliskan instruksi atau catatan penting tugas..."
              value={form.deskripsi}
              onChange={handleChange}
              maxLength={1000}
            />
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting
                ? 'Menyimpan...'
                : isEditMode
                  ? 'Simpan Perubahan'
                  : 'Simpan Tugas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
