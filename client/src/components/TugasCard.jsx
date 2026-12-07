const STATUS_LABEL = {
  belum: 'Belum',
  proses: 'Proses',
  selesai: 'Selesai'
};

function formatTanggal(dateStr) {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function getDeadlineInfo(deadlineStr, status) {
  if (!deadlineStr || status === 'selesai') return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(deadlineStr);
  due.setHours(0, 0, 0, 0);
  const diffDays = Math.round((due - today) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return { text: `Terlewat ${Math.abs(diffDays)} hari`, tone: 'overdue' };
  if (diffDays === 0) return { text: 'Deadline hari ini', tone: 'soon' };
  if (diffDays <= 2) return { text: `H-${diffDays}`, tone: 'soon' };
  return null;
}

export default function TugasCard({ tugas, onEdit, onDelete, onStatusChange }) {
  const deadlineInfo = getDeadlineInfo(tugas.deadline, tugas.status);

  return (
    <article className={`tugas-card status-border-${tugas.status}`}>
      <div className="tugas-card-top">
        <span className="mk-badge">{tugas.mataKuliah}</span>
        <span className={`status-badge status-${tugas.status}`}>
          {STATUS_LABEL[tugas.status] || tugas.status}
        </span>
      </div>

      <h3 className="tugas-card-title">{tugas.judul}</h3>

      <p className="tugas-card-desc">
        {tugas.deskripsi ? tugas.deskripsi : 'Tidak ada deskripsi tambahan.'}
      </p>

      <div className="tugas-card-meta">
        <div className="meta-item">
          <span className="meta-label">Deadline:</span>
          <strong className="meta-value">{formatTanggal(tugas.deadline)}</strong>
          {deadlineInfo && (
            <span className={`deadline-pill tone-${deadlineInfo.tone}`}>
              {deadlineInfo.text}
            </span>
          )}
        </div>
        <div className="meta-item meta-created">
          <span>Dibuat {formatTanggal(tugas.createdAt)}</span>
        </div>
      </div>

      <div className="tugas-card-footer">
        <select
          aria-label={`Ubah status ${tugas.judul}`}
          className="status-select"
          value={tugas.status}
          onChange={(e) => onStatusChange(tugas._id, e.target.value)}
        >
          <option value="belum">Belum</option>
          <option value="proses">Proses</option>
          <option value="selesai">Selesai</option>
        </select>

        <div className="card-actions">
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={() => onEdit(tugas)}
          >
            Edit
          </button>
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={() => onDelete(tugas)}
          >
            Hapus
          </button>
        </div>
      </div>
    </article>
  );
}
