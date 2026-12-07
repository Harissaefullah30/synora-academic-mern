export default function Navbar({ totalTugas, onAddClick }) {
  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <div className="navbar-brand">
          <img
            src="/assets/logo/synora-logo.svg"
            alt="Logo SYNORA Academic"
            className="navbar-logo"
          />
          <div className="navbar-title-wrap">
            <h1 className="navbar-title">SYNORA Academic</h1>
            <p className="navbar-subtitle">Manajemen Tugas Kelas</p>
          </div>
        </div>

        <div className="navbar-actions">
          <span className="navbar-badge" aria-label="Total tugas">
            {totalTugas} Tugas
          </span>
          <button type="button" className="btn btn-primary" onClick={onAddClick}>
            + Tambah Tugas
          </button>
        </div>
      </div>
    </header>
  );
}
