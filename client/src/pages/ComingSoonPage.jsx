import AppShell from '../components/AppShell.jsx';

export default function ComingSoonPage({ ctx, pageId, title, description, onLogout }) {
  return (
    <AppShell ctx={ctx} pageId={pageId} onLogout={onLogout}>
      <div className="page-header">
        <div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </div>

      <div className="card">
        <div className="empty" style={{ padding: '48px 20px' }}>
          <i className="bi bi-hourglass-split" />
          <h3 style={{ margin: '8px 0 4px', color: 'var(--brown-900)' }}>Segera Hadir</h3>
          <p className="muted" style={{ maxWidth: 460, margin: '0 auto' }}>
            Halaman <b>{title}</b> sedang disiapkan pada tahap migrasi berikutnya ke Express + MongoDB.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
