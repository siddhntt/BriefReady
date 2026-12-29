// Accessible status notice banner for warnings, errors, and partial-review messages.
export default function Notice({ tone = 'info', message, actionLabel, onAction }) {
  if (!message) return null;
  const role = tone === 'error' ? 'alert' : 'status';
  return (
    <div className={`notice notice-${tone}`} role={role}>
      <span>{message}</span>
      {actionLabel && onAction && (
        <button type="button" className="btn btn-small" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
