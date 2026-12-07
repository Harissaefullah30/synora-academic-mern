export default function Toast({ toasts }) {
  if (!toasts.length) return null;
  return (
    <div className="toast-wrap" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type || 'info'}`}>
          <i
            className={`bi ${
              t.type === 'ok'
                ? 'bi-check-circle-fill'
                : t.type === 'err'
                  ? 'bi-exclamation-triangle-fill'
                  : 'bi-info-circle-fill'
            }`}
          />
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
