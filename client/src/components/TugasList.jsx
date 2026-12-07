import TugasCard from './TugasCard.jsx';

export default function TugasList({
  tugasList,
  loading,
  error,
  hasActiveFilter,
  onRetry,
  onResetFilter,
  onAddClick,
  onEdit,
  onDelete,
  onStatusChange
}) {
  if (loading) {
    return (
      <div className="state-box" role="status" aria-live="polite">
        <div className="spinner" aria-hidden="true" />
        <p>Memuat daftar tugas kelas...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="state-box state-error" role="alert">
        <p className="state-title">Gagal memuat data tugas</p>
        <p className="state-desc">{error}</p>
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          Coba Lagi
        </button>
      </div>
    );
  }

  if (tugasList.length === 0) {
    return (
      <div className="state-box">
        <p className="state-title">
          {hasActiveFilter ? 'Tidak ada tugas yang cocok' : 'Belum ada tugas kelas'}
        </p>
        <p className="state-desc">
          {hasActiveFilter
            ? 'Coba ubah kata kunci pencarian atau filter status.'
            : 'Mulai tambahkan tugas pertama untuk kelasmu.'}
        </p>
        {hasActiveFilter ? (
          <button type="button" className="btn btn-secondary" onClick={onResetFilter}>
            Reset Filter
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={onAddClick}>
            + Tambah Tugas Pertama
          </button>
        )}
      </div>
    );
  }

  return (
    <section className="tugas-grid" aria-label="Daftar Tugas Kelas">
      {tugasList.map((tugas) => (
        <TugasCard
          key={tugas._id}
          tugas={tugas}
          onEdit={onEdit}
          onDelete={onDelete}
          onStatusChange={onStatusChange}
        />
      ))}
    </section>
  );
}
